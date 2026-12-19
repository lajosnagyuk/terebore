// Low, filtered stereo noise with irregular clusters of cooling embers.
// A local random sequence keeps sound completely independent of marble draws.
export function campfire(ctx: AudioContext) {
  const rate = ctx.sampleRate;
  const buffer = ctx.createBuffer(2, Math.round(rate * 11), rate);
  let seed = 91;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let channel = 0; channel < 2; channel++) {
    const samples = buffer.getChannelData(channel);
    let low = 0,
      high = 0;
    for (let i = 0; i < samples.length; i++) {
      const noise = 2 * random() - 1;
      low += (noise - low) * 0.022;
      high += (noise - high) * 0.15;
      samples[i] =
        (0.028 * low + 0.003 * high) *
        (0.79 + 0.21 * Math.sin((i * 6 * Math.PI) / samples.length));
    }
    for (let i = 0; i < 90; i++) {
      const start = Math.floor(random() * (samples.length - 0.14 * rate));
      const volume = 0.005 + 0.056 * random() ** 4;
      const duration = 0.007 + 0.074 * random();
      let ember = 0;
      for (let j = 0; j < duration * rate; j++) {
        ember += (2 * random() - 1 - ember) * 0.52;
        samples[start + j] +=
          volume * ember * Math.exp((-6 * j) / (duration * rate));
      }
    }
    for (let i = 0; i < 0.08 * rate; i++) {
      samples[i] *= i / (0.08 * rate);
      samples[samples.length - i - 1] *= i / (0.08 * rate);
    }
  }
  return buffer;
}
