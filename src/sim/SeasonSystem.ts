import type { SeasonType } from './types';

export const DAYS_PER_SEASON = 12;
export const SEASONS_ORDER: readonly SeasonType[] = ['SPRING', 'SUMMER', 'AUTUMN', 'WINTER'];

export interface SeasonDaylight {
  dawnStart: number;
  dayStart: number;
  duskStart: number;
  nightStart: number;
}

export class SeasonSystem {
  public year = 1;
  public seasonIndex = 0; // 0: SPRING, 1: SUMMER, 2: AUTUMN, 3: WINTER
  public dayOfSeason = 1; // 1..12
  public totalDays = 1;
  public devTransitionOverride: number | null = null;

  public get season(): SeasonType {
    return SEASONS_ORDER[this.seasonIndex];
  }

  public get nextSeason(): SeasonType {
    return SEASONS_ORDER[(this.seasonIndex + 1) % SEASONS_ORDER.length];
  }

  /**
   * Smooth 0..1 transition blend over the last 2 days of each season (days 11..12).
   */
  public getTransitionBlend(timeOfDay: number): number {
    if (this.devTransitionOverride !== null) {
      return Math.max(0, Math.min(1, this.devTransitionOverride));
    }
    if (this.dayOfSeason < DAYS_PER_SEASON - 1) return 0;
    const progressInLastTwoDays = (this.dayOfSeason - (DAYS_PER_SEASON - 1) + timeOfDay) / 2;
    return Math.max(0, Math.min(1, progressInLastTwoDays));
  }

  public advanceDay(): void {
    this.totalDays += 1;
    this.dayOfSeason += 1;
    if (this.dayOfSeason > DAYS_PER_SEASON) {
      this.dayOfSeason = 1;
      this.seasonIndex = (this.seasonIndex + 1) % SEASONS_ORDER.length;
      if (this.seasonIndex === 0) {
        this.year += 1;
      }
    }
  }

  public getDaylightRange(): SeasonDaylight {
    switch (this.season) {
      case 'SPRING':
        return { dawnStart: 0.15, dayStart: 0.22, duskStart: 0.74, nightStart: 0.8 };
      case 'SUMMER':
        return { dawnStart: 0.1, dayStart: 0.18, duskStart: 0.78, nightStart: 0.85 };
      case 'AUTUMN':
        return { dawnStart: 0.2, dayStart: 0.27, duskStart: 0.68, nightStart: 0.75 };
      case 'WINTER':
        return { dawnStart: 0.28, dayStart: 0.35, duskStart: 0.61, nightStart: 0.68 };
    }
  }

  public isNight(timeOfDay: number): boolean {
    const d = this.getDaylightRange();
    return timeOfDay >= d.nightStart || timeOfDay < d.dawnStart;
  }

  public getFarmWorkMultiplier(): number {
    return this.season === 'SPRING' ? 1.15 : 1.0;
  }

  public getHarvestBonusMultiplier(): number {
    return this.season === 'AUTUMN' ? 1.2 : 1.0;
  }

  public isCropDormant(): boolean {
    return this.season === 'WINTER';
  }
}
