import * as THREE from 'three'
import { buildBody, idlePose, type BodySpec, type Rig } from './character'
import { Builder } from './kit'

// Monster models, one per monster id in src/data/monsters.json. Humanoid
// monsters reuse the hero body; animals and spirits have their own shapes.

export type Creature = {
  kind: 'beast' | 'flyer' | 'blob' | 'spider' | 'ghost' | 'golem' | 'wisp'
  group: THREE.Group
  body: THREE.Group
  legs: THREE.Group[]
  wings: THREE.Group[]
  height: number
  hover: number
}

export type Actor = Rig | Creature

const BONE = '#e9e4d4'

const HUMANOIDS: Record<string, Omit<BodySpec, 'head' | 'stoop' | 'style' | 'beard'> & Partial<Pick<BodySpec, 'stoop' | 'beard' | 'style'>>> = {
  miner: {
    outfit: { body: '#6b5a44', trim: '#3a3028', pants: '#4a4038', weapon: 'pick', hat: 'helmet' },
    skin: '#d49d6e',
    eye: '#2a2522',
    hair: '#3d3028',
    beard: true,
    scale: 1,
  },
  brigand: {
    outfit: { body: '#5a3a3a', trim: '#2e2626', pants: '#3a3030', weapon: 'sword', hat: 'hood' },
    skin: '#ecc39b',
    eye: '#2a2522',
    hair: null,
    scale: 1,
  },
  skeleton: {
    outfit: { body: BONE, trim: '#b9b2a0', pants: BONE, weapon: 'rusty' },
    skin: BONE,
    eye: '#2a2a2a',
    eyeSize: 1.5,
    hair: null,
    ribs: true,
    shoe: '#cfc8b4',
    scale: 1,
  },
  zombie: {
    outfit: { body: '#5a6a7a', trim: '#3e4a3a', pants: '#4a4a3a', weapon: 'none' },
    skin: '#8fb07a',
    eye: '#d9e07a',
    eyeGlow: true,
    hair: '#3a3a2a',
    style: 'bald',
    stoop: 0.15,
    scale: 1,
  },
  ghoul: {
    outfit: { body: '#4a4458', trim: '#2e2a38', pants: '#3a3646', weapon: 'none' },
    skin: '#9aa3b0',
    eye: '#ff6a4a',
    eyeGlow: true,
    hair: null,
    stoop: 0.3,
    scale: 1.05,
  },
  barrow_lord: {
    outfit: { body: '#6d7480', trim: '#d9b54a', pants: '#4f5560', weapon: 'sword', pads: true, hat: 'crown' },
    skin: BONE,
    eye: '#ff4b3a',
    eyeGlow: true,
    eyeSize: 1.4,
    hair: null,
    ribs: false,
    shoe: '#3a3d44',
    scale: 1.5,
  },
  crypt_lord: {
    outfit: { body: '#3d2a5c', trim: '#b48cff', pants: '#2e2046', weapon: 'staff', robe: true, hat: 'crown' },
    skin: BONE,
    eye: '#b48cff',
    eyeGlow: true,
    eyeSize: 1.4,
    hair: null,
    scale: 1.5,
  },
  mine_boss: {
    outfit: { body: '#76716a', trim: '#5e5953', pants: '#6a655e', weapon: 'none', pads: true },
    skin: '#8a857d',
    eye: '#ff8a3d',
    eyeGlow: true,
    eyeSize: 1.3,
    hair: null,
    shoe: '#5e5953',
    scale: 1.8,
  },
  bandit_thug: {
    outfit: { body: '#6a4a34', trim: '#3a2a22', pants: '#4a3830', weapon: 'mace', hat: 'hood' },
    skin: '#d4a07a',
    eye: '#2a1e18',
    hair: null,
    scale: 1.05,
  },
  crossbowman: {
    outfit: { body: '#5a5450', trim: '#8a3a34', pants: '#3e3a38', weapon: 'bow', quiver: true },
    skin: '#ecc39b',
    eye: '#2a2522',
    hair: '#3a3028',
    style: 'short',
    scale: 1,
  },
  cutthroat: {
    outfit: { body: '#3a2a2e', trim: '#7a2e2e', pants: '#2a2224', weapon: 'dagger', scarf: true, hat: 'hood' },
    skin: '#c99470',
    eye: '#1a1210',
    hair: null,
    scale: 0.95,
  },
  bandit_chief: {
    outfit: { body: '#5a2e2e', trim: '#c9a43a', pants: '#3a2828', weapon: 'pick', pads: true, robe: true },
    skin: '#d4a07a',
    eye: '#2a1e18',
    hair: '#2a2220',
    style: 'long',
    beard: true,
    scale: 1.45,
  },
  grave_knight: {
    outfit: { body: '#5a6a62', trim: '#3a4a42', pants: '#4a544c', weapon: 'rusty', pads: true, hat: 'helmet' },
    skin: '#c8c4b4',
    eye: '#7dff9a',
    eyeGlow: true,
    eyeSize: 1.3,
    hair: null,
    shoe: '#3a4440',
    scale: 1.12,
  },
  bone_archer: {
    outfit: { body: BONE, trim: '#8aa39a', pants: BONE, weapon: 'bow', quiver: true },
    skin: BONE,
    eye: '#7fe3ff',
    eyeGlow: true,
    eyeSize: 1.4,
    hair: null,
    ribs: true,
    shoe: '#cfc8b4',
    scale: 1,
  },
  citadel_lord: {
    outfit: { body: '#2a2438', trim: '#7a5ab8', pants: '#1e1a28', weapon: 'sword', pads: true, robe: true, hat: 'helmet' },
    skin: '#9aa3b0',
    eye: '#c79bff',
    eyeGlow: true,
    eyeSize: 1.5,
    hair: null,
    shoe: '#1a1620',
    scale: 1.55,
  },
  // Side dungeons (Docs/dungeons.md, 2026-12-03).
  goblin: {
    outfit: { body: '#5a4a30', trim: '#8a6a3a', pants: '#3a3020', weapon: 'dagger', scarf: true },
    skin: '#6a9a3a',
    eye: '#ffd23a',
    eyeGlow: true,
    hair: null,
    style: 'bald',
    scale: 0.7,
  },
  goblin_shaman: {
    outfit: { body: '#4a3a5a', trim: '#7dff9a', pants: '#2e2438', weapon: 'staff', robe: true, hat: 'wizard' },
    skin: '#6a9a3a',
    eye: '#7dff9a',
    eyeGlow: true,
    hair: null,
    style: 'bald',
    stoop: 0.08,
    scale: 0.72,
  },
  hobgoblin: {
    outfit: { body: '#5a3a2a', trim: '#3a2a20', pants: '#3a2a20', weapon: 'axe', pads: true, hat: 'helmet' },
    skin: '#4a7a3a',
    eye: '#ff8a3d',
    hair: null,
    scale: 1.1,
  },
  goblin_king: {
    outfit: { body: '#6a2a2a', trim: '#d9b54a', pants: '#3a2020', weapon: 'mace', pads: true, robe: true, hat: 'crown' },
    skin: '#5a8a3a',
    eye: '#ffd23a',
    eyeGlow: true,
    hair: null,
    scale: 1.3,
  },
  lich_scholar: {
    outfit: { body: '#2a2040', trim: '#c79bff', pants: '#1a1428', weapon: 'tome', robe: true, hat: 'wizard' },
    skin: '#c8c4b4',
    eye: '#9fd8ff',
    eyeGlow: true,
    eyeSize: 1.4,
    hair: null,
    style: 'bald',
    stoop: 0.1,
    scale: 1.3,
  },
  pirate: {
    outfit: { body: '#2a3a5a', trim: '#c0392b', pants: '#3a2e24', weapon: 'sword', scarf: true },
    skin: '#d49d6e',
    eye: '#2a2522',
    hair: '#2a2020',
    style: 'spiky',
    scale: 1,
  },
  pirate_gunner: {
    outfit: { body: '#e8e0cc', trim: '#2a3a5a', pants: '#3a2e24', weapon: 'crossbow', hat: 'hood' },
    skin: '#c99470',
    eye: '#2a2522',
    hair: null,
    scale: 0.95,
  },
  pirate_captain: {
    outfit: { body: '#3a1e2e', trim: '#d9b54a', pants: '#2a1a20', weapon: 'sword', pads: true, robe: true, hat: 'feather' },
    skin: '#d49d6e',
    eye: '#2a2522',
    hair: '#1a1210',
    beard: true,
    scale: 1.3,
  },
  cinder_shaman: {
    outfit: { body: '#4a2a20', trim: '#ff8a3d', pants: '#2e1a14', weapon: 'staff', robe: true, hat: 'wizard' },
    skin: '#a86a4a',
    eye: '#ffb04a',
    eyeGlow: true,
    hair: null,
    style: 'bald',
    scale: 0.95,
  },
  stone_giant: {
    outfit: { body: '#6a6458', trim: '#9fe8ff', pants: '#4a463e', weapon: 'pick', pads: true },
    skin: '#8a8478',
    eye: '#9fe8ff',
    eyeGlow: true,
    hair: null,
    style: 'bald',
    scale: 1.55,
  },
  void_knight: {
    outfit: { body: '#1a1428', trim: '#9b6bff', pants: '#120e1c', weapon: 'shieldsword', pads: true, hat: 'helmet' },
    skin: '#4a3a6a',
    eye: '#c79bff',
    eyeGlow: true,
    eyeSize: 1.3,
    hair: null,
    shoe: '#0e0a14',
    scale: 1.2,
  },
  void_herald: {
    outfit: { body: '#140e22', trim: '#c79bff', pants: '#0e0a18', weapon: 'scepter', pads: true, robe: true, hat: 'crown' },
    skin: '#5a4a7a',
    eye: '#e6d4ff',
    eyeGlow: true,
    eyeSize: 1.5,
    hair: null,
    style: 'bald',
    shoe: '#0a0610',
    scale: 1.6,
  },
  kobold_mystic: {
    outfit: { body: '#6a8a3a', trim: '#d9b54a', pants: '#4a6a2e', weapon: 'staff', robe: true, hat: 'wizard' },
    skin: '#8ab84a',
    eye: '#ff8a3d',
    eyeGlow: true,
    hair: '#3a5020',
    style: 'spiky',
    scale: 0.78,
  },
  // Sunken crypt backliner: hood, staff, sickly green glow (Docs/identity.md 5a).
  necromancer: {
    outfit: { body: '#2a2438', trim: '#3a8a4a', pants: '#1a1624', weapon: 'staff', robe: true, hat: 'hood' },
    skin: '#c8c4b4',
    eye: '#7dff9a',
    eyeGlow: true,
    eyeSize: 1.35,
    hair: null,
    style: 'bald',
    stoop: 0.08,
    scale: 1.05,
  },

  // Late normal dungeons (2026-12-01): frost pass, ember forge, sky ruins, demon throne.
  ice_troll: {
    outfit: { body: '#7a9ab0', trim: '#c9e2f2', pants: '#4a6478', weapon: 'pick', pads: true },
    skin: '#a8c8dc',
    eye: '#1a2a3a',
    hair: '#e8f2fa',
    style: 'spiky',
    scale: 1.35,
  },
  frost_giant: {
    outfit: { body: '#5a7a90', trim: '#d7f4ff', pants: '#3a5068', weapon: 'pick', pads: true, robe: true, hat: 'helmet' },
    skin: '#9ec2d8',
    eye: '#7fe3ff',
    eyeGlow: true,
    eyeSize: 1.4,
    hair: '#f2f8ff',
    style: 'long',
    beard: true,
    scale: 1.9,
  },
  fire_imp: {
    outfit: { body: '#a82818', trim: '#ffb04a', pants: '#6a1a10', weapon: 'staff' },
    skin: '#d44a32',
    eye: '#ffe27a',
    eyeGlow: true,
    hair: null,
    style: 'bald',
    scale: 0.72,
  },
  forge_smith: {
    outfit: { body: '#4a3a30', trim: '#ff8a3d', pants: '#2e2420', weapon: 'pick', pads: true, hat: 'helmet' },
    skin: '#c48a5a',
    eye: '#2a1e18',
    hair: '#3a2a20',
    beard: true,
    scale: 1.05,
  },
  sky_priest: {
    outfit: { body: '#f2efe6', trim: '#d9b54a', pants: '#c9c5bb', weapon: 'staff', robe: true, hat: 'wizard' },
    skin: '#ecc39b',
    eye: '#4a7aa8',
    hair: '#e8e4da',
    style: 'long',
    scale: 1,
  },
  demon_knight: {
    outfit: { body: '#2a1a1e', trim: '#c0392b', pants: '#1a1012', weapon: 'sword', pads: true, hat: 'helmet' },
    skin: '#6a3a3a',
    eye: '#ff4a3a',
    eyeGlow: true,
    eyeSize: 1.3,
    hair: null,
    shoe: '#120a0c',
    scale: 1.2,
  },
  shadow_fiend: {
    outfit: { body: '#1a1424', trim: '#6a3ab0', pants: '#120e1a', weapon: 'dagger', scarf: true, hat: 'hood' },
    skin: '#3a2a4a',
    eye: '#c79bff',
    eyeGlow: true,
    eyeSize: 1.3,
    hair: null,
    scale: 1,
  },
  void_caster: {
    outfit: { body: '#2a1a3a', trim: '#9b6bff', pants: '#1a1028', weapon: 'staff', robe: true, hat: 'hood' },
    skin: '#8a7aa0',
    eye: '#c79bff',
    eyeGlow: true,
    eyeSize: 1.35,
    hair: null,
    style: 'bald',
    stoop: 0.06,
    scale: 1.05,
  },
  demon_king: {
    outfit: { body: '#1a0e12', trim: '#d9b54a', pants: '#120a0c', weapon: 'sword', pads: true, robe: true, hat: 'helmet' },
    skin: '#7a2a2a',
    eye: '#ffcf5a',
    eyeGlow: true,
    eyeSize: 1.5,
    hair: null,
    shoe: '#0e0808',
    scale: 1.8,
  },
  // Late dungeons, tiers 12-14 (Docs/combat-depth.md 4).
  drowned_guard: {
    outfit: { body: '#2a4a52', trim: '#7fd8c8', pants: '#1e363c', weapon: 'shieldsword', pads: true, hat: 'helmet' },
    skin: '#7a9a94',
    eye: '#9fe8d8',
    eyeGlow: true,
    hair: null,
    shoe: '#162a2e',
    scale: 1.2,
  },
  tide_priest: {
    outfit: { body: '#1e5a6a', trim: '#e8d48a', pants: '#163e4a', weapon: 'staff', robe: true, hat: 'hood' },
    skin: '#8ab0a8',
    eye: '#bff4e8',
    eyeGlow: true,
    hair: null,
    style: 'bald',
    stoop: 0.05,
    scale: 1.05,
  },
  drowned_king: {
    outfit: { body: '#1a3a42', trim: '#d9b54a', pants: '#122a30', weapon: 'scepter', pads: true, robe: true, hat: 'crown' },
    skin: '#6a8a84',
    eye: '#bff4e8',
    eyeGlow: true,
    eyeSize: 1.5,
    hair: null,
    style: 'bald',
    shoe: '#0e2024',
    scale: 1.75,
  },
  coral_jailer: {
    outfit: { body: '#7a2e2a', trim: '#ff8a6a', pants: '#4a1c1a', weapon: 'mace', pads: true, hat: 'helmet' },
    skin: '#c07a6a',
    eye: '#ffd2a8',
    eyeGlow: true,
    eyeSize: 1.4,
    hair: null,
    shoe: '#2a1210',
    scale: 1.7,
  },
  shard_imp: {
    outfit: { body: '#9ab4c8', trim: '#ffffff', pants: '#6a8498', weapon: 'dagger', scarf: true, hat: 'hood' },
    skin: '#c8dcea',
    eye: '#ffffff',
    eyeGlow: true,
    eyeSize: 1.3,
    hair: null,
    scale: 0.85,
  },
  mirror_knight: {
    outfit: { body: '#a8b8c8', trim: '#e6f4ff', pants: '#7a8a9a', weapon: 'shieldsword', pads: true, hat: 'helmet' },
    skin: '#c8d4e0',
    eye: '#9fd8ff',
    eyeGlow: true,
    hair: null,
    shoe: '#5a6878',
    scale: 1.2,
  },
  glass_seer: {
    outfit: { body: '#c8d8e8', trim: '#9fd8ff', pants: '#8a9aaa', weapon: 'tome', robe: true, hat: 'wizard' },
    skin: '#dce6f0',
    eye: '#9fd8ff',
    eyeGlow: true,
    hair: null,
    style: 'bald',
    stoop: 0.04,
    scale: 1.05,
  },
  mirror_queen: {
    outfit: { body: '#dce6f0', trim: '#c79bff', pants: '#9aaab8', weapon: 'fan', robe: true, hat: 'crown' },
    skin: '#e6eef6',
    eye: '#c79bff',
    eyeGlow: true,
    eyeSize: 1.5,
    hair: '#f0f4ff',
    style: 'long',
    shoe: '#6a7888',
    scale: 1.7,
  },
  sand_wraith: {
    outfit: { body: '#8a7a5a', trim: '#e8d48a', pants: '#6a5a3e', weapon: 'staff', robe: true, hat: 'hood' },
    skin: '#b8a880',
    eye: '#ffe27a',
    eyeGlow: true,
    hair: null,
    style: 'bald',
    stoop: 0.08,
    scale: 1.05,
  },
  // Tiers 15-20 (Docs/tiers-20.md).
  oath_knight: {
    outfit: { body: '#6a7078', trim: '#d9b54a', pants: '#4a5058', weapon: 'shieldsword', pads: true, hat: 'helmet' },
    skin: '#9aa0a8',
    eye: '#9fd8ff',
    eyeGlow: true,
    hair: null,
    scale: 1.2,
  },
  oathbreaker: {
    outfit: { body: '#2a2e36', trim: '#c0392b', pants: '#1a1e24', weapon: 'sword', pads: true, robe: true, hat: 'helmet' },
    skin: '#6a7078',
    eye: '#ff4b4b',
    eyeGlow: true,
    eyeSize: 1.5,
    hair: null,
    scale: 1.75,
  },
  marsh_hag: {
    outfit: { body: '#3a4a2a', trim: '#c0392b', pants: '#2a3a1e', weapon: 'staff', robe: true, hat: 'hood' },
    skin: '#8a9a6a',
    eye: '#ff6a5a',
    eyeGlow: true,
    hair: null,
    style: 'bald',
    stoop: 0.06,
    scale: 1.0,
  },
  blood_queen: {
    outfit: { body: '#5a1418', trim: '#ff6a5a', pants: '#3a0c10', weapon: 'scepter', robe: true, hat: 'crown' },
    skin: '#c88a8a',
    eye: '#ff4b4b',
    eyeGlow: true,
    eyeSize: 1.5,
    hair: '#f0e8ff',
    style: 'long',
    scale: 1.7,
  },
  ancestor_shade: {
    outfit: { body: '#2a3a5a', trim: '#bfe4ff', pants: '#1e2a42', weapon: 'tome', robe: true, hat: 'hood' },
    skin: '#8aa0c0',
    eye: '#bfe4ff',
    eyeGlow: true,
    hair: null,
    style: 'bald',
    stoop: 0.06,
    scale: 1.05,
  },
  first_king: {
    outfit: { body: '#1e2434', trim: '#ffe27a', pants: '#141a26', weapon: 'sword', pads: true, robe: true, hat: 'crown' },
    skin: '#6a7a9a',
    eye: '#bfe4ff',
    eyeGlow: true,
    eyeSize: 1.5,
    hair: null,
    scale: 1.8,
  },
  dragon_cultist: {
    outfit: { body: '#4a1a14', trim: '#ffb04a', pants: '#2e100c', weapon: 'staff', robe: true, hat: 'hood' },
    skin: '#c89a7a',
    eye: '#ffb04a',
    eyeGlow: true,
    hair: null,
    style: 'bald',
    stoop: 0.06,
    scale: 1.05,
  },
  moon_priestess: {
    outfit: { body: '#c8d0e8', trim: '#9fb4ff', pants: '#8a94b0', weapon: 'fan', robe: true, hat: 'hood' },
    skin: '#e6eaf6',
    eye: '#c8d8ff',
    eyeGlow: true,
    hair: '#f0e8ff',
    style: 'long',
    scale: 1.05,
  },
  null_knight: {
    outfit: { body: '#1a1424', trim: '#9b6bff', pants: '#120e1a', weapon: 'shieldsword', pads: true, hat: 'helmet' },
    skin: '#3a304a',
    eye: '#c79bff',
    eyeGlow: true,
    hair: null,
    scale: 1.25,
  },
  echo_hero: {
    outfit: { body: '#c8c0b0', trim: '#ffffff', pants: '#9a9284', weapon: 'sword', scarf: true, hat: 'hood' },
    skin: '#e6e0d4',
    eye: '#ffffff',
    eyeGlow: true,
    hair: null,
    scale: 1.0,
  },
  fallen_founder: {
    outfit: { body: '#3a2a1a', trim: '#9b6bff', pants: '#2a1e12', weapon: 'mace', pads: true, robe: true, hat: 'crown' },
    skin: '#7a6a5a',
    eye: '#c79bff',
    eyeGlow: true,
    eyeSize: 1.5,
    hair: null,
    scale: 1.8,
  },
}

