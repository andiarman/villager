import type { OutpostInfo } from './types';

export class OutpostSystem {
  public outposts: OutpostInfo[] = [];
  private nextId = 1;

  public reset(): void {
    this.outposts = [];
    this.nextId = 1;
  }

  public canPlaceOutpost(x: number, y: number): boolean {
    if (Math.hypot(x - 30, y - 30) < 28) return false;
    for (const o of this.outposts) {
      if (Math.hypot(x - o.x, y - o.y) < 24) return false;
    }
    return true;
  }

  public addOutpost(x: number, y: number): OutpostInfo {
    const existing = this.outposts.find((o) => o.x === x && o.y === y);
    if (existing) return existing;

    const dx = x - 30;
    const dy = y - 30;
    const dir =
      Math.abs(dy) >= Math.abs(dx)
        ? dy < 0
          ? 'Utara'
          : 'Selatan'
        : dx > 0
          ? 'Timur'
          : 'Barat';
    const num = this.nextId++;
    const info: OutpostInfo = {
      id: `outpost_${num}`,
      name: `Pos ${dir} #${num}`,
      x,
      y,
      radius: 14,
    };
    this.outposts.push(info);
    return info;
  }

  public removeOutpostAt(x: number, y: number): OutpostInfo | null {
    const idx = this.outposts.findIndex((o) => o.x === x && o.y === y);
    if (idx < 0) return null;
    return this.outposts.splice(idx, 1)[0];
  }

  public getOutpost(id: string | null | undefined): OutpostInfo | undefined {
    if (!id) return undefined;
    return this.outposts.find((o) => o.id === id);
  }

  public isNearOutpost(vx: number, vy: number, radius = 4): boolean {
    for (const o of this.outposts) {
      if (Math.hypot(o.x + 0.5 - vx, o.y + 0.5 - vy) <= radius) {
        return true;
      }
    }
    return false;
  }

  public exportOutposts(): OutpostInfo[] {
    return this.outposts.map((o) => ({ ...o }));
  }

  public importOutposts(saved?: readonly OutpostInfo[]): void {
    this.outposts = saved ? saved.map((o) => ({ ...o })) : [];
    let maxNum = 0;
    for (const o of this.outposts) {
      const m = /^outpost_(\d+)$/.exec(o.id);
      if (m) maxNum = Math.max(maxNum, Number(m[1]));
    }
    this.nextId = maxNum + 1;
  }
}
