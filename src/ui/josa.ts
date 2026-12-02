const PAIRED = {
  이: '가',
  은: '는',
  을: '를',
  과: '와',
} as const

export type JosaParticle = keyof typeof PAIRED

// Spelling rules miss these spoken endings. false = no batchim.
const EXCEPTIONS: Record<string, boolean> = {
  Aine: false,
  Ariadne: false,
  Bjarne: false,
  Daphne: false,
  Esme: false,
  Evadne: false,
  Hanne: false,
  Hermione: false,
  Ione: false,
  Pernille: false,
  Selene: false,
  Signe: false,
  Undine: false,
}

export function josa(word: string, particle: JosaParticle): string {
  return `${word}${hasBatchim(word) ? particle : PAIRED[particle]}`
}

function hasBatchim(word: string): boolean {
  if (word in EXCEPTIONS) return EXCEPTIONS[word]
  const last = word.charCodeAt(word.length - 1)
  if (last >= 0xac00 && last <= 0xd7a3) return (last - 0xac00) % 28 !== 0
  return latinBatchim(word.toLowerCase())
}

function latinBatchim(word: string): boolean {
  if (word.endsWith('ng')) return true
  const last = word.at(-1)
  if (last === 'l' || last === 'm' || last === 'n') return true
  if (last === 'e') {
    const before = word.at(-2)
    if (before === 'l' || before === 'n') return true
  }
  return false
}

// Texts written as "{{name}}이(가)" get the right particle once the name is
// filled in; applied to every Korean string (src/ui/i18n.ts).
const WRITTEN = /(\S+?)(이\(가\)|을\(를\)|은\(는\)|와\(과\)|과\(와\)|\(으\)로)/g
const FIRST: Record<string, JosaParticle> = { '이(가)': '이', '을(를)': '을', '은(는)': '은', '와(과)': '과', '과(와)': '과' }

export function resolveParticles(text: string): string {
  return text.replace(WRITTEN, (_match, word: string, written: string) => {
    // Quotes and brackets close the word; the particle follows what is inside.
    const core = word.replace(/[」』)\]"'’”]+$/, '')
    if (!core) return word + written
    if (written === '(으)로') return word + (hasBatchim(core) && !endsWithRieul(core) ? '으로' : '로')
    const particle = FIRST[written]!
    const ending = hasBatchim(core) ? particle : PAIRED[particle]
    return word + ending
  })
}

// "으로" after a final consonant other than ㄹ; "로" after a vowel or ㄹ.
function endsWithRieul(word: string): boolean {
  const last = word.charCodeAt(word.length - 1)
  if (last >= 0xac00 && last <= 0xd7a3) return (last - 0xac00) % 28 === 8
  return word.toLowerCase().endsWith('l')
}
