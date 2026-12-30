import { useEffect, useState } from 'react';
import type { SeasonType, WeatherType } from '../sim/types';
import { useGameStore } from '../store/useGameStore';
import { PixelIcon } from './PixelIcons';
import { PixelButton } from './PixelUI';

const SEASONS: { key: SeasonType; label: string }[] = [
  { key: 'SPRING', label: 'Semi' },
  { key: 'SUMMER', label: 'Panas' },
  { key: 'AUTUMN', label: 'Gugur' },
  { key: 'WINTER', label: 'Dingin' },
];

const WEATHERS: { key: WeatherType; label: string }[] = [
  { key: 'CLEAR', label: 'Cerah' },
  { key: 'LIGHT_RAIN', label: 'Hujan/Salju' },
  { key: 'HEAVY_STORM', label: 'Badai' },
  { key: 'HEATWAVE', label: 'Heatwave' },
  { key: 'GALE', label: 'Angin' },
  { key: 'BLIZZARD', label: 'Blizzard' },
];

function formatClock(timeOfDay: number): string {
  const totalMins = Math.floor(timeOfDay * 24 * 60) % (24 * 60);
  const hh = Math.floor(totalMins / 60);
  const mm = totalMins % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

export function DevPanel() {
  const [open, setOpen] = useState(false);

  const season = useGameStore((s) => s.season);
  const seasonTransition = useGameStore((s) => s.seasonTransition);
  const weather = useGameStore((s) => s.weather);
  const timeOfDay = useGameStore((s) => s.timeOfDay);

  const setDevSeason = useGameStore((s) => s.setDevSeason);
  const setDevTransition = useGameStore((s) => s.setDevTransition);
  const setDevWeather = useGameStore((s) => s.setDevWeather);
  const setDevTimeOfDay = useGameStore((s) => s.setDevTimeOfDay);
  const setDevRevealAllFog = useGameStore((s) => s.setDevRevealAllFog);
  const resetDevOverrides = useGameStore((s) => s.resetDevOverrides);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'F9') {
        e.preventDefault();
        setOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  if (!open) {
    return (
      <PixelButton
        className="dev-pill"
        title="Buka Visual Inspector (F9)"
        onClick={() => setOpen(true)}
      >
        DEV (F9)
      </PixelButton>
    );
  }

  return (
    <aside className="dev-panel">
      <div className="dev-header">
        <span>DEV Visual Inspector</span>
        <PixelButton className="close-btn" onClick={() => setOpen(false)}>
          <PixelIcon name="cross" size={10} />
        </PixelButton>
      </div>

      <div className="dev-section">
        <div className="dev-label">Musim:</div>
        <div className="dev-btn-row">
          {SEASONS.map((s) => (
            <PixelButton
              key={s.key}
              active={season === s.key}
              className="dev-chip"
              onClick={() => setDevSeason(s.key)}
            >
              {s.label}
            </PixelButton>
          ))}
        </div>
      </div>

      <div className="dev-section">
        <div className="dev-label">Transisi Musim: {Math.round(seasonTransition * 100)}%</div>
        <input
          type="range"
          min={0}
          max={100}
          value={Math.round(seasonTransition * 100)}
          onChange={(e) => setDevTransition(Number(e.target.value) / 100)}
        />
      </div>

      <div className="dev-section">
        <div className="dev-label">Cuaca:</div>
        <div className="dev-btn-row">
          {WEATHERS.map((w) => {
            const isLight =
              w.key === 'LIGHT_RAIN' && (weather === 'LIGHT_RAIN' || weather === 'LIGHT_SNOW');
            const active = weather === w.key || isLight;
            const targetKey = w.key === 'LIGHT_RAIN' && season === 'WINTER' ? 'LIGHT_SNOW' : w.key;
            return (
              <PixelButton
                key={w.key}
                active={active}
                className="dev-chip"
                onClick={() => setDevWeather(targetKey)}
              >
                {w.label}
              </PixelButton>
            );
          })}
        </div>
      </div>

      <div className="dev-section">
        <div className="dev-label">Jam: {formatClock(timeOfDay)}</div>
        <input
          type="range"
          min={0}
          max={1439}
          value={Math.floor(timeOfDay * 1440)}
          onChange={(e) => setDevTimeOfDay(Number(e.target.value) / 1440)}
        />
      </div>

      <PixelButton className="dev-reset-btn" onClick={setDevRevealAllFog}>
        Buka Semua Kabut
      </PixelButton>

      <PixelButton className="dev-reset-btn" onClick={resetDevOverrides}>
        Reset Normal
      </PixelButton>
    </aside>
  );
}
