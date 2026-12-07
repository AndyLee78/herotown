import { describe, expect, it } from 'vitest'
import { upgradePreview } from './upgradePreview'
import { villageRules } from './data'

describe('upgrade preview', () => {
  it('shows what the inn gains from one more level', () => {
    const preview = upgradePreview('inn', 1)
    expect(preview.level).toBe(2)
    expect(preview.lines).toContainEqual({ key: 'visitors', from: 5, to: 6 })
    expect(preview.lines).toContainEqual({ key: 'stay', from: 3, to: 5 })
    expect(preview.fame).toBe(villageRules.buildingFame)
  })

  it('leaves out lines that do not change', () => {
    const lines = upgradePreview('inn', 1).lines.map((line) => line.key)
    expect(lines).not.toContain('deepScout')
    expect(upgradePreview('inn', 2).lines).toContainEqual({ key: 'deepScout', from: 0, to: 1 })
  })

  it('shows only the new values for a first build', () => {
    const preview = upgradePreview('market', 0)
    expect(preview.lines).toEqual([{ key: 'sell', from: null, to: 50 }])
  })

  it('lists recipes, potions and trinkets the level opens', () => {
    expect(upgradePreview('smith', 1).unlocks).toEqual([{ kind: 'recipe', id: 'fine.blade' }, { kind: 'recipe', id: 'fine.mail' }])
    expect(upgradePreview('alchemy', 1).unlocks.map((entry) => entry.id)).toContain('tonic')
    expect(upgradePreview('magic', 2).unlocks.map((entry) => entry.id)).toContain('curseWard')
  })

  it('reads the smith table the way enhancing does', () => {
    expect(upgradePreview('smith', 1).lines).toContainEqual({ key: 'enhance', from: 70, to: 85 })
  })

  it('has no lines for buildings that only give fame', () => {
    expect(upgradePreview('temple', 1).lines).toEqual([])
    expect(upgradePreview('hall', 1).lines).toEqual([])
  })
})
