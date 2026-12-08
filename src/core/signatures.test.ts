import { describe, expect, it } from 'vitest'
import { applyAuras, createHeroUnit, simulateFloor } from './combat'
import { classById, classList } from './data'
import { DEFAULT_TACTICS } from './dungeon'
import { createHero } from './hero'
import { createRng } from './rng'
import type { ClassId, Hero, LogEntry } from './types'

// Docs/skills.md "직업 고유 효과": skills many classes shared became effects only one class has.

const stats = { str: 14, agi: 12, vit: 14, int: 12, wil: 12, wis: 14 }

// A hero who learned the branch of `skillId` up to that step.
function hero(id: string, classId: ClassId, skillId: string, level = 14): Hero {
  const skills = classById(classId).skills
  const target = skills.find((skill) => skill.id === skillId)!
  const learned = [skills.find((skill) => skill.branch == null)!.id, ...skills.filter((skill) => skill.branch === target.branch && (skill.tier ?? 0) <= (target.tier ?? 0)).map((skill) => skill.id)]
  return createHero({ id, name: id, gender: 'male', classId, age: 25, potentials: stats, level, training: level - 1, learned })
}

function fight(units: ReturnType<typeof createHeroUnit>[], monsters: string[], seed = 1): LogEntry[] {
  applyAuras(units)
  const log: LogEntry[] = []
  simulateFloor(units, monsters, DEFAULT_TACTICS, createRng(seed), log, 1)
  return log
}

describe('class-unique skill effects', () => {
  it('leaves no plain skill effect shared by more than four classes', () => {
    const owners = new Map<string, Set<string>>()
    for (const klass of classList) {
      for (const skill of klass.skills) {
        if (skill.branch == null) continue
        for (const key of Object.keys(skill.effect ?? {})) {
          if (key === 'threat') continue // every tank's taunt
          owners.set(key, (owners.get(key) ?? new Set()).add(klass.id))
        }
      }
    }
    const crowded = [...owners].filter(([, classes]) => classes.size > 4).map(([key]) => key)
    expect(crowded).toEqual([])
  })

  it('gives fights without the new effects no signature at all', () => {
    const plain = createHeroUnit({ hero: hero('w', 'warrior', 'warrior.guard'), row: 'front' }, 0)
    expect(plain.sig).toBeUndefined()
    const cleaver = createHeroUnit({ hero: hero('w', 'warrior', 'warrior.slam'), row: 'front' }, 0)
    expect(cleaver.sig?.cleave).toBeGreaterThan(0)
  })

  it('carries a cleave into a second foe', () => {
    const warrior = createHeroUnit({ hero: hero('w', 'warrior', 'warrior.slam'), row: 'front' }, 0)
    const log = fight([warrior], ['wolf', 'wolf'])
    // Some turn of the warrior's lands on two different foes in one tick.
    const hits = log.filter((entry) => entry.key === 'log.attack' && entry.params?.actorId === 'w')
    const byTick = new Map<number, Set<unknown>>()
    for (const entry of hits) byTick.set(entry.tick, (byTick.get(entry.tick) ?? new Set()).add(entry.params?.targetId))
    expect([...byTick.values()].some((targets) => targets.size >= 2)).toBe(true)
  })

  it('sends a spirit beast and marks prey', () => {
    const druid = createHeroUnit({ hero: hero('d', 'druid', 'druid.wild'), row: 'back' }, 1)
    const tracker = createHeroUnit({ hero: hero('t', 'tracker', 'tracker.mark'), row: 'back' }, 2)
    const tank = createHeroUnit({ hero: hero('w', 'warrior', 'warrior.guard'), row: 'front' }, 0)
    const log = fight([tank, druid, tracker], ['bandit_chief', 'bandit_thug', 'bandit_thug'])
    expect(log.some((entry) => entry.key === 'log.spirit')).toBe(true)
    expect(log.some((entry) => entry.key === 'log.prey')).toBe(true)
  })

  it('pulls an ally back from the brink once a floor', () => {
    const paladin = createHeroUnit({ hero: hero('p', 'paladin', 'paladin.grace'), row: 'front' }, 0)
    const archer = createHeroUnit({ hero: hero('a', 'archer', 'archer.aim'), row: 'back' }, 1)
    archer.hp = Math.round(archer.maxHp * 0.1)
    const log = fight([paladin, archer], ['bandit_thug'])
    expect(log.filter((entry) => entry.key === 'log.rescue')).toHaveLength(1)
  })

  it('shares a party-wide effect with everyone', () => {
    const alchemist = createHeroUnit({ hero: hero('al', 'alchemist', 'alchemist.draught'), row: 'back' }, 1)
    const tank = createHeroUnit({ hero: hero('w', 'warrior', 'warrior.guard'), row: 'front' }, 0)
    applyAuras([tank, alchemist])
    expect(tank.sig?.headStart).toBe(alchemist.sig?.headStart)
    expect(tank.sig?.headStart).toBeGreaterThan(0)
  })
})
