// Match state: health, timer, rounds, winner, particles, hitstop and KO slow-mo.
// The world owns the two fighters, the projectiles and the sparks; step() advances
// one fixed step and returns what happened as bit flags, so the caller can react
// (sounds, announcements) without the world knowing about screens or sound.
import { FIELD, ROUND_SECONDS, STEP } from './config.js';
import {
  STATE_ATTACK, STATE_KO, STATE_WIN, createFighter, resetFighter, startAttack,
  startSpecial, stepFighter,
} from './fighter.js';
import {
  EVENT_BLOCK, EVENT_HIT, EVENT_KO, EVENT_SPECIAL, centre, maybeSpawnProjectile,
  resolveMelee, stepProjectiles,
} from './combat.js';

export const EVENT_ROUND_END = 16;
export const EVENT_TIMER_END = 32;

export { EVENT_HIT, EVENT_KO, EVENT_BLOCK, EVENT_SPECIAL };

const MAX_PARTICLES = 48;
const KO_SLOWMO = 1.2;
/** The banner after a time-out comes up a little sooner than after a KO. */
const TIMER_END_DELAY = 0.8;

/** A spark burst at a hit: position, velocity, life, colour, size. */
function spawnSpark(particles, x, y, blocked, random) {
  const count = blocked ? 6 : 12;
  for (let i = 0; i < count; i += 1) {
    let p = null;
    for (const slot of particles) if (!slot.alive) { p = slot; break; }
    if (p === null) return;
    const angle = random() * Math.PI * 2;
    const speed = 120 + random() * 380;
    p.alive = true;
    p.x = x;
    p.y = y;
    p.vx = Math.cos(angle) * speed;
    p.vy = Math.sin(angle) * speed - 60;
    p.life = 0.28 + random() * 0.22;
    p.maxLife = p.life;
    p.size = 3 + random() * 5;
    p.blocked = blocked;
  }
}

