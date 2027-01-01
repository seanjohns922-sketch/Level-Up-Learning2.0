/**
 * Level 7 Measurelands angle drawings (Week 9): a triangle with one side extended to show an exterior angle,
 * and three torn-off corners placed along a straight line (the 180° demonstration).
 *
 * Both are chosen by a marker in a `triangleAngles` panel's labels ("exterior" or "torn"). Text labels ride along
 * as "L:70°", "T:?", "R:", "E:120°" (left base, top, right base and exterior angle) or "A:", "B:", "C:" for the
 * torn corners; an empty label leaves that angle unmarked.
 */
const ink = '#3c2a63', purple = '#5a2fc2', fill = '#d3c0f7';
const CORNER = ['#fde68a', '#bae6fd', '#fbcfe8'];
const rad = (a: number) => a * Math.PI / 180;

export const ANGLE_DRAWING_MARKERS = ['exterior', 'torn', 'iso'];
/** Marker and angle-label entries, which the panel draws instead of printing. */
export const isAngleDrawingLabel = (label: string) => ANGLE_DRAWING_MARKERS.includes(label) || /^[LTREABC]:/.test(label);
const labelFor = (labels: string[], key: string) => labels.find((l) => l.startsWith(`${key}:`))?.slice(2) ?? '';

function Arc({ x, y, start, end, r = 40, colour = '#ead9f3', label, labelR = 70 }: { x: number; y: number; start: number; end: number; r?: number; colour?: string; label?: string; labelR?: number }) {
  const point = (a: number, radius: number) => [x + Math.cos(rad(a)) * radius, y + Math.sin(rad(a)) * radius];
  const a = point(start, r), b = point(end, r), t = point((start + end) / 2, labelR);
  return <>
    <path d={`M${x} ${y}L${a.join(' ')}A${r} ${r} 0 ${end - start > 180 ? 1 : 0} 1 ${b.join(' ')}Z`} fill={colour} stroke={purple} strokeWidth="2" />
    {label ? <text x={t[0]} y={t[1] + 8} textAnchor="middle" fill={ink} fontSize="23" fontWeight="700">{label}</text> : null}
  </>;
}

/** Triangle vertices for interior angles A (left base) and C (right base), fitted to the frame. */
function triangle(A: number, C: number, left = 110, base = 300, maxHeight = 210) {
  const ta = Math.tan(rad(A)), tc = Math.tan(rad(C));
  const height = Number.isFinite(tc) ? base * ta * tc / (ta + tc) : base * ta;
  const k = Math.min(1, maxHeight / height);
  return [[left, 320], [left + base * k, 320], [left + height / ta * k, 320 - height * k]];
}

/** Exterior angle at the right base corner: the base is extended past that corner. values = [A, B, C]. */
export function ExteriorAngle7({ values, labels }: { values: number[]; labels: string[] }) {
  const [A, , C] = values, [p0, p1, p2] = triangle(A, C);
  const toTop = (p: number[]) => (Math.atan2(p2[1] - p[1], p2[0] - p[0]) * 180 / Math.PI + 360) % 360;
  const L = labelFor(labels, 'L'), T = labelFor(labels, 'T'), R = labelFor(labels, 'R'), E = labelFor(labels, 'E');
  const topStart = (Math.atan2(p1[1] - p2[1], p1[0] - p2[0]) * 180 / Math.PI + 360) % 360, topEnd = (Math.atan2(p0[1] - p2[1], p0[0] - p2[0]) * 180 / Math.PI + 360) % 360;
  const ticks = labels.includes('iso') ? [[p0, p2], [p1, p2]].map(([a, b], i) => { const x = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2, dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy); return <path key={i} d={`M${x - dy / l * 9} ${y + dx / l * 9}L${x + dy / l * 9} ${y - dx / l * 9}`} stroke={ink} strokeWidth="3" />; }) : null;
  // A wide apex makes a flat triangle: its apex arc shrinks to fit inside, and its label moves above the apex, clear of the base.
  const height = 320 - p2[1], flat = height < 110, topR = flat ? Math.max(18, height * 0.5) : 40;
  const mid = ((toTop(p1) + 360) / 2) * Math.PI / 180, eLabelY = 320 + Math.sin(mid) * 82 - 18;
  // The frame is cropped to the drawing and its labels, so a flat triangle is not a thin strip at the bottom of a tall card.
  const top = Math.min(flat ? p2[1] - 44 : p2[1] - 20, eLabelY, 250), frame = `0 ${top} 640 ${350 - top}`;
  return <svg viewBox={frame} aria-hidden="true" style={{ width: '100%', maxWidth: 700, maxHeight: 280, display: 'block', margin: 'auto' }}>
    <polygon points={[p0, p1, p2].map((p) => p.join(',')).join(' ')} fill={fill} stroke={purple} strokeWidth="4" />
    <path d={`M${p1[0]} 320H600`} stroke={purple} strokeWidth="4" strokeDasharray="12 8" />
    {L && <Arc x={p0[0]} y={p0[1]} start={toTop(p0)} end={360} label={L} />}
    {T && <Arc x={p2[0]} y={p2[1]} start={topStart} end={topEnd < topStart ? topEnd + 360 : topEnd} r={topR} label={flat ? undefined : T} labelR={64} />}
    {T && flat && <text x={p2[0]} y={p2[1] - 14} textAnchor="middle" fill={ink} fontSize="23" fontWeight="700">{T}</text>}
    {R && <Arc x={p1[0]} y={p1[1]} start={180} end={toTop(p1)} label={R} />}
    <Arc x={p1[0]} y={p1[1]} start={toTop(p1)} end={360} r={46} colour="#fed7aa" label={E} labelR={82} />
    {ticks}
  </svg>;
}

