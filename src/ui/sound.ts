/** Synthesised ambience: river, gulls and a rumble that follows the ground acceleration. */
export function createSound() {
  let ctx: AudioContext | undefined, master: GainNode, rumble: GainNode, rattle: GainNode, next = 0;
  const start = () => {
    ctx = new AudioContext();
    master = new GainNode(ctx, { gain: 0 });
    master.connect(new DynamicsCompressorNode(ctx, { threshold: -14, ratio: 6 })).connect(ctx.destination);
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 6, ctx.sampleRate), d = buffer.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const layer = (type: BiquadFilterType, frequency: number, Q: number, gain: number) => {
      const s = new AudioBufferSourceNode(ctx!, { buffer, loop: true }), g = new GainNode(ctx!, { gain });
      s.connect(new BiquadFilterNode(ctx!, { type, frequency, Q })).connect(g).connect(master);
      s.start(0, Math.random() * 5);
      return g;
    };
    layer('bandpass', 520, 0.5, 0.035);
    rumble = layer('lowpass', 75, 0.8, 0);
    rattle = layer('bandpass', 1900, 1.2, 0);
  };
  const gull = () => {
    const t = ctx!.currentTime + 0.05, n = 2 + Math.floor(Math.random() * 3), pan = new StereoPannerNode(ctx!, { pan: Math.random() * 1.6 - 0.8 });
    pan.connect(master);
    for (let i = 0; i < n; i++) {
      const o = new OscillatorNode(ctx!, { type: 'sawtooth' }), g = new GainNode(ctx!, { gain: 0 }), a = t + i * 0.34;
      o.frequency.setValueAtTime(900, a);
      o.frequency.linearRampToValueAtTime(1500, a + 0.07);
      o.frequency.exponentialRampToValueAtTime(820, a + 0.27);
      g.gain.linearRampToValueAtTime(0.018, a + 0.05);
      g.gain.linearRampToValueAtTime(0, a + 0.28);
      o.connect(new BiquadFilterNode(ctx!, { type: 'bandpass', frequency: 1700, Q: 1.5 })).connect(g).connect(pan);
      o.start(a);
      o.stop(a + 0.3);
    }
  };
  return (on: boolean, level: number) => {
    if (!ctx) { if (!on) return; start(); }
    const t = ctx!.currentTime;
    master.gain.setTargetAtTime(on ? 0.9 : 0, t, 0.1);
    rumble.gain.setTargetAtTime(Math.min(1.6, level * 3.2), t, 0.06);
    rattle.gain.setTargetAtTime(Math.min(0.12, level * 0.14), t, 0.04);
    if (on && t > next) { if (next) gull(); next = t + 4 + Math.random() * 8 * (level > 0.05 ? 0.3 : 1); }
  };
}
