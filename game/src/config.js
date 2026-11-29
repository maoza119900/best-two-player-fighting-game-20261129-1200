// Lantern Brawl — every tuning number, colour and fighter definition in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the window,
// so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720, groundY: 600 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** One round lasts this long; equal health at zero means sudden death, not a draw.
 * The timer is the round's spine: everything else (hitstop, slow-mo) freezes it. */
export const ROUND_SECONDS = 60;

export const GRAVITY = 2600;
export const WALK_SPEED = 300;

/** Damage dealt through a block (chip): small, but it keeps turtling honest. */
export const CHIP_DAMAGE = 1;

/**
 * A move's shape. range is the reach of the strike in front of the fighter's body;
 * startup/active/recovery are seconds; hitstun/blockstun are seconds the defender
 * is locked; knockback is px/s of shove; hitstop is seconds both fighters freeze.
 */
export const MOVES = {
  jab:   { range: 92,  damage: 6,  startup: 0.08, active: 0.08, recovery: 0.16, hitstun: 0.34, blockstun: 0.20, knockback: 160, hitstop: 0.07 },
  kick:  { range: 128, damage: 9,  startup: 0.14, active: 0.09, recovery: 0.24, hitstun: 0.42, blockstun: 0.26, knockback: 260, hitstop: 0.09 },
  punch: { range: 96,  damage: 11, startup: 0.16, active: 0.09, recovery: 0.30, hitstun: 0.50, blockstun: 0.30, knockback: 340, hitstop: 0.11 },
  sweep: { range: 150, damage: 13, startup: 0.24, active: 0.10, recovery: 0.42, hitstun: 0.58, blockstun: 0.34, knockback: 420, hitstop: 0.12 },
};

/** Projectiles: speed px/s, damage, radius, cooldown seconds, and arc (px/s^2 of gravity). */
export const SPECIALS = {
  ember:  { speed: 560, damage: 10, radius: 16, cooldown: 3.0, arc: 0,    name: 'Ember Toss' },
  boulder:{ speed: 380, damage: 16, radius: 22, cooldown: 4.0, arc: 500,  name: 'Stone Lob' },
};

/** The two fighters. width/height are the body box; speed and jump shape the match-up. */
export const FIGHTERS = [
  {
    id: 'ember',
    name: 'EMBER',
    title: 'the ember fox',
    hp: 100,
    width: 64,
    height: 148,
    speed: 330,
    jump: 980,
    color: '#ff8c2e',
    dark: '#c85a12',
    accent: '#ffd23e',
    jab: 'jab',
    kick: 'kick',
    special: 'ember',
    startX: 380,
  },
  {
    id: 'boulder',
    name: 'BOULDER',
    title: 'the stone badger',
    hp: 115,
    width: 92,
    height: 158,
    speed: 235,
    jump: 820,
    color: '#7d94b5',
    dark: '#4c617e',
    accent: '#e8eef7',
    jab: 'punch',
    kick: 'sweep',
    special: 'boulder',
    startX: 900,
  },
];

export const PALETTE = {
  backdrop: '#0b0e1a',
  skyTop: '#141a38',
  skyMid: '#2a2350',
  skyLow: '#4a2b52',
  moon: '#f7ead0',
  moonGlow: 'rgba(247, 234, 208, 0.25)',
  platform: '#5a3d24',
  platformTop: '#8a5f36',
  platformEdge: '#3c2716',
  lanternRed: '#e23b2e',
  lanternGold: '#f2a541',
  lanternGlow: 'rgba(242, 165, 65, 0.30)',
  text: '#f5efe0',
  muted: '#b8aec9',
  panel: 'rgba(16, 14, 32, 0.88)',
  emberBar: '#ff8c2e',
  boulderBar: '#7d94b5',
  barBack: 'rgba(0, 0, 0, 0.55)',
  barChip: '#ffffff',
  timer: '#ffd23e',
  spark: '#ffe066',
  sparkHot: '#ff7a1a',
  fire: '#ff9a2e',
  rock: '#9aa7bd',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
