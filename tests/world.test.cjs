const {test} = require('node:test');
const assert = require('node:assert/strict');
const {MapWorld, TILE_CACHE_LIMIT} = require('../lib/world.js');
const {generateMap} = require('../lib/generator.js');
const modes = ['river', 'highway', 'none'];
const densities = ['low', 'medium', 'high'];
function boundary(scene, axis, value) {
  const other = axis === 0 ? 1 : 0;
  return scene.roads.filter(r => scene.nodes[r.a][axis] === value && scene.nodes[r.b][axis] === value)
    .map(r => [scene.nodes[r.a][other], scene.nodes[r.b][other], r.major, r.bridge]);
}

test('neighboring world tiles share road geometry, hierarchy, and corridor endpoints, including negative coordinates', () => {
  for (const seed of [0, 1, 7, 42, 100, 0xffffffff]) for (const feature of modes) for (const density of densities) for (const parkSize of ['small', 'large', 'mixed']) {
    for (const [x, y] of [[0, 0], [-1, -1], [0, -2], [7, 6]]) {
      const a = generateMap(seed, density, {feature, parkSize}, {x, y});
      const east = generateMap(seed, density, {feature, parkSize}, {x: x + 1, y});
      const south = generateMap(seed, density, {feature, parkSize}, {x, y: y + 1});
      assert.deepEqual(boundary(a, 0, 1024), boundary(east, 0, 0));
      assert.deepEqual(boundary(a, 1, 1024), boundary(south, 1, 0));
      for (const kind of ['river', 'highway']) {
        if (a[kind].length) assert.equal(a[kind].at(-1)[0], south[kind][0][0]);
      }
      if (x !== 0) { assert.equal(a.river.length, 0); assert.equal(a.highway.length, 0); }
    }
  }
});

test('world cache remains bounded and evicted tiles regenerate identically regardless of visit order', () => {
  const world = new MapWorld(42, 'medium', {feature: 'river', parkSize: 'mixed'}, 'test');
  const origin = JSON.stringify(world.getTile(0, 0));
  const negative = JSON.stringify(world.getTile(-2, -3));
  for (let i = 0; i < 60; i++) {
    const packet = world.packet(i * 2, -i);
    assert.equal(packet.tiles.length, 9);
    assert.equal(new Set(packet.tiles.map(t => `${t.x},${t.y}`)).size, 9);
    assert.ok(world.cacheSize <= TILE_CACHE_LIMIT);
  }
  assert.equal(JSON.stringify(world.getTile(0, 0)), origin);
  assert.equal(JSON.stringify(world.getTile(-2, -3)), negative);
  const other = new MapWorld(42, 'medium', {feature: 'river', parkSize: 'mixed'}, 'different session');
  assert.deepEqual(world.getTile(0, 0), other.getTile(0, 0));
  assert.ok(world.getTile(0, 0).route.length > 1);
  assert.equal(world.getTile(1, 1).route.length, 0);
});

test('high-density packets fit native parsing limits, and independent worlds do not share state', () => {
  for (const feature of modes) {
    const world = new MapWorld(42, 'high', {feature, parkSize: 'mixed'}, 'high');
    assert.ok(Buffer.byteLength(JSON.stringify(world.packet(0, 0))) < 2_000_000);
    const second = new MapWorld(43, 'high', {feature, parkSize: 'mixed'}, 'other');
    assert.notDeepEqual(world.getTile(0, 0), second.getTile(0, 0));
    assert.equal(second.cacheSize, 1);
  }
});

test('coordinate validation rejects malformed events and protects the prefetch border', () => {
  const world = new MapWorld(42, 'low', {}, 'limits');
  for (const value of [NaN, Infinity, -Infinity, 0.5, 1_000_001, -1_000_001]) {
    assert.throws(() => world.getTile(value, 0), RangeError);
  }
  assert.throws(() => world.packet(1_000_000, 0), RangeError);
  assert.throws(() => world.packet(-1_000_000, 0), RangeError);
  assert.equal(world.packet(999_999, -999_999).tiles.length, 9);
});

test('horizontal highways join across columns without repeating in other rows', () => {
  for (const density of ['low', 'medium', 'high']) {
    const world = new MapWorld(42, density, {feature: 'highway', highwayOrientation: 'horizontal', parkSize: 'mixed'}, 'horizontal');
    for (const x of [-2, -1, 0, 1]) {
      const a = world.getTile(x, 0), b = world.getTile(x + 1, 0);
      assert.equal(a.highway.at(-1)[1], b.highway[0][1]);
      assert.equal(a.highway.at(-1)[0], 1024);
      assert.equal(b.highway[0][0], 0);
      assert.equal(world.getTile(x, 1).highway.length, 0);
      assert.ok(a.roads.some(r => r.bridge && a.nodes[r.a][0] === a.nodes[r.b][0]));
    }
  }
});
