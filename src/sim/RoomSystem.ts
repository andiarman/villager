import type { GridSystem } from './GridSystem';
import type { RoomInfo, RoomType } from './types';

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
  private readonly tileToRoom = new Map<number, RoomInfo>();

  private keyOf(x: number, y: number, width: number): number {
    return y * width + x;
  }

  public recompute(grid: GridSystem): void {
    this.rooms = [];
    this.tileToRoom.clear();

    const w = grid.width;
    const h = grid.height;
    const visited = new Uint8Array(w * h);
    let nextRoomId = 1;

    for (let startY = 1; startY < h - 1; startY++) {
      for (let startX = 1; startX < w - 1; startX++) {
        const startIdx = this.keyOf(startX, startY, w);
        if (visited[startIdx] || isRoomBoundary(grid, startX, startY)) continue;

        // Only evaluate flood-fill starting on floor_wood or enclosed pockets
        const startTile = grid.getTile(startX, startY);
        if (!startTile || startTile.structure !== 'floor_wood') continue;

        const queue: number[] = [startIdx];
        visited[startIdx] = 1;
        const regionKeys: number[] = [];
        let touchesBorder = false;
        let bedCount = 0;
        let ovenCount = 0;
        let crateCount = 0;
        let smelterCount = 0;
        let anvilCount = 0;

        let head = 0;
        while (head < queue.length) {
          const cur = queue[head++];
          regionKeys.push(cur);

          const cx = cur % w;
          const cy = Math.floor(cur / w);
          if (cx === 0 || cx === w - 1 || cy === 0 || cy === h - 1) {
            touchesBorder = true;
          }

          const tile = grid.getTile(cx, cy);
          if (tile) {
            if (tile.prop === 'bed') bedCount++;
            else if (tile.prop === 'oven') ovenCount++;
            else if (tile.prop === 'crate') crateCount++;
            else if (tile.prop === 'smelter') smelterCount++;
            else if (tile.prop === 'anvil') anvilCount++;
          }

          for (const [dx, dy] of CARDINAL_DIRS) {
            const nx = cx + dx;
            const ny = cy + dy;
            if (!grid.inBounds(nx, ny)) {
              touchesBorder = true;
              continue;
            }
            const nIdx = this.keyOf(nx, ny, w);
            if (visited[nIdx] || isRoomBoundary(grid, nx, ny)) continue;
            visited[nIdx] = 1;
            queue.push(nIdx);
          }

          // Safety cap: if region is huge, it's outdoor open space
          if (queue.length > 400) {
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
          tileCount: regionKeys.length,
          bedCount,
          ovenCount,
          crateCount,
          smelterCount,
          anvilCount,
        };

        this.rooms.push(room);
        for (const k of regionKeys) {
          this.tileToRoom.set(k, room);
        }
      }
    }
  }

  public getRooms(): readonly RoomInfo[] {
    return this.rooms;
  }

  public getRoomAtTile(x: number, y: number, width: number): RoomInfo | null {
    return this.tileToRoom.get(this.keyOf(x, y, width)) ?? null;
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
