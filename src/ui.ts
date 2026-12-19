import markup from "./ui.html?raw";

export const icons = {
  sound:
    '<path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15 8c3 2 3 6 0 8m3-11c5 4 5 10 0 14"/>',
  mute: '<path d="M11 5 6 9H3v6h3l5 4z"/><path d="m16 9 5 6m0-6-5 6"/>',
};
export const svg = (s: string) =>
  `<svg viewBox="0 0 24 24" aria-hidden="true">${s}</svg>`;

/** The static interface is mounted once before game setup. */
export function mountUI() {
  $("#app").innerHTML = markup;
  const toggle = $("#score-toggle");
  const panel = $("#last-clear");
  function showBreakdown(open: boolean) {
    panel.hidden = !open;
    toggle.setAttribute("aria-expanded", String(open));
  }
  toggle.addEventListener("click", () => showBreakdown(panel.hidden));
  document.addEventListener(
    "pointerdown",
    (event) => {
      if (
        panel.hidden ||
        !(event.target instanceof Node) ||
        toggle.contains(event.target) ||
        panel.contains(event.target)
      )
        return;
      showBreakdown(false);
      // Consume the dismissing gesture before gameplay can capture it.
      if ($("#world").contains(event.target)) {
        event.stopPropagation();
        event.preventDefault();
        $("#world").focus({ preventScroll: true });
      }
    },
    true,
  );
  document.addEventListener("keydown", (event) => {
    if (!panel.hidden && event.key === "Escape") showBreakdown(false);
  });
}
export function $<T extends HTMLElement = HTMLElement>(selector: string): T {
  const element = document.querySelector<T>(selector);
  if (!element) throw new Error(`Missing interface element: ${selector}`);
  return element;
}
