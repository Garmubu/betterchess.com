/* Sounds, synthesised with the Web Audio API: no audio file to ship or license.
 *
 * A piece on a wooden board is modelled the way struck wood behaves: a very short contact noise,
 * a few inharmonic resonances that die within a few hundredths of a second (the higher, the faster),
 * and the low thump of the board underneath. Each hit is computed once into a buffer, then played with
 * a slightly different pitch and strength every time, so that a series of moves never sounds mechanical.
 * Check and checkmate are harder blows of the same family; the other signals (promotion, end of the
 * game…) are soft mallet notes. Everything goes through a small room reverb.
 *
 * Browsers only allow audio after a user gesture, hence wake() on the first pointer press.
 */
const WOOD_MODES = [[1, 1, .034], [2.42, .8, .020], [4.1, .55, .012], [6.35, .32, .007]]; // frequency ratio, level, decay (s)
const MALLET_MODES = [[1, 1, 1], [3.93, .22, .28], [9.6, .06, .12]];                      // same, decay relative to the note

const Sound = {
  ctx: null,
  out: null,      // entry of the output chain
  buffers: null,  // hits already computed, by name

  wake() {
    try {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        this.use(new AudioCtx({ latencyHint: 'interactive' }));
      }
      if (this.ctx.state === 'suspended') this.ctx.resume();
    } catch (e) { /* no audio available */ }
  },

  /* output chain: everything, plus a little of a small wooden room → soft limiter */
  use(ctx) {
    this.ctx = ctx;
    this.buffers = {};
    this.out = ctx.createGain();
    const limiter = ctx.createWaveShaper(), room = ctx.createConvolver(), wet = ctx.createGain();
    limiter.curve = Float32Array.from({ length: 1025 }, (_, i) => Math.tanh((i / 512 - 1) * 1.15) / Math.tanh(1.15) * .92);
    wet.gain.value = .22;
    room.buffer = this.roomImpulse();
    this.out.connect(limiter);
    this.out.connect(room); room.connect(wet); wet.connect(limiter);
    limiter.connect(ctx.destination);
  },
  roomImpulse() {
    const rate = this.ctx.sampleRate, n = Math.floor(rate * .22), buf = this.ctx.createBuffer(2, n, rate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      let low = 0;
      for (let i = 0; i < n; i++) { // noise darkening as it fades
        const t = i / rate;
        low += ((Math.random() * 2 - 1) - low) * (.45 * Math.exp(-t * 9) + .06);
        d[i] = low * Math.exp(-t / .045);
      }
    }
    return buf;
  },

  /* o: freq of the main resonance, click (contact noise), thump (board), ring (decay multiplier),
     deep (how long the thump lasts, 1 by default) */
  woodBuffer(name, o) {
    if (this.buffers[name]) return this.buffers[name];
    const deep = o.deep || 1, rate = this.ctx.sampleRate, n = Math.floor(rate * .3 * deep), buf = this.ctx.createBuffer(1, n, rate), d = buf.getChannelData(0);
    let noise = 0, phase = 0, peak = 0;
    for (let i = 0; i < n; i++) {
      const t = i / rate;
      let v = 0;
      for (const [ratio, level, decay] of WOOD_MODES) v += level * Math.sin(2 * Math.PI * o.freq * ratio * t) * Math.exp(-t / (decay * o.ring));
      noise += ((Math.random() * 2 - 1) - noise) * .7;
      v += o.click * noise * Math.exp(-t / .0016);
      phase += 2 * Math.PI * (92 / Math.sqrt(deep) + 85 * Math.exp(-t / (.010 * deep))) / rate; // the board's thump drops in pitch
      v += o.thump * Math.sin(phase) * Math.exp(-t / (.048 * deep));
      d[i] = v * Math.min(1, t / .0006);
      peak = Math.max(peak, Math.abs(d[i]));
    }
    for (let i = 0; i < n; i++) d[i] /= peak;
    return this.buffers[name] = buf;
  },

  woods: {
    place: { freq: 510, click: 1.1, thump: .5, ring: 1 },
    clack: { freq: 760, click: 1.9, thump: .2, ring: .85 },  // piece against piece
    land: { freq: 420, click: .9, thump: 1.1, ring: 1.15 },  // the capturing piece settles
    tick: { freq: 900, click: .6, thump: 0, ring: .6 },
    dull: { freq: 200, click: .1, thump: .9, ring: .8 },
    strike: { freq: 590, click: 1.7, thump: .6, ring: 1.15 },        // a piece put down with force
    snap: { freq: 1130, click: .9, thump: 0, ring: 1.9 },            // the hard, bright edge of that blow
    slam: { freq: 235, click: 1, thump: 1.6, ring: 2.2, deep: 3.2 }, // the whole board answers
  },

  /* a hit, at time `at`, of volume vol; pan from -1 (left) to 1 (right); pitch multiplies the frequencies */
  wood(at, name, vol, pan, pitch) {
    const c = this.ctx, src = c.createBufferSource(), gain = c.createGain(), side = c.createStereoPanner();
    src.buffer = this.woodBuffer(name, this.woods[name]);
    src.playbackRate.value = (pitch || 1) * (.965 + Math.random() * .07);
    gain.gain.value = vol * (.9 + Math.random() * .2);
    side.pan.value = pan || 0;
    src.connect(gain); gain.connect(side); side.connect(this.out);
    src.start(at);
  },

  /* a mallet note of the given length */
  note(at, freq, len, vol) {
    const c = this.ctx;
    for (const [ratio, level, decay] of MALLET_MODES) {
      const osc = c.createOscillator(), gain = c.createGain();
      osc.frequency.value = freq * ratio;
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(vol * level, at + .003);
      gain.gain.exponentialRampToValueAtTime(.0001, at + .003 + len * decay);
      osc.connect(gain); gain.connect(this.out);
      osc.start(at); osc.stop(at + len * decay + .05);
    }
  },
  /* a forceful blow: body and bright edge together */
  blow(at, vol, pitch) { this.wood(at, 'strike', vol, 0, pitch); this.wood(at, 'snap', vol * .55, 0, pitch); },
  /* a low, slowly fading resonance under the last blow of the game */
  resonance(at, freqs, len, vol) {
    const c = this.ctx;
    for (const [i, freq] of freqs.entries()) {
      for (const detune of [-3, 3]) { // two close voices: the sound breathes instead of being static
        const osc = c.createOscillator(), gain = c.createGain(), level = vol / (1 + i * .6);
        osc.frequency.value = freq;
        osc.detune.value = detune;
        gain.gain.setValueAtTime(0, at);
        gain.gain.linearRampToValueAtTime(level, at + .012);
        gain.gain.exponentialRampToValueAtTime(.0001, at + len / (1 + i * .25));
        osc.connect(gain); gain.connect(this.out);
        osc.start(at); osc.stop(at + len + .05);
      }
    }
  },
  melody(at, notes, step, len, vol) { notes.forEach((f, i) => this.note(at + i * step, f, len, vol)); },

  /* name → recipe; `at` is the start time */
  recipes: {
    move(at) { this.wood(at, 'place', .62); },
    capture(at) { this.wood(at, 'clack', .55); this.wood(at + .055, 'land', .72); },
    castle(at) { this.wood(at, 'place', .58, -.25); this.wood(at + .125, 'land', .6, .25); },
    promote(at) { this.wood(at, 'place', .6); this.melody(at + .06, [784, 988, 1175], .075, .45, .13); },
    check(at) { this.blow(at, .6, .8); this.blow(at + .11, .85, .92); this.wood(at + .11, 'slam', .3, 0, 1.5); },
    mate(at) { this.blow(at, .45, .9); this.blow(at + .13, .6, .7); this.wood(at + .13, 'slam', 1, 0, .8); this.resonance(at + .13, [65.4, 98, 130.8, 196], 2.6, .11); },
    premove(at) { this.wood(at, 'tick', .22); },
    wrong(at) { this.wood(at, 'dull', .5); this.wood(at + .1, 'dull', .38); },
    start(at) { this.wood(at, 'place', .4, -.2); this.wood(at + .1, 'place', .45, .2); this.note(at + .19, 587, .5, .11); },
    win(at) { this.melody(at, [523, 659, 784, 1047], .1, .8, .17); },
    lose(at) { this.melody(at, [392, 330, 262], .17, .8, .17); },
    draw(at) { this.melody(at, [440, 440], .18, .5, .15); },
  },

  play(name) {
    if (!Store.profile.sound || !this.ctx || this.ctx.state !== 'running') return;
    try { this.recipes[name].call(this, this.ctx.currentTime + .005); } catch (e) { /* ignore audio errors */ }
  },

  /* Sound for a move that was just played. pos is the position after the move. */
  forMove(m, pos, captured) {
    if (pos.inCheck()) return this.play(pos.legal().length ? 'check' : 'mate');
    const flag = Move.flag(m);
    if (flag === Move.CASTLE_K || flag === Move.CASTLE_Q) this.play('castle');
    else if (Move.promo(m)) this.play('promote');
    else if (captured || flag === Move.EN_PASSANT) this.play('capture');
    else this.play('move');
  },
};

document.addEventListener('pointerdown', () => Sound.wake(), true);