export function buildEnemy(refId: string): Actor {
  const humanoid = HUMANOIDS[refId]
  if (humanoid) {
    const rig = buildBody({ head: 1, stoop: 0, style: 'short', beard: false, ...humanoid })
    if (refId === 'cutthroat') {
      addOffhandDagger(rig)
    }
    if (refId === 'grave_knight') {
      addShield(rig)
    }
    if (refId === 'citadel_lord' || refId === 'fire_imp' || refId === 'demon_knight' || refId === 'demon_king') {
      addHorns(rig)
    }
    if (refId === 'demon_knight') {
      addShield(rig)
    }
    if (refId === 'shadow_fiend' || refId === 'goblin') {
      addOffhandDagger(rig)
    }
    if (refId === 'necromancer' || refId === 'lich_scholar') {
      addNecromancerGlow(rig)
    }
    return rig
  }
  switch (refId) {
    case 'wolf':
      return beast({ fur: '#8d939c', belly: '#c9ccd1', eye: '#f2c14e', legHeight: 0.28, size: 1, ears: 'pointed' })
    case 'boar':
      return beast({ fur: '#7a5640', belly: '#9c7458', eye: '#2a1d16', legHeight: 0.22, size: 1.1, ears: 'small', tusks: true })
    case 'cave_boss':
      return beast({ fur: '#6b4a35', belly: '#a07a5a', eye: '#ffb04a', legHeight: 0.3, size: 1.7, ears: 'round' })
    case 'moss_boss':
      return beast({ fur: '#56683a', belly: '#8f9c62', eye: '#e8f06a', legHeight: 0.32, size: 1.8, ears: 'round' })
    case 'bat':
      return bat()
    case 'slime':
      return blob('#79c96b', '#8fd97f', 1)
    case 'toad':
      return toad()
    case 'spider':
      return spider()
    case 'wraith':
      return wraith()
    case 'venom_toad':
      return venomToad()
    case 'bog_leech':
      return bogLeech()
    case 'moss_golem':
      return mossGolem()
    case 'wisp':
      return wisp()
    case 'bog_queen':
      return bogQueen()
    case 'specter':
      return specter()
    case 'drake':
      return drake()
    case 'wyvern':
      return wyvern()
    case 'elder_dragon':
      return elderDragon()
    case 'frost_wolf':
      return beast({ fur: '#cfdbe6', belly: '#f2f6fa', eye: '#7fe3ff', legHeight: 0.3, size: 1.15, ears: 'pointed' })
    case 'frost_wisp':
      return wispOf({ core: '#d7f4ff', inner: '#ffffff', a: '#7fe3ff', b: '#a8d8ff', c: '#e6f4ff' })
    case 'magma_golem':
      return golemOf(MAGMA)
    case 'forge_tyrant':
      return grown(golemOf({ ...MAGMA, body: '#3a1e18', head: '#4a2a22' }), 1.75)
    case 'storm_sentinel':
      return golemOf({ body: '#6a7484', crack: '#7fe3ff', head: '#7a8494', limb: '#5a6474', foot: '#4a5464', moss: '#9fe8ff', eye: '#ffe27a' })
    case 'harpy':
      return flyerOf({ body: '#8a6ab0', belly: '#c9b4e0', tail: '#6a4a90', head: '#e8d4c0', snout: '#d9b54a', horn: '#5a3a78', wing: '#7a5aa0', wing2: '#a88ac8', glow: '#e6d4ff', eye: '#ffe27a' })
    case 'storm_roc':
      return grown(flyerOf({ body: '#4a5a78', belly: '#c9d4e8', tail: '#3a4a68', head: '#e8eef6', snout: '#d9b54a', horn: '#2a3a58', wing: '#3a4a68', wing2: '#6a7a98', glow: '#7fe3ff', eye: '#ffe27a' }), 2)
    // Side dungeons (Docs/dungeons.md, 2026-12-03).
    case 'web_spider':
      return grown(spiderOf({ body: '#4a4a52', back: '#5a5a64', mark: '#e8e4da', eye: '#ff4b4b', leg: '#3a3a42' }), 1.3)
    case 'spider_spitter':
      return grown(spiderOf({ body: '#3a4a2a', back: '#4a5a34', mark: '#b6ff4a', eye: '#b6ff4a', leg: '#2a3420' }), 1.15)
    case 'spider_matriarch':
      return grown(spiderOf({ body: '#2a1a2e', back: '#3a243e', mark: '#c0392b', eye: '#ff4b4b', leg: '#1e1422' }), 2.4)
    case 'living_tome':
      return wispOf({ core: '#7a4a2a', inner: '#f2e6c8', a: '#c79bff', b: '#9b6bff', c: '#e6d4ff' })
    case 'ink_golem':
      return golemOf({ body: '#1e1e2a', crack: '#4a6aff', head: '#2a2a3a', limb: '#16161e', foot: '#20202a', moss: '#7a8aff', eye: '#e6eaff' })
    case 'sea_serpent':
      return beast({ fur: '#2a6a7a', belly: '#9fd8c8', eye: '#ffe27a', legHeight: 0.12, size: 1.35, ears: 'small' })
    case 'crystal_golem':
      return golemOf({ body: '#5a4a8a', crack: '#d4a8ff', head: '#6a5a9a', limb: '#4a3a7a', foot: '#3a2e62', moss: '#f0d8ff', eye: '#ffffff' })
    case 'shard_wisp':
      return wispOf({ core: '#e6d4ff', inner: '#ffffff', a: '#c79bff', b: '#9fd8ff', c: '#f0e6ff' })
    case 'crystal_crawler':
      return spiderOf({ body: '#6a5a9a', back: '#8a7ab8', mark: '#f0d8ff', eye: '#ffffff', leg: '#4a3a7a' })
    case 'crystal_colossus':
      return grown(golemOf({ body: '#4a3a7a', crack: '#f0d8ff', head: '#5a4a8a', limb: '#3a2e62', foot: '#2e2452', moss: '#ffffff', eye: '#ffe27a' }), 1.75)
    case 'ash_hound':
      return beast({ fur: '#3a2a26', belly: '#ff6a3a', eye: '#ffb04a', legHeight: 0.3, size: 1.1, ears: 'pointed' })
    case 'salamander':
      return beast({ fur: '#c0392b', belly: '#ffb04a', eye: '#ffe27a', legHeight: 0.14, size: 1.3, ears: 'small' })
    case 'phoenix':
      return grown(flyerOf({ body: '#e0502a', belly: '#ffd23a', tail: '#ff8a3d', head: '#ff6a3a', snout: '#ffd23a', horn: '#ffb04a', wing: '#ff6a3a', wing2: '#ffd23a', glow: '#ffe27a', eye: '#ffffff' }), 1.9)
    case 'storm_elemental':
      return wispOf({ core: '#9fd8ff', inner: '#ffffff', a: '#ffe27a', b: '#7fe3ff', c: '#e6f4ff' })
    case 'thunder_bird':
      return flyerOf({ body: '#2a3a6a', belly: '#9fd8ff', tail: '#1e2a52', head: '#3a4a7a', snout: '#ffe27a', horn: '#ffe27a', wing: '#2a3a6a', wing2: '#7fe3ff', glow: '#ffe27a', eye: '#ffffff' })
    case 'thunder_titan':
      return grown(golemOf({ body: '#4a5468', crack: '#ffe27a', head: '#5a6478', limb: '#3a4458', foot: '#2e3648', moss: '#7fe3ff', eye: '#ffffff' }), 1.8)
    case 'void_spawn':
      return beast({ fur: '#1e1430', belly: '#6a4a9a', eye: '#e6d4ff', legHeight: 0.24, size: 1.05, ears: 'pointed' })
    case 'rift_watcher':
      return wispOf({ core: '#2a1a3a', inner: '#e6d4ff', a: '#9b6bff', b: '#c79bff', c: '#4a2a6a' })
    // Late dungeons, tiers 12-14 (Docs/combat-depth.md 4).
    case 'abyss_eel':
      return beast({ fur: '#1e3a4a', belly: '#7fd8c8', eye: '#ffe27a', legHeight: 0.1, size: 1.3, ears: 'small' })
    case 'coral_warden':
      return golemOf({ body: '#c0604a', crack: '#ffb4a0', head: '#d0705a', limb: '#a04a3a', foot: '#8a3a2e', moss: '#ff8a6a', eye: '#fff2e0' })
    case 'reef_crab':
      return grown(spiderOf({ body: '#c0392b', back: '#e0502a', mark: '#ffd2a8', eye: '#1a1414', leg: '#a02a20' }), 1.2)
    case 'siren':
      return flyerOf({ body: '#2a7a8a', belly: '#bff4e8', tail: '#1e5a6a', head: '#e8d4c0', snout: '#e8d48a', horn: '#1e5a6a', wing: '#2a7a8a', wing2: '#7fd8c8', glow: '#bff4e8', eye: '#ffe27a' })
    case 'star_stag':
      return beast({ fur: '#3a3a6a', belly: '#c8c8ff', eye: '#ffe27a', legHeight: 0.34, size: 1.15, ears: 'pointed' })
    case 'meteor_golem':
      return golemOf({ body: '#3a3440', crack: '#ffb04a', head: '#4a4250', limb: '#2e2834', foot: '#241e2a', moss: '#ffe27a', eye: '#ffffff' })
    case 'fallen_sprite':
      return wispOf({ core: '#fff4c8', inner: '#ffffff', a: '#ffe27a', b: '#c8c8ff', c: '#fff8e0' })
    case 'astral_hart':
      return grown(beast({ fur: '#2a2a5a', belly: '#e6e6ff', eye: '#ffe27a', legHeight: 0.36, size: 1.2, ears: 'pointed' }), 1.8)
    case 'root_warden':
      return golemOf({ body: '#5a4430', crack: '#9fe86a', head: '#6a5038', limb: '#4a3828', foot: '#3a2c1e', moss: '#7ab84a', eye: '#e6ff9a' })
    case 'rot_treant':
      return golemOf({ body: '#3a3a24', crack: '#b6c84a', head: '#4a4a2e', limb: '#2e2e1c', foot: '#242414', moss: '#6a7a2a', eye: '#e8ff6a' })
    case 'blight_moth':
      return flyerOf({ body: '#5a4a2a', belly: '#b6c84a', tail: '#4a3a1e', head: '#6a5a34', snout: '#b6c84a', horn: '#3a2e18', wing: '#7a6a3a', wing2: '#b6c84a', glow: '#e8ff6a', eye: '#ff4b4b' })
    case 'world_heart':
      return grown(golemOf({ body: '#4a3424', crack: '#ff6a5a', head: '#5a4030', limb: '#3a281a', foot: '#2e2014', moss: '#7ab84a', eye: '#ffe27a' }), 1.9)
    case 'clock_golem':
      return golemOf({ body: '#8a6a2e', crack: '#ffe27a', head: '#9a7a3a', limb: '#6a5022', foot: '#5a421a', moss: '#d9b54a', eye: '#ffffff' })
    case 'hour_specter':
      return wispOf({ core: '#4a3e2a', inner: '#ffe27a', a: '#d9b54a', b: '#8a7a5a', c: '#e8d48a' })
    case 'time_keeper':
      return grown(golemOf({ body: '#6a5022', crack: '#9fd8ff', head: '#8a6a2e', limb: '#5a421a', foot: '#4a3614', moss: '#ffe27a', eye: '#9fd8ff' }), 1.85)
    // Tiers 15-20 (Docs/tiers-20.md).
    case 'seal_spirit':
      return wispOf({ core: '#d9b54a', inner: '#ffffff', a: '#ffe27a', b: '#c8b070', c: '#fff4c8' })
    case 'blood_leech':
      return beast({ fur: '#5a1418', belly: '#c0392b', eye: '#ffb04a', legHeight: 0.1, size: 1.2, ears: 'small' })
    case 'glass_scorpion':
      return grown(spiderOf({ body: '#9fd8e8', back: '#e6f8ff', mark: '#ffe27a', eye: '#ff6a3a', leg: '#7ab8c8' }), 1.25)
    case 'mirage_djinn':
      return wispOf({ core: '#e8a84a', inner: '#fff4c8', a: '#ffd27a', b: '#ff8a3d', c: '#fff8e0' })
    case 'sun_colossus':
      return grown(golemOf({ body: '#c8a060', crack: '#fff2a0', head: '#d8b070', limb: '#a88040', foot: '#8a6a30', moss: '#9fd8e8', eye: '#ffffff' }), 1.9)
    case 'spore_beast':
      return beast({ fur: '#5a4a6a', belly: '#b6e86a', eye: '#e8ff6a', legHeight: 0.22, size: 1.1, ears: 'round' })
    case 'mycelium_walker':
      return golemOf({ body: '#a89a8a', crack: '#d8c8ff', head: '#c8b8a8', limb: '#8a7a6a', foot: '#6a5a4a', moss: '#b6e86a', eye: '#ffffff' })
    case 'spore_mother':
      return grown(spiderOf({ body: '#6a4a7a', back: '#c8a0e8', mark: '#b6e86a', eye: '#e8ff6a', leg: '#4a3a5a' }), 1.7)
    case 'grave_hound':
      return beast({ fur: '#5a6070', belly: '#bfe4ff', eye: '#bfe4ff', legHeight: 0.3, size: 1.05, ears: 'pointed' })
    case 'storm_serpent':
      return beast({ fur: '#1e4a5a', belly: '#9fe8e8', eye: '#ffe27a', legHeight: 0.08, size: 1.35, ears: 'small' })
    case 'storm_gull':
      return flyerOf({ body: '#c8d0d8', belly: '#ffffff', tail: '#8a96a2', head: '#e6eaee', snout: '#ffb04a', horn: '#8a96a2', wing: '#a8b4c0', wing2: '#ffffff', glow: '#9fd8ff', eye: '#1a1a1a' })
    case 'deep_lord':
      return grown(beast({ fur: '#0e2a42', belly: '#4ab8c8', eye: '#bff4e8', legHeight: 0.12, size: 1.4, ears: 'small', tusks: true }), 1.7)
    case 'bone_drake':
      return flyerOf({ body: '#d8d0c0', belly: '#a89a88', tail: '#c8c0b0', head: '#e8e0d0', snout: '#8a7a6a', horn: '#6a5a4a', wing: '#b8b0a0', wing2: '#5a4a6a', glow: '#9b6bff', eye: '#9b6bff' })
    case 'dracolich':
      return grown(flyerOf({ body: '#c8c0b0', belly: '#5a4a6a', tail: '#a89a88', head: '#d8d0c0', snout: '#3a2e4a', horn: '#2a1e3a', wing: '#4a3a5a', wing2: '#9b6bff', glow: '#c79bff', eye: '#c79bff' }), 2)
    case 'lunar_wolf':
      return beast({ fur: '#c8d0e8', belly: '#ffffff', eye: '#9fb4ff', legHeight: 0.32, size: 1.1, ears: 'pointed' })
    case 'eclipse_avatar':
      return grown(wispOf({ core: '#14101e', inner: '#ffe27a', a: '#3a2e4a', b: '#ffb04a', c: '#1e1a2a' }), 1.8)
    case 'hollow_wraith':
      return wispOf({ core: '#1a1024', inner: '#c79bff', a: '#4a2a6a', b: '#2a1a3a', c: '#9b6bff' })
    case 'gatekeeper':
      return grown(golemOf({ body: '#1e1a24', crack: '#9b6bff', head: '#2a2434', limb: '#16121c', foot: '#100c14', moss: '#c79bff', eye: '#ffffff' }), 1.9)
    case 'thorn_doll':
      return golemOf({ body: '#8a6a5a', crack: '#ff9ab4', head: '#e8d0c0', limb: '#6a4a3a', foot: '#4a3a2a', moss: '#6a8a3a', eye: '#1a1a1a' })
    case 'dream_eater':
      return flyerOf({ body: '#6a5a8a', belly: '#e0c8ff', tail: '#4a3a6a', head: '#7a6a9a', snout: '#e0c8ff', horn: '#3a2a5a', wing: '#8a7aaa', wing2: '#ffc8f0', glow: '#ffc8f0', eye: '#ffffff' })
    case 'nightmare_queen':
      return grown(spiderOf({ body: '#1a0e1e', back: '#5a1e4a', mark: '#ff6ab4', eye: '#ff6ab4', leg: '#120a14' }), 1.75)
    case 'hollow_spawn':
      return beast({ fur: '#16121e', belly: '#6a4a9a', eye: '#ffffff', legHeight: 0.24, size: 1.15, ears: 'pointed', tusks: true })
    case 'star_devourer':
      return wispOf({ core: '#0a0814', inner: '#ffffff', a: '#ffe27a', b: '#4a3a7a', c: '#c8c8ff' })
    case 'hollow_king':
      return grown(golemOf({ body: '#0e0a14', crack: '#ffffff', head: '#1a1424', limb: '#0a0810', foot: '#06040a', moss: '#9b6bff', eye: '#ffffff' }), 2)
    case 'ruin_sentinel':
      return golemOf({ body: '#7a7468', crack: '#d9b54a', head: '#8a8478', limb: '#6a6458', foot: '#5a5448', moss: '#7ab84a', eye: '#ffe27a' })
    default:
      return blob('#c96b6b', '#d98f8f', 1)
  }
}

