import type { StockpileKey } from '../sim/types';
import { useGameStore } from '../store/useGameStore';
import { PixelIcon, type PixelIconName } from './PixelIcons';
import { PixelButton, PixelPanel } from './PixelUI';
import { TEXTS } from './i18n';

const RESOURCE_ICON: Record<StockpileKey, PixelIconName> = {
  wood: 'wood',
  ore: 'ore',
  wheat: 'wheat',
  bread: 'bread',
  coins: 'coins',
  ironIngot: 'ironIngot',
  ironTool: 'ironTool',
  ancientEmber: 'ancientEmber',
  ancientBlueprint: 'ancientBlueprint',
};

function formatTimer(totalSec: number): string {
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `00:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function TradePanel() {
  const merchantRefreshSeconds = useGameStore((s) => s.merchantRefreshSeconds);
  const activeMerchant = useGameStore((s) => s.activeMerchant);
  const merchantPhase = useGameStore((s) => s.merchantPhase);
  const merchantPortraits = useGameStore((s) => s.merchantPortraits);
  const tradeOffers = useGameStore((s) => s.tradeOffers);
  const activeRumor = useGameStore((s) => s.activeRumor);
  const tribes = useGameStore((s) => s.tribes);
  const stockpile = useGameStore((s) => s.stockpile);
  const lang = useGameStore((s) => s.lang);
  const executeTrade = useGameStore((s) => s.executeTrade);
  const closePanel = useGameStore((s) => s.closePanel);

  const t = TEXTS[lang];
  const isParked = merchantPhase === 'PARKED';
  const portraitSrc = merchantPortraits[activeMerchant.id];

  return (
    <PixelPanel className="side-panel-right trade-panel">
      <div className="panel-header">
        <span className="panel-header-title">
          <PixelIcon name="cart" size={16} />
          <span>{t.trade}</span>
        </span>
        <PixelButton className="close-btn" onClick={closePanel}>
          <PixelIcon name="cross" size={12} />
        </PixelButton>
      </div>

      <div
        className="trade-profile-card"
        style={{ borderLeft: `4px solid ${activeMerchant.accentColor}` }}
      >
        <div className="portrait-frame portrait-lg">
          {portraitSrc && (
            <img src={portraitSrc} alt={activeMerchant.name} className="portrait-img" />
          )}
        </div>
        <div className="trade-profile-meta">
          <div>
            <strong>{activeMerchant.name}</strong> — <span>{t[activeMerchant.roleKey]}</span>
          </div>
          <div className="trade-timer">
            {isParked
              ? `Rotasi: ${formatTimer(merchantRefreshSeconds)}`
              : merchantPhase === 'ARRIVING'
                ? t.merchantArriving
                : t.merchantDeparting}
          </div>
        </div>
      </div>

      {!isParked && (
        <div className="trade-status-banner">
          {merchantPhase === 'ARRIVING' ? t.merchantArriving : t.merchantDeparting}
        </div>
      )}

      <div
        className="trade-status-banner"
        style={{ fontSize: 12, textAlign: 'left', padding: '6px 8px' }}
      >
        <strong>{t.valleyRumor}: </strong>
        {activeRumor ? (
          <span>
            {tribes.find((tr) => tr.id === activeRumor.tribeId)?.name ?? activeRumor.tribeId} —{' '}
            {activeRumor.condition === 'CROP_FAILURE'
              ? t.rumorCropFailure
              : activeRumor.condition === 'WOOD_SHORTAGE'
                ? t.rumorWoodShortage
                : activeRumor.condition === 'ORE_BOOM'
                  ? t.rumorOreBoom
                  : t.rumorFestival}{' '}
            ({activeRumor.conditionDaysLeft} {t.day})
          </span>
        ) : (
          <span>{t.rumorQuiet}</span>
        )}
      </div>

      <div className="trade-list">
        {tradeOffers.map((offer) => {
          const canAfford = stockpile[offer.giveResource] >= offer.giveAmount;
          return (
            <div key={offer.id} className="trade-row">
              {offer.specialAction === 'TRAIN_ALL_SKILLS' ? (
                <span className="trade-offer-flow">
                  <PixelIcon name="coins" size={16} />
                  <span>{t.trainingBook}</span>
                </span>
              ) : (
                <span className="trade-offer-flow">
                  <PixelIcon name={RESOURCE_ICON[offer.giveResource]} size={16} />
                  <span>{offer.giveAmount}</span>
                  <span>→</span>
                  <PixelIcon name={RESOURCE_ICON[offer.receiveResource]} size={16} />
                  <span>{offer.receiveAmount}</span>
                  {offer.priceTrend === 'up' && (
                    <span title={t.priceUpHint} style={{ color: '#2d6a2e', fontWeight: 700, fontSize: 11 }}>
                      ▲
                    </span>
                  )}
                  {offer.priceTrend === 'down' && (
                    <span title={t.priceDownHint} style={{ color: '#b83b28', fontWeight: 700, fontSize: 11 }}>
                      ▼
                    </span>
                  )}
                </span>
              )}
              <PixelButton
                className="trade-btn"
                disabled={!isParked || !canAfford}
                onClick={() => executeTrade(offer.id)}
              >
                Tukar
              </PixelButton>
            </div>
          );
        })}
      </div>
    </PixelPanel>
  );
}
