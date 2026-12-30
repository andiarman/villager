import { create } from 'zustand';
import type { SoundEngine } from '../audio/SoundEngine';
import type { SimulationEngine } from '../sim/SimulationEngine';
import type {
  BedHoverInfo,
  DemographicStats,
  EconomyHistoryPoint,
  ExtremeWeatherType,
  FollowTarget,
  GuildId,
  JobCategory,
  MerchantFacing,
  MerchantId,
  MerchantInfo,
  MerchantPhase,
  OutpostInfo,
  RoomInfo,
  SeasonType,
  SerializedSimState,
  SimSpeed,
  Stockpile,
  TierStatus,
  ToolMode,
  TradeOffer,
  TribeId,
  TribeState,
  TribeVillager,
  ActiveRumor,
  VillageEvent,
  VillagerEntity,
  VillagerVariant,
  WeatherType,
  WorldLogEntry,
} from '../sim/types';
import { saveManager, type SaveSlotId, type SaveSlotMeta } from '../storage/SaveManager';
import { TEXTS, type LangCode } from '../ui/i18n';

export type SidePanelType = 'none' | 'build' | 'jobs' | 'trade' | 'diplomacy' | 'settings' | 'tier';

interface GameUIState {
  tick: number;
  gameSeconds: number;
  dayCount: number;
  year: number;
  season: SeasonType;
  seasonTransition: number;
  dayOfSeason: number;
  timeOfDay: number;
  isNight: boolean;
  weather: WeatherType;
  weatherWarning: ExtremeWeatherType | null;
  dismissedWarning: boolean;
  dismissWarning: () => void;
  speed: SimSpeed;
  population: number;
  happiness: number;
  stockpile: Stockpile;
  stockpileCapacity: number;
  tierStatus: TierStatus;
  hoveredRoom: RoomInfo | null;
  hoveredBed: BedHoverInfo | null;
  activeTaskCount: number;
  merchantRefreshSeconds: number;
  activeMerchant: MerchantInfo;
  merchantPhase: MerchantPhase;
  merchantFacing: MerchantFacing;
  tradeOffers: readonly TradeOffer[];
  activeEvent: VillageEvent | null;
  ruinNotification: { id: number; text: string } | null;
  hudNotice: {
    id: number;
    kind: 'ruin_discovered' | 'unreachable' | 'tribe_discovered' | 'storm_cinder';
    label?: string;
  } | null;
  covenantCompleted: boolean;
  autoMaintainEnabled: boolean;
  observerMode: boolean;
  observerPanelOpen: boolean;
  followTarget: FollowTarget;
  inflationRate: number;
  globalMoneySupply: number;
  globalGoodsIndex: number;
  totalWorldTrees: number;
  economyHistory: readonly EconomyHistoryPoint[];
  worldLog: readonly WorldLogEntry[];
  demographicStats: DemographicStats;
  colonyExtinct: boolean;
  ruinsExploredCount: number;
  victoryDismissed: boolean;
  tribes: readonly TribeState[];
  tribeVillagers: readonly TribeVillager[];
  activeRumor: ActiveRumor | null;
  outposts: readonly OutpostInfo[];
  guildPriorities: Record<GuildId, Record<JobCategory, boolean>>;
  villagers: readonly VillagerEntity[];
  showGrid: boolean;
  proximityHide: boolean;
  audioMuted: boolean;
  sfxVolume: number;
  ambientVolume: number;
  activeTool: ToolMode;
  openPanel: SidePanelType;
  lang: LangCode;
  hideUI: boolean;
  saveStatus: string | null;
  saveSlots: Partial<Record<SaveSlotId, SaveSlotMeta>>;
  timelapseOpen: boolean;
  merchantPortraits: Partial<Record<MerchantId, string>>;
  villagerPortraits: Partial<Record<VillagerVariant, string>>;
  engine: SimulationEngine | null;
  soundEngine: SoundEngine | null;
  photoCapturer: (() => string | null) | null;
  cameraCenterer: ((tileX: number, tileY: number) => void) | null;
  viewportBoundsGetter: (() => { minX: number; minY: number; maxX: number; maxY: number }) | null;

