// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The game moves between four screens: title, fight,
// paused and over (winner banner + rematch).
//
// ?seed=N fixes the random pattern. ?shot=title|fight|special|ko (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_BLOCK, EVENT_HIT, EVENT_KO, EVENT_SPECIAL } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const random = createRandom(seed);
const world = createWorld(random);
const renderer = createRenderer(canvas);
const audio = createAudio();

/** Exposed for playtests and the screenshot tool: the live match state. */
window.__world = world.state;

function runShot(name) {
  const scene = stageShot(name, world, random);
  let painted = 0;
  function paint() {
    // A fixed render time keeps the staged frame deterministic.
    renderer.draw(world.state, scene.screen, 2.5);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let accumulator = 0;
  let last = performance.now();
  let lastTickSecond = -1;

  function announce(message) {
    status.textContent = message;
  }

  function startRound() {
    audio.unlock();
    world.reset();
    accumulator = 0;
    lastTickSecond = -1;
    screen = SCREEN_PLAY;
    announce('Round one. Ember versus Boulder. Fight!');
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      startRound();
    } else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      world.state.paused = true;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      world.state.paused = false;
      announce('Playing.');
    }
  }

  function step() {
    const intents = input.intents();
    const events = world.step(STEP, intents);
    if (events & EVENT_HIT) {
      audio.hit();
      const loser = world.state.loser;
      if (loser !== null) announce(`${loser.name} is down!`);
    }
    if (events & EVENT_BLOCK) audio.block();
    if (events & EVENT_SPECIAL) audio.special();
    if (events & EVENT_KO) audio.ko();
    if (world.state.phase === 'over' && screen === SCREEN_PLAY) {
      screen = SCREEN_OVER;
      const winner = world.state.winner;
      announce(winner === null ? 'Draw!' : `${winner.name} wins the round! Press Space for a rematch.`);
    }
    // Tick the last five seconds of the round.
    const whole = Math.ceil(world.state.timer);
    if (world.state.phase === 'fight' && whole <= 5 && whole >= 1 && whole !== lastTickSecond) {
      lastTickSecond = whole;
      audio.tick();
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        step();
        accumulator -= STEP;
        if (world.state.phase === 'over') screen = SCREEN_OVER;
      }
    } else {
      accumulator = 0;
    }
    // Wall-clock time drives the lanterns' sway and the fighters' idle bob,
    // so the title screen is alive even though the world is not stepping.
    renderer.draw(world.state, screen, now / 1000);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      world.state.paused = true;
      announce('Paused.');
    }
  });

  announce('Lantern Brawl. Two players, one screen. Press Space or click to fight.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
