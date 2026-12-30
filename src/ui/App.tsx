import { useEffect, useRef } from 'react';
import { SoundEngine } from '../audio/SoundEngine';
import { ColonyRenderer } from '../render/ColonyRenderer';
import { SimulationEngine } from '../sim/SimulationEngine';
import { saveManager } from '../storage/SaveManager';
import { useGameStore } from '../store/useGameStore';
import { HudOverlay } from './HudOverlay';

export function App() {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const rendererRef = useRef<ColonyRenderer | null>(null);

  const bindEngine = useGameStore((s) => s.bindEngine);
  const bindPhotoCapturer = useGameStore((s) => s.bindPhotoCapturer);
  const bindCameraControls = useGameStore((s) => s.bindCameraControls);
  const bindSoundEngine = useGameStore((s) => s.bindSoundEngine);
  const bindPortraits = useGameStore((s) => s.bindPortraits);
  const refreshSaveSlots = useGameStore((s) => s.refreshSaveSlots);
  const setHoveredRoom = useGameStore((s) => s.setHoveredRoom);
  const setHoveredBed = useGameStore((s) => s.setHoveredBed);
  const showGrid = useGameStore((s) => s.showGrid);
  const proximityHide = useGameStore((s) => s.proximityHide);
  const activeTool = useGameStore((s) => s.activeTool);

  useEffect(() => {
    const container = stageRef.current;
    if (!container) return;

    const engine = new SimulationEngine(2026);
    const unbind = bindEngine(engine);

    const renderer = new ColonyRenderer(engine, container);
    rendererRef.current = renderer;
    renderer.setPortraitsReadyListener((merchants, villagers) => {
      bindPortraits(merchants, villagers);
    });
    const state = useGameStore.getState();
    void renderer.init(state.showGrid, state.proximityHide);
    bindPhotoCapturer(() => renderer.captureVillagePhoto());
    bindCameraControls(
      (tx, ty) => renderer.centerOnTile(tx, ty),
      () => renderer.getViewportTileBounds()
    );
    renderer.setHoverRoomListener((room) => setHoveredRoom(room));
    renderer.setHoverBedListener((bed) => setHoveredBed(bed));

    const sound = new SoundEngine();
    bindSoundEngine(sound);
    const unbindSound = engine.subscribeSound((payload) => {
      sound.play(payload, renderer.getCameraFocus());
    });
    const unbindAmbient = engine.subscribe((snap) => {
      sound.updateAmbient(snap.isNight, snap.weather);
    });
    const unlockAudio = () => sound.unlock();
    window.addEventListener('pointerdown', unlockAudio, { once: true });

    const unbindNewDay = engine.subscribeNewDay((snap) => {
      void saveManager
        .saveSlot('autosave', engine.exportState())
        .then(() => refreshSaveSlots())
        .catch(() => {});
      const frameUrl = renderer.captureTimelapseFrame();
      if (frameUrl) {
        void saveManager
          .appendTimelapseFrame(`Tahun ${snap.year} • Hari ${snap.dayCount}`, frameUrl)
          .catch(() => {});
      }
    });

    void saveManager
      .migrateLegacyLocalStorage()
      .then(async () => {
        const auto = await saveManager.loadSlot('autosave');
        if (auto && engine.importState(auto)) {
          if (auto.lastSavedRealTimeMs) {
            engine.simulateOfflineCatchUp(Date.now() - auto.lastSavedRealTimeMs);
          }
        }
        await refreshSaveSlots();
      })
      .catch(() => {});

    const autoSaveTimer = window.setInterval(() => {
      void saveManager.saveSlot('autosave', engine.exportState()).catch(() => {});
    }, 10000);

    const onBeforeUnload = () => {
      void saveManager.saveSlot('autosave', engine.exportState()).catch(() => {});
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        void saveManager.saveSlot('autosave', engine.exportState()).catch(() => {});
      }
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      renderer.setHoverRoomListener(null);
      renderer.setHoverBedListener(null);
      renderer.setPortraitsReadyListener(null);
      window.removeEventListener('pointerdown', unlockAudio);
      window.removeEventListener('beforeunload', onBeforeUnload);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.clearInterval(autoSaveTimer);
      unbindNewDay();
      unbindAmbient();
      unbindSound();
      bindSoundEngine(null);
      sound.destroy();
      bindPhotoCapturer(null);
      bindCameraControls(null, null);
      unbind();
      renderer.destroy();
      engine.destroy();
      rendererRef.current = null;
    };
  }, [
    bindCameraControls,
    bindEngine,
    bindPhotoCapturer,
    bindPortraits,
    bindSoundEngine,
    refreshSaveSlots,
    setHoveredBed,
    setHoveredRoom,
  ]);

  useEffect(() => {
    rendererRef.current?.setGridVisible(showGrid);
  }, [showGrid]);

  useEffect(() => {
    rendererRef.current?.setProximityHideEnabled(proximityHide);
  }, [proximityHide]);

  useEffect(() => {
    rendererRef.current?.setToolMode(activeTool);
  }, [activeTool]);

  return (
    <div className="game-viewport">
      <div ref={stageRef} className="pixi-stage" />
      <HudOverlay />
    </div>
  );
}
