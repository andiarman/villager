import { World } from 'miniplex';
import { AutonomousMayorSystem } from './AutonomousMayorSystem';
import { InfluenceMapSystem } from './ai/InfluenceMapSystem';
import { getWorldZone } from './ChunkSystem';
import { EconomySystem } from './EconomySystem';
import { EventSystem } from './EventSystem';
import { FogOfWarSystem } from './FogOfWarSystem';
import { GridSystem } from './GridSystem';
import { GuildSystem } from './GuildSystem';
import { MERCHANT_PARKING_TILE, MerchantSystem } from './MerchantSystem';
import { OutpostSystem } from './OutpostSystem';
import { PathfindingClient } from './PathfindingClient';
import { getMaxVillagersForTier, ProgressionSystem } from './ProgressionSystem';
import { RoomSystem } from './RoomSystem';
import { SEASONS_ORDER, SeasonSystem } from './SeasonSystem';
import { TaskManager } from './TaskManager';
import { TribeSystem } from './TribeSystem';
import { WeatherSystem } from './WeatherSystem';
import {
  TICKS_PER_DAY,
  type BedHoverInfo,
  type CarryItemType,
  type DeathCause,
  type DemographicStats,
  type GuildId,
  type IdleActivity,
  JobCategory,
  type LifeStage,
  SeasonType,
  SerializedSimState,
  SimSnapshot,
  SimSoundEvent,
  SimSpeed,
  SoundPayload,
  Stockpile,
  TaskItem,
  ToolMode,
  TribeId,
  VillagerEntity,
  VillagerTrait,
  WeatherType,
  WorldLogKind,
} from './types';

export type SimListener = (snapshot: SimSnapshot) => void;
export type SoundListener = (payload: SoundPayload) => void;
export type NewDayListener = (snapshot: SimSnapshot) => void;

const FIXED_TICK_MS = 100;
const UI_NOTIFY_INTERVAL_MS = 125;
const VILLAGER_SPEED_TILES_PER_TICK = 0.28;
const MERCHANT_ROTATION_TICKS = TICKS_PER_DAY;
const DAY_LENGTH_TICKS = TICKS_PER_DAY; // 2400 ticks full day-night cycle

const TRAITS_POOL: readonly VillagerTrait[] = [
  'HARDWORKER',
  'COLD_RESISTANT',
  'FRUGAL',
  'CHEERFUL',
];
const JOB_KEYS: readonly JobCategory[] = ['build', 'farm', 'gather', 'cook'];

const RECRUIT_NAMES: { name: string; variant: 'hana' | 'budi' | 'eight' }[] = [
  { name: 'Sari', variant: 'hana' },
  { name: 'Raka', variant: 'budi' },
  { name: 'Dewi', variant: 'hana' },
  { name: 'Tono', variant: 'eight' },
  { name: 'Laras', variant: 'hana' },
  { name: 'Bagas', variant: 'budi' },
  { name: 'Nadia', variant: 'hana' },
  { name: 'Wira', variant: 'eight' },
];
const DAYS_PER_YEAR = 48;

const TOOL_COST: Partial<
  Record<
    ToolMode,
    { wood?: number; ore?: number; ironIngot?: number; ancientEmber?: number; ancientBlueprint?: number }
  >
> = {
  build_wall: { wood: 2 },
  build_door: { wood: 2 },
  build_floor: { wood: 1 },
  build_road: { ore: 1 },
  build_bridge: { wood: 2 },
  build_bed: { wood: 3 },
  build_crate: { wood: 2 },
  build_fence: { wood: 1 },
  build_torch: { wood: 1 },
  build_flower_pot: { wood: 1 },
  build_oven: { wood: 2, ore: 1 },
  build_smelter: { wood: 3, ore: 3 },
  build_anvil: { wood: 2, ironIngot: 2 },
  build_watchtower: { wood: 4, ore: 2 },
  build_outpost: { wood: 6, ore: 4, ironIngot: 1 },
  build_blast_furnace: { wood: 6, ore: 6, ironIngot: 3, ancientBlueprint: 1 },
  build_watermill: { wood: 6, ore: 4, ironIngot: 2, ancientBlueprint: 1 },
  build_covenant_hall: { wood: 12, ore: 8, ironIngot: 4, ancientEmber: 2, ancientBlueprint: 2 },
};

export class SimulationEngine {
  public readonly grid: GridSystem;
  public readonly fogSystem = new FogOfWarSystem();
  public readonly world = new World<VillagerEntity>();
  public readonly taskManager = new TaskManager();
  public readonly roomSystem = new RoomSystem();
  public readonly progressionSystem = new ProgressionSystem();
  public readonly merchantSystem = new MerchantSystem();
  public readonly eventSystem = new EventSystem();
  public readonly seasonSystem = new SeasonSystem();
  public readonly weatherSystem = new WeatherSystem();
  public readonly tribeSystem: TribeSystem;
  public readonly outpostSystem = new OutpostSystem();
  public readonly guildSystem = new GuildSystem();
  public readonly economySystem = new EconomySystem();
  public readonly mayorSystem = new AutonomousMayorSystem();
  public readonly influenceSystem = new InfluenceMapSystem();
  public readonly pathfindingClient = new PathfindingClient();

  private readonly stockpile: Stockpile = {
    wood: 24,
    ore: 6,
    wheat: 6,
    bread: 4,
    coins: 10,
    ironIngot: 0,
    ironTool: 0,
    ancientEmber: 0,
    ancientBlueprint: 0,
  };
  private winterFuelTicks = 0;
  private furnacesLit = true;
  private covenantCompleted = false;
  private ruinsExploredCount = 0;
  private cameraFocusX = 30;
  private cameraFocusY = 30;
  private autoMaintainEnabled = true;
  private observerMode = true;
  private marketSaturation: Record<string, number> = {};
  private villageTier = 1;
  private tickCount = 0;
  private dayCount = 1;
  private timeOfDay = 0.28; // Start in warm morning daylight
  private accumulatorMs = 0;
  private speed: SimSpeed = 1;
  private gridRevision = 0;
  private merchantTicksLeft = MERCHANT_ROTATION_TICKS;
  private recruitCounter = 0;
  private socialHappinessBonus = 0;
  private demographicStats: DemographicStats = {
    totalBirths: 0,
    totalMarriages: 0,
    deathsStarvation: 0,
    deathsCold: 0,
    deathsOldAge: 0,
    deathsPlague: 0,
  };
  private devLockTime = false;
  private readonly berryRegrowList: { x: number; y: number; daysLeft: number }[] = [];
  private ruinNotification: { id: number; text: string } | null = null;
  private nextRuinNotifId = 1;
  private hudNotice: {
    id: number;
    kind: 'ruin_discovered' | 'unreachable' | 'tribe_discovered' | 'storm_cinder';
    label?: string;
  } | null = null;
  private nextHudNoticeId = 1;
  private readonly taskPathFailCounts = new Map<string, number>();
  private cachedGridRev = -1;
  private cachedHeatSources: { x: number; y: number; prop: 'oven' | 'torch' | 'blast_furnace' }[] = [];
  private cachedBeds: { x: number; y: number; bedOwnerId: string | null; tribeOwnerId: TribeId | null }[] = [];
  private cachedAnvilExists = false;
  private cachedCovenantHall = false;
  private cachedTreeCount = 0;
  private readonly listeners = new Set<SimListener>();
  private readonly renderListeners = new Set<SimListener>();
  private lastUiNotifyMs = 0;
  private readonly soundListeners = new Set<SoundListener>();
  private readonly newDayListeners = new Set<NewDayListener>();

  constructor(seed = 2026) {
    this.grid = new GridSystem(seed);
    this.tribeSystem = new TribeSystem(seed);
    this.tribeSystem.initializeSettlements(this.grid);
    this.roomSystem.recompute(this.grid);
    this.fogSystem.revealRadius(28.5, 30.5, 16);
    this.spawnInitialVillagers();
    this.seedInitialTasks();
  }

  private spawnInitialVillagers(): void {
    this.world.add({
      id: 'hana',
      name: 'Hana',
      variant: 'hana',
      position: { x: 28.5, y: 34.5 },
      skills: { build: 1, farm: 4, gather: 6, cook: 1 },
      priorities: { build: true, farm: true, gather: true, cook: true },
      hunger: 85,
      energy: 95,
      warmth: 95,
      health: 100,
      ageDays: 22 * DAYS_PER_YEAR,
      lifeStage: 'ADULT',
      isSick: false,
      sickTicksRemaining: 0,
      hasIronTool: false,
      toolDurability: 0,
      trait: 'CHEERFUL',
      guildId: 'general',
      assignedOutpostId: null,
      chattingUntilTick: 0,
      socialCooldownUntilTick: 0,
      taskState: 'IDLE',
      currentTaskId: null,
      sleepTarget: null,
      warmTarget: null,
      path: [],
    });

    this.world.add({
      id: 'budi',
      name: 'Budi',
      variant: 'budi',
      position: { x: 32.5, y: 35.5 },
      skills: { build: 2, farm: 4, gather: 8, cook: 0 },
      priorities: { build: false, farm: false, gather: true, cook: false },
      hunger: 80,
      energy: 90,
      warmth: 95,
      health: 100,
      ageDays: 28 * DAYS_PER_YEAR,
      lifeStage: 'ADULT',
      isSick: false,
      sickTicksRemaining: 0,
      hasIronTool: false,
      toolDurability: 0,
      trait: 'COLD_RESISTANT',
      guildId: 'general',
      assignedOutpostId: null,
      chattingUntilTick: 0,
      socialCooldownUntilTick: 0,
      taskState: 'IDLE',
      currentTaskId: null,
      sleepTarget: null,
      warmTarget: null,
      path: [],
    });

    this.world.add({
      id: 'eight',
      name: '8',
      variant: 'eight',
      position: { x: 25.5, y: 35.5 },
      skills: { build: 7, farm: 5, gather: 10, cook: 4 },
      priorities: { build: true, farm: true, gather: true, cook: true },
      hunger: 90,
      energy: 92,
      warmth: 95,
      health: 100,
      ageDays: 34 * DAYS_PER_YEAR,
      lifeStage: 'ADULT',
      isSick: false,
      sickTicksRemaining: 0,
      hasIronTool: false,
      toolDurability: 0,
      trait: 'HARDWORKER',
      guildId: 'general',
      assignedOutpostId: null,
      chattingUntilTick: 0,
      socialCooldownUntilTick: 0,
      taskState: 'IDLE',
      currentTaskId: null,
      sleepTarget: null,
      warmTarget: null,
      path: [],
    });
  }

  private seedInitialTasks(): void {
    this.queueGatherAtTile(30, 36);
    this.queueGatherAtTile(26, 25);
  }

  public subscribeSound(listener: SoundListener): () => void {
    this.soundListeners.add(listener);
    return () => this.soundListeners.delete(listener);
  }

  public subscribeNewDay(listener: NewDayListener): () => void {
    this.newDayListeners.add(listener);
    return () => this.newDayListeners.delete(listener);
  }

  private emitSound(event: SimSoundEvent, tileX?: number, tileY?: number): void {
    const payload: SoundPayload = { event, tileX, tileY };
    for (const listener of this.soundListeners) {
      listener(payload);
    }
  }

  public setVillagerPriority(villagerId: string, category: JobCategory, enabled: boolean): void {
    for (const v of this.world.entities) {
      if (v.id === villagerId) {
        v.priorities[category] = enabled;
        this.notify();
        return;
      }
    }
  }

  public queueCookBread(): boolean {
    if (this.stockpile.wheat < 2) return false;
    // Prefer oven tile (32, 28) if present, else workbench (30, 29)
    const oven = this.grid.getTile(32, 28)?.prop === 'oven';
    const tx = oven ? 32 : 30;
    const ty = oven ? 28 : 29;
    const enqueued = this.taskManager.enqueueTask('cook_bread', tx, ty);
    if (enqueued) {
      this.notify();
      return true;
    }
    return false;
  }

  public queueSmeltIron(): boolean {
    if (this.villageTier < 2 || this.stockpile.ore < 2 || this.stockpile.wood < 1) return false;
    const blast = this.grid.getAllTiles().find((t) => t.prop === 'blast_furnace');
    const smelter = blast ?? this.grid.getAllTiles().find((t) => t.prop === 'smelter');
    if (!smelter) return false;
    const enqueued = this.taskManager.enqueueTask('SMELT_IRON', smelter.x, smelter.y);
    if (enqueued) {
      this.stockpile.ore -= 2;
      this.stockpile.wood -= 1;
      this.notify();
      return true;
    }
    return false;
  }

  public queueCraftTool(): boolean {
    if (this.villageTier < 2 || this.stockpile.ironIngot < 2 || this.stockpile.wood < 1) return false;
    const anvil = this.grid.getAllTiles().find((t) => t.prop === 'anvil');
    if (!anvil) return false;
    const enqueued = this.taskManager.enqueueTask('CRAFT_TOOL', anvil.x, anvil.y);
    if (enqueued) {
      this.stockpile.ironIngot -= 2;
      this.stockpile.wood -= 1;
      this.notify();
      return true;
    }
    return false;
  }

  private hasPinnacleBuilding(): boolean {
    return this.grid
      .getAllTiles()
      .some((t) => t.prop === 'blast_furnace' || t.prop === 'watermill');
  }

