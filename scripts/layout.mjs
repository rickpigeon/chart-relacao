import { NEUTRAL_ID } from "./constants.mjs";

export const R_PARTY = 170;
export const R_SECTOR_IN = 196;
export const R_SECTOR_OUT = 1180;
export const RINGS = [400, 610, 820, 1030];
export const NODE_R = 64;
export const WORLD = 2800;

const rad = deg => deg * Math.PI / 180;
const norm = deg => ((deg % 360) + 360) % 360;

export function sectorHouses(state) {
  return state.houses.filter(h => h.id !== NEUTRAL_ID || state.npcs.some(n => n.house === NEUTRAL_ID));
}

export function computeLayout(state) {
  const houses = sectorHouses(state);
  const count = Math.max(1, houses.length);
  const span = 360 / count;
  const sectors = houses.map((house, i) => {
    const mid = -90 + i * span;
    return { house, a0: mid - span / 2, a1: mid + span / 2, mid };
  });
  const pos = new Map();
  const titles = new Map();
  const placed = [];
  const place = (n, p, ring) => {
    pos.set(n.id, p);
    placed.push({ boxes: footprint(n, p.x, p.y), r: Math.hypot(p.x, p.y), a: Math.atan2(p.y, p.x) * 180 / Math.PI, ring });
  };
  for ( const n of state.npcs ) if ( n.pos ) place(n, { ...n.pos }, -1);
  for ( const s of sectors ) {
    const members = state.npcs.filter(n => n.house === s.house.id).sort((a, b) => a.order - b.order);
    const autos = members.filter(n => !n.pos);
    const k = autos.length;
    const pad = Math.min(9, span * 0.08);
    const usable = span - 2 * pad;
    const counts = ringCounts(k, usable);
    let maxR = RINGS[0];
    let j = 0;
    counts.forEach((c, ring) => {
      if ( !c ) return;
      const r = k === 1 ? RINGS[0] + 80 : RINGS[ring];
      const start = s.a0 + pad;
      const gap = titleGap(ring, usable);
      const groups = gap
        ? [[Math.ceil(c / 2), start, start + (usable - gap) / 2], [Math.floor(c / 2), start + (usable + gap) / 2, start + usable]]
        : [[c, start, start + usable]];
      for ( const [g, lo, hi] of groups ) {
        if ( !g ) continue;
        const npcs = autos.slice(j, j + g);
        j += g;
        const angles = k === 1 ? [s.mid] : bestAngles(npcs, g, lo, hi, r, placed);
        npcs.forEach((n, m) => place(n, { x: Math.round(r * Math.cos(rad(angles[m]))), y: Math.round(r * Math.sin(rad(angles[m]))) }, ring));
      }
      maxR = Math.max(maxR, r);
    });
    const tr = Math.min(R_SECTOR_OUT - 90, maxR + NODE_R + 135);
    titles.set(s.house.id, { x: Math.round(tr * Math.cos(rad(s.mid))), y: Math.round(tr * Math.sin(rad(s.mid))) });
  }
  return { sectors, pos, titles, span };
}

export const labelWidth = name => Math.min(320, 30 + 9.4 * String(name ?? "").length);

function footprint(n, x, y) {
  const w = labelWidth(n.name);
  return [
    { x0: x - NODE_R, x1: x + NODE_R, y0: y - NODE_R, y1: y + NODE_R },
    { x0: x - w / 2, x1: x + w / 2, y0: y + NODE_R + 2, y1: y + NODE_R + 36 }
  ];
}

const overlapArea = (a, b) => Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)) * Math.max(0, Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0));

function bestAngles(npcs, g, lo, hi, r, placed) {
  const step = (hi - lo) / g;
  let best = null;
  for ( let q = -0.4; q <= 0.4001; q += 0.05 ) {
    const angles = npcs.map((n, m) => lo + (m + 0.5 + q) * step);
    let cover = 0;
    let clear = 130;
    angles.forEach((a, m) => {
      const x = r * Math.cos(rad(a));
      const y = r * Math.sin(rad(a));
      const mine = footprint(npcs[m], x, y);
      for ( const p of placed ) {
        for ( const b of p.boxes ) for ( const box of mine ) cover += overlapArea(box, b);
        if ( p.r < r - NODE_R ) {
          const d = Math.abs((((a - p.a) % 360) + 540) % 360 - 180);
          if ( d < 90 ) clear = Math.min(clear, p.r * Math.sin(rad(d)));
        }
      }
    });
    const score = [Math.round(cover / 200), -Math.round(clear / 4), Math.abs(q)];
    if ( !best || score[0] < best.score[0] || (score[0] === best.score[0] && (score[1] < best.score[1] || (score[1] === best.score[1] && score[2] < best.score[2]))) ) {
      best = { score, angles };
    }
  }
  return best.angles;
}

const MIN_GAP = 235;
const TITLE_GAP = 26;
const titleGap = (ring, usable) => (RINGS[ring] >= 800 && usable > 2.5 * TITLE_GAP ? TITLE_GAP : 0);

