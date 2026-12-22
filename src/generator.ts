import type {Density, GenerateMapOptions, MapRect, MapScene, Point, Road} from './types';

// Local deterministic non-security PRNG; no Math.random or global cache.
function randomFor(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let x = Math.imul(state ^ (state >>> 15), 1 | state);
    x ^= x + Math.imul(x ^ (x >>> 7), 61 | x);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}
const round = (n: number) => Math.round(n * 100) / 100;
const overlaps = (a: MapRect, b: MapRect) =>
  a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

export function normalizeSeed(seed: number): number {
  if (!Number.isFinite(seed)) throw new RangeError('FictionalMap: seed must be finite.');
  return Math.trunc(seed) >>> 0;
}

/** Bounded generation, independent of dimensions, theme, and platform. */
export interface TileCoordinate {x: number; y: number}
export const MAX_TILE_INDEX = 1_000_000;
export function validateTileCoordinate(value: number): void {
  if (!Number.isInteger(value) || Math.abs(value) > MAX_TILE_INDEX) {
    throw new RangeError('FictionalMap: tile coordinate is outside the supported range.');
  }
}
function spatialSeed(seed: number, x: number, y: number): number {
  return (seed ^ Math.imul(x, 0x1f123bb5) ^ Math.imul(y, 0x5f356495)) >>> 0;
}

