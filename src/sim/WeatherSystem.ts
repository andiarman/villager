import type { ExtremeWeatherType, SeasonType, WeatherType } from './types';

const EXTREME_BY_SEASON: Record<SeasonType, ExtremeWeatherType> = {
  SPRING: 'HEAVY_STORM',
  SUMMER: 'HEATWAVE',
  AUTUMN: 'GALE',
  WINTER: 'BLIZZARD',
};

const DAY_TICKS = 2400;
const WARNING_LEAD_TICKS = 400; // 4 in-game hours (4/24 * 2400)
const GRACE_PERIOD_DAYS = 6;
const EXTREME_COOLDOWN_DAYS = 10;
const EXTREME_DAILY_CHANCE = 0.08;

export class WeatherSystem {
  public currentWeather: WeatherType = 'CLEAR';
  public pendingExtreme: ExtremeWeatherType | null = null;
  public warningActive: ExtremeWeatherType | null = null;
  public warningLeadTicks = 0;
  public weatherTicksRemaining = 0;
  public cooldownDaysRemaining = 0;

  private rngState = 98765;

  private nextRand(): number {
    this.rngState = (this.rngState * 1664525 + 1013904223) >>> 0;
    return this.rngState / 4294967296;
  }

  public onNewDay(totalDays: number, season: SeasonType): void {
    if (this.cooldownDaysRemaining > 0) {
      this.cooldownDaysRemaining -= 1;
    }

    // Do not interrupt active extreme weather or pending warning
    if (this.isExtreme(this.currentWeather) || this.pendingExtreme !== null) {
      return;
    }

    // Rare extreme weather check: after Day 6, not on cooldown, ~8% daily chance
    if (totalDays > GRACE_PERIOD_DAYS && this.cooldownDaysRemaining === 0) {
      if (this.nextRand() < EXTREME_DAILY_CHANCE) {
        this.pendingExtreme = EXTREME_BY_SEASON[season];
        this.warningActive = this.pendingExtreme;
        this.warningLeadTicks = WARNING_LEAD_TICKS;
        return;
      }
    }

    // Normal mild weather (~22% chance)
    if (this.currentWeather === 'CLEAR' && this.nextRand() < 0.22) {
      this.currentWeather = season === 'WINTER' ? 'LIGHT_SNOW' : 'LIGHT_RAIN';
      this.weatherTicksRemaining = Math.round(DAY_TICKS * (0.35 + this.nextRand() * 0.35));
    }
  }

  public tick(deltaTick: number, season: SeasonType): ExtremeWeatherType | null {
    if (this.pendingExtreme !== null) {
      this.warningLeadTicks -= deltaTick;
      if (this.warningLeadTicks <= 0) {
        this.currentWeather = this.pendingExtreme;
        this.pendingExtreme = null;
        this.warningActive = null;
        this.weatherTicksRemaining = Math.round(DAY_TICKS * (0.5 + this.nextRand() * 0.5));
      }
      return null;
    }

    if (this.currentWeather !== 'CLEAR') {
      this.weatherTicksRemaining -= deltaTick;
      if (this.weatherTicksRemaining <= 0) {
        const ended = this.currentWeather;
        const wasExtreme = this.isExtreme(ended);
        this.currentWeather = 'CLEAR';
        this.weatherTicksRemaining = 0;
        if (wasExtreme) {
          this.cooldownDaysRemaining = EXTREME_COOLDOWN_DAYS;
          return ended as ExtremeWeatherType;
        }
      } else if (this.currentWeather === 'LIGHT_RAIN' && season === 'WINTER') {
        this.currentWeather = 'LIGHT_SNOW';
      }
    }
    return null;
  }

  public isExtreme(weather: WeatherType): boolean {
    return (
      weather === 'HEAVY_STORM' ||
      weather === 'HEATWAVE' ||
      weather === 'GALE' ||
      weather === 'BLIZZARD'
    );
  }
}
