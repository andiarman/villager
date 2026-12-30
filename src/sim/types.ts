export const CHUNK_SIZE = 16;
export const MIN_CHUNK_COORD = -16;
export const MAX_CHUNK_COORD = 15;
export const GRID_WIDTH = 60;
export const GRID_HEIGHT = 60;
export const TILE_SIZE = 16;

export type BiomeType = 'MEADOW' | 'DEEP_FOREST' | 'HIGHLANDS' | 'RIVERLANDS';

export interface SerializedChunk {
  readonly cx: number;
  readonly cy: number;
  readonly cells: readonly TileCell[];
}

export type TerrainType = 'grass' | 'stone' | 'water';
export type StructureType =
  | 'none'
  | 'floor_wood'
  | 'wall_wood'
  | 'door_wood'
  | 'farmland'
  | 'road_stone'
  | 'bridge_wood';
export type ResourceType =
  | 'none'
  | 'tree_large'
  | 'tree_small'
  | 'ore_deposit'
  | 'wheat'
  | 'berry_bush'
  | 'berry_bush_empty'
  | 'ancient_ruin';
export type PropType =
  | 'none'
  | 'bed'
  | 'crate'
  | 'fence'
  | 'torch'
  | 'flower_pot'
  | 'oven'
  | 'smelter'
  | 'anvil'
  | 'watchtower';

export interface TileCell {
  readonly x: number;
  readonly y: number;
  terrain: TerrainType;
  structure: StructureType;
  resource: ResourceType;
  prop: PropType;
  bedOwnerId?: string | null;
}

export interface BedHoverInfo {
  readonly x: number;
  readonly y: number;
  readonly ownerId: string | null;
  readonly ownerName: string | null;
}

export type JobCategory = 'build' | 'farm' | 'gather' | 'cook';

export type TaskType =
  | 'chop_tree'
  | 'mine_ore'
  | 'harvest_wheat'
  | 'gather_berry'
  | 'explore_ruin'
  | 'build_wall'
  | 'build_door'
  | 'build_floor'
  | 'build_road'
  | 'build_bridge'
  | 'build_bed'
  | 'build_crate'
  | 'build_fence'
  | 'build_torch'
  | 'build_flower_pot'
  | 'build_oven'
  | 'build_smelter'
  | 'build_anvil'
  | 'build_watchtower'
  | 'plant_wheat'
  | 'cook_bread'
  | 'SMELT_IRON'
  | 'CRAFT_TOOL'
  | 'deconstruct'
  | 'remove_floor';

export type ToolMode =
  | 'none'
  | 'gather'
  | 'farm_plot'
  | 'build_wall'
  | 'build_door'
  | 'build_floor'
  | 'build_road'
  | 'build_bridge'
  | 'build_bed'
  | 'build_crate'
  | 'build_fence'
  | 'build_torch'
  | 'build_flower_pot'
  | 'build_oven'
  | 'build_smelter'
  | 'build_anvil'
  | 'build_watchtower'
  | 'deconstruct'
  | 'remove_floor'
  | 'cancel';

export type VillagerTaskState = 'IDLE' | 'MOVING' | 'WORKING' | 'SLEEPING' | 'WARMING';
export type VillagerVariant = 'hana' | 'budi' | 'eight';
export type VillagerTrait = 'HARDWORKER' | 'COLD_RESISTANT' | 'FRUGAL' | 'CHEERFUL';

export type MerchantId = 'pak_budi' | 'mbah_darto' | 'bu_rini' | 'ardi';
export type MerchantPhase = 'ARRIVING' | 'PARKED' | 'DEPARTING';
export type MerchantFacing = 'left' | 'right';

export interface MerchantInfo {
  readonly id: MerchantId;
  readonly name: string;
  readonly roleKey: 'roleWriter' | 'roleBlacksmith' | 'roleFoodTrader' | 'roleWanderer';
  readonly accentColor: string;
}

export type VillageEventType = 'LOST_WANDERER' | 'YEAR_END_FESTIVAL';

export interface VillageEvent {
  readonly id: string;
  readonly type: VillageEventType;
  readonly canAccept: boolean;
}

export type RoomType = 'BEDROOM' | 'KITCHEN' | 'STORAGE' | 'WORKSHOP' | 'GENERAL';

export interface RoomInfo {
  readonly id: string;
  readonly type: RoomType;
  readonly tileCount: number;
  readonly bedCount: number;
  readonly ovenCount: number;
  readonly crateCount: number;
  readonly smelterCount: number;
  readonly anvilCount: number;
}

export interface GridPoint {
  x: number;
  y: number;
}

export interface TaskItem {
  readonly id: string;
  readonly type: TaskType;
  readonly category: JobCategory;
  readonly targetX: number;
  readonly targetY: number;
  readonly workTicksRequired: number;
  progressTicks: number;
  assignedTo: string | null;
}

