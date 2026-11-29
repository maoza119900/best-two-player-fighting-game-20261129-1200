// Hit resolution: ranges, damage, hitstop, knockback and sparks. Pure rules — no
// drawing, no browser. A melee strike only connects during its active window, only
// once per swing, and only if the defender's body is inside the strike's reach.
// A block only works while the defender is holding block, on the ground, and facing
// the attacker; it turns the hit into chip damage and blockstun.
import { FIELD, MOVES, SPECIALS } from './config.js';
import { STATE_ATTACK, applyHit, moveData, specialData } from './fighter.js';

export const EVENT_HIT = 1;
export const EVENT_KO = 2;
export const EVENT_BLOCK = 4;
export const EVENT_SPECIAL = 8;

/** Centre x of a fighter's body box. */
export function centre(fighter) {
  return fighter.x + fighter.width / 2;
}

/** Is the defender blocking this attacker right now? */
export function isBlocking(defender, attacker) {
  if (defender.state !== 'block' || !defender.onGround) return false;
  // Facing the attacker means the defender's facing points at them.
  return (attacker.x - defender.x) * defender.facing > 0;
}

/**
 * Try to land one melee swing. Returns an event flag (0 when nothing connects).
 * `onSpark` is called with (x, y, blocked) when a hit lands, for the renderer.
 */
export function resolveMelee(attacker, defender, onSpark) {
  if (attacker.state !== STATE_ATTACK || attacker.move === 'special' || attacker.moveHit) return 0;
  const data = moveData(attacker, attacker.move);
  if (data === null) return 0;
  if (attacker.moveT < data.startup || attacker.moveT > data.startup + data.active) return 0;
  const reach = centre(attacker) + attacker.facing * (attacker.width / 2 + data.range);
  // The defender's edge nearest the attacker, and the far edge behind it.
  const defFront = attacker.facing === 1 ? defender.x : defender.x + defender.width;
  const defBack = attacker.facing === 1 ? defender.x + defender.width : defender.x;
  const inFront = attacker.facing === 1 ? reach >= defFront : reach <= defFront;
  const behind = attacker.facing === 1 ? centre(attacker) < defBack : centre(attacker) > defBack;
  const vertical = defender.y < attacker.y + attacker.height && defender.y + defender.height > attacker.y;
  if (!inFront || !behind || !vertical) return 0;

  attacker.moveHit = true;
  const blocked = isBlocking(defender, attacker);
  applyHit(defender, data, blocked);
  attacker.hitstop = data.hitstop;
  defender.hitstop = data.hitstop;
  const sparkX = attacker.facing === 1 ? Math.min(reach, defFront) : Math.max(reach, defFront);
  if (onSpark) onSpark(sparkX, defender.y + defender.height * 0.45, blocked);
  if (defender.hp <= 0) return EVENT_HIT | EVENT_KO;
  return blocked ? EVENT_BLOCK : EVENT_HIT;
}

/** Spawn a projectile when a special cast reaches its release moment.
 * The cast is 0.45 s; the fireball leaves the hand at 0.18 s, so the foe
 * sees the wind-up before the projectile exists. */
export function maybeSpawnProjectile(fighter, projectiles) {
  if (fighter.state !== STATE_ATTACK || fighter.move !== 'special' || fighter.moveHit) return false;
  if (fighter.moveT < 0.18) return false;
  fighter.moveHit = true;
  const spec = specialData(fighter);
  projectiles.push({
    owner: fighter.index,
    kind: fighter.def.special,
    x: centre(fighter) + fighter.facing * (fighter.width / 2 + 24),
    y: fighter.y + fighter.height * 0.42,
    vx: fighter.facing * spec.speed,
    vy: -60,
    radius: spec.radius,
    damage: spec.damage,
    arc: spec.arc,
    alive: true,
  });
  return true;
}

/**
 * Move projectiles and test them against the opponent's body. Returns event flags.
 * `onSpark` is called with (x, y, blocked) when a projectile connects.
 */
export function stepProjectiles(projectiles, fighters, dt, onSpark) {
  let events = 0;
  for (const p of projectiles) {
    if (!p.alive) continue;
    p.vy += p.arc * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.x < 20 || p.x > FIELD.width - 20 || p.y > FIELD.groundY + 30 || p.y < -80) {
      p.alive = false;
      continue;
    }
    const foe = fighters[1 - p.owner];
    if (foe.state === 'ko') continue;
    const hitX = p.x + p.radius > foe.x && p.x - p.radius < foe.x + foe.width;
    const hitY = p.y + p.radius > foe.y && p.y - p.radius < foe.y + foe.height;
    if (!hitX || !hitY) continue;
    p.alive = false;
    const blocked = isBlocking(foe, fighters[p.owner]);
    const data = { damage: p.damage, hitstun: 0.55, blockstun: 0.3, knockback: 380, hitstop: 0.1 };
    applyHit(foe, data, blocked);
    foe.hitstop = data.hitstop;
    if (onSpark) onSpark(p.x, p.y, blocked);
    events |= blocked ? EVENT_BLOCK : EVENT_HIT;
    if (foe.hp <= 0) events |= EVENT_KO;
  }
  return events;
}

/** The move table, for the HUD and the renderer's pose lookup. */
export { MOVES, SPECIALS };
