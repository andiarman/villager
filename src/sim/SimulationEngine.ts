import { World } from 'miniplex';
import { EventSystem } from './EventSystem';
import { FogOfWarSystem } from './FogOfWarSystem';
import { GridSystem } from './GridSystem';
import { MERCHANT_PARKING_TILE, MerchantSystem } from './MerchantSystem';
import { PathfindingClient } from './PathfindingClient';
import { getMaxVillagersForTier, ProgressionSystem } from './ProgressionSystem';
import { RoomSystem } from './RoomSystem';
import { SEASONS_ORDER, SeasonSystem } from './SeasonSystem';
import { TaskManager } from './TaskManager';
import { WeatherSystem } from './WeatherSystem';
import type {
  BedHoverInfo,
  JobCategory,
  SeasonType,
  SerializedSimState,
  SimSnapshot,
  SimSoundEvent,
  SimSpeed,
  SoundPayload,
  Stockpile,
  TaskItem,
  ToolMode,
  VillagerEntity,
  VillagerTrait,
  WeatherType,
} from './types';

export type SimListener = (snapshot: SimSnapshot) => void;
export type SoundListener = (payload: SoundPayload) => void;
export type NewDayListener = (snapshot: SimSnapshot) => void;

const FIXED_TICK_MS = 100;
const VILLAGER_SPEED_TILES_PER_TICK = 0.28;
const MERCHANT_ROTATION_TICKS = 600;
const DAY_LENGTH_TICKS = 600; // 60s full day-night cycle at 1x speed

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
];

