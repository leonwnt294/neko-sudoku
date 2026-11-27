/**
 * Cute Candy Sudoku - Kawaii Audio & Haptic Feedback Engine
 * Procedural cute sound synthesis: soap bubbles, marimba bell chimes,
 * music box arpeggios, cartoon spring bounces, and gentle haptics.
 */

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.soundEnabled = true;
    this.hapticEnabled = true;

    // Sweet pentatonic music box scale
    this.PENTATONIC = [
      523.25, // C5
      587.33, // D5
      659.25, // E5
      783.99, // G5
      880.00, // A5
      1046.50, // C6
      1174.66, // D6
      1318.51, // E6
      1567.98, // G6
      1760.00, // A6
      2093.00  // C7
    ];

    const savedSound = localStorage.getItem('arcade_sudoku_sound');
    if (savedSound !== null) this.soundEnabled = savedSound === 'true';

    const savedHaptic = localStorage.getItem('arcade_sudoku_haptic');
    if (savedHaptic !== null) this.hapticEnabled = savedHaptic === 'true';
  }

  init() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.setValueAtTime(0.55, this.ctx.currentTime);
        this.masterGain.connect(this.ctx.destination);
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  vibrate(pattern) {
    if (!this.hapticEnabled) return;
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      try {
        navigator.vibrate(pattern);
      } catch (e) {}
    }
  }

  toggleSound() {
    this.soundEnabled = !this.soundEnabled;
    localStorage.setItem('arcade_sudoku_sound', this.soundEnabled);
    return this.soundEnabled;
  }

  toggleHaptic() {
    this.hapticEnabled = !this.hapticEnabled;
    localStorage.setItem('arcade_sudoku_haptic', this.hapticEnabled);
    return this.hapticEnabled;
  }

  // 1. Cute Bubble Pop / Drop (Cell select / Button tap)
  playTap() {
    this.vibrate(6);
    if (!this.soundEnabled) return;
    this.init();
    if (!this.ctx) return;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const now = this.ctx.currentTime;

    osc.type = 'sine';
    // Water drop pitch contour (slight rise then drop)
    osc.frequency.setValueAtTime(400, now);
    osc.frequency.exponentialRampToValueAtTime(750, now + 0.02);
    osc.frequency.exponentialRampToValueAtTime(320, now + 0.05);

    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);

    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.start(now);
    osc.stop(now + 0.05);
  }

  // 2. Gentle Toy Bell / Pencil Tap
  playNotePlaced() {
    this.vibrate(5);
    if (!this.soundEnabled) return;
    this.init();
    if (!this.ctx) return;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const now = this.ctx.currentTime;

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1100, now);
    osc.frequency.exponentialRampToValueAtTime(800, now + 0.06);

    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);

    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.start(now);
    osc.stop(now + 0.06);
  }

  // 3. Cute Music Box / Kalimba Chime (Correct number placement)
  playCorrect(combo = 1) {
    this.init();

    if (combo >= 5) {
      this.vibrate([16, 25, 30]);
    } else if (combo >= 2) {
      this.vibrate([12, 20]);
    } else {
      this.vibrate(15);
    }

    if (!this.soundEnabled || !this.ctx) return;

    const now = this.ctx.currentTime;
    const noteIdx = Math.min(combo - 1, this.PENTATONIC.length - 1);
    const baseFreq = this.PENTATONIC[noteIdx];

    // Main sweet bell (triangle wave)
    const osc1 = this.ctx.createOscillator();
    const gain1 = this.ctx.createGain();
    osc1.type = 'triangle';
    osc1.frequency.setValueAtTime(baseFreq, now);

    // Warm wooden kalimba fundamental (sine wave)
    const osc2 = this.ctx.createOscillator();
    const gain2 = this.ctx.createGain();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(baseFreq * 0.5, now);

    // Twinkling star overtone
    const osc3 = this.ctx.createOscillator();
    const gain3 = this.ctx.createGain();
    osc3.type = 'sine';
    osc3.frequency.setValueAtTime(baseFreq * 2, now + 0.02);

    const duration = combo >= 5 ? 0.38 : 0.26;

    gain1.gain.setValueAtTime(0.3, now);
    gain1.gain.exponentialRampToValueAtTime(0.001, now + duration);

    gain2.gain.setValueAtTime(0.15, now);
    gain2.gain.exponentialRampToValueAtTime(0.001, now + duration * 0.7);

    gain3.gain.setValueAtTime(combo >= 3 ? 0.18 : 0.08, now + 0.02);
    gain3.gain.exponentialRampToValueAtTime(0.001, now + duration * 0.9);

    osc1.connect(gain1);
    osc2.connect(gain2);
    osc3.connect(gain3);

    gain1.connect(this.masterGain);
    gain2.connect(this.masterGain);
    gain3.connect(this.masterGain);

    osc1.start(now);
    osc2.start(now);
    osc3.start(now + 0.02);

    osc1.stop(now + duration);
    osc2.stop(now + duration);
    osc3.stop(now + duration);
  }

  // 4. Sparkling Magical Harp Glissando (Line or Box clear)
  playLineClear(isMulti = false) {
    this.init();
    this.vibrate(isMulti ? [25, 25, 35, 25, 60] : [20, 20, 45]);

    if (!this.soundEnabled || !this.ctx) return;

    const now = this.ctx.currentTime;
    // Cheerful arpeggio: C5, E5, G5, B5, C6
    const chord = [523.25, 659.25, 783.99, 987.77, 1046.50];

    chord.forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const startTime = now + idx * 0.045;
      const duration = 0.4;

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, startTime);

      gain.gain.setValueAtTime(0.001, startTime);
      gain.gain.linearRampToValueAtTime(0.25, startTime + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

      osc.connect(gain);
      gain.connect(this.masterGain);

      osc.start(startTime);
      osc.stop(startTime + duration);
    });
  }

  // 5. Joyous Star Power-Up (Fever mode activation)
  playFeverMode() {
    this.init();
    this.vibrate([30, 25, 45, 25, 80]);

    if (!this.soundEnabled || !this.ctx) return;

    const now = this.ctx.currentTime;
    // Magical sparkle riser
    const notes = [523.25, 659.25, 783.99, 1046.50, 1318.51, 1567.98];
    notes.forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const t = now + idx * 0.05;

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);

      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.22, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.3);

      osc.connect(gain);
      gain.connect(this.masterGain);

      osc.start(t);
      osc.stop(t + 0.3);
    });
  }

  // 6. Cute Cartoon "Boing" / Spring Wobble (Soft mistake sound)
  playError() {
    this.init();
    this.vibrate([25, 30, 25]);

    if (!this.soundEnabled || !this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    // Cartoon wobble frequency modulation
    osc.frequency.setValueAtTime(280, now);
    osc.frequency.linearRampToValueAtTime(140, now + 0.1);
    osc.frequency.linearRampToValueAtTime(220, now + 0.18);
    osc.frequency.exponentialRampToValueAtTime(90, now + 0.3);

    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);

    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.start(now);
    osc.stop(now + 0.3);
  }

  // 7. Erase / Undo (Soft Pop)
  playErase() {
    this.init();
    this.vibrate(10);

    if (!this.soundEnabled || !this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(500, now);
    osc.frequency.exponentialRampToValueAtTime(180, now + 0.1);

    gain.gain.setValueAtTime(0.15, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);

    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.start(now);
    osc.stop(now + 0.1);
  }

  // 8. Cheerful Victory Lullaby Melodica
  playVictory() {
    this.init();
    this.vibrate([80, 50, 80, 50, 160, 60, 300]);

    if (!this.soundEnabled || !this.ctx) return;

    const now = this.ctx.currentTime;
    // Sweet happy melody
    const notes = [
      { f: 523.25, t: 0.0, d: 0.14 },
      { f: 659.25, t: 0.14, d: 0.14 },
      { f: 783.99, t: 0.28, d: 0.18 },
      { f: 1046.50, t: 0.46, d: 0.28 },
      { f: 880.00, t: 0.76, d: 0.14 },
      { f: 1046.50, t: 0.92, d: 0.6 }
    ];

    notes.forEach(note => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const startTime = now + note.t;

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(note.f, startTime);

      gain.gain.setValueAtTime(0.001, startTime);
      gain.gain.linearRampToValueAtTime(0.3, startTime + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, startTime + note.d);

      osc.connect(gain);
      gain.connect(this.masterGain);

      osc.start(startTime);
      osc.stop(startTime + note.d);
    });
  }

  // 9. Anime Kitten "Nya~" (喵呜~) Meow Sound
  playCatMeow() {
    this.vibrate([12, 20]);
    if (!this.soundEnabled) return;
    this.init();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();

    osc.type = 'triangle';
    // Myaaa-oo vocal pitch glide
    osc.frequency.setValueAtTime(540, now);
    osc.frequency.exponentialRampToValueAtTime(920, now + 0.12);
    osc.frequency.exponentialRampToValueAtTime(580, now + 0.36);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(950, now);
    filter.frequency.exponentialRampToValueAtTime(1700, now + 0.15);
    filter.frequency.exponentialRampToValueAtTime(850, now + 0.36);
    filter.Q.setValueAtTime(3.8, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.3, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    osc.start(now);
    osc.stop(now + 0.38);
  }

  // 10. Purring (呼噜呼噜~)
  playCatPurr() {
    this.vibrate([20, 20, 20, 20, 20]);
    if (!this.soundEnabled) return;
    this.init();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(45, now);

    gain.gain.setValueAtTime(0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);

    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.start(now);
    osc.stop(now + 0.4);
  }

  // 11. Digit Set Complete (集齐9个同数字小圆满音效)
  playDigitComplete() {
    this.vibrate([18, 20, 30]);
    if (!this.soundEnabled) return;
    this.init();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const notes = [783.99, 987.77, 1318.51];
    notes.forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const t = now + idx * 0.055;

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);

      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.24, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);

      osc.connect(gain);
      gain.connect(this.masterGain);

      osc.start(t);
      osc.stop(t + 0.28);
    });
  }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = SoundEngine;
}
