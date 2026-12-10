// Which tab the expedition screen opens on next, asked by a link elsewhere:
// a party chip on the hero window opens the party's setup (2026-12-10).
// Taken once, then the screen opens on its list again.
export type BattleTab = 'prep'

let wanted: BattleTab | null = null

export function openBattleTab(tab: BattleTab): void {
  wanted = tab
}

// Read while the screen first renders (twice in StrictMode), cleared once it
// is mounted.
export function wantedBattleTab(): BattleTab | null {
  return wanted
}

export function clearBattleTab(): void {
  wanted = null
}
