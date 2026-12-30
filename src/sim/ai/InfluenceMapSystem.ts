import type { GridSystem } from '../GridSystem';

export interface TrafficHotspot {
  readonly x: number;
  readonly y: number;
  readonly traffic: number;
}

export class InfluenceMapSystem {
  private readonly traffic = new Map<number, number>();

  private packKey(x: number, y: number): number {
    return (x + 512) * 1024 + (y + 512);
  }

  private unpackKey(k: number): { x: number; y: number } {
    const x = Math.floor(k / 1024) - 512;
    const y = (k % 1024) - 512;
    return { x, y };
  }

  public reset(): void {
    this.traffic.clear();
  }

  public recordFootstep(x: number, y: number): void {
    const key = this.packKey(x, y);
    const cur = this.traffic.get(key) ?? 0;
    if (cur < 255) {
      this.traffic.set(key, Math.min(255, cur + 2));
    }
  }

  public decayDaily(): void {
    for (const [key, val] of this.traffic.entries()) {
      const next = Math.floor(val * 0.85);
      if (next <= 2) {
        this.traffic.delete(key);
      } else {
        this.traffic.set(key, next);
      }
    }
  }

  public getHighTrafficTiles(minTraffic = 44, limit = 6): TrafficHotspot[] {
    const out: TrafficHotspot[] = [];
    for (const [key, val] of this.traffic.entries()) {
      if (val >= minTraffic) {
        const { x, y } = this.unpackKey(key);
        out.push({ x, y, traffic: val });
      }
    }
    out.sort((a, b) => b.traffic - a.traffic);
    return out.slice(0, limit);
  }

  /**
   * Scores a residential 4x4 site using modular influence layers:
   * + warmth/hearth proximity (oven/torch), + water proximity, - industrial noise (smelter/blast_furnace)
   */
  public scoreResidentialSite(grid: GridSystem, bx: number, by: number): number {
    let score = 50 - Math.hypot(bx - 30, by - 30) * 0.5;
    for (let dy = -6; dy <= 9; dy++) {
      for (let dx = -6; dx <= 9; dx++) {
        const t = grid.getTile(bx + dx, by + dy);
        if (!t) continue;
        const d = Math.hypot(dx - 1.5, dy - 1.5);
        if (d > 7) continue;
        if (t.prop === 'oven' || t.prop === 'torch') score += (7 - d) * 1.5;
        if (t.prop === 'smelter' || t.prop === 'blast_furnace') score -= (7 - d) * 3.0;
        if (t.terrain === 'water') score += (7 - d) * 0.8;
      }
    }
    return score;
  }

  /**
   * Scores a farmland tile: prefers fertile proximity to water / watermill and clustering.
   */
  public scoreFarmlandSite(grid: GridSystem, x: number, y: number): number {
    let score = 20 - Math.hypot(x - 28, y - 24) * 0.4;
    for (let dy = -3; dy <= 3; dy++) {
      for (let dx = -3; dx <= 3; dx++) {
        const t = grid.getTile(x + dx, y + dy);
        if (!t) continue;
        if (t.terrain === 'water') score += 18;
        if (t.prop === 'watermill') score += 28;
        if (t.structure === 'farmland') score += 4;
      }
    }
    return score;
  }
}
