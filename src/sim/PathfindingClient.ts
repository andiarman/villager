import type { GridSystem } from './GridSystem';
import { findPath } from './Pathfinding';
import type { GridPoint } from './types';
import type { WorkerFindPathMsg, WorkerGridMsg, WorkerPathResultMsg } from './pathfinding.worker';

export class PathfindingClient {
  private worker: Worker | null = null;
  private nextRequestId = 1;
  private lastSyncedRevision = -1;
  private readonly pending = new Map<number, (path: GridPoint[]) => void>();

  constructor() {
    if (typeof Worker !== 'undefined') {
      try {
        this.worker = new Worker(new URL('./pathfinding.worker.ts', import.meta.url), {
          type: 'module',
        });
        this.worker.onmessage = (e: MessageEvent<WorkerPathResultMsg>) => {
          if (e.data.type === 'PATH_RESULT') {
            const cb = this.pending.get(e.data.requestId);
            if (cb) {
              this.pending.delete(e.data.requestId);
              cb(e.data.path);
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

  public syncGridIfNeeded(grid: GridSystem, gridRevision: number): void {
    if (!this.worker || this.lastSyncedRevision === gridRevision) return;
    this.lastSyncedRevision = gridRevision;

    const w = grid.width;
    const h = grid.height;
    const walkable = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        walkable[y * w + x] = grid.isWalkable(x, y) ? 1 : 0;
      }
    }
    const msg: WorkerGridMsg = { type: 'SET_GRID', width: w, height: h, walkable };
    this.worker.postMessage(msg, [walkable.buffer]);
  }

  public requestPath(
    grid: GridSystem,
    gridRevision: number,
    startX: number,
    startY: number,
    goalX: number,
    goalY: number,
    onResult: (path: GridPoint[]) => void
  ): void {
    if (!this.worker) {
      onResult(findPath(grid, startX, startY, goalX, goalY));
      return;
    }

    this.syncGridIfNeeded(grid, gridRevision);
    const requestId = this.nextRequestId++;
    this.pending.set(requestId, onResult);
    const msg: WorkerFindPathMsg = {
      type: 'FIND_PATH',
      requestId,
      startX,
      startY,
      goalX,
      goalY,
    };
    this.worker.postMessage(msg);
  }

  public destroy(): void {
    this.pending.clear();
    this.worker?.terminate();
    this.worker = null;
  }
}