function addOffhandDagger(rig: Rig) {
  const dagger = new Builder()
    .box(0.045, 0.1, 0.045, '#3a2a20', 0, -0.27, 0.03)
    .box(0.13, 0.035, 0.05, '#8a3434', 0, -0.21, 0.03)
    .box(0.05, 0.22, 0.03, '#cfd5dc', 0, -0.09, 0.03)
  rig.armL.add(dagger.build({ castShadow: false }))
}

function addShield(rig: Rig) {
  const shield = new Builder()
    .box(0.08, 0.42, 0.32, '#5a6a62', -0.18, -0.12, 0.05)
    .box(0.05, 0.34, 0.24, '#3a4a42', -0.22, -0.12, 0.05)
    .box(0.04, 0.1, 0.1, '#7dff9a', -0.24, -0.08, 0.05, { glow: true })
  rig.armL.add(shield.build({ castShadow: false }))
}

function addHorns(rig: Rig) {
  const horns = new Builder()
    .box(0.1, 0.28, 0.1, '#1a1620', -0.18, 0.62, -0.05, { rz: 0.35 })
    .box(0.1, 0.28, 0.1, '#1a1620', 0.18, 0.62, -0.05, { rz: -0.35 })
    .box(0.08, 0.12, 0.08, '#7a5ab8', -0.22, 0.78, -0.08, { rz: 0.45 })
    .box(0.08, 0.12, 0.08, '#7a5ab8', 0.22, 0.78, -0.08, { rz: -0.45 })
    .box(0.5, 0.08, 0.28, '#1a1620', 0, 0.12, -0.18)
  rig.head.add(horns.build({ castShadow: false }))
}

