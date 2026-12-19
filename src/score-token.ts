import { clearCornerPoints } from "./play-area";
import { lightColor, palette } from "./palette";
import { MathUtils } from "three";

interface ClearDetails {
  colors?: readonly number[];
  perfects?: number;
  perfectBonus?: number;
  lightBonus?: number;
  lights?: number;
  shot?: number;
}
interface Burst {
  element: HTMLDivElement;
  number: HTMLElement;
  detail: HTMLDivElement;
  created: number;
  shot?: number;
  points: number;
  count: number;
  clears: number;
  colors: Set<number>;
  perfects: number;
  perfectBonus: number;
  lightBonus: number;
  lights: number;
  wallBonus: number;
  chainBonus: number;
  groupBonus: number;
  cornerBonus: number;
  timer?: ReturnType<typeof setTimeout>;
  motion?: Animation;
}
const multiColor = "#39576f";

/** Bounded, pile-anchored score bursts; nearby clears from one throw share a number. */
export class ScoreToken {
  private readonly bursts: Burst[] = [];
  constructor(
    private readonly container: HTMLElement,
    private readonly header: HTMLElement,
  ) {}

  private remove(burst: Burst) {
    clearTimeout(burst.timer);
    burst.motion?.cancel();
    burst.element.remove();
    const index = this.bursts.indexOf(burst);
    if (index >= 0) this.bursts.splice(index, 1);
  }
  private readonly sparks = new Set<HTMLElement>();
  private pulse?: Animation;
  release(
    sources: readonly {
      x: number;
      y: number;
      count: number;
      color: number;
      perfect: boolean;
    }[],
  ) {
    const score = this.header.querySelector<HTMLElement>("#score")!;
    const rect = score.getBoundingClientRect();
    const endX = rect.left + rect.width / 2,
      endY = rect.top + rect.height / 2;
    let serial = 0;
    for (const source of sources) {
      const x = ((1 + source.x) * innerWidth) / 2,
        y = ((1 - source.y) * innerHeight) / 2;
      for (let i = 0; i < source.count; i++) {
        const gold = source.perfect && i === 0;
        const angle = serial++ * 2.4;
        const mote = document.createElement("i");
        mote.className = "released-light";
        mote.setAttribute("aria-hidden", "true");
        mote.style.color = gold ? "#ffb42c" : palette[source.color].color;
        this.container.append(mote);
        this.sparks.add(mote);
        // Lift away from the glass, curl around the clear, then converge on Score.
        const path = Array.from({ length: 25 }, (_, j) => {
          const t = j / 24,
            travel = t * t * (2 - t);
          const arc = Math.sin(Math.PI * t);
          const a = angle + t * 4;
          const px = x + (endX - x) * travel + arc * (28 * Math.cos(a) - 12);
          const py =
            y +
            (endY - y) * travel +
            arc * (22 * Math.sin(a) - Math.min(94, y * 0.31));
          const size = (gold ? 1.45 : 1) * (0.74 + 0.45 * arc);
          return {
            transform: `translate(${px}px,${py}px) scale(${size})`,
            opacity: Math.min(1, t * 12, (1 - t) * 12),
          };
        });
        const motion = mote.animate(path, {
          duration: 1090,
          delay: (serial % 9) * 24,
          fill: "both",
        });
        motion.onfinish = () => {
          mote.remove();
          this.sparks.delete(mote);
        };
      }
    }
    this.pulse?.cancel();
    this.pulse = score.animate(
      [
        { transform: "scale(1)" },
        {
          transform: "scale(1.1)",
          textShadow: "0 0 6px #ffecac, 0 0 16px #f8ad49",
        },
        { transform: "scale(1)" },
      ],
      { delay: 935, duration: 520, easing: "ease-in-out" },
    );
  }
  dismiss() {
    this.pulse?.cancel();
    for (const mote of this.sparks) mote.remove();
    this.sparks.clear();
    for (const burst of [...this.bursts]) this.remove(burst);
  }
  show(
    points: number,
    count: number,
    banked: boolean,
    screen: { x: number; y: number },
    chain: number,
    clearedCorner = false,
    details: ClearDetails = {},
  ) {
    const now = performance.now();
    let burst = this.bursts.find((b) =>
      details.shot === undefined
        ? now - b.created < 320
        : b.shot === details.shot && now - b.created < 1800,
    );
    const fresh = !burst;
    if (!burst) {
      if (this.bursts.length === 3) this.remove(this.bursts[0]);
      const element = document.createElement("div");
      element.className = "score-pop";
      element.setAttribute("aria-atomic", "true");
      const number = document.createElement("strong");
      number.className = "score-points";
      const detail = document.createElement("div");
      detail.className = "score-detail";
      element.append(number, detail);
      this.container.append(element);
      burst = {
        element,
        number,
        detail,
        created: now,
        shot: details.shot,
        points: 0,
        count: 0,
        clears: 0,
        colors: new Set(),
        perfects: 0,
        perfectBonus: 0,
        lightBonus: 0,
        lights: 0,
        wallBonus: 0,
        chainBonus: 0,
        groupBonus: 0,
        cornerBonus: 0,
      };
      this.bursts.push(burst);
    }
    burst.points += points;
    burst.count += count;
    burst.clears++;
    for (const color of details.colors ?? []) burst.colors.add(color);
    burst.perfects += details.perfects ?? 0;
    burst.lightBonus += details.lightBonus ?? 0;
    burst.perfectBonus += details.perfectBonus ?? 0;
    burst.lights += details.lights ?? 0;
    burst.wallBonus += banked ? 15 : 0;
    burst.chainBonus += Math.max(0, chain - 1) * 10;
    burst.groupBonus += Math.max(0, count - 3) * 5;
    burst.cornerBonus += clearedCorner ? clearCornerPoints : 0;
    const families = [...burst.colors].filter((color) => color !== lightColor);
    const mixed = burst.clears > 1 || families.length > 1;
    const color = mixed ? multiColor : palette[families[0] ?? lightColor].color;
    burst.element.style.setProperty("--score-color", color);
    burst.number.textContent = `+${burst.points}`;
    const lines = [`${burst.count} cleared${mixed ? " · Multi" : ""}`];
    const specials = [];
    if (burst.lights) specials.push("Light");
    if (burst.perfects)
      specials.push(
        `${burst.perfects} Perfect${burst.perfects === 1 ? "" : "s"} +${burst.perfectBonus}`,
      );
    if (specials.length) lines.push(specials.join(" · "));
    const bonuses = [
      burst.lightBonus ? `Extra lights +${burst.lightBonus}` : "",
      burst.groupBonus ? `Group +${burst.groupBonus}` : "",
      burst.wallBonus ? `Wall +${burst.wallBonus}` : "",
      burst.chainBonus ? `Chain +${burst.chainBonus}` : "",
      burst.cornerBonus ? `Corner +${burst.cornerBonus}` : "",
    ].filter(Boolean);
    if (bonuses.length) lines.push(bonuses.join(" · "));
    burst.detail.textContent = lines.join("\n");
    const summary = document.querySelector<HTMLElement>("#last-clear");
    if (summary)
      summary.textContent = [
        `+${burst.points} points`,
        `${burst.count} marbles × 10`,
        ...bonuses,
        ...specials.filter((s) => s !== "Light"),
      ].join("\n");
    if (!fresh) {
      clearTimeout(burst.timer);
      burst.motion?.cancel();
    }

    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const width = burst.element.offsetWidth;
    const height = burst.element.offsetHeight;
    const ceiling = this.header.getBoundingClientRect().bottom + 14;
    const handTop =
      document.querySelector(".hand-label")?.getBoundingClientRect().top ??
      innerHeight;
    const bottom = Math.max(
      ceiling + height,
      Math.min(innerHeight - 100, handTop - 24),
    );
    const x = MathUtils.clamp(
      ((screen.x + 1) * innerWidth) / 2,
      width / 2 + 12,
      innerWidth - width / 2 - 12,
    );
    const y = MathUtils.clamp(
      ((1 - screen.y) * innerHeight) / 2 + (this.bursts.length - 1) * 22,
      ceiling + height,
      bottom,
    );
    const rise = Math.min(36, Math.max(0, y - height - ceiling - 48));
    burst.element.style.left = `${x}px`;
    burst.element.style.top = `${y}px`;
    if (!reduced) {
      const pose = (up: number, scale = 1) =>
        `translate(-50%, calc(-100% - ${up}px)) scale(${scale})`;
      burst.motion = burst.element.animate(
        [
          {
            transform: pose(0, 0.92),
            opacity: 0,
            offset: 0,
            easing: "cubic-bezier(.16,.7,.3,1)",
          },
          {
            transform: pose(rise * 0.48),
            opacity: 1,
            offset: 0.16,
            easing: "ease-out",
          },
          {
            transform: pose(rise * 0.7),
            opacity: 1,
            offset: 0.79,
            easing: "cubic-bezier(.55,0,1,.45)",
          },
          { transform: pose(rise), opacity: 0, offset: 1 },
        ],
        { duration: 1400, fill: "forwards" },
      );
    }
    const current = burst;
    burst.timer = setTimeout(() => this.remove(current), 1800);
  }
}
