// Wall-clock seconds. Input extends the time spent here, never adds a bonus.
export class Immersion {
  private last = -Infinity;
  private base = 0;
  reset() {
    this.last = -Infinity;
    this.base = 0;
  }
  attend(now: number) {
    this.base = this.level(now);
    this.last = now;
  }
  level(now: number) {
    const idle = Math.max(0, now - this.last);
    const warmth = Math.min(1, this.base + idle / 90);
    const fade = Math.min(1, Math.max(0, (idle - 120) / 180));
    return warmth * (1 - fade * fade * (3 - 2 * fade));
  }
}

// Listen for a single marble's naturally shortening bounce intervals.
// A phrase can resolve once, then needs a rest before sounding again.
export class BouncePhrase {
  private last = -Infinity;
  private interval = Infinity;
  private resolved = false;
  strike(now: number) {
    const gap = now - this.last;
    if (gap < 0.075) return false;
    this.last = now;
    if (gap > 0.95) this.resolved = false;
    const answer =
      !this.resolved &&
      this.interval <= 0.95 &&
      gap >= this.interval * 0.45 &&
      gap <= this.interval * 1.15 &&
      gap <= 0.95;
    this.interval = gap;
    if (answer) this.resolved = true;
    return answer;
  }
}
