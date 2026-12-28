import { useEffect, useRef, useState } from 'react';
import type { SaveSlotId } from '../storage/SaveManager';
import { useGameStore } from '../store/useGameStore';
import { PixelIcon } from './PixelIcons';
import { PixelButton, PixelPanel } from './PixelUI';
import { SEASON_LABELS, TEXTS } from './i18n';

type SettingsTab = 'general' | 'saves' | 'village';

const SLOT_ORDER: readonly SaveSlotId[] = ['autosave', 'slot_1', 'slot_2', 'slot_3'];

export function SettingsPanel() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [activeTab, setActiveTab] = useState<SettingsTab>('general');

  const lang = useGameStore((s) => s.lang);
  const audioMuted = useGameStore((s) => s.audioMuted);
  const sfxVolume = useGameStore((s) => s.sfxVolume);
  const ambientVolume = useGameStore((s) => s.ambientVolume);
  const proximityHide = useGameStore((s) => s.proximityHide);
  const saveStatus = useGameStore((s) => s.saveStatus);
  const saveSlots = useGameStore((s) => s.saveSlots);

  const toggleLang = useGameStore((s) => s.toggleLang);
  const toggleAudio = useGameStore((s) => s.toggleAudio);
  const setSfxVolume = useGameStore((s) => s.setSfxVolume);
  const setAmbientVolume = useGameStore((s) => s.setAmbientVolume);
  const toggleProximityHide = useGameStore((s) => s.toggleProximityHide);
  const refreshSaveSlots = useGameStore((s) => s.refreshSaveSlots);
  const saveToSlot = useGameStore((s) => s.saveToSlot);
  const loadFromSlot = useGameStore((s) => s.loadFromSlot);
  const deleteSaveSlot = useGameStore((s) => s.deleteSaveSlot);
  const exportSaveFile = useGameStore((s) => s.exportSaveFile);
  const importSaveFile = useGameStore((s) => s.importSaveFile);
  const setTimelapseOpen = useGameStore((s) => s.setTimelapseOpen);
  const takeVillagePhoto = useGameStore((s) => s.takeVillagePhoto);
  const toggleHideUI = useGameStore((s) => s.toggleHideUI);
  const closePanel = useGameStore((s) => s.closePanel);

  const t = TEXTS[lang];

  useEffect(() => {
    void refreshSaveSlots();
  }, [refreshSaveSlots]);

  const getSlotTitle = (slotId: SaveSlotId): string => {
    switch (slotId) {
      case 'autosave':
        return t.slotAuto;
      case 'slot_1':
        return t.slot1;
      case 'slot_2':
        return t.slot2;
      case 'slot_3':
        return t.slot3;
    }
  };

  return (
    <PixelPanel className="side-panel-right settings-panel">
      <div className="panel-header">
        <span className="panel-header-title">
          <PixelIcon name="gear" size={14} />
          <span>{t.settings}</span>
        </span>
        <PixelButton className="close-btn" onClick={closePanel}>
          <PixelIcon name="cross" size={10} />
        </PixelButton>
      </div>

      <div className="panel-tabs cols-3">
        <PixelButton
          className="tab-btn"
          active={activeTab === 'general'}
          onClick={() => setActiveTab('general')}
        >
          {t.tabGeneral}
        </PixelButton>
        <PixelButton
          className="tab-btn"
          active={activeTab === 'saves'}
          onClick={() => setActiveTab('saves')}
        >
          {t.tabSaves}
        </PixelButton>
        <PixelButton
          className="tab-btn"
          active={activeTab === 'village'}
          onClick={() => setActiveTab('village')}
        >
          {t.tabVillage}
        </PixelButton>
      </div>

      {activeTab === 'general' && (
        <div className="settings-list">
          <PixelButton className="settings-btn" onClick={toggleAudio}>
            <PixelIcon name={audioMuted ? 'speakerOff' : 'speaker'} size={14} />
            <span>
              {t.audio}: {audioMuted ? t.off : t.on}
            </span>
          </PixelButton>

          <div className="settings-slider-group">
            <label className="settings-slider-row">
              <span>
                {t.sfxVolume}: {Math.round(sfxVolume * 100)}%
              </span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={sfxVolume}
                onChange={(e) => setSfxVolume(Number(e.target.value))}
              />
            </label>
            <label className="settings-slider-row">
              <span>
                {t.ambientVolume}: {Math.round(ambientVolume * 100)}%
              </span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={ambientVolume}
                onChange={(e) => setAmbientVolume(Number(e.target.value))}
              />
            </label>
          </div>

          <PixelButton className="settings-btn" onClick={toggleLang}>
            <PixelIcon name="globe" size={14} />
            <span>{t.language}</span>
          </PixelButton>

          <PixelButton className="settings-btn" active={proximityHide} onClick={toggleProximityHide}>
            <PixelIcon name="eye" size={14} />
            <span>
              {t.hideNear}: {proximityHide ? t.on : t.off}
            </span>
          </PixelButton>
        </div>
      )}

      {activeTab === 'saves' && (
        <div className="settings-list">
          <div className="save-slots-list">
            {SLOT_ORDER.map((slotId) => {
              const meta = saveSlots[slotId];
              return (
                <div key={slotId} className="save-slot-row">
                  <div className="save-slot-info">
                    <strong>{getSlotTitle(slotId)}</strong>
                    <span className="save-slot-meta">
                      {meta
                        ? `Th.${meta.year} • ${SEASON_LABELS[lang][meta.season]} • H.${meta.dayOfSeason} • Tier ${meta.tier}`
                        : t.emptySlot}
                    </span>
                  </div>
                  <div className="save-slot-actions">
                    {slotId !== 'autosave' && (
                      <PixelButton
                        className="slot-mini-btn"
                        onClick={() => void saveToSlot(slotId)}
                      >
                        <PixelIcon name="save" size={12} />
                        <span>{t.saveBtn}</span>
                      </PixelButton>
                    )}
                    <PixelButton
                      className="slot-mini-btn"
                      disabled={!meta}
                      onClick={() => void loadFromSlot(slotId)}
                    >
                      <PixelIcon name="load" size={12} />
                      <span>{t.loadBtn}</span>
                    </PixelButton>
                    <PixelButton
                      className="slot-mini-btn"
                      disabled={!meta}
                      onClick={() => void deleteSaveSlot(slotId)}
                    >
                      <PixelIcon name="trash" size={12} />
                      <span>{t.deleteBtn}</span>
                    </PixelButton>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="settings-row-2">
            <PixelButton className="settings-btn" onClick={exportSaveFile}>
              <PixelIcon name="export" size={14} />
              <span>{t.exportFile}</span>
            </PixelButton>
            <PixelButton
              className="settings-btn"
              onClick={() => fileInputRef.current?.click()}
            >
              <PixelIcon name="import" size={14} />
              <span>{t.importFile}</span>
            </PixelButton>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              style={{ display: 'none' }}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void importSaveFile(file);
                e.target.value = '';
              }}
            />
          </div>
        </div>
      )}

      {activeTab === 'village' && (
        <div className="settings-list">
          <PixelButton className="settings-btn" onClick={takeVillagePhoto}>
            <PixelIcon name="camera" size={14} />
            <span>{t.photoVillage} (PNG)</span>
          </PixelButton>
          <PixelButton className="settings-btn" onClick={() => setTimelapseOpen(true)}>
            <PixelIcon name="film" size={14} />
            <span>{t.timelapseBtn}</span>
          </PixelButton>
          <PixelButton className="settings-btn" onClick={toggleHideUI}>
            <PixelIcon name="eye" size={14} />
            <span>{t.hideUI}</span>
          </PixelButton>
        </div>
      )}

      {saveStatus && <div className="settings-status">{saveStatus}</div>}
    </PixelPanel>
  );
}
