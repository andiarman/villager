import type { StockpileKey, TribeCondition, TribeId } from '../sim/types';
import { useGameStore } from '../store/useGameStore';
import { PixelIcon, type PixelIconName } from './PixelIcons';
import { PixelButton, PixelPanel, PixelProgressBar } from './PixelUI';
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

function getCompassLabel(
  x: number,
  y: number,
  t: (typeof TEXTS)['id'] | (typeof TEXTS)['en']
): string {
  const dx = x - 30;
  const dy = y - 30;
  if (dy < -15 && dx > 15) return t.dirNE;
  if (dy < -15 && dx < -15) return t.dirNW;
  if (dy > 15 && dx > 15) return t.dirSE;
  if (dy > 15 && dx < -15) return t.dirSW;
  if (dy < 0) return t.dirN;
  if (dy > 0) return t.dirS;
  return dx > 0 ? t.dirE : t.dirW;
}

function getConditionLabel(
  cond: TribeCondition,
  t: (typeof TEXTS)['id'] | (typeof TEXTS)['en']
): string {
  switch (cond) {
    case 'CROP_FAILURE':
      return t.condCropFailure;
    case 'ORE_BOOM':
      return t.condOreBoom;
    case 'WOOD_SHORTAGE':
      return t.condWoodShortage;
    case 'FESTIVAL':
      return t.condFestival;
    default:
      return t.condNormal;
  }
}