export function createWorld(random) {
  const fighters = [createFighter(0), createFighter(1)];
  const projectiles = [];
  const particles = [];
  for (let i = 0; i < MAX_PARTICLES; i += 1) {
    particles.push({ alive: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, size: 4, blocked: false });
  }
  const state = {
    fighters,
    projectiles,
    particles,
    phase: 'title',
    timer: ROUND_SECONDS,
    suddenDeath: false,
    winner: null,
    loser: null,
    hitstop: 0,
    slowmo: 0,
    elapsed: 0,
    paused: false,
    koT: 0,
    /** Where the last hit landed, for the renderer's impact flash. */
    lastHit: null,
  };

  function reset() {
    for (const f of fighters) resetFighter(f);
    projectiles.length = 0;
    for (const p of particles) p.alive = false;
    state.phase = 'fight';
    state.timer = ROUND_SECONDS;
    state.suddenDeath = false;
    state.winner = null;
    state.loser = null;
    state.hitstop = 0;
    state.slowmo = 0;
    state.elapsed = 0;
    state.paused = false;
    state.koT = 0;
    state.lastHit = null;
  }

  function toTitle() {
    reset();
    state.phase = 'title';
  }

  /** Face both fighters at each other; called every step while they can act. */
  function faceEachOther() {
    const [a, b] = fighters;
    if (a.state === STATE_KO || b.state === STATE_KO) return;
    if (centre(a) < centre(b)) { a.facing = 1; b.facing = -1; }
    else { a.facing = -1; b.facing = 1; }
  }

  function endRound(winner, loser) {
    state.phase = 'over';
    state.winner = winner;
    state.loser = loser;
    if (winner !== null) winner.state = STATE_WIN;
    if (loser !== null) loser.state = STATE_KO;
  }

  function onSpark(x, y, blocked) {
    state.lastHit = { x, y };
    spawnSpark(particles, x, y, blocked, random);
  }

  /**
   * One fixed step. `intents` is [p1, p2] from input (or the AI). During hitstop
   * nothing moves except the hitstop clock; during KO slow-mo the world crawls
   * until the banner goes up.
   */
  function step(dt, intents) {
    if (state.phase !== 'fight') return 0;
    let events = 0;
    state.elapsed += dt;

    if (state.slowmo > 0) {
      state.slowmo -= dt;
      state.koT += dt;
      // The KO slow-mo swallows any leftover hitstop, so the impact flash
      // does not linger on the winner's banner frame.
      state.hitstop = 0;
      for (const p of particles) {
        if (!p.alive) continue;
        p.life -= dt * 0.25;
        p.x += p.vx * dt * 0.25;
        p.y += p.vy * dt * 0.25;
        if (p.life <= 0) p.alive = false;
      }
      if (state.slowmo <= 0) endRound(state.winner, state.loser);
      return events;
    }

    if (state.hitstop > 0) {
      state.hitstop -= dt;
      for (const f of fighters) f.hitstop = Math.max(0, f.hitstop - dt);
      return events;
    }

    // Timer: a round ends on time, or goes to sudden death on equal health.
    state.timer -= dt;
    if (state.timer <= 0) {
      state.timer = 0;
      const [a, b] = fighters;
      if (!state.suddenDeath && a.hp === b.hp) {
        state.suddenDeath = true;
        events |= EVENT_TIMER_END;
      } else if (!state.suddenDeath) {
        const winner = a.hp > b.hp ? a : b;
        const loser = winner === a ? b : a;
        state.winner = winner;
        state.loser = loser;
        state.slowmo = TIMER_END_DELAY;
        state.koT = 0;
        events |= EVENT_TIMER_END;
        return events;
      }
    }

    faceEachOther();
    for (let i = 0; i < 2; i += 1) {
      const fighter = fighters[i];
      const intent = intents[i];
      if (intent.jab) startAttack(fighter, 'jab');
      else if (intent.kick) startAttack(fighter, 'kick');
      else if (intent.special) {
        if (startSpecial(fighter)) events |= EVENT_SPECIAL;
      }
      stepFighter(fighter, dt, intent);
    }

    // Melee hits, then projectiles (a special's cast may also spawn one now).
    for (let i = 0; i < 2; i += 1) {
      if (maybeSpawnProjectile(fighters[i], projectiles)) events |= EVENT_SPECIAL;
    }
    for (let i = 0; i < 2; i += 1) {
      const hit = resolveMelee(fighters[i], fighters[1 - i], onSpark);
      events |= hit;
      if (hit & EVENT_KO) {
        state.winner = fighters[i];
        state.loser = fighters[1 - i];
        state.slowmo = KO_SLOWMO;
        state.koT = 0;
        state.hitstop = 0;
      } else if (hit & EVENT_HIT) {
        state.hitstop = Math.max(fighters[0].hitstop, fighters[1].hitstop, 0.05);
      }
    }
    events |= stepProjectiles(projectiles, fighters, dt, onSpark);
    if (events & EVENT_KO && state.slowmo === 0) {
      // A projectile KO: find the loser by health and start the slow-mo.
      const loser = fighters.find((f) => f.hp <= 0);
      if (loser) {
        state.winner = fighters[1 - loser.index];
        state.loser = loser;
        state.slowmo = KO_SLOWMO;
        state.koT = 0;
      }
    }
    if (events & EVENT_HIT && state.hitstop === 0) state.hitstop = 0.05;

    // Sudden death: the next damage ends the round at once — the fighter
    // who just took the hit is the loser, the other one the winner.
    if (state.suddenDeath && (events & EVENT_HIT)) {
      const hurt = fighters.find((f) => f.state === 'hit' || f.state === 'blockstun');
      if (hurt && state.slowmo === 0) {
        state.winner = fighters[1 - hurt.index];
        state.loser = hurt;
        state.slowmo = KO_SLOWMO;
        state.koT = 0;
      }
    }

    // Particles always animate.
    for (const p of particles) {
      if (!p.alive) continue;
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += (p.vy + 300 * dt) * dt;
      p.vy += 300 * dt;
      if (p.life <= 0) p.alive = false;
    }
    for (let i = projectiles.length - 1; i >= 0; i -= 1) {
      if (!projectiles[i].alive) projectiles.splice(i, 1);
    }
    return events;
  }

  toTitle();
  return { state, reset, toTitle, step, fighters, projectiles, particles };
}

export { FIELD, STEP };