  private ensureGridCache(): void {
    if (this.cachedGridRev === this.gridRevision) return;
    this.cachedGridRev = this.gridRevision;
    const heats: { x: number; y: number; prop: 'oven' | 'torch' | 'blast_furnace' }[] = [];
    const beds: { x: number; y: number; bedOwnerId: string | null; tribeOwnerId: TribeId | null }[] = [];
    let hasAnvil = false;
    let hasCovenant = false;
    let treeCount = 0;

    for (const chunk of this.grid.chunkSystem.getLoadedChunks()) {
      for (const t of chunk.cells) {
        if (t.resource === 'tree_large' || t.resource === 'tree_small') treeCount++;
        if (t.prop === 'oven' || t.prop === 'torch' || t.prop === 'blast_furnace') {
          heats.push({ x: t.x, y: t.y, prop: t.prop });
        } else if (t.prop === 'bed') {
          beds.push({
            x: t.x,
            y: t.y,
            bedOwnerId: t.bedOwnerId ?? null,
            tribeOwnerId: t.tribeOwnerId ?? null,
          });
        } else if (t.prop === 'anvil') {
          hasAnvil = true;
        } else if (t.prop === 'covenant_hall') {
          hasCovenant = true;
        }
      }
    }
    this.cachedHeatSources = heats;
    this.cachedBeds = beds;
    this.cachedAnvilExists = hasAnvil;
    this.cachedCovenantHall = hasCovenant;
    this.cachedTreeCount = treeCount;
  }

  private hasCovenantHall(): boolean {
    this.ensureGridCache();
    return this.cachedCovenantHall;
  }

  private checkCovenantMilestone(): void {
    if (this.covenantCompleted) return;
    if (this.villageTier < 5) return;
    if (!this.hasCovenantHall()) return;
    const alliedCount = this.tribeSystem.tribes.filter((t) => t.reputation >= 60).length;
    if (alliedCount >= 2) {
      this.covenantCompleted = true;
      this.emitSound('tier_up');
      this.notify();
    }
  }

  public upgradeVillageTier(): boolean {
    const status = this.progressionSystem.evaluateTierStatus(
      this.villageTier,
      this.roomSystem.getRooms(),
      this.world.entities,
      this.stockpile,
      this.computeHappiness(),
      this.hasPinnacleBuilding()
    );
    if (!status.canUpgrade || status.nextTier === null) return false;
    this.stockpile.coins -= status.upgradeCostCoins;
    this.villageTier = status.nextTier;
    this.emitSound('tier_up');
    this.checkCovenantMilestone();
    this.notify();
    return true;
  }

  public executeTrade(offerId: string): boolean {
    if (this.merchantSystem.phase !== 'PARKED') return false;
    const offers = this.merchantSystem.getOffers(
      this.tribeSystem,
      this.marketSaturation,
      this.economySystem.inflationRate
    );
    const offer = offers.find((o) => o.id === offerId);
    if (!offer) return false;
    if (this.stockpile[offer.giveResource] < offer.giveAmount) return false;

    this.stockpile[offer.giveResource] -= offer.giveAmount;
    if (offer.receiveResource === 'coins' && !offer.specialAction) {
      this.marketSaturation[offer.giveResource] =
        (this.marketSaturation[offer.giveResource] ?? 0) + offer.giveAmount;
    }
    if (offer.specialAction === 'TRAIN_ALL_SKILLS') {
      for (const v of this.world.entities) {
        const key = JOB_KEYS[(this.tickCount + v.name.length) % JOB_KEYS.length];
        v.skills[key] += 1;
      }
      this.emitSound('tier_up');
      this.notify();
      return true;
    }

    const bonusMult = this.villageTier >= 3 && offer.receiveResource === 'coins' ? 1.15 : 1.0;
    this.stockpile[offer.receiveResource] += Math.round(offer.receiveAmount * bonusMult);
    this.emitSound('coin');
    this.notify();
    return true;
  }

  public setAutoMaintain(enabled: boolean): void {
    this.autoMaintainEnabled = enabled;
    this.notify();
  }

  public setObserverMode(enabled: boolean): void {
    this.observerMode = enabled;
    if (enabled) {
      this.autoMaintainEnabled = true;
    }
    this.notify();
  }

  public reviveColonyPioneers(): void {
    if (this.world.entities.length > 0) return;
    this.stockpile.bread = Math.max(this.stockpile.bread, 8);
    this.stockpile.wood = Math.max(this.stockpile.wood, 12);
    this.spawnVillagerEntity('ADULT', 22 * DAYS_PER_YEAR, { x: 28.5, y: 36.5 });
    this.spawnVillagerEntity('ADULT', 25 * DAYS_PER_YEAR, { x: 30.5, y: 36.5 });
    this.economySystem.addLog(this.dayCount, 'birth', 'Perintis baru tiba untuk membangkitkan kembali desa!');
    this.notify();
  }

  public setCameraFocus(tileX: number, tileY: number): void {
    this.cameraFocusX = tileX;
    this.cameraFocusY = tileY;
  }

  public setGuildPriority(guildId: GuildId, category: JobCategory, enabled: boolean): void {
    this.guildSystem.setGuildPriority(guildId, category, enabled, this.world.entities);
    this.notify();
  }

  public setVillagerGuild(villagerId: string, guildId: GuildId): void {
    for (const v of this.world.entities) {
      if (v.id === villagerId) {
        this.guildSystem.assignVillagerGuild(v, guildId);
        this.notify();
        break;
      }
    }
  }

  public setVillagerOutpost(villagerId: string, outpostId: string | null): void {
    for (const v of this.world.entities) {
      if (v.id === villagerId) {
        v.assignedOutpostId = outpostId;
        this.notify();
        break;
      }
    }
  }

  public sendTribeTribute(tribeId: TribeId): boolean {
    const ok = this.tribeSystem.sendTribute(
      tribeId,
      this.stockpile,
      this.dayCount,
      this.hasCovenantHall()
    );
    if (ok) {
      this.emitSound('coin');
      this.checkCovenantMilestone();
      this.notify();
    }
    return ok;
  }

  public executeTribeTrade(tribeId: TribeId, offerId: string): boolean {
    const ok = this.tribeSystem.executeTribeTrade(
      tribeId,
      offerId,
      this.stockpile,
      this.economySystem.inflationRate
    );
    if (ok) {
      this.emitSound('coin');
      this.notify();
    }
    return ok;
  }

  public resolveVillageEvent(accept: boolean): void {
    const evt = this.eventSystem.activeEvent;
    if (!evt) return;

    if (evt.type === 'LOST_WANDERER' && accept && this.stockpile.bread >= 2) {
      this.stockpile.bread -= 2;
      const maxV = getMaxVillagersForTier(this.villageTier);
      let beds = 0;
      for (const t of this.grid.getAllTiles()) {
        if (t.prop === 'bed') beds++;
      }
      if (this.world.entities.length < maxV && beds > this.world.entities.length) {
        this.spawnVillagerEntity('ADULT', 24 * DAYS_PER_YEAR, { x: 28.5, y: 36.5 });
      } else {
        this.stockpile.coins += 18;
        this.emitSound('coin');
      }
    }

    this.eventSystem.clearEvent();
    this.notify();
  }

  public canAffordTool(mode: ToolMode): boolean {
    if ((mode === 'build_smelter' || mode === 'build_anvil') && this.villageTier < 2) {
      return false;
    }
    const cost = TOOL_COST[mode];
    if (!cost) return true;
    if (cost.wood && this.stockpile.wood < cost.wood) return false;
    if (cost.ore && this.stockpile.ore < cost.ore) return false;
    if (cost.ironIngot && this.stockpile.ironIngot < cost.ironIngot) return false;
    if (cost.ancientEmber && this.stockpile.ancientEmber < cost.ancientEmber) return false;
    if (cost.ancientBlueprint && this.stockpile.ancientBlueprint < cost.ancientBlueprint) return false;
    return true;
  }

  public canApplyToolAtTile(mode: ToolMode, tileX: number, tileY: number): boolean {
    if (mode === 'explore') {
      const tile = this.grid.getTile(tileX, tileY);
      if (!tile) return false;
      return this.fogSystem.isWithinExploreRange(tileX, tileY, 80);
    }
    if (!this.fogSystem.isExplored(tileX, tileY)) return false;
    const tile = this.grid.getTile(tileX, tileY);
    if (!tile) return false;
    if (tile.tribeOwnerId) return false;
    if (!this.canAffordTool(mode)) return false;

    switch (mode) {
      case 'gather':
        return tile.resource !== 'none';
      case 'farm_plot':
        if (this.seasonSystem.isCropDormant()) return false;
        return (
          tile.terrain === 'grass' &&
          tile.structure !== 'wall_wood' &&
          tile.prop === 'none' &&
          tile.resource === 'none'
        );
      case 'build_bridge':
        return tile.terrain === 'water' && tile.structure === 'none';
      case 'build_wall':
      case 'build_door':
        return (
          tile.terrain !== 'water' &&
          tile.structure !== 'wall_wood' &&
          tile.structure !== 'door_wood' &&
          tile.prop === 'none' &&
          tile.resource !== 'ore_deposit' &&
          tile.resource !== 'ancient_ruin'
        );
      case 'build_floor':
        return tile.terrain !== 'water' && tile.structure === 'none' && tile.resource === 'none';
      case 'build_road':
        return (
          tile.terrain !== 'water' &&
          tile.structure === 'none' &&
          tile.resource === 'none' &&
          tile.prop === 'none'
        );
      case 'build_bed':
      case 'build_crate':
      case 'build_fence':
      case 'build_torch':
      case 'build_flower_pot':
      case 'build_oven':
      case 'build_smelter':
      case 'build_anvil':
      case 'build_watchtower':
        return (
          tile.terrain !== 'water' &&
          tile.structure !== 'wall_wood' &&
          tile.structure !== 'door_wood' &&
          tile.prop === 'none' &&
          tile.resource === 'none'
        );
      case 'build_outpost':
        return (
          tile.terrain !== 'water' &&
          tile.structure !== 'wall_wood' &&
          tile.structure !== 'door_wood' &&
          tile.prop === 'none' &&
          tile.resource === 'none' &&
          this.outpostSystem.canPlaceOutpost(tileX, tileY)
        );
      case 'build_blast_furnace':
      case 'build_covenant_hall':
        return (
          tile.terrain !== 'water' &&
          tile.structure !== 'wall_wood' &&
          tile.structure !== 'door_wood' &&
          tile.prop === 'none' &&
          tile.resource === 'none'
        );
      case 'build_watermill':
        return (
          tile.terrain !== 'water' &&
          tile.structure === 'none' &&
          tile.prop === 'none' &&
          tile.resource === 'none' &&
          this.isNearWater(tileX, tileY, 1)
        );
      case 'deconstruct':
        return tile.structure === 'wall_wood' || tile.structure === 'door_wood' || tile.prop !== 'none';
      case 'remove_floor':
        return (
          tile.structure === 'floor_wood' ||
          tile.structure === 'farmland' ||
          tile.structure === 'road_stone' ||
          tile.structure === 'bridge_wood'
        );
      case 'cancel':
        return true;
      case 'none':
        return false;
    }
  }

  public applyToolAtTile(mode: ToolMode, tileX: number, tileY: number): boolean {
    if (mode === 'none') {
      return this.queueGatherAtTile(tileX, tileY);
    }
    if (mode === 'cancel') {
      const removed = this.taskManager.cancelAtTile(tileX, tileY);
      if (removed) {
        for (const v of this.world.entities) {
          if (v.currentTaskId === removed.id) {
            v.currentTaskId = null;
            v.path = [];
            v.taskState = 'IDLE';
          }
        }
        this.notify();
        return true;
      }
      return false;
    }

    if (!this.canApplyToolAtTile(mode, tileX, tileY)) return false;

    let enqueued: TaskItem | null = null;
    switch (mode) {
      case 'gather':
        return this.queueGatherAtTile(tileX, tileY);
      case 'explore':
        enqueued = this.taskManager.enqueueTask('EXPLORE', tileX, tileY);
        break;
      case 'farm_plot':
        enqueued = this.taskManager.enqueueTask('plant_wheat', tileX, tileY);
        break;
      case 'build_wall':
        enqueued = this.taskManager.enqueueTask('build_wall', tileX, tileY);
        break;
      case 'build_door':
        enqueued = this.taskManager.enqueueTask('build_door', tileX, tileY);
        break;
      case 'build_floor':
        enqueued = this.taskManager.enqueueTask('build_floor', tileX, tileY);
        break;
      case 'build_road':
        enqueued = this.taskManager.enqueueTask('build_road', tileX, tileY);
        break;
      case 'build_bridge':
        enqueued = this.taskManager.enqueueTask('build_bridge', tileX, tileY);
        break;
      case 'build_bed':
        enqueued = this.taskManager.enqueueTask('build_bed', tileX, tileY);
        break;
      case 'build_crate':
        enqueued = this.taskManager.enqueueTask('build_crate', tileX, tileY);
        break;
      case 'build_fence':
        enqueued = this.taskManager.enqueueTask('build_fence', tileX, tileY);
        break;
      case 'build_torch':
        enqueued = this.taskManager.enqueueTask('build_torch', tileX, tileY);
        break;
      case 'build_flower_pot':
        enqueued = this.taskManager.enqueueTask('build_flower_pot', tileX, tileY);
        break;
      case 'build_oven':
        enqueued = this.taskManager.enqueueTask('build_oven', tileX, tileY);
        break;
      case 'build_smelter':
        enqueued = this.taskManager.enqueueTask('build_smelter', tileX, tileY);
        break;
      case 'build_anvil':
        enqueued = this.taskManager.enqueueTask('build_anvil', tileX, tileY);
        break;
      case 'build_watchtower':
        enqueued = this.taskManager.enqueueTask('build_watchtower', tileX, tileY);
        break;
      case 'build_outpost':
        enqueued = this.taskManager.enqueueTask('build_outpost', tileX, tileY);
        break;
      case 'build_blast_furnace':
        enqueued = this.taskManager.enqueueTask('build_blast_furnace', tileX, tileY);
        break;
      case 'build_watermill':
        enqueued = this.taskManager.enqueueTask('build_watermill', tileX, tileY);
        break;
      case 'build_covenant_hall':
        enqueued = this.taskManager.enqueueTask('build_covenant_hall', tileX, tileY);
        break;
      case 'deconstruct':
        enqueued = this.taskManager.enqueueTask('deconstruct', tileX, tileY);
        break;
      case 'remove_floor':
        enqueued = this.taskManager.enqueueTask('remove_floor', tileX, tileY);
        break;
    }

    if (enqueued) {
      const cost = TOOL_COST[mode];
      if (cost?.wood) this.stockpile.wood -= cost.wood;
      if (cost?.ore) this.stockpile.ore -= cost.ore;
      if (cost?.ironIngot) this.stockpile.ironIngot -= cost.ironIngot;
      if (cost?.ancientEmber) this.stockpile.ancientEmber -= cost.ancientEmber;
      if (cost?.ancientBlueprint) this.stockpile.ancientBlueprint -= cost.ancientBlueprint;
      this.notify();
      return true;
    }
    return false;
  }

