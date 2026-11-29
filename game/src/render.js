// Drawing only: the world's state and the current screen in, pixels out. The
// 1280x720 playfield is scaled to fit the window and centred, the margin filled
// with the backdrop colour. Everything is drawn with canvas paths — no images,
// no fonts loaded from anywhere: a night lantern-festival stage, an ember fox
// and a stone badger, health bars, sparks and banners.
import { FIELD, FONT, PALETTE, ROUND_SECONDS } from './config.js';
import { STATE_ATTACK, STATE_BLOCK, STATE_HIT, STATE_KO, STATE_WALK } from './fighter.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

/** Lanterns strung across the sky: x, y, size, sway phase. */
const LANTERNS = [
  { x: 150, y: 96, r: 30, phase: 0.0 },
  { x: 330, y: 70, r: 24, phase: 1.3 },
  { x: 520, y: 104, r: 34, phase: 2.4 },
  { x: 760, y: 76, r: 26, phase: 0.7 },
  { x: 950, y: 100, r: 32, phase: 1.9 },
  { x: 1130, y: 72, r: 24, phase: 3.1 },
];

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const fonts = new Map();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align, weight) {
    const key = `${size}:${weight ?? ''}`;
    if (!fonts.has(key)) fonts.set(key, `${weight ?? ''} ${size}px ${FONT}`.trim());
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align ?? 'left';
    context.fillText(value, x, y);
  }

  function lantern(x, y, r, t, phase) {
    const sway = Math.sin(t * 0.8 + phase) * 4;
    const cx = x + sway;
    context.save();
    context.strokeStyle = 'rgba(0,0,0,0.6)';
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(cx, y - r - 26);
    context.lineTo(cx, y - r);
    context.stroke();
    context.fillStyle = PALETTE.lanternGlow;
    context.beginPath();
    context.arc(cx, y, r * 1.7, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.lanternRed;
    context.beginPath();
    context.ellipse(cx, y, r, r * 1.15, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.lanternGold;
    context.fillRect(cx - r * 0.55, y - r * 0.4, r * 1.1, 4);
    context.fillRect(cx - r * 0.55, y + r * 0.4 - 4, r * 1.1, 4);
    context.fillStyle = '#ffd98a';
    context.fillRect(cx - 3, y + r * 1.15, 6, 12);
    context.restore();
  }

  function drawStage(t) {
    const sky = context.createLinearGradient(0, 0, 0, FIELD.groundY);
    sky.addColorStop(0, PALETTE.skyTop);
    sky.addColorStop(0.55, PALETTE.skyMid);
    sky.addColorStop(1, PALETTE.skyLow);
    context.fillStyle = sky;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    // Moon and its glow, lower right, clear of the health bars and cooldown text.
    context.fillStyle = PALETTE.moonGlow;
    context.beginPath();
    context.arc(1150, 215, 86, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.moon;
    context.beginPath();
    context.arc(1150, 215, 54, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = 'rgba(210, 190, 150, 0.5)';
    context.beginPath();
    context.arc(1132, 203, 10, 0, Math.PI * 2);
    context.arc(1168, 233, 14, 0, Math.PI * 2);
    context.arc(1158, 193, 7, 0, Math.PI * 2);
    context.fill();
    // Stars.
    context.fillStyle = 'rgba(255, 255, 255, 0.7)';
    const stars = [[90, 60], [210, 150], [420, 44], [640, 130], [880, 52], [1200, 170], [700, 50], [60, 220]];
    for (const [sx, sy] of stars) {
      context.beginPath();
      context.arc(sx, sy, 2, 0, Math.PI * 2);
      context.fill();
    }
    // The string of lanterns.
    context.strokeStyle = 'rgba(0,0,0,0.55)';
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(60, 60);
    context.quadraticCurveTo(640, 130, 1220, 56);
    context.stroke();
    for (const l of LANTERNS) lantern(l.x, l.y, l.r, t, l.phase);
    // Distant rooftops, then the wooden platform.
    context.fillStyle = '#1c1633';
    context.beginPath();
    context.moveTo(0, FIELD.groundY);
    context.lineTo(0, 520);
    context.lineTo(180, 470);
    context.lineTo(360, 520);
    context.lineTo(360, FIELD.groundY);
    context.closePath();
    context.fill();
    context.fillStyle = '#221a3a';
    context.beginPath();
    context.moveTo(920, FIELD.groundY);
    context.lineTo(920, 500);
    context.lineTo(1100, 452);
    context.lineTo(1280, 500);
    context.lineTo(1280, FIELD.groundY);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.platform;
    context.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    context.fillStyle = PALETTE.platformTop;
    context.fillRect(0, FIELD.groundY, FIELD.width, 14);
    context.fillStyle = PALETTE.platformEdge;
    for (let x = 40; x < FIELD.width; x += 120) context.fillRect(x, FIELD.groundY + 14, 3, FIELD.height - FIELD.groundY - 14);
    // Two small lanterns flanking the platform.
    lantern(70, FIELD.groundY - 46, 20, t, 0.4);
    lantern(1210, FIELD.groundY - 46, 20, t, 2.2);
  }

  /** One fighter, drawn from its body box, state and facing. A knocked-out fighter
   * is drawn slumped on the platform instead of standing. */
  function drawFighter(f, t) {
    if (f.state === STATE_KO) {
      const cx = f.x + f.width / 2;
      context.save();
      context.translate(cx, FIELD.groundY - 8);
      context.rotate(f.facing * 0.12);
      context.fillStyle = f.def.dark;
      context.beginPath();
      context.roundRect(-f.width * 0.7, -f.height * 0.22, f.width * 1.4, f.height * 0.22, 10);
      context.fill();
      context.fillStyle = f.def.color;
      context.beginPath();
      context.arc(f.width * 0.72 * f.facing, -f.height * 0.16, f.height * 0.15, 0, Math.PI * 2);
      context.fill();
      context.restore();
      return;
    }
    const x = f.x;
    const y = f.y;
    const w = f.width;
    const h = f.height;
    const cx = x + w / 2;
    const facing = f.facing;
    const def = f.def;
    const lean = f.state === STATE_ATTACK ? 0.14 * facing : f.state === STATE_HIT ? -0.22 * facing : 0;
    const crouch = f.state === STATE_BLOCK ? 0.82 : 1;
    const flash = f.state === STATE_HIT && Math.floor(t * 20) % 2 === 0;
    const body = flash ? '#ffffff' : def.color;
    const dark = flash ? '#e8e8e8' : def.dark;
    const accent = def.accent;

    context.save();
    context.translate(cx, y + h);
    context.scale(facing, 1);
    context.rotate(lean * 0.4);

    // Shadow.
    context.fillStyle = 'rgba(0,0,0,0.35)';
    context.beginPath();
    context.ellipse(0, 2, w * 0.62, 8, 0, 0, Math.PI * 2);
    context.fill();

    const legSwing = f.state === STATE_WALK ? Math.sin(f.walkPhase) * 10 : 0;
    const hop = f.state === 'jump' ? 0 : 0;
    void hop;

    // Legs.
    context.fillStyle = dark;
    context.fillRect(-w * 0.32 + legSwing, -h * 0.30 * crouch, w * 0.2, h * 0.30 * crouch);
    context.fillRect(w * 0.12 - legSwing, -h * 0.30 * crouch, w * 0.2, h * 0.30 * crouch);
    // Tail (fox) or back quills (badger), behind the body.
    if (f.id === 'ember') {
      context.fillStyle = body;
      context.beginPath();
      context.moveTo(-w * 0.2, -h * 0.55);
      context.quadraticCurveTo(-w * 0.95, -h * 0.72, -w * 0.85, -h * 0.28);
      context.quadraticCurveTo(-w * 0.5, -h * 0.34, -w * 0.28, -h * 0.4);
      context.closePath();
      context.fill();
      context.fillStyle = accent;
      context.beginPath();
      context.moveTo(-w * 0.8, -h * 0.34);
      context.quadraticCurveTo(-w * 0.92, -h * 0.5, -w * 0.78, -h * 0.55);
      context.quadraticCurveTo(-w * 0.66, -h * 0.4, -w * 0.6, -h * 0.3);
      context.closePath();
      context.fill();
    } else {
      context.fillStyle = accent;
      for (let i = 0; i < 3; i += 1) {
        context.beginPath();
        context.moveTo(-w * 0.42, -h * (0.55 + i * 0.09));
        context.lineTo(-w * 0.62, -h * (0.66 + i * 0.09));
        context.lineTo(-w * 0.34, -h * (0.62 + i * 0.09));
        context.closePath();
        context.fill();
      }
    }
    // Torso.
    context.fillStyle = body;
    context.beginPath();
    context.roundRect(-w * 0.42, -h * 0.78 * crouch, w * 0.84, h * 0.52 * crouch, 14);
    context.fill();
    // Belly patch.
    context.fillStyle = f.id === 'ember' ? '#ffe9c9' : '#dfe6f2';
    context.beginPath();
    context.ellipse(w * 0.08, -h * 0.52 * crouch, w * 0.22, h * 0.18 * crouch, 0, 0, Math.PI * 2);
    context.fill();
    // Head.
    const headY = -h * 0.86 * crouch;
    context.fillStyle = body;
    context.beginPath();
    context.arc(w * 0.06, headY, h * 0.17, 0, Math.PI * 2);
    context.fill();
    if (f.id === 'ember') {
      // Pointy fox ears.
      context.fillStyle = body;
      context.beginPath();
      context.moveTo(-w * 0.08, headY - h * 0.10);
      context.lineTo(-w * 0.16, headY - h * 0.30);
      context.lineTo(w * 0.06, headY - h * 0.16);
      context.closePath();
      context.fill();
      context.beginPath();
      context.moveTo(w * 0.14, headY - h * 0.13);
      context.lineTo(w * 0.30, headY - h * 0.30);
      context.lineTo(w * 0.34, headY - h * 0.08);
      context.closePath();
      context.fill();
      context.fillStyle = accent;
      context.beginPath();
      context.moveTo(-w * 0.10, headY - h * 0.13);
      context.lineTo(-w * 0.14, headY - h * 0.24);
      context.lineTo(w * 0.0, headY - h * 0.15);
      context.closePath();
      context.fill();
      // Snout.
      context.fillStyle = '#ffe9c9';
      context.beginPath();
      context.moveTo(w * 0.16, headY + 2);
      context.lineTo(w * 0.44, headY + h * 0.05);
      context.lineTo(w * 0.16, headY + h * 0.09);
      context.closePath();
      context.fill();
    } else {
      // Round badger ears and the white face stripe.
      context.fillStyle = dark;
      context.beginPath();
      context.arc(-w * 0.08, headY - h * 0.14, h * 0.06, 0, Math.PI * 2);
      context.arc(w * 0.22, headY - h * 0.14, h * 0.06, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = accent;
      context.beginPath();
      context.ellipse(w * 0.16, headY, w * 0.10, h * 0.15, 0, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = dark;
      context.beginPath();
      context.ellipse(w * 0.10, headY - h * 0.04, w * 0.045, h * 0.11, 0.2, 0, Math.PI * 2);
      context.fill();
    }
    // Eye (determined, or squeezed shut while blocking / reeling).
    context.fillStyle = '#1a1210';
    if (f.state === STATE_BLOCK || f.state === STATE_HIT) {
      context.fillRect(w * 0.14, headY - h * 0.02, w * 0.14, 3);
    } else {
      context.beginPath();
      context.arc(w * 0.20, headY - h * 0.02, 4.5, 0, Math.PI * 2);
      context.fill();
    }
    // Arms: a guard, a punch, a kick, or a block shell.
    context.strokeStyle = body;
    context.lineCap = 'round';
    if (f.state === STATE_BLOCK) {
      context.lineWidth = 13;
      context.beginPath();
      context.moveTo(w * 0.1, -h * 0.62 * crouch);
      context.lineTo(w * 0.52, -h * 0.45 * crouch);
      context.moveTo(w * 0.1, -h * 0.5 * crouch);
      context.lineTo(w * 0.52, -h * 0.62 * crouch);
      context.stroke();
      context.strokeStyle = accent;
      context.lineWidth = 3;
      context.beginPath();
      context.arc(w * 0.5, -h * 0.53 * crouch, h * 0.14, -1.2, 1.2);
      context.stroke();
    } else if (f.state === STATE_ATTACK && f.move === 'kick') {
      context.lineWidth = 12;
      context.beginPath();
      context.moveTo(w * 0.1, -h * 0.6 * crouch);
      context.lineTo(w * 0.3, -h * 0.68 * crouch);
      context.stroke();
      // The kicking leg, extended.
      context.strokeStyle = dark;
      context.lineWidth = 14;
      context.beginPath();
      context.moveTo(w * 0.05, -h * 0.28 * crouch);
      context.lineTo(w * 0.95, -h * 0.48 * crouch);
      context.stroke();
    } else if (f.state === STATE_ATTACK) {
      const ext = f.move === 'special' ? 0.62 : 0.95;
      context.lineWidth = 13;
      context.beginPath();
      context.moveTo(w * 0.1, -h * 0.62 * crouch);
      context.lineTo(w * ext, -h * 0.58 * crouch);
      context.stroke();
      context.lineWidth = 12;
      context.beginPath();
      context.moveTo(-w * 0.1, -h * 0.6 * crouch);
      context.lineTo(w * 0.22, -h * 0.68 * crouch);
      context.stroke();
      if (f.move === 'special') {
        context.fillStyle = f.id === 'ember' ? PALETTE.fire : PALETTE.rock;
        context.beginPath();
        context.arc(w * 0.72, -h * 0.58 * crouch, 14 + Math.sin(t * 12) * 3, 0, Math.PI * 2);
        context.fill();
      }
    } else {
      // Idle / walk guard: fists up.
      const bob = f.state === STATE_WALK ? Math.sin(f.walkPhase) * 3 : Math.sin(t * 2.4) * 2;
      context.lineWidth = 12;
      context.beginPath();
      context.moveTo(w * 0.05, -h * 0.6 * crouch);
      context.lineTo(w * 0.42, -h * (0.62 * crouch) + bob);
      context.moveTo(-w * 0.05, -h * 0.58 * crouch);
      context.lineTo(w * 0.3, -h * (0.66 * crouch) - bob);
      context.stroke();
    }
    // KO: slumped — drawn by the early return at the top of drawFighter.
    context.restore();
  }

  /** A bright impact flash at the last hit, while hitstop freezes the frame. */
  function drawImpact(state) {
    if (state.hitstop <= 0 || state.lastHit === null) return;
    const { x, y } = state.lastHit;
    context.save();
    context.strokeStyle = 'rgba(255, 224, 102, 0.95)';
    context.lineWidth = 4;
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2 + 0.4;
      context.beginPath();
      context.moveTo(x + Math.cos(a) * 12, y + Math.sin(a) * 12);
      context.lineTo(x + Math.cos(a) * 34, y + Math.sin(a) * 34);
      context.stroke();
    }
    context.fillStyle = 'rgba(255, 255, 240, 0.95)';
    context.beginPath();
    context.arc(x, y, 10, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  function drawProjectiles(projectiles, t) {
    for (const p of projectiles) {
      if (!p.alive) continue;
      context.save();
      if (p.kind === 'ember') {
        context.fillStyle = 'rgba(255, 154, 46, 0.35)';
        context.beginPath();
        context.arc(p.x, p.y, p.radius * 2.1, 0, Math.PI * 2);
        context.fill();
        context.fillStyle = PALETTE.fire;
        context.beginPath();
        context.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        context.fill();
        context.fillStyle = '#fff3c4';
        context.beginPath();
        context.arc(p.x, p.y, p.radius * 0.5, 0, Math.PI * 2);
        context.fill();
      } else {
        context.fillStyle = 'rgba(154, 167, 189, 0.4)';
        context.beginPath();
        context.arc(p.x, p.y, p.radius * 1.5, 0, Math.PI * 2);
        context.fill();
        context.fillStyle = PALETTE.rock;
        context.beginPath();
        context.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        context.fill();
        context.strokeStyle = '#5d6b82';
        context.lineWidth = 3;
        context.beginPath();
        context.moveTo(p.x - p.radius * 0.6, p.y - p.radius * 0.3);
        context.lineTo(p.x + p.radius * 0.2, p.y + p.radius * 0.4);
        context.stroke();
      }
      context.restore();
    }
    void t;
  }

  function drawParticles(particles) {
    for (const p of particles) {
      if (!p.alive) continue;
      const alpha = Math.max(0, p.life / p.maxLife);
      context.fillStyle = p.blocked ? `rgba(190, 210, 255, ${alpha})` : `rgba(255, 214, 64, ${alpha})`;
      context.beginPath();
      context.arc(p.x, p.y, p.size * alpha + 1, 0, Math.PI * 2);
      context.fill();
      if (!p.blocked) {
        context.fillStyle = `rgba(255, 122, 26, ${alpha * 0.8})`;
        context.beginPath();
        context.arc(p.x, p.y, (p.size * alpha + 1) * 0.5, 0, Math.PI * 2);
        context.fill();
      }
    }
  }

  function healthBar(x, y, w, fighter, alignRight) {
    const frac = Math.max(0, fighter.hp / fighter.maxHp);
    context.fillStyle = PALETTE.barBack;
    context.fillRect(x, y, w, 26);
    const fillW = Math.floor((w - 4) * frac);
    const barColor = fighter.id === 'ember' ? PALETTE.emberBar : PALETTE.boulderBar;
    context.fillStyle = barColor;
    if (alignRight) context.fillRect(x + w - 2 - fillW, y + 2, fillW, 22);
    else context.fillRect(x + 2, y + 2, fillW, 22);
    // Low-health pulse.
    if (frac < 0.25) {
      context.fillStyle = `rgba(255, 60, 40, ${0.25 + 0.2 * Math.sin(Date.now() / 150)})`;
      context.fillRect(x + 2, y + 2, w - 4, 22);
    }
    context.strokeStyle = 'rgba(255,255,255,0.35)';
    context.lineWidth = 2;
    context.strokeRect(x, y, w, 26);
  }

  function drawHud(state, t) {
    const [a, b] = state.fighters;
    context.textBaseline = 'alphabetic';
    text(a.name, 40, 44, 26, PALETTE.text, 'left', '700');
    text(b.name, 1240, 44, 26, PALETTE.text, 'right', '700');
    healthBar(40, 56, 480, a, false);
    healthBar(760, 56, 480, b, true);
    // Cooldown pips under each bar: a filled pip means the special is ready.
    for (const [fighter, bx] of [[a, 40], [b, 1196]]) {
      const ready = fighter.specialCd <= 0;
      context.fillStyle = ready ? PALETTE.timer : 'rgba(255,255,255,0.25)';
      context.beginPath();
      context.arc(bx + (fighter === a ? 10 : 0), 100, 7, 0, Math.PI * 2);
      context.fill();
      text(ready ? 'SPECIAL READY' : `SPECIAL ${Math.ceil(fighter.specialCd)}s`, bx + (fighter === a ? 24 : -24), 106, 14, ready ? PALETTE.timer : PALETTE.muted, fighter === a ? 'left' : 'right', '700');
    }
    // Timer in the middle.
    context.fillStyle = PALETTE.barBack;
    context.beginPath();
    context.arc(640, 62, 34, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = PALETTE.timer;
    context.lineWidth = 3;
    context.beginPath();
    context.arc(640, 62, 34, 0, Math.PI * 2);
    context.stroke();
    text(state.suddenDeath ? 'OT' : String(Math.ceil(state.timer)), 640, 74, 30, PALETTE.timer, 'center', '800');
    text(state.suddenDeath ? 'SUDDEN DEATH — next hit wins' : 'ROUND 1 · 60s', 640, 122, 15, PALETTE.muted, 'center', '600');
    void t;
  }

  function drawPanel(title, lines, prompt, accent) {
    const width = 640;
    const height = 150 + lines.length * 36;
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    context.beginPath();
    context.roundRect(x, y, width, height, 16);
    context.fill();
    context.strokeStyle = accent ?? PALETTE.timer;
    context.lineWidth = 3;
    context.beginPath();
    context.roundRect(x, y, width, height, 16);
    context.stroke();
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 76, 52, PALETTE.text, 'center', '800');
    for (let i = 0; i < lines.length; i += 1) {
      text(lines[i], FIELD.width / 2, y + 126 + i * 36, 21, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 30, 22, PALETTE.timer, 'center', '700');
  }

  function drawTitle(state, t) {
    drawHud(state, t);
    text('LANTERN BRAWL', FIELD.width / 2, 250, 84, PALETTE.text, 'center', '800');
    text('EMBER  vs  BOULDER', FIELD.width / 2, 306, 30, PALETTE.timer, 'center', '700');
    text('A two-player fighting game under the festival lanterns', FIELD.width / 2, 344, 20, PALETTE.muted, 'center');
    const panelY = 378;
    context.fillStyle = PALETTE.panel;
    context.beginPath();
    context.roundRect(330, panelY, 620, 168, 14);
    context.fill();
    context.textBaseline = 'alphabetic';
    text('P1  EMBER — the ember fox', 360, panelY + 34, 20, PALETTE.emberBar, 'left', '700');
    text('A/D move · W jump · S block · F jab · G kick · H fireball', 360, panelY + 64, 18, PALETTE.text, 'left');
    text('P2  BOULDER — the stone badger', 360, panelY + 106, 20, PALETTE.boulderBar, 'left', '700');
    text('←/→ move · ↑ jump · ↓ block · , punch · . sweep · / stone lob', 360, panelY + 136, 18, PALETTE.text, 'left');
    text('Press Space or click to fight', FIELD.width / 2, 588, 24, PALETTE.timer, 'center', '700');
  }

  function drawOver(state) {
    const winner = state.winner;
    const title = winner === null ? 'DRAW' : `${winner.name} WINS!`;
    const accent = winner === null ? PALETTE.muted : winner.id === 'ember' ? PALETTE.emberBar : PALETTE.boulderBar;
    const hpLine = winner === null
      ? 'Both fighters stand at equal health — a hard-fought draw.'
      : `${winner.name} takes the round ${winner.hp}–${state.loser ? state.loser.hp : 0} under the lanterns.`;
    drawPanel(title, [hpLine, state.suddenDeath ? 'Sudden death decided it — one clean hit.' : 'First to fall, or the healthier fighter at the bell.'], 'Press Space or click for a rematch', accent);
  }

  /** Paint one frame: the stage, the fighters, the HUD, then a panel for the screen. */
  function draw(state, screen, t) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawStage(t);
    for (const f of state.fighters) drawFighter(f, t);
    drawProjectiles(state.projectiles, t);
    drawParticles(state.particles);
    drawImpact(state);
    if (screen === SCREEN_TITLE) {
      drawTitle(state, t);
      return;
    }
    drawHud(state, t);
    if (screen === SCREEN_PAUSED) {
      drawPanel('PAUSED', ['The lanterns wait. The fighters catch their breath.'], 'Press P to resume');
    } else if (screen === SCREEN_OVER) {
      drawOver(state);
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}

export { ROUND_SECONDS };
