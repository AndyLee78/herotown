import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('@capacitor/app', () => ({ App: {} }))
vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: () => native } }))
const written = vi.fn(async () => ({ uri: 'file:///cache/family.jpg' }))
const shared = vi.fn(async () => ({}))
vi.mock('@capacitor/filesystem', () => ({ Filesystem: { writeFile: written }, Directory: { Cache: 'CACHE' } }))
vi.mock('@capacitor/share', () => ({ Share: { share: shared } }))

let native = false
const file = new File([new Uint8Array([1, 2, 3])], 'family.jpg', { type: 'image/jpeg' })
const load = async (inApp: boolean, browser: object) => {
  native = inApp
  vi.resetModules()
  vi.stubGlobal('navigator', browser)
  return import('./nativeApp')
}
afterEach(() => { vi.unstubAllGlobals(); written.mockClear(); shared.mockReset(); shared.mockImplementation(async () => ({})) })

describe('sharing a picture', () => {
  it('offers sharing only where the browser takes files', async () => {
    expect((await load(false, {})).canShareImage).toBe(false)
    expect((await load(false, { canShare: () => true })).canShareImage).toBe(true)
  })

  it('takes a closed share sheet as an answer, and only a real failure as a failure', async () => {
    const quit = Object.assign(new Error('closed'), { name: 'AbortError' })
    expect(await (await load(false, { share: async () => { throw quit } })).shareImage(file)).toBe(true)
    expect(await (await load(false, { share: async () => { throw new Error('blocked') } })).shareImage(file)).toBe(false)
  })

  it('writes the picture itself, not its data address, and shares that file in the app', async () => {
    vi.stubGlobal('FileReader', class {
      result = ''
      onload = () => {}
      readAsDataURL() { this.result = 'data:image/jpeg;base64,AQID'; queueMicrotask(() => this.onload()) }
    })
    const app = await load(true, {})
    expect(app.canShareImage).toBe(true)
    expect(await app.shareImage(file)).toBe(true)
    expect(written).toHaveBeenCalledWith({ path: 'family.jpg', data: 'AQID', directory: 'CACHE' })
    expect(shared).toHaveBeenCalledWith({ files: ['file:///cache/family.jpg'] })
    shared.mockRejectedValueOnce(new Error('Share canceled'))
    expect(await app.shareImage(file)).toBe(true)
  })
})