function addNecromancerGlow(rig: Rig) {
  const tip = new Builder()
    .box(0.16, 0.16, 0.16, '#7dff9a', 0, 0.58, 0.05, { glow: true })
    .box(0.08, 0.08, 0.08, '#b8f5c8', 0, 0.7, 0.05, { glow: true })
  rig.armR.add(tip.build({ castShadow: false }))
  const aura = new Builder()
    .box(0.42, 0.08, 0.3, '#3a8a4a', 0, 0.08, 0.1, { glow: true })
    .box(0.12, 0.2, 0.08, '#2a5a38', -0.22, 0.35, -0.08)
    .box(0.12, 0.2, 0.08, '#2a5a38', 0.22, 0.35, -0.08)
  rig.head.add(aura.build({ castShadow: false }))
}

function creature(kind: Creature['kind'], height: number, hover = 0): Creature {
  const group = new THREE.Group()
  const body = new THREE.Group()
  group.add(body)
  return { kind, group, body, legs: [], wings: [], height, hover }
}

type BeastSpec = { fur: string; belly: string; eye: string; legHeight: number; size: number; ears: 'pointed' | 'small' | 'round'; tusks?: boolean }

function beast(spec: BeastSpec): Creature {
  const { fur, belly, legHeight: h } = spec
  const c = creature('beast', (h + 0.55) * spec.size)
  const torso = new Builder()
    .box(0.48, 0.34, 0.78, fur, 0, h + 0.17, 0)
    .box(0.4, 0.06, 0.6, belly, 0, h + 0.01, 0.02)
    .box(0.1, 0.1, 0.26, fur, 0, h + 0.28, -0.48, { rx: 0.5 })
  if (spec.tusks) {
    torso.box(0.1, 0.08, 0.6, '#4a3528', 0, h + 0.36, -0.05)
  }
  c.body.add(torso.build())
  const head = new Builder()
    .box(0.36, 0.32, 0.34, fur, 0, h + 0.32, 0.5)
    .box(0.22, 0.16, 0.22, belly, 0, h + 0.24, 0.74)
    .box(0.08, 0.06, 0.04, '#2a1d16', 0, h + 0.3, 0.86)
    .box(0.06, 0.06, 0.02, spec.eye, -0.1, h + 0.38, 0.675, { glow: spec.eye !== '#2a1d16' })
    .box(0.06, 0.06, 0.02, spec.eye, 0.1, h + 0.38, 0.675, { glow: spec.eye !== '#2a1d16' })
  if (spec.ears === 'pointed') {
    head.box(0.08, 0.14, 0.06, fur, -0.12, h + 0.54, 0.46).box(0.08, 0.14, 0.06, fur, 0.12, h + 0.54, 0.46)
  } else if (spec.ears === 'round') {
    head.box(0.1, 0.1, 0.06, fur, -0.15, h + 0.52, 0.44).box(0.1, 0.1, 0.06, fur, 0.15, h + 0.52, 0.44)
  } else {
    head.box(0.07, 0.07, 0.05, fur, -0.14, h + 0.5, 0.44).box(0.07, 0.07, 0.05, fur, 0.14, h + 0.5, 0.44)
  }
  if (spec.tusks) {
    head.box(0.04, 0.1, 0.04, '#f2efe6', -0.12, h + 0.26, 0.82, { rx: -0.4 }).box(0.04, 0.1, 0.04, '#f2efe6', 0.12, h + 0.26, 0.82, { rx: -0.4 })
  }
  c.body.add(head.build())
  for (const [x, z] of [[-0.16, 0.26], [0.16, 0.26], [-0.16, -0.26], [0.16, -0.26]] as const) {
    const leg = new THREE.Group()
    leg.position.set(x, h, z)
    leg.add(new Builder().box(0.12, h, 0.12, fur, 0, -h / 2, 0).box(0.13, 0.05, 0.15, belly, 0, -h + 0.025, 0.01).build({ castShadow: false }))
    c.body.add(leg)
    c.legs.push(leg)
  }
  c.group.scale.setScalar(spec.size)
  return c
}

