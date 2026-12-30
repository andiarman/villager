import { computeTribeHomeTiles } from './TribeSystem';
import {
  CHUNK_SIZE,
  MAX_CHUNK_COORD,
  MIN_CHUNK_COORD,
  type BiomeType,
  type SerializedChunk,
  type TileCell,
} from './types';

export interface WorldChunk {
  readonly cx: number;
  readonly cy: number;
  readonly key: string;
  readonly biome: BiomeType;
  readonly cells: TileCell[];
  isDirty: boolean;
  revision: number;
}

function hash2D(x: number, y: number, seed: number): number {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
  h = (h ^ (h >>> 13)) >>> 0;
  h = Math.imul(h, 1274126177) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function smoothstep(t: number): number {
  return t * t * (3 - 2 * t);
}

/**
 * Pure TypeScript 2D Value Noise returning [0, 1].
 */
export function valueNoise2D(x: number, y: number, seed: number): number {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const x1 = x0 + 1;
  const y1 = y0 + 1;

  const sx = smoothstep(x - x0);
  const sy = smoothstep(y - y0);

  const n00 = hash2D(x0, y0, seed);
  const n10 = hash2D(x1, y0, seed);
  const n01 = hash2D(x0, y1, seed);
  const n11 = hash2D(x1, y1, seed);

  const ix0 = n00 + (n10 - n00) * sx;
  const ix1 = n01 + (n11 - n01) * sx;
  return ix0 + (ix1 - ix0) * sy;
}

export function chunkKey(cx: number, cy: number): string {
  return `${cx},${cy}`;
}

export function worldToChunkCoord(coord: number): number {
  return Math.floor(coord / CHUNK_SIZE);
}

export function getWorldZone(x: number, y: number): 1 | 2 | 3 {
  const dist = Math.hypot(x - 30, y - 30);
  if (dist <= 45) return 1;
  if (dist <= 110) return 2;
  return 3;
}

export function isStarterChunk(cx: number, cy: number): boolean {
  return cx >= 0 && cx <= 3 && cy >= 0 && cy <= 3;
}

export class ChunkSystem {
  public worldSeed: number;
  private readonly chunks = new Map<string, WorldChunk>();

  constructor(seed = 2026) {
    this.worldSeed = seed;
    // Pre-generate starter 4x4 chunks (0..63, 0..63)
    for (let cy = 0; cy <= 3; cy++) {
      for (let cx = 0; cx <= 3; cx++) {
        this.getOrCreateChunk(cx, cy);
      }
    }
  }

  public reset(seed: number): void {
    this.worldSeed = seed;
    this.chunks.clear();
    for (let cy = 0; cy <= 3; cy++) {
      for (let cx = 0; cx <= 3; cx++) {
        this.getOrCreateChunk(cx, cy);
      }
    }
  }

  public inChunkBounds(cx: number, cy: number): boolean {
    return (
      cx >= MIN_CHUNK_COORD &&
      cx <= MAX_CHUNK_COORD &&
      cy >= MIN_CHUNK_COORD &&
      cy <= MAX_CHUNK_COORD
    );
  }

  public getChunkIfLoaded(cx: number, cy: number): WorldChunk | null {
    return this.chunks.get(chunkKey(cx, cy)) ?? null;
  }

  public getOrCreateChunk(cx: number, cy: number): WorldChunk | null {
    if (!this.inChunkBounds(cx, cy)) return null;
    const key = chunkKey(cx, cy);
    const existing = this.chunks.get(key);
    if (existing) return existing;

    const chunk = this.generateChunk(cx, cy, key);
    this.chunks.set(key, chunk);
    return chunk;
  }

  public getLoadedChunks(): IterableIterator<WorldChunk> {
    return this.chunks.values();
  }

  public getDirtyChunks(): SerializedChunk[] {
    const out: SerializedChunk[] = [];
    for (const chunk of this.chunks.values()) {
      if (chunk.isDirty) {
        out.push({
          cx: chunk.cx,
          cy: chunk.cy,
          cells: chunk.cells.map((c) => ({ ...c })),
        });
      }
    }
    return out;
  }

  public applyDirtyChunks(dirty: readonly SerializedChunk[]): void {
    for (const sc of dirty) {
      const chunk = this.getOrCreateChunk(sc.cx, sc.cy);
      if (!chunk) continue;
      for (let i = 0; i < sc.cells.length && i < chunk.cells.length; i++) {
        const src = sc.cells[i];
        const dst = chunk.cells[i];
        dst.terrain = src.terrain;
        dst.structure = src.structure;
        dst.resource = src.resource;
        dst.prop = src.prop;
        dst.resourceAmount = src.resourceAmount;
        dst.bedOwnerId = src.bedOwnerId ?? null;
        dst.tribeOwnerId = src.tribeOwnerId ?? null;
      }
      chunk.isDirty = true;
      chunk.revision++;
    }
  }

  private determineBiome(cx: number, cy: number): BiomeType {
    if (isStarterChunk(cx, cy)) return 'MEADOW';
    const homes = computeTribeHomeTiles(this.worldSeed);
    for (const h of Object.values(homes)) {
      if (worldToChunkCoord(h.x) === cx && worldToChunkCoord(h.y) === cy) {
        if (h === homes.rimba) return 'DEEP_FOREST';
        if (h === homes.penempa) return 'HIGHLANDS';
        return 'RIVERLANDS';
      }
    }
    const n = valueNoise2D(cx * 0.35 + 10.5, cy * 0.35 - 7.2, this.worldSeed);
    if (n > 0.65) return 'HIGHLANDS';
    if (n >= 0.36 && n <= 0.48) return 'RIVERLANDS';
    if (n < 0.36) return 'DEEP_FOREST';
    return 'MEADOW';
  }

  private generateChunk(cx: number, cy: number, key: string): WorldChunk {
    const biome = this.determineBiome(cx, cy);
    const cells = new Array<TileCell>(CHUNK_SIZE * CHUNK_SIZE);
    const baseX = cx * CHUNK_SIZE;
    const baseY = cy * CHUNK_SIZE;

    for (let ly = 0; ly < CHUNK_SIZE; ly++) {
      for (let lx = 0; lx < CHUNK_SIZE; lx++) {
        const wx = baseX + lx;
        const wy = baseY + ly;
        cells[ly * CHUNK_SIZE + lx] = {
          x: wx,
          y: wy,
          terrain: 'grass',
          structure: 'none',
          resource: 'none',
          prop: 'none',
        };
      }
    }

    if (isStarterChunk(cx, cy)) {
      this.populateStarterArea(cells, baseX, baseY);
    } else {
      this.populateProceduralBiome(cells, biome, baseX, baseY);
    }

    return {
      cx,
      cy,
      key,
      biome,
      cells,
      isDirty: false,
      revision: 0,
    };
  }

  private populateProceduralBiome(
    cells: TileCell[],
    biome: BiomeType,
    baseX: number,
    baseY: number
  ): void {
    for (let ly = 0; ly < CHUNK_SIZE; ly++) {
      for (let lx = 0; lx < CHUNK_SIZE; lx++) {
        const wx = baseX + lx;
        const wy = baseY + ly;
        const cell = cells[ly * CHUNK_SIZE + lx];

        const elev = valueNoise2D(wx * 0.12, wy * 0.12, this.worldSeed + 101);
        const detail = hash2D(wx, wy, this.worldSeed + 303);

        if (biome === 'RIVERLANDS') {
          const ridge = Math.abs(valueNoise2D(wx * 0.055 + 4.1, wy * 0.055 - 2.7, this.worldSeed + 505) - 0.5);
          if (ridge < 0.11) {
            cell.terrain = 'water';
          } else if (detail < 0.03) {
            cell.resource = 'tree_small';
          }
        } else if (biome === 'HIGHLANDS') {
          if (elev > 0.44) {
            cell.terrain = 'stone';
            if (detail < 0.025) {
              cell.resource = 'ore_deposit';
              cell.resourceAmount = 15 + Math.floor(hash2D(wx, wy, this.worldSeed + 41) * 16);
            } else if (getWorldZone(wx, wy) === 3 && detail < 0.036) {
              cell.resource = 'cinder_deposit';
              cell.resourceAmount = 8 + Math.floor(hash2D(wx, wy, this.worldSeed + 42) * 9);
            }
          } else if (detail < 0.04) {
            cell.resource = 'tree_small';
          }
        } else if (biome === 'DEEP_FOREST') {
          if (detail < 0.11) {
            cell.resource = 'tree_large';
          } else if (detail < 0.21) {
            cell.resource = 'tree_small';
          } else if (detail < 0.245) {
            cell.resource = 'berry_bush';
          }
        } else {
          // MEADOW
          if (elev > 0.78) {
            cell.terrain = 'stone';
            if (detail < 0.02) {
              cell.resource = 'ore_deposit';
              cell.resourceAmount = 15 + Math.floor(hash2D(wx, wy, this.worldSeed + 41) * 16);
            }
          } else if (detail < 0.035) {
            cell.resource = 'tree_large';
          } else if (detail < 0.075) {
            cell.resource = 'tree_small';
          }
        }
      }
    }

    const cx = worldToChunkCoord(baseX);
    const cy = worldToChunkCoord(baseY);

    // Clear flat walkable 3x3 pad around any tribe settlement in this chunk
    const homes = computeTribeHomeTiles(this.worldSeed);
    for (const h of Object.values(homes)) {
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const tx = h.x + dx;
          const ty = h.y + dy;
          if (worldToChunkCoord(tx) === cx && worldToChunkCoord(ty) === cy) {
            const lx = ((tx % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
            const ly = ((ty % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
            const c = cells[ly * CHUNK_SIZE + lx];
            if (c) {
              if (c.terrain === 'water') c.terrain = 'grass';
              c.resource = 'none';
              c.prop = 'none';
            }
          }
        }
      }
    }

    // Rare Ancient Ruin POI (~12% chance per chunk outside 24 tiles of starter center)
    const centerDist = Math.hypot(baseX + 8 - 28, baseY + 8 - 30);
    if (centerDist > 24 && hash2D(cx, cy, this.worldSeed + 909) < 0.13) {
      const rx = 4 + Math.floor(hash2D(cx, cy, this.worldSeed + 911) * 8);
      const ry = 4 + Math.floor(hash2D(cx, cy, this.worldSeed + 913) * 8);
      const target = cells[ry * CHUNK_SIZE + rx];
      if (target && target.terrain !== 'water') {
        target.resource = 'ancient_ruin';
      }
    }
  }

  private populateStarterArea(cells: TileCell[], baseX: number, baseY: number): void {
    const plateaus = [
      { cx: 22, cy: 20, rx: 4, ry: 3 },
      { cx: 14, cy: 12, rx: 5, ry: 3 },
      { cx: 48, cy: 42, rx: 4, ry: 4 },
    ];

    for (let ly = 0; ly < CHUNK_SIZE; ly++) {
      for (let lx = 0; lx < CHUNK_SIZE; lx++) {
        const x = baseX + lx;
        const y = baseY + ly;
        const cell = cells[ly * CHUNK_SIZE + lx];

        // 1. Stone plateaus & ore
        for (const p of plateaus) {
          const dist = Math.hypot((x - p.cx) / p.rx, (y - p.cy) / p.ry);
          if (dist <= 1.05) {
            cell.terrain = 'stone';
            if (x === p.cx && y === p.cy) {
              cell.resource = 'ore_deposit';
              cell.resourceAmount = 18 + Math.floor(hash2D(x, y, this.worldSeed + 41) * 13);
            }
          }
        }

        // 2. Starter wooden house (x: 24..33, y: 27..33)
        if (x >= 24 && x <= 33 && y >= 27 && y <= 33) {
          cell.terrain = 'grass';
          cell.resource = 'none';
          const isBorder = x === 24 || x === 33 || y === 27 || y === 33;
          const isDoor = y === 33 && (x === 28 || x === 29);
          if (isBorder && !isDoor) {
            cell.structure = 'wall_wood';
          } else if (isDoor) {
            cell.structure = 'door_wood';
          } else {
            cell.structure = 'floor_wood';
          }
        }

        // Interior beds, crates, oven & starter torch
        if (y === 31 && (x === 26 || x === 29 || x === 31)) {
          cell.prop = 'bed';
          cell.bedOwnerId = null;
        } else if (y === 28 && (x === 25 || x === 26)) {
          cell.prop = 'crate';
        } else if (x === 32 && y === 28) {
          cell.prop = 'oven';
        } else if (x === 27 && y === 34) {
          cell.prop = 'torch';
        }

        // 3. Starter wheat farmland (x: 24..31, y: 22..25)
        if (x >= 24 && x <= 31 && y >= 22 && y <= 25) {
          cell.terrain = 'grass';
          cell.structure = 'farmland';
          cell.resource = 'wheat';
        }

        // 4. Scatter trees on open starter grass (keep doorway & merchant road clear)
        if (
          x >= 2 &&
          x <= 57 &&
          y >= 2 &&
          y <= 57 &&
          cell.terrain === 'grass' &&
          cell.structure === 'none' &&
          cell.resource === 'none' &&
          cell.prop === 'none'
        ) {
          if (x >= 26 && x <= 31 && y >= 34 && y <= 36) continue;
          if (x >= 35 && x <= 59 && y >= 33 && y <= 35) continue;
          const roll = hash2D(x, y, this.worldSeed + 777);
          if (roll < 0.035) {
            cell.resource = 'tree_large';
          } else if (roll < 0.075) {
            cell.resource = 'tree_small';
          }
        }
      }
    }
  }
}