/** Three corners of a triangle, then the same corners side by side on a straight line. values = [A, B, C]. */
export function TornCorners7({ values, labels }: { values: number[]; labels: string[] }) {
  const [A, B, C] = values, [p0, p1, p2] = triangle(A, B, 30, 230, 170);
  const keys = ['A', 'B', 'C'], text = keys.map((k) => labelFor(labels, k));
  const toward = (p: number[], q: number[]) => (Math.atan2(q[1] - p[1], q[0] - p[0]) * 180 / Math.PI + 360) % 360;
  const corners: [number[], number, number][] = [[p0, toward(p0, p2), 360], [p1, 180, toward(p1, p2)], [p2, toward(p2, p1), toward(p2, p0)]];
  const centre = [470, 320];
  let at = 180;
  const wedges = [A, B, C].map((size, i) => { const start = at; at += size; return <Arc key={i} x={centre[0]} y={centre[1]} start={start} end={at} r={92} colour={CORNER[i]} label={text[i]} labelR={122} />; });
  return <svg viewBox="0 130 640 245" aria-hidden="true" style={{ width: '100%', maxWidth: 700, maxHeight: 280, display: 'block', margin: 'auto' }}>
    <polygon points={[p0, p1, p2].map((p) => p.join(',')).join(' ')} fill="#ffffff" stroke={purple} strokeWidth="3" />
    {corners.map(([p, start, end], i) => <Arc key={i} x={p[0]} y={p[1]} start={start} end={end < start ? end + 360 : end} r={36} colour={CORNER[i]} />)}
    <path d="M276 250l34 0m-12 -10l12 10-12 10" fill="none" stroke={ink} strokeWidth="3" />
    <path d="M330 320H610" stroke={ink} strokeWidth="4" />
    {wedges}
    <text x="470" y="360" textAnchor="middle" fill={ink} fontSize="19" fontWeight="700">a straight line</text>
  </svg>;
}

/** What the drawing shows, for read-aloud (never the unknown's value). */
export function angleDrawingSpeech(values: number[], labels: string[]) {
  const said = (s: string) => (s === '?' || /^x/.test(s) ? 'unknown' : s.replace('°', ' degrees'));
  if (labels.includes('torn')) {
    const [a, b, c] = ['A', 'B', 'C'].map((k) => labelFor(labels, k));
    return `A triangle with its three corners shaded. The three corners are placed side by side, meeting at one point on a straight line. Corner angles: ${said(a)}, ${said(b)} and ${said(c)}.`;
  }
  const parts = [['L', 'left base angle'], ['T', 'top angle'], ['R', 'right base angle'], ['E', 'exterior angle']].map(([k, name]) => { const v = labelFor(labels, k); return v ? `${name} ${said(v)}` : ''; }).filter(Boolean);
  return `A triangle with its base extended past the right corner, making an exterior angle outside the triangle.${labels.includes('iso') ? ' The two sloping sides have matching ticks.' : ''} ${parts.join('. ')}.`;
}