  bindEngine: (engine: SimulationEngine) => () => void;
  bindPhotoCapturer: (fn: (() => string | null) | null) => void;
  bindCameraControls: (
    centerer: ((tileX: number, tileY: number) => void) | null,
    boundsGetter: (() => { minX: number; minY: number; maxX: number; maxY: number }) | null
  ) => void;
  bindSoundEngine: (sound: SoundEngine | null) => void;
  bindPortraits: (
    merchants: Record<MerchantId, string>,
    villagers: Record<VillagerVariant, string>
  ) => void;
  toggleAudio: () => void;
  setSfxVolume: (vol: number) => void;
  setAmbientVolume: (vol: number) => void;
  setSpeed: (speed: SimSpeed) => void;
  toggleGrid: () => void;
  toggleProximityHide: () => void;
  setActiveTool: (mode: ToolMode) => void;
  togglePanel: (panel: Exclude<SidePanelType, 'none'>) => void;
  closePanel: () => void;
  setVillagerPriority: (villagerId: string, category: JobCategory, enabled: boolean) => void;
  setGuildPriority: (guildId: GuildId, category: JobCategory, enabled: boolean) => void;
  setVillagerGuild: (villagerId: string, guildId: GuildId) => void;
  setVillagerOutpost: (villagerId: string, outpostId: string | null) => void;
  setAutoMaintain: (enabled: boolean) => void;
  toggleObserverMode: () => void;
  setObserverPanelOpen: (open: boolean) => void;
  setFollowTarget: (target: FollowTarget) => void;
  reviveColonyPioneers: () => void;
  queueCookBread: () => void;
  queueSmeltIron: () => void;
  queueCraftTool: () => void;
  upgradeVillageTier: () => void;
  resolveVillageEvent: (accept: boolean) => void;
  dismissRuinNotification: () => void;
  dismissHudNotice: () => void;
  executeTrade: (offerId: string) => void;
  sendTribeTribute: (tribeId: TribeId) => void;
  executeTribeTrade: (tribeId: TribeId, offerId: string) => void;
  toggleLang: () => void;
  toggleHideUI: () => void;
  refreshSaveSlots: () => Promise<void>;
  saveToSlot: (slotId: SaveSlotId) => Promise<void>;
  loadFromSlot: (slotId: SaveSlotId) => Promise<void>;
  deleteSaveSlot: (slotId: SaveSlotId) => Promise<void>;
  exportSaveFile: () => void;
  importSaveFile: (file: File) => Promise<void>;
  setTimelapseOpen: (open: boolean) => void;
  dismissVictoryModal: () => void;
  takeVillagePhoto: () => void;
  setHoveredRoom: (room: RoomInfo | null) => void;
  setHoveredBed: (bed: BedHoverInfo | null) => void;
  setDevSeason: (season: SeasonType) => void;
  setDevTransition: (blend: number | null) => void;
  setDevWeather: (weather: WeatherType) => void;
  setDevTimeOfDay: (timeOfDay: number) => void;
  setDevRevealAllFog: () => void;
  resetDevOverrides: () => void;
}

