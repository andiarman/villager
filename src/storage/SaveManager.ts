import type { SeasonType, SerializedSimState } from '../sim/types';

export type SaveSlotId = 'autosave' | 'slot_1' | 'slot_2' | 'slot_3';

export interface SaveSlotMeta {
  slotId: SaveSlotId;
  year: number;
  season: SeasonType;
  dayOfSeason: number;
  tier: number;
  villagerCount: number;
  savedAt: number;
}

interface StoredSaveRecord {
  slotId: SaveSlotId;
  meta: SaveSlotMeta;
  compressed: boolean;
  payload: ArrayBuffer | string;
}

export interface TimelapseFrame {
  id?: number;
  dayLabel: string;
  dataUrl: string;
  createdAt: number;
}

const DB_NAME = 'colony_sim_60x60_db';
const DB_VERSION = 1;
const STORE_SAVES = 'saves';
const STORE_TIMELAPSE = 'timelapse';
const LEGACY_LOCALSTORAGE_KEY = 'colony_sim_60x60_save_v1';
const MAX_TIMELAPSE_FRAMES = 60;
const SEASONS_MAP: readonly SeasonType[] = ['SPRING', 'SUMMER', 'AUTUMN', 'WINTER'];

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_SAVES)) {
        db.createObjectStore(STORE_SAVES, { keyPath: 'slotId' });
      }
      if (!db.objectStoreNames.contains(STORE_TIMELAPSE)) {
        db.createObjectStore(STORE_TIMELAPSE, { keyPath: 'id', autoIncrement: true });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function compressGzip(json: string): Promise<{ compressed: boolean; payload: ArrayBuffer | string }> {
  if (typeof CompressionStream === 'undefined') {
    return { compressed: false, payload: json };
  }
  try {
    const stream = new Blob([json]).stream().pipeThrough(new CompressionStream('gzip'));
    const buf = await new Response(stream).arrayBuffer();
    return { compressed: true, payload: buf };
  } catch {
    return { compressed: false, payload: json };
  }
}

async function decompressGzip(compressed: boolean, payload: ArrayBuffer | string): Promise<string> {
  if (!compressed || typeof payload === 'string') {
    return typeof payload === 'string' ? payload : new TextDecoder().decode(payload);
  }
  if (typeof DecompressionStream === 'undefined') {
    throw new Error('DecompressionStream not supported');
  }
  const stream = new Blob([payload]).stream().pipeThrough(new DecompressionStream('gzip'));
  return await new Response(stream).text();
}

export class SaveManager {
  public async saveSlot(slotId: SaveSlotId, state: SerializedSimState): Promise<SaveSlotMeta> {
    const meta: SaveSlotMeta = {
      slotId,
      year: state.year ?? 1,
      season: SEASONS_MAP[(state.seasonIndex ?? 0) % 4],
      dayOfSeason: state.dayOfSeason ?? 1,
      tier: state.villageTier ?? 1,
      villagerCount: state.villagers.length,
      savedAt: Date.now(),
    };

    const json = JSON.stringify(state);
    const { compressed, payload } = await compressGzip(json);
    const record: StoredSaveRecord = { slotId, meta, compressed, payload };

    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_SAVES, 'readwrite');
      tx.objectStore(STORE_SAVES).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
    return meta;
  }

  public async loadSlot(slotId: SaveSlotId): Promise<SerializedSimState | null> {
    const db = await openDatabase();
    const record = await new Promise<StoredSaveRecord | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE_SAVES, 'readonly');
      const req = tx.objectStore(STORE_SAVES).get(slotId);
      req.onsuccess = () => resolve(req.result as StoredSaveRecord | undefined);
      req.onerror = () => reject(req.error);
    });
    db.close();

    if (!record) return null;
    const json = await decompressGzip(record.compressed, record.payload);
    return JSON.parse(json) as SerializedSimState;
  }

  public async deleteSlot(slotId: SaveSlotId): Promise<void> {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_SAVES, 'readwrite');
      tx.objectStore(STORE_SAVES).delete(slotId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  }

  public async listSlots(): Promise<Partial<Record<SaveSlotId, SaveSlotMeta>>> {
    const db = await openDatabase();
    const records = await new Promise<StoredSaveRecord[]>((resolve, reject) => {
      const tx = db.transaction(STORE_SAVES, 'readonly');
      const req = tx.objectStore(STORE_SAVES).getAll();
      req.onsuccess = () => resolve((req.result as StoredSaveRecord[]) ?? []);
      req.onerror = () => reject(req.error);
    });
    db.close();

    const result: Partial<Record<SaveSlotId, SaveSlotMeta>> = {};
    for (const r of records) {
      result[r.slotId] = r.meta;
    }
    return result;
  }

  public async migrateLegacyLocalStorage(): Promise<boolean> {
    try {
      const raw = localStorage.getItem(LEGACY_LOCALSTORAGE_KEY);
      if (!raw) return false;
      const parsed = JSON.parse(raw) as SerializedSimState;
      await this.saveSlot('slot_1', parsed);
      localStorage.removeItem(LEGACY_LOCALSTORAGE_KEY);
      return true;
    } catch {
      return false;
    }
  }

  public async appendTimelapseFrame(dayLabel: string, dataUrl: string): Promise<void> {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_TIMELAPSE, 'readwrite');
      const store = tx.objectStore(STORE_TIMELAPSE);
      store.add({ dayLabel, dataUrl, createdAt: Date.now() } satisfies TimelapseFrame);

      const keysReq = store.getAllKeys();
      keysReq.onsuccess = () => {
        const keys = keysReq.result;
        if (keys.length > MAX_TIMELAPSE_FRAMES) {
          const toDelete = keys.length - MAX_TIMELAPSE_FRAMES;
          for (let i = 0; i < toDelete; i++) {
            store.delete(keys[i]);
          }
        }
      };

      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  }

  public async getTimelapseFrames(): Promise<TimelapseFrame[]> {
    const db = await openDatabase();
    const frames = await new Promise<TimelapseFrame[]>((resolve, reject) => {
      const tx = db.transaction(STORE_TIMELAPSE, 'readonly');
      const req = tx.objectStore(STORE_TIMELAPSE).getAll();
      req.onsuccess = () => resolve((req.result as TimelapseFrame[]) ?? []);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return frames;
  }
}

export const saveManager = new SaveManager();