function bat(): Creature {
  const c = creature('flyer', 1.15, 0.85)
  c.body.add(
    new Builder()
      .box(0.26, 0.24, 0.22, '#4a3d5c', 0, 0, 0)
      .box(0.22, 0.2, 0.2, '#5a4b6e', 0, 0.2, 0.02)
      .box(0.06, 0.12, 0.04, '#4a3d5c', -0.08, 0.34, 0.02)
      .box(0.06, 0.12, 0.04, '#4a3d5c', 0.08, 0.34, 0.02)
      .box(0.05, 0.05, 0.02, '#ff4b4b', -0.05, 0.22, 0.12, { glow: true })
      .box(0.05, 0.05, 0.02, '#ff4b4b', 0.05, 0.22, 0.12, { glow: true })
      .build(),
  )
  for (const side of [-1, 1]) {
    const wing = new THREE.Group()
    wing.position.set(side * 0.13, 0.05, 0)
    wing.add(
      new Builder()
        .box(0.36, 0.03, 0.26, '#3a2f4a', side * 0.18, 0, 0)
        .box(0.16, 0.03, 0.16, '#3a2f4a', side * 0.42, 0, -0.04)
        .build({ castShadow: false }),
    )
    c.body.add(wing)
    c.wings.push(wing)
  }
  c.body.position.y = c.hover
  return c
}