export function ringCounts(k, usable) {
  const counts = RINGS.map(() => 0);
  if ( k <= 0 ) return counts;
  const caps = RINGS.map((r, i) => Math.max(1, Math.floor((rad(usable - titleGap(i, usable)) * r) / MIN_GAP)));
  let used = 0;
  let room = 0;
  while ( used < RINGS.length && room < k ) room += caps[used++];
  if ( room < k ) {
    room = caps.reduce((a, b) => a + b, 0);
  }
  const share = caps.slice(0, used).map(c => (k * c) / room);
  share.forEach((v, i) => { counts[i] = Math.floor(v); });
  let left = k - counts.reduce((a, b) => a + b, 0);
  const order = share.map((v, i) => [v - Math.floor(v), i]).sort((a, b) => b[0] - a[0] || b[1] - a[1]);
  for ( let i = 0; left > 0; i = (i + 1) % order.length, left-- ) counts[order[i][1]]++;
  return counts;
}

export function sectorAt(sectors, x, y) {
  if ( Math.hypot(x, y) < R_PARTY ) return null;
  const a = norm(Math.atan2(y, x) * 180 / Math.PI);
  return sectors.find(s => {
    const a0 = norm(s.a0);
    const width = s.a1 - s.a0;
    return norm(a - a0) < width;
  }) ?? sectors[0] ?? null;
}

export function wedgePath(a0, a1, r0, r1) {
  if ( a1 - a0 >= 359.9 ) {
    return `M${r1} 0 A${r1} ${r1} 0 1 1 ${-r1} 0 A${r1} ${r1} 0 1 1 ${r1} 0 Z M${r0} 0 A${r0} ${r0} 0 1 0 ${-r0} 0 A${r0} ${r0} 0 1 0 ${r0} 0 Z`;
  }
  const p = (r, a) => `${(r * Math.cos(rad(a))).toFixed(1)} ${(r * Math.sin(rad(a))).toFixed(1)}`;
  const large = a1 - a0 > 180 ? 1 : 0;
  return `M${p(r0, a0)} L${p(r1, a0)} A${r1} ${r1} 0 ${large} 1 ${p(r1, a1)} L${p(r0, a1)} A${r0} ${r0} 0 ${large} 0 ${p(r0, a0)} Z`;
}

export function spokePath(a, r0, r1) {
  return `M${(r0 * Math.cos(rad(a))).toFixed(1)} ${(r0 * Math.sin(rad(a))).toFixed(1)} L${(r1 * Math.cos(rad(a))).toFixed(1)} ${(r1 * Math.sin(rad(a))).toFixed(1)}`;
}

function badgeDistance(ux, uy, labelW) {
  const m = 22;
  const near = NODE_R + 28;
  const inLabel = d => Math.abs(d * ux) < labelW / 2 + m && d * uy > NODE_R + 2 - m && d * uy < NODE_R + 36 + m;
  if ( !inLabel(near) ) return near;
  const below = uy > 0 ? (NODE_R + 36 + m) / uy : Infinity;
  const side = Math.abs(ux) > 1e-3 ? (labelW / 2 + m) / Math.abs(ux) : Infinity;
  return Math.max(near, Math.min(below, side));
}

export function linkGeometry(pa, pb, { party = false, labelW = 200 } = {}) {
  const gapA = NODE_R + 8;
  const gapB = party ? R_PARTY + 6 : NODE_R + 8;
  const dx = pb.x - pa.x;
  const dy = pb.y - pa.y;
  const dist = Math.hypot(dx, dy) || 1;
  if ( party || dist < 2 * NODE_R + 40 ) {
    const ux = dx / dist;
    const uy = dy / dist;
    const s = { x: pa.x + ux * gapA, y: pa.y + uy * gapA };
    const e = { x: pb.x - ux * gapB, y: pb.y - uy * gapB };
    if ( Math.hypot(e.x - s.x, e.y - s.y) < 4 ) return { d: "", x: (pa.x + pb.x) / 2, y: (pa.y + pb.y) / 2 };
    const len = Math.hypot(e.x - s.x, e.y - s.y);
    const t = party ? Math.min(0.5, Math.max(0, badgeDistance(ux, uy, labelW) - gapA) / len) : 0.5;
    return { d: `M${s.x.toFixed(1)} ${s.y.toFixed(1)} L${e.x.toFixed(1)} ${e.y.toFixed(1)}`, x: s.x + (e.x - s.x) * t, y: s.y + (e.y - s.y) * t };
  }
  const mx = (pa.x + pb.x) / 2;
  const my = (pa.y + pb.y) / 2;
  let nx = -dy / dist;
  let ny = dx / dist;
  if ( nx * mx + ny * my < 0 ) {
    nx = -nx;
    ny = -ny;
  }
  const bend = dist * 0.2;
  const c = { x: mx + nx * bend, y: my + ny * bend };
  const trim = (p, gap) => {
    const vx = c.x - p.x;
    const vy = c.y - p.y;
    const l = Math.hypot(vx, vy) || 1;
    return { x: p.x + (vx / l) * gap, y: p.y + (vy / l) * gap };
  };
  const s = trim(pa, gapA);
  const e = trim(pb, gapB);
  const bx = 0.25 * s.x + 0.5 * c.x + 0.25 * e.x;
  const by = 0.25 * s.y + 0.5 * c.y + 0.25 * e.y;
  return { d: `M${s.x.toFixed(1)} ${s.y.toFixed(1)} Q${c.x.toFixed(1)} ${c.y.toFixed(1)} ${e.x.toFixed(1)} ${e.y.toFixed(1)}`, x: bx, y: by };
}
