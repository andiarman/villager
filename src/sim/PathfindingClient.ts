import type { GridSystem } from './GridSystem';
import { findPath } from './Pathfinding';
import type { GridPoint } from './types';
import type { WorkerFindPathMsg, WorkerPathResultMsg } from './pathfinding.worker';

const SLIDING_WINDOW_SIZE = 64;
const HALF_WINDOW = SLIDING_WINDOW_SIZE / 2;

export class PathfindingClient {
  private worker: Worker | null = null;
  private nextRequestId = 1;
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

  public requestPath(
    grid: GridSystem,
    _gridRevision: number,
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

    const midX = Math.floor((startX + goalX) / 2);
    const midY = Math.floor((startY + goalY) / 2);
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
    this.pending.set(requestId, onResult);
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
      goalX,
      goalY,
    };
    this.worker.postMessage(msg, [walkable.buffer]);
  }

  public destroy(): void {
    this.pending.clear();
    this.worker?.terminate();
    this.worker = null;
  }
}
