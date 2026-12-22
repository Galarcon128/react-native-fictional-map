const {test} = require('node:test');
const assert = require('node:assert/strict');
const {normalizeAutoPan} = require('../lib/autoPan');

test('autoPan stops for absent, stationary, negative or nonfinite configurations', () => {
  const stopped = {speed: 0, x: 0, y: 0};
  assert.deepEqual(normalizeAutoPan(), stopped);
  for (const speed of [0, -1, NaN, Infinity, -Infinity]) {
    assert.deepEqual(normalizeAutoPan({speed, direction: {x: 1, y: 1}}), stopped);
  }
  for (const direction of [{x: 0, y: 0}, {x: NaN, y: 1}, {x: 1, y: Infinity}]) {
    assert.deepEqual(normalizeAutoPan({speed: 24, direction}), stopped);
  }
});

test('autoPan keeps camera direction and speed independent of vector magnitude', () => {
  assert.deepEqual(normalizeAutoPan({speed: 24, direction: {x: -8, y: 0}}), {speed: 24, x: -1, y: 0});
  for (const magnitude of [1e-300, 1, 1e300, Number.MAX_VALUE]) {
    const velocity = normalizeAutoPan({speed: 24, direction: {x: magnitude, y: -magnitude}});
    assert.equal(velocity.speed, 24);
    assert(Math.abs(Math.hypot(velocity.x, velocity.y) - 1) < 1e-14);
    assert(velocity.x > 0 && velocity.y < 0);
  }
});
