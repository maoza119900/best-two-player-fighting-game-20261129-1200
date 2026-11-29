// One fighter's state machine and move data. A fighter is a plain object the world
// steps: position, velocity, health, facing, a state with a timer, the move it is
// performing, and its special cooldown. No drawing and no browser in here.
import { FIELD, FIGHTERS, GRAVITY, MOVES, SPECIALS } from './config.js';

export const STATE_IDLE = 'idle';
export const STATE_WALK = 'walk';
export const STATE_JUMP = 'jump';
export const STATE_BLOCK = 'block';
export const STATE_ATTACK = 'attack';
export const STATE_HIT = 'hit';
export const STATE_BLOCKSTUN = 'blockstun';
export const STATE_KO = 'ko';
export const STATE_WIN = 'win';

/** States in which a fighter can start a new move or walk away. */
export function canAct(fighter) {
  return fighter.state === STATE_IDLE || fighter.state === STATE_WALK || fighter.state === STATE_BLOCK;
}

export function createFighter(index) {
  const def = FIGHTERS[index];
  return {
    index,
    def,
    id: def.id,
    name: def.name,
    x: def.startX,
    y: FIELD.groundY - def.height,
    vx: 0,
    vy: 0,
    width: def.width,
    height: def.height,
    hp: def.hp,
    maxHp: def.hp,
    facing: index === 0 ? 1 : -1,
    state: STATE_IDLE,
    stateT: 0,
    move: null,
    moveT: 0,
    moveHit: false,
    specialCd: 0,
    onGround: true,
    /** Seconds of hitstop the fighter is frozen by; the world counts this down. */
    hitstop: 0,
    /** 0..1 walk-cycle phase, for the renderer's leg swing. */
    walkPhase: 0,
  };
}

export function resetFighter(fighter) {
  const def = fighter.def;
  fighter.x = def.startX;
  fighter.y = FIELD.groundY - fighter.height;
  fighter.vx = 0;
  fighter.vy = 0;
  fighter.hp = def.hp;
  fighter.facing = fighter.index === 0 ? 1 : -1;
  fighter.state = STATE_IDLE;
  fighter.stateT = 0;
  fighter.move = null;
  fighter.moveT = 0;
  fighter.moveHit = false;
  fighter.specialCd = 0;
  fighter.onGround = true;
  fighter.hitstop = 0;
  fighter.walkPhase = 0;
}

/** The move data for a named attack of this fighter (jab, kick, or its special's melee). */
export function moveData(fighter, kind) {
  if (kind === 'jab') return MOVES[fighter.def.jab];
  if (kind === 'kick') return MOVES[fighter.def.kick];
  return null;
}

export function specialData(fighter) {
  return SPECIALS[fighter.def.special];
}

/** Start a melee attack; returns false when the fighter cannot act right now. */
export function startAttack(fighter, kind) {
  if (!canAct(fighter)) return false;
  const data = moveData(fighter, kind);
  if (data === null) return false;
  fighter.state = STATE_ATTACK;
  fighter.stateT = 0;
  fighter.move = kind;
  fighter.moveT = 0;
  fighter.moveHit = false;
  return true;
}

/** Start the special: a short cast, then the world spawns the projectile. */
export function startSpecial(fighter) {
  if (!canAct(fighter) || fighter.specialCd > 0) return false;
  fighter.state = STATE_ATTACK;
  fighter.stateT = 0;
  fighter.move = 'special';
  fighter.moveT = 0;
  fighter.moveHit = false;
  fighter.specialCd = specialData(fighter).cooldown;
  return true;
}

/** Put the fighter into hitstun (or blockstun when blocking) after a hit lands.
 * Knockback shoves the defender away from the attacker: the defender faces the
 * attacker, so away is the opposite of their facing. */
export function applyHit(fighter, data, blocked) {
  if (blocked) {
    fighter.state = STATE_BLOCKSTUN;
    fighter.stateT = data.blockstun;
    fighter.hp = Math.max(0, fighter.hp - 1);
  } else {
    fighter.state = STATE_HIT;
    fighter.stateT = data.hitstun;
    fighter.hp = Math.max(0, fighter.hp - data.damage);
    fighter.vx = data.knockback * (fighter.facing * -1);
  }
  fighter.move = null;
  fighter.moveT = 0;
}

/** Advance the fighter one fixed step: timers, gravity, walking, attack phases. */
export function stepFighter(fighter, dt, intent) {
  if (fighter.state === STATE_KO || fighter.state === STATE_WIN) return;
  if (fighter.specialCd > 0) fighter.specialCd = Math.max(0, fighter.specialCd - dt);

  if (fighter.state === STATE_HIT || fighter.state === STATE_BLOCKSTUN) {
    fighter.stateT -= dt;
    if (fighter.stateT <= 0) {
      fighter.state = STATE_IDLE;
      fighter.stateT = 0;
    }
  } else if (fighter.state === STATE_ATTACK) {
    fighter.moveT += dt;
    const data = fighter.move === 'special' ? null : moveData(fighter, fighter.move);
    const total = fighter.move === 'special'
      ? 0.45
      : (data.startup + data.active + data.recovery);
    if (fighter.moveT >= total) {
      fighter.state = STATE_IDLE;
      fighter.stateT = 0;
      fighter.move = null;
      fighter.moveT = 0;
    }
  } else {
    // Idle / walk / jump / block: read the intent.
    if (intent.jump && fighter.onGround) {
      fighter.vy = -fighter.def.jump;
      fighter.onGround = false;
      fighter.state = STATE_JUMP;
    } else if (intent.block && fighter.onGround) {
      fighter.state = STATE_BLOCK;
      fighter.vx = 0;
    } else if (intent.move !== 0 && fighter.onGround) {
      fighter.state = STATE_WALK;
      fighter.vx = intent.move * fighter.def.speed;
      fighter.walkPhase += dt * 11;
    } else if (fighter.onGround) {
      fighter.state = STATE_IDLE;
      fighter.vx = 0;
    }
  }

  // Gravity and the floor.
  if (!fighter.onGround) {
    fighter.vy += GRAVITY * dt;
    fighter.y += fighter.vy * dt;
    if (fighter.y >= FIELD.groundY - fighter.height) {
      fighter.y = FIELD.groundY - fighter.height;
      fighter.vy = 0;
      fighter.onGround = true;
      if (fighter.state === STATE_JUMP) fighter.state = STATE_IDLE;
    }
  }
  fighter.x += fighter.vx * dt;
  // Knockback decays; walking sets vx every step, so decay only matters in stun.
  if (fighter.state === STATE_HIT || fighter.state === STATE_BLOCKSTUN) {
    fighter.vx *= Math.max(0, 1 - 6 * dt);
  }
  // Stay on the wooden platform.
  const minX = 60;
  const maxX = FIELD.width - 60 - fighter.width;
  if (fighter.x < minX) { fighter.x = minX; fighter.vx = Math.max(0, fighter.vx); }
  if (fighter.x > maxX) { fighter.x = maxX; fighter.vx = Math.min(0, fighter.vx); }
}