export function DiplomacyPanel() {
  const tribes = useGameStore((s) => s.tribes);
  const tribeVillagers = useGameStore((s) => s.tribeVillagers);
  const dayCount = useGameStore((s) => s.dayCount);
  const inflationRate = useGameStore((s) => s.inflationRate);
  const engine = useGameStore((s) => s.engine);
  const cameraCenterer = useGameStore((s) => s.cameraCenterer);
  const stockpile = useGameStore((s) => s.stockpile);
  const lang = useGameStore((s) => s.lang);
  const sendTribeTribute = useGameStore((s) => s.sendTribeTribute);
  const executeTribeTrade = useGameStore((s) => s.executeTribeTrade);
  const closePanel = useGameStore((s) => s.closePanel);

  const t = TEXTS[lang];

  const getRelLabel = (rep: number): string => {
    if (rep >= 60) return t.relAlly;
    if (rep >= 25) return t.relFriendly;
    if (rep < -20) return t.relHostile;
    return t.relNeutral;
  };

  const getTributeHint = (id: TribeId): string => {
    if (id === 'rimba') return t.tributeRimba;
    if (id === 'penempa') return t.tributePenempa;
    return t.tributeHilir;
  };

  const getScaleLabel = (id: TribeId): string => {
    if (id === 'penempa') return t.scaleFortress;
    if (id === 'hilir') return t.scaleTradeCity;
    return t.scaleHamlet;
  };

  const getAllyBonus = (id: TribeId): string => {
    if (id === 'rimba') return t.allyRimba;
    if (id === 'penempa') return t.allyPenempa;
    return t.allyHilir;
  };

  return (
    <PixelPanel className="side-panel-right diplomacy-panel">
      <div className="panel-header">
        <span className="panel-header-title">
          <PixelIcon name="diplomacy" size={16} />
          <span>{t.diplomacy}</span>
        </span>
        <PixelButton className="close-btn" onClick={closePanel}>
          <PixelIcon name="cross" size={12} />
        </PixelButton>
      </div>

      <div className="diplomacy-list" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {tribes.map((tribe) => {
          if (!tribe.discovered) {
            return (
              <div
                key={tribe.id}
                className="trade-profile-card"
                style={{ opacity: 0.78, flexDirection: 'column', alignItems: 'flex-start', gap: 4 }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <PixelIcon name="lock" size={14} />
                  <strong>??? ({tribe.biome})</strong>
                </div>
                <div style={{ fontSize: 12 }}>
                  {t.tribeUndiscovered} • {getCompassLabel(tribe.homeTile.x, tribe.homeTile.y, t)}
                </div>
              </div>
            );
          }

          const repPct = Math.round(((tribe.reputation + 100) / 200) * 100);
          const onCooldown = dayCount < tribe.tributeCooldownUntilDay;
          const offers = engine ? engine.tribeSystem.getTribeOffers(tribe.id, inflationRate) : [];

          return (
            <div
              key={tribe.id}
              className="trade-profile-card"
              style={{ flexDirection: 'column', alignItems: 'stretch', gap: 6 }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong>
                  {tribe.cityName ?? tribe.name} ({getScaleLabel(tribe.id)}) • {t.settlementLv}{' '}
                  {tribe.expansionLevel}
                </strong>
                <span style={{ fontSize: 11, fontWeight: 700 }}>
                  {getRelLabel(tribe.reputation)} ({tribe.reputation})
                </span>
              </div>

              <PixelProgressBar value={repPct} />

              <div style={{ fontSize: 11, display: 'flex', justifyContent: 'space-between' }}>
                <span>
                  {getConditionLabel(tribe.activeCondition, t)} •{' '}
                  {tribeVillagers.filter((npc) => npc.tribeId === tribe.id).length} {t.tribeCitizens}
                </span>
                {tribe.reputation >= 60 && (
                  <span style={{ color: '#2d6a2e', fontWeight: 700 }}>{t.allyActive}</span>
                )}
              </div>

              <div style={{ fontSize: 11, opacity: 0.85 }}>{getAllyBonus(tribe.id)}</div>

              <div
                style={{
                  display: 'flex',
                  gap: 8,
                  fontSize: 11,
                  padding: '3px 6px',
                  background: 'rgba(59,38,24,0.08)',
                  borderRadius: 2,
                }}
              >
                <span title={t.wood}>
                  <PixelIcon name="wood" size={12} /> {tribe.stockpile.wood}
                </span>
                <span title={t.bread}>
                  <PixelIcon name="bread" size={12} /> {tribe.stockpile.bread}
                </span>
                <span title={t.ironIngot}>
                  <PixelIcon name="ironIngot" size={12} /> {tribe.stockpile.ironIngot}
                </span>
                <span title={t.coins}>
                  <PixelIcon name="coins" size={12} /> {tribe.stockpile.coins}
                </span>
              </div>

              <div style={{ display: 'flex', gap: 6 }}>
                <PixelButton
                  disabled={onCooldown}
                  title={getTributeHint(tribe.id)}
                  onClick={() => sendTribeTribute(tribe.id)}
                >
                  <span>
                    {onCooldown
                      ? `${t.tributeCooldown} (${tribe.tributeCooldownUntilDay - dayCount}h)`
                      : `${t.sendTribute} (${getTributeHint(tribe.id)})`}
                  </span>
                </PixelButton>

                <PixelButton
                  title={t.focusTribe}
                  onClick={() => cameraCenterer?.(tribe.homeTile.x, tribe.homeTile.y)}
                >
                  <PixelIcon name="explore" size={14} />
                </PixelButton>
              </div>

              {tribe.reputation >= 25 && offers.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginTop: 4 }}>
                  {offers.map((offer) => {
                    const canAfford = stockpile[offer.giveResource] >= offer.giveAmount;
                    return (
                      <div key={offer.id} className="trade-row">
                        <span className="trade-offer-flow">
                          <PixelIcon name={RESOURCE_ICON[offer.giveResource]} size={14} />
                          <span>{offer.giveAmount}</span>
                          <span>→</span>
                          <PixelIcon name={RESOURCE_ICON[offer.receiveResource]} size={14} />
                          <span>{offer.receiveAmount}</span>
                        </span>
                        <PixelButton
                          className="trade-btn"
                          disabled={!canAfford}
                          onClick={() => executeTribeTrade(tribe.id, offer.id)}
                        >
                          {t.tradeBtn}
                        </PixelButton>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </PixelPanel>
  );
}