function blob(main: string, top: string, size: number): Creature {
  const c = creature('blob', 0.55 * size)
  c.body.add(
    new Builder()
      .box(0.62, 0.44, 0.62, main, 0, 0.22, 0)
      .box(0.46, 0.1, 0.46, top, 0, 0.49, 0)
      .box(0.07, 0.1, 0.02, '#222222', -0.12, 0.28, 0.315)
      .box(0.07, 0.1, 0.02, '#222222', 0.12, 0.28, 0.315)
      .box(0.08, 0.08, 0.02, '#ffffff', -0.2, 0.37, 0.315)
      .build(),
  )
  c.body.scale.setScalar(size)
  return c
}

function toad(): Creature {
  const c = creature('blob', 0.6)
  c.body.add(
    new Builder()
      .box(0.72, 0.36, 0.62, '#6f8f3a', 0, 0.2, 0)
      .box(0.6, 0.08, 0.5, '#c9d48a', 0, 0.03, 0.04)
      .box(0.16, 0.14, 0.16, '#6f8f3a', -0.2, 0.42, 0.18)
      .box(0.16, 0.14, 0.16, '#6f8f3a', 0.2, 0.42, 0.18)
      .box(0.08, 0.08, 0.02, '#f2d24a', -0.2, 0.44, 0.27, { glow: true })
      .box(0.08, 0.08, 0.02, '#f2d24a', 0.2, 0.44, 0.27, { glow: true })
      .box(0.44, 0.03, 0.02, '#3a4a1e', 0, 0.2, 0.315)
      .box(0.16, 0.1, 0.24, '#5d7a30', -0.36, 0.06, 0.2)
      .box(0.16, 0.1, 0.24, '#5d7a30', 0.36, 0.06, 0.2)
      .box(0.1, 0.06, 0.06, '#9c5ac9', 0.16, 0.36, -0.1)
      .build(),
  )
  return c
}

type SpiderPalette = { body: string; back: string; mark: string; eye: string; leg: string }

function spider(): Creature {
  return spiderOf({ body: '#3a2f38', back: '#4a3d48', mark: '#c0392b', eye: '#ff4b4b', leg: '#2e252c' })
}

function spiderOf(p: SpiderPalette): Creature {
  const c = creature('spider', 0.6)
  c.body.add(
    new Builder()
      .box(0.5, 0.38, 0.52, p.body, 0, 0.36, -0.24)
      .box(0.14, 0.14, 0.02, p.mark, 0, 0.44, -0.5)
      .box(0.32, 0.24, 0.32, p.back, 0, 0.3, 0.16)
      .box(0.05, 0.05, 0.02, p.eye, -0.08, 0.36, 0.32, { glow: true })
      .box(0.05, 0.05, 0.02, p.eye, 0.08, 0.36, 0.32, { glow: true })
      .box(0.04, 0.04, 0.02, p.eye, -0.04, 0.3, 0.32, { glow: true })
      .box(0.04, 0.04, 0.02, p.eye, 0.04, 0.3, 0.32, { glow: true })
      .build(),
  )
  const legs = new THREE.Group()
  const leg = new Builder()
  for (const side of [-1, 1]) {
    for (const [z, spread] of [[0.26, 0.5], [0.12, 0.2], [-0.02, -0.15], [-0.16, -0.45]] as const) {
      leg.box(0.34, 0.05, 0.05, p.leg, side * 0.3, 0.38, z, { ry: side * spread, rz: side * -0.5 })
      leg.box(0.05, 0.34, 0.05, p.leg, side * 0.48, 0.17, z + side * 0, { rz: side * 0.25 })
    }
  }
  legs.add(leg.build({ castShadow: false }))
  c.body.add(legs)
  c.legs.push(legs)
  return c
}

function venomToad(): Creature {
  const c = creature('blob', 0.7)
  c.body.add(
    new Builder()
      .box(0.86, 0.4, 0.7, '#4e6234', 0, 0.22, 0)
      .box(0.7, 0.08, 0.56, '#6a4a78', 0, 0.04, 0.04)
      .box(0.18, 0.16, 0.16, '#3f5228', -0.24, 0.46, 0.2)
      .box(0.18, 0.16, 0.16, '#3f5228', 0.24, 0.46, 0.2)
      .box(0.09, 0.09, 0.02, '#d2e06a', -0.24, 0.48, 0.29, { glow: true })
      .box(0.09, 0.09, 0.02, '#d2e06a', 0.24, 0.48, 0.29, { glow: true })
      .box(0.1, 0.08, 0.08, '#7a4a9a', -0.18, 0.4, -0.16)
      .box(0.12, 0.1, 0.1, '#6b3d82', 0.2, 0.34, 0.05)
      .box(0.08, 0.08, 0.08, '#5a6a32', 0.02, 0.42, -0.22)
      .box(0.5, 0.03, 0.02, '#2a3818', 0, 0.22, 0.36)
      .box(0.18, 0.1, 0.28, '#3d4e28', -0.42, 0.08, 0.22)
      .box(0.18, 0.1, 0.28, '#3d4e28', 0.42, 0.08, 0.22)
      .build(),
  )
  return c
}

function bogLeech(): Creature {
  const c = creature('blob', 0.42)
  const body = new Builder()
  const segments: Array<[number, number, string]> = [
    [0.34, 0.34, '#5a3d55'],
    [0.3, 0.22, '#6a4458'],
    [0.26, 0.1, '#4e3848'],
    [0.22, -0.02, '#6e4a3a'],
    [0.18, -0.16, '#5a4038'],
  ]
  for (const [width, z, color] of segments) {
    body.box(width, width * 0.7, 0.16, color, 0, 0.16, z)
  }
  body
    .box(0.16, 0.12, 0.12, '#3a2834', 0, 0.16, 0.48)
    .box(0.08, 0.04, 0.02, '#e07a8a', 0, 0.16, 0.55, { glow: true })
    .box(0.04, 0.1, 0.04, '#2a1c22', -0.08, 0.22, 0.2)
    .box(0.04, 0.1, 0.04, '#2a1c22', 0.08, 0.22, 0.05)
  c.body.add(body.build())
  return c
}

function mossGolem(): Creature {
  const c = creature('golem', 1.7)
  c.body.add(
    new Builder()
      .box(0.85, 0.7, 0.55, '#6d7564', 0, 0.7, 0)
      .box(0.55, 0.18, 0.4, '#4f8a3c', 0, 1.08, 0.04)
      .box(0.5, 0.48, 0.48, '#7a8270', 0, 1.28, 0)
      .box(0.22, 0.16, 0.16, '#3d7a34', -0.12, 1.42, 0.16)
      .box(0.16, 0.12, 0.12, '#3d7a34', 0.16, 1.2, 0.18)
      .box(0.1, 0.08, 0.02, '#d6e07a', -0.12, 1.32, 0.25, { glow: true })
      .box(0.1, 0.08, 0.02, '#d6e07a', 0.12, 1.32, 0.25, { glow: true })
      .box(0.28, 0.55, 0.28, '#5e6758', -0.55, 0.72, 0)
      .box(0.28, 0.55, 0.28, '#5e6758', 0.55, 0.72, 0)
      .box(0.32, 0.4, 0.32, '#656d5c', -0.22, 0.28, 0.06)
      .box(0.32, 0.4, 0.32, '#656d5c', 0.22, 0.28, 0.06)
      .box(0.4, 0.12, 0.3, '#2f6a32', 0.1, 0.55, 0.22)
      .build(),
  )
  return c
}

