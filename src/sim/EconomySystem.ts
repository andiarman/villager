import type {
  EconomyHistoryPoint,
  RegionalCaravan,
  Stockpile,
  TribeState,
  WorldLogEntry,
  WorldLogKind,
} from './types';

const MAX_HISTORY_DAYS = 30;
const MAX_WORLD_LOG = 25;
const BASELINE_MONEY_GOODS_RATIO = 0.42;

export class EconomySystem {
  public inflationRate = 1.0;
  public globalMoneySupply = 0;
  public globalGoodsIndex = 0;
  public totalWorldTrees = 0;
  public history: EconomyHistoryPoint[] = [];
  public worldLog: WorldLogEntry[] = [];
  private nextLogId = 1;
  private lastInflationLogDay = -10;

  public reset(): void {
    this.inflationRate = 1.0;
    this.globalMoneySupply = 0;
    this.globalGoodsIndex = 0;
    this.totalWorldTrees = 0;
    this.history = [];
    this.worldLog = [];
    this.nextLogId = 1;
    this.lastInflationLogDay = -10;
  }

  public addLog(day: number, kind: WorldLogKind, text: string): void {
    this.worldLog = [
      { id: this.nextLogId++, day, kind, text },
      ...this.worldLog,
    ].slice(0, MAX_WORLD_LOG);
  }

  public computeTotals(
    villageStockpile: Stockpile,
    tribes: readonly TribeState[],
    caravans: readonly RegionalCaravan[]
  ): { moneySupply: number; goodsIndex: number } {
    let money = villageStockpile.coins;
    let goods =
      villageStockpile.wood +
      villageStockpile.ore +
      villageStockpile.wheat +
      villageStockpile.bread +
      villageStockpile.ironIngot +
      villageStockpile.ancientEmber;

    for (const tribe of tribes) {
      money += tribe.stockpile.coins;
      goods +=
        tribe.stockpile.wood +
        tribe.stockpile.ore +
        tribe.stockpile.wheat +
        tribe.stockpile.bread +
        tribe.stockpile.ironIngot;
    }

    for (const c of caravans) {
      money += 15;
      goods += c.cargo.amount;
    }

    return { moneySupply: money, goodsIndex: goods };
  }

  public evaluateInstant(
    villageStockpile: Stockpile,
    tribes: readonly TribeState[],
    caravans: readonly RegionalCaravan[],
    totalPopulation: number,
    totalTrees: number,
    day: number,
    recordHistory: boolean
  ): void {
    const { moneySupply, goodsIndex } = this.computeTotals(villageStockpile, tribes, caravans);
    this.globalMoneySupply = moneySupply;
    this.globalGoodsIndex = goodsIndex;
    this.totalWorldTrees = totalTrees;

    const ratio = moneySupply / Math.max(10, goodsIndex);
    const rawRate = Math.min(3.25, Math.max(0.65, ratio / BASELINE_MONEY_GOODS_RATIO));
    this.inflationRate = Math.round((this.inflationRate * 0.72 + rawRate * 0.28) * 100) / 100;

    if (recordHistory) {
      const point: EconomyHistoryPoint = {
        day,
        totalPopulation,
        totalTrees,
        inflationRate: this.inflationRate,
        globalMoneySupply: moneySupply,
        globalGoodsIndex: goodsIndex,
      };
      const existingIdx = this.history.findIndex((h) => h.day === day);
      if (existingIdx >= 0) {
        this.history[existingIdx] = point;
      } else {
        this.history = [...this.history, point].slice(-MAX_HISTORY_DAYS);
      }

      if (day - this.lastInflationLogDay >= 4) {
        if (this.inflationRate >= 1.45) {
          const pct = Math.round((this.inflationRate - 1) * 100);
          this.addLog(day, 'inflation', `Inflasi mencapai +${pct}% akibat banjir koin!`);
          this.lastInflationLogDay = day;
        } else if (this.inflationRate <= 0.78) {
          const pct = Math.round((1 - this.inflationRate) * 100);
          this.addLog(day, 'inflation', `Deflasi -${pct}%: pasokan barang dunia melimpah.`);
          this.lastInflationLogDay = day;
        }
      }
    }
  }

  public exportState(): {
    inflationRate: number;
    history: EconomyHistoryPoint[];
    worldLog: WorldLogEntry[];
  } {
    return {
      inflationRate: this.inflationRate,
      history: this.history.map((h) => ({ ...h })),
      worldLog: this.worldLog.map((w) => ({ ...w })),
    };
  }

  public importState(
    inflationRate?: number,
    history?: readonly EconomyHistoryPoint[],
    worldLog?: readonly WorldLogEntry[]
  ): void {
    this.inflationRate =
      typeof inflationRate === 'number' && Number.isFinite(inflationRate)
        ? Math.min(3.25, Math.max(0.65, inflationRate))
        : 1.0;
    this.history = history ? history.map((h) => ({ ...h })).slice(-MAX_HISTORY_DAYS) : [];
    this.worldLog = worldLog ? worldLog.map((w) => ({ ...w })).slice(0, MAX_WORLD_LOG) : [];
    let maxId = 0;
    for (const w of this.worldLog) {
      if (w.id > maxId) maxId = w.id;
    }
    this.nextLogId = maxId + 1;
  }
}
