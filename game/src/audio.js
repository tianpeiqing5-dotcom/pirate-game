// Tiny synthesized sound, no audio files: a cannon boom, a coin chime, a hull thud, a
// sinking groan and a sail snap, all made with the Web Audio API at the moment they are
// needed. Silent when the browser has no audio, and never started before the player acts.

let context = null;

function audio() {
  try {
    if (context === null) {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return null;
      context = new Ctor();
    }
    if (context.state === 'suspended') void context.resume();
    return context;
  } catch {
    return null;
  }
}

function tone(freqFrom, freqTo, seconds, type, gain) {
  const c = audio();
  if (c === null) return;
  try {
    const osc = c.createOscillator();
    const amp = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqFrom, c.currentTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqTo), c.currentTime + seconds);
    amp.gain.setValueAtTime(gain, c.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.001, c.currentTime + seconds);
    osc.connect(amp);
    amp.connect(c.destination);
    osc.start();
    osc.stop(c.currentTime + seconds);
  } catch {
    // Sound is garnish: a failure here must never stop the game.
  }
}

export function playSound(name) {
  try {
    if (name === 'boom') tone(130, 38, 0.35, 'triangle', 0.22);
    else if (name === 'coin') { tone(880, 880, 0.09, 'sine', 0.12); setTimeout(() => tone(1318, 1318, 0.12, 'sine', 0.1), 70); }
    else if (name === 'thud') tone(95, 55, 0.18, 'sine', 0.2);
    else if (name === 'sink') tone(220, 40, 0.8, 'sawtooth', 0.1);
    else if (name === 'sail') tone(300, 520, 0.25, 'sine', 0.07);
  } catch {
    // Never let sound break play.
  }
}
