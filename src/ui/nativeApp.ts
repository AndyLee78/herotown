import { App } from '@capacitor/app'
import { Capacitor } from '@capacitor/core'
import { useEffect } from 'react'

// What differs between the web game and the Android app (Docs/android.md).
export const inApp = Capacitor.isNativePlatform()

// The app serves its own files, so the policy opens from the public site.
export const privacyUrl = inApp ? 'https://andylee78.github.io/herotown/privacy.html' : `${import.meta.env.BASE_URL}privacy.html`

// Sign-in pages open in the browser and return to the app through this link
// (AndroidManifest.xml; also on Supabase's redirect list, Docs/cloud-save.md).
export const signInReturn = 'com.novelsoft.herotown://login'

export function readSignInReturn(url: string): { code: string } | { error: string } | null {
  if (!url.startsWith(signInReturn)) return null
  const params = new URLSearchParams(url.slice(signInReturn.length).replace(/^[/?#]+/, '').replace('#', '&'))
  const code = params.get('code')
  if (code) return { code }
  return { error: params.get('error_description') ?? params.get('error') ?? 'failed' }
}

const LAUNCHED = 'herotown.signInLaunch'

// Also hears the link that started the app, when Android had closed it meanwhile.
// Android keeps reporting that link after a reload, so it counts only once.
export function onSignInReturn(listener: (result: { code: string } | { error: string }) => void): () => void {
  if (!inApp) return () => {}
  const take = (url: string) => {
    const result = readSignInReturn(url)
    if (result) listener(result)
  }
  const handle = App.addListener('appUrlOpen', (event) => take(event.url))
  void App.getLaunchUrl().then((launch) => {
    if (!launch?.url || localStorage.getItem(LAUNCHED) === launch.url) return
    localStorage.setItem(LAUNCHED, launch.url)
    take(launch.url)
  })
  return () => {
    void handle.then((entry) => entry.remove())
  }
}

// Android's back button closes the window on top; on the village it puts the app away.
export function useBackButton(): void {
  useEffect(() => {
    if (!inApp) return
    const handle = App.addListener('backButton', () => {
      const windows = document.querySelectorAll<HTMLElement>('[role=dialog][aria-modal=true]')
      const top = windows[windows.length - 1]
      if (!top) {
        void App.minimizeApp()
        return
      }
      // A window without a close button waits for an answer.
      top.querySelector<HTMLButtonElement>('.window-head .close')?.click()
    })
    return () => {
      void handle.then((listener) => listener.remove())
    }
  }, [])
}

// A web view cannot download files: the save goes out through the share sheet.
export function shareSave(contents: string): void {
  void (async () => {
    const [{ Filesystem, Directory, Encoding }, { Share }] = await Promise.all([import('@capacitor/filesystem'), import('@capacitor/share')])
    const { uri } = await Filesystem.writeFile({ path: 'herotown-save.json', data: contents, directory: Directory.Cache, encoding: Encoding.UTF8 })
    await Share.share({ files: [uri] })
  })().catch(() => {})
}

// Whether a picture can go to other apps from here: always in the Android app,
// and in browsers that pass files on (phones, mostly).
export const canShareImage = inApp || (() => {
  try {
    return navigator.canShare?.({ files: [new File([''], 'a.jpg', { type: 'image/jpeg' })] }) ?? false
  } catch {
    return false
  }
})()

// False only when sharing broke; closing the sheet without a choice is fine.
export async function shareImage(file: File): Promise<boolean> {
  try {
    if (!inApp) {
      await navigator.share({ files: [file] })
      return true
    }
    const [{ Filesystem, Directory }, { Share }] = await Promise.all([import('@capacitor/filesystem'), import('@capacitor/share')])
    const data = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '')
      reader.onerror = () => reject(reader.error)
      reader.readAsDataURL(file)
    })
    const { uri } = await Filesystem.writeFile({ path: file.name, data, directory: Directory.Cache })
    await Share.share({ files: [uri] })
    return true
  } catch (error) {
    return error instanceof Error && (error.name === 'AbortError' || /cancel/i.test(error.message))
  }
}

export function saveImage(url: string, name: string): void {
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
}
