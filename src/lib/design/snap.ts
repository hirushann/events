// Snap guides for the canvas editor: while dragging, line up an element's edges/centre with the page and other elements.

export type Box = { x: number; y: number; width: number; height: number };
export type Guide = { orientation: "v" | "h"; at: number };

const lines = (b: Box) => ({ v: [b.x, b.x + b.width / 2, b.x + b.width], h: [b.y, b.y + b.height / 2, b.y + b.height] });

/**
 * Nearest snap within `threshold` on each axis. Returns the adjusted position and the guides to draw.
 * Targets: page edges and centre, and every other box's edges and centre.
 */
export function snap(box: Box, others: Box[], page: { width: number; height: number }, threshold: number) {
  const targets = {
    v: [0, page.width / 2, page.width, ...others.flatMap((o) => lines(o).v)],
    h: [0, page.height / 2, page.height, ...others.flatMap((o) => lines(o).h)],
  };
  const own = lines(box);
  const best = (axis: "v" | "h") => {
    let hit: { delta: number; at: number } | null = null;
    for (const mine of own[axis]) {
      for (const t of targets[axis]) {
        const delta = t - mine;
        if (Math.abs(delta) <= threshold && (!hit || Math.abs(delta) < Math.abs(hit.delta))) hit = { delta, at: t };
      }
    }
    return hit;
  };
  const v = best("v");
  const h = best("h");
  const guides: Guide[] = [];
  if (v) guides.push({ orientation: "v", at: v.at });
  if (h) guides.push({ orientation: "h", at: h.at });
  return { x: box.x + (v?.delta ?? 0), y: box.y + (h?.delta ?? 0), guides };
}
