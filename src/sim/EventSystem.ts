import type { SeasonType, VillageEvent } from './types';

export class EventSystem {
  public activeEvent: VillageEvent | null = null;
  public wandererCooldownDays = 0;
  private rng = 424242;
  private nextEventId = 1;

  private rand(): number {
    this.rng = (this.rng * 1664525 + 1013904223) >>> 0;
    return this.rng / 4294967296;
  }

  public onNewDay(
    totalDays: number,
    season: SeasonType,
    dayOfSeason: number,
    villagerCount: number,
    breadCount: number
  ): 'FESTIVAL_CELEBRATED' | null {
    if (this.wandererCooldownDays > 0) {
      this.wandererCooldownDays -= 1;
    }

    // 1. Year-End Festival on Day 12 of Winter
    if (season === 'WINTER' && dayOfSeason === 12) {
      const canCelebrate = breadCount >= villagerCount;
      this.activeEvent = {
        id: `evt_${this.nextEventId++}`,
        type: 'YEAR_END_FESTIVAL',
        canAccept: canCelebrate,
      };
      return canCelebrate ? 'FESTIVAL_CELEBRATED' : null;
    }

    // 2. Lost Wanderer (rare, after Day 4, min 8 days cooldown)
    if (this.activeEvent === null && totalDays > 4 && this.wandererCooldownDays === 0) {
      if (this.rand() < 0.12) {
        this.activeEvent = {
          id: `evt_${this.nextEventId++}`,
          type: 'LOST_WANDERER',
          canAccept: breadCount >= 2,
        };
        this.wandererCooldownDays = 8;
      }
    }

    return null;
  }

  public clearEvent(): void {
    this.activeEvent = null;
  }
}
