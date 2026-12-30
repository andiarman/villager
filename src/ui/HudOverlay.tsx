import { useState } from 'react';
import type { RoomInfo, SimSpeed, WeatherType } from '../sim/types';
import { useGameStore } from '../store/useGameStore';
import { BuildPanel } from './BuildPanel';
import { DevPanel } from './DevPanel';
import { DiplomacyPanel } from './DiplomacyPanel';
import { JobsPanel } from './JobsPanel';
import { Minimap } from './Minimap';
import { ObserverPanel } from './ObserverPanel';
import { PixelIcon, type PixelIconName } from './PixelIcons';
import { PixelButton, PixelPanel, PixelProgressBar } from './PixelUI';
import { SettingsPanel } from './SettingsPanel';
import { TierPanel } from './TierPanel';
import { TimelapseModal } from './TimelapseModal';
import { TradePanel } from './TradePanel';
import { VictoryModal } from './VictoryModal';
import { formatExtremeWarning, SEASON_SHORT, TEXTS, WEATHER_LABELS } from './i18n';

const SPEED_OPTIONS: { value: SimSpeed; icon: PixelIconName; title: string; label?: string }[] = [
  { value: 0, icon: 'pause', title: 'Pause (0x)' },
  { value: 1, icon: 'play', title: 'Normal (1x)' },
  { value: 2, icon: 'fastForward', title: 'Cepat (2x)' },
  { value: 3, icon: 'fastForward', title: 'Sangat Cepat (3x)', label: '3x' },
  { value: 5, icon: 'fastForward', title: 'Koloni Semut (5x)', label: '5x' },
];

function getWeatherIcon(weather: WeatherType, isNight: boolean): PixelIconName {
  switch (weather) {
    case 'LIGHT_RAIN':
      return 'rain';
    case 'LIGHT_SNOW':
    case 'BLIZZARD':
      return 'snow';
    case 'HEAVY_STORM':
      return 'storm';
    case 'GALE':
      return 'wind';
    case 'HEATWAVE':
      return 'heat';
    case 'CLEAR':
    default:
      return isNight ? 'moon' : 'sun';
  }
}

function formatRoomTooltip(room: RoomInfo): string {
  switch (room.type) {
    case 'BEDROOM':
      return `Kamar Tidur • +30% Energi (${room.tileCount} petak)`;
    case 'KITCHEN':
      return `Dapur • +25% Memasak (${room.tileCount} petak)`;
    case 'STORAGE':
      return `Gudang • +${room.crateCount * 20} Kapasitas (${room.tileCount} petak)`;
    case 'WORKSHOP':
      return `Bengkel • +25% Peleburan/Tempa (${room.tileCount} petak)`;
    case 'GENERAL':
      return `Ruangan • Pelindung Cuaca (${room.tileCount} petak)`;
  }
}

