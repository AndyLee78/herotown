// How often the village is drawn (Docs/village.md, 2026-12-24). The browser
// calls back as often as the screen refreshes, 144 or 240 times a second on
// some monitors, and drawing every time kept the computer busy for nothing.

// Just watching the town.
export const CALM_FPS = 30
// While the view moves or buildings are being placed.
export const LIVELY_FPS = 60
// How long the smooth pace lasts after the view last moved.
export const LIVELY_MS = 500
// Callbacks come a little early or late, so a frame almost due is drawn.
const SLACK_MS = 4

export class FramePace {
  private now = 0
  private last = -Infinity
  private livelyUntil = -Infinity

  // The view moved, or a finger touched it.
  stir() {
    this.livelyUntil = this.now + LIVELY_MS
  }

  // Whether to draw at this callback; `now` is the callback's own time.
  due(now: number, lively = false): boolean {
    this.now = now
    const fps = lively || now < this.livelyUntil ? LIVELY_FPS : CALM_FPS
    const since = now - this.last
    if (since >= 0 && since < 1000 / fps - SLACK_MS) return false
    this.last = now
    return true
  }
}