// Palette versions of the golem, wisp and wyvern for the late dungeons (2026-12-01).
type GolemPalette = { body: string; crack: string; head: string; limb: string; foot: string; moss: string; eye: string }
const MAGMA: GolemPalette = { body: '#4a2e28', crack: '#ff6a3a', head: '#5a3a30', limb: '#3a221c', foot: '#4a2e26', moss: '#ff8a3d', eye: '#ffe27a' }

function golemOf(p: GolemPalette): Creature {
  const c = creature('golem', 1.7)
  c.body.add(
    new Builder()
      .box(0.85, 0.7, 0.55, p.body, 0, 0.7, 0)
      .box(0.55, 0.18, 0.4, p.crack, 0, 1.08, 0.04, { glow: true })
      .box(0.5, 0.48, 0.48, p.head, 0, 1.28, 0)
      .box(0.22, 0.16, 0.16, p.moss, -0.12, 1.42, 0.16, { glow: true })
      .box(0.1, 0.08, 0.02, p.eye, -0.12, 1.32, 0.25, { glow: true })
      .box(0.1, 0.08, 0.02, p.eye, 0.12, 1.32, 0.25, { glow: true })
      .box(0.28, 0.55, 0.28, p.limb, -0.55, 0.72, 0)
      .box(0.28, 0.55, 0.28, p.limb, 0.55, 0.72, 0)
      .box(0.32, 0.4, 0.32, p.foot, -0.22, 0.28, 0.06)
      .box(0.32, 0.4, 0.32, p.foot, 0.22, 0.28, 0.06)
      .box(0.4, 0.12, 0.3, p.crack, 0.1, 0.55, 0.22, { glow: true })
      .build(),
  )
  return c
}

function wispOf(p: { core: string; inner: string; a: string; b: string; c: string }): Creature {
  const c = creature('wisp', 0.7, 0.85)
  c.body.add(
    new Builder()
      .box(0.28, 0.28, 0.28, p.core, 0, 0, 0, { glow: true })
      .box(0.16, 0.16, 0.16, p.inner, 0, 0.02, 0.04, { glow: true })
      .box(0.1, 0.16, 0.1, p.a, -0.16, 0.1, 0, { glow: true })
      .box(0.1, 0.14, 0.1, p.b, 0.16, -0.06, 0.02, { glow: true })
      .box(0.08, 0.1, 0.08, p.c, 0.04, 0.2, -0.06, { glow: true })
      .build(),
  )
  c.body.position.y = c.hover
  return c
}

type FlyerPalette = { body: string; belly: string; tail: string; head: string; snout: string; horn: string; wing: string; wing2: string; glow: string; eye: string }

function flyerOf(p: FlyerPalette): Creature {
  const c = creature('flyer', 1.35, 0.9)
  c.body.add(
    new Builder()
      .box(0.38, 0.32, 0.7, p.body, 0, 0.1, 0)
      .box(0.28, 0.1, 0.5, p.belly, 0, -0.05, 0.05)
      .box(0.12, 0.12, 0.35, p.tail, 0, 0.15, -0.45, { rx: 0.35 })
      .box(0.34, 0.3, 0.34, p.head, 0, 0.28, 0.42)
      .box(0.2, 0.14, 0.22, p.snout, 0, 0.2, 0.62)
      .box(0.06, 0.06, 0.02, p.eye, -0.08, 0.34, 0.58, { glow: true })
      .box(0.06, 0.06, 0.02, p.eye, 0.08, 0.34, 0.58, { glow: true })
      .box(0.05, 0.14, 0.05, p.horn, -0.1, 0.48, 0.36, { rz: 0.35 })
      .box(0.05, 0.14, 0.05, p.horn, 0.1, 0.48, 0.36, { rz: -0.35 })
      .build(),
  )
  for (const side of [-1, 1]) {
    const wing = new THREE.Group()
    wing.position.set(side * 0.18, 0.12, 0)
    wing.add(
      new Builder()
        .box(0.55, 0.04, 0.35, p.wing, side * 0.28, 0, 0)
        .box(0.28, 0.04, 0.22, p.wing2, side * 0.58, 0.02, -0.05)
        .box(0.08, 0.04, 0.4, p.glow, side * 0.2, 0.02, 0.05, { glow: true })
        .build({ castShadow: false }),
    )
    c.body.add(wing)
    c.wings.push(wing)
  }
  c.body.position.y = c.hover
  return c
}

// A bigger version of a creature, for bosses.
function grown(c: Creature, scale: number): Creature {
  c.group.scale.setScalar(scale)
  c.height *= scale
  return c
}

function wisp(): Creature {
  const c = creature('wisp', 0.7, 0.85)
  c.body.add(
    new Builder()
      .box(0.28, 0.28, 0.28, '#e7f6a4', 0, 0, 0, { glow: true })
      .box(0.16, 0.16, 0.16, '#fff8c8', 0, 0.02, 0.04, { glow: true })
      .box(0.1, 0.16, 0.1, '#b48cff', -0.16, 0.1, 0, { glow: true })
      .box(0.1, 0.14, 0.1, '#9fd48a', 0.16, -0.06, 0.02, { glow: true })
      .box(0.08, 0.1, 0.08, '#d7c4ff', 0.04, 0.2, -0.06, { glow: true })
      .build(),
  )
  c.body.position.y = c.hover
  return c
}

function bogQueen(): Creature {
  const c = creature('blob', 1.7)
  c.body.add(
    new Builder()
      .box(1.15, 0.55, 0.95, '#3f5a30', 0, 0.32, 0)
      .box(0.9, 0.1, 0.72, '#6a3f78', 0, 0.06, 0.06)
      .box(0.26, 0.22, 0.22, '#314824', -0.32, 0.68, 0.28)
      .box(0.26, 0.22, 0.22, '#314824', 0.32, 0.68, 0.28)
      .box(0.12, 0.12, 0.02, '#f0e06a', -0.32, 0.72, 0.4, { glow: true })
      .box(0.12, 0.12, 0.02, '#f0e06a', 0.32, 0.72, 0.4, { glow: true })
      .box(0.7, 0.04, 0.02, '#24180e', 0, 0.32, 0.48)
      .box(0.08, 0.28, 0.08, '#2f6a32', -0.22, 0.95, 0.05, { rz: 0.4 })
      .box(0.08, 0.32, 0.08, '#3d7a38', 0, 1.05, 0, { rz: -0.15 })
      .box(0.08, 0.26, 0.08, '#2a5a2c', 0.24, 0.92, 0.02, { rz: -0.45 })
      .box(0.12, 0.12, 0.12, '#c9a6ff', 0.02, 1.18, 0.04, { glow: true })
      .box(0.22, 0.12, 0.28, '#345028', -0.58, 0.1, 0.3)
      .box(0.22, 0.12, 0.28, '#345028', 0.58, 0.1, 0.3)
      .build(),
  )
  c.group.scale.setScalar(1.35)
  return c
}

function wraith(): Creature {
  const c = creature('ghost', 1.25, 0.2)
  c.body.add(
    new Builder()
      .box(0.46, 0.32, 0.42, '#3a2e52', 0, 0.62, 0)
      .box(0.4, 0.26, 0.36, '#33284a', 0, 0.36, -0.02)
      .box(0.32, 0.2, 0.28, '#2c2240', 0, 0.14, -0.04)
      .box(0.12, 0.12, 0.12, '#2c2240', -0.1, 0.0, -0.06)
      .box(0.44, 0.42, 0.42, '#2e2540', 0, 0.98, 0)
      .box(0.32, 0.26, 0.04, '#0e0a16', 0, 0.94, 0.2)
      .box(0.07, 0.05, 0.02, '#b48cff', -0.07, 0.97, 0.225, { glow: true })
      .box(0.07, 0.05, 0.02, '#b48cff', 0.07, 0.97, 0.225, { glow: true })
      .box(0.12, 0.3, 0.14, '#3a2e52', -0.3, 0.6, 0.06, { rz: 0.3 })
      .box(0.12, 0.3, 0.14, '#3a2e52', 0.3, 0.6, 0.06, { rz: -0.3 })
      .build(),
  )
  c.body.position.y = c.hover
  return c
}

// A cyan, more wispy spirit than the purple crypt wraith.
function specter(): Creature {
  const c = creature('ghost', 1.35, 0.35)
  c.body.add(
    new Builder()
      .box(0.38, 0.55, 0.34, '#5a8a9a', 0, 0.55, 0)
      .box(0.28, 0.4, 0.24, '#7fe3ff', 0, 0.35, 0.02, { glow: true })
      .box(0.22, 0.28, 0.18, '#3a6070', 0, 0.12, -0.04)
      .box(0.14, 0.2, 0.12, '#2a4858', -0.08, -0.05, -0.06)
      .box(0.14, 0.18, 0.12, '#2a4858', 0.1, -0.08, -0.04)
      .box(0.4, 0.38, 0.38, '#6aa0b0', 0, 1.05, 0)
      .box(0.08, 0.08, 0.02, '#9fe8ff', -0.08, 1.05, 0.2, { glow: true })
      .box(0.08, 0.08, 0.02, '#9fe8ff', 0.08, 1.05, 0.2, { glow: true })
      .box(0.1, 0.4, 0.12, '#4a7888', -0.28, 0.55, 0.04, { rz: 0.45 })
      .box(0.1, 0.4, 0.12, '#4a7888', 0.28, 0.55, 0.04, { rz: -0.45 })
      .box(0.16, 0.16, 0.16, '#b48cff', 0, 1.28, -0.05, { glow: true })
      .build(),
  )
  c.body.position.y = c.hover
  return c
}

