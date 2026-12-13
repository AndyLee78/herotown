import { App } from '@capacitor/app'
import { Capacitor } from '@capacitor/core'
import { useEffect } from 'react'

// What differs between the web game and the Android app (Docs/android.md).
export const inApp = Capacitor.isNativePlatform()

// The app serves its own files, so the policy opens from the public site.
export const privacyUrl = inApp ? 'https://andylee78.github.io/herotown/privacy.html' : `${import.meta.env.BASE_URL}privacy.html`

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
