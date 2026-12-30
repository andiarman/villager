import type { GridSystem } from './GridSystem';
import { findPath } from './Pathfinding';
import type { GridPoint } from './types';
import type { WorkerFindPathMsg, WorkerPathResultMsg } from './pathfinding.worker';

const SLIDING_WINDOW_SIZE = 64;
const HALF_WINDOW = SLIDING_WINDOW_SIZE / 2;
const INTERMEDIATE_STEP = 26;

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
    const needsIntermediate =
      Math.abs(gx - sx) >= HALF_WINDOW - 3 || Math.abs(gy - sy) >= HALF_WINDOW - 3;

    let targetX = gx;
    let targetY = gy;
    let isIntermediate = false;

    if (needsIntermediate) {
      const wp = this.findIntermediateWaypoint(grid, sx, sy, gx, gy);
      if (!wp) {
        onResult([], false);
        return;
      }
      targetX = wp.x;
      targetY = wp.y;
      isIntermediate = true;
    }

    if (!this.worker) {
      onResult(findPath(grid, startX, startY, targetX, targetY), isIntermediate);
      return;
    }

    const midX = isIntermediate ? sx : Math.floor((sx + targetX) / 2);
    const midY = isIntermediate ? sy : Math.floor((sy + targetY) / 2);
    const originX = midX - HALF_WINDOW;
    const originY = midY - HALF_WINDOW;

    const walkable = new Uint8Array(SLIDING_WINDOW_SIZE * SLIDING_WINDOW_SIZE);
    for (let ly = 0; ly < SLIDING_WINDOW_SIZE; ly++) {
      const wy = originY + ly;
      for (let lx = 0; lx < SLIDING_WINDOW_SIZE; lx++) {
        const wx = originX + lx;
        walkable[ly * SLIDING_WINDOW_SIZE + lx] = grid.isWalkable(wx, wy) ? 1 : 0;
      }
    }

    const requestId = this.nextRequestId++;
    this.pending.set(requestId, { cb: onResult, isIntermediate });
    const msg: WorkerFindPathMsg = {
      type: 'FIND_PATH',
      requestId,
      originX,
      originY,
      width: SLIDING_WINDOW_SIZE,
      height: SLIDING_WINDOW_SIZE,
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
