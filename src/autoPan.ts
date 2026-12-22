import type {AutoPan} from './types';

/** Convert the public camera vector into finite unit screen velocities. */
export function normalizeAutoPan(autoPan?: AutoPan): {speed: number; x: number; y: number} {
  if (!autoPan || !Number.isFinite(autoPan.speed) || autoPan.speed <= 0) return {speed: 0, x: 0, y: 0};
  const {x, y} = autoPan.direction;
  // Scale first so even large finite vectors normalize without overflow.
  const max = Math.max(Math.abs(x), Math.abs(y));
  if (!Number.isFinite(max) || max === 0) return {speed: 0, x: 0, y: 0};
  const length = Math.hypot(x / max, y / max);
  return {speed: autoPan.speed, x: (x / max) / length, y: (y / max) / length};
}
