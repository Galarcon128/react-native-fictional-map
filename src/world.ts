import {generateMap, MAX_TILE_INDEX, normalizeSeed, validateTileCoordinate} from './generator';
import type {Density, GenerateMapOptions, MapScene} from './types';

export const TILE_SIZE = 1024;
export const TILE_CACHE_LIMIT = 25;
export interface WorldTile {x: number; y: number; scene: MapScene}
export interface WorldPacket {
  version: 3;
  worldKey: string;
  tileX: number;
  tileY: number;
  tiles: WorldTile[];
}

/** Instance-local LRU. Evicted tiles regenerate identically, independent of visit order. */
export class MapWorld {
  private readonly cache = new Map<string, MapScene>();
  readonly seed: number;
  constructor(seed: number, readonly density: Density, readonly options: GenerateMapOptions,
    readonly worldKey: string) {
    this.seed = normalizeSeed(seed);
  }
  get cacheSize(): number { return this.cache.size; }
  getTile(x: number, y: number): MapScene {
    validateTileCoordinate(x); validateTileCoordinate(y);
    const key = `${x},${y}`;
    const tile = this.cache.get(key) ?? generateMap(this.seed, this.density, this.options, {x, y});
    if (x !== 0 || y !== 0) { tile.route = []; tile.routeLine = []; }
    this.cache.delete(key);
    this.cache.set(key, tile);
    if (this.cache.size > TILE_CACHE_LIMIT) this.cache.delete(this.cache.keys().next().value!);
    return tile;
  }
  packet(tileX: number, tileY: number): WorldPacket {
    validateTileCoordinate(tileX); validateTileCoordinate(tileY);
    // One extra tile is needed on every side of the visible central tile.
    if (Math.abs(tileX) >= MAX_TILE_INDEX || Math.abs(tileY) >= MAX_TILE_INDEX) {
      throw new RangeError('FictionalMap: viewport is outside the supported world.');
    }
    const tiles: WorldTile[] = [];
    for (let y = tileY - 1; y <= tileY + 1; y++) for (let x = tileX - 1; x <= tileX + 1; x++) {
      tiles.push({x, y, scene: this.getTile(x, y)});
    }
    return {version: 3, worldKey: this.worldKey, tileX, tileY, tiles};
  }
}