export function HudOverlay() {
  const [warehouseOpen, setWarehouseOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);

  const speed = useGameStore((s) => s.speed);
  const year = useGameStore((s) => s.year);
  const season = useGameStore((s) => s.season);
  const dayOfSeason = useGameStore((s) => s.dayOfSeason);
  const isNight = useGameStore((s) => s.isNight);
  const weather = useGameStore((s) => s.weather);
  const weatherWarning = useGameStore((s) => s.weatherWarning);
  const activeEvent = useGameStore((s) => s.activeEvent);
  const ruinNotification = useGameStore((s) => s.ruinNotification);
  const hudNotice = useGameStore((s) => s.hudNotice);
  const resolveVillageEvent = useGameStore((s) => s.resolveVillageEvent);
  const dismissRuinNotification = useGameStore((s) => s.dismissRuinNotification);
  const dismissHudNotice = useGameStore((s) => s.dismissHudNotice);
  const dismissedWarning = useGameStore((s) => s.dismissedWarning);
  const dismissWarning = useGameStore((s) => s.dismissWarning);
  const population = useGameStore((s) => s.population);
  const happiness = useGameStore((s) => s.happiness);
  const stockpile = useGameStore((s) => s.stockpile);
  const stockpileCapacity = useGameStore((s) => s.stockpileCapacity);
  const tierStatus = useGameStore((s) => s.tierStatus);
  const hoveredRoom = useGameStore((s) => s.hoveredRoom);
  const hoveredBed = useGameStore((s) => s.hoveredBed);
  const activeTaskCount = useGameStore((s) => s.activeTaskCount);
  const merchantPhase = useGameStore((s) => s.merchantPhase);
  const showGrid = useGameStore((s) => s.showGrid);
  const observerMode = useGameStore((s) => s.observerMode);
  const observerPanelOpen = useGameStore((s) => s.observerPanelOpen);
  const followTarget = useGameStore((s) => s.followTarget);
  const colonyExtinct = useGameStore((s) => s.colonyExtinct);
  const openPanel = useGameStore((s) => s.openPanel);
  const lang = useGameStore((s) => s.lang);
  const hideUI = useGameStore((s) => s.hideUI);

  const setSpeed = useGameStore((s) => s.setSpeed);
  const toggleGrid = useGameStore((s) => s.toggleGrid);
  const toggleObserverMode = useGameStore((s) => s.toggleObserverMode);
  const setObserverPanelOpen = useGameStore((s) => s.setObserverPanelOpen);
  const setFollowTarget = useGameStore((s) => s.setFollowTarget);
  const reviveColonyPioneers = useGameStore((s) => s.reviveColonyPioneers);
  const togglePanel = useGameStore((s) => s.togglePanel);
  const toggleHideUI = useGameStore((s) => s.toggleHideUI);

  const t = TEXTS[lang];

  if (hideUI) {
    return (
      <div className="hud-root" data-season={season}>
        <div className="hud-bottom-right">
          <PixelButton className="show-ui-pill" onClick={toggleHideUI}>
            <PixelIcon name="eye" size={18} />
            <span>{t.showUI}</span>
          </PixelButton>
        </div>
      </div>
    );
  }

  return (
    <div className="hud-root" data-season={season}>
      {/* Top-Left: Speed Controls + Compact Time & Weather Capsule + Observer Toggle */}
      <div className="hud-top-left" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: 6 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <PixelPanel className="speed-bar">
            {SPEED_OPTIONS.map((opt) => (
              <PixelButton
                key={opt.value}
                title={opt.title}
                active={speed === opt.value}
                className="speed-btn"
                onClick={() => setSpeed(opt.value)}
              >
                <PixelIcon name={opt.icon} size={16} />
                {opt.label && <span style={{ fontSize: 10, fontWeight: 700, marginLeft: 2 }}>{opt.label}</span>}
              </PixelButton>
            ))}
          </PixelPanel>

          <PixelPanel className="time-capsule">
            <PixelIcon name={isNight ? 'moon' : 'sun'} size={18} />
            <span>
              Th.{year} • {SEASON_SHORT[lang][season]} {dayOfSeason}/12
            </span>
            <span title={WEATHER_LABELS[lang][weather]}>
              <PixelIcon name={getWeatherIcon(weather, isNight)} size={18} />
            </span>
          </PixelPanel>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <PixelButton
            className="tier-btn"
            active={observerMode}
            title={t.observerModeBtn}
            onClick={toggleObserverMode}
          >
            <PixelIcon name="eye" size={16} />
            <span>{observerMode ? t.observerModeActive : t.observerModeBtn}</span>
          </PixelButton>

          {observerMode && (
            <PixelButton
              className="grid-square-btn"
              active={observerPanelOpen}
              title={t.observerPanelTitle}
              onClick={() => setObserverPanelOpen(!observerPanelOpen)}
            >
              <PixelIcon name="clipboard" size={16} />
            </PixelButton>
          )}
        </div>
      </div>

      {/* Top-Center: Compact 4-Resource Bar + Warehouse Popover */}
      <div className="hud-top-center">
        <PixelPanel className="resource-bar">
          <span className="res-item" title={t.wood}>
            <PixelIcon name="wood" size={20} />
            <span>{stockpile.wood}</span>
          </span>
          <span className="res-item" title={t.ore}>
            <PixelIcon name="ore" size={20} />
            <span>{stockpile.ore}</span>
          </span>
          <span className="res-item" title={t.bread}>
            <PixelIcon name="bread" size={20} />
            <span>{stockpile.bread}</span>
          </span>
          <span className="res-item" title={t.coins}>
            <PixelIcon name="coins" size={20} />
            <span>{stockpile.coins}</span>
          </span>
          <PixelButton
            className="warehouse-toggle-btn"
            active={warehouseOpen}
            title={t.warehouseTitle}
            onClick={() => setWarehouseOpen((o) => !o)}
          >
            <PixelIcon name="arrowDown" size={14} />
          </PixelButton>
        </PixelPanel>

        {warehouseOpen && (
          <PixelPanel className="warehouse-popover">
            <div className="popover-title">
              <span>{t.warehouseTitle}</span>
              <span>
                {t.capacity}: {stockpileCapacity}
              </span>
            </div>
            <div className="warehouse-grid">
              <div className="warehouse-row">
                <span className="warehouse-row-left">
                  <PixelIcon name="wheat" size={14} /> {t.wheat}
                </span>
                <span>{stockpile.wheat}</span>
              </div>
              <div className="warehouse-row">
                <span className="warehouse-row-left">
                  <PixelIcon name="ironIngot" size={14} /> {t.ironIngot}
                </span>
                <span>{stockpile.ironIngot}</span>
              </div>
              <div className="warehouse-row">
                <span className="warehouse-row-left">
                  <PixelIcon name="ironTool" size={14} /> {t.ironTool}
                </span>
                <span>{stockpile.ironTool}</span>
              </div>
              <div className="warehouse-row">
                <span className="warehouse-row-left">
                  <PixelIcon name="ancientEmber" size={14} /> {t.ancientEmber}
                </span>
                <span>{stockpile.ancientEmber}</span>
              </div>
              <div className="warehouse-row">
                <span className="warehouse-row-left">
                  <PixelIcon name="ancientBlueprint" size={14} /> {t.ancientBlueprint}
                </span>
                <span>{stockpile.ancientBlueprint}</span>
              </div>
              <div className="warehouse-row">
                <span className="warehouse-row-left">
                  <PixelIcon name="clipboard" size={14} /> {t.tasks}
                </span>
                <span>{activeTaskCount}</span>
              </div>
            </div>
          </PixelPanel>
        )}
      </div>

      {/* Top-Right: Population + Happiness + Tier X, and small Grid button below */}
      <div className="hud-top-right">
        <div className="hud-top-right-row">
          <PixelPanel className="pop-panel">
            <div className="pop-row">
              <span className="pop-left">
                <PixelIcon name="users" size={18} />
                <span className="pop-count">{population}</span>
              </span>
              <span title={`Kebahagiaan: ${happiness}%`}>
                <PixelIcon name="smile" size={18} />
              </span>
            </div>
            <PixelProgressBar value={happiness} />
          </PixelPanel>

          <PixelButton
            className="tier-btn"
            active={openPanel === 'tier'}
            title={`${t.tier} ${tierStatus.tier}`}
            onClick={() => togglePanel('tier')}
          >
            <PixelIcon name="crown" size={18} />
            <span>
              {t.tier} {tierStatus.tier}
            </span>
          </PixelButton>
        </div>

        <PixelButton
          className="grid-square-btn"
          active={showGrid}
          title={t.grid}
          onClick={toggleGrid}
        >
          <PixelIcon name="grid" size={18} />
        </PixelButton>

        <Minimap />
      </div>

      {/* Left Vertical Dock: Bangun (hidden in Observer Mode), Pekerjaan (+badge), Berdagang (+status dot) */}
      <div className="hud-left-rail">
        {!observerMode && (
          <PixelButton
            className="rail-btn"
            active={openPanel === 'build'}
            title="Bangun & Aksi"
            onClick={() => togglePanel('build')}
          >
            <PixelIcon name="house" size={24} />
          </PixelButton>
        )}

        <PixelButton
          className="rail-btn"
          active={openPanel === 'jobs'}
          title="Pekerjaan"
          onClick={() => togglePanel('jobs')}
        >
          <PixelIcon name="clipboard" size={24} />
          {activeTaskCount > 0 && <span className="rail-badge">{activeTaskCount}</span>}
        </PixelButton>

        <PixelButton
          className="rail-btn"
          active={openPanel === 'trade'}
          title={t.trade}
          onClick={() => togglePanel('trade')}
        >
          <PixelIcon name="cart" size={24} />
          <span
            className={`merchant-dot ${merchantPhase === 'PARKED' ? 'parked' : 'traveling'}`}
          />
        </PixelButton>

        <PixelButton
          className="rail-btn"
          active={openPanel === 'diplomacy'}
          title={t.diplomacy}
          onClick={() => togglePanel('diplomacy')}
        >
          <PixelIcon name="diplomacy" size={24} />
        </PixelButton>
      </div>

      {/* Top-Center Banners (Below Resource Bar, Never Overlaps Left Rail) */}
      <div className="hud-center-banners">
        {colonyExtinct && (
          <PixelPanel className="event-card">
            <div className="event-title">
              <PixelIcon name="storm" size={16} />
              <span>{t.colonyExtinctTitle}</span>
            </div>
            <div className="event-body">{t.colonyExtinctDesc}</div>
            <div className="event-actions">
              <PixelButton onClick={reviveColonyPioneers}>{t.revivePioneers}</PixelButton>
            </div>
          </PixelPanel>
        )}

        {followTarget && (
          <PixelPanel className="weather-warning-banner">
            <PixelIcon name="eye" size={16} />
            <span>
              {t.followLabel}: <strong>{followTarget.label}</strong> ({t.followHint})
            </span>
            <PixelButton className="close-btn" onClick={() => setFollowTarget(null)}>
              <PixelIcon name="cross" size={10} />
            </PixelButton>
          </PixelPanel>
        )}

        {weatherWarning && !dismissedWarning && (
          <PixelPanel className="weather-warning-banner">
            <PixelIcon name="storm" size={16} />
            <span>{formatExtremeWarning(lang, weatherWarning)}</span>
            <PixelButton className="close-btn" onClick={dismissWarning}>
              <PixelIcon name="cross" size={10} />
            </PixelButton>
          </PixelPanel>
        )}

        {ruinNotification && (
          <PixelPanel className="weather-warning-banner">
            <PixelIcon name="coins" size={16} />
            <span>
              {t.ruinFound}: {ruinNotification.text}
            </span>
            <PixelButton className="close-btn" onClick={dismissRuinNotification}>
              <PixelIcon name="cross" size={10} />
            </PixelButton>
          </PixelPanel>
        )}

        {hudNotice && (
          <PixelPanel className="weather-warning-banner">
            <PixelIcon
              name={
                hudNotice.kind === 'ruin_discovered'
                  ? 'explore'
                  : hudNotice.kind === 'tribe_discovered'
                    ? 'diplomacy'
                    : hudNotice.kind === 'storm_cinder'
                      ? 'ancientEmber'
                      : 'bridge'
              }
              size={16}
            />
            <span>
              {hudNotice.kind === 'ruin_discovered'
                ? t.ruinDiscoveredMsg
                : hudNotice.kind === 'tribe_discovered'
                  ? `${t.tribeFoundMsg} ${hudNotice.label ?? ''}!`
                  : hudNotice.kind === 'storm_cinder'
                    ? t.stormCinderMsg
                    : t.unreachableMsg}
            </span>
            <PixelButton className="close-btn" onClick={dismissHudNotice}>
              <PixelIcon name="cross" size={10} />
            </PixelButton>
          </PixelPanel>
        )}

        {activeEvent && (
          <PixelPanel className="event-card">
            <div className="event-title">
              <PixelIcon
                name={activeEvent.type === 'LOST_WANDERER' ? 'wanderer' : 'festival'}
                size={16}
              />
              <span>
                {activeEvent.type === 'LOST_WANDERER'
                  ? t.evtWandererTitle
                  : t.evtFestivalTitle}
              </span>
            </div>
            <div className="event-desc">
              {activeEvent.type === 'LOST_WANDERER'
                ? t.evtWandererDesc
                : activeEvent.canAccept
                  ? t.evtFestivalDescOk
                  : t.evtFestivalDescNo}
            </div>
            <div className="event-actions">
              {activeEvent.type === 'LOST_WANDERER' ? (
                <>
                  <PixelButton
                    className="trade-btn"
                    disabled={!activeEvent.canAccept}
                    onClick={() => resolveVillageEvent(true)}
                  >
                    {t.evtGiveBread}
                  </PixelButton>
                  <PixelButton className="trade-btn" onClick={() => resolveVillageEvent(false)}>
                    {t.evtDecline}
                  </PixelButton>
                </>
              ) : (
                <PixelButton className="trade-btn" onClick={() => resolveVillageEvent(false)}>
                  {t.evtClose}
                </PixelButton>
              )}
            </div>
          </PixelPanel>
        )}
      </div>

      {/* Side Panels (only 1 right-side panel open at a time) */}
      {!observerMode && openPanel === 'build' && <BuildPanel />}
      {openPanel === 'jobs' && <JobsPanel />}
      {openPanel === 'trade' && <TradePanel />}
      {openPanel === 'diplomacy' && <DiplomacyPanel />}
      {openPanel === 'tier' && <TierPanel />}
      {openPanel === 'settings' && <SettingsPanel />}
      <ObserverPanel />
      <TimelapseModal />
      <VictoryModal />

      {/* Bottom-Left: Settings + Help (?) + Room Tooltip */}
      <div className="hud-bottom-left">
        <PixelButton
          className="rail-btn"
          active={openPanel === 'settings'}
          title={t.settings}
          onClick={() => togglePanel('settings')}
        >
          <PixelIcon name="gear" size={24} />
        </PixelButton>

        <PixelButton
          className="rail-btn"
          active={helpOpen}
          title={t.helpTitle}
          onClick={() => setHelpOpen((o) => !o)}
        >
          <PixelIcon name="help" size={22} />
        </PixelButton>

        {helpOpen && (
          <PixelPanel className="help-popover">
            <div className="popover-title">
              <span>{t.helpTitle}</span>
              <PixelButton className="close-btn" onClick={() => setHelpOpen(false)}>
                <PixelIcon name="cross" size={10} />
              </PixelButton>
            </div>
            <div>• {t.helpLine1}</div>
            <div>• {t.helpLine2}</div>
            <div>• {t.helpLine3}</div>
          </PixelPanel>
        )}

        {hoveredBed ? (
          <PixelPanel className="room-tooltip">
            <PixelIcon name="bed" size={14} />{' '}
            {hoveredBed.ownerName
              ? `${t.bedOwnedBy} ${hoveredBed.ownerName}`
              : t.bedUnclaimed}
          </PixelPanel>
        ) : (
          hoveredRoom && (
            <PixelPanel className="room-tooltip">{formatRoomTooltip(hoveredRoom)}</PixelPanel>
          )
        )}
      </div>

      {/* Bottom-Right: Compact Semi-Transparent DEV (F9) */}
      {import.meta.env.DEV && (
        <div className="hud-bottom-right">
          <DevPanel />
        </div>
      )}
    </div>
  );
}