  public queueGatherAtTile(tileX: number, tileY: number): boolean {
    if (!this.fogSystem.isExplored(tileX, tileY)) return false;
    const tile = this.grid.getTile(tileX, tileY);
    if (!tile) return false;

    let enqueued: TaskItem | null = null;
    if (tile.resource === 'tree_large' || tile.resource === 'tree_small') {
      enqueued = this.taskManager.enqueueTask('chop_tree', tileX, tileY);
    } else if (tile.resource === 'ore_deposit' || tile.resource === 'cinder_deposit') {
      enqueued = this.taskManager.enqueueTask('mine_ore', tileX, tileY);
    } else if (tile.resource === 'wheat') {
      enqueued = this.taskManager.enqueueTask('harvest_wheat', tileX, tileY);
    } else if (tile.resource === 'berry_bush') {
      enqueued = this.taskManager.enqueueTask('gather_berry', tileX, tileY);
    } else if (tile.resource === 'ancient_ruin') {
      enqueued = this.taskManager.enqueueTask('explore_ruin', tileX, tileY);
    }

    if (enqueued) {
      this.notify();
      return true;
    }
    return false;
  }

  public getSpeed(): SimSpeed {
    return this.speed;
  }

  public setSpeed(speed: SimSpeed): void {
    if (this.speed === speed) return;
    this.speed = speed;
    this.notify();
  }

  public isNightTime(): boolean {
    return this.seasonSystem.isNight(this.timeOfDay);
  }

  // --- DEV MODE OVERRIDES ---
  public setDevSeason(season: SeasonType): void {
    const idx = SEASONS_ORDER.indexOf(season);
    if (idx >= 0) {
      this.seasonSystem.seasonIndex = idx;
      this.notify();
    }
  }

  public setDevTransition(blend: number | null): void {
    this.seasonSystem.devTransitionOverride = blend;
    this.notify();
  }

  public setDevWeather(weather: WeatherType): void {
    this.weatherSystem.currentWeather = weather;
    this.weatherSystem.pendingExtreme = null;
    this.weatherSystem.warningActive = null;
    this.weatherSystem.weatherTicksRemaining = weather === 'CLEAR' ? 0 : TICKS_PER_DAY;
    this.notify();
  }

  public setDevTimeOfDay(timeOfDay: number): void {
    this.devLockTime = true;
    this.timeOfDay = Math.max(0, Math.min(0.999, timeOfDay));
    this.notify();
  }

  public dismissRuinNotification(): void {
    this.ruinNotification = null;
    this.notify();
  }

  public dismissHudNotice(): void {
    this.hudNotice = null;
    this.notify();
  }

  public setDevRevealAllFog(): void {
    this.fogSystem.revealAll();
    this.notify();
  }

  public resetDevOverrides(): void {
    this.devLockTime = false;
    this.seasonSystem.devTransitionOverride = null;
    this.weatherSystem.currentWeather = 'CLEAR';
    this.weatherSystem.pendingExtreme = null;
    this.weatherSystem.warningActive = null;
    this.notify();
  }

  public step(realDeltaMs: number): void {
    if (this.speed === 0) return;

    const clampedDelta = Math.min(realDeltaMs, 100);
    this.accumulatorMs += clampedDelta * this.speed;

    let ticked = false;
    while (this.accumulatorMs >= FIXED_TICK_MS) {
      this.accumulatorMs -= FIXED_TICK_MS;
      this.onTick(1);
      ticked = true;
    }

    if (ticked) {
      // Renderer receives every tick-batch; React UI is throttled to ~8 Hz to avoid 60 FPS re-renders.
      const snap = this.getSnapshot();
      for (const listener of this.renderListeners) {
        listener(snap);
      }
      const now = Date.now();
      if (now - this.lastUiNotifyMs >= UI_NOTIFY_INTERVAL_MS) {
        this.lastUiNotifyMs = now;
        for (const listener of this.listeners) {
          listener(snap);
        }
      }
    }
  }

  private onTick(deltaTick: number): void {
    this.tickCount += deltaTick;
    if (!this.devLockTime) {
      this.timeOfDay += deltaTick / DAY_LENGTH_TICKS;
      if (this.timeOfDay >= 1) {
        this.timeOfDay -= 1;
        this.dayCount += 1;
        this.seasonSystem.advanceDay();
        this.weatherSystem.onNewDay(this.seasonSystem.totalDays, this.seasonSystem.season);
        this.tribeSystem.advanceDay(this.dayCount, this.grid.chunkSystem.worldSeed);
        for (const k of Object.keys(this.marketSaturation)) {
          const next = Math.max(0, (this.marketSaturation[k] ?? 0) - 6);
          if (next === 0) delete this.marketSaturation[k];
          else this.marketSaturation[k] = next;
        }
        this.runDailyForestRegeneration();
        this.influenceSystem.decayDaily();
        const evtOutcome = this.eventSystem.onNewDay(
          this.seasonSystem.totalDays,
          this.seasonSystem.season,
          this.seasonSystem.dayOfSeason,
          this.world.entities.length,
          this.stockpile.bread
        );
        if (evtOutcome === 'FESTIVAL_CELEBRATED') {
          this.stockpile.bread = Math.max(0, this.stockpile.bread - this.world.entities.length);
          this.socialHappinessBonus = Math.min(25, this.socialHappinessBonus + 20);
          this.emitSound('tier_up');
        }
        if (this.seasonSystem.season !== 'WINTER' && this.berryRegrowList.length > 0) {
          let regrew = false;
          for (let i = this.berryRegrowList.length - 1; i >= 0; i--) {
            this.berryRegrowList[i].daysLeft -= 1;
            if (this.berryRegrowList[i].daysLeft <= 0) {
              const entry = this.berryRegrowList.splice(i, 1)[0];
              const t = this.grid.getTile(entry.x, entry.y);
              if (t && t.resource === 'berry_bush_empty') {
                this.grid.setResource(entry.x, entry.y, 'berry_bush');
                regrew = true;
              }
            }
          }
          if (regrew) this.gridRevision++;
        }
        this.runDailyDemographics();
        if (
          this.tribeSystem.tickDailyDemographics(
            this.grid,
            this.dayCount,
            this.demographicStats,
            (kind, text) => this.economySystem.addLog(this.dayCount, kind, text)
          )
        ) {
          this.gridRevision++;
        }
        this.economySystem.evaluateInstant(
          this.stockpile,
          this.tribeSystem.tribes,
          this.tribeSystem.regionalCaravans,
          this.world.entities.length + this.tribeSystem.tribeVillagers.length,
          this.countWorldTrees(),
          this.dayCount,
          true
        );
        const snap = this.getSnapshot();
        for (const listener of this.newDayListeners) {
          listener(snap);
        }
      }
    }

    const endedWeather = this.weatherSystem.tick(deltaTick, this.seasonSystem.season);
    if (endedWeather === 'BLIZZARD' || endedWeather === 'HEAVY_STORM') {
      this.tryRevealPostStormCinder();
    }
    this.tickWinterFuel(deltaTick);

    if (this.merchantSystem.phase === 'PARKED') {
      this.merchantTicksLeft -= deltaTick;
      if (this.merchantTicksLeft <= 0) {
        this.merchantTicksLeft = MERCHANT_ROTATION_TICKS;
        // Merchant also trades with a neighbor city on rotation
        const tribes = this.tribeSystem.tribes;
        if (tribes.length > 0) {
          const target = tribes[this.dayCount % tribes.length];
          if (target.stockpile.bread >= 12) {
            target.stockpile.bread -= 4;
            target.stockpile.coins += Math.max(4, Math.round(8 * this.economySystem.inflationRate));
          } else if (target.stockpile.coins >= 10) {
            target.stockpile.coins -= 10;
            target.stockpile.bread += 5;
          }
        }
        this.merchantSystem.startDeparture();
      }
    } else {
      this.merchantSystem.tickMovement(deltaTick);
    }

    const severeStorm =
      this.weatherSystem.currentWeather === 'BLIZZARD' ||
      this.weatherSystem.currentWeather === 'HEAVY_STORM';
    const isDusk = !this.isNightTime() && this.timeOfDay >= 0.55;
    if (
      this.tribeSystem.tickTribeVillagers(
        this.grid,
        deltaTick,
        this.isNightTime(),
        severeStorm,
        isDusk,
        this.cameraFocusX,
        this.cameraFocusY,
        this.tickCount
      )
    ) {
      this.gridRevision++;
    }
    const courierTarget =
      this.merchantSystem.phase === 'PARKED'
        ? { x: MERCHANT_PARKING_TILE.x + 0.5, y: MERCHANT_PARKING_TILE.y + 0.5 }
        : { x: 30.5, y: 34.5 };
    const courierRes = this.tribeSystem.tickCouriers(this.grid, deltaTick, courierTarget);
    if (courierRes.visited) {
      this.socialHappinessBonus = Math.min(25, this.socialHappinessBonus + 1);
      this.stockpile.coins += 2;
      this.emitSound('coin');
    }
    this.tribeSystem.tickRegionalCaravans(this.grid, deltaTick);

    const activeVillagers = [...this.world.entities];
    const sliceSlot = this.tickCount % 10;
    for (let i = 0; i < activeVillagers.length; i++) {
      const villager = activeVillagers[i];
      if (!this.world.entities.includes(villager)) continue;
      this.updateVillagerNeeds(villager, deltaTick);
      if (!this.world.entities.includes(villager)) continue;
      const allowNewDecision = activeVillagers.length <= 12 || i % 10 === sliceSlot;
      this.updateVillagerAI(villager, deltaTick, allowNewDecision);
    }
    if (this.tickCount % 30 === 0 && this.autoMaintainEnabled) {
      this.runAutoMaintain();
    }
    if (this.tickCount % 60 === 0 && this.observerMode) {
      this.mayorSystem.tick({
        grid: this.grid,
        fogSystem: this.fogSystem,
        influenceSystem: this.influenceSystem,
        taskManager: this.taskManager,
        stockpile: this.stockpile,
        villagers: this.world.entities,
        rooms: this.roomSystem.getRooms(),
        tierStatus: this.progressionSystem.evaluateTierStatus(
          this.villageTier,
          this.roomSystem.getRooms(),
          this.world.entities,
          this.stockpile,
          this.computeHappiness(),
          this.hasPinnacleBuilding()
        ),
        outposts: this.outpostSystem.exportOutposts(),
        merchantPhase: this.merchantSystem.phase,
        tradeOffers: this.merchantSystem.getOffers(
          this.tribeSystem,
          this.marketSaturation,
          this.economySystem.inflationRate
        ),
        tribes: this.tribeSystem.tribes,
        dayCount: this.dayCount,
        queueTool: (mode, x, y) => this.applyToolAtTile(mode, x, y),
        upgradeTier: () => this.upgradeVillageTier(),
        executeTrade: (offerId) => this.executeTrade(offerId),
        sendTribute: (tribeId) => this.sendTribeTribute(tribeId),
        addWorldLog: (kind: WorldLogKind, text: string) =>
          this.economySystem.addLog(this.dayCount, kind, text),
      });
    }
    if (this.tickCount % 5 === 0) {
      const severeStorm =
      this.weatherSystem.currentWeather === 'BLIZZARD' ||
      this.weatherSystem.currentWeather === 'HEAVY_STORM';
    const isDusk = !this.isNightTime() && this.timeOfDay >= 0.55;
    if (
      this.tribeSystem.tickTribeVillagers(
        this.grid,
        deltaTick,
        this.isNightTime(),
        severeStorm,
        isDusk,
        this.cameraFocusX,
        this.cameraFocusY,
        this.tickCount
      )
    ) {
      this.gridRevision++;
    }
    const courierTarget =
      this.merchantSystem.phase === 'PARKED'
        ? { x: MERCHANT_PARKING_TILE.x + 0.5, y: MERCHANT_PARKING_TILE.y + 0.5 }
        : { x: 30.5, y: 34.5 };
    const courierRes = this.tribeSystem.tickCouriers(this.grid, deltaTick, courierTarget);
    if (courierRes.visited) {
      this.socialHappinessBonus = Math.min(25, this.socialHappinessBonus + 1);
      this.stockpile.coins += 2;
      this.emitSound('coin');
    }
    this.tribeSystem.tickRegionalCaravans(this.grid, deltaTick);

    for (const villager of this.world.entities) {
        this.fogSystem.revealRadius(villager.position.x, villager.position.y, 6);
      }
      const discovered = this.tribeSystem.checkDiscoveries(this.fogSystem);
      if (discovered.length > 0) {
        this.hudNotice = {
          id: this.nextHudNoticeId++,
          kind: 'tribe_discovered',
          label: discovered[0].name,
        };
        this.emitSound('tier_up');
      }
    }
    this.updateSocialInteractions();
  }

