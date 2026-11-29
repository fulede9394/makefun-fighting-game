// Ember Clash — synthesized sound effects. No audio files: every sound is
// an oscillator burst built in code, so the game loads nothing over the network.
export function createSoundBank() {
  let audioCtx = null;
  let muted = false;
  const bank = {
    get muted() { return muted; },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    unlock() {
      if (!audioCtx) {
        try {
          const Ctor = window.AudioContext || window.webkitAudioContext;
          if (Ctor) audioCtx = new Ctor();
        } catch (err) {
          audioCtx = null;
        }
      }
      if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
    },
    blip(freq, dur, type, gain, slideTo) {
      if (muted || !audioCtx) return;
      try {
        const now = audioCtx.currentTime;
        const osc = audioCtx.createOscillator();
        const amp = audioCtx.createGain();
        osc.type = type || 'square';
        osc.frequency.setValueAtTime(freq, now);
        if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + dur);
        amp.gain.setValueAtTime(gain || 0.12, now);
        amp.gain.exponentialRampToValueAtTime(0.001, now + dur);
        osc.connect(amp);
        amp.connect(audioCtx.destination);
        osc.start(now);
        osc.stop(now + dur + 0.02);
      } catch (err) { /* headless or locked-down audio: silence is fine */ }
    },
    hit(heavy) {
      if (heavy) bank.blip(140, 0.16, 'sawtooth', 0.2, 55);
      else bank.blip(220, 0.08, 'square', 0.14, 110);
    },
    block() {
      bank.blip(880, 0.06, 'triangle', 0.12, 660);
    },
    special() {
      bank.blip(330, 0.22, 'sawtooth', 0.14, 990);
    },
    jump() {
      bank.blip(300, 0.09, 'sine', 0.07, 520);
    },
    ko() {
      bank.blip(90, 0.5, 'sawtooth', 0.22, 40);
      bank.blip(180, 0.35, 'square', 0.1, 60);
    },
    roundStart() {
      bank.blip(523, 0.09, 'square', 0.12);
      setTimeout(() => bank.blip(784, 0.14, 'square', 0.12), 90);
    },
    win() {
      bank.blip(523, 0.12, 'triangle', 0.14);
      setTimeout(() => bank.blip(659, 0.12, 'triangle', 0.14), 120);
      setTimeout(() => bank.blip(784, 0.24, 'triangle', 0.14), 240);
    },
  };
  return bank;
}
