export interface WorkerInitMsg {
  type: 'INIT';
  wasmUrl: string;
}

export interface WorkerFindPathMsg {
  type: 'FIND_PATH';
  requestId: number;
  originX: number;
  originY: number;
  width: number;
  height: number;
  walkable: Uint8Array;
  startX: number;
  startY: number;
  goalX: number;
  goalY: number;
}

export type WorkerInMsg = WorkerInitMsg | WorkerFindPathMsg;

export interface WorkerPathResultMsg {
  type: 'PATH_RESULT';
  requestId: number;
  path: { x: number; y: number }[];
}

interface AStarNode {
  x: number;
  y: number;
  g: number;
  f: number;
  parent: AStarNode | null;
}

const CARDINAL_DIRS: readonly [number, number][] = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
];

const CLUSTER_SIZE = 16;

function manhattan(ax: number, ay: number, bx: number, by: number): number {
  return Math.abs(ax - bx) + Math.abs(ay - by);
}

function isWalkable(
  walkable: Uint8Array,
  w: number,
  h: number,
  x: number,
  y: number
): boolean {
  if (x < 0 || x >= w || y < 0 || y >= h) return false;
  return walkable[y * w + x] === 1;
}

function findNearestWalkable(
  walkable: Uint8Array,
  w: number,
  h: number,
  sx: number,
  sy: number,
  tx: number,
  ty: number
): { x: number; y: number } | null {
  if (isWalkable(walkable, w, h, tx, ty)) return { x: tx, y: ty };
  let bestAdj: { x: number; y: number } | null = null;
  let bestDist = Infinity;
  for (const [dx, dy] of CARDINAL_DIRS) {
    const nx = tx + dx;
    const ny = ty + dy;
    if (isWalkable(walkable, w, h, nx, ny)) {
      const d = manhattan(sx, sy, nx, ny);
      if (d < bestDist) {
        bestDist = d;
        bestAdj = { x: nx, y: ny };
      }
    }
  }
  return bestAdj;
}

interface LembahWasmExports {
  memory: WebAssembly.Memory;
  get_walkable_ptr: () => number;
  get_path_out_ptr: () => number;
  find_path_wasm: (
    width: number,
    height: number,
    sx: number,
    sy: number,
    tx: number,
    ty: number,
    maxIters: number
  ) => number;
}

let wasmExports: LembahWasmExports | null = null;
let wasmInitStarted = false;

function initWasmInWorker(explicitUrl?: string): void {
  if (wasmInitStarted) return;
  wasmInitStarted = true;
  try {
    const wasmUrl =
      explicitUrl ?? new URL('../wasm/lembah_sim.wasm', self.location.href).href;
    fetch(wasmUrl)
      .then((res) => (res.ok ? res.arrayBuffer() : Promise.reject(new Error('WASM fetch failed'))))
      .then((bytes) => WebAssembly.instantiate(bytes))
      .then((inst) => {
        wasmExports = inst.instance.exports as unknown as LembahWasmExports;
      })
      .catch(() => {
        wasmExports = null;
      });
  } catch {
    wasmExports = null;
  }
}

