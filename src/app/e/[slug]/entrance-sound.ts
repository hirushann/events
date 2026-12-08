// Sound for the "doors" entrance, synthesised with Web Audio: no audio files to download or license.
// A low boom and a rush of air as the doors swing, a harp-like run as the light comes through, then
// (only when the host hasn't added their own music) a soft chord that fades away.

type Ctor = typeof AudioContext;

/** Starts the entrance sound (`soft`: only the run of notes, for scenes with no doors to swing); must be called from a tap. Returns a mute switch, or null where Web Audio is missing. */
export function playDoorsSound(ambient: boolean, soft = false): ((muted: boolean) => void) | null {
  const AC: Ctor | undefined = window.AudioContext ?? (window as unknown as { webkitAudioContext?: Ctor }).webkitAudioContext;
  if (!AC) return null;
  const ctx = new AC();
  const now = ctx.currentTime;
  const master = ctx.createGain();
  master.gain.value = 0.9;
  master.connect(ctx.destination);

  // A feedback delay stands in for a hall's reverb.
  const wet = ctx.createGain();
  wet.gain.value = 0.35;
  const delay = ctx.createDelay();
  delay.delayTime.value = 0.28;
  const feedback = ctx.createGain();
  feedback.gain.value = 0.45;
  wet.connect(delay).connect(feedback).connect(delay);
  delay.connect(master);

  /** One enveloped oscillator note. */
  const tone = (type: OscillatorType, freq: number, at: number, attack: number, hold: number, peak: number, endFreq?: number) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now + at);
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, now + at + hold);
    gain.gain.setValueAtTime(0.0001, now + at);
    gain.gain.exponentialRampToValueAtTime(peak, now + at + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + at + hold);
    osc.connect(gain);
    gain.connect(master);
    gain.connect(wet);
    osc.start(now + at);
    osc.stop(now + at + hold + 0.05);
  };

  // Doors unlatch: a deep boom.
  if (!soft) tone("sine", 82, 0.3, 0.02, 1.1, 0.7, 36);

  // Air rushing through as they swing: filtered noise sweeping upwards.
  const length = Math.floor(ctx.sampleRate * 1.8);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) samples[i] = Math.random() * 2 - 1;
  const noise = ctx.createBufferSource();
  noise.buffer = buffer;
  const band = ctx.createBiquadFilter();
  band.type = "bandpass";
  band.Q.value = 0.8;
  band.frequency.setValueAtTime(220, now + 0.35);
  band.frequency.exponentialRampToValueAtTime(2400, now + 1.9);
  const air = ctx.createGain();
  air.gain.setValueAtTime(0.0001, now + 0.35);
  air.gain.exponentialRampToValueAtTime(soft ? 0.001 : 0.16, now + 1.1);
  air.gain.exponentialRampToValueAtTime(0.0001, now + 2.1);
  noise.connect(band).connect(air).connect(master);
  noise.start(now + 0.35);

  // Light pours through: a rising run in D major (D A D F# A D F# A).
  [293.66, 440, 587.33, 739.99, 880, 1174.66, 1479.98, 1760].forEach((f, i) => {
    tone("triangle", f, 1.15 + i * 0.11, 0.01, 1.8, 0.16);
    tone("sine", f * 2, 1.15 + i * 0.11, 0.01, 0.9, 0.04);
  });

  // A warm chord that settles and fades, so the page doesn't fall silent at once.
  if (ambient) for (const f of [146.83, 220, 293.66, 369.99, 440]) tone("sine", f, 2.1, 1.6, 14, 0.05);

  setTimeout(() => ctx.close().catch(() => {}), 18_000);
  return (muted) => master.gain.setTargetAtTime(muted ? 0 : 0.9, ctx.currentTime, 0.05);
}
