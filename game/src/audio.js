// WebAudio sound effects, synthesised — no audio files. The context is created on
// the first user gesture (browsers block audio before one), so every call guards
// for a missing context and stays silent instead of throwing.

export function createAudio() {
  let context = null;

  function ensure() {
    if (context !== null) return context;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      context = new AC();
    } catch {
      return null;
    }
    return context;
  }

  function tone(freq, dur, type, gain, slideTo) {
    const ctx = ensure();
    if (ctx === null) return;
    if (ctx.state === 'suspended') void ctx.resume();
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    const now = ctx.currentTime;
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo !== undefined) osc.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), now + dur);
    amp.gain.setValueAtTime(gain, now);
    amp.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(amp).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  function noise(dur, gain, lowpass) {
    const ctx = ensure();
    if (ctx === null) return;
    if (ctx.state === 'suspended') void ctx.resume();
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(gain, ctx.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    src.connect(filter).connect(amp).connect(ctx.destination);
    src.start();
  }

  return {
    /** Warm the context up from a user gesture (start button, key press). */
    unlock() { ensure(); },
    /** A meaty hit: low thump plus a short noise burst. */
    hit() { tone(140, 0.12, 'sine', 0.5, 55); noise(0.09, 0.35, 900); },
    /** A blocked strike: a dry wooden click, quieter than a clean hit. */
    block() { tone(320, 0.05, 'square', 0.16, 220); },
    /** A special cast: a rising whoosh. */
    special() { tone(220, 0.28, 'sawtooth', 0.12, 880); noise(0.22, 0.12, 2400); },
    /** A jump: a quick upward blip. */
    jump() { tone(300, 0.09, 'triangle', 0.12, 620); },
    /** The round's end: a low sting that falls, then resolves. */
    ko() { tone(196, 0.5, 'sawtooth', 0.22, 49); tone(392, 0.4, 'triangle', 0.14, 392); },
    /** The countdown's last seconds: a short tick. */
    tick() { tone(880, 0.05, 'square', 0.08); },
  };
}