function drake(): Creature {
  const c = creature('beast', 1.05)
  c.body.add(
    new Builder()
      .box(0.55, 0.38, 0.85, '#c45a2e', 0, 0.42, 0)
      .box(0.42, 0.12, 0.65, '#e08a40', 0, 0.22, 0.05)
      .box(0.18, 0.16, 0.4, '#a84828', 0, 0.48, -0.55, { rx: 0.4 })
      .box(0.08, 0.08, 0.08, '#ffcf5a', 0, 0.58, -0.72, { glow: true })
      .box(0.42, 0.36, 0.42, '#d46834', 0, 0.58, 0.55)
      .box(0.28, 0.18, 0.28, '#e08a40', 0, 0.48, 0.78)
      .box(0.07, 0.07, 0.02, '#ffe27a', -0.1, 0.64, 0.76, { glow: true })
      .box(0.07, 0.07, 0.02, '#ffe27a', 0.1, 0.64, 0.76, { glow: true })
      .box(0.06, 0.16, 0.06, '#8a3a20', -0.12, 0.8, 0.48, { rz: 0.3 })
      .box(0.06, 0.16, 0.06, '#8a3a20', 0.12, 0.8, 0.48, { rz: -0.3 })
      .box(0.04, 0.1, 0.04, '#f2efe6', -0.1, 0.42, 0.92, { rx: -0.5 })
      .box(0.04, 0.1, 0.04, '#f2efe6', 0.1, 0.42, 0.92, { rx: -0.5 })
      .build(),
  )
  for (const [x, z] of [[-0.18, 0.28], [0.18, 0.28], [-0.18, -0.28], [0.18, -0.28]] as const) {
    const leg = new THREE.Group()
    leg.position.set(x, 0.28, z)
    leg.add(new Builder().box(0.14, 0.28, 0.14, '#a84828', 0, -0.14, 0).box(0.15, 0.06, 0.18, '#e08a40', 0, -0.26, 0.02).build({ castShadow: false }))
    c.body.add(leg)
    c.legs.push(leg)
  }
  return c
}

function wyvern(): Creature {
  const c = creature('flyer', 1.35, 0.9)
  c.body.add(
    new Builder()
      .box(0.38, 0.32, 0.7, '#c0392b', 0, 0.1, 0)
      .box(0.28, 0.1, 0.5, '#e0673a', 0, -0.05, 0.05)
      .box(0.12, 0.12, 0.35, '#a82e22', 0, 0.15, -0.45, { rx: 0.35 })
      .box(0.34, 0.3, 0.34, '#d44a32', 0, 0.28, 0.42)
      .box(0.2, 0.14, 0.22, '#e0673a', 0, 0.2, 0.62)
      .box(0.06, 0.06, 0.02, '#ffe27a', -0.08, 0.34, 0.58, { glow: true })
      .box(0.06, 0.06, 0.02, '#ffe27a', 0.08, 0.34, 0.58, { glow: true })
      .box(0.05, 0.14, 0.05, '#8a2818', -0.1, 0.48, 0.36, { rz: 0.35 })
      .box(0.05, 0.14, 0.05, '#8a2818', 0.1, 0.48, 0.36, { rz: -0.35 })
      .build(),
  )
  for (const side of [-1, 1]) {
    const wing = new THREE.Group()
    wing.position.set(side * 0.18, 0.12, 0)
    wing.add(
      new Builder()
        .box(0.55, 0.04, 0.35, '#a82e22', side * 0.28, 0, 0)
        .box(0.28, 0.04, 0.22, '#c0392b', side * 0.58, 0.02, -0.05)
        .box(0.08, 0.04, 0.4, '#ff8a3d', side * 0.2, 0.02, 0.05, { glow: true })
        .build({ castShadow: false }),
    )
    c.body.add(wing)
    c.wings.push(wing)
  }
  c.body.position.y = c.hover
  return c
}

function elderDragon(): Creature {
  const c = creature('beast', 2.4)
  c.body.add(
    new Builder()
      .box(0.9, 0.7, 1.4, '#a82818', 0, 0.85, 0)
      .box(0.7, 0.2, 1.1, '#d44828', 0, 0.48, 0.05)
      .box(0.28, 0.28, 0.7, '#8a1e12', 0, 0.95, -0.85, { rx: 0.35 })
      .box(0.14, 0.14, 0.14, '#ffcf5a', 0, 1.1, -1.15, { glow: true })
      .box(0.7, 0.6, 0.7, '#c0392b', 0, 1.15, 0.85)
      .box(0.45, 0.32, 0.5, '#e05830', 0, 0.95, 1.25)
      .box(0.12, 0.12, 0.03, '#ffe27a', -0.18, 1.28, 1.18, { glow: true })
      .box(0.12, 0.12, 0.03, '#ffe27a', 0.18, 1.28, 1.18, { glow: true })
      .box(0.12, 0.4, 0.12, '#5a1810', -0.22, 1.55, 0.7, { rz: 0.35 })
      .box(0.12, 0.4, 0.12, '#5a1810', 0.22, 1.55, 0.7, { rz: -0.35 })
      .box(0.1, 0.18, 0.1, '#d9b54a', -0.28, 1.78, 0.62, { rz: 0.45 })
      .box(0.1, 0.18, 0.1, '#d9b54a', 0.28, 1.78, 0.62, { rz: -0.45 })
      .box(0.08, 0.2, 0.08, '#f2efe6', -0.16, 0.85, 1.48, { rx: -0.45 })
      .box(0.08, 0.2, 0.08, '#f2efe6', 0.16, 0.85, 1.48, { rx: -0.45 })
      .box(0.55, 0.08, 0.9, '#ff8a3d', 0, 1.25, 0.1, { glow: true })
      .build(),
  )
  for (const [x, z] of [[-0.32, 0.4], [0.32, 0.4], [-0.32, -0.4], [0.32, -0.4]] as const) {
    const leg = new THREE.Group()
    leg.position.set(x, 0.5, z)
    leg.add(new Builder().box(0.22, 0.5, 0.22, '#8a1e12', 0, -0.25, 0).box(0.24, 0.1, 0.28, '#c0392b', 0, -0.48, 0.04).build({ castShadow: false }))
    c.body.add(leg)
    c.legs.push(leg)
  }
  for (const side of [-1, 1]) {
    const wing = new THREE.Group()
    wing.position.set(side * 0.45, 1.1, -0.1)
    wing.add(
      new Builder()
        .box(0.7, 0.06, 0.5, '#8a1e12', side * 0.35, 0, 0)
        .box(0.4, 0.06, 0.35, '#a82818', side * 0.75, 0.04, -0.08)
        .build({ castShadow: false }),
    )
    c.body.add(wing)
    c.wings.push(wing)
  }
  c.group.scale.setScalar(1.35)
  c.height *= 1.35
  return c
}

export function idleActor(actor: Actor, time: number, phase: number) {
  if (actor.kind === 'humanoid') {
    idlePose(actor, time, phase)
    return
  }
  const wave = Math.sin(time * 2.4 + phase)
  actor.group.position.y = 0
  actor.group.rotation.set(0, 0, 0)
  actor.body.rotation.set(0, 0, 0)
  if (actor.kind === 'blob') {
    actor.body.scale.set(1 + wave * 0.05, 1 - wave * 0.07, 1 + wave * 0.05)
  } else if (actor.kind === 'flyer') {
    actor.body.position.y = actor.hover + Math.sin(time * 4 + phase) * 0.08
    for (const [index, wing] of actor.wings.entries()) {
      wing.rotation.z = (index === 0 ? 1 : -1) * Math.sin(time * 16 + phase) * 0.7
    }
  } else if (actor.kind === 'ghost') {
    actor.body.position.y = actor.hover + Math.sin(time * 2 + phase) * 0.06
  } else if (actor.kind === 'wisp') {
    actor.body.position.y = actor.hover + Math.sin(time * 3 + phase) * 0.12
    const pulse = 1 + Math.sin(time * 6 + phase) * 0.08
    actor.body.scale.setScalar(pulse)
  } else if (actor.kind === 'golem') {
    actor.body.rotation.z = wave * 0.03
  } else if (actor.kind === 'spider') {
    actor.body.position.y = Math.abs(wave) * 0.02
  } else {
    actor.body.position.y = wave * 0.012
    for (const leg of actor.legs) {
      leg.rotation.x = 0
    }
  }
}
