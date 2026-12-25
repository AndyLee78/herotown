import { audioContext, inBackground, loadSoundPrefs, onSoundChange, soundAllowed } from './sound'

// Background music, played note by note with Web Audio (Docs/sound.md). The
// two pieces are written for this game, so there are no files and no licences.

export type Piece = {
  id: string
  bpm: number
  beats: number
  // One chord per bar: root, then the rest, as MIDI numbers around the third octave.
  chords: readonly (readonly number[])[]
  // One line per bar: "note:beats", r for a rest.
  tune: readonly string[]
}

const G = [43, 55, 59, 62], Em = [40, 55, 59, 64], C = [36, 55, 60, 64], D = [38, 54, 57, 62]
const Bm = [47, 54, 59, 62], A = [45, 52, 57, 61], Fm = [42, 54, 57, 61]

export const PIECES: readonly Piece[] = [
  {
    id: 'morning', bpm: 84, beats: 4,
    chords: [G, Em, C, D, G, Bm, C, D, Em, C, G, D, C, D, G, G],
    tune: [
      'D5:1 B4:.5 D5:.5 G5:1.5 r:.5', 'E5:1 D5:.5 B4:.5 G4:2', 'C5:1 E5:.5 D5:.5 C5:1 G4:1', 'A4:1.5 B4:.5 A4:2',
      'D5:1 B4:.5 D5:.5 G5:1 A5:1', 'B5:1 A5:.5 F#5:.5 D5:2', 'E5:1 G5:.5 E5:.5 D5:1 C5:1', 'D5:3 r:1',
      'G5:1.5 F#5:.5 E5:1 B4:1', 'E5:1.5 D5:.5 C5:2', 'B4:1 D5:1 G5:1 D5:1', 'F#5:1.5 E5:.5 D5:2',
      'E5:1 G5:1 A5:1 G5:1', 'F#5:1 E5:.5 F#5:.5 A5:2', 'G5:1 D5:.5 B4:.5 G4:2', 'B4:1 D5:1 G5:2',
    ],
  },
  {
    id: 'evening', bpm: 76, beats: 3,
    chords: [D, A, Bm, G, D, G, Em, A, Bm, Fm, G, D, G, Em, A, D],
    tune: [
      'F#5:2 E5:1', 'E5:1 C#5:1 A4:1', 'D5:2 F#5:1', 'B4:3',
      'A4:1 D5:1 F#5:1', 'G5:2 F#5:1', 'E5:1 G5:1 B4:1', 'E5:3',
      'F#5:2 D5:1', 'C#5:1 A4:1 C#5:1', 'D5:2 B4:1', 'A4:3',
      'B4:1 D5:1 G5:1', 'F#5:1 E5:1 B4:1', 'C#5:1 E5:1 A4:1', 'D5:3',
    ],
  },
]

const STEPS: Record<string, number> = { C: 0, 'C#': 1, D: 2, E: 4, F: 5, 'F#': 6, G: 7, A: 9, B: 11 }

export type Note = { at: number; beats: number; midi: number; part: 'tune' | 'harp' | 'bass' | 'pad' }

// Everything one bar plays, in beats from its start.
export function barNotes(piece: Piece, bar: number): Note[] {
  const chord = piece.chords[bar]!
  const [root, ...upper] = chord as [number, ...number[]]
  const notes: Note[] = [{ at: 0, beats: piece.beats, midi: root, part: 'bass' }]
  for (const midi of upper) notes.push({ at: 0, beats: piece.beats, midi, part: 'pad' })
  for (let half = 0; half < piece.beats * 2; half += 1) {
    // Up the chord and back down.
    const turn = half % (upper.length * 2 - 2)
    notes.push({ at: half / 2, beats: 1, midi: upper[turn < upper.length ? turn : upper.length * 2 - 2 - turn]! + 12, part: 'harp' })
  }
  let at = 0
  for (const token of piece.tune[bar]!.split(' ')) {
    const [name, length] = token.split(':') as [string, string]
    const beats = Number(length)
    if (name !== 'r') notes.push({ at, beats, midi: 12 * (Number(name.at(-1)) + 1) + STEPS[name.slice(0, -1)]!, part: 'tune' })
    at += beats
  }
  return notes
}

