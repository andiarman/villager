import { ChunkSystem, worldToChunkCoord, type WorldChunk } from './ChunkSystem';
import {
  CHUNK_SIZE,
  GRID_HEIGHT,
  GRID_WIDTH,
  MAX_CHUNK_COORD,
  MIN_CHUNK_COORD,
  type PropType,
  type ResourceType,
  type SerializedChunk,
  type StructureType,
  type TerrainType,
  type TileCell,
} from './types';

export class GridSystem {
  public readonly width = GRID_WIDTH;
  public readonly height = GRID_HEIGHT;
  public readonly chunkSystem: ChunkSystem;

  constructor(seed = 2026) {
    this.chunkSystem = new ChunkSystem(seed);
  }

  public get seed(): number {
    return this.chunkSystem.worldSeed;
  }

  public resetWithSeed(seed: number): void {
    this.chunkSystem.reset(seed);
  }

  public inBounds(x: number, y: number): boolean {
    const cx = worldToChunkCoord(x);
    const cy = worldToChunkCoord(y);
    return (
      cx >= MIN_CHUNK_COORD &&
      cx <= MAX_CHUNK_COORD &&
      cy >= MIN_CHUNK_COORD &&
      cy <= MAX_CHUNK_COORD
    );
  }

  public getTile(x: number, y: number): TileCell | null {
    const cx = worldToChunkCoord(x);
    const cy = worldToChunkCoord(y);
    const chunk = this.chunkSystem.getOrCreateChunk(cx, cy);
    if (!chunk) return null;
    const lx = ((x % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
    const ly = ((y % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
    return chunk.cells[ly * CHUNK_SIZE + lx];
  }

  private getTileAndChunk(x: number, y: number): { tile: TileCell; chunk: WorldChunk } | null {
    const cx = worldToChunkCoord(x);
    const cy = worldToChunkCoord(y);
    const chunk = this.chunkSystem.getOrCreateChunk(cx, cy);
    if (!chunk) return null;
    const lx = ((x % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
    const ly = ((y % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
    return { tile: chunk.cells[ly * CHUNK_SIZE + lx], chunk };
  }

  /**
   * Returns all tiles across currently loaded chunks.
   */
  public getAllTiles(): readonly TileCell[] {
    const all: TileCell[] = [];
    for (const chunk of this.chunkSystem.getLoadedChunks()) {
      for (const cell of chunk.cells) {
        all.push(cell);
      }
    }
    return all;
  }

  public getDirtyChunks(): SerializedChunk[] {
    return this.chunkSystem.getDirtyChunks();
  }

  public applyDirtyChunks(dirty: readonly SerializedChunk[]): void {
    this.chunkSystem.applyDirtyChunks(dirty);
  }

  private bumpChunkVisualRevision(x: number, y: number, chunk: WorldChunk, affectNeighbors: boolean): void {
    chunk.revision++;
    if (!affectNeighbors) return;
    const lx = ((x % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
    const ly = ((y % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
    if (lx === 0) {
      const n = this.chunkSystem.getChunkIfLoaded(chunk.cx - 1, chunk.cy);
      if (n) n.revision++;
    } else if (lx === CHUNK_SIZE - 1) {
      const n = this.chunkSystem.getChunkIfLoaded(chunk.cx + 1, chunk.cy);
      if (n) n.revision++;
    }
    if (ly === 0) {
      const n = this.chunkSystem.getChunkIfLoaded(chunk.cx, chunk.cy - 1);
      if (n) n.revision++;
    } else if (ly === CHUNK_SIZE - 1) {
      const n = this.chunkSystem.getChunkIfLoaded(chunk.cx, chunk.cy + 1);
      if (n) n.revision++;
    }
  }

  public setTerrain(x: number, y: number, terrain: TerrainType): void {
    const hit = this.getTileAndChunk(x, y);
    if (!hit || hit.tile.terrain === terrain) return;
    hit.tile.terrain = terrain;
    hit.chunk.isDirty = true;
    this.bumpChunkVisualRevision(x, y, hit.chunk, true);
  }

  public setStructure(x: number, y: number, structure: StructureType): void {
    const hit = this.getTileAndChunk(x, y);
    if (!hit || hit.tile.structure === structure) return;
    hit.tile.structure = structure;
    hit.chunk.isDirty = true;
    this.bumpChunkVisualRevision(x, y, hit.chunk, true);
  }

  public setResource(x: number, y: number, resource: ResourceType, resourceAmount?: number): void {
    const hit = this.getTileAndChunk(x, y);
    if (!hit) return;
    if (hit.tile.resource === resource && resourceAmount === undefined) return;
    const visualChanged = hit.tile.resource !== resource;
    hit.tile.resource = resource;
    hit.tile.resourceAmount = resourceAmount;
    hit.chunk.isDirty = true;
    if (visualChanged) {
      this.bumpChunkVisualRevision(x, y, hit.chunk, false);
    }
  }

  public depleteResource(
    x: number,
    y: number,
    amount = 1
  ): { depleted: boolean; remaining: number; resourceType: ResourceType } {
    const hit = this.getTileAndChunk(x, y);
    if (!hit) return { depleted: false, remaining: 0, resourceType: 'none' };
    const rType = hit.tile.resource;
    if (rType !== 'ore_deposit' && rType !== 'cinder_deposit') {
      return { depleted: false, remaining: 0, resourceType: rType };
    }
    const current = hit.tile.resourceAmount ?? (rType === 'cinder_deposit' ? 12 : 20);
    const next = Math.max(0, current - amount);
    hit.tile.resourceAmount = next;
    if (next <= 0) {
      hit.tile.resource = 'none';
      hit.chunk.isDirty = true;
      this.bumpChunkVisualRevision(x, y, hit.chunk, false);
      return { depleted: true, remaining: 0, resourceType: rType };
    }
    hit.chunk.isDirty = true;
    return { depleted: false, remaining: next, resourceType: rType };
  }

  public setProp(x: number, y: number, prop: PropType): void {
    const hit = this.getTileAndChunk(x, y);
    if (!hit) return;
    const visualChanged = hit.tile.prop !== prop;
    hit.tile.prop = prop;
    if (prop !== 'bed') {
      hit.tile.bedOwnerId = null;
    } else if (hit.tile.bedOwnerId === undefined) {
      hit.tile.bedOwnerId = null;
    }
    hit.chunk.isDirty = true;
    if (visualChanged) {
      this.bumpChunkVisualRevision(x, y, hit.chunk, true);
    }
  }

  public setBedOwner(x: number, y: number, ownerId: string | null): void {
    const hit = this.getTileAndChunk(x, y);
    if (hit && hit.tile.prop === 'bed') {
      hit.tile.bedOwnerId = ownerId;
      hit.chunk.isDirty = true;
    }
  }

  /**
   * 4-bit cardinal bitmask for connected wooden walls:
   * 1 = North, 2 = East, 4 = South, 8 = West
   */
  public getWallMask(x: number, y: number): number {
    const isWallOrDoor = (tx: number, ty: number): boolean => {
      const s = this.getTile(tx, ty)?.structure;
      return s === 'wall_wood' || s === 'door_wood';
    };
    let mask = 0;
    if (isWallOrDoor(x, y - 1)) mask |= 1;
    if (isWallOrDoor(x + 1, y)) mask |= 2;
    if (isWallOrDoor(x, y + 1)) mask |= 4;
    if (isWallOrDoor(x - 1, y)) mask |= 8;
    return mask;
  }

  public getFenceMask(x: number, y: number): number {
    let mask = 0;
    if (this.getTile(x, y - 1)?.prop === 'fence') mask |= 1;
    if (this.getTile(x + 1, y)?.prop === 'fence') mask |= 2;
    if (this.getTile(x, y + 1)?.prop === 'fence') mask |= 4;
    if (this.getTile(x - 1, y)?.prop === 'fence') mask |= 8;
    return mask;
  }

  public getRoadMask(x: number, y: number): number {
    let mask = 0;
    if (this.getTile(x, y - 1)?.structure === 'road_stone') mask |= 1;
    if (this.getTile(x + 1, y)?.structure === 'road_stone') mask |= 2;
    if (this.getTile(x, y + 1)?.structure === 'road_stone') mask |= 4;
    if (this.getTile(x - 1, y)?.structure === 'road_stone') mask |= 8;
    return mask;
  }

  public isWalkable(tileX: number, tileY: number): boolean {
    const tile = this.getTile(tileX, tileY);
    if (!tile) return false;
    if (tile.terrain === 'water') {
      return tile.structure === 'bridge_wood';
    }
    if (tile.structure === 'wall_wood') return false;
    if (tile.resource === 'ore_deposit' || tile.resource === 'ancient_ruin') return false;
    if (
      tile.prop === 'crate' ||
      tile.prop === 'fence' ||
      tile.prop === 'oven' ||
      tile.prop === 'smelter' ||
      tile.prop === 'anvil' ||
      tile.prop === 'watchtower'
    ) {
      return false;
    }
    return true;
  }
}
