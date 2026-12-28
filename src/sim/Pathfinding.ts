import type { GridSystem } from './GridSystem';
import type { GridPoint } from './types';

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

function keyOf(x: number, y: number): number {
  return y * 100 + x;
}

function manhattan(ax: number, ay: number, bx: number, by: number): number {
  return Math.abs(ax - bx) + Math.abs(ay - by);
}

/**
 * Grid-based A* Pathfinding.
 * Jika target tile tidak walkable (misal ore_deposit), otomatis mencari tile walkable terdekat di sebelahnya.
 */
export function findPath(
  grid: GridSystem,
  startX: number,
  startY: number,
  goalX: number,
  goalY: number
): GridPoint[] {
  const sx = Math.floor(startX);
  const sy = Math.floor(startY);
  let tx = Math.floor(goalX);
  let ty = Math.floor(goalY);

  if (!grid.isWalkable(tx, ty)) {
    let bestAdj: GridPoint | null = null;
    let bestDist = Infinity;
    for (const [dx, dy] of CARDINAL_DIRS) {
      const nx = tx + dx;
      const ny = ty + dy;
      if (grid.isWalkable(nx, ny)) {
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
      const path: GridPoint[] = [];
      let node: AStarNode | null = current;
      while (node && !(node.x === sx && node.y === sy)) {
        path.push({ x: node.x + 0.5, y: node.y + 0.5 });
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
      if (closed.has(nKey) || !grid.isWalkable(nx, ny)) continue;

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
