// Compare centered thumbnails using spatial edge orientations, silhouette and color.
export const size = 48;
export type Features = { edges: number[], shape: number[], color: number[] };

function unit(values: number[]) {
  const norm = Math.hypot(...values) || 1;
  return values.map(v => v / norm);
}

export function describe(data: Uint8ClampedArray): Features {
  const edges = Array(36 * 6).fill(0);
  const shape = Array(64).fill(0);
  const color = Array(64).fill(0);
  const gray = new Float32Array(size * size);
  const corners = [0, size - 1, size * (size - 1), size * size - 1];
  const bg = [0, 1, 2].map(c => corners.reduce((sum, i) => sum + data[4*i+c], 0) / 4);
  for (let i = 0; i < gray.length; i++) {
    const r = data[4*i], g = data[4*i+1], b = data[4*i+2];
    gray[i] = .299*r + .587*g + .114*b;
    const weight = Math.min(1, Math.hypot(r-bg[0], g-bg[1], b-bg[2]) / 100);
    const x = i % size, y = Math.floor(i / size);
    shape[Math.floor(y/6)*8 + Math.floor(x/6)] += weight;
    color[(r>>6)*16 + (g>>6)*4 + (b>>6)] += weight;
  }
  for (let y = 1; y < size-1; y++) for (let x = 1; x < size-1; x++) {
    const i = y*size+x;
    const dx = gray[i+1]-gray[i-1], dy = gray[i+size]-gray[i-size];
    const bin = Math.round(Math.atan2(dy, dx)*6/Math.PI + 6) % 6;
    edges[(Math.floor(y/8)*6 + Math.floor(x/8))*6 + bin] += Math.hypot(dx, dy);
  }
  return { edges: unit(edges), shape: unit(shape), color: unit(color) };
}

export function similarity(a: Features, b: Features) {
  const dot = (x: number[], y: number[]) => x.reduce((sum, v, i) => sum + v*y[i], 0);
  return  .55*dot(a.edges, b.edges) + .3*dot(a.shape, b.shape) + .15*dot(a.color, b.color);
}

// Only suggest a discovery for its closest museum photograph.
// Keep the strongest candidate when multiple finds favor the same record.
export const threshold = 0.6;
export function suggestions(scores: number[][]) {
  const best = new Map<number, number>();
  scores.forEach((row, find) => {
    const score = Math.max(...row);
    if (score < threshold) return;
    const museum = row.indexOf(score);
    const prior = best.get(museum);
    if (prior === undefined || score > scores[prior][museum]) best.set(museum, find);
  });
  return best;
}