  private runDailyForestRegeneration(): void {
    const s = this.seasonSystem.season;
    if (s !== 'SPRING' && s !== 'SUMMER') return;
    const tiles = this.grid.getAllTiles();
    if (tiles.length === 0) return;

    let changed = false;
    const dirs = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];
    const samples = Math.min(40, tiles.length);
    for (let i = 0; i < samples; i++) {
      const idx = Math.abs((this.tickCount * 37 + i * 97 + this.dayCount * 13) % tiles.length);
      const t = tiles[idx];
      if (!t || t.tribeOwnerId) continue;
      if (t.resource === 'tree_large') {
        if ((idx + this.dayCount) % 25 === 0) {
          let localTrees = 0;
          for (let ry = -2; ry <= 2; ry++) {
            for (let rx = -2; rx <= 2; rx++) {
              const nt = this.grid.getTile(t.x + rx, t.y + ry);
              if (nt && (nt.resource === 'tree_large' || nt.resource === 'tree_small')) {
                localTrees++;
              }
            }
          }
          // Ecological carrying capacity: only disperse sapling if local density < 5
          if (localTrees < 5) {
            const [dx, dy] = dirs[(idx + i) % 4];
            const mul = 1 + ((idx + this.dayCount) % 3);
            const adj = this.grid.getTile(t.x + dx * mul, t.y + dy * mul);
            if (
              adj &&
              !adj.tribeOwnerId &&
              adj.terrain === 'grass' &&
              adj.structure === 'none' &&
              adj.prop === 'none' &&
              adj.resource === 'none'
            ) {
              this.grid.setResource(adj.x, adj.y, 'tree_small');
              changed = true;
            }
          }
        }
      } else if (t.resource === 'tree_small' && (idx + this.dayCount) % 30 === 0) {
        this.grid.setResource(t.x, t.y, 'tree_large');
        changed = true;
      }
    }
    if (changed) this.gridRevision++;
  }

  private runAutoMaintain(): void {
    const allTasks = this.taskManager.getAllTasks();
    const isWinter = this.seasonSystem.isCropDormant();

    // 1. Self-farming (max 2 auto farm tasks queued at once so wheat is always harvested cleanly)
    if (!isWinter) {
      let farmQueued = allTasks.filter(
        (t) => t.type === 'plant_wheat' || t.type === 'harvest_wheat'
      ).length;
      if (farmQueued < 2) {
        for (const tile of this.grid.getAllTiles()) {
          if (farmQueued >= 4) break;
          if (tile.tribeOwnerId || tile.structure !== 'farmland') continue;
          if (tile.resource === 'none') {
            if (this.taskManager.enqueueTask('plant_wheat', tile.x, tile.y)) farmQueued++;
          } else if (tile.resource === 'wheat') {
            if (this.taskManager.enqueueTask('harvest_wheat', tile.x, tile.y)) farmQueued++;
          }
        }
      }
    }

    // 2. Self-cooking bread if reserve below safe threshold
    if (
      this.stockpile.wheat >= 2 &&
      this.stockpile.bread < this.world.entities.length * 3 &&
      !allTasks.some((t) => t.type === 'cook_bread')
    ) {
      this.queueCookBread();
    }

    // 3. Autumn/Winter firewood prep (outside Suku Rimba's 14-tile radius)
    const needsWinterWood =
      ((this.seasonSystem.season === 'AUTUMN' && this.seasonSystem.dayOfSeason >= 9) ||
        isWinter) &&
      this.stockpile.wood < 20;
    if (needsWinterWood) {
      const chopCount = allTasks.filter((t) => t.type === 'chop_tree').length;
      if (chopCount < 2) {
        const rimba = this.tribeSystem.getTribe('rimba');
        let bestTree: { x: number; y: number; d: number } | null = null;
        for (const tile of this.grid.getAllTiles()) {
          if (tile.tribeOwnerId) continue;
          if (tile.resource !== 'tree_large' && tile.resource !== 'tree_small') continue;
          if (!this.fogSystem.isExplored(tile.x, tile.y)) continue;
          if (rimba && Math.hypot(tile.x - rimba.homeTile.x, tile.y - rimba.homeTile.y) <= 14) {
            continue;
          }
          const d = Math.hypot(tile.x - 30, tile.y - 30);
          if (!bestTree || d < bestTree.d) {
            bestTree = { x: tile.x, y: tile.y, d };
          }
        }
        if (bestTree) {
          this.taskManager.enqueueTask('chop_tree', bestTree.x, bestTree.y);
        }
      }
    }
  }

  private tryRevealPostStormCinder(): void {
    const roll = ((this.tickCount * 1103515245 + this.dayCount * 12345) >>> 16) % 100;
    if (roll >= 45) return;

    const candidates = this.grid.getAllTiles().filter((t) => {
      if (t.terrain !== 'stone' || t.resource !== 'none' || t.prop !== 'none' || t.structure !== 'none') {
        return false;
      }
      const z = getWorldZone(t.x, t.y);
      return z === 2 || z === 3;
    });
    if (candidates.length === 0) return;

    const pick = candidates[this.tickCount % candidates.length];
    this.grid.setResource(pick.x, pick.y, 'cinder_deposit');
    this.gridRevision++;
    this.hudNotice = { id: this.nextHudNoticeId++, kind: 'storm_cinder' };
    this.notify();
  }

  private tickWinterFuel(deltaTick: number): void {
    if (this.seasonSystem.season !== 'WINTER') {
      this.furnacesLit = true;
      return;
    }
    let hasFurnace = false;
    for (const t of this.grid.getAllTiles()) {
      if (t.prop === 'oven' || t.prop === 'smelter' || t.prop === 'blast_furnace') {
        hasFurnace = true;
        break;
      }
    }
    if (!hasFurnace) {
      this.furnacesLit = true;
      return;
    }
    if (this.winterFuelTicks > 0) {
      this.winterFuelTicks = Math.max(0, this.winterFuelTicks - deltaTick);
      this.furnacesLit = true;
      return;
    }
    if (this.stockpile.ancientEmber > 0) {
      this.stockpile.ancientEmber -= 1;
      this.winterFuelTicks = 2000;
      this.furnacesLit = true;
    } else if (this.stockpile.wood > 0) {
      this.stockpile.wood -= 1;
      this.winterFuelTicks = 400;
      this.furnacesLit = true;
    } else {
      this.furnacesLit = false;
    }
  }

  private updateVillagerNeeds(v: VillagerEntity, deltaTick: number): void {
    if (v.carryTicks && v.carryTicks > 0) {
      v.carryTicks -= deltaTick;
      if (v.carryTicks <= 0) {
        v.carryTicks = 0;
        v.carryingItem = null;
      }
    }
    if (v.idleCooldownTicks && v.idleCooldownTicks > 0) {
      v.idleCooldownTicks = Math.max(0, v.idleCooldownTicks - deltaTick);
    }
    const stageHungerMult = v.lifeStage === 'CHILD' ? 0.6 : 1.0;
    const hungerMult = (v.trait === 'FRUGAL' ? 0.75 : 1.0) * stageHungerMult;
    v.hunger = Math.max(0, v.hunger - 0.01 * hungerMult * deltaTick);
    const vx = Math.floor(v.position.x);
    const vy = Math.floor(v.position.y);
    const inRoom = this.roomSystem.getRoomAtTile(vx, vy, this.grid.width);
    const nearHeat = this.isNearHeatSource(v.position.x, v.position.y);

    const zoneMult = getWorldZone(v.position.x, v.position.y) === 3 ? 1.25 : 1.0;
    const coldMult = (v.trait === 'COLD_RESISTANT' ? 0.5 : 1.0) * zoneMult;
    if (nearHeat) {
      v.warmth = Math.min(100, v.warmth + 0.45 * deltaTick);
    } else if (inRoom !== null) {
      v.warmth = Math.min(100, v.warmth + 0.2 * deltaTick);
    } else if (this.weatherSystem.currentWeather === 'BLIZZARD') {
      v.warmth = Math.max(0, v.warmth - 0.2 * coldMult * deltaTick);
    } else if (this.seasonSystem.season === 'WINTER') {
      v.warmth = Math.max(0, v.warmth - 0.1 * coldMult * deltaTick);
    } else {
      v.warmth = Math.min(100, v.warmth + 0.15 * deltaTick);
    }

    const coldPenalty = this.seasonSystem.season === 'WINTER' && !inRoom && !nearHeat ? 0.012 * coldMult : 0;
    const energyMult = v.trait === 'HARDWORKER' ? 1.1 : 1.0;
    if (v.taskState === 'SLEEPING') {
      const sleepBonus = inRoom?.type === 'BEDROOM' ? 1.3 : 1.0;
      v.energy = Math.min(100, v.energy + 0.25 * sleepBonus * deltaTick);
    } else {
      v.energy = Math.max(0, v.energy - (0.013 * energyMult + coldPenalty) * deltaTick);
    }

    if (!v.hasIronTool && this.stockpile.ironTool > 0) {
      this.stockpile.ironTool -= 1;
      v.hasIronTool = true;
      v.toolDurability = 150;
    } else if (v.hasIronTool && v.toolDurability <= (this.autoMaintainEnabled ? 20 : 0)) {
      this.ensureGridCache();
      const hasAnvil = this.cachedAnvilExists;
      const freeRepair = this.tribeSystem.isAllied('penempa');
      if (hasAnvil && (freeRepair || this.stockpile.ironIngot >= 1)) {
        if (!freeRepair) this.stockpile.ironIngot -= 1;
        v.toolDurability = 150;
        this.emitSound('build');
      } else if (this.stockpile.ironTool > 0) {
        this.stockpile.ironTool -= 1;
        v.toolDurability = 150;
      }
    }

    if (v.hunger <= 35) {
      if (this.stockpile.bread > 0) {
        this.stockpile.bread -= 1;
        v.hunger = Math.min(100, v.hunger + 45);
      } else if (this.stockpile.wheat > 0) {
        this.stockpile.wheat -= 1;
        v.hunger = Math.min(100, v.hunger + 25);
      }
    }

    // Health, sickness, and mortality
    let cause: DeathCause | null = null;
    if (v.hunger <= 0) {
      v.health = Math.max(0, v.health - 0.15 * deltaTick);
      cause = 'starvation';
    }
    if (v.warmth <= 0) {
      v.health = Math.max(0, v.health - 0.2 * deltaTick);
      cause = cause ?? 'cold';
    }
    if (v.isSick) {
      v.health = Math.max(0, v.health - 0.08 * deltaTick);
      cause = cause ?? 'plague';
      const healRate = inRoom !== null && v.hunger > 50 ? 2.0 : 1.0;
      v.sickTicksRemaining -= deltaTick * healRate;
      if (v.sickTicksRemaining <= 0) {
        v.isSick = false;
        v.sickTicksRemaining = 0;
      } else if (this.tickCount % 20 === 0) {
        for (const other of this.world.entities) {
          if (other.id === v.id || other.isSick) continue;
          if (Math.hypot(other.position.x - v.position.x, other.position.y - v.position.y) <= 3.0) {
            if (((this.tickCount + other.name.length) % 100) < 12) {
              other.isSick = true;
              other.sickTicksRemaining = 500;
            }
          }
        }
      }
    } else if (v.hunger > 60 && v.warmth > 50) {
      v.health = Math.min(100, v.health + 0.05 * deltaTick);
    }

    if (v.health <= 0 && cause) {
      this.killVillager(v, cause);
    }
  }

  private isNearHeatSource(vx: number, vy: number): boolean {
    if (this.outpostSystem.isNearOutpost(vx, vy, 4)) {
      return true;
    }
    this.ensureGridCache();
    for (const t of this.cachedHeatSources) {
      const isLitOven = t.prop === 'oven' && this.furnacesLit;
      if ((isLitOven || t.prop === 'torch') && Math.hypot(t.x + 0.5 - vx, t.y + 0.5 - vy) <= 3.5) {
        return true;
      }
      if (
        this.seasonSystem.season === 'WINTER' &&
        t.prop === 'blast_furnace' &&
        this.furnacesLit &&
        Math.hypot(t.x + 0.5 - vx, t.y + 0.5 - vy) <= 8
      ) {
        return true;
      }
    }
    return false;
  }

  private findWarmingTarget(fromX: number, fromY: number): { x: number; y: number } | null {
    let best: { x: number; y: number } | null = null;
    let bestDist = Infinity;

    for (const o of this.outpostSystem.outposts) {
      const d = Math.hypot(o.x + 0.5 - fromX, o.y + 0.5 - fromY);
      if (d < bestDist) {
        bestDist = d;
        best = { x: o.x + 0.5, y: o.y + 0.5 };
      }
    }

    this.ensureGridCache();
    for (const t of this.cachedHeatSources) {
      const isHeat = (t.prop === 'oven' && this.furnacesLit) || t.prop === 'torch';
      if (!isHeat) continue;
      const d = Math.hypot(t.x + 0.5 - fromX, t.y + 0.5 - fromY);
      if (d < bestDist) {
        bestDist = d;
        best = { x: t.x + 0.5, y: t.y + 0.5 };
      }
    }
    return best;
  }

  private findFreeBed(villagerId: string, fromX: number, fromY: number): { x: number; y: number } | null {
    this.ensureGridCache();
    // 1. Priority: villager's own claimed bed
    for (const tile of this.cachedBeds) {
      if (tile.bedOwnerId === villagerId) {
        return { x: tile.x + 0.5, y: tile.y + 0.5 };
      }
    }

    // 2. Otherwise, nearest unclaimed bed not currently reserved by another villager
    const reserved = new Set<string>();
    for (const other of this.world.entities) {
      if (other.id !== villagerId && other.sleepTarget) {
        reserved.add(`${Math.floor(other.sleepTarget.x)},${Math.floor(other.sleepTarget.y)}`);
      }
    }

    let best: { x: number; y: number } | null = null;
    let bestDist = Number.POSITIVE_INFINITY;
    for (const tile of this.cachedBeds) {
      if (
        !tile.tribeOwnerId &&
        (tile.bedOwnerId === null || tile.bedOwnerId === undefined) &&
        !reserved.has(`${tile.x},${tile.y}`)
      ) {
        const dist = Math.hypot(tile.x + 0.5 - fromX, tile.y + 0.5 - fromY);
        if (dist < bestDist) {
          bestDist = dist;
          best = { x: tile.x + 0.5, y: tile.y + 0.5 };
        }
      }
    }
    return best;
  }

  private enterSleepingState(v: VillagerEntity): void {
    v.taskState = 'SLEEPING';
    if (!v.sleepTarget) return;
    const bx = Math.floor(v.sleepTarget.x);
    const by = Math.floor(v.sleepTarget.y);
    const tile = this.grid.getTile(bx, by);
    if (tile && tile.prop === 'bed' && !tile.bedOwnerId) {
      this.grid.setBedOwner(bx, by, v.id);
      this.gridRevision++;
      this.notify();
    }
  }

  public getBedHoverInfo(tileX: number, tileY: number): BedHoverInfo | null {
    const tile = this.grid.getTile(tileX, tileY);
    if (!tile || tile.prop !== 'bed') return null;
    const ownerId = tile.bedOwnerId ?? null;
    const ownerName = ownerId
      ? (this.world.entities.find((v) => v.id === ownerId)?.name ?? null)
      : null;
    return {
      x: tileX,
      y: tileY,
      ownerId: ownerName ? ownerId : null,
      ownerName,
    };
  }

  private runDailyDemographics(): void {
    // 1. Aging & Old Age mortality
    for (const v of [...this.world.entities]) {
      v.ageDays += 1;
      if (v.ageDays < 12 * DAYS_PER_YEAR) v.lifeStage = 'CHILD';
      else if (v.ageDays >= 55 * DAYS_PER_YEAR) v.lifeStage = 'ELDER';
      else v.lifeStage = 'ADULT';

      if (v.ageDays > 60 * DAYS_PER_YEAR) {
        const yearsOver = (v.ageDays - 60 * DAYS_PER_YEAR) / DAYS_PER_YEAR;
        const deathChance = 0.03 + yearsOver * 0.025;
        const roll = ((this.tickCount + v.ageDays * 13 + v.name.length * 7) % 100) / 100;
        if (roll < deathChance) {
          this.killVillager(v, 'old_age');
        }
      }
    }

    // 2. Overpopulation Plague
    const pop = this.world.entities.length;
    if (pop > 25 && this.stockpile.bread < pop) {
      const plagueRoll = (this.tickCount + this.dayCount * 17) % 100;
      if (plagueRoll < 18) {
        const healthy = this.world.entities.filter((v) => !v.isSick);
        if (healthy.length > 0) {
          const victim = healthy[(this.dayCount + healthy.length) % healthy.length];
          victim.isSick = true;
          victim.sickTicksRemaining = 600;
          this.economySystem.addLog(
            this.dayCount,
            'plague',
            `Wabah penyakit menjangkiti ${victim.name} karena kepadatan!`
          );
        }
      }
    }

    // 3. Natural Birth & Migration (married couples greatly boost birth rate)
    const maxV = getMaxVillagersForTier(this.villageTier);
    if (pop >= maxV) return;

    let beds = 0;
    let birthSpot: { x: number; y: number } | null = null;
    for (const tile of this.grid.getAllTiles()) {
      if (tile.prop === 'bed' && !tile.tribeOwnerId) {
        beds++;
        if (!birthSpot) birthSpot = { x: tile.x + 0.5, y: tile.y + 0.5 };
      }
    }
    if (beds <= pop) return;

    const marriedCount = this.world.entities.filter((v) => Boolean(v.spouseId)).length;
    const happiness = this.computeHappiness();
    if (pop > 0 && this.stockpile.bread >= Math.max(4, pop * 2) && happiness >= 60) {
      const birthChance = marriedCount >= 2 ? 62 : 35;
      const birthRoll = (this.dayCount * 31 + pop * 7) % 100;
      if (birthRoll < birthChance) {
        const child = this.spawnVillagerEntity('CHILD', 0, birthSpot ?? { x: 28.5, y: 31.5 });
        this.demographicStats.totalBirths += 1;
        this.economySystem.addLog(
          this.dayCount,
          'birth',
          `Kelahiran baru: ${child.name} lahir di desa!`
        );
        return;
      }
    }

    const needsHappy = pop >= 5 ? happiness >= 70 : true;
    if (needsHappy && this.stockpile.bread >= Math.max(2, pop * 2)) {
      const ageYrs = 18 + ((this.dayCount + this.recruitCounter) % 15);
      this.spawnVillagerEntity('ADULT', ageYrs * DAYS_PER_YEAR, { x: 28.5, y: 36.5 });
    }
  }

  private spawnVillagerEntity(
    lifeStage: LifeStage,
    ageDays: number,
    pos: { x: number; y: number }
  ): VillagerEntity {
    const template = RECRUIT_NAMES[this.recruitCounter % RECRUIT_NAMES.length];
    const trait = TRAITS_POOL[(this.recruitCounter + this.dayCount) % TRAITS_POOL.length];
    this.recruitCounter++;
    const entity: VillagerEntity = {
      id: `villager_${this.tickCount}_${this.recruitCounter}`,
      name: template.name,
      variant: template.variant,
      position: { ...pos },
      skills: {
        build: lifeStage === 'CHILD' ? 1 : 2,
        farm: lifeStage === 'CHILD' ? 1 : 2,
        gather: lifeStage === 'CHILD' ? 1 : 3,
        cook: 1,
      },
      priorities: { build: true, farm: true, gather: true, cook: false },
      hunger: 85,
      energy: 95,
      warmth: 95,
      health: 100,
      ageDays,
      lifeStage,
      isSick: false,
      sickTicksRemaining: 0,
      hasIronTool: false,
      toolDurability: 0,
      trait,
      guildId: 'general',
      assignedOutpostId: null,
      chattingUntilTick: 0,
      socialCooldownUntilTick: 0,
      taskState: 'IDLE',
      currentTaskId: null,
      sleepTarget: null,
      warmTarget: null,
      path: [],
    };
    this.world.add(entity);
    this.emitSound('recruit');
    return entity;
  }

  private killVillager(v: VillagerEntity, cause: DeathCause): void {
    if (v.currentTaskId) {
      this.taskManager.releaseTask(v.currentTaskId);
      v.currentTaskId = null;
    }
    const tx = Math.floor(v.position.x);
    const ty = Math.floor(v.position.y);
    let bedCleared = false;
    this.ensureGridCache();
    for (const tile of this.cachedBeds) {
      if (tile.bedOwnerId === v.id) {
        this.grid.setBedOwner(tile.x, tile.y, null);
        bedCleared = true;
      }
    }
    const cur = this.grid.getTile(tx, ty);
    if (cur && cur.terrain !== 'water' && cur.prop === 'none' && cur.structure !== 'wall_wood' && cur.structure !== 'door_wood') {
      this.grid.setProp(tx, ty, 'gravestone');
      this.gridRevision++;
    } else if (bedCleared) {
      this.gridRevision++;
    }

    if (cause === 'starvation') this.demographicStats.deathsStarvation++;
    else if (cause === 'cold') this.demographicStats.deathsCold++;
    else if (cause === 'old_age') this.demographicStats.deathsOldAge++;
    else this.demographicStats.deathsPlague++;

    const reasonText =
      cause === 'starvation'
        ? 'kelaparan'
        : cause === 'cold'
          ? 'kedinginan'
          : cause === 'old_age'
            ? 'usia tua'
            : 'wabah penyakit';
    if (v.spouseId) {
      for (const other of this.world.entities) {
        if (other.id === v.spouseId) {
          other.spouseId = null;
        }
      }
    }
    this.economySystem.addLog(this.dayCount, 'death', `${v.name} meninggal karena ${reasonText}.`);
    this.socialHappinessBonus = Math.max(-20, this.socialHappinessBonus - 8);
    this.world.remove(v);
  }

  private updateSocialInteractions(): void {
    const list = this.world.entities;
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      if (a.taskState !== 'IDLE' || this.tickCount < a.socialCooldownUntilTick) continue;
      for (let j = i + 1; j < list.length; j++) {
        const b = list[j];
        if (b.taskState !== 'IDLE' || this.tickCount < b.socialCooldownUntilTick) continue;
        const dist = Math.hypot(a.position.x - b.position.x, a.position.y - b.position.y);
        if (dist <= 2.0) {
          a.chattingUntilTick = this.tickCount + 20;
          b.chattingUntilTick = this.tickCount + 20;
          a.socialCooldownUntilTick = this.tickCount + 180;
          b.socialCooldownUntilTick = this.tickCount + 180;
          const bonus = a.trait === 'CHEERFUL' || b.trait === 'CHEERFUL' ? 4 : 2;
          this.socialHappinessBonus = Math.min(25, this.socialHappinessBonus + bonus);
          if (
            a.lifeStage === 'ADULT' &&
            b.lifeStage === 'ADULT' &&
            !a.spouseId &&
            !b.spouseId &&
            ((this.tickCount + a.name.length + b.name.length) % 100) < 28
          ) {
            a.spouseId = b.id;
            b.spouseId = a.id;
            this.demographicStats.totalMarriages = (this.demographicStats.totalMarriages ?? 0) + 1;
            this.socialHappinessBonus = Math.min(25, this.socialHappinessBonus + 6);
            this.economySystem.addLog(
              this.dayCount,
              'marriage',
              `Pernikahan: ${a.name} & ${b.name} resmi menikah!`
            );
            this.emitSound('tier_up');
          }
          break;
        }
      }
    }
  }

  private updateVillagerAI(v: VillagerEntity, deltaTick: number, allowNewDecision = true): void {
    const wantsSleep = (this.isNightTime() && v.energy < 80) || v.energy <= 20;

    if (v.taskState === 'WARMING') {
      if (v.warmth >= 85) {
        v.warmTarget = null;
        v.taskState = 'IDLE';
      }
      return;
    }

    const currentTask = v.currentTaskId ? this.taskManager.getTask(v.currentTaskId) : null;
    if (currentTask?.type === 'EXPLORE' && (v.warmth < 25 || v.energy < 15)) {
      this.taskManager.releaseTask(currentTask.id);
      v.currentTaskId = null;
      v.path = [];
      v.hasIntermediatePath = false;
      v.taskState = 'IDLE';
    }

    const severeStorm =
      this.weatherSystem.currentWeather === 'BLIZZARD' ||
      this.weatherSystem.currentWeather === 'HEAVY_STORM';
    const inRoomNow =
      this.roomSystem.getRoomAtTile(Math.floor(v.position.x), Math.floor(v.position.y), this.grid.width) !==
      null;
    const nearHeatNow = this.isNearHeatSource(v.position.x, v.position.y);

    if (
      (v.warmth < 25 || (severeStorm && !inRoomNow && !nearHeatNow)) &&
      !v.warmTarget &&
      !v.isWaitingPath
    ) {
      const target = this.findWarmingTarget(v.position.x, v.position.y);
      if (target) {
        if (v.currentTaskId) {
          this.taskManager.releaseTask(v.currentTaskId);
          v.currentTaskId = null;
        }
        v.warmTarget = target;
        v.isWaitingPath = true;
        this.pathfindingClient.requestPath(
          this.grid,
          this.gridRevision,
          v.position.x,
          v.position.y,
          target.x,
          target.y,
          (path, isIntermediate) => {
            v.isWaitingPath = false;
            v.hasIntermediatePath = isIntermediate;
            v.path = path;
            v.taskState = path.length > 0 ? 'MOVING' : 'WARMING';
          }
        );
        return;
      }
    }

    if (v.taskState === 'SLEEPING') {
      if (!this.isNightTime() && v.energy >= 90) {
        v.sleepTarget = null;
        v.taskState = 'IDLE';
      }
      return;
    }

    if (v.taskState === 'IDLE') {
      if (!allowNewDecision || v.isWaitingPath || this.tickCount < v.chattingUntilTick) {
        return;
      }
      if (wantsSleep) {
        const bed = this.findFreeBed(v.id, v.position.x, v.position.y);
        if (bed) {
          v.sleepTarget = bed;
          v.isWaitingPath = true;
          this.pathfindingClient.requestPath(
            this.grid,
            this.gridRevision,
            v.position.x,
            v.position.y,
            bed.x,
            bed.y,
            (path, isIntermediate) => {
              v.isWaitingPath = false;
              v.hasIntermediatePath = isIntermediate;
              v.path = path;
              if (path.length > 0) {
                v.taskState = 'MOVING';
              } else {
                this.enterSleepingState(v);
              }
            }
          );
          return;
        }
      }

      const outpost = this.outpostSystem.getOutpost(v.assignedOutpostId);
      const task = this.taskManager.claimNearestTask(
        v.id,
        v.priorities,
        v.position.x,
        v.position.y,
        outpost ? { x: outpost.x + 0.5, y: outpost.y + 0.5, radius: 24 } : null,
        {
          skills: v.skills,
          isLowFood: this.stockpile.bread < this.world.entities.length * 2,
          isPreWinter:
            this.seasonSystem.season === 'AUTUMN' && this.seasonSystem.dayOfSeason >= 9,
          isLowIron: this.stockpile.ironIngot < 2,
          isSevereStorm: severeStorm,
          lastTaskCategory: v.lastTaskCategory ?? null,
        }
      );
      if (task) {
        v.lastTaskCategory = task.category;
        v.commitmentUntilTick = this.tickCount + 20;
      } else {
        if ((v.idleCooldownTicks ?? 0) > 0) return;
        const spot = this.pickIdleActivityTarget(v);
        if (!spot) {
          v.idleActivity = 'NONE';
          return;
        }
        v.idleActivity = spot.activity;
        v.isWaitingPath = true;
        this.pathfindingClient.requestPath(
          this.grid,
          this.gridRevision,
          v.position.x,
          v.position.y,
          spot.x,
          spot.y,
          (path) => {
            v.isWaitingPath = false;
            if (path.length > 0) {
              v.path = path;
              v.taskState = 'MOVING';
            } else {
              v.idleActivity = 'NONE';
              v.idleCooldownTicks = 40;
            }
          }
        );
        return;
      }

      v.idleActivity = 'NONE';
      // Pre-trip check: eat 1 bread before long expedition (> 30 tiles) if hungry
      if (
        Math.hypot(task.targetX + 0.5 - v.position.x, task.targetY + 0.5 - v.position.y) > 30 &&
        v.hunger < 65 &&
        this.stockpile.bread > 0
      ) {
        this.stockpile.bread -= 1;
        v.hunger = Math.min(100, v.hunger + 45);
      }
      v.currentTaskId = task.id;
      v.isWaitingPath = true;
      this.pathfindingClient.requestPath(
        this.grid,
        this.gridRevision,
        v.position.x,
        v.position.y,
        task.targetX,
        task.targetY,
        (path, isIntermediate) => {
          v.isWaitingPath = false;
          const dist = Math.hypot(task.targetX + 0.5 - v.position.x, task.targetY + 0.5 - v.position.y);
          const arrivalRadius = task.type === 'EXPLORE' ? 2.2 : 1.3;
          if (path.length === 0 && dist > arrivalRadius) {
            const fails = (this.taskPathFailCounts.get(task.id) ?? 0) + 1;
            this.taskPathFailCounts.set(task.id, fails);
            v.consecutivePathFails = (v.consecutivePathFails ?? 0) + 1;
            v.hasIntermediatePath = false;
            if (fails >= 2) {
              this.taskPathFailCounts.delete(task.id);
              this.taskManager.removeTask(task.id);
              if (!this.observerMode) {
                this.hudNotice = { id: this.nextHudNoticeId++, kind: 'unreachable' };
                this.notify();
              }
            } else {
              this.taskManager.releaseTask(task.id);
            }
            v.currentTaskId = null;
            v.taskState = 'IDLE';
            return;
          }
          this.taskPathFailCounts.delete(task.id);
          v.consecutivePathFails = 0;
          v.hasIntermediatePath = isIntermediate;
          v.path = path;
          v.taskState = path.length > 0 ? 'MOVING' : 'WORKING';
        }
      );
      return;
    }

    if (v.taskState === 'MOVING') {
      if (v.isWaitingPath) {
        return;
      }

      if (currentTask?.type === 'EXPLORE') {
        const expDist = Math.hypot(
          currentTask.targetX + 0.5 - v.position.x,
          currentTask.targetY + 0.5 - v.position.y
        );
        if (expDist <= 2.0) {
          v.path = [];
          v.hasIntermediatePath = false;
          v.taskState = 'WORKING';
          return;
        }
      }

      if (v.path.length === 0) {
        if (v.hasIntermediatePath) {
          v.hasIntermediatePath = false;
          const segGoal = v.sleepTarget
            ? v.sleepTarget
            : v.warmTarget
              ? v.warmTarget
              : currentTask
                ? { x: currentTask.targetX, y: currentTask.targetY }
                : null;
          if (segGoal) {
            v.isWaitingPath = true;
            this.pathfindingClient.requestPath(
              this.grid,
              this.gridRevision,
              v.position.x,
              v.position.y,
              segGoal.x,
              segGoal.y,
              (path, isIntermediate) => {
                v.isWaitingPath = false;
                const dist = Math.hypot(
                  segGoal.x + 0.5 - v.position.x,
                  segGoal.y + 0.5 - v.position.y
                );
                const arrivalRadius = currentTask?.type === 'EXPLORE' ? 2.2 : 1.3;
                if (path.length === 0 && dist > arrivalRadius && currentTask && !v.sleepTarget && !v.warmTarget) {
                  const fails = (this.taskPathFailCounts.get(currentTask.id) ?? 0) + 1;
                  this.taskPathFailCounts.set(currentTask.id, fails);
                  if (fails >= 2) {
                    this.taskPathFailCounts.delete(currentTask.id);
                    this.taskManager.removeTask(currentTask.id);
                    if (!this.observerMode) {
                      this.hudNotice = { id: this.nextHudNoticeId++, kind: 'unreachable' };
                      this.notify();
                    }
                  } else {
                    this.taskManager.releaseTask(currentTask.id);
                  }
                  v.currentTaskId = null;
                  v.taskState = 'IDLE';
                  return;
                }
                v.hasIntermediatePath = isIntermediate;
                v.path = path;
                if (path.length === 0) {
                  if (v.sleepTarget) {
                    this.enterSleepingState(v);
                  } else {
                    v.taskState = v.warmTarget ? 'WARMING' : 'WORKING';
                  }
                }
              }
            );
            return;
          }
        }

        if (v.sleepTarget) {
          this.enterSleepingState(v);
        } else if (v.warmTarget) {
          v.taskState = 'WARMING';
        } else if (v.currentTaskId) {
          v.taskState = 'WORKING';
        } else {
          if (v.idleActivity === 'WARM_GATHER') {
            v.chattingUntilTick = this.tickCount + 35;
          }
          v.idleCooldownTicks = 45;
          v.taskState = 'IDLE';
        }
        return;
      }
      const next = v.path[0];
      const dx = next.x - v.position.x;
      const dy = next.y - v.position.y;
      const dist = Math.hypot(dx, dy);
      const underfoot = this.grid.getTile(Math.floor(v.position.x), Math.floor(v.position.y));
      const roadMult = underfoot?.structure === 'road_stone' ? 1.3 : 1.0;
      const stageMult = v.lifeStage === 'ELDER' ? 0.8 : 1.0;
      const stepDist = VILLAGER_SPEED_TILES_PER_TICK * roadMult * stageMult * deltaTick;

      if (dist <= stepDist) {
        v.position.x = next.x;
        v.position.y = next.y;
        const stepTile = this.grid.getTile(Math.floor(next.x), Math.floor(next.y));
        if (stepTile && stepTile.structure === 'none' && stepTile.terrain !== 'water') {
          this.influenceSystem.recordFootstep(stepTile.x, stepTile.y);
        }
        v.path.shift();
        if (v.path.length === 0 && !v.hasIntermediatePath) {
          if (v.sleepTarget) {
            this.enterSleepingState(v);
          } else if (v.warmTarget) {
            v.taskState = 'WARMING';
          } else if (v.currentTaskId) {
            v.taskState = 'WORKING';
          } else {
            if (v.idleActivity === 'WARM_GATHER') {
              v.chattingUntilTick = this.tickCount + 35;
            }
            v.idleCooldownTicks = 45;
            v.taskState = 'IDLE';
          }
        }
      } else {
        v.position.x += (dx / dist) * stepDist;
        v.position.y += (dy / dist) * stepDist;
      }
      return;
    }

    if (v.taskState === 'WORKING') {
      if (!v.currentTaskId) {
        v.taskState = 'IDLE';
        return;
      }
      const task = this.taskManager.getTask(v.currentTaskId);
      if (!task) {
        v.currentTaskId = null;
        v.taskState = 'IDLE';
        return;
      }

      let workSpeed =
        task.category === 'farm' ? this.seasonSystem.getFarmWorkMultiplier() : 1.0;
      if (task.category === 'farm' && this.isNearWater(task.targetX, task.targetY, 2)) {
        workSpeed *= 1.25;
      }
      if (task.category === 'farm' && this.tribeSystem.isAllied('hilir')) {
        workSpeed *= 1.15;
      }
      if (
        task.category === 'farm' &&
        this.seasonSystem.season !== 'WINTER' &&
        this.isNearProp(task.targetX, task.targetY, 'watermill', 12)
      ) {
        workSpeed *= 1.5;
      }
      if (v.hasIronTool && v.toolDurability > 0) {
        workSpeed *= 1.35;
      }
      if (v.trait === 'HARDWORKER') {
        workSpeed *= 1.15;
      }
      for (const other of this.world.entities) {
        if (
          other.id !== v.id &&
          other.guildId === v.guildId &&
          Math.hypot(other.position.x - v.position.x, other.position.y - v.position.y) <= 4
        ) {
          workSpeed *= 1.1;
          break;
        }
      }
      if (task.type === 'cook_bread') {
        const room = this.roomSystem.getRoomAtTile(task.targetX, task.targetY, this.grid.width);
        if (room?.type === 'KITCHEN') workSpeed *= 1.25;
      } else if (task.type === 'SMELT_IRON' || task.type === 'CRAFT_TOOL') {
        const room = this.roomSystem.getRoomAtTile(task.targetX, task.targetY, this.grid.width);
        if (room?.type === 'WORKSHOP') workSpeed *= 1.25;
        if (
          task.type === 'SMELT_IRON' &&
          this.grid.getTile(task.targetX, task.targetY)?.prop === 'blast_furnace'
        ) {
          workSpeed *= 1.5;
        }
      }
      task.progressTicks += deltaTick * workSpeed;
      if (task.progressTicks >= task.workTicksRequired) {
        this.completeTask(task);
        const carryMap: Partial<Record<TaskItem['type'], CarryItemType>> = {
          chop_tree: 'wood',
          mine_ore: 'ore',
          harvest_wheat: 'wheat',
          cook_bread: 'bread',
          gather_berry: 'bread',
          SMELT_IRON: 'iron',
        };
        const carried = carryMap[task.type];
        if (carried) {
          v.carryingItem = carried;
          v.carryTicks = 45;
        }
        if (v.hasIronTool && v.toolDurability > 0) {
          v.toolDurability = Math.max(0, v.toolDurability - 1);
        }
        v.skills[task.category] += 1;
        v.currentTaskId = null;
        v.taskState = 'IDLE';
      }
    }
  }

  private pickIdleActivityTarget(
    v: VillagerEntity
  ): { activity: IdleActivity; x: number; y: number } | null {
    const roll = Math.abs(this.tickCount + v.name.length * 17 + Math.floor(v.position.x * 7)) % 10;
    const isDusk = !this.isNightTime() && this.timeOfDay >= 0.55;

    if (isDusk) {
      const warm = this.findWarmingTarget(v.position.x, v.position.y);
      if (warm) {
        return { activity: 'WARM_GATHER', x: Math.floor(warm.x), y: Math.floor(warm.y) };
      }
    }

    if (this.merchantSystem.phase === 'PARKED' && roll < 3) {
      return {
        activity: 'BROWSE_MERCHANT',
        x: MERCHANT_PARKING_TILE.x - 1,
        y: MERCHANT_PARKING_TILE.y + (roll % 2),
      };
    }

    const candidates: { activity: IdleActivity; x: number; y: number }[] = [];
    for (const t of this.grid.getAllTiles()) {
      if (t.tribeOwnerId) continue;
      if (Math.hypot(t.x - v.position.x, t.y - v.position.y) > 22) continue;
      if (t.prop === 'crate') {
        candidates.push({ activity: 'INSPECT_CRATE', x: t.x, y: t.y });
      } else if (t.structure === 'road_stone') {
        candidates.push({ activity: 'STROLL_ROAD', x: t.x, y: t.y });
      } else if (t.prop === 'flower_pot' || t.structure === 'farmland') {
        candidates.push({ activity: 'TEND_GARDEN', x: t.x, y: t.y });
      }
    }
    if (candidates.length === 0) return null;
    return candidates[(this.tickCount + v.name.length * 13) % candidates.length];
  }

  private completeTask(task: TaskItem): void {
    const tile = this.grid.getTile(task.targetX, task.targetY);
    if (tile) {
      switch (task.type) {
        case 'chop_tree': {
          const yieldWood = tile.resource === 'tree_large' ? 6 : 3;
          this.stockpile.wood += yieldWood;
          this.grid.setResource(task.targetX, task.targetY, 'none');
          this.tribeSystem.onTreeChoppedNear(task.targetX, task.targetY);
          this.gridRevision++;
          this.emitSound('chop', task.targetX, task.targetY);
          break;
        }
        case 'harvest_wheat': {
          const yieldWheat = Math.round(2 * this.seasonSystem.getHarvestBonusMultiplier());
          this.stockpile.wheat += yieldWheat;
          this.grid.setResource(task.targetX, task.targetY, 'none');
          this.gridRevision++;
          this.emitSound('chop', task.targetX, task.targetY);
          break;
        }
        case 'mine_ore':
          if (tile.resource === 'cinder_deposit') {
            this.stockpile.ancientEmber += 2;
            const dep = this.grid.depleteResource(task.targetX, task.targetY, 2);
            if (dep.depleted) {
              this.economySystem.addLog(
                this.dayCount,
                'depletion',
                `Deposit Bara Purba di (${task.targetX}, ${task.targetY}) habis!`
              );
              this.gridRevision++;
            }
          } else {
            this.stockpile.ore += 3;
            const dep = this.grid.depleteResource(task.targetX, task.targetY, 3);
            if (dep.depleted) {
              this.economySystem.addLog(
                this.dayCount,
                'depletion',
                `Tambang bijih di (${task.targetX}, ${task.targetY}) habis!`
              );
              this.gridRevision++;
            }
          }
          this.emitSound('mine', task.targetX, task.targetY);
          break;
        case 'gather_berry':
          this.stockpile.bread += 2;
          this.grid.setResource(task.targetX, task.targetY, 'berry_bush_empty');
          this.berryRegrowList.push({
            x: task.targetX,
            y: task.targetY,
            daysLeft: this.tribeSystem.isAllied('rimba') ? 1 : 3,
          });
          this.gridRevision++;
          this.emitSound('chop', task.targetX, task.targetY);
          break;
        case 'EXPLORE': {
          const cx = task.targetX + 0.5;
          const cy = task.targetY + 0.5;
          const revealR = this.tribeSystem.isAllied('rimba') ? 12 : 10;
          let newlyDiscoveredRuin = false;
          for (let ry = task.targetY - revealR; ry <= task.targetY + revealR; ry++) {
            for (let rx = task.targetX - revealR; rx <= task.targetX + revealR; rx++) {
              if (Math.hypot(rx + 0.5 - cx, ry + 0.5 - cy) > revealR) continue;
              if (!this.fogSystem.isExplored(rx, ry)) {
                const t = this.grid.getTile(rx, ry);
                if (t?.resource === 'ancient_ruin') {
                  newlyDiscoveredRuin = true;
                }
              }
            }
          }
          this.fogSystem.revealRadius(cx, cy, revealR);
          const discovered = this.tribeSystem.checkDiscoveries(this.fogSystem);
          if (discovered.length > 0) {
            this.hudNotice = {
              id: this.nextHudNoticeId++,
              kind: 'tribe_discovered',
              label: discovered[0].name,
            };
          } else if (newlyDiscoveredRuin) {
            this.hudNotice = { id: this.nextHudNoticeId++, kind: 'ruin_discovered' };
          }
          this.emitSound('coin', task.targetX, task.targetY);
          break;
        }
        case 'explore_ruin': {
          this.ruinsExploredCount += 1;
          this.grid.setResource(task.targetX, task.targetY, 'none');
          const zone = getWorldZone(task.targetX, task.targetY);
          const roll = Math.abs(task.targetX * 31 + task.targetY * 17 + this.tickCount) % 3;
          const parts: string[] = [];
          if (zone === 3) {
            const embers = 2 + (this.tickCount % 2);
            this.stockpile.ancientBlueprint += 1;
            this.stockpile.ancientEmber += embers;
            parts.push('+1 Cetak Biru', `+${embers} Bara Purba`);
          } else {
            if (roll === 0) {
              const coins = 20 + (this.tickCount % 16);
              this.stockpile.coins += coins;
              parts.push(`+${coins} Koin`);
            } else if (roll === 1) {
              const ingots = 2 + (this.tickCount % 2);
              this.stockpile.ironIngot += ingots;
              parts.push(`+${ingots} Besi`);
            } else {
              this.stockpile.ironTool += 1;
              parts.push('+1 Alat Besi');
            }
            if (zone === 2 && Math.abs(task.targetX * 13 + task.targetY * 7 + this.tickCount) % 10 < 4) {
              this.stockpile.ancientBlueprint += 1;
              parts.push('+1 Cetak Biru');
            }
          }
          this.ruinNotification = { id: this.nextRuinNotifId++, text: parts.join(', ') };
          this.gridRevision++;
          this.emitSound('coin', task.targetX, task.targetY);
          break;
        }
        case 'cook_bread':
          if (this.stockpile.wheat >= 2) {
            this.stockpile.wheat -= 2;
            this.stockpile.bread += 2;
            this.emitSound('cook', task.targetX, task.targetY);
          }
          break;
        case 'build_wall':
          this.grid.setResource(task.targetX, task.targetY, 'none');
          this.grid.setStructure(task.targetX, task.targetY, 'wall_wood');
          this.roomSystem.recompute(this.grid);
          this.gridRevision++;
          this.emitSound('build', task.targetX, task.targetY);
          break;
        case 'build_door':
          this.grid.setResource(task.targetX, task.targetY, 'none');
          this.grid.setStructure(task.targetX, task.targetY, 'door_wood');
          this.roomSystem.recompute(this.grid);
          this.gridRevision++;
          this.emitSound('build', task.targetX, task.targetY);
          break;
        case 'build_floor':
          this.grid.setStructure(task.targetX, task.targetY, 'floor_wood');
          this.roomSystem.recompute(this.grid);
          this.gridRevision++;
          this.emitSound('build', task.targetX, task.targetY);
          break;
        case 'build_road':
          this.grid.setStructure(task.targetX, task.targetY, 'road_stone');
          this.gridRevision++;
          this.emitSound('build', task.targetX, task.targetY);
          break;
        case 'build_bridge':
          this.grid.setStructure(task.targetX, task.targetY, 'bridge_wood');
          this.gridRevision++;
          this.emitSound('build', task.targetX, task.targetY);
          break;
        case 'build_bed':
          this.grid.setProp(task.targetX, task.targetY, 'bed');
          this.roomSystem.recompute(this.grid);
          this.gridRevision++;
          this.emitSound('build', task.targetX, task.targetY);
          break;
        case 'build_crate':
          this.grid.setProp(task.targetX, task.targetY, 'crate');
          this.roomSystem.recompute(this.grid);
          this.gridRevision++;
          this.emitSound('build', task.targetX, task.targetY);
          break;
        case 'build_fence':
          this.grid.setProp(task.targetX, task.targetY, 'fence');
          this.gridRevision++;
          this.emitSound('build', task.targetX, task.targetY);
          break;
        case 'build_torch':
          this.grid.setProp(task.targetX, task.targetY, 'torch');
          this.gridRevision++;
          this.emitSound('build', task.targetX, task.targetY);
          break;
        case 'build_flower_pot':
          this.grid.setProp(task.targetX, task.targetY, 'flower_pot');
          this.gridRevision++;
          this.emitSound('build', task.targetX, task.targetY);
          break;
        case 'build_oven':
          this.grid.setProp(task.targetX, task.targetY, 'oven');
          this.roomSystem.recompute(this.grid);
          this.gridRevision++;
          this.emitSound('build', task.targetX, task.targetY);
          break;
        case 'build_smelter':
          this.grid.setProp(task.targetX, task.targetY, 'smelter');
          this.roomSystem.recompute(this.grid);
          this.gridRevision++;
          this.emitSound('build', task.targetX, task.targetY);
          break;
        case 'build_anvil':
          this.grid.setProp(task.targetX, task.targetY, 'anvil');
          this.roomSystem.recompute(this.grid);
          this.gridRevision++;
          this.emitSound('build', task.targetX, task.targetY);
          break;
        case 'build_watchtower':
          this.grid.setProp(task.targetX, task.targetY, 'watchtower');
          this.fogSystem.revealRadius(task.targetX + 0.5, task.targetY + 0.5, 18);
          {
            const discovered = this.tribeSystem.checkDiscoveries(this.fogSystem);
            if (discovered.length > 0) {
              this.hudNotice = {
                id: this.nextHudNoticeId++,
                kind: 'tribe_discovered',
                label: discovered[0].name,
              };
            }
          }
          this.gridRevision++;
          this.emitSound('build', task.targetX, task.targetY);
          break;
        case 'build_outpost':
          this.grid.setProp(task.targetX, task.targetY, 'outpost_banner');
          this.outpostSystem.addOutpost(task.targetX, task.targetY);
          this.fogSystem.revealRadius(task.targetX + 0.5, task.targetY + 0.5, 14);
          {
            const discovered = this.tribeSystem.checkDiscoveries(this.fogSystem);
            if (discovered.length > 0) {
              this.hudNotice = {
                id: this.nextHudNoticeId++,
                kind: 'tribe_discovered',
                label: discovered[0].name,
              };
            }
          }
          this.gridRevision++;
          this.emitSound('build', task.targetX, task.targetY);
          break;
        case 'build_blast_furnace':
          this.grid.setProp(task.targetX, task.targetY, 'blast_furnace');
          this.roomSystem.recompute(this.grid);
          this.gridRevision++;
          this.emitSound('build', task.targetX, task.targetY);
          break;
        case 'build_watermill':
          this.grid.setProp(task.targetX, task.targetY, 'watermill');
          this.gridRevision++;
          this.emitSound('build', task.targetX, task.targetY);
          break;
        case 'build_covenant_hall':
          this.grid.setProp(task.targetX, task.targetY, 'covenant_hall');
          this.gridRevision++;
          this.emitSound('tier_up', task.targetX, task.targetY);
          this.checkCovenantMilestone();
          break;
        case 'SMELT_IRON':
          this.stockpile.ironIngot += tile.prop === 'blast_furnace' ? 2 : 1;
          this.emitSound('cook', task.targetX, task.targetY);
          break;
        case 'CRAFT_TOOL':
          this.stockpile.ironTool += 1;
          this.emitSound('build', task.targetX, task.targetY);
          break;
        case 'plant_wheat':
          this.grid.setStructure(task.targetX, task.targetY, 'farmland');
          this.grid.setResource(task.targetX, task.targetY, 'wheat');
          this.gridRevision++;
          this.emitSound('chop');
          break;
        case 'plant_tree':
          if (
            tile.terrain === 'grass' &&
            tile.structure === 'none' &&
            tile.resource === 'none' &&
            tile.prop === 'none'
          ) {
            if (this.stockpile.wood > 0) this.stockpile.wood -= 1;
            this.grid.setResource(task.targetX, task.targetY, 'tree_small');
            this.gridRevision++;
            this.emitSound('chop');
          }
          break;
        case 'deconstruct':
          if (tile.prop !== 'none') {
            if (tile.prop === 'outpost_banner') {
              const removed = this.outpostSystem.removeOutpostAt(task.targetX, task.targetY);
              if (removed) {
                for (const v of this.world.entities) {
                  if (v.assignedOutpostId === removed.id) {
                    v.assignedOutpostId = null;
                  }
                }
              }
            }
            this.grid.setProp(task.targetX, task.targetY, 'none');
          } else if (tile.structure === 'wall_wood' || tile.structure === 'door_wood') {
            this.grid.setStructure(task.targetX, task.targetY, 'none');
            this.stockpile.wood += 1;
          }
          this.roomSystem.recompute(this.grid);
          this.gridRevision++;
          this.emitSound('build');
          break;
        case 'remove_floor':
          if (tile.structure === 'floor_wood' || tile.structure === 'farmland') {
            this.grid.setStructure(task.targetX, task.targetY, 'none');
            this.roomSystem.recompute(this.grid);
            this.gridRevision++;
            this.emitSound('build');
          }
          break;
      }
    }
    this.taskManager.removeTask(task.id);
  }

  private isNearProp(tx: number, ty: number, prop: 'watermill', radius: number): boolean {
    const rSq = radius * radius;
    for (const t of this.grid.getAllTiles()) {
      if (t.prop === prop) {
        const dx = t.x - tx;
        const dy = t.y - ty;
        if (dx * dx + dy * dy <= rSq) return true;
      }
    }
    return false;
  }

  private isNearWater(tileX: number, tileY: number, radius: number): boolean {
    for (let dy = -radius; dy <= radius; dy++) {
      for (let dx = -radius; dx <= radius; dx++) {
        if (this.grid.getTile(tileX + dx, tileY + dy)?.terrain === 'water') {
          return true;
        }
      }
    }
    return false;
  }

  private computeHappiness(): number {
    let beds = 0;
    for (const tile of this.grid.getAllTiles()) {
      if (tile.prop === 'bed') beds++;
    }
    const villagerCount = Math.max(1, this.world.entities.length);
    const bedScore = Math.min(40, Math.round((beds / villagerCount) * 40));
    const foodScore = Math.min(35, this.stockpile.bread * 7 + this.stockpile.wheat * 2);
    const hallBonus = this.hasCovenantHall() ? 15 : 0;
    return Math.min(100, 25 + bedScore + foodScore + this.socialHappinessBonus + hallBonus);
  }

  public simulateOfflineCatchUp(elapsedMs: number): number {
    if (elapsedMs < 3000) return 0;
    const targetTicks = Math.min(7200, Math.floor(elapsedMs / 150));
    if (targetTicks <= 0) return 0;
    const startDay = this.dayCount;
    for (let i = 0; i < targetTicks; i++) {
      this.tickCount++;
      this.stepOfflineTick();
    }
    const daysPassed = Math.max(0, this.dayCount - startDay);
    this.economySystem.addLog(
      this.dayCount,
      'build',
      `Simulasi offline: +${daysPassed} hari (${targetTicks} tick) berjalan otomatis.`
    );
    this.notify();
    return targetTicks;
  }

  private stepOfflineTick(): void {
    const dt = 1;
    this.timeOfDay += dt / DAY_LENGTH_TICKS;
    if (this.timeOfDay >= 1) {
      this.timeOfDay -= 1;
      this.dayCount += 1;
      this.seasonSystem.advanceDay();
      this.weatherSystem.onNewDay(this.seasonSystem.totalDays, this.seasonSystem.season);
      this.runDailyForestRegeneration();
      this.influenceSystem.decayDaily();
      this.runDailyDemographics();
      this.tribeSystem.tickDailyDemographics(
        this.grid,
        this.dayCount,
        this.demographicStats,
        (kind, text) => this.economySystem.addLog(this.dayCount, kind, text)
      );
      this.economySystem.evaluateInstant(
        this.stockpile,
        this.tribeSystem.tribes,
        this.tribeSystem.regionalCaravans,
        this.world.entities.length + this.tribeSystem.tribeVillagers.length,
        this.countWorldTrees(),
        this.dayCount,
        true
      );
    }
    this.tribeSystem.tickRegionalCaravans(this.grid, dt);
    if (this.tickCount % 120 === 0) {
      this.mayorSystem.tick({
        grid: this.grid,
        fogSystem: this.fogSystem,
        influenceSystem: this.influenceSystem,
        taskManager: this.taskManager,
        stockpile: this.stockpile,
        villagers: this.world.entities,
        rooms: this.roomSystem.getRooms(),
        tierStatus: this.progressionSystem.evaluateTierStatus(
          this.villageTier,
          this.roomSystem.getRooms(),
          this.world.entities,
          this.stockpile,
          this.computeHappiness(),
          this.hasPinnacleBuilding()
        ),
        outposts: this.outpostSystem.exportOutposts(),
        merchantPhase: this.merchantSystem.phase,
        tradeOffers: this.merchantSystem.getOffers(
          this.tribeSystem,
          this.marketSaturation,
          this.economySystem.inflationRate
        ),
        tribes: this.tribeSystem.tribes,
        dayCount: this.dayCount,
        queueTool: (mode, x, y) => this.applyToolAtTile(mode, x, y),
        upgradeTier: () => this.upgradeVillageTier(),
        executeTrade: (offerId) => this.executeTrade(offerId),
        sendTribute: (tribeId) => this.sendTribeTribute(tribeId),
        addWorldLog: (kind: WorldLogKind, text: string) =>
          this.economySystem.addLog(this.dayCount, kind, text),
      });
    }
    const list = [...this.world.entities];
    for (const v of list) {
      this.updateVillagerNeeds(v, dt);
      if (this.world.entities.includes(v)) {
        this.updateVillagerAI(v, dt, this.tickCount % 5 === 0);
      }
    }
  }

  public exportState(): SerializedSimState {
    return {
      version: 2,
      lastSavedRealTimeMs: Date.now(),
      worldSeed: this.grid.seed,
      tickCount: this.tickCount,
      dayCount: this.dayCount,
      year: this.seasonSystem.year,
      seasonIndex: this.seasonSystem.seasonIndex,
      dayOfSeason: this.seasonSystem.dayOfSeason,
      timeOfDay: this.timeOfDay,
      villageTier: this.villageTier,
      activeMerchantId: this.merchantSystem.activeMerchantId,
      merchantPhase: this.merchantSystem.phase,
      merchantPos: { ...this.merchantSystem.pos },
      merchantFacing: this.merchantSystem.facing,
      wandererCooldownDays: this.eventSystem.wandererCooldownDays,
      socialHappinessBonus: this.socialHappinessBonus,
      weather: this.weatherSystem.currentWeather,
      cooldownDaysRemaining: this.weatherSystem.cooldownDaysRemaining,
      winterFuelTicks: this.winterFuelTicks,
      autoMaintainEnabled: this.autoMaintainEnabled,
      observerMode: this.observerMode,
      marketSaturation: { ...this.marketSaturation },
      inflationRate: this.economySystem.inflationRate,
      economyHistory: this.economySystem.exportState().history,
      worldLog: this.economySystem.exportState().worldLog,
      demographicStats: { ...this.demographicStats },
      covenantCompleted: this.covenantCompleted,
      ruinsExploredCount: this.ruinsExploredCount,
      ...this.tribeSystem.exportTribes(),
      outposts: this.outpostSystem.exportOutposts(),
      guildPriorities: this.guildSystem.exportPriorities(),
      stockpile: { ...this.stockpile },
      merchantTicksLeft: this.merchantTicksLeft,
      rotationIndex: this.merchantSystem.rotationIndex,
      dirtyChunks: this.grid.getDirtyChunks(),
      fogChunks: this.fogSystem.exportFog(),
      fogAllRevealed: this.fogSystem.allRevealed,
      villagers: this.world.entities.map((v) => ({
        ...v,
        position: { ...v.position },
        skills: { ...v.skills },
        priorities: { ...v.priorities },
        sleepTarget: v.sleepTarget ? { ...v.sleepTarget } : null,
        path: [...v.path],
      })),
    };
  }

  public importState(saved: SerializedSimState): boolean {
    if (saved.version !== 1 && saved.version !== 2) return false;

    this.tickCount = saved.tickCount;
    this.dayCount = saved.dayCount ?? 1;
    this.seasonSystem.year = saved.year ?? 1;
    this.seasonSystem.seasonIndex = saved.seasonIndex ?? 0;
    this.seasonSystem.dayOfSeason = saved.dayOfSeason ?? 1;
    this.seasonSystem.totalDays = this.dayCount;
    this.timeOfDay = saved.timeOfDay ?? 0.28;
    this.villageTier = saved.villageTier ?? 1;
    if (saved.activeMerchantId) {
      this.merchantSystem.setMerchantById(saved.activeMerchantId);
    } else {
      this.merchantSystem.rotationIndex = saved.rotationIndex ?? 0;
    }
    this.merchantSystem.phase = saved.merchantPhase ?? 'PARKED';
    this.merchantSystem.pos = saved.merchantPos
      ? { ...saved.merchantPos }
      : { x: MERCHANT_PARKING_TILE.x + 0.5, y: MERCHANT_PARKING_TILE.y + 0.5 };
    this.merchantSystem.facing = saved.merchantFacing ?? 'left';
    this.eventSystem.wandererCooldownDays = saved.wandererCooldownDays ?? 0;
    this.socialHappinessBonus = saved.socialHappinessBonus ?? 0;
    this.weatherSystem.currentWeather = saved.weather ?? 'CLEAR';
    this.weatherSystem.cooldownDaysRemaining = saved.cooldownDaysRemaining ?? 0;
    this.winterFuelTicks = saved.winterFuelTicks ?? 0;
    this.autoMaintainEnabled = true;
    this.observerMode = true;
    this.marketSaturation = saved.marketSaturation ? { ...saved.marketSaturation } : {};
    this.economySystem.importState(saved.inflationRate, saved.economyHistory, saved.worldLog);
    this.demographicStats = saved.demographicStats
      ? { ...saved.demographicStats }
      : { totalBirths: 0, deathsStarvation: 0, deathsCold: 0, deathsOldAge: 0, deathsPlague: 0 };
    this.covenantCompleted = saved.covenantCompleted ?? false;
    this.ruinsExploredCount = saved.ruinsExploredCount ?? 0;
    Object.assign(this.stockpile, {
      wood: saved.stockpile.wood ?? 0,
      ore: saved.stockpile.ore ?? 0,
      wheat: saved.stockpile.wheat ?? 0,
      bread: saved.stockpile.bread ?? 0,
      coins: saved.stockpile.coins ?? 0,
      ironIngot: saved.stockpile.ironIngot ?? 0,
      ironTool: saved.stockpile.ironTool ?? 0,
      ancientEmber: saved.stockpile.ancientEmber ?? 0,
      ancientBlueprint: saved.stockpile.ancientBlueprint ?? 0,
    });
    this.merchantTicksLeft = saved.merchantTicksLeft;

    this.grid.resetWithSeed(saved.worldSeed ?? 2026);
    this.tribeSystem.importTribes(
      saved.worldSeed ?? 2026,
      this.grid,
      saved.tribes,
      saved.tribeVillagers,
      saved.activeRumor,
      saved.tribeCouriers,
      saved.regionalCaravans
    );
    this.outpostSystem.importOutposts(saved.outposts);
    this.guildSystem.importPriorities(saved.guildPriorities);
    if (saved.dirtyChunks && saved.dirtyChunks.length > 0) {
      this.grid.applyDirtyChunks(saved.dirtyChunks);
    } else if (saved.tiles) {
      for (const t of saved.tiles) {
        this.grid.setTerrain(t.x, t.y, t.terrain);
        this.grid.setStructure(t.x, t.y, t.structure);
        this.grid.setResource(t.x, t.y, t.resource);
        this.grid.setProp(t.x, t.y, t.prop);
        if (t.prop === 'bed') {
          this.grid.setBedOwner(t.x, t.y, t.bedOwnerId ?? null);
        }
      }
    }

    for (const existing of [...this.world.entities]) {
      this.world.remove(existing);
    }
    for (const sv of saved.villagers) {
      this.world.add({
        id: sv.id,
        name: sv.name,
        variant: sv.variant,
        position: { x: sv.position.x, y: sv.position.y },
        skills: { ...sv.skills },
        priorities: { ...sv.priorities },
        hunger: sv.hunger ?? 85,
        energy: sv.energy ?? 90,
        warmth: sv.warmth ?? 95,
        health: sv.health ?? 100,
        ageDays: sv.ageDays ?? 25 * DAYS_PER_YEAR,
        lifeStage: sv.lifeStage ?? 'ADULT',
        isSick: sv.isSick ?? false,
        sickTicksRemaining: sv.sickTicksRemaining ?? 0,
        spouseId: sv.spouseId ?? null,
        hasIronTool: sv.hasIronTool ?? false,
        toolDurability: sv.toolDurability ?? (sv.hasIronTool ? 150 : 0),
        trait: sv.trait ?? 'HARDWORKER',
        guildId: sv.guildId ?? 'general',
        assignedOutpostId: sv.assignedOutpostId ?? null,
        chattingUntilTick: 0,
        socialCooldownUntilTick: 0,
        taskState: 'IDLE',
        currentTaskId: null,
        sleepTarget: null,
        warmTarget: null,
        path: [],
      });
    }

    this.fogSystem.reset();
    this.fogSystem.allRevealed = true;

    this.roomSystem.recompute(this.grid);
    this.gridRevision++;
    this.notify();
    return true;
  }

  public getSnapshot(): SimSnapshot {
    const econTotals = this.economySystem.computeTotals(
      this.stockpile,
      this.tribeSystem.tribes,
      this.tribeSystem.regionalCaravans
    );
    return {
      tick: this.tickCount,
      gameSeconds: Math.floor((this.tickCount * FIXED_TICK_MS) / 1000),
      dayCount: this.dayCount,
      year: this.seasonSystem.year,
      season: this.seasonSystem.season,
      nextSeason: this.seasonSystem.nextSeason,
      seasonTransition: this.seasonSystem.getTransitionBlend(this.timeOfDay),
      dayOfSeason: this.seasonSystem.dayOfSeason,
      timeOfDay: this.timeOfDay,
      isNight: this.isNightTime(),
      weather: this.weatherSystem.currentWeather,
      weatherWarning: this.weatherSystem.warningActive,
      speed: this.speed,
      population: this.world.entities.length,
      happiness: this.computeHappiness(),
      stockpile: { ...this.stockpile },
      stockpileCapacity: 100 + this.roomSystem.getStorageBonusCapacity(),
      rooms: this.roomSystem.getRooms(),
      tierStatus: this.progressionSystem.evaluateTierStatus(
        this.villageTier,
        this.roomSystem.getRooms(),
        this.world.entities,
        this.stockpile,
        this.computeHappiness(),
        this.hasPinnacleBuilding()
      ),
      activeTaskCount: this.taskManager.getCount(),
      gridRevision: this.gridRevision,
      fogRevision: this.fogSystem.revision,
      merchantRefreshSeconds: Math.max(0, Math.ceil((this.merchantTicksLeft * FIXED_TICK_MS) / 1000)),
      activeMerchant: this.merchantSystem.activeMerchant,
      merchantPhase: this.merchantSystem.phase,
      merchantPos: { ...this.merchantSystem.pos },
      merchantFacing: this.merchantSystem.facing,
      parkingTile: { ...MERCHANT_PARKING_TILE },
      tradeOffers: this.merchantSystem.getOffers(
        this.tribeSystem,
        this.marketSaturation,
        this.economySystem.inflationRate
      ),
      activeEvent: this.eventSystem.activeEvent,
      ruinNotification: this.ruinNotification,
      hudNotice: this.hudNotice,
      furnacesLit: this.furnacesLit,
      autoMaintainEnabled: this.autoMaintainEnabled,
      observerMode: this.observerMode,
      covenantCompleted: this.covenantCompleted,
      ruinsExploredCount: this.ruinsExploredCount,
      inflationRate: this.economySystem.inflationRate,
      globalMoneySupply: econTotals.moneySupply,
      globalGoodsIndex: econTotals.goodsIndex,
      totalWorldTrees: this.countWorldTrees(),
      economyHistory: this.economySystem.history,
      worldLog: this.economySystem.worldLog,
      demographicStats: { ...this.demographicStats },
      colonyExtinct: this.world.entities.length === 0,
      tribes: this.tribeSystem.tribes.map((t) => ({
        ...t,
        homeTile: { ...t.homeTile },
        pendingBuilds: t.pendingBuilds.map((b) => ({ ...b })),
        stockpile: { ...t.stockpile },
      })),
      tribeVillagers: this.tribeSystem.tribeVillagers.map((v) => ({
        ...v,
        bedTile: v.bedTile ? { ...v.bedTile } : null,
      })),
      tribeCouriers: this.tribeSystem.tribeCouriers.map((c) => ({ ...c })),
      regionalCaravans: this.tribeSystem.regionalCaravans.map((c) => ({
        ...c,
        cargo: { ...c.cargo },
      })),
      activeRumor: this.tribeSystem.activeRumor ? { ...this.tribeSystem.activeRumor } : null,
      outposts: this.outpostSystem.exportOutposts(),
      guildPriorities: this.guildSystem.exportPriorities(),
      villagers: this.world.entities.map((v) => ({
        ...v,
        position: { ...v.position },
        skills: { ...v.skills },
        priorities: { ...v.priorities },
        sleepTarget: v.sleepTarget ? { ...v.sleepTarget } : null,
        path: [...v.path],
      })),
    };
  }

  public destroy(): void {
    this.pathfindingClient.destroy();
  }

  private countWorldTrees(): number {
    this.ensureGridCache();
    return this.cachedTreeCount;
  }

  public subscribe(listener: SimListener): () => void {
    this.listeners.add(listener);
    listener(this.getSnapshot());
    return () => {
      this.listeners.delete(listener);
    };
  }

  /** Per-tick-batch snapshot stream for the PixiJS renderer (not throttled). */
  public subscribeRender(listener: SimListener): () => void {
    this.renderListeners.add(listener);
    listener(this.getSnapshot());
    return () => {
      this.renderListeners.delete(listener);
    };
  }

  private notify(): void {
    const snap = this.getSnapshot();
    this.lastUiNotifyMs = Date.now();
    for (const listener of this.renderListeners) {
      listener(snap);
    }
    for (const listener of this.listeners) {
      listener(snap);
    }
  }
}