const TOOL_COST: Partial<Record<ToolMode, { wood?: number; ore?: number; ironIngot?: number }>> = {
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
  public readonly pathfindingClient = new PathfindingClient();

  private readonly stockpile: Stockpile = {
    wood: 24,
    ore: 6,
    wheat: 6,
    bread: 4,
    coins: 10,
    ironIngot: 0,
    ironTool: 0,
  };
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
  private devLockTime = false;
  private readonly berryRegrowList: { x: number; y: number; daysLeft: number }[] = [];
  private ruinNotification: { id: number; text: string } | null = null;
  private nextRuinNotifId = 1;
  private readonly listeners = new Set<SimListener>();
  private readonly soundListeners = new Set<SoundListener>();
  private readonly newDayListeners = new Set<NewDayListener>();

  constructor(seed = 2026) {
    this.grid = new GridSystem(seed);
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
      hasIronTool: false,
      trait: 'CHEERFUL',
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
      hasIronTool: false,
      trait: 'COLD_RESISTANT',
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
      hasIronTool: false,
      trait: 'HARDWORKER',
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
    const smelter = this.grid.getAllTiles().find((t) => t.prop === 'smelter');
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

  public upgradeVillageTier(): boolean {
    const status = this.progressionSystem.evaluateTierStatus(
      this.villageTier,
      this.roomSystem.getRooms(),
      this.world.entities,
      this.stockpile,
      this.computeHappiness()
    );
    if (!status.canUpgrade || status.nextTier === null) return false;
    this.stockpile.coins -= status.upgradeCostCoins;
    this.villageTier = status.nextTier;
    this.emitSound('tier_up');
    this.notify();
    return true;
  }

  public executeTrade(offerId: string): boolean {
    if (this.merchantSystem.phase !== 'PARKED') return false;
    const offers = this.merchantSystem.getOffers();
    const offer = offers.find((o) => o.id === offerId);
    if (!offer) return false;
    if (this.stockpile[offer.giveResource] < offer.giveAmount) return false;

    this.stockpile[offer.giveResource] -= offer.giveAmount;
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
        this.spawnRecruitVillager();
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
    return true;
  }

  public canApplyToolAtTile(mode: ToolMode, tileX: number, tileY: number): boolean {
    if (!this.fogSystem.isExplored(tileX, tileY)) return false;
    const tile = this.grid.getTile(tileX, tileY);
    if (!tile) return false;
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
    } else if (tile.resource === 'ore_deposit') {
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
    this.weatherSystem.weatherTicksRemaining = weather === 'CLEAR' ? 0 : 600;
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
      this.notify();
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
        this.tryRecruitVillager();
        const snap = this.getSnapshot();
        for (const listener of this.newDayListeners) {
          listener(snap);
        }
      }
    }

    this.weatherSystem.tick(deltaTick, this.seasonSystem.season);

    if (this.merchantSystem.phase === 'PARKED') {
      this.merchantTicksLeft -= deltaTick;
      if (this.merchantTicksLeft <= 0) {
        this.merchantTicksLeft = MERCHANT_ROTATION_TICKS;
        this.merchantSystem.startDeparture();
      }
    } else {
      this.merchantSystem.tickMovement(deltaTick);
    }

    for (const villager of this.world.entities) {
      this.updateVillagerNeeds(villager, deltaTick);
      this.updateVillagerAI(villager, deltaTick);
    }
    if (this.tickCount % 5 === 0) {
      for (const villager of this.world.entities) {
        this.fogSystem.revealRadius(villager.position.x, villager.position.y, 6);
      }
    }
    this.updateSocialInteractions();
  }

  private updateVillagerNeeds(v: VillagerEntity, deltaTick: number): void {
    const hungerMult = v.trait === 'FRUGAL' ? 0.75 : 1.0;
    v.hunger = Math.max(0, v.hunger - 0.04 * hungerMult * deltaTick);
    const vx = Math.floor(v.position.x);
    const vy = Math.floor(v.position.y);
    const inRoom = this.roomSystem.getRoomAtTile(vx, vy, this.grid.width);
    const nearHeat = this.isNearHeatSource(v.position.x, v.position.y);

    const coldMult = v.trait === 'COLD_RESISTANT' ? 0.5 : 1.0;
    if (nearHeat) {
      v.warmth = Math.min(100, v.warmth + 0.9 * deltaTick);
    } else if (inRoom !== null) {
      v.warmth = Math.min(100, v.warmth + 0.4 * deltaTick);
    } else if (this.weatherSystem.currentWeather === 'BLIZZARD') {
      v.warmth = Math.max(0, v.warmth - 0.55 * coldMult * deltaTick);
    } else if (this.seasonSystem.season === 'WINTER') {
      v.warmth = Math.max(0, v.warmth - 0.28 * coldMult * deltaTick);
    } else {
      v.warmth = Math.min(100, v.warmth + 0.3 * deltaTick);
    }

    const coldPenalty = this.seasonSystem.season === 'WINTER' && !inRoom && !nearHeat ? 0.04 * coldMult : 0;
    const energyMult = v.trait === 'HARDWORKER' ? 1.1 : 1.0;
    if (v.taskState === 'SLEEPING') {
      const sleepBonus = inRoom?.type === 'BEDROOM' ? 1.3 : 1.0;
      v.energy = Math.min(100, v.energy + 0.65 * sleepBonus * deltaTick);
    } else {
      v.energy = Math.max(0, v.energy - (0.05 * energyMult + coldPenalty) * deltaTick);
    }

    if (!v.hasIronTool && this.stockpile.ironTool > 0) {
      this.stockpile.ironTool -= 1;
      v.hasIronTool = true;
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
  }

  private isNearHeatSource(vx: number, vy: number): boolean {
    for (const t of this.grid.getAllTiles()) {
      if ((t.prop === 'oven' || t.prop === 'torch') && Math.hypot(t.x + 0.5 - vx, t.y + 0.5 - vy) <= 3.5) {
        return true;
      }
    }
    return false;
  }

  private findWarmingTarget(): { x: number; y: number } | null {
    for (const t of this.grid.getAllTiles()) {
      if (t.prop === 'oven') return { x: t.x + 0.5, y: t.y + 0.5 };
    }
    for (const t of this.grid.getAllTiles()) {
      if (t.prop === 'torch') return { x: t.x + 0.5, y: t.y + 0.5 };
    }
    return null;
  }

  private findFreeBed(villagerId: string, fromX: number, fromY: number): { x: number; y: number } | null {
    // 1. Priority: villager's own claimed bed
    for (const tile of this.grid.getAllTiles()) {
      if (tile.prop === 'bed' && tile.bedOwnerId === villagerId) {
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
    for (const tile of this.grid.getAllTiles()) {
      if (
        tile.prop === 'bed' &&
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

  private tryRecruitVillager(): void {
    const maxV = getMaxVillagersForTier(this.villageTier);
    if (this.world.entities.length >= maxV) return;
    let beds = 0;
    for (const tile of this.grid.getAllTiles()) {
      if (tile.prop === 'bed') beds++;
    }
    if (beds > this.world.entities.length && this.computeHappiness() >= 70 && this.stockpile.bread >= 2) {
      this.spawnRecruitVillager();
    }
  }

  private spawnRecruitVillager(): void {
    const template = RECRUIT_NAMES[this.recruitCounter % RECRUIT_NAMES.length];
    const trait = TRAITS_POOL[(this.recruitCounter + this.dayCount) % TRAITS_POOL.length];
    this.recruitCounter++;
    this.world.add({
      id: `villager_${this.tickCount}_${this.recruitCounter}`,
      name: template.name,
      variant: template.variant,
      position: { x: 28.5, y: 36.5 },
      skills: { build: 2, farm: 2, gather: 3, cook: 1 },
      priorities: { build: true, farm: true, gather: true, cook: false },
      hunger: 85,
      energy: 95,
      warmth: 95,
      hasIronTool: false,
      trait,
      chattingUntilTick: 0,
      socialCooldownUntilTick: 0,
      taskState: 'IDLE',
      currentTaskId: null,
      sleepTarget: null,
      warmTarget: null,
      path: [],
    });
    this.emitSound('recruit');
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
          break;
        }
      }
    }
  }

  private updateVillagerAI(v: VillagerEntity, deltaTick: number): void {
    const wantsSleep = (this.isNightTime() && v.energy < 80) || v.energy <= 20;

    if (v.taskState === 'WARMING') {
      if (v.warmth >= 85) {
        v.warmTarget = null;
        v.taskState = 'IDLE';
      }
      return;
    }

    if (v.warmth < 30 && v.taskState !== 'SLEEPING' && !v.warmTarget && !v.isWaitingPath) {
      const target = this.findWarmingTarget();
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
          (path) => {
            v.isWaitingPath = false;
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
      if (v.isWaitingPath || this.tickCount < v.chattingUntilTick) {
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
            (path) => {
              v.isWaitingPath = false;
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

      const task = this.taskManager.claimNearestTask(
        v.id,
        v.priorities,
        v.position.x,
        v.position.y
      );
      if (!task) return;

      v.currentTaskId = task.id;
      v.isWaitingPath = true;
      this.pathfindingClient.requestPath(
        this.grid,
        this.gridRevision,
        v.position.x,
        v.position.y,
        task.targetX,
        task.targetY,
        (path) => {
          v.isWaitingPath = false;
          const dist = Math.hypot(task.targetX + 0.5 - v.position.x, task.targetY + 0.5 - v.position.y);
          if (path.length === 0 && dist > 1.3) {
            this.taskManager.releaseTask(task.id);
            v.currentTaskId = null;
            v.taskState = 'IDLE';
            return;
          }
          v.path = path;
          v.taskState = path.length > 0 ? 'MOVING' : 'WORKING';
        }
      );
      return;
    }

    if (v.taskState === 'MOVING') {
      if (v.path.length === 0) {
        if (v.sleepTarget) {
          this.enterSleepingState(v);
        } else {
          v.taskState = v.warmTarget ? 'WARMING' : 'WORKING';
        }
        return;
      }
      const next = v.path[0];
      const dx = next.x - v.position.x;
      const dy = next.y - v.position.y;
      const dist = Math.hypot(dx, dy);
      const underfoot = this.grid.getTile(Math.floor(v.position.x), Math.floor(v.position.y));
      const roadMult = underfoot?.structure === 'road_stone' ? 1.3 : 1.0;
      const stepDist = VILLAGER_SPEED_TILES_PER_TICK * roadMult * deltaTick;

      if (dist <= stepDist) {
        v.position.x = next.x;
        v.position.y = next.y;
        v.path.shift();
        if (v.path.length === 0) {
          if (v.sleepTarget) {
            this.enterSleepingState(v);
          } else {
            v.taskState = v.warmTarget ? 'WARMING' : 'WORKING';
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
      if (v.hasIronTool) {
        workSpeed *= 1.35;
      }
      if (v.trait === 'HARDWORKER') {
        workSpeed *= 1.15;
      }
      if (task.type === 'cook_bread') {
        const room = this.roomSystem.getRoomAtTile(task.targetX, task.targetY, this.grid.width);
        if (room?.type === 'KITCHEN') workSpeed *= 1.25;
      } else if (task.type === 'SMELT_IRON' || task.type === 'CRAFT_TOOL') {
        const room = this.roomSystem.getRoomAtTile(task.targetX, task.targetY, this.grid.width);
        if (room?.type === 'WORKSHOP') workSpeed *= 1.25;
      }
      task.progressTicks += deltaTick * workSpeed;
      if (task.progressTicks >= task.workTicksRequired) {
        this.completeTask(task);
        v.skills[task.category] += 1;
        v.currentTaskId = null;
        v.taskState = 'IDLE';
      }
    }
  }

  private completeTask(task: TaskItem): void {
    const tile = this.grid.getTile(task.targetX, task.targetY);
    if (tile) {
      switch (task.type) {
        case 'chop_tree': {
          const yieldWood = tile.resource === 'tree_large' ? 6 : 3;
          this.stockpile.wood += yieldWood;
          this.grid.setResource(task.targetX, task.targetY, 'none');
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
          this.stockpile.ore += 3;
          this.emitSound('mine', task.targetX, task.targetY);
          break;
        case 'gather_berry':
          this.stockpile.bread += 2;
          this.grid.setResource(task.targetX, task.targetY, 'berry_bush_empty');
          this.berryRegrowList.push({ x: task.targetX, y: task.targetY, daysLeft: 3 });
          this.gridRevision++;
          this.emitSound('chop', task.targetX, task.targetY);
          break;
        case 'explore_ruin': {
          this.grid.setResource(task.targetX, task.targetY, 'none');
          const roll = Math.abs(task.targetX * 31 + task.targetY * 17 + this.tickCount) % 3;
          let msg = '';
          if (roll === 0) {
            const coins = 20 + (this.tickCount % 16);
            this.stockpile.coins += coins;
            msg = `+${coins} Koin`;
          } else if (roll === 1) {
            const ingots = 2 + (this.tickCount % 2);
            this.stockpile.ironIngot += ingots;
            msg = `+${ingots} Besi`;
          } else {
            this.stockpile.ironTool += 1;
            msg = '+1 Alat Besi';
          }
          this.ruinNotification = { id: this.nextRuinNotifId++, text: msg };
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
          this.gridRevision++;
          this.emitSound('build', task.targetX, task.targetY);
          break;
        case 'SMELT_IRON':
          this.stockpile.ironIngot += 1;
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
        case 'deconstruct':
          if (tile.prop !== 'none') {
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
    return Math.min(100, 25 + bedScore + foodScore + this.socialHappinessBonus);
  }

  public exportState(): SerializedSimState {
    return {
      version: 2,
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
    Object.assign(this.stockpile, {
      wood: saved.stockpile.wood ?? 0,
      ore: saved.stockpile.ore ?? 0,
      wheat: saved.stockpile.wheat ?? 0,
      bread: saved.stockpile.bread ?? 0,
      coins: saved.stockpile.coins ?? 0,
      ironIngot: saved.stockpile.ironIngot ?? 0,
      ironTool: saved.stockpile.ironTool ?? 0,
    });
    this.merchantTicksLeft = saved.merchantTicksLeft;

    this.grid.resetWithSeed(saved.worldSeed ?? 2026);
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

    for (const v of this.world.entities) {
      const match = saved.villagers.find((sv) => sv.id === v.id);
      if (match) {
        v.position.x = match.position.x;
        v.position.y = match.position.y;
        v.skills = { ...match.skills };
        v.priorities = { ...match.priorities };
        v.hunger = match.hunger ?? 85;
        v.energy = match.energy ?? 90;
        v.warmth = match.warmth ?? 95;
        v.hasIronTool = match.hasIronTool ?? false;
        v.trait = match.trait ?? 'HARDWORKER';
        v.chattingUntilTick = 0;
        v.socialCooldownUntilTick = 0;
        v.taskState = 'IDLE';
        v.currentTaskId = null;
        v.sleepTarget = null;
        v.warmTarget = null;
        v.path = [];
      }
    }

    if (saved.fogChunks) {
      this.fogSystem.importFog(saved.fogChunks, saved.fogAllRevealed ?? false);
    } else {
      this.fogSystem.reset();
      this.fogSystem.revealRadius(28.5, 30.5, 16);
      for (const tile of this.grid.getAllTiles()) {
        if (tile.prop === 'watchtower') {
          this.fogSystem.revealRadius(tile.x + 0.5, tile.y + 0.5, 18);
        }
      }
      for (const v of this.world.entities) {
        this.fogSystem.revealRadius(v.position.x, v.position.y, 6);
      }
    }

    this.roomSystem.recompute(this.grid);
    this.gridRevision++;
    this.notify();
    return true;
  }

  public getSnapshot(): SimSnapshot {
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
        this.computeHappiness()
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
      tradeOffers: this.merchantSystem.getOffers(),
      activeEvent: this.eventSystem.activeEvent,
      ruinNotification: this.ruinNotification,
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

  public subscribe(listener: SimListener): () => void {
    this.listeners.add(listener);
    listener(this.getSnapshot());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify(): void {
    const snap = this.getSnapshot();
    for (const listener of this.listeners) {
      listener(snap);
    }
  }
}
