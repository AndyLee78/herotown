import { describe, expect, it } from 'vitest'
import { openAll } from './unlocks'
import { freshState, migrate, reduce } from './game'
import { guideStatus, guideSteps } from './guide'

const now = 1_700_000_000_000

describe('first-play guide', () => {
  it('starts on hiring and does nothing until the goal is met', () => {
    const start = freshState(3, now)
    const status = guideStatus(start)
    expect(status.step?.id).toBe('hire')
    expect(status.done).toBe(false)
    expect(reduce(start, { type: 'claimGuide' })).toEqual(start)
  })

  it('pays the reward once and moves on', () => {
    const start = freshState(3, now)
    const hired = reduce(start, { type: 'hire', id: start.visitors[0]?.id ?? '', now })
    expect(guideStatus(hired).done).toBe(true)
    const claimed = reduce(hired, { type: 'claimGuide' })
    expect(claimed.gold).toBe(hired.gold + (guideSteps[0]?.reward.gold ?? 0))
    // The guide follows the unlock chain: the team, the cave, then the wish (Docs/unlock.md U5).
    expect(guideStatus(claimed).step?.id).toBe('team')
    expect(guideStatus(claimed).current).toBe(1)
    expect(guideStatus(claimed).done).toBe(false)
    expect(reduce(claimed, { type: 'claimGuide' }).guideStep).toBe(1)
    // One wish at the fountain clears its step; it pays nothing, the coins are the reward.
    const atWish = { ...claimed, guideStep: guideSteps.findIndex((step) => step.id === 'wish') }
    const wished = reduce(atWish, { type: 'wish', now })
    expect(guideStatus(wished).done).toBe(true)
    expect(reduce(wished, { type: 'claimGuide' }).gold).toBe(wished.gold)
  })

  it('counts construction and cleared dungeons', () => {
    const at = (id: string) => guideSteps.findIndex((step) => step.id === id)
    const start = openAll({ ...freshState(3, now), guideStep: at('build') })
    expect(guideStatus(start).done).toBe(false)
    expect(guideStatus(reduce(start, { type: 'build', id: 'house', now })).done).toBe(true)
    const cave = { ...start, guideStep: at('cave'), cleared: ['hill_cave'] }
    expect(guideStatus(cave).done).toBe(true)
  })

  it('ends after the last step', () => {
    const finished = { ...freshState(3, now), guideStep: guideSteps.length }
    expect(guideStatus(finished).step).toBeNull()
    expect(reduce(finished, { type: 'claimGuide' })).toEqual(finished)
  })

  it('starts older saves at the first step', () => {
    const old = { ...freshState(3, now), version: 4 } as Record<string, unknown>
    delete old.guideStep
    expect(migrate(old, now).guideStep).toBe(0)
  })

  it('moves an older save to the first step of the shorter guide it had not claimed (save 40)', () => {
    // Old list: hire, wish, team, cave, build, guild, auto, mine, ...
    const onSmith = migrate({ ...freshState(3, now), version: 39, guideStep: 8 } as Record<string, unknown>, now)
    expect(guideSteps[onSmith.guideStep]?.id).toBe('house')
    const onWish = migrate({ ...freshState(3, now), version: 39, guideStep: 1 } as Record<string, unknown>, now)
    expect(guideSteps[onWish.guideStep]?.id).toBe('team')
    const done = migrate({ ...freshState(3, now), version: 39, guideStep: 20 } as Record<string, unknown>, now)
    expect(done.guideStep).toBe(guideSteps.length)
  })

  it('keeps an older player on the same step after the fountain step was added', () => {
    const past = { ...freshState(3, now), version: 9, guideStep: 3 } as Record<string, unknown>
    expect(guideSteps[migrate(past, now).guideStep]?.id).toBe('build')
    const first = { ...freshState(3, now), version: 9, guideStep: 0 } as Record<string, unknown>
    expect(migrate(first, now).guideStep).toBe(0)
    const current = { ...freshState(3, now), guideStep: 3 } as Record<string, unknown>
    expect(migrate(current, now).guideStep).toBe(3)
  })
})
