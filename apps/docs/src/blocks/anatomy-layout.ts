/**
 * Geometry for the anatomy diagram. For each part it picks the side of the example
 * (left, right, top, bottom) whose leader line crosses the least other content, anchors a
 * dot on that edge of the part, and puts the numbered marker in the gutter outside the
 * example. Markers on one side are spread apart; the leader bends to reach its marker.
 * Pure DOM measurement, no React, so it can be reasoned about and tested on its own.
 */

export type Side = 'left' | 'right' | 'top' | 'bottom';

export interface PartInput {
  name: string;
  selector?: string;
}

export interface Marker {
  /** Index into meta.anatomy (the displayed number is index + 1). */
  index: number;
  side: Side;
  /** Anchor dot, on the part's edge. */
  ax: number;
  ay: number;
  /** Marker centre, in the gutter. */
  mx: number;
  my: number;
  /** SVG polyline points: anchor → elbow → marker. */
  points: string;
  /** Other content the leader still runs across (0 when a clear side exists). */
  blocked: number;
}

export interface AnatomyLayout {
  markers: Marker[];
  /** Names of parts that have a selector the example doesn't match: a docs bug. */
  missing: string[];
  width: number;
  height: number;
  /** Height the canvas needs so every gutter marker fits without overlapping. */
  minHeight: number;
}

/** Distance from the example's edge to the marker centre. */
export const GUTTER = 40;
/** Space between a part's edge and its dot. */
const DOT_GAP = 4;
/** Where the leader bends, measured from the example's edge. */
const ELBOW = 14;
/** Smallest centre-to-centre distance between markers on one side. */
export const SPACING = 30;
const INK_TAGS = new Set([
  'IMG',
  'SVG',
  'INPUT',
  'TEXTAREA',
  'SELECT',
  'CANVAS',
  'VIDEO',
  'BUTTON',
]);

interface Box {
  el: Element;
  left: number;
  right: number;
  top: number;
  bottom: number;
}

const related = (a: Element, b: Element) => a === b || a.contains(b) || b.contains(a);

/** Elements that paint something a leader line shouldn't run across: text, icons, controls. */
function inkBoxes(subject: Element, toLocal: (r: DOMRect) => number[]): Box[] {
  const out: Box[] = [];
  const all = subject.querySelectorAll('*');
  all.forEach((el) => {
    if (el.closest('svg') && el.tagName.toLowerCase() !== 'svg') return;
    const hasText = [...el.childNodes].some(
      (n) => n.nodeType === Node.TEXT_NODE && (n.textContent ?? '').trim() !== '',
    );
    if (!hasText && !INK_TAGS.has(el.tagName.toUpperCase())) return;
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) return;
    const [left, top, right, bottom] = toLocal(r);
    out.push({ el, left, top, right, bottom });
  });
  return out;
}

/** Does a horizontal or vertical segment pass through the (slightly shrunk) box? */
function crosses(box: Box, x1: number, y1: number, x2: number, y2: number): boolean {
  const pad = 1.5;
  const l = box.left + pad;
  const r = box.right - pad;
  const t = box.top + pad;
  const b = box.bottom - pad;
  if (l >= r || t >= b) return false;
  const [minX, maxX] = x1 < x2 ? [x1, x2] : [x2, x1];
  const [minY, maxY] = y1 < y2 ? [y1, y2] : [y2, y1];
  return maxX > l && minX < r && maxY > t && minY < b;
}

