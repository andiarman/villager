import { chunkKey, worldToChunkCoord } from './ChunkSystem';
import { CHUNK_SIZE, MAX_CHUNK_COORD, MIN_CHUNK_COORD } from './types';

export interface SerializedFogChunk {
  readonly key: string;
  readonly bits: string;
}

export class FogOfWarSystem {
  private readonly chunks = new Map<string, Uint8Array>();
  public allRevealed = false;
  public revision = 1;

  public reset(): void {
    this.chunks.clear();
    this.allRevealed = false;
    this.revision++;
  }

  public isExplored(x: number, y: number): boolean {
    if (this.allRevealed) return true;
    const cx = worldToChunkCoord(x);
    const cy = worldToChunkCoord(y);
    if (
      cx < MIN_CHUNK_COORD ||
      cx > MAX_CHUNK_COORD ||
      cy < MIN_CHUNK_COORD ||
      cy > MAX_CHUNK_COORD
    ) {
      return false;
    }
    const buf = this.chunks.get(chunkKey(cx, cy));
    if (!buf) return false;
    const lx = ((x % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
    const ly = ((y % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
    return buf[ly * CHUNK_SIZE + lx] === 1;
  }

  public revealRadius(centerX: number, centerY: number, radius: number): boolean {
    if (this.allRevealed) return false;
    const rCeil = Math.ceil(radius);
    const rSq = radius * radius;
    const minX = Math.floor(centerX) - rCeil;
    const maxX = Math.floor(centerX) + rCeil;
    const minY = Math.floor(centerY) - rCeil;
    const maxY = Math.floor(centerY) + rCeil;

    let changed = false;
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const dx = x + 0.5 - centerX;
        const dy = y + 0.5 - centerY;
        if (dx * dx + dy * dy > rSq) continue;

        const cx = worldToChunkCoord(x);
        const cy = worldToChunkCoord(y);
        if (
          cx < MIN_CHUNK_COORD ||
          cx > MAX_CHUNK_COORD ||
          cy < MIN_CHUNK_COORD ||
          cy > MAX_CHUNK_COORD
        ) {
          continue;
        }
        const key = chunkKey(cx, cy);
        let buf = this.chunks.get(key);
        if (!buf) {
          buf = new Uint8Array(CHUNK_SIZE * CHUNK_SIZE);
          this.chunks.set(key, buf);
        }
        const lx = ((x % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
        const ly = ((y % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
        const idx = ly * CHUNK_SIZE + lx;
        if (buf[idx] === 0) {
          buf[idx] = 1;
          changed = true;
        }
      }
    }

    if (changed) {
      this.revision++;
    }
    return changed;
  }

  public revealAll(): void {
    this.allRevealed = true;
    this.revision++;
  }

  public exportFog(): SerializedFogChunk[] {
    const out: SerializedFogChunk[] = [];
    for (const [key, buf] of this.chunks.entries()) {
      let hex = '';
      let anySet = false;
      for (let i = 0; i < buf.length; i += 4) {
        const nibble =
          (buf[i] << 3) | (buf[i + 1] << 2) | (buf[i + 2] << 1) | buf[i + 3];
        if (nibble !== 0) anySet = true;
        hex += nibble.toString(16);
      }
      if (anySet) {
        out.push({ key, bits: hex });
      }
    }
    return out;
  }

  public importFog(data: readonly SerializedFogChunk[], allRevealed = false): void {
    this.chunks.clear();
    this.allRevealed = allRevealed;
    for (const entry of data) {
      const buf = new Uint8Array(CHUNK_SIZE * CHUNK_SIZE);
      for (let i = 0; i < entry.bits.length && i * 4 < buf.length; i++) {
        const nibble = Number.parseInt(entry.bits[i], 16) || 0;
        buf[i * 4] = (nibble >> 3) & 1;
        buf[i * 4 + 1] = (nibble >> 2) & 1;
        buf[i * 4 + 2] = (nibble >> 1) & 1;
        buf[i * 4 + 3] = nibble & 1;
      }
      this.chunks.set(entry.key, buf);
    }
    this.revision++;
  }
}