function runLocalAStar(
  walkable: Uint8Array,
  width: number,
  height: number,
  originX: number,
  originY: number,
  sx: number,
  sy: number,
  tx: number,
  ty: number,
  maxIterations = 3600
): { x: number; y: number }[] {
  if (sx < 0 || sx >= width || sy < 0 || sy >= height) return [];
  if (sx === tx && sy === ty) return [];

  // Use zero-allocation Rust WASM A* when loaded
  if (wasmExports && width * height <= 16384) {
    const wPtr = wasmExports.get_walkable_ptr();
    new Uint8Array(wasmExports.memory.buffer, wPtr, width * height).set(walkable);
    const len = wasmExports.find_path_wasm(width, height, sx, sy, tx, ty, maxIterations);
    if (len <= 0) return [];
    const outPtr = wasmExports.get_path_out_ptr();
    const out = new Int16Array(wasmExports.memory.buffer, outPtr, len * 2);
    const path: { x: number; y: number }[] = new Array(len);
    for (let i = 0; i < len; i++) {
      path[i] = {
        x: originX + out[i * 2] + 0.5,
        y: originY + out[i * 2 + 1] + 0.5,
      };
    }
    return path;
  }

  const keyOf = (x: number, y: number): number => y * width + x;
  const open: AStarNode[] = [
    { x: sx, y: sy, g: 0, f: manhattan(sx, sy, tx, ty), parent: null },
  ];
  const closed = new Uint8Array(width * height);
  const bestG = new Int32Array(width * height);
  bestG.fill(0x7fffffff);
  bestG[keyOf(sx, sy)] = 0;

  let iterations = 0;
  while (open.length > 0 && iterations < maxIterations) {
    iterations++;
    let bestIdx = 0;
    for (let i = 1; i < open.length; i++) {
      if (open[i].f < open[bestIdx].f) bestIdx = i;
    }

    const current = open.splice(bestIdx, 1)[0];
    if (current.x === tx && current.y === ty) {
      const path: { x: number; y: number }[] = [];
      let node: AStarNode | null = current;
      while (node && !(node.x === sx && node.y === sy)) {
        path.push({
          x: originX + node.x + 0.5,
          y: originY + node.y + 0.5,
        });
        node = node.parent;
      }
      path.reverse();
      return path;
    }

    const cKey = keyOf(current.x, current.y);
    if (closed[cKey] === 1) continue;
    closed[cKey] = 1;

    for (const [dx, dy] of CARDINAL_DIRS) {
      const nx = current.x + dx;
      const ny = current.y + dy;
      if (nx < 0 || nx >= width || ny < 0 || ny >= height) continue;
      const nKey = keyOf(nx, ny);
      if (closed[nKey] === 1 || walkable[nKey] !== 1) continue;

      const tentativeG = current.g + 1;
      if (tentativeG < bestG[nKey]) {
        bestG[nKey] = tentativeG;
        open.push({
          x: nx,
          y: ny,
          g: tentativeG,
          f: tentativeG + manhattan(nx, ny, tx, ty),
          parent: current,
        });
      }
    }
  }

  return [];
}

/**
 * 2-Level Chunk-Portal HPA* for large cross-chunk grids (> 64x64):
 * Level 1: Finds a sequence of 16x16 cluster portals around rivers/walls.
 * Level 2: Solves local A* from start to the first portal (or goal if nearby).
 */
