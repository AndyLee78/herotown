// What each store screenshot shows (tools/store-shots.mjs). Steps run inside the game page.
const dock = (n) => `document.querySelectorAll('.dock button')[${n}].click()`
const tab = (n) => `document.querySelectorAll('.tabs [role=tab]')[${n}].click()`
const press = (text) => `[...document.querySelectorAll('.window button, .window [role=button], .window li, .window article')].find((one) => one.textContent.startsWith(${JSON.stringify(text)})).click()`
// Hint cards and number badges stand in front of the town.
const TOWN_ONLY = `document.head.insertAdjacentHTML('beforeend', '<style>.guide,.badge{display:none!important}</style>')`

// Everything that would cover the picture has been read already.
export const tidy = (save) => ({ ...save, firstHero: null, passings: [], returns: [], casualties: [], comingOfAge: [], incident: null, rewardChoices: [], proposals: [] })

export const SCENES = {
  '1-village': { settle: 6000, steps: () => [TOWN_ONLY] },
  '2-replay': { steps: () => [dock(3), tab(2), `document.querySelector('.window .btn.small').click()`, `document.querySelector('.window canvas').scrollIntoView({ block: 'center' }); await new Promise((done) => setTimeout(done, 4000))`] },
  '3-inn': { steps: () => [dock(1)] },
  '4-hero': { steps: () => [dock(2), `document.querySelector('.hero-lines button, .hero-lines > *').click()`] },
  '5-house': { steps: (t) => [dock(0), press(t.screen.houses)] },
  '6-prep': { steps: () => [dock(3), tab(1)] },
  '7-smith': { steps: () => [dock(4)] },
}
