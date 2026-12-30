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

function computeSlidingWindowAStar(msg: WorkerFindPathMsg): { x: number; y: number }[] {
  const { originX, originY, width, height, walkable } = msg;
  const sx = Math.floor(msg.startX) - originX;
  const sy = Math.floor(msg.startY) - originY;
  let tx = Math.floor(msg.goalX) - originX;
  let ty = Math.floor(msg.goalY) - originY;

  if (sx < 0 || sx >= width || sy < 0 || sy >= height) return [];

  if (!isWalkable(walkable, width, height, tx, ty)) {
    let bestAdj: { x: number; y: number } | null = null;
    let bestDist = Infinity;
    for (const [dx, dy] of CARDINAL_DIRS) {
      const nx = tx + dx;
      const ny = ty + dy;
      if (isWalkable(walkable, width, height, nx, ny)) {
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

  const keyOf = (x: number, y: number): number => y * width + x;
  const open: AStarNode[] = [
    { x: sx, y: sy, g: 0, f: manhattan(sx, sy, tx, ty), parent: null },
  ];
  const closed = new Set<number>();
  const bestG = new Map<number, number>([[keyOf(sx, sy), 0]]);

  let iterations = 0;
  const maxIterations = 2400;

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
    if (closed.has(cKey)) continue;
    closed.add(cKey);

    for (const [dx, dy] of CARDINAL_DIRS) {
      const nx = current.x + dx;
      const ny = current.y + dy;
      const nKey = keyOf(nx, ny);
      if (closed.has(nKey) || !isWalkable(walkable, width, height, nx, ny)) continue;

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

self.onmessage = (e: MessageEvent<WorkerFindPathMsg>) => {
  const msg = e.data;
  if (msg.type === 'FIND_PATH') {
    const path = computeSlidingWindowAStar(msg);
    const res: WorkerPathResultMsg = {
      type: 'PATH_RESULT',
      requestId: msg.requestId,
      path,
    };
    self.postMessage(res);
  }
};
