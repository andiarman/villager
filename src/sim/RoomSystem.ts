import type { GridSystem } from './GridSystem';
import type { RoomInfo, RoomType } from './types';

const MAX_ROOM_TILES = 256;

const CARDINAL_DIRS: readonly [number, number][] = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
];

function isRoomBoundary(grid: GridSystem, x: number, y: number): boolean {
  const tile = grid.getTile(x, y);
  if (!tile) return true;
  return tile.structure === 'wall_wood' || tile.structure === 'door_wood';
}

export class RoomSystem {
  private rooms: RoomInfo[] = [];
  private readonly tileToRoom = new Map<string, RoomInfo>();

  private keyOf(x: number, y: number): string {
    return `${x},${y}`;
  }

  public recompute(grid: GridSystem): void {
    this.rooms = [];
    this.tileToRoom.clear();

    const visited = new Set<string>();
    let nextRoomId = 1;

    for (const startTile of grid.getAllTiles()) {
      if (startTile.structure !== 'floor_wood') continue;
      const startKey = this.keyOf(startTile.x, startTile.y);
      if (visited.has(startKey) || isRoomBoundary(grid, startTile.x, startTile.y)) continue;

      const queue: { x: number; y: number }[] = [{ x: startTile.x, y: startTile.y }];
      visited.add(startKey);
      const regionCoords: { x: number; y: number }[] = [];
      let touchesBorder = false;
      let bedCount = 0;
      let ovenCount = 0;
      let crateCount = 0;
      let smelterCount = 0;
      let anvilCount = 0;

      let head = 0;
      while (head < queue.length) {
        const cur = queue[head++];
        regionCoords.push(cur);

        const tile = grid.getTile(cur.x, cur.y);
        if (tile) {
          if (tile.prop === 'bed') bedCount++;
          else if (tile.prop === 'oven') ovenCount++;
          else if (tile.prop === 'crate') crateCount++;
          else if (tile.prop === 'smelter' || tile.prop === 'blast_furnace') smelterCount++;
          else if (tile.prop === 'anvil') anvilCount++;
        }

        for (const [dx, dy] of CARDINAL_DIRS) {
          const nx = cur.x + dx;
          const ny = cur.y + dy;
          if (!grid.inBounds(nx, ny)) {
            touchesBorder = true;
            continue;
          }
          const nKey = this.keyOf(nx, ny);
          if (visited.has(nKey) || isRoomBoundary(grid, nx, ny)) continue;
          visited.add(nKey);
          queue.push({ x: nx, y: ny });
        }

        if (queue.length > MAX_ROOM_TILES) {
          touchesBorder = true;
          break;
        }
      }

      if (touchesBorder) continue;

      let type: RoomType = 'GENERAL';
      if (smelterCount >= 1 || anvilCount >= 1) type = 'WORKSHOP';
      else if (bedCount >= 1) type = 'BEDROOM';
      else if (ovenCount >= 1) type = 'KITCHEN';
      else if (crateCount >= 3) type = 'STORAGE';

      const room: RoomInfo = {
        id: `room_${nextRoomId++}`,
        type,
        tileCount: regionCoords.length,
        bedCount,
        ovenCount,
        crateCount,
        smelterCount,
        anvilCount,
      };

      this.rooms.push(room);
      for (const c of regionCoords) {
        this.tileToRoom.set(this.keyOf(c.x, c.y), room);
      }
    }
  }

  public getRooms(): readonly RoomInfo[] {
    return this.rooms;
  }

  public getRoomAtTile(x: number, y: number, _width?: number): RoomInfo | null {
    return this.tileToRoom.get(this.keyOf(x, y)) ?? null;
  }

  public getStorageBonusCapacity(): number {
    let bonus = 0;
    for (const r of this.rooms) {
      if (r.type === 'STORAGE') {
        bonus += r.crateCount * 20;
      }
    }
    return bonus;
  }
}
