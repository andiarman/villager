import type { GridSystem } from './GridSystem';
import { findPath } from './Pathfinding';
import type { GridPoint } from './types';
import type { WorkerFindPathMsg, WorkerPathResultMsg } from './pathfinding.worker';

const SLIDING_WINDOW_SIZE = 64;
const HALF_WINDOW = SLIDING_WINDOW_SIZE / 2;
const INTERMEDIATE_STEP = 26;
const HPA_WINDOW_SIZE = 128;
const HPA_HALF_WINDOW = HPA_WINDOW_SIZE / 2;

export class PathfindingClient {
  private worker: Worker | null = null;
  private nextRequestId = 1;
  private readonly pending = new Map<
    number,
    { cb: (path: GridPoint[], isIntermediate: boolean) => void; isIntermediate: boolean }
  >();

  constructor() {
    if (typeof Worker !== 'undefined') {
      try {
        this.worker = new Worker(new URL('./pathfinding.worker.ts', import.meta.url), {
          type: 'module',
        });
        this.worker.onmessage = (e: MessageEvent<WorkerPathResultMsg>) => {
          if (e.data.type === 'PATH_RESULT') {
            const entry = this.pending.get(e.data.requestId);
            if (entry) {
              this.pending.delete(e.data.requestId);
              entry.cb(e.data.path, entry.isIntermediate);
            }
          }
        };
        this.worker.onerror = () => {
          this.worker?.terminate();
          this.worker = null;
        };
      } catch {
        this.worker = null;
      }
    }
  }

  private findIntermediateWaypoint(
    grid: GridSystem,
    startX: number,
    startY: number,
    goalX: number,
    goalY: number
  ): GridPoint | null {
    const sx = Math.floor(startX);
    const sy = Math.floor(startY);
    const dx = goalX - sx;
    const dy = goalY - sy;
    const dist = Math.hypot(dx, dy);
    if (dist <= 1) return null;

    const dirX = dx / dist;
    const dirY = dy / dist;
    const idealX = Math.round(sx + dirX * INTERMEDIATE_STEP);
    const idealY = Math.round(sy + dirY * INTERMEDIATE_STEP);

    if (grid.isWalkable(idealX, idealY)) {
      return { x: idealX, y: idealY };
    }

    let best: GridPoint | null = null;
    let bestGoalDist = Infinity;
    for (let r = 1; r <= 8; r++) {
      for (let oy = -r; oy <= r; oy++) {
        for (let ox = -r; ox <= r; ox++) {
          if (Math.abs(ox) !== r && Math.abs(oy) !== r) continue;
          const cx = idealX + ox;
          const cy = idealY + oy;
          if (
            Math.abs(cx - sx) >= HALF_WINDOW - 1 ||
            Math.abs(cy - sy) >= HALF_WINDOW - 1
          ) {
            continue;
          }
          if (grid.isWalkable(cx, cy)) {
            const gDist = Math.hypot(goalX - cx, goalY - cy);
            if (gDist < bestGoalDist) {
              bestGoalDist = gDist;
              best = { x: cx, y: cy };
            }
          }
        }
      }
      if (best) return best;
    }

    return null;
  }

  public requestPath(
    grid: GridSystem,
    _gridRevision: number,
    startX: number,
    startY: number,
    goalX: number,
    goalY: number,
    onResult: (path: GridPoint[], isIntermediate: boolean) => void
  ): void {
    const sx = Math.floor(startX);
    const sy = Math.floor(startY);
    const gx = Math.floor(goalX);
    const gy = Math.floor(goalY);
    const dx = Math.abs(gx - sx);
    const dy = Math.abs(gy - sy);
    const useHpa = dx >= HALF_WINDOW - 3 || dy >= HALF_WINDOW - 3;

    if (!this.worker) {
      if (useHpa) {
        const wp = this.findIntermediateWaypoint(grid, sx, sy, gx, gy);
        if (!wp) {
          onResult([], false);
          return;
        }
        onResult(findPath(grid, startX, startY, wp.x, wp.y), true);
      } else {
        onResult(findPath(grid, startX, startY, gx, gy), false);
      }
      return;
    }

    const winSize = useHpa ? HPA_WINDOW_SIZE : SLIDING_WINDOW_SIZE;
    const halfWin = useHpa ? HPA_HALF_WINDOW : HALF_WINDOW;
    const needsMultiSegment = dx >= HPA_HALF_WINDOW - 4 || dy >= HPA_HALF_WINDOW - 4;

    let targetX = gx;
    let targetY = gy;
    let isIntermediate = false;

    if (needsMultiSegment) {
      const dist = Math.hypot(gx - sx, gy - sy);
      const step = Math.min(dist, HPA_HALF_WINDOW - 6);
      targetX = Math.round(sx + ((gx - sx) / dist) * step);
      targetY = Math.round(sy + ((gy - sy) / dist) * step);
      isIntermediate = true;
    } else if (useHpa) {
      // HPA* handles multi-cluster routing within 128x128; if > 32 tiles, allow chaining if needed
      isIntermediate = Math.hypot(gx - sx, gy - sy) > 36;
    }

    const midX = isIntermediate ? sx : Math.floor((sx + targetX) / 2);
    const midY = isIntermediate ? sy : Math.floor((sy + targetY) / 2);
    const originX = midX - halfWin;
    const originY = midY - halfWin;

    const walkable = new Uint8Array(winSize * winSize);
    for (let ly = 0; ly < winSize; ly++) {
      const wy = originY + ly;
      for (let lx = 0; lx < winSize; lx++) {
        const wx = originX + lx;
        walkable[ly * winSize + lx] = grid.isWalkable(wx, wy) ? 1 : 0;
      }
    }

    const requestId = this.nextRequestId++;
    this.pending.set(requestId, { cb: onResult, isIntermediate });
    const msg: WorkerFindPathMsg = {
      type: 'FIND_PATH',
      requestId,
      originX,
      originY,
      width: winSize,
      height: winSize,
      walkable,
      startX,
      startY,
      goalX: targetX,
      goalY: targetY,
    };
    this.worker.postMessage(msg, [walkable.buffer]);
  }

  public destroy(): void {
    this.pending.clear();
    this.worker?.terminate();
    this.worker = null;
  }
}
