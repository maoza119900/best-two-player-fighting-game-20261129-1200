// The screenshot scenes behind ?shot=title|fight|special|ko. Each one plays the
// real rules forward from a fresh world, steered by a simple deterministic AI
// (close in, strike in range, block when the foe winds up, throw a special when
// the range is long), so the frame is what a real game looks like and the same
// seed always gives the same frame.
import { FIELD, ROUND_SECONDS, STEP } from './config.js';
import { EVENT_HIT, EVENT_KO } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const TITLE_SECONDS = 4;
const LIMIT_SECONDS = 300;

/** One AI decision per fighter: move, block, jab, kick, special. */
function aiIntent(world, index, random) {
  const me = world.fighters[index];
  const foe = world.fighters[1 - index];
  const dist = Math.abs((foe.x + foe.width / 2) - (me.x + me.width / 2));
  const direction = (foe.x + foe.width / 2) > (me.x + me.width / 2) ? 1 : -1;
  const intent = { move: 0, block: false, jab: false, kick: false, special: false, jump: false };
  if (me.state === 'hit' || me.state === 'blockstun' || me.state === 'ko') return intent;
  // Never get shoved into a corner: near an edge, walk back toward the middle
  // instead of chasing, so the fight stays in the frame.
  if (me.x < 150) { intent.move = 1; return intent; }
  if (me.x > FIELD.width - 150 - me.width) { intent.move = -1; return intent; }
  // Block a foe that is mid-swing and close.
  if (foe.state === 'attack' && dist < 200 && random() < 0.45) {
    intent.block = true;
    return intent;
  }
  // A long-range special when the cooldown is ready and the foe is far.
  if (me.specialCd <= 0 && dist > 320 && random() < 0.25) {
    intent.special = true;
    return intent;
  }
  if (dist > 130) {
    intent.move = direction;
    // Jumps are rare on purpose: a frozen frame should show a fighter on the
    // ground, not mid-hop above the platform.
    if (dist > 260 && random() < 0.003) intent.jump = true;
    return intent;
  }
  // In range: pick a strike by distance, with a little variety.
  const roll = random();
  if (dist > 105 && roll < 0.55) intent.kick = true;
  else if (roll < 0.75) intent.jab = true;
  else intent.kick = true;
  return intent;
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * - title: both fighters idle under the lanterns.
 * - fight: frozen at the first landed hit after 3 s (hitstop + spark visible).
 * - special: frozen while a projectile is mid-flight.
 * - ko: played to a knockout, winner banner shown.
 */
export function stageShot(name, world, random) {
  world.reset();
  if (name !== 'fight' && name !== 'special' && name !== 'ko') {
    // Title: the fighters flank the controls panel instead of standing behind it.
    world.fighters[0].x = 170;
    world.fighters[1].x = 1040;
    world.fighters[0].facing = 1;
    world.fighters[1].facing = -1;
    for (let i = 0; i < TITLE_SECONDS / STEP; i += 1) {
      world.step(STEP, [
        { move: 0, block: false, jab: false, kick: false, special: false, jump: false },
        { move: 0, block: false, jab: false, kick: false, special: false, jump: false },
      ]);
    }
    world.state.phase = 'title';
    // The title backdrop should show a full round on the clock, not the
    // seconds the staging steps already burned.
    world.state.timer = ROUND_SECONDS;
    return { screen: SCREEN_TITLE };
  }
  if (name === 'ko') {
    for (let i = 0; i < LIMIT_SECONDS / STEP; i += 1) {
      const events = world.step(STEP, [aiIntent(world, 0, random), aiIntent(world, 1, random)]);
      if (world.state.phase === 'over') break;
      void events;
    }
    return { screen: world.state.phase === 'over' ? SCREEN_OVER : SCREEN_PLAY };
  }
  for (let i = 0; i < LIMIT_SECONDS / STEP; i += 1) {
    const events = world.step(STEP, [aiIntent(world, 0, random), aiIntent(world, 1, random)]);
    const elapsed = world.state.elapsed;
    if (name === 'fight') {
      // Freeze on the first landed hit after 3 s: the world is in hitstop now,
      // so the spark and the reeling fighter are both in the frame.
      if (elapsed >= 3 && (events & EVENT_HIT)) return { screen: SCREEN_PLAY };
    } else if (name === 'special') {
      // Freeze while a projectile is mid-flight between the fighters — the
      // fireball reads best, the stone lob counts if it is still up high.
      // No long warm-up: the first special leaves well before one second in,
      // and the fighters rarely separate again after that.
      const p = world.projectiles[0];
      if (p && elapsed >= 0.2) {
        const between = p.x > Math.min(world.fighters[0].x, world.fighters[1].x) && p.x < Math.max(world.fighters[0].x, world.fighters[1].x) + 100;
        if ((p.kind === 'ember' && between) || (p.kind === 'boulder' && p.y < 480 && between)) return { screen: SCREEN_PLAY };
      }
    }
    if (world.state.phase === 'over') return { screen: SCREEN_OVER };
  }
  return { screen: SCREEN_PLAY };
}

export { EVENT_HIT, EVENT_KO };
