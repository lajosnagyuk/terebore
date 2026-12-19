// Enough time to see a decision play out, with a cap so stray rolls never block play.
export function throwReadiness(
  age: number,
  reachedPile: boolean,
  speed: number,
  interval = 1.15,
) {
  return (
    age >= (interval * 2.2) / 1.15 ||
    (age >= interval && (reachedPile || speed < 1.25))
  );
}
export function extraLightPoints(lights: number) {
  return 2 * Math.max(0, lights - 1);
}
export function clearScore(
  count: number,
  banked: boolean,
  chain: number,
  perfects = 0,
  lightBonus = 0,
) {
  const base =
    count * 10 +
    lightBonus +
    Math.max(0, count - 3) * 5 +
    (banked ? 15 : 0) +
    Math.max(0, chain - 1) * 10;
  return Math.round(base * (1 + perfects * 0.5));
}

export function nextChain(previous: number, age: number, sameThrow: boolean) {
  return sameThrow && age < 1.8 ? previous + 1 : 1;
}

// Build momentum only from accepted throws. Waiting or tapping during a
// long bank never changes the marble's flight or the score.
export class Rhythm {
  private last = -Infinity;
  private streak = 0;
  reset() {
    this.last = -Infinity;
    this.streak = 0;
  }
  level(now: number) {
    return (
      Math.min(1, this.streak / 9) *
      Math.max(0, Math.min(1, (3.2 - (now - this.last)) / 2))
    );
  }
  strike(now: number) {
    const gap = now - this.last;
    this.streak =
      gap <= 1.22
        ? Math.min(9, this.streak + 1)
        : Math.floor(this.level(now) * 9);
    this.last = now;
  }
  get interval() {
    return [1.15, 1.07, 0.99, 0.94, 0.89, 0.84, 0.8025, 0.765, 0.7275, 0.69][
      this.streak
    ];
  }
}
