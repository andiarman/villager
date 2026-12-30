import { useGameStore } from '../store/useGameStore';
import { PixelIcon } from './PixelIcons';
import { PixelButton, PixelPanel } from './PixelUI';
import { TEXTS } from './i18n';

export function VictoryModal() {
  const covenantCompleted = useGameStore((s) => s.covenantCompleted);
  const victoryDismissed = useGameStore((s) => s.victoryDismissed);
  const year = useGameStore((s) => s.year);
  const dayCount = useGameStore((s) => s.dayCount);
  const population = useGameStore((s) => s.population);
  const tribes = useGameStore((s) => s.tribes);
  const ruinsExploredCount = useGameStore((s) => s.ruinsExploredCount);
  const outposts = useGameStore((s) => s.outposts);
  const lang = useGameStore((s) => s.lang);
  const dismissVictoryModal = useGameStore((s) => s.dismissVictoryModal);
  const setTimelapseOpen = useGameStore((s) => s.setTimelapseOpen);

  if (!covenantCompleted || victoryDismissed) return null;

  const t = TEXTS[lang];
  const alliedCount = tribes.filter((tr) => tr.reputation >= 60).length;

  return (
    <div className="modal-backdrop">
      <PixelPanel className="timelapse-modal">
        <div style={{ maxWidth: 440 }}>
        <div className="panel-header">
          <span className="panel-header-title">
            <PixelIcon name="crown" size={18} />
            <span>{t.victoryTitle}</span>
          </span>
          <PixelButton className="close-btn" onClick={dismissVictoryModal}>
            <PixelIcon name="cross" size={12} />
          </PixelButton>
        </div>

        <div style={{ fontSize: 13, lineHeight: 1.45, marginBottom: 12 }}>
          {t.victoryNarrative}
        </div>

        <div className="warehouse-grid" style={{ marginBottom: 14 }}>
          <div className="warehouse-row">
            <span>{t.victoryTime}</span>
            <strong>
              {t.year} {year} • {dayCount} {t.day}
            </strong>
          </div>
          <div className="warehouse-row">
            <span>{t.victoryPop}</span>
            <strong>{population}</strong>
          </div>
          <div className="warehouse-row">
            <span>{t.victoryAllies}</span>
            <strong>{alliedCount} / 3</strong>
          </div>
          <div className="warehouse-row">
            <span>{t.victoryRuins}</span>
            <strong>{ruinsExploredCount}</strong>
          </div>
          <div className="warehouse-row">
            <span>{t.victoryOutposts}</span>
            <strong>{outposts.length}</strong>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
          <PixelButton
            onClick={() => {
              dismissVictoryModal();
              setTimelapseOpen(true);
            }}
          >
            <PixelIcon name="film" size={14} />
            <span>{t.victoryTimelapse}</span>
          </PixelButton>
          <PixelButton active onClick={dismissVictoryModal}>
            <span>{t.victoryContinue}</span>
          </PixelButton>
        </div>
        </div>
      </PixelPanel>
    </div>
  );
}
