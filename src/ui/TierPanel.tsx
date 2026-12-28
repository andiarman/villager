import { useGameStore } from '../store/useGameStore';
import { PixelIcon } from './PixelIcons';
import { PixelButton, PixelPanel } from './PixelUI';
import { TEXTS } from './i18n';

export function TierPanel() {
  const tierStatus = useGameStore((s) => s.tierStatus);
  const lang = useGameStore((s) => s.lang);
  const upgradeVillageTier = useGameStore((s) => s.upgradeVillageTier);
  const closePanel = useGameStore((s) => s.closePanel);

  const t = TEXTS[lang];

  return (
    <PixelPanel className="side-panel-right tier-panel">
      <div className="panel-header">
        <span className="panel-header-title">
          <PixelIcon name="crown" size={14} />
          <span>
            {t.tier} {tierStatus.tier}
          </span>
        </span>
        <PixelButton className="close-btn" onClick={closePanel}>
          <PixelIcon name="cross" size={10} />
        </PixelButton>
      </div>

      <div className="trade-timer">
        {t.maxPop}: <strong>{tierStatus.maxVillagers}</strong>
      </div>

      {tierStatus.nextTier !== null ? (
        <>
          <div className="trade-profile-card">
            <PixelIcon name="crown" size={16} />
            <span>
              Target → <strong>{t.tier} {tierStatus.nextTier}</strong>
            </span>
          </div>
          <div className="trade-list">
            {tierStatus.requirements.map((req) => (
              <div key={req.id} className={`tier-req-row ${req.met ? 'met' : 'unmet'}`}>
                <PixelIcon name={req.met ? 'check' : 'cross'} size={12} />
                <span>{t[req.labelKey]}</span>
              </div>
            ))}
          </div>
          <PixelButton
            className="clear-tool-btn"
            disabled={!tierStatus.canUpgrade}
            onClick={upgradeVillageTier}
          >
            <PixelIcon name="crown" size={14} />
            <span>
              {t.upgradeTier} ({tierStatus.upgradeCostCoins} {t.coins})
            </span>
          </PixelButton>
        </>
      ) : (
        <div className="trade-status-banner">{t.maxTier}</div>
      )}
    </PixelPanel>
  );
}
