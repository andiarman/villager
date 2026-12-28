import {
  GRID_HEIGHT,
  GRID_WIDTH,
  type PropType,
  type ResourceType,
  type StructureType,
  type TerrainType,
  type TileCell,
} from './types';

function mulberry32(seed: number): () => number {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

export class GridSystem {
  public readonly width = GRID_WIDTH;
  public readonly height = GRID_HEIGHT;
  private readonly cells: TileCell[];

  constructor(seed = 2026) {
    this.cells = new Array<TileCell>(this.width * this.height);
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        this.cells[this.index(x, y)] = {
          x,
          y,
          terrain: 'grass',
          structure: 'none',
          resource: 'none',
          prop: 'none',
        };
      }
    }
    this.generateInitialMap(seed);
  }

  private index(x: number, y: number): number {
    return y * this.width + x;
  }

  public inBounds(x: number, y: number): boolean {
    return x >= 0 && x < this.width && y >= 0 && y < this.height;
  }

  public getTile(x: number, y: number): TileCell | null {
    if (!this.inBounds(x, y)) return null;
    return this.cells[this.index(x, y)];
  }

  public getAllTiles(): readonly TileCell[] {
    return this.cells;
  }

  public setTerrain(x: number, y: number, terrain: TerrainType): void {
    const tile = this.getTile(x, y);
    if (tile) tile.terrain = terrain;
  }

  public setStructure(x: number, y: number, structure: StructureType): void {
    const tile = this.getTile(x, y);
    if (tile) tile.structure = structure;
  }

  public setResource(x: number, y: number, resource: ResourceType): void {
    const tile = this.getTile(x, y);
    if (tile) tile.resource = resource;
  }

  public setProp(x: number, y: number, prop: PropType): void {
    const tile = this.getTile(x, y);
    if (!tile) return;
    tile.prop = prop;
    if (prop !== 'bed') {
      tile.bedOwnerId = null;
    } else if (tile.bedOwnerId === undefined) {
      tile.bedOwnerId = null;
    }
  }

  public setBedOwner(x: number, y: number, ownerId: string | null): void {
    const tile = this.getTile(x, y);
    if (tile && tile.prop === 'bed') {
      tile.bedOwnerId = ownerId;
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

  public isWalkable(tileX: number, tileY: number): boolean {
    const tile = this.getTile(tileX, tileY);
    if (!tile) return false;
    if (tile.structure === 'wall_wood') return false;
    if (tile.resource === 'ore_deposit') return false;
    if (
      tile.prop === 'crate' ||
      tile.prop === 'fence' ||
      tile.prop === 'oven' ||
      tile.prop === 'smelter' ||
      tile.prop === 'anvil'
    ) {
      return false;
    }
    return true;
  }

  private generateInitialMap(seed: number): void {
    const rand = mulberry32(seed);

    // 1. Stone plateaus & orange ore deposits
    const plateaus = [
      { cx: 22, cy: 20, rx: 4, ry: 3 },
      { cx: 14, cy: 12, rx: 5, ry: 3 },
      { cx: 48, cy: 42, rx: 4, ry: 4 },
    ];

    for (const p of plateaus) {
      for (let y = p.cy - p.ry; y <= p.cy + p.ry; y++) {
        for (let x = p.cx - p.rx; x <= p.cx + p.rx; x++) {
          if (!this.inBounds(x, y)) continue;
          const dist = Math.hypot((x - p.cx) / p.rx, (y - p.cy) / p.ry);
          if (dist <= 1.05) {
            this.setTerrain(x, y, 'stone');
            if (x === p.cx && y === p.cy) {
              this.setResource(x, y, 'ore_deposit');
            }
          }
        }
      }
    }

    // 2. Starter wooden house near center (x: 24..33, y: 27..33)
    const hx1 = 24;
    const hy1 = 27;
    const hx2 = 33;
    const hy2 = 33;
    for (let y = hy1; y <= hy2; y++) {
      for (let x = hx1; x <= hx2; x++) {
        this.setTerrain(x, y, 'grass');
        this.setResource(x, y, 'none');
        const isBorder = x === hx1 || x === hx2 || y === hy1 || y === hy2;
        const isDoor = y === hy2 && (x === 28 || x === 29);
        if (isBorder && !isDoor) {
          this.setStructure(x, y, 'wall_wood');
        } else if (isDoor) {
          this.setStructure(x, y, 'door_wood');
        } else {
          this.setStructure(x, y, 'floor_wood');
        }
      }
    }

    // Interior beds, crates, oven & starter torch
    this.setProp(26, 31, 'bed');
    this.setProp(29, 31, 'bed');
    this.setProp(31, 31, 'bed');
    this.setProp(25, 28, 'crate');
    this.setProp(26, 28, 'crate');
    this.setProp(32, 28, 'oven');
    this.setProp(27, 34, 'torch');

    // 3. Starter wheat farmland above the house (x: 24..31, y: 22..25)
    for (let y = 22; y <= 25; y++) {
      for (let x = 24; x <= 31; x++) {
        this.setTerrain(x, y, 'grass');
        this.setStructure(x, y, 'farmland');
        this.setResource(x, y, 'wheat');
      }
    }

    // 4. Scatter trees on open grass tiles (keep doorway area clear)
    for (let y = 2; y < this.height - 2; y++) {
      for (let x = 2; x < this.width - 2; x++) {
        const tile = this.getTile(x, y);
        if (!tile || tile.terrain !== 'grass' || tile.structure !== 'none' || tile.resource !== 'none') {
          continue;
        }
        if (x >= 26 && x <= 31 && y >= 34 && y <= 36) continue;
        const roll = rand();
        if (roll < 0.035) {
          this.setResource(x, y, 'tree_large');
        } else if (roll < 0.075) {
          this.setResource(x, y, 'tree_small');
        }
      }
    }

    // Guarantee a couple of trees right near Hana for immediate occlusion testing
    this.setResource(30, 36, 'tree_large');
    this.setResource(26, 36, 'tree_small');
  }
}
