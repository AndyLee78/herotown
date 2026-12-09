// Which tab the hero screen opens on next, asked by a link elsewhere: a
// story item ready to hand over opens on growth, where the story is
// (2026-12-09). Taken once, then the screen opens on its usual tab again.
export type HeroTab = 'gear' | 'growth' | 'records'

let wanted: HeroTab | null = null
// A part of the tab to scroll to, by its class.
let focus: string | null = null

export function openHeroTab(tab: HeroTab, part?: string): void {
  wanted = tab
  focus = part ?? null
}

export function wantedHeroPart(): string | null {
  return focus
}

// Read while the screen first renders (twice in StrictMode), cleared once it
// is mounted.
export function wantedHeroTab(): HeroTab | null {
  return wanted
}

export function clearHeroTab(): void {
  wanted = null
  focus = null
}