export function layoutAnatomy(
  canvas: HTMLElement,
  subject: HTMLElement,
  parts: PartInput[],
): AnatomyLayout {
  const cb = canvas.getBoundingClientRect();
  const sr = subject.getBoundingClientRect();
  const toLocal = (r: DOMRect) => [
    r.left - cb.left,
    r.top - cb.top,
    r.right - cb.left,
    r.bottom - cb.top,
  ];
  const s = {
    left: sr.left - cb.left,
    right: sr.right - cb.left,
    top: sr.top - cb.top,
    bottom: sr.bottom - cb.top,
  };

  const missing: string[] = [];
  const targets: { index: number; el: Element; box: Box }[] = [];
  parts.forEach((part, index) => {
    if (!part.selector) return;
    const el = subject.querySelector(part.selector);
    const r = el?.getBoundingClientRect();
    if (!el || !r || r.width < 1 || r.height < 1) {
      missing.push(part.name);
      return;
    }
    const [left, top, right, bottom] = toLocal(r);
    targets.push({ index, el, box: { el, left, top, right, bottom } });
  });

  const obstacles = [...inkBoxes(subject, toLocal), ...targets.map((t) => t.box)];
  const taken: Record<Side, number> = { left: 0, right: 0, top: 0, bottom: 0 };
  const placed: (Marker & { tangent: number })[] = [];

  for (const t of targets) {
    const { box } = t;
    const w = box.right - box.left;
    const h = box.bottom - box.top;
    // A part that wraps other numbered parts is pointed at near a corner, so its dot stays
    // clear of theirs.
    const wraps = targets.some((o) => o !== t && t.el.contains(o.el));
    const cx = wraps ? box.left + Math.min(24, w / 2) : box.left + w / 2;
    const cy = wraps ? box.top + Math.min(20, h / 2) : box.top + h / 2;

    const candidates: { side: Side; ax: number; ay: number; cost: number; blocked: number }[] = [];
    (['left', 'right', 'top', 'bottom'] as Side[]).forEach((side) => {
      // The dot sits just outside the part, so it never covers the part's own text.
      const ax = side === 'left' ? box.left - DOT_GAP : side === 'right' ? box.right + DOT_GAP : cx;
      const ay = side === 'top' ? box.top - DOT_GAP : side === 'bottom' ? box.bottom + DOT_GAP : cy;
      const [x2, y2] =
        side === 'left'
          ? [s.left - ELBOW, ay]
          : side === 'right'
            ? [s.right + ELBOW, ay]
            : side === 'top'
              ? [ax, s.top - ELBOW]
              : [ax, s.bottom + ELBOW];
      const blocked = obstacles.filter(
        (o) => !related(o.el, t.el) && crosses(o, ax, ay, x2, y2),
      ).length;
      const distance = Math.abs(x2 - ax) + Math.abs(y2 - ay);
      // Prefer the shorter leader and spread markers over the sides.
      // Dots that land close together read as one; steer later parts to another edge.
      const crowded = placed.filter((p) => Math.hypot(p.ax - ax, p.ay - ay) < 28).length;
      candidates.push({
        side,
        ax,
        ay,
        blocked,
        cost: blocked * 1000 + crowded * 300 + distance + taken[side] * 14,
      });
    });
    candidates.sort((a, b) => a.cost - b.cost);
    const best = candidates[0];
    taken[best.side]++;
    placed.push({
      index: t.index,
      side: best.side,
      ax: best.ax,
      ay: best.ay,
      mx: 0,
      my: 0,
      points: '',
      blocked: best.blocked,
      tangent: best.side === 'left' || best.side === 'right' ? best.ay : best.ax,
    });
  }

  // Spread markers that share a side so they never touch.
  let minHeight = 0;
  (['left', 'right', 'top', 'bottom'] as Side[]).forEach((side) => {
    const group = placed.filter((p) => p.side === side).sort((a, b) => a.tangent - b.tangent);
    const vertical = side === 'left' || side === 'right';
    const lo = vertical ? s.top : s.left;
    group.forEach((p, i) => {
      p.tangent = Math.max(p.tangent, i === 0 ? lo : group[i - 1].tangent + SPACING);
    });
    if (vertical && group.length) {
      // The stack can start no higher than the example and run no lower than the canvas.
      minHeight = Math.max(minHeight, 2 * group.length * SPACING - (s.bottom - s.top) + 40);
    }
    group.forEach((p) => {
      const near =
        side === 'left'
          ? s.left - ELBOW
          : side === 'right'
            ? s.right + ELBOW
            : side === 'top'
              ? s.top - ELBOW
              : s.bottom + ELBOW;
      const far =
        side === 'left'
          ? s.left - GUTTER
          : side === 'right'
            ? s.right + GUTTER
            : side === 'top'
              ? s.top - GUTTER
              : s.bottom + GUTTER;
      if (vertical) {
        p.mx = far;
        p.my = p.tangent;
        p.points = `${p.ax},${p.ay} ${near},${p.ay} ${near},${p.my} ${p.mx},${p.my}`;
      } else {
        p.mx = p.tangent;
        p.my = far;
        p.points = `${p.ax},${p.ay} ${p.ax},${near} ${p.mx},${near} ${p.mx},${p.my}`;
      }
    });
  });

  const markers = placed.map((p) => ({
    index: p.index,
    side: p.side,
    ax: p.ax,
    ay: p.ay,
    mx: p.mx,
    my: p.my,
    points: p.points,
    blocked: p.blocked,
  }));
  markers.sort((a, b) => a.index - b.index);
  return { markers, missing, width: cb.width, height: cb.height, minHeight };
}
