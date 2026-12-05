import { describe, expect, it } from 'vitest'
import { marketRules } from './data'
import { freshState, migrate, reduce, SAVE_VERSION, townLevelOf, type GameState } from './game'
import { orderPrice, ordersBought } from './market'

// Special orders at the market (Docs/market.md, 2026-12-05).

const monday = new Date(2026, 11, 7, 10).getTime()

function town(level: number, gold = 1_000_000): GameState {
  const base = freshState(5, monday)
  let fame = 0
  while (townLevelOf({ fame, promoted: 99 }).level < level) fame += 10
  return { ...base, fame, promoted: 99, gold, lastTickAt: monday, buildings: { ...base.buildings, market: 1 } }
}

describe('special orders', () => {
  it('open with the monuments and need a market', () => {
    expect(reduce(town(marketRules.orders.unlockTown - 1), { type: 'specialOrder', item: 'flame' }).notice).toBe('locked')
    const shut = town(10)
    expect(reduce({ ...shut, buildings: { ...shut.buildings, market: 0 } }, { type: 'specialOrder', item: 'flame' }).notice).toBe('noMarket')
  })

  it('sells a bundle for gold, dearer each time this week', () => {
    const start = town(10)
    const item = marketRules.orders.items.flame
    const first = reduce(start, { type: 'specialOrder', item: 'flame' })
    expect(first.notice).toBeNull()
    expect(first.gold).toBe(start.gold - item.gold)
    expect(first.vault.flame).toBe(start.vault.flame + item.amount)
    expect(orderPrice(first, 'flame')).toBe(item.gold * marketRules.orders.growth)
    // Other items keep their own count.
    expect(orderPrice(first, 'frost')).toBe(marketRules.orders.items.frost.gold)
    expect(reduce(town(10, item.gold - 1), { type: 'specialOrder', item: 'flame' }).notice).toBe('poor')
  })

  it('stops at the weekly cap and starts again on Monday', () => {
    let state = town(10)
    for (let i = 0; i < marketRules.orders.perWeek; i += 1) state = reduce(state, { type: 'specialOrder', item: 'abyss' })
    expect(ordersBought(state, 'abyss')).toBe(marketRules.orders.perWeek)
    expect(orderPrice(state, 'abyss')).toBeNull()
    expect(reduce(state, { type: 'specialOrder', item: 'abyss' }).notice).toBe('soldOut')
    const sunday = { ...state, lastTickAt: monday + 6 * 86_400_000 }
    expect(orderPrice(sunday, 'abyss')).toBeNull()
    const next = { ...state, lastTickAt: monday + 7 * 86_400_000 }
    expect(orderPrice(next, 'abyss')).toBe(marketRules.orders.items.abyss.gold)
  })

  it('keeps the week in the save', () => {
    const state = reduce(reduce(town(10), { type: 'specialOrder', item: 'light' }), { type: 'specialOrder', item: 'light' })
    const read = migrate(JSON.parse(JSON.stringify({ ...state, version: SAVE_VERSION })), monday)
    expect(ordersBought(read, 'light')).toBe(2)
  })
})
