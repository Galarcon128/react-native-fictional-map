const {test} = require('node:test');
const assert = require('node:assert/strict');
const {generateMap, normalizeSeed} = require('../lib/generator.js');

const densities = ['low', 'medium', 'high'];
const edgeKey = (a, b) => [a, b].sort((x, y) => x - y).join(':');
function bankAt(scene, y) {
  const i = Math.min(63, Math.max(0, Math.floor(y / 16)));
  const t = (y - scene.river[i][1]) / 16;
  return scene.river[i][0] * (1 - t) + scene.river[i + 1][0] * t;
}

test('seeds reproduce the same scene, normalize predictably, and reject nonfinite input', () => {
  assert.deepEqual(generateMap(42), generateMap(42));
  assert.notDeepEqual(generateMap(42), generateMap(43));
  assert.deepEqual(generateMap(-1), generateMap(0xffffffff));
  assert.deepEqual(generateMap(4.9), generateMap(4));
  assert.equal(normalizeSeed(2 ** 32 + 42), 42);
  for (const n of [NaN, Infinity, -Infinity]) assert.throws(() => generateMap(n), RangeError);
  assert.throws(() => generateMap(1, 'unknown'), RangeError);
});

for (const density of densities) test(`${density}: 100 cities keep connected roads, land use, and valid routes`, () => {
  for (let seed = 0; seed < 100; seed++) {
    const scene = generateMap(seed, density);
    const adjacency = new Map();
    const edges = new Set();
    assert.equal(scene.size, 1024);
    assert.equal(scene.river.length, 65);
    assert.ok(scene.parks.length > 0);
    assert.ok(scene.buildings.length > 0);
    assert.ok(scene.roads.some(r => r.bridge));
    assert.ok(scene.nodes.length <= 324);
    assert.ok(Buffer.byteLength(JSON.stringify(scene)) < 160_000);
    for (const road of scene.roads) {
      const a = scene.nodes[road.a];
      const b = scene.nodes[road.b];
      assert.ok(a && b);
      if (a[0] !== b[0] && a[1] !== b[1]) assert.ok(road.major && !road.bridge);
      const key = edgeKey(road.a, road.b);
      assert.ok(!edges.has(key));
      edges.add(key);
      adjacency.set(road.a, [...(adjacency.get(road.a) ?? []), road.b]);
      adjacency.set(road.b, [...(adjacency.get(road.b) ?? []), road.a]);
      if (road.bridge) assert.ok(road.major && a[1] === b[1]);
      if (!road.bridge) {
        for (let t = 0; t <= 20; t++) {
          const x = a[0] + (b[0] - a[0]) * t / 20;
          const y = a[1] + (b[1] - a[1]) * t / 20;
          assert.ok(Math.abs(x - bankAt(scene, y)) > scene.riverWidth / 2,
            `nonbridge road touches water: seed=${seed}`);
        }
      }
    }
    const queue = [scene.roads[0].a];
    const visited = new Set(queue);
    for (let i = 0; i < queue.length; i++) for (const n of adjacency.get(queue[i]) ?? []) {
      if (!visited.has(n)) { visited.add(n); queue.push(n); }
    }
    assert.equal(visited.size, adjacency.size, `disconnected city: seed=${seed}`);
    assert.ok(scene.route.length > 1);
    for (let i = 1; i < scene.route.length; i++) assert.ok(edges.has(edgeKey(scene.route[i - 1], scene.route[i])));
    for (const r of [...scene.buildings, ...scene.parks]) {
      assert.ok([r.x, r.y, r.w, r.h].every(Number.isFinite));
      assert.ok(r.w > 0 && r.h > 0);
      assert.ok(r.x >= 0 && r.y >= 0 && r.x + r.w <= 1024.01 && r.y + r.h <= 1024.01);
      for (let i = 0; i <= 20; i++) {
        const y = r.y + r.h * i / 20;
        const x = bankAt(scene, y);
        assert.ok(r.x + r.w < x - scene.riverWidth / 2 || r.x > x + scene.riverWidth / 2,
          `land use touches water: seed=${seed}`);
      }
    }
  }
});