export function generateMap(seed = 42, density: Density = 'medium', options: GenerateMapOptions = {}, tile?: TileCoordinate): MapScene {
  const count = {low: 10, medium: 14, high: 18}[density];
  if (typeof count !== 'number') throw new RangeError('FictionalMap: invalid density.');
  const {feature = 'river', parkSize = 'small', highwayOrientation = 'vertical'} = options;
  if (!['river', 'highway', 'none'].includes(feature)) throw new RangeError('FictionalMap: invalid feature.');
  if (!['small', 'large', 'mixed'].includes(parkSize)) throw new RangeError('FictionalMap: invalid parkSize.');
  if (highwayOrientation !== 'vertical' && highwayOrientation !== 'horizontal') {
    throw new RangeError('FictionalMap: invalid highwayOrientation.');
  }
  const horizontal = feature === 'highway' && highwayOrientation === 'horizontal';
  seed = normalizeSeed(seed);
  if (tile) { validateTileCoordinate(tile.x); validateTileCoordinate(tile.y); }
  const detailRandom = randomFor(spatialSeed(seed ^ 0x6287ac, tile?.x ?? 0, tile?.y ?? 0));
  const random = randomFor(tile ? spatialSeed(seed, tile.x, tile.y) : seed);
  const size = 1024;
  const step = size / (count - 1);
  const axis = () => Array.from({length: count}, (_, i) =>
    round(i * step + (i === 0 || i === count - 1 ? 0 : (random() - 0.5) * step * 0.4)));
  // Street axes depend on their global index, never on the neighboring tile.
  const worldAxis = (tileIndex: number, salt: number) => Array.from({length: count}, (_, i) => {
    const jitter = randomFor(spatialSeed(seed ^ salt, tileIndex * (count - 1) + i, 0))();
    return round(i * step + (i === 0 || i === count - 1 ? 0 : (jitter - 0.5) * step * 0.4));
  });
  const xs = tile ? worldAxis(tile.x, 0x239ab) : axis();
  const ys = tile ? worldAxis(tile.y, 0x58f17) : axis();
  const landscapeRandom = tile ? randomFor(seed) : random;
  const phase = landscapeRandom() * Math.PI * 2;
  const width = round(48 + landscapeRandom() * 20);
  const center = 490 + landscapeRandom() * 70;
  const corridorWidth = feature === 'highway' ? 38 : width;
  const corridor: Point[] = feature === 'none' || (tile && (horizontal ? tile.y : tile.x) !== 0) ? [] : Array.from({length: 65}, (_, i) => {
    const y = (i / 64) * size;
    const amplitude = feature === 'highway' ? 35 : 70;
    return [round(center + Math.sin((y + (horizontal ? tile?.x ?? 0 : tile?.y ?? 0) * size) / 230 + phase) * amplitude), y];
  });
  // Interpolate the same piecewise linear corridor drawn by both native views.
  const corridorX = (y: number): number => {
    const index = Math.min(63, Math.max(0, Math.floor(y / 16)));
    const t = (y - corridor[index]![1]) / 16;
    return corridor[index]![0] * (1 - t) + corridor[index + 1]![0] * t;
  };
  const corridorRange = (top: number, bottom: number) => {
    const samples = [top, bottom];
    for (const [, y] of corridor) if (y > top && y < bottom) samples.push(y);
    const centers = samples.map(corridorX);
    return [Math.min(...centers), Math.max(...centers)] as const;
  };
  const clearOfCorridor = (r: MapRect) => {
    if (!corridor.length) return true;
    if (horizontal) r = {x: r.y, y: r.x, w: r.h, h: r.w};
    const [min, max] = corridorRange(r.y, r.y + r.h);
    return r.x + r.w < min - corridorWidth / 2 - 12 || r.x > max + corridorWidth / 2 + 12;
  };

  // Reserve continuous green areas before streets. Internal streets are removed,
  // while perimeter streets remain in the connected network.
  const largeParks: MapRect[] = [];
  if (parkSize !== 'small') {
    const span = {low: 2, medium: 3, high: 4}[density];
    const parkRandom = randomFor((tile ? spatialSeed(seed, tile.x, tile.y) : seed) ^ 0x37ab5931);
    for (const [targetX, targetY] of [[0.24, 0.3], [0.77, 0.69]]) {
      const candidates: {rect: MapRect; score: number}[] = [];
      for (let row = 0; row < count - span; row++) for (let col = 0; col < count - span; col++) {
        const rect = {x: xs[col]! + 13, y: ys[row]! + 13,
          w: xs[col + span]! - xs[col]! - 26, h: ys[row + span]! - ys[row]! - 26};
        if (!clearOfCorridor(rect) || largeParks.some(p => overlaps(rect, p))) continue;
        const score = (rect.x + rect.w / 2 - targetX! * size) ** 2 +
          (rect.y + rect.h / 2 - targetY! * size) ** 2 + parkRandom() * 10000;
        candidates.push({rect, score});
      }
      candidates.sort((a, b) => a.score - b.score);
      if (candidates[0]) largeParks.push(candidates[0].rect);
    }
  }
  const nodes: Point[] = ys.flatMap(y => xs.map(x => [x, y] as Point));
  const roads: Road[] = [];
  const adjacency: number[][] = nodes.map(() => []);
  const bridgeRows = new Set([Math.floor(count * 0.25), Math.floor(count * 0.75)]);
  const crossesCorridor = (p: Point, q: Point) => {
    if (!corridor.length) return false;
    if (horizontal) { p = [p[1], p[0]]; q = [q[1], q[0]]; }
    if (p[1] === q[1]) {
      const x = corridorX(p[1]);
      return Math.max(p[0], q[0]) >= x - corridorWidth / 2 - 9 &&
        Math.min(p[0], q[0]) <= x + corridorWidth / 2 + 9;
    }
    const [min, max] = corridorRange(p[1], q[1]);
    return p[0] >= min - corridorWidth / 2 - 9 && p[0] <= max + corridorWidth / 2 + 9;
  };
  const addRoad = (a: number, b: number, major: boolean, bridge: boolean) => {
    const p = nodes[a]!;
    const q = nodes[b]!;
    // Roads have at most 11 units of half-width including their casing.
    const footprint = {x: Math.min(p[0], q[0]) - 11, y: Math.min(p[1], q[1]) - 11,
      w: Math.abs(q[0] - p[0]) + 22, h: Math.abs(q[1] - p[1]) + 22};
    if (largeParks.some(park => overlaps(footprint, park))) return;
    roads.push({a, b, major, bridge});
    adjacency[a]!.push(b);
    adjacency[b]!.push(a);
  };
  for (let row = 0; row < count; row++) for (let col = 0; col < count; col++) {
    const a = row * count + col;
    if (col < count - 1) {
      const b = a + 1;
      const crossing = crossesCorridor(nodes[a]!, nodes[b]!);
      if (!crossing || (!horizontal && bridgeRows.has(row))) addRoad(a, b, ((tile?.y ?? 0) * (count - 1) + row) % 4 === 0 || (!horizontal && bridgeRows.has(row)), crossing);
    }
    if (row < count - 1) {
      const b = a + count;
      const crossing = crossesCorridor(nodes[a]!, nodes[b]!);
      const passage = horizontal && bridgeRows.has(col);
      if (!crossing || passage) addRoad(a, b, ((tile?.x ?? 0) * (count - 1) + col) % 4 === 0 || passage, crossing);
    }
  }
  const connected = new Set<number>([0]);
  const queue = [0];
  for (let i = 0; i < queue.length; i++) for (const b of adjacency[queue[i]!]!) {
    if (!connected.has(b)) { connected.add(b); queue.push(b); }
  }
  const diagonalBlocks = new Set<number>();
  const diagonalNodes = new Set<number>();
  const diagonalLimit = {low: 2, medium: 3, high: 4}[density];
  for (let attempt = 0; attempt < 48 && diagonalBlocks.size < diagonalLimit; attempt++) {
    const col = 1 + Math.floor(detailRandom() * (count - 3));
    const row = 1 + Math.floor(detailRandom() * (count - 3));
    const a = row * count + col;
    const b = a + count + 1;
    if (!connected.has(a) || !connected.has(b) || diagonalNodes.has(a) || diagonalNodes.has(b)) continue;
    const rect = {x: xs[col]! - 11, y: ys[row]! - 11, w: xs[col + 1]! - xs[col]! + 22,
      h: ys[row + 1]! - ys[row]! + 22};
    if (!clearOfCorridor(rect) || largeParks.some(park => overlaps(park, rect))) continue;
    addRoad(a, b, true, false);
    diagonalBlocks.add(a); diagonalNodes.add(a); diagonalNodes.add(b);
  }
  const roundabouts: MapScene['roundabouts'] = [];
  for (let attempt = 0; attempt < 40 && roundabouts.length < 2; attempt++) {
    const col = 1 + Math.floor(detailRandom() * (count - 2));
    const row = 1 + Math.floor(detailRandom() * (count - 2));
    const node = row * count + col;
    if (!connected.has(node) || adjacency[node]!.length !== 4 || diagonalNodes.has(node)) continue;
    const [x, y] = nodes[node]!;
    const rect = {x: x - 29, y: y - 29, w: 58, h: 58};
    if (!clearOfCorridor(rect) || largeParks.some(park => overlaps(park, rect)) ||
      roundabouts.some(r => Math.hypot(x - nodes[r.node]![0], y - nodes[r.node]![1]) < 75)) continue;
    roundabouts.push({node, radius: 19});
  }
  const connectedRoads = roads.filter(r => connected.has(r.a) && connected.has(r.b));
  const buildings: MapRect[] = [];
  const parks: MapRect[] = [...largeParks];
  const labels: MapScene['labels'] = [];
  const labelPark = (block: MapRect) => {
    const x = block.x + block.w / 2;
    const y = block.y + block.h / 2;
    if (labels.every(l => Math.abs(l.x - x) > 110 || Math.abs(l.y - y) > 36)) {
      labels.push({x: round(x), y: round(y), text: ['Parque Sol', 'La Alameda', 'Jardín Norte'][labels.length % 3]!});
    }
  };
  for (const park of largeParks) labelPark(park);
  for (let row = 0; row < count - 1; row++) for (let col = 0; col < count - 1; col++) {
    const a = row * count + col;
    if (![a, a + 1, a + count, a + count + 1].every(n => connected.has(n))) continue;
    const block = {x: xs[col]! + 13, y: ys[row]! + 13,
      w: xs[col + 1]! - xs[col]! - 26, h: ys[row + 1]! - ys[row]! - 26};
    if (block.w < 12 || block.h < 12 || !clearOfCorridor(block) || largeParks.some(p => overlaps(p, block))) continue;
    if (diagonalBlocks.has(a) || roundabouts.some(({node}) =>
      node === a || node === a + 1 || node === a + count || node === a + count + 1)) continue;
    const isPark = random() < 0.14;
    if (isPark && parkSize !== 'large') { parks.push(block); labelPark(block); }
    else for (let by = 0; by < 2; by++) for (let bx = 0; bx < 2; bx++) {
      const w = block.w / 2;
      const h = block.h / 2;
      buildings.push({x: round(block.x + bx * w + 2), y: round(block.y + by * h + 2),
        w: round(w - 5 - random() * w * 0.15), h: round(h - 5 - random() * h * 0.15)});
    }
  }
  const nearest = (target: Point) => [...connected].reduce((best, n) => {
    const distance = (id: number) => (nodes[id]![0] - target[0]) ** 2 + (nodes[id]![1] - target[1]) ** 2;
    return distance(n) < distance(best) ? n : best;
  }, 0);
  const start = nearest([size * 0.27, size * 0.68]);
  const end = nearest([size * 0.73, size * 0.3]);
  const previous = new Map<number, number>([[start, -1]]);
  const search = [start];
  for (let i = 0; i < search.length && !previous.has(end); i++) for (const n of adjacency[search[i]!]!) {
    if (!previous.has(n)) { previous.set(n, search[i]!); search.push(n); }
  }
  const route: number[] = [];
  for (let n = end; n !== -1; n = previous.get(n) ?? -1) route.push(n);
  route.reverse();
  const routeLine = route.flatMap((node, i): Point[] => {
    const center = nodes[node]!;
    const ring = roundabouts.find(r => r.node === node);
    if (!ring || route.length < 2) return [center];
    const angle = (other: number) => Math.atan2(nodes[other]![1] - center[1], nodes[other]![0] - center[0]);
    const before = route[i - 1], after = route[i + 1];
    const start = angle(before ?? after!);
    const end = angle(after ?? before!);
    const sweep = Math.atan2(Math.sin(end - start), Math.cos(end - start));
    return Array.from({length: 13}, (_, j) => {
      const t = start + sweep * j / 12;
      return [round(center[0] + ring.radius * Math.cos(t)), round(center[1] + ring.radius * Math.sin(t))];
    });
  });
  const paths: MapScene['paths'] = largeParks.map(p => [
    [p.x, p.y + p.h / 2], [p.x + p.w / 2, p.y + p.h / 2], [p.x + p.w, p.y + p.h / 2],
  ]);
  const trees: MapScene['trees'] = [];
  for (const park of parks.slice(0, 16)) {
    const countTrees = park.w * park.h > 15000 ? 9 : 3;
    for (let i = 0; i < countTrees; i++) {
      const x = park.x + 7 + detailRandom() * (park.w - 14);
      const y = park.y + 7 + detailRandom() * (park.h - 14);
      if (park.w < 16 || park.h < 16 || (largeParks.includes(park) && Math.abs(y - park.y - park.h / 2) < 11)) continue;
      trees.push([round(x), round(y), round(3 + detailRandom() * 3)]);
    }
  }
  const diagonalRoads = connectedRoads.filter(({a, b}) => nodes[a]![0] !== nodes[b]![0] && nodes[a]![1] !== nodes[b]![1]);
  const nearDiagonal = (x: number, y: number) => diagonalRoads.some(({a, b}) => {
    const [ax, ay] = nodes[a]!, [bx, by] = nodes[b]!;
    const dx = bx - ax, dy = by - ay;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
    return Math.hypot(x - ax - t * dx, y - ay - t * dy) < 16;
  });
  for (const road of connectedRoads) {
    if (trees.length >= 90) break;
    if (!road.major || road.bridge || detailRandom() > 0.2) continue;
    const [ax, ay] = nodes[road.a]!, [bx, by] = nodes[road.b]!;
    const length = Math.hypot(bx - ax, by - ay);
    if (length < 50 || (ax !== bx && ay !== by)) continue;
    for (const t of [0.35, 0.65]) {
      const x = round(ax + (bx - ax) * t - (by - ay) / length * 17);
      const y = round(ay + (by - ay) * t + (bx - ax) / length * 17);
      const area = {x: x - 5, y: y - 5, w: 10, h: 10};
      if (x < 6 || y < 6 || x > 1018 || y > 1018 || !clearOfCorridor(area) ||
        buildings.some(b => overlaps(b, area)) || parks.some(p => overlaps(p, area)) ||
        nearDiagonal(x, y) ||
        roundabouts.some(r => Math.hypot(x - nodes[r.node]![0], y - nodes[r.node]![1]) < 35)) continue;
      trees.push([x, y, 4]);
    }
  }
  return {version: 2, feature, size, seed,
    river: feature === 'river' ? corridor : [], riverWidth: feature === 'river' && corridor.length ? corridorWidth : 0,
    highway: feature === 'highway' ? (horizontal ? corridor.map(([x, y]): Point => [y, x]) : corridor) : [], highwayWidth: feature === 'highway' && corridor.length ? corridorWidth : 0,
    nodes, roads: connectedRoads, buildings, parks, labels, route, highwayOrientation, roundabouts, trees, paths, routeLine};
}