export interface VillagerEntity {
  readonly id: string;
  readonly name: string;
  readonly variant: VillagerVariant;
  position: GridPoint;
  skills: Record<JobCategory, number>;
  priorities: Record<JobCategory, boolean>;
  hunger: number; // 0..100
  energy: number; // 0..100
  warmth: number; // 0..100
  hasIronTool: boolean;
  trait: VillagerTrait;
  chattingUntilTick: number;
  socialCooldownUntilTick: number;
  isWaitingPath?: boolean;
  taskState: VillagerTaskState;
  currentTaskId: string | null;
  sleepTarget: GridPoint | null;
  warmTarget: GridPoint | null;
  path: GridPoint[];
}

export interface Stockpile {
  wood: number;
  ore: number;
  wheat: number;
  bread: number;
  coins: number;
  ironIngot: number;
  ironTool: number;
}

export interface TierRequirement {
  readonly id: string;
  readonly labelKey:
    | 'reqBedroom'
    | 'reqKitchen'
    | 'reqCoins40'
    | 'reqWorkshop'
    | 'reqTools2'
    | 'reqCoins120'
    | 'reqVillagers8'
    | 'reqHappiness80'
    | 'reqCoins250';
  readonly met: boolean;
}

export interface TierStatus {
  readonly tier: number;
  readonly maxVillagers: number;
  readonly nextTier: number | null;
  readonly upgradeCostCoins: number;
  readonly requirements: readonly TierRequirement[];
  readonly canUpgrade: boolean;
}

export type StockpileKey = keyof Stockpile;

export interface TradeOffer {
  readonly id: string;
  readonly merchantName: string;
  readonly merchantRole: string;
  readonly giveResource: StockpileKey;
  readonly giveAmount: number;
  readonly receiveResource: StockpileKey;
  readonly receiveAmount: number;
  readonly specialAction?: 'TRAIN_ALL_SKILLS';
}

export type SeasonType = 'SPRING' | 'SUMMER' | 'AUTUMN' | 'WINTER';
export type ExtremeWeatherType = 'HEAVY_STORM' | 'HEATWAVE' | 'GALE' | 'BLIZZARD';
export type WeatherType = 'CLEAR' | 'LIGHT_RAIN' | 'LIGHT_SNOW' | ExtremeWeatherType;

export type SimSpeed = 0 | 1 | 2;

export type SimSoundEvent = 'chop' | 'mine' | 'build' | 'cook' | 'coin' | 'recruit' | 'tier_up';

export interface SoundPayload {
  event: SimSoundEvent;
  tileX?: number;
  tileY?: number;
}

export interface SimSnapshot {
  tick: number;
  gameSeconds: number;
  dayCount: number;
  year: number;
  season: SeasonType;
  nextSeason: SeasonType;
  seasonTransition: number; // 0..1 smooth blend during last 2 days
  dayOfSeason: number; // 1..12
  timeOfDay: number; // 0..1
  isNight: boolean;
  weather: WeatherType;
  weatherWarning: ExtremeWeatherType | null;
  speed: SimSpeed;
  population: number;
  happiness: number;
  stockpile: Stockpile;
  stockpileCapacity: number;
  rooms: readonly RoomInfo[];
  tierStatus: TierStatus;
  activeTaskCount: number;
  gridRevision: number;
  fogRevision: number;
  merchantRefreshSeconds: number;
  activeMerchant: MerchantInfo;
  merchantPhase: MerchantPhase;
  merchantPos: { x: number; y: number };
  merchantFacing: MerchantFacing;
  parkingTile: { x: number; y: number };
  tradeOffers: readonly TradeOffer[];
  activeEvent: VillageEvent | null;
  ruinNotification: { id: number; text: string } | null;
  villagers: readonly VillagerEntity[];
}

export interface SerializedSimState {
  version: 1 | 2;
  worldSeed?: number;
  tickCount: number;
  dayCount: number;
  year: number;
  seasonIndex: number;
  dayOfSeason: number;
  timeOfDay: number;
  villageTier?: number;
  activeMerchantId?: MerchantId;
  merchantPhase?: MerchantPhase;
  merchantPos?: { x: number; y: number };
  merchantFacing?: MerchantFacing;
  wandererCooldownDays?: number;
  socialHappinessBonus?: number;
  weather: WeatherType;
  cooldownDaysRemaining: number;
  stockpile: Stockpile;
  merchantTicksLeft: number;
  rotationIndex: number;
  dirtyChunks?: readonly SerializedChunk[];
  fogChunks?: readonly { key: string; bits: string }[];
  fogAllRevealed?: boolean;
  tiles?: readonly TileCell[];
  villagers: readonly VillagerEntity[];
}