// Each piece twice, the second time without the tune's lead for half of it,
// then a breath of silence before the next.
export function barPlan(piece: Piece): { bar: number; tune: boolean }[] {
  const bars = piece.chords.map((_, bar) => bar)
  return [...bars.map((bar) => ({ bar, tune: true })), ...bars.map((bar) => ({ bar, tune: bar >= bars.length / 2 }))]
}

const REST_SECONDS = 8
const AHEAD_SECONDS = 2.5
const TICK_MS = 700

export function playNote(context: BaseAudioContext, output: AudioNode, note: Note, start: number, beat: number) {
  const freq = 440 * 2 ** ((note.midi - 69) / 12)
  const held = note.beats * beat
  if (note.part === 'tune') {
    tone(context, output, 'triangle', freq, start, 0.012, Math.max(0.9, held * 1.3), 0.16)
    tone(context, output, 'sine', freq * 2, start, 0.008, 0.45, 0.035)
  } else if (note.part === 'harp') {
    tone(context, output, 'sine', freq, start, 0.01, 0.8, 0.045)
  } else if (note.part === 'bass') {
    tone(context, output, 'triangle', freq, start, 0.03, held, 0.13)
  } else {
    tone(context, output, 'sine', freq, start, held * 0.35, held * 1.15, 0.03)
  }
}

function tone(context: BaseAudioContext, output: AudioNode, type: OscillatorType, freq: number, start: number, attack: number, length: number, gain: number) {
  const osc = context.createOscillator()
  const amp = context.createGain()
  osc.type = type
  osc.frequency.value = freq
  amp.gain.setValueAtTime(0.0001, start)
  amp.gain.linearRampToValueAtTime(gain, start + attack)
  amp.gain.exponentialRampToValueAtTime(0.0001, start + length)
  osc.connect(amp)
  amp.connect(output)
  osc.start(start)
  osc.stop(start + length + 0.03)
}

// A soft echo, so the plucks do not sound dry.
export function musicRoom(context: BaseAudioContext, output: AudioNode): AudioNode {
  const room = context.createGain()
  const echo = context.createDelay(1)
  const back = context.createGain()
  const soft = context.createBiquadFilter()
  echo.delayTime.value = 0.31
  back.gain.value = 0.28
  soft.type = 'lowpass'
  soft.frequency.value = 2200
  room.connect(output)
  room.connect(echo)
  echo.connect(soft)
  soft.connect(back)
  back.connect(echo)
  back.connect(output)
  return room
}

let volume: GainNode | null = null
let room: AudioNode | null = null
let timer: ReturnType<typeof setInterval> | undefined
let piece = 0
let step = 0
let nextAt = 0

function audible(): boolean {
  const prefs = loadSoundPrefs()
  return soundAllowed({ ...prefs, volume: prefs.music }, inBackground())
}

function tick() {
  const context = audioContext()
  if (!context || !volume || !room || context.state !== 'running') return
  const on = audible()
  volume.gain.setTargetAtTime(on ? loadSoundPrefs().music / 100 : 0, context.currentTime, on ? 0.6 : 0.05)
  // Nobody listening: write no more notes and pick the tune up here later.
  if (!on) return
  if (nextAt < context.currentTime) nextAt = context.currentTime + 0.15
  while (nextAt < context.currentTime + AHEAD_SECONDS) {
    const now = PIECES[piece]!
    const plan = barPlan(now)
    const beat = 60 / now.bpm
    const { bar, tune } = plan[step]!
    for (const note of barNotes(now, bar)) {
      if (note.part !== 'tune' || tune) playNote(context, room, note, nextAt + note.at * beat, beat)
    }
    nextAt += now.beats * beat
    step += 1
    if (step >= plan.length) {
      step = 0
      piece = (piece + 1) % PIECES.length
      nextAt += REST_SECONDS
    }
  }
}

// Call from a tap: browsers allow sound only after one. Later calls do nothing.
export function startMusic() {
  if (timer !== undefined) return
  const context = audioContext()
  if (!context) return
  volume = context.createGain()
  volume.gain.value = 0
  volume.connect(context.destination)
  room = musicRoom(context, volume)
  timer = setInterval(tick, TICK_MS)
  onSoundChange(tick)
  tick()
}