test('density increases geometry while keeping generation bounded', () => {
  const scenes = densities.map(d => generateMap(42, d));
  assert.ok(scenes[0].roads.length < scenes[1].roads.length);
  assert.ok(scenes[1].roads.length < scenes[2].roads.length);
});

const intersects = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
for (const feature of ['river', 'highway', 'none']) {
  for (const parkSize of ['small', 'large', 'mixed']) {
    test(`${feature}/${parkSize}: connected cities and coherent land use across all densities`, () => {
      for (const density of densities) for (let seed = 0; seed < 30; seed++) {
        const scene = generateMap(seed, density, {feature, parkSize});
        assert.deepEqual(scene, generateMap(seed, density, {feature, parkSize}));
        assert.equal(scene.version, 2);
        assert.equal(scene.feature, feature);
        assert.equal(scene.river.length, feature === 'river' ? 65 : 0);
        assert.equal(scene.highway.length, feature === 'highway' ? 65 : 0);
        if (feature === 'none') {
          assert.equal(scene.riverWidth, 0);
          assert.equal(scene.highwayWidth, 0);
          assert.ok(scene.roads.every(r => !r.bridge));
        }
        assert.ok(Buffer.byteLength(JSON.stringify(scene)) < 160_000);
        const edges = new Set(scene.roads.map(r => edgeKey(r.a, r.b)));
        const adjacency = new Map();
        for (const r of scene.roads) {
          adjacency.set(r.a, [...(adjacency.get(r.a) ?? []), r.b]);
          adjacency.set(r.b, [...(adjacency.get(r.b) ?? []), r.a]);
          const a = scene.nodes[r.a]; const b = scene.nodes[r.b];
          const footprint = {x: Math.min(a[0], b[0]) - 11, y: Math.min(a[1], b[1]) - 11,
            w: Math.abs(a[0] - b[0]) + 22, h: Math.abs(a[1] - b[1]) + 22};
          for (const park of scene.parks) assert.ok(!intersects(footprint, park), 'road enters a park');
        }
        const queue = [scene.roads[0].a]; const seen = new Set(queue);
        for (let i = 0; i < queue.length; i++) for (const n of adjacency.get(queue[i]) ?? []) {
          if (!seen.has(n)) { seen.add(n); queue.push(n); }
        }
        assert.equal(seen.size, adjacency.size, `disconnected ${feature}/${parkSize}/${density}/${seed}`);
        assert.ok(scene.route.length > 1);
        for (let i = 1; i < scene.route.length; i++) assert.ok(edges.has(edgeKey(scene.route[i - 1], scene.route[i])));
        for (const building of scene.buildings) for (const park of scene.parks) {
          assert.ok(!intersects(building, park), 'building enters a park');
        }
        const corridor = feature === 'river' ? scene.river : scene.highway;
        const width = feature === 'river' ? scene.riverWidth : scene.highwayWidth;
        if (corridor.length) {
          const corridorScene = {...scene, river: corridor};
          for (const rect of [...scene.parks, ...scene.buildings]) for (let i = 0; i <= 20; i++) {
            const center = bankAt(corridorScene, rect.y + rect.h * i / 20);
            assert.ok(rect.x + rect.w < center - width / 2 || rect.x > center + width / 2, 'land enters corridor');
          }
        }
        if (parkSize !== 'small') {
          assert.ok(scene.parks.filter(p => p.w > 140 && p.h > 140).length >= 2, 'missing large parks');
        }
      }
    });
  }
}
test('invalid landscape options are rejected', () => {
  assert.throws(() => generateMap(1, 'medium', {feature: 'unknown'}), RangeError);
  assert.throws(() => generateMap(1, 'medium', {parkSize: 'unknown'}), RangeError);
});