function computeHierarchicalAStar(msg: WorkerFindPathMsg): { x: number; y: number }[] {
  const { originX, originY, width, height, walkable } = msg;
  const sx = Math.floor(msg.startX) - originX;
  const sy = Math.floor(msg.startY) - originY;
  const rawTx = Math.floor(msg.goalX) - originX;
  const rawTy = Math.floor(msg.goalY) - originY;

  const target = findNearestWalkable(walkable, width, height, sx, sy, rawTx, rawTy);
  if (!target) return [];
  const tx = target.x;
  const ty = target.y;

  if (manhattan(sx, sy, tx, ty) <= 28) {
    return runLocalAStar(walkable, width, height, originX, originY, sx, sy, tx, ty, 3600);
  }

  const cols = Math.ceil(width / CLUSTER_SIZE);
  const rows = Math.ceil(height / CLUSTER_SIZE);

  interface ClusterNode {
    cx: number;
    cy: number;
    portalX: number;
    portalY: number;
    g: number;
    f: number;
    parent: ClusterNode | null;
  }

  const startCx = Math.floor(sx / CLUSTER_SIZE);
  const startCy = Math.floor(sy / CLUSTER_SIZE);
  const goalCx = Math.floor(tx / CLUSTER_SIZE);
  const goalCy = Math.floor(ty / CLUSTER_SIZE);

  if (startCx === goalCx && startCy === goalCy) {
    return runLocalAStar(walkable, width, height, originX, originY, sx, sy, tx, ty, 4000);
  }

  const findBoundaryPortal = (
    cx1: number,
    cy1: number,
    cx2: number,
    cy2: number
  ): { x: number; y: number } | null => {
    const dx = cx2 - cx1;
    const dy = cy2 - cy1;
    if (dx !== 0) {
      const bx = dx > 0 ? cx2 * CLUSTER_SIZE : cx1 * CLUSTER_SIZE;
      const bxPrev = bx - 1;
      if (bx < 0 || bx >= width || bxPrev < 0 || bxPrev >= width) return null;
      const yStart = cy1 * CLUSTER_SIZE;
      const yEnd = Math.min(height, yStart + CLUSTER_SIZE);
      const midY = Math.floor((yStart + yEnd) / 2);
      let bestY = -1;
      let bestDist = Infinity;
      for (let y = yStart; y < yEnd; y++) {
        if (isWalkable(walkable, width, height, bx, y) && isWalkable(walkable, width, height, bxPrev, y)) {
          const d = Math.abs(y - midY);
          if (d < bestDist) {
            bestDist = d;
            bestY = y;
          }
        }
      }
      return bestY >= 0 ? { x: dx > 0 ? bx : bxPrev, y: bestY } : null;
    }

    const by = dy > 0 ? cy2 * CLUSTER_SIZE : cy1 * CLUSTER_SIZE;
    const byPrev = by - 1;
    if (by < 0 || by >= height || byPrev < 0 || byPrev >= height) return null;
    const xStart = cx1 * CLUSTER_SIZE;
    const xEnd = Math.min(width, xStart + CLUSTER_SIZE);
    const midX = Math.floor((xStart + xEnd) / 2);
    let bestX = -1;
    let bestDist = Infinity;
    for (let x = xStart; x < xEnd; x++) {
      if (isWalkable(walkable, width, height, x, by) && isWalkable(walkable, width, height, x, byPrev)) {
        const d = Math.abs(x - midX);
        if (d < bestDist) {
          bestDist = d;
          bestX = x;
        }
      }
    }
    return bestX >= 0 ? { x: bestX, y: dy > 0 ? by : byPrev } : null;
  };

  const open: ClusterNode[] = [
    {
      cx: startCx,
      cy: startCy,
      portalX: sx,
      portalY: sy,
      g: 0,
      f: Math.abs(goalCx - startCx) + Math.abs(goalCy - startCy),
      parent: null,
    },
  ];
  const visited = new Uint8Array(cols * rows);
  let goalCluster: ClusterNode | null = null;

  while (open.length > 0) {
    let bestIdx = 0;
    for (let i = 1; i < open.length; i++) {
      if (open[i].f < open[bestIdx].f) bestIdx = i;
    }
    const cur = open.splice(bestIdx, 1)[0];
    if (cur.cx === goalCx && cur.cy === goalCy) {
      goalCluster = cur;
      break;
    }
    const key = cur.cy * cols + cur.cx;
    if (visited[key] === 1) continue;
    visited[key] = 1;

    for (const [dx, dy] of CARDINAL_DIRS) {
      const ncx = cur.cx + dx;
      const ncy = cur.cy + dy;
      if (ncx < 0 || ncx >= cols || ncy < 0 || ncy >= rows) continue;
      if (visited[ncy * cols + ncx] === 1) continue;
      const portal = findBoundaryPortal(cur.cx, cur.cy, ncx, ncy);
      if (!portal) continue;
      const g = cur.g + 1;
      open.push({
        cx: ncx,
        cy: ncy,
        portalX: portal.x,
        portalY: portal.y,
        g,
        f: g + Math.abs(goalCx - ncx) + Math.abs(goalCy - ncy),
        parent: cur,
      });
    }
  }

  if (!goalCluster) {
    return runLocalAStar(walkable, width, height, originX, originY, sx, sy, tx, ty, 5000);
  }

  const clusterChain: ClusterNode[] = [];
  let node: ClusterNode | null = goalCluster;
  while (node) {
    clusterChain.push(node);
    node = node.parent;
  }
  clusterChain.reverse();

  // Pick a target portal 2 clusters ahead (or final goal if <= 2 clusters away)
  const targetStep = clusterChain.length <= 3 ? null : clusterChain[Math.min(2, clusterChain.length - 1)];
  const subGoalX = targetStep ? targetStep.portalX : tx;
  const subGoalY = targetStep ? targetStep.portalY : ty;

  return runLocalAStar(walkable, width, height, originX, originY, sx, sy, subGoalX, subGoalY, 4800);
}

function computePath(msg: WorkerFindPathMsg): { x: number; y: number }[] {
  if (msg.width > 64 || msg.height > 64) {
    return computeHierarchicalAStar(msg);
  }
  const { originX, originY, width, height, walkable } = msg;
  const sx = Math.floor(msg.startX) - originX;
  const sy = Math.floor(msg.startY) - originY;
  const target = findNearestWalkable(
    walkable,
    width,
    height,
    sx,
    sy,
    Math.floor(msg.goalX) - originX,
    Math.floor(msg.goalY) - originY
  );
  if (!target) return [];
  return runLocalAStar(walkable, width, height, originX, originY, sx, sy, target.x, target.y, 3600);
}

self.onmessage = (e: MessageEvent<WorkerInMsg>) => {
  const msg = e.data;
  if (msg.type === 'INIT') {
    initWasmInWorker(msg.wasmUrl);
    return;
  }
  if (msg.type === 'FIND_PATH') {
    if (!wasmInitStarted) {
      initWasmInWorker();
    }
    const path = computePath(msg);
    const res: WorkerPathResultMsg = {
      type: 'PATH_RESULT',
      requestId: msg.requestId,
      path,
    };
    self.postMessage(res);
  }
};
