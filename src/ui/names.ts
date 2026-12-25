import i18n from 'i18next'
import korean from '../locales/names.ko.json'

// Heroes are named in Roman letters in the save and in core; the screen shows
// them in the player's own script (Docs/languages.md, 2026-12-26).
export type NameTable = Readonly<Record<string, string>>

const tables: Partial<Record<string, NameTable>> = { ko: korean }

export function addNameTable(language: string, table: NameTable) {
  tables[language] = table
}

export function nameTable(language: string): NameTable | undefined {
  return tables[language.split('-')[0]!]
}

// Text the player typed stays as typed.
const TYPED = new Set(['nickname'])
const seen = new WeakMap<NameTable, WeakMap<object, unknown>>()

// A copy of a state for the screen, with every known name written in the
// table's script. Parts without names are the very same objects, and a part
// seen before is not walked again. Never save or reduce what this returns.
export function withLocalNames<T>(value: T, table: NameTable | undefined): T {
  if (!table) return value
  let cache = seen.get(table)
  if (!cache) seen.set(table, (cache = new WeakMap()))
  return walk(value, table, cache) as T
}

function walk(value: unknown, table: NameTable, cache: WeakMap<object, unknown>): unknown {
  if (typeof value === 'string') return Object.hasOwn(table, value) ? table[value] : value
  if (value == null || typeof value !== 'object') return value
  const known = cache.get(value)
  if (known !== undefined) return known
  let copy: unknown = value
  if (Array.isArray(value)) {
    for (let index = 0; index < value.length; index += 1) {
      const next = walk(value[index], table, cache)
      if (next !== value[index]) {
        if (copy === value) copy = value.slice()
        ;(copy as unknown[])[index] = next
      }
    }
  } else {
    for (const key of Object.keys(value)) {
      if (TYPED.has(key)) continue
      const before = (value as Record<string, unknown>)[key]
      const next = walk(before, table, cache)
      if (next !== before) {
        if (copy === value) copy = { ...value }
        ;(copy as Record<string, unknown>)[key] = next
      }
    }
  }
  cache.set(value, copy)
  return copy
}

export function localNames<T>(value: T): T {
  return withLocalNames(value, nameTable(i18n.language))
}
