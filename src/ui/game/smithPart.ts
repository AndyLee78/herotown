// Whether the smith should open at the enhancing card, asked by a link
// elsewhere; taken once, like heroTab.ts (2026-12-21).
let wanted = false

export function openSmithEnhance(): void {
  wanted = true
}

export function wantedSmithPart(): boolean {
  return wanted
}

export function clearSmithPart(): void {
  wanted = false
}