export const useGameStore = create<GameUIState>((set, get) => ({
  tick: 0,
  gameSeconds: 0,
  dayCount: 1,
  year: 1,
  season: 'SPRING',
  seasonTransition: 0,
  dayOfSeason: 1,
  timeOfDay: 0.28,
  isNight: false,
  weather: 'CLEAR',
  weatherWarning: null,
  dismissedWarning: false,
  speed: 1,
  population: 3,
  happiness: 80,
  stockpile: {
    wood: 24,
    ore: 6,
    wheat: 6,
    bread: 4,
    coins: 10,
    ironIngot: 0,
    ironTool: 0,
    ancientEmber: 0,
    ancientBlueprint: 0,
  },
  stockpileCapacity: 100,
  tierStatus: {
    tier: 1,
    maxVillagers: 5,
    nextTier: 2,
    upgradeCostCoins: 40,
    requirements: [],
    canUpgrade: false,
  },
  hoveredRoom: null,
  hoveredBed: null,
  activeTaskCount: 0,
  merchantRefreshSeconds: 60,
  activeMerchant: { id: 'pak_budi', name: 'Pak Budi', roleKey: 'roleWriter', accentColor: '#6b8e4e' },
  merchantPhase: 'PARKED',
  merchantFacing: 'left',
  tradeOffers: [],
  activeEvent: null,
  ruinNotification: null,
  hudNotice: null,
  covenantCompleted: false,
  autoMaintainEnabled: true,
  observerMode: false,
  observerPanelOpen: false,
  followTarget: null,
  inflationRate: 1.0,
  globalMoneySupply: 0,
  globalGoodsIndex: 0,
  totalWorldTrees: 0,
  economyHistory: [],
  worldLog: [],
  demographicStats: {
    totalBirths: 0,
    deathsStarvation: 0,
    deathsCold: 0,
    deathsOldAge: 0,
    deathsPlague: 0,
  },
  colonyExtinct: false,
  ruinsExploredCount: 0,
  victoryDismissed: false,
  tribes: [],
  tribeVillagers: [],
  activeRumor: null,
  outposts: [],
  guildPriorities: {
    general: { build: true, farm: true, gather: true, cook: true },
    builders: { build: true, farm: false, gather: false, cook: true },
    harvesters: { build: false, farm: true, gather: false, cook: true },
    explorers: { build: false, farm: false, gather: true, cook: false },
  },
  villagers: [],
  showGrid: false,
  proximityHide: true,
  audioMuted: false,
  sfxVolume: 0.8,
  ambientVolume: 0.5,
  activeTool: 'none',
  openPanel: 'none',
  lang: 'id',
  hideUI: false,
  saveStatus: null,
  saveSlots: {},
  timelapseOpen: false,
  merchantPortraits: {},
  villagerPortraits: {},
  engine: null,
  soundEngine: null,
  photoCapturer: null,
  cameraCenterer: null,
  viewportBoundsGetter: null,

  bindEngine: (engine) => {
    set({ engine });
    const unsubscribe = engine.subscribe((snap) => {
      set((prev) => ({
        tick: snap.tick,
        gameSeconds: snap.gameSeconds,
        dayCount: snap.dayCount,
        year: snap.year,
        season: snap.season,
        seasonTransition: snap.seasonTransition,
        dayOfSeason: snap.dayOfSeason,
        timeOfDay: snap.timeOfDay,
        isNight: snap.isNight,
        weather: snap.weather,
        weatherWarning: snap.weatherWarning,
        dismissedWarning: snap.weatherWarning ? prev.dismissedWarning : false,
        speed: snap.speed,
        population: snap.population,
        happiness: snap.happiness,
        stockpile: snap.stockpile,
        stockpileCapacity: snap.stockpileCapacity,
        tierStatus: snap.tierStatus,
        activeTaskCount: snap.activeTaskCount,
        merchantRefreshSeconds: snap.merchantRefreshSeconds,
        activeMerchant: snap.activeMerchant,
        merchantPhase: snap.merchantPhase,
        merchantFacing: snap.merchantFacing,
        tradeOffers: snap.tradeOffers,
        activeEvent: snap.activeEvent,
        ruinNotification: snap.ruinNotification,
        hudNotice: snap.hudNotice,
        covenantCompleted: snap.covenantCompleted,
        autoMaintainEnabled: snap.autoMaintainEnabled,
        observerMode: snap.observerMode,
        inflationRate: snap.inflationRate,
        globalMoneySupply: snap.globalMoneySupply,
        globalGoodsIndex: snap.globalGoodsIndex,
        totalWorldTrees: snap.totalWorldTrees,
        economyHistory: snap.economyHistory,
        worldLog: snap.worldLog,
        demographicStats: snap.demographicStats,
        colonyExtinct: snap.colonyExtinct,
        ruinsExploredCount: snap.ruinsExploredCount,
        tribes: snap.tribes,
        tribeVillagers: snap.tribeVillagers,
        activeRumor: snap.activeRumor,
        outposts: snap.outposts,
        guildPriorities: snap.guildPriorities,
        villagers: snap.villagers,
      }));
    });
    return () => {
      unsubscribe();
      set({ engine: null });
    };
  },

  dismissWarning: () => {
    set({ dismissedWarning: true });
  },

  bindPhotoCapturer: (fn) => {
    set({ photoCapturer: fn });
  },

  bindCameraControls: (centerer, boundsGetter) => {
    set({ cameraCenterer: centerer, viewportBoundsGetter: boundsGetter });
  },

  bindPortraits: (merchants, villagers) => {
    set({ merchantPortraits: merchants, villagerPortraits: villagers });
  },

  bindSoundEngine: (sound) => {
    set({ soundEngine: sound });
    if (sound) {
      const { audioMuted, sfxVolume, ambientVolume } = get();
      sound.setMuted(audioMuted);
      sound.setSfxVolume(sfxVolume);
      sound.setAmbientVolume(ambientVolume);
    }
  },

  toggleAudio: () => {
    set((state) => {
      const next = !state.audioMuted;
      state.soundEngine?.setMuted(next);
      return { audioMuted: next };
    });
  },

  toggleObserverMode: () => {
    const next = !get().observerMode;
    get().engine?.setObserverMode(next);
    set((state) => ({
      observerMode: next,
      observerPanelOpen: next ? true : false,
      openPanel: next && state.openPanel === 'build' ? 'none' : state.openPanel,
      activeTool: next ? 'none' : state.activeTool,
    }));
  },

  setObserverPanelOpen: (open) => {
    set({ observerPanelOpen: open });
  },

  setFollowTarget: (target) => {
    set({ followTarget: target });
  },

  reviveColonyPioneers: () => {
    get().engine?.reviveColonyPioneers();
  },

  setSfxVolume: (vol) => {
    get().soundEngine?.setSfxVolume(vol);
    set({ sfxVolume: vol });
  },

  setAmbientVolume: (vol) => {
    get().soundEngine?.setAmbientVolume(vol);
    set({ ambientVolume: vol });
  },

  setSpeed: (speed) => {
    get().engine?.setSpeed(speed);
  },

  toggleGrid: () => {
    set((state) => ({ showGrid: !state.showGrid }));
  },

  toggleProximityHide: () => {
    set((state) => ({ proximityHide: !state.proximityHide }));
  },

  setActiveTool: (mode) => {
    set((state) => ({
      activeTool: state.activeTool === mode ? 'none' : mode,
    }));
  },

  togglePanel: (panel) => {
    set((state) => ({
      openPanel: state.openPanel === panel ? 'none' : panel,
      saveStatus: null,
    }));
  },

  closePanel: () => {
    set({ openPanel: 'none', saveStatus: null });
  },

  setVillagerPriority: (villagerId, category, enabled) => {
    get().engine?.setVillagerPriority(villagerId, category, enabled);
  },
  setGuildPriority: (guildId, category, enabled) => {
    get().engine?.setGuildPriority(guildId, category, enabled);
  },
  setVillagerGuild: (villagerId, guildId) => {
    get().engine?.setVillagerGuild(villagerId, guildId);
  },
  setVillagerOutpost: (villagerId, outpostId) => {
    get().engine?.setVillagerOutpost(villagerId, outpostId);
  },
  setAutoMaintain: (enabled) => {
    get().engine?.setAutoMaintain(enabled);
  },

  queueCookBread: () => {
    get().engine?.queueCookBread();
  },

  queueSmeltIron: () => {
    get().engine?.queueSmeltIron();
  },

  queueCraftTool: () => {
    get().engine?.queueCraftTool();
  },

  upgradeVillageTier: () => {
    get().engine?.upgradeVillageTier();
  },

  resolveVillageEvent: (accept) => {
    get().engine?.resolveVillageEvent(accept);
  },

  dismissRuinNotification: () => {
    get().engine?.dismissRuinNotification();
  },
  dismissHudNotice: () => {
    get().engine?.dismissHudNotice();
  },

  executeTrade: (offerId) => {
    get().engine?.executeTrade(offerId);
  },
  sendTribeTribute: (tribeId) => {
    get().engine?.sendTribeTribute(tribeId);
  },
  executeTribeTrade: (tribeId, offerId) => {
    get().engine?.executeTribeTrade(tribeId, offerId);
  },

  toggleLang: () => {
    set((state) => ({ lang: state.lang === 'id' ? 'en' : 'id', saveStatus: null }));
  },

  toggleHideUI: () => {
    set((state) => ({ hideUI: !state.hideUI }));
  },

  refreshSaveSlots: async () => {
    try {
      const slots = await saveManager.listSlots();
      set({ saveSlots: slots });
    } catch {
      // ignore IndexedDB unavailable
    }
  },

  saveToSlot: async (slotId) => {
    const { engine, lang, refreshSaveSlots } = get();
    if (!engine) return;
    await saveManager.saveSlot(slotId, engine.exportState());
    await refreshSaveSlots();
    set({ saveStatus: TEXTS[lang].savedOk });
  },

  loadFromSlot: async (slotId) => {
    const { engine, lang } = get();
    if (!engine) return;
    const saved = await saveManager.loadSlot(slotId);
    if (!saved) {
      set({ saveStatus: TEXTS[lang].noSave });
      return;
    }
    engine.importState(saved);
    set({ saveStatus: TEXTS[lang].loadedOk });
  },

  deleteSaveSlot: async (slotId) => {
    const { lang, refreshSaveSlots } = get();
    await saveManager.deleteSlot(slotId);
    await refreshSaveSlots();
    set({ saveStatus: TEXTS[lang].deletedOk });
  },

  exportSaveFile: () => {
    const { engine, lang } = get();
    if (!engine) return;
    const data = engine.exportState();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `colony-60x60-y${data.year}-d${data.dayCount}.json`;
    link.click();
    URL.revokeObjectURL(url);
    set({ saveStatus: TEXTS[lang].savedOk });
  },

  importSaveFile: async (file) => {
    const { engine, lang } = get();
    if (!engine) return;
    try {
      const raw = await file.text();
      const parsed = JSON.parse(raw) as SerializedSimState;
      if (!parsed || typeof parsed.dayCount !== 'number' || !Array.isArray(parsed.villagers)) {
        set({ saveStatus: TEXTS[lang].importErr });
        return;
      }
      engine.importState(parsed);
      set({ saveStatus: TEXTS[lang].importOk });
    } catch {
      set({ saveStatus: TEXTS[lang].importErr });
    }
  },

  setTimelapseOpen: (open) => set({ timelapseOpen: open }),
  dismissVictoryModal: () => set({ victoryDismissed: true }),

  takeVillagePhoto: () => {
    const { photoCapturer, lang } = get();
    if (!photoCapturer) return;
    const dataUrl = photoCapturer();
    if (!dataUrl) return;
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = 'foto-desa-60x60.png';
    link.click();
    set({ saveStatus: TEXTS[lang].photoOk });
  },

  setHoveredRoom: (room) => set({ hoveredRoom: room }),
  setHoveredBed: (bed) => set({ hoveredBed: bed }),
  setDevSeason: (season) => get().engine?.setDevSeason(season),
  setDevTransition: (blend) => get().engine?.setDevTransition(blend),
  setDevWeather: (weather) => get().engine?.setDevWeather(weather),
  setDevTimeOfDay: (timeOfDay) => get().engine?.setDevTimeOfDay(timeOfDay),
  setDevRevealAllFog: () => get().engine?.setDevRevealAllFog(),
  resetDevOverrides: () => get().engine?.resetDevOverrides(),
}));
