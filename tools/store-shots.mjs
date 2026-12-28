// Takes the Play Store phone screenshots (Docs/store/listing.md):
//   npm run build && node tools/store-shots.mjs <save.json> [outDir=Docs/store] [ko,en,ja] [1-village,...]
// Plays the built game in a browser of its own, so no real save is touched.
import { spawn } from 'node:child_process'
import { createServer } from 'node:http'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { extname, join, resolve, sep } from 'node:path'

const root = resolve(import.meta.dirname, '..')
const dist = join(root, 'dist')
const [saveFile, outDir = join(root, 'Docs/store'), langs = 'ko,en,ja', only] = process.argv.slice(2)
if (!saveFile) throw new Error('세이브 파일을 적어 주세요.')
const { SCENES, tidy } = await import('./store-scenes.mjs')
const save = tidy(JSON.parse(JSON.parse(readFileSync(saveFile, 'utf8')).body))

// The game screen inside the 1080×1920 picture.
const SCREEN = { width: 360, height: 658, scale: 856 / 360 }
const CAPTIONS = {
  '1-village': { ko: '빈터에서 시작해\n북적이는 마을로', en: 'Grow a busy town\nfrom bare ground', ja: '更地から始めて\nにぎやかな村へ' },
  '2-replay': { ko: '5인 파티로\n던전에 도전', en: 'Take five heroes\ninto the dungeon', ja: '5人パーティで\nダンジョンに挑戦' },
  '3-inn': { ko: '찾아온 손님 중\n원석을 찾아 고용', en: 'Spot the talent\namong your guests', ja: '訪れた客の中から\n原石を見つけて雇う' },
  '4-hero': { ko: '적성과 기술로\n나만의 영웅 키우기', en: 'Shape each hero\nwith stats and skills', ja: '適性とスキルで\n自分だけの英雄に' },
  '5-house': { ko: '결혼하고 아이를 낳아\n가문을 잇다', en: 'Marry, raise children,\nfound a house', ja: '結婚し、子を授かり\n家門を継ぐ' },
  '6-prep': { ko: '떠나기 전\n위험에 맞춰 준비', en: 'Prepare for what\nwaits below', ja: '出発の前に\n危険に備えよう' },
  '7-smith': { ko: '대장간에서\n맞춤 장비 만들기', en: 'Craft gear made\nfor each hero', ja: '鍛冶屋で\nぴったりの装備を' },
}

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.mp3': 'audio/mpeg' }
const server = createServer((request, response) => {
  const path = decodeURIComponent(new URL(request.url, 'http://x').pathname)
  const file = join(dist, path === '/' ? 'index.html' : path)
  if (!file.startsWith(dist + sep) || !existsSync(file)) return response.writeHead(404).end()
  response.writeHead(200, { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream' }).end(readFileSync(file))
})
await new Promise((done) => server.listen(0, '127.0.0.1', done))
const home = `http://127.0.0.1:${server.address().port}/`

const profile = mkdtempSync(join(tmpdir(), 'herotown-shots-'))
const edge = process.env.HEROTOWN_BROWSER ?? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
const browser = spawn(edge, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--mute-audio', '--hide-scrollbars', 'about:blank'], { stdio: 'ignore' })
const wait = (ms) => new Promise((done) => setTimeout(done, ms))

async function connect() {
  const portFile = join(profile, 'DevToolsActivePort')
  for (let i = 0; i < 100 && !existsSync(portFile); i++) await wait(100)
  const port = readFileSync(portFile, 'utf8').split('\n')[0]
  const pages = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()
  const socket = new WebSocket(pages.find((page) => page.type === 'page').webSocketDebuggerUrl)
  await new Promise((done, fail) => { socket.onopen = done; socket.onerror = fail })
  let id = 0
  const waiting = new Map()
  socket.onmessage = ({ data }) => {
    const message = JSON.parse(data)
    const call = waiting.get(message.id)
    waiting.delete(message.id)
    if (message.error) call?.fail(new Error(message.error.message))
    else call?.done(message.result)
  }
  return (method, params = {}) => new Promise((done, fail) => {
    waiting.set(++id, { done, fail })
    socket.send(JSON.stringify({ id, method, params }))
  })
}

try {
  const cdp = await connect()
  const run = async (code) => {
    const { result, exceptionDetails } = await cdp('Runtime.evaluate', { expression: `(async()=>{${code}})()`, awaitPromise: true, returnByValue: true })
    if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text)
    return result.value
  }
  const goto = async (url) => {
    await cdp('Page.navigate', { url })
    for (let i = 0; i < 100; i++) {
      await wait(100)
      if (await run('return document.readyState === "complete"').catch(() => false)) return
    }
  }
  const picture = async (options) => Buffer.from((await cdp('Page.captureScreenshot', options)).data, 'base64')
  const screen = (width, height, scale) => cdp('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: scale, mobile: true })

  await cdp('Page.enable')
  // The save's own moment, so the town has not been left alone for years.
  await cdp('Page.addScriptToEvaluateOnNewDocument', { source: `{const real=Date,shift=${save.lastTickAt + 1000}-real.now();window.Date=class extends real{constructor(...a){a.length?super(...a):super(real.now()+shift)}static now(){return real.now()+shift}}}` })
  for (const lang of langs.split(',')) {
    const words = JSON.parse(readFileSync(join(root, `src/locales/${lang}.json`), 'utf8'))
    mkdirSync(join(outDir, lang), { recursive: true })
    for (const [name, scene] of Object.entries(SCENES)) {
      if (only && !only.split(',').includes(name)) continue
      await screen(SCREEN.width, SCREEN.height, SCREEN.scale)
      await goto(`${home}favicon.svg`)
      await run(`localStorage.setItem('locale','${lang}');localStorage.setItem('herotown.prologue','done');localStorage.setItem('herotown.innDetail','full')
        const db=await new Promise((d,f)=>{const r=indexedDB.open('herotown',1);r.onupgradeneeded=()=>r.result.createObjectStore('saves');r.onsuccess=()=>d(r.result);r.onerror=f})
        await new Promise((d,f)=>{const r=db.transaction('saves','readwrite').objectStore('saves').put(${JSON.stringify(save)},'main');r.onsuccess=d;r.onerror=f});db.close()`)
      await goto(home)
      await run(`for(let i=0;i<200&&!document.querySelector('.dock');i++)await new Promise(d=>setTimeout(d,100));await document.fonts.ready`)
      await wait(scene.settle ?? 2500)
      for (const step of scene.steps(words)) {
        await run(step).catch((error) => console.error(`${lang}/${name}: ${error.message.split('\n')[0]}`))
        await wait(700)
      }
      const inside = await picture({ format: 'png' })
      const [first, second] = CAPTIONS[name][lang].split('\n')
      await screen(1080, 1920, 1)
      await goto(`${home}privacy.html`)
      await run(`document.head.innerHTML='<style>@font-face{font-family:Jua;src:url(/fonts/Jua-Regular.woff2)}@font-face{font-family:JP;src:url(/fonts/MPLUSRounded1c-ja.woff2);font-weight:400 900}*{box-sizing:border-box}body{margin:0;width:1080px;height:1920px;background:linear-gradient(#7ab04a,#3d6b33);position:relative;max-width:none;padding:0}h1{margin:0;position:absolute;inset:50px 0 auto;text-align:center;font:${lang === 'ja' ? '800 82px/112px JP' : '400 92px/100px Jua'};color:#fff6dd;-webkit-text-stroke:18px #4b2e1a;paint-order:stroke fill;border:0}img{position:absolute;left:100px;top:298px;width:880px;height:1581px;border:12px solid #4b2e1a;border-radius:60px;object-fit:cover;object-position:top}</style>'
        document.body.className='';document.body.innerHTML='<h1>${first}<br>${second}</h1><img>'
        const img=document.querySelector('img');img.src='data:image/png;base64,${inside.toString('base64')}';await img.decode();await document.fonts.load('80px Jua');await document.fonts.load('800 80px JP','${first}${second}');await document.fonts.ready`)
      writeFileSync(join(outDir, lang, `${name}.jpg`), await picture({ format: 'jpeg', quality: 90 }))
      console.log(`${lang}/${name}.jpg`)
    }
  }
  await cdp('Browser.close').catch(() => {})
} finally {
  browser.kill()
  server.close()
  await wait(800)
  try { rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }) } catch { /* a temporary folder */ }
}
process.exit(0)
