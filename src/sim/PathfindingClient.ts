import type { GridSystem } from './GridSystem';
import { findPath } from './Pathfinding';
import type { GridPoint } from './types';
import type { WorkerInMsg, WorkerPathResultMsg } from './pathfinding.worker';

const SLIDING_WINDOW_SIZE = 64;
const HALF_WINDOW = SLIDING_WINDOW_SIZE / 2;
const HPA_WINDOW_SIZE = 128;
const HPA_HALF_WINDOW = HPA_WINDOW_SIZE / 2;
/** Segment length used by the synchronous fallback (fits inside a 64x64 A* window). */
const FALLBACK_SEGMENT_STEP = 26;
/** Segment length for multi-segment HPA* journeys (fits inside a 128x128 window with margin). */
const HPA_SEGMENT_STEP = HPA_HALF_WINDOW - 6;

type PathCallback = (path: GridPoint[], isIntermediate: boolean) => void;

interface PendingRequest {
  readonly cb: PathCallback;
  readonly isIntermediate: boolean;
  readonly grid: GridSystem;
  readonly startX: number;
  readonly startY: number;
  readonly goalX: number;
  readonly goalY: number;
}

export class PathfindingClient {
  private worker: Worker | null = null;
  private nextRequestId = 1;
  private readonly pending = new Map<number, PendingRequest>();

  constructor() {
    if (typeof Worker === 'undefined') return;
    try {
      this.worker = new Worker(new URL('./pathfinding.worker.ts', import.meta.url), {
        type: 'module',
      });
      this.worker.onmessage = (e: MessageEvent<WorkerPathResultMsg>) => {
        if (e.data.type !== 'PATH_RESULT') return;
        const entry = this.pending.get(e.data.requestId);
        if (!entry) return;
        this.pending.delete(e.data.requestId);
        entry.cb(e.data.path, entry.isIntermediate);
      };
      this.worker.onerror = () => {
        this.failoverToSync();
      };
      // Resolve the WASM binary from the Vite base so it works on localhost and on the
      // GitHub Pages subpath (/villager/) alike.
      const base = import.meta.env.BASE_URL || './';
      const wasmUrl = new URL(`${base}wasm/lembah_sim.wasm`, window.location.href).href;
      const init: WorkerInMsg = { type: 'INIT', wasmUrl };
      this.worker.postMessage(init);
    } catch {
      this.worker = null;
    }
  }

  /**
   * If the worker dies, every agent still waiting on it would stay frozen forever
   * (isWaitingPath = true). Resolve all pending requests synchronously instead.
   */
  private failoverToSync(): void {
    this.worker?.terminate();
    this.worker = null;
    const entries = Array.from(this.pending.values());
    this.pending.clear();
    for (const req of entries) {
      req.cb(findPath(req.grid, req.startX, req.startY, req.goalX, req.goalY), req.isIntermediate);
    }
  }

  /**
   * Picks a walkable intermediate tile roughly `step` tiles toward the goal, searching
   * outward in rings so the waypoint never lands in water, rock, or walls.
   */
  private findIntermediateWaypoint(
    grid: GridSystem,
    sx: number,
    sy: number,
    goalX: number,
    goalY: number,
    step: number,
    halfWindow: number
  ): GridPoint | null {
    const dx = goalX - sx;
    const dy = goalY - sy;
    const dist = Math.hypot(dx, dy);
    if (dist <= 1) return null;

    const reach = Math.min(dist, step);
    const idealX = Math.round(sx + (dx / dist) * reach);
    const idealY = Math.round(sy + (dy / dist) * reach);
    if (grid.isWalkable(idealX, idealY)) {
      return { x: idealX, y: idealY };
    }

    for (let r = 1; r <= 12; r++) {
      let best: GridPoint | null = null;
      let bestGoalDist = Infinity;
      for (let oy = -r; oy <= r; oy++) {
        for (let ox = -r; ox <= r; ox++) {
          if (Math.abs(ox) !== r && Math.abs(oy) !== r) continue;
          const cx = idealX + ox;
          const cy = idealY + oy;
          if (Math.abs(cx - sx) >= halfWindow - 1 || Math.abs(cy - sy) >= halfWindow - 1) continue;
          if (!grid.isWalkable(cx, cy)) continue;
          const gDist = Math.hypot(goalX - cx, goalY - cy);
          if (gDist < bestGoalDist) {
            bestGoalDist = gDist;
            best = { x: cx, y: cy };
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
    onResult: PathCallback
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
        const wp = this.findIntermediateWaypoint(grid, sx, sy, gx, gy, FALLBACK_SEGMENT_STEP, HALF_WINDOW);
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
      const wp = this.findIntermediateWaypoint(grid, sx, sy, gx, gy, HPA_SEGMENT_STEP, HPA_HALF_WINDOW);
      if (!wp) {
        onResult([], false);
        return;
      }
      targetX = wp.x;
      targetY = wp.y;
      isIntermediate = true;
    } else if (useHpa) {
      // HPA* may stop at a cluster portal for longer in-window trips; mark so the agent re-plans.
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
        walkable[ly * winSize + lx] = grid.isWalkable(originX + lx, wy) ? 1 : 0;
      }
    }

    const requestId = this.nextRequestId++;
    this.pending.set(requestId, {
      cb: onResult,
      isIntermediate,
      grid,
      startX,
      startY,
      goalX: targetX,
      goalY: targetY,
    });
    const msg: WorkerInMsg = {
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
    // `walkable` is transferred (detached) here and never touched again on this thread.
    this.worker.postMessage(msg, [walkable.buffer]);
  }

  public destroy(): void {
    this.pending.clear();
    this.worker?.terminate();
    this.worker = null;
  }
}
