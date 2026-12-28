// Makes the Play Store file, only when a release is asked for (Docs/android.md):
//   npm run release -- patch|minor|major [--above=N] [--dry]
// --above is the highest build number in the Play console: the new one goes over it.
// Raises the version, builds and signs, saves release/herotown-v<name>-<code>.aab,
// and moves the "다음 버전" notes in release/versions.txt under the new version.
import { spawnSync } from 'node:child_process'
import { copyFileSync, existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const at = (path) => resolve(root, path)
const NEXT = '[다음 버전]'
const EMPTY = '- (아직 없음)'

export function nextVersion(gradle, step, above = 0) {
  const code = Number(/versionCode (\d+)/.exec(gradle)?.[1])
  const [major, minor = 0, patch = 0] = (/versionName "([\d.]+)"/.exec(gradle)?.[1] ?? '').split('.').map(Number)
  if (!code || !major) throw new Error('android/app/build.gradle에서 버전을 찾을 수 없습니다.')
  const name = { major: `${major + 1}.0.0`, minor: `${major}.${minor + 1}.0`, patch: `${major}.${minor}.${patch + 1}` }[step]
  if (!name) throw new Error('patch, minor, major 중 하나를 적어 주세요.')
  if (!Number.isInteger(above) || above < 0) throw new Error('--above에는 콘솔에서 가장 높은 버전 번호를 적어 주세요.')
  return { name, code: Math.max(code, above) + 1 }
}

export const withVersion = (gradle, { name, code }) =>
  gradle.replace(/versionCode \d+/, `versionCode ${code}`).replace(/versionName "[^"]*"/, `versionName "${name}"`)

// The waiting notes become the new version's entry, and an empty list starts again.
export function stampNotes(text, { name, code }, date, file) {
  const start = text.indexOf(NEXT)
  if (start < 0) throw new Error(`release/versions.txt에 ${NEXT} 칸이 없습니다.`)
  const rest = text.slice(start + NEXT.length)
  const end = rest.search(/^\[/m)
  const notes = (end < 0 ? rest : rest.slice(0, end)).trim()
  if (!notes || notes === EMPTY) throw new Error(`release/versions.txt의 ${NEXT} 칸에 바뀐 내용을 먼저 적어 주세요.`)
  const older = end < 0 ? '' : rest.slice(end)
  return `${text.slice(0, start)}${NEXT}\n${EMPTY}\n\n\n[${name}] 빌드 ${code} · ${date}\n파일: ${file}\n\n${notes}\n\n\n${older}`.trimEnd() + '\n'
}

function run(command, cwd, env = {}) {
  const result = spawnSync(command, { cwd, stdio: 'inherit', shell: true, env: { ...process.env, ...env } })
  if (result.status !== 0) throw new Error(`실패: ${command}`)
}

// jarsigner also exits with 0 for an unsigned file, so its words are what counts.
export function isSigned(file, jdk) {
  const result = spawnSync(`${jdk}/bin/jarsigner`, ['-J-Duser.language=en', '-verify', file], { encoding: 'utf8' })
  return result.status === 0 && /jar verified/.test(result.stdout)
}

function release(step, dry, above) {
  const gradlePath = at('android/app/build.gradle')
  const notesPath = at('release/versions.txt')
  const gradle = readFileSync(gradlePath, 'utf8')
  const notes = readFileSync(notesPath, 'utf8')
  const version = nextVersion(gradle, step, above)
  const file = `herotown-v${version.name}-${version.code}.aab`
  const now = new Date()
  const date = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((part) => String(part).padStart(2, '0')).join('-')
  const stamped = stampNotes(notes, version, date, file)
  if (!existsSync(at('android/keystore.properties'))) throw new Error('서명 키 설정(android/keystore.properties)이 없습니다.')
  if (existsSync(at(`release/${file}`))) throw new Error(`이미 있는 파일입니다: release/${file}`)
  console.log(`${version.name} (빌드 ${version.code}) → release/${file}`)
  if (dry) {
    console.log(stamped)
    return
  }
  const jdk = process.env.HEROTOWN_JDK ?? 'D:/Android Studio/jbr'
  const env = { JAVA_HOME: jdk, GRADLE_USER_HOME: process.env.GRADLE_USER_HOME ?? 'D:/Dev/.gradle' }
  const gradlew = process.platform === 'win32' ? '.\\gradlew.bat' : './gradlew'
  const bundle = at('android/app/build/outputs/bundle/release/app-release.aab')
  run('npm test', root)
  writeFileSync(gradlePath, withVersion(gradle, version))
  try {
    // An old file left here could pass for the new one.
    rmSync(bundle, { force: true })
    run('npm run android:sync', root)
    run(`${gradlew} bundleRelease assembleRelease --console=plain`, at('android'), env)
    if (!isSigned(bundle, jdk)) throw new Error('만든 파일이 서명되지 않았습니다.')
    copyFileSync(bundle, at(`release/${file}`))
    writeFileSync(notesPath, stamped)
  } catch (error) {
    // A failed release uses up no version number.
    writeFileSync(gradlePath, gradle)
    throw error
  } finally {
    spawnSync(`${gradlew} --stop`, { cwd: at('android'), shell: true, env: { ...process.env, ...env } })
  }
  console.log(`완료: release/${file}`)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2)
  try {
    release(args.find((arg) => !arg.startsWith('--')), args.includes('--dry'), Number(args.find((arg) => arg.startsWith('--above='))?.slice(8) ?? 0))
  } catch (error) {
    console.error(error.message)
    process.exit(1)
  }
}
