export interface WorkerGridMsg {
  type: 'SET_GRID';
  width: number;
  height: number;
  walkable: Uint8Array;
}

export interface WorkerFindPathMsg {
  type: 'FIND_PATH';
  requestId: number;
  startX: number;
  startY: number;
  goalX: number;
  goalY: number;
}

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

let gridWidth = 60;
let gridHeight = 60;
let walkableGrid: Uint8Array<ArrayBufferLike> = new Uint8Array(3600);

function isWalkable(x: number, y: number): boolean {
  if (x < 0 || x >= gridWidth || y < 0 || y >= gridHeight) return false;
  return walkableGrid[y * gridWidth + x] === 1;
}

function manhattan(ax: number, ay: number, bx: number, by: number): number {
  return Math.abs(ax - bx) + Math.abs(ay - by);
}

function computeAStar(startX: number, startY: number, goalX: number, goalY: number): { x: number; y: number }[] {
  const sx = Math.floor(startX);
  const sy = Math.floor(startY);
  let tx = Math.floor(goalX);
  let ty = Math.floor(goalY);

  if (!isWalkable(tx, ty)) {
    let bestAdj: { x: number; y: number } | null = null;
    let bestDist = Infinity;
    for (const [dx, dy] of CARDINAL_DIRS) {
      const nx = tx + dx;
      const ny = ty + dy;
      if (isWalkable(nx, ny)) {
        const d = manhattan(sx, sy, nx, ny);
        if (d < bestDist) {
          bestDist = d;
          bestAdj = { x: nx, y: ny };
        }
      }
    }
    if (!bestAdj) return [];
    tx = bestAdj.x;
    ty = bestAdj.y;
  }

  if (sx === tx && sy === ty) return [];

  const open: AStarNode[] = [{ x: sx, y: sy, g: 0, f: manhattan(sx, sy, tx, ty), parent: null }];
  const closed = new Set<number>();
  const bestG = new Map<number, number>([[sy * gridWidth + sx, 0]]);
  let iterations = 0;

  while (open.length > 0 && iterations < 2400) {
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
        path.push({ x: node.x + 0.5, y: node.y + 0.5 });
        node = node.parent;
      }
      path.reverse();
      return path;
    }

    const cKey = current.y * gridWidth + current.x;
    if (closed.has(cKey)) continue;
    closed.add(cKey);

    for (const [dx, dy] of CARDINAL_DIRS) {
      const nx = current.x + dx;
      const ny = current.y + dy;
      const nKey = ny * gridWidth + nx;
      if (closed.has(nKey) || !isWalkable(nx, ny)) continue;
      const tentativeG = current.g + 1;
      const prevG = bestG.get(nKey);
      if (prevG === undefined || tentativeG < prevG) {
        bestG.set(nKey, tentativeG);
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

self.onmessage = (e: MessageEvent<WorkerGridMsg | WorkerFindPathMsg>) => {
  const msg = e.data;
  if (msg.type === 'SET_GRID') {
    gridWidth = msg.width;
    gridHeight = msg.height;
    walkableGrid = msg.walkable;
    return;
  }
  if (msg.type === 'FIND_PATH') {
    const path = computeAStar(msg.startX, msg.startY, msg.goalX, msg.goalY);
    const res: WorkerPathResultMsg = {
      type: 'PATH_RESULT',
      requestId: msg.requestId,
      path,
    };
    self.postMessage(res);
  }
};
