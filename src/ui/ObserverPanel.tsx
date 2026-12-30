import type { EconomyHistoryPoint, WorldLogKind } from '../sim/types';
import { useGameStore } from '../store/useGameStore';
import { PixelIcon } from './PixelIcons';
import { PixelButton, PixelPanel } from './PixelUI';
import { TEXTS } from './i18n';

interface MiniLineChartProps {
  title: string;
  valueLabel: string;
  data: readonly number[];
  stroke: string;
}

function MiniLineChart({ title, valueLabel, data, stroke }: MiniLineChartProps) {
  const w = 236;
  const h = 48;
  const pad = 4;

  let pathD = '';
  if (data.length === 1) {
    pathD = `M ${pad} ${h / 2} L ${w - pad} ${h / 2}`;
  } else if (data.length > 1) {
    const minVal = Math.min(...data);
    const maxVal = Math.max(...data);
    const span = Math.max(1, maxVal - minVal);
    pathD = data
      .map((val, idx) => {
        const x = pad + (idx / (data.length - 1)) * (w - pad * 2);
        const y = h - pad - ((val - minVal) / span) * (h - pad * 2);
        return `${idx === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
      })
      .join(' ');
  }

  return (
    <div
      style={{
        background: 'rgba(244, 232, 204, 0.72)',
        border: '2px solid #5c3d24',
        padding: '6px 8px',
        marginBottom: 8,
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          fontSize: 12,
          fontWeight: 700,
          marginBottom: 4,
          color: '#3b2618',
        }}
      >
        <span>{title}</span>
        <span>{valueLabel}</span>
      </div>
      <svg width={w} height={h} style={{ display: 'block', background: '#efe2c2' }}>
        <line x1={0} y1={h / 2} x2={w} y2={h / 2} stroke="rgba(92,61,36,0.18)" strokeDasharray="3 3" />
        {pathD && <path d={pathD} fill="none" stroke={stroke} strokeWidth={2.2} />}
      </svg>
    </div>
  );
}

const LOG_BADGE_COLOR: Record<WorldLogKind, string> = {
  depletion: '#b4483a',
  inflation: '#b57b24',
  build: '#4d7c3f',
  diplomacy: '#4a6b8c',
  expedition: '#7b558a',
  birth: '#3f8a5b',
  death: '#635952',
  plague: '#7a8a32',
  marriage: '#c95d7a',
};

export function ObserverPanel() {
  const observerPanelOpen = useGameStore((s) => s.observerPanelOpen);
  const setObserverPanelOpen = useGameStore((s) => s.setObserverPanelOpen);
  const population = useGameStore((s) => s.population);
  const tribeVillagers = useGameStore((s) => s.tribeVillagers);
  const totalWorldTrees = useGameStore((s) => s.totalWorldTrees);
  const inflationRate = useGameStore((s) => s.inflationRate);
  const globalMoneySupply = useGameStore((s) => s.globalMoneySupply);
  const globalGoodsIndex = useGameStore((s) => s.globalGoodsIndex);
  const economyHistory = useGameStore((s) => s.economyHistory);
  const worldLog = useGameStore((s) => s.worldLog);
  const demographicStats = useGameStore((s) => s.demographicStats);
  const lang = useGameStore((s) => s.lang);

  if (!observerPanelOpen) return null;

  const t = TEXTS[lang];
  const worldPop = population + tribeVillagers.length;
  const inflationPct = Math.round(inflationRate * 100);
  const inflationDiff = inflationPct - 100;
  const inflationLabel = `${inflationPct}% (${inflationDiff >= 0 ? '+' : ''}${inflationDiff}%)`;

  const points: readonly EconomyHistoryPoint[] =
    economyHistory.length > 0
      ? economyHistory
      : [
          {
            day: 1,
            totalPopulation: worldPop,
            totalTrees: totalWorldTrees,
            inflationRate,
            globalMoneySupply,
            globalGoodsIndex,
          },
        ];

  return (
    <div style={{ position: 'fixed', left: 72, top: 106, width: 276, maxHeight: '72vh', overflowY: 'auto', zIndex: 35 }}>
      <PixelPanel className="side-panel">
      <div className="panel-header">
        <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <PixelIcon name="eye" size={16} />
          <strong>{t.observerPanelTitle}</strong>
        </span>
        <PixelButton className="close-btn" onClick={() => setObserverPanelOpen(false)}>
          <PixelIcon name="cross" size={10} />
        </PixelButton>
      </div>

      <div style={{ fontSize: 12, marginBottom: 8, color: '#3b2618', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4 }}>
        <div>{t.moneySupply}: <strong>{globalMoneySupply}</strong></div>
        <div>{t.goodsIndex}: <strong>{globalGoodsIndex}</strong></div>
        <div>{t.totalBirths}: <strong>{demographicStats.totalBirths}</strong></div>
        <div>Pernikahan: <strong>{demographicStats.totalMarriages ?? 0}</strong></div>
        <div>
          {t.totalDeaths}:{' '}
          <strong>
            {demographicStats.deathsStarvation +
              demographicStats.deathsCold +
              demographicStats.deathsOldAge +
              demographicStats.deathsPlague}
          </strong>
        </div>
      </div>
      <div style={{ fontSize: 11, marginBottom: 8, color: '#5c3d24', display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        <span>{t.deathStarvation}: {demographicStats.deathsStarvation}</span>
        <span>{t.deathCold}: {demographicStats.deathsCold}</span>
        <span>{t.deathOldAge}: {demographicStats.deathsOldAge}</span>
        <span>{t.deathPlague}: {demographicStats.deathsPlague}</span>
      </div>

      <MiniLineChart
        title={t.worldPopChart}
        valueLabel={`${worldPop}`}
        data={points.map((p) => p.totalPopulation)}
        stroke="#4d7c3f"
      />
      <MiniLineChart
        title={t.worldTreesChart}
        valueLabel={`${totalWorldTrees}`}
        data={points.map((p) => p.totalTrees)}
        stroke="#2f6b3a"
      />
      <MiniLineChart
        title={t.inflationChart}
        valueLabel={inflationLabel}
        data={points.map((p) => Math.round(p.inflationRate * 100))}
        stroke="#b57b24"
      />

      <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 4, color: '#3b2618' }}>
        {t.worldEventsLog}
      </div>
      <div
        style={{
          maxHeight: 140,
          overflowY: 'auto',
          background: 'rgba(244, 232, 204, 0.72)',
          border: '2px solid #5c3d24',
          padding: 6,
          display: 'flex',
          flexDirection: 'column',
          gap: 4,
        }}
      >
        {worldLog.length === 0 ? (
          <div style={{ fontSize: 11, opacity: 0.75 }}>{t.noWorldEvents}</div>
        ) : (
          worldLog.map((entry) => (
            <div key={entry.id} style={{ fontSize: 11, lineHeight: 1.35, color: '#2b1b12' }}>
              <span
                style={{
                  display: 'inline-block',
                  padding: '0 4px',
                  marginRight: 5,
                  color: '#f9f2df',
                  background: LOG_BADGE_COLOR[entry.kind],
                  fontWeight: 700,
                }}
              >
                H{entry.day}
              </span>
              {entry.text}
            </div>
          ))
        )}
      </div>
      </PixelPanel>
    </div>
  );
}
