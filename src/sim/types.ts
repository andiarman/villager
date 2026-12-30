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
  | 'cinder_deposit'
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
  | 'watchtower'
  | 'outpost_banner'
  | 'blast_furnace'
  | 'watermill'
  | 'covenant_hall'
  | 'tribe_banner'
  | 'gravestone';

export interface TileCell {
  readonly x: number;
  readonly y: number;
  terrain: TerrainType;
  structure: StructureType;
  resource: ResourceType;
  prop: PropType;
  resourceAmount?: number;
  bedOwnerId?: string | null;
  tribeOwnerId?: TribeId | null;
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
  | 'EXPLORE'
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
  | 'build_outpost'
  | 'build_blast_furnace'
  | 'build_watermill'
  | 'build_covenant_hall'
  | 'plant_wheat'
  | 'plant_tree'
  | 'cook_bread'
  | 'SMELT_IRON'
  | 'CRAFT_TOOL'
  | 'deconstruct'
  | 'remove_floor';

export type ToolMode =
  | 'none'
  | 'gather'
  | 'explore'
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
  | 'build_outpost'
  | 'build_blast_furnace'
  | 'build_watermill'
  | 'build_covenant_hall'
  | 'deconstruct'
  | 'remove_floor'
  | 'cancel';

export type VillagerTaskState = 'IDLE' | 'MOVING' | 'WORKING' | 'SLEEPING' | 'WARMING';
export type IdleActivity =
  | 'NONE'
  | 'BROWSE_MERCHANT'
  | 'WARM_GATHER'
  | 'INSPECT_CRATE'
  | 'STROLL_ROAD'
  | 'TEND_GARDEN';
export type CarryItemType = 'wood' | 'ore' | 'wheat' | 'bread' | 'iron';
export type VillagerVariant = 'hana' | 'budi' | 'eight';
export type VillagerTrait = 'HARDWORKER' | 'COLD_RESISTANT' | 'FRUGAL' | 'CHEERFUL';
export type LifeStage = 'CHILD' | 'ADULT' | 'ELDER';
export type DeathCause = 'starvation' | 'cold' | 'old_age' | 'plague';

export interface DemographicStats {
  totalBirths: number;
  totalMarriages?: number;
  deathsStarvation: number;
  deathsCold: number;
  deathsOldAge: number;
  deathsPlague: number;
}

export type MerchantId = 'pak_budi' | 'mbah_darto' | 'bu_rini' | 'ardi';
export type MerchantPhase = 'ARRIVING' | 'PARKED' | 'DEPARTING';
export type MerchantFacing = 'left' | 'right';

export type GuildId = 'general' | 'builders' | 'harvesters' | 'explorers';

export interface OutpostInfo {
  readonly id: string;
  name: string;
  readonly x: number;
  readonly y: number;
  readonly radius: number;
}

export type TribeId = 'rimba' | 'penempa' | 'hilir';
export type TribeCondition = 'NORMAL' | 'CROP_FAILURE' | 'ORE_BOOM' | 'WOOD_SHORTAGE' | 'FESTIVAL';

export interface TribePendingBuild {
  readonly x: number;
  readonly y: number;
  readonly structure?: StructureType;
  readonly prop?: PropType;
  readonly resource?: ResourceType;
}

export interface TribeStockpile {
  wood: number;
  ore: number;
  wheat: number;
  bread: number;
  ironIngot: number;
  coins: number;
}

export interface RegionalCaravan {
  readonly id: string;
  readonly merchantVariant: MerchantId;
  fromTribeId: TribeId;
  toTribeId: TribeId;
  x: number;
  y: number;
  phase: 'TRAVELING' | 'TRADING';
  facing: 'left' | 'right';
  waitTicks: number;
  cargo: { item: CarryItemType; amount: number };
}

export interface TribeVillager {
  readonly id: string;
  readonly tribeId: TribeId;
  readonly name: string;
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  state: 'IDLE' | 'MOVING' | 'WORKING' | 'SLEEPING';
  facing: 'left' | 'right';
  bedTile: { x: number; y: number } | null;
  ageDays: number;
  health: number;
  isSick: boolean;
  sickTicksRemaining: number;
  lifeStage: LifeStage;
  spouseId?: string | null;
  workTicks: number;
  carryingItem?: CarryItemType | null;
  emote?: 'work' | 'chat' | 'rest' | 'music' | 'bread' | null;
  goal?: 'CHOP' | 'FARM_HARVEST' | 'FARM_PLANT' | 'MINE' | 'SMELT' | 'COOK' | 'REFOREST' | 'BUILD' | 'RETURN_CRATE' | 'BROWSE_CARAVAN' | 'IDLE';
  goalTile?: { x: number; y: number } | null;
}

export interface TribeCourier {
  readonly id: string;
  readonly fromTribeId: TribeId;
  x: number;
  y: number;
  phase: 'TO_VILLAGE' | 'VISITING' | 'RETURNING';
  facing: 'left' | 'right';
  waitTicks: number;
}

export interface TribeState {
  readonly id: TribeId;
  readonly name: string;
  readonly cityName?: string;
  readonly biome: BiomeType;
  homeTile: { x: number; y: number };
  discovered: boolean;
  reputation: number; // -100..100
  tributeCooldownUntilDay: number;
  activeCondition: TribeCondition;
  expansionLevel: 1 | 2 | 3 | 4;
  expansionProgress: number;
  pendingBuilds: TribePendingBuild[];
  stockpile: TribeStockpile;
}

export interface ActiveRumor {
  readonly tribeId: TribeId;
  readonly condition: TribeCondition;
  readonly conditionDaysLeft: number;
}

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
  health: number; // 0..100
  ageDays: number; // 48 days = 1 year
  lifeStage: LifeStage;
  isSick: boolean;
  sickTicksRemaining: number;
  immuneUntilDay?: number;
  spouseId?: string | null;
  hasIronTool: boolean;
  toolDurability: number; // 0..150
  trait: VillagerTrait;
  guildId: GuildId;
  assignedOutpostId?: string | null;
  idleActivity?: IdleActivity;
  carryingItem?: CarryItemType | null;
  carryTicks?: number;
  idleCooldownTicks?: number;
  chattingUntilTick: number;
  socialCooldownUntilTick: number;
  isWaitingPath?: boolean;
  hasIntermediatePath?: boolean;
  consecutivePathFails?: number;
  lastTaskCategory?: JobCategory | null;
  commitmentUntilTick?: number;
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
  ancientEmber: number;
  ancientBlueprint: number;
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
    | 'reqCoins250'
    | 'reqVillagers16'
    | 'reqBlueprints2'
    | 'reqPinnacle1'
    | 'reqCoins400';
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
  readonly priceTrend?: 'up' | 'down' | 'normal';
}

