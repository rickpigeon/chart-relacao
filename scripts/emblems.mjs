/**
 * Chart de Relação: vector emblems of the houses (64×64, drawn here, no image files).
 * The shape uses currentColor; details are a dark overlay, so an emblem reads on any colour.
 */
const DARK = "rgba(0,0,0,.5)";

function star(cx, cy, points, rOut, rIn, rot = -90) {
  const pts = [];
  for ( let i = 0; i < points * 2; i++ ) {
    const a = (rot + (i * 180) / points) * Math.PI / 180;
    const r = i % 2 ? rIn : rOut;
    pts.push(`${(cx + r * Math.cos(a)).toFixed(2)},${(cy + r * Math.sin(a)).toFixed(2)}`);
  }
  return pts.join(" ");
}

function gear(cx, cy, teeth, rOut, rIn, hole) {
  const step = 360 / teeth;
  let d = "";
  for ( let i = 0; i < teeth; i++ ) {
    const a0 = i * step;
    const pts = [[a0, rIn], [a0 + step * 0.18, rOut], [a0 + step * 0.5, rOut], [a0 + step * 0.68, rIn]];
    for ( const [deg, r] of pts ) {
      const a = (deg - 90) * Math.PI / 180;
      d += `${d ? "L" : "M"}${(cx + r * Math.cos(a)).toFixed(2)} ${(cy + r * Math.sin(a)).toFixed(2)} `;
    }
  }
  d += "Z ";
  d += `M${cx + hole} ${cy} A${hole} ${hole} 0 1 0 ${cx - hole} ${cy} A${hole} ${hole} 0 1 0 ${cx + hole} ${cy} Z`;
  return d;
}

const SHAPES = {
  falcao: {
    label: "Falcão",
    svg: `<path d="M28 24 L5 13 L9 21 L5 23 L12 28 L8 31 L15 35 L13 38 L26 37 Z"/>
<path d="M36 24 L59 13 L55 21 L59 23 L52 28 L56 31 L49 35 L51 38 L38 37 Z"/>
<path d="M32 17 C36.5 17 38 24 38 31 C38 39 35.5 44 32 47 C28.5 44 26 39 26 31 C26 24 27.5 17 32 17 Z"/>
<path d="M32 7 C35.5 7 37.5 9.5 37.5 12.5 C37.5 15 36 17 34 18.5 L32 22 L30 18.5 C28 17 26.5 15 26.5 12.5 C26.5 9.5 28.5 7 32 7 Z"/>
<path d="M27 45 L32 58 L37 45 L32 49 Z"/>
<circle cx="29.8" cy="12" r="1.15" fill="${DARK}"/><circle cx="34.2" cy="12" r="1.15" fill="${DARK}"/>
<path d="M30.6 15 L32 19.5 L33.4 15 Z" fill="${DARK}"/>
<path d="M29 28 L32 31 L35 28 M29 33 L32 36 L35 33 M29.5 38 L32 40.5 L34.5 38" fill="none" stroke="${DARK}" stroke-width="1.4"/>`
  },
  leao: {
    label: "Leão",
    svg: `<polygon points="${star(32, 33, 16, 29.5, 22)}"/>
<circle cx="21.5" cy="19.5" r="4.2"/><circle cx="42.5" cy="19.5" r="4.2"/>
<circle cx="21.5" cy="19.5" r="1.8" fill="${DARK}"/><circle cx="42.5" cy="19.5" r="1.8" fill="${DARK}"/>
<path d="M32 17 C39.5 17 44 22.5 44 30 C44 38.5 39 46.5 32 50 C25 46.5 20 38.5 20 30 C20 22.5 24.5 17 32 17 Z" stroke="${DARK}" stroke-width="2"/>
<path d="M24.5 28.5 L29.5 30 L25 31.4 Z M39.5 28.5 L34.5 30 L39 31.4 Z" fill="${DARK}"/>
<path d="M28.5 36 L35.5 36 L32 40 Z" fill="${DARK}"/>
<path d="M32 40 L32 43 M28.3 44.3 C30 45.6 34 45.6 35.7 44.3" fill="none" stroke="${DARK}" stroke-width="1.6" stroke-linecap="round"/>`
  },
  cervo: {
    label: "Cervo",
    svg: `<g fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round">
<path d="M28.5 24 C26 18 22 13 15 7 M24.5 16.5 C21 16 18 17 15 19.5 M21 12 C21.5 9 22.5 6.5 24 4.5 M26.5 20 C23.5 21 21.5 23 20.5 25.5"/>
<path d="M35.5 24 C38 18 42 13 49 7 M39.5 16.5 C43 16 46 17 49 19.5 M43 12 C42.5 9 41.5 6.5 40 4.5 M37.5 20 C40.5 21 42.5 23 43.5 25.5"/>
</g>
<ellipse cx="20.5" cy="29.5" rx="6.2" ry="2.8" transform="rotate(-25 20.5 29.5)"/>
<ellipse cx="43.5" cy="29.5" rx="6.2" ry="2.8" transform="rotate(25 43.5 29.5)"/>
<path d="M32 23 C37.5 23 40 27 39.5 33 C39 38 37 44 35.5 50 C34.8 53 33.5 54.5 32 54.5 C30.5 54.5 29.2 53 28.5 50 C27 44 25 38 24.5 33 C24 27 26.5 23 32 23 Z"/>
<circle cx="28.4" cy="33" r="1.35" fill="${DARK}"/><circle cx="35.6" cy="33" r="1.35" fill="${DARK}"/>
<path d="M32 26.5 L30.2 30.5 L32 33.5 L33.8 30.5 Z" fill="${DARK}" opacity=".6"/>
<path d="M29.5 50 C30.5 52.6 33.5 52.6 34.5 50 C33.5 49.2 30.5 49.2 29.5 50 Z" fill="${DARK}"/>`
  },
  estrela: {
    label: "Estrela",
    svg: (() => {
      const pts = [];
      for ( let i = 0; i < 16; i++ ) {
        const a = (i * 22.5 - 90) * Math.PI / 180;
        const r = i % 4 === 0 ? 29 : i % 2 === 0 ? 17 : 7.5;
        pts.push(`${(32 + r * Math.cos(a)).toFixed(2)},${(32 + r * Math.sin(a)).toFixed(2)}`);
      }
      return `<polygon points="${pts.join(" ")}"/><circle cx="32" cy="32" r="3.2" fill="${DARK}"/>`;
    })()
  },
  escudo: {
    label: "Escudo",
    svg: `<path d="M32 6 L54 13 C54 33 46 49 32 58 C18 49 10 33 10 13 Z"/>
<path d="M18 22 L32 34 L46 22 L46 28 L32 40 L18 28 Z" fill="${DARK}"/>`
  },
  engrenagem: {
    label: "Engrenagem",
    svg: `<path fill-rule="evenodd" d="${gear(32, 32, 10, 29, 22, 9)}"/>`
  }
};

export const EMBLEM_KEYS = Object.keys(SHAPES);
export const EMBLEMS = Object.fromEntries(EMBLEM_KEYS.map(k => [k, SHAPES[k].label]));

/** Inline SVG of an emblem (falls back to the star). */
export function emblemSVG(key, cls = "") {
  const shape = SHAPES[key] ?? SHAPES.estrela;
  return `<svg class="cr-emblem-svg ${cls}" viewBox="0 0 64 64" fill="currentColor" aria-hidden="true">${shape.svg}</svg>`;
}