export type SeasonType = 'SPRING' | 'SUMMER' | 'AUTUMN' | 'WINTER';
export type ExtremeWeatherType = 'HEAVY_STORM' | 'HEATWAVE' | 'GALE' | 'BLIZZARD';
export type WeatherType = 'CLEAR' | 'LIGHT_RAIN' | 'LIGHT_SNOW' | ExtremeWeatherType;

export type SimSpeed = 0 | 1 | 2 | 3 | 5;
export const TICKS_PER_DAY = 2400;

export type WorldLogKind =
  | 'depletion'
  | 'inflation'
  | 'build'
  | 'diplomacy'
  | 'expedition'
  | 'birth'
  | 'death'
  | 'plague'
  | 'marriage';

export interface WorldLogEntry {
  readonly id: number;
  readonly day: number;
  readonly kind: WorldLogKind;
  readonly text: string;
}

export interface EconomyHistoryPoint {
  readonly day: number;
  readonly totalPopulation: number;
  readonly totalTrees: number;
  readonly inflationRate: number;
  readonly globalMoneySupply: number;
  readonly globalGoodsIndex: number;
}

export type FollowTarget =
  | { kind: 'villager'; id: string; label: string }
  | { kind: 'tribe_villager'; id: string; label: string }
  | { kind: 'caravan'; id: string; label: string }
  | null;

export type SimSoundEvent = 'chop' | 'mine' | 'build' | 'cook' | 'coin' | 'recruit' | 'tier_up';

export interface SoundPayload {
  event: SimSoundEvent;
  tileX?: number;
  tileY?: number;
}

export interface RenderSimState {
  readonly tick: number;
  readonly gridRevision: number;
  readonly fogRevision: number;
  readonly timeOfDay: number;
  readonly isNight: boolean;
  readonly season: SeasonType;
  readonly nextSeason: SeasonType;
  readonly seasonTransition: number;
  readonly weather: WeatherType;
  readonly furnacesLit: boolean;
  readonly observerMode: boolean;
  readonly speed: SimSpeed;
  readonly activeMerchant: MerchantInfo;
  readonly merchantPhase: MerchantPhase;
  readonly merchantPos: { readonly x: number; readonly y: number };
  readonly merchantFacing: MerchantFacing;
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
  hudNotice: {
    id: number;
    kind: 'ruin_discovered' | 'unreachable' | 'tribe_discovered' | 'storm_cinder';
    label?: string;
  } | null;
  furnacesLit: boolean;
  autoMaintainEnabled: boolean;
  observerMode: boolean;
  covenantCompleted: boolean;
  ruinsExploredCount: number;
  inflationRate: number;
  globalMoneySupply: number;
  globalGoodsIndex: number;
  totalWorldTrees: number;
  economyHistory: readonly EconomyHistoryPoint[];
  worldLog: readonly WorldLogEntry[];
  demographicStats: DemographicStats;
  colonyExtinct: boolean;
  tribes: readonly TribeState[];
  tribeVillagers: readonly TribeVillager[];
  tribeCouriers: readonly TribeCourier[];
  regionalCaravans: readonly RegionalCaravan[];
  activeRumor: ActiveRumor | null;
  outposts: readonly OutpostInfo[];
  guildPriorities: Record<GuildId, Record<JobCategory, boolean>>;
  villagers: readonly VillagerEntity[];
}

export interface SerializedSimState {
  version: 1 | 2;
  lastSavedRealTimeMs?: number;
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
  winterFuelTicks?: number;
  autoMaintainEnabled?: boolean;
  observerMode?: boolean;
  marketSaturation?: Record<string, number>;
  inflationRate?: number;
  economyHistory?: readonly EconomyHistoryPoint[];
  worldLog?: readonly WorldLogEntry[];
  demographicStats?: DemographicStats;
  covenantCompleted?: boolean;
  ruinsExploredCount?: number;
  tribes?: readonly TribeState[];
  tribeVillagers?: readonly TribeVillager[];
  tribeCouriers?: readonly TribeCourier[];
  regionalCaravans?: readonly RegionalCaravan[];
  activeRumor?: ActiveRumor | null;
  outposts?: readonly OutpostInfo[];
  guildPriorities?: Record<GuildId, Record<JobCategory, boolean>>;
  stockpile: Stockpile;
  merchantTicksLeft: number;
  rotationIndex: number;
  dirtyChunks?: readonly SerializedChunk[];
  fogChunks?: readonly { key: string; bits: string }[];
  fogAllRevealed?: boolean;
  tiles?: readonly TileCell[];
  villagers: readonly VillagerEntity[];
}
