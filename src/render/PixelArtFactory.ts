import type { Texture } from 'pixi.js';
import type { CarryItemType, LifeStage, MerchantId, TribeId, VillagerVariant } from '../sim/types';
import {
  applyColoredOutline,
  bufferToTexture,
  createBuffer,
  drawAutumnLeavesOverlay,
  drawContactShadow,
  drawFoliageCluster,
  drawJaggedRock,
  drawSnowCap,
  drawWoodPlanks,
  fillEllipse,
  fillPolygon,
  fillRect,
  hexToRgba,
  setPx,
  type PixelBuffer,
} from './artPrimitives';
import { PALETTE } from './palette';

export interface ColonyTextures {
  grassBase: Texture[];
  grassDetail: Texture[];
  stoneTop: Texture;
  stoneCliffFront: Texture;
  waterFrames: [Texture, Texture, Texture];
  frozenWater: Texture;
  floorWood: Texture;
  bridgeWood: Texture;
  farmland: Texture;
  wheatVariants: Texture[];
  berryBush: Texture;
  berryBushEmpty: Texture;
  ancientRuin: Texture;
  oreDeposit: Texture;
  cinderDeposit: Texture;
  treeSmallTrunk: Texture;
  treeSmallCanopy: Texture;
  treeLargeTrunk: Texture;
  treeLargeCanopy: Texture;
  bed: Texture;
  bedBlanketOverlay: Texture;
  crate: Texture;
  barrel: Texture;
  workbench: Texture;
  torch: Texture;
  flowerPot: Texture;
  oven: Texture;
  smelter: Texture;
  anvil: Texture;
  watchtower: Texture;
  outpostBanner: [Texture, Texture];
  blastFurnace: Texture;
  watermillFrames: [Texture, Texture, Texture, Texture];
  covenantHall: Texture;
  roads: Texture[];
  fences: Texture[];
  villagerFrames: Record<VillagerVariant, Record<LifeStage, Texture[]>>;
  villagerPortraits: Record<VillagerVariant, string>;
  merchants: Record<MerchantId, Texture[]>;
  merchantPortraits: Record<MerchantId, string>;
  merchantCarts: Record<MerchantId, [Texture, Texture, Texture, Texture]>;
  merchantStalls: Record<MerchantId, [Texture, Texture]>;
  tribeBanners: Record<TribeId, Texture>;
  tribeVillagerFrames: Record<TribeId, Record<LifeStage, Texture[]>>;
  gravestone: Texture;
  carryItems: Record<CarryItemType, Texture>;
  emoteBubbles: Record<'chat' | 'heart' | 'work' | 'bread' | 'warm' | 'music', Texture>;
  idleBubble: Texture;
  sleepBubble: Texture;
  coldBubble: Texture;
  chatBubble: Texture;
  taskMarker: Texture;
  exploreFlag: [Texture, Texture];
  doorWood: Texture;
  walls: Texture[];
  seasonal: {
    snowCapWall: Texture;
    snowCapDoor: Texture;
    snowCapCliff: Texture;
    snowCapOre: Texture;
    snowCapProp: Texture;
    snowCapSmelter: Texture;
    snowCapAnvil: Texture;
    snowCapWheat: Texture;
    snowCapRoad: Texture;
    snowCapBridge: Texture;
    snowCapBerry: Texture;
    snowCapRuin: Texture;
    snowCapWatchtower: Texture;
    snowCapCart: Texture;
    snowCapStall: Texture;
    autumnLeavesWall: Texture;
    autumnLeavesGround: Texture;
    autumnLeavesRuin: Texture;
    autumnLeavesWatchtower: Texture;
    autumnLeavesStall: Texture;
  };
}

function createGrassBase(variant: number): Texture {
  const buf = createBuffer(16, 16);
  const baseColor =
    variant === 0 ? PALETTE.grass.midtone : variant === 1 ? PALETTE.grass.shadow : PALETTE.grass.highlight;
  fillRect(buf, 0, 0, 16, 16, baseColor);
  return bufferToTexture(buf);
}

function createGrassDetail(variant: number): Texture {
  const buf = createBuffer(16, 16);
  if (variant === 0) {
    fillRect(buf, 5, 7, 1, 2, PALETTE.grass.tuftDark);
    fillRect(buf, 6, 9, 2, 1, PALETTE.grass.tuftDark);
    fillRect(buf, 8, 7, 1, 2, PALETTE.grass.tuftLight);
    fillRect(buf, 11, 11, 1, 2, PALETTE.grass.tuftLight);
    fillRect(buf, 12, 12, 1, 1, PALETTE.grass.tuftDark);
  } else if (variant === 1) {
    fillRect(buf, 3, 9, 1, 2, PALETTE.grass.tuftDark);
    fillRect(buf, 4, 11, 1, 1, PALETTE.grass.tuftDark);
    fillRect(buf, 5, 8, 1, 3, PALETTE.grass.tuftLight);
    fillRect(buf, 6, 11, 1, 1, PALETTE.grass.tuftDark);
    fillRect(buf, 7, 9, 1, 2, PALETTE.grass.tuftLight);
  } else {
    fillRect(buf, 6, 6, 1, 1, PALETTE.grass.flowerPetal);
    fillRect(buf, 6, 8, 1, 1, PALETTE.grass.flowerPetal);
    fillRect(buf, 5, 7, 1, 1, PALETTE.grass.flowerPetal);
    fillRect(buf, 7, 7, 1, 1, PALETTE.grass.flowerPetal);
    fillRect(buf, 6, 7, 1, 1, PALETTE.grass.flowerCenter);

    fillRect(buf, 12, 12, 1, 1, PALETTE.grass.flowerPetal);
    fillRect(buf, 12, 14, 1, 1, PALETTE.grass.flowerPetal);
    fillRect(buf, 11, 13, 1, 1, PALETTE.grass.flowerPetal);
    fillRect(buf, 13, 13, 1, 1, PALETTE.grass.flowerPetal);
    fillRect(buf, 12, 13, 1, 1, PALETTE.grass.flowerCenter);
  }
  return bufferToTexture(buf);
}

function createStoneTop(): Texture {
  const buf = createBuffer(16, 16);
  fillRect(buf, 0, 0, 16, 16, PALETTE.warmStone.midtone);
  fillRect(buf, 3, 4, 1, 1, PALETTE.warmStone.highlight);
  fillRect(buf, 11, 3, 1, 1, PALETTE.warmStone.shadow);
  fillRect(buf, 8, 11, 1, 1, PALETTE.warmStone.highlight);
  fillRect(buf, 13, 12, 1, 1, PALETTE.warmStone.shadow);
  return bufferToTexture(buf);
}

function createStoneCliffFront(): Texture {
  const buf = createBuffer(16, 14);
  const heights = [9, 10, 10, 9, 10, 11, 10, 9, 10, 10, 9, 10, 11, 10, 9, 9];
  for (let x = 0; x < 16; x++) {
    const h = heights[x];
    fillRect(buf, x, h, 1, 3, PALETTE.shadow.contact, 85);
    fillRect(buf, x, 0, 1, 2, PALETTE.warmStone.highlight);
    fillRect(buf, x, 2, 1, h - 3, PALETTE.warmStone.cliffFace);
    fillRect(buf, x, h - 1, 1, 1, PALETTE.warmStone.outline);
  }
  fillRect(buf, 2, 2, 1, 6, PALETTE.warmStone.fissure);
  fillRect(buf, 3, 3, 1, 4, PALETTE.warmStone.shadow);
  fillRect(buf, 7, 3, 1, 5, PALETTE.warmStone.fissure);
  fillRect(buf, 11, 2, 1, 7, PALETTE.warmStone.fissure);
  fillRect(buf, 12, 4, 1, 4, PALETTE.warmStone.shadow);
  return bufferToTexture(buf);
}

function createWoodFloor(): Texture {
  const buf = createBuffer(16, 16);
  drawWoodPlanks(buf, 0, 0, 16, 16);
  fillRect(buf, 2, 1, 3, 1, PALETTE.wood.plankHighlight);
  fillRect(buf, 8, 9, 3, 1, PALETTE.wood.plankHighlight);
  return bufferToTexture(buf);
}

function createFarmland(): Texture {
  const buf = createBuffer(16, 16);
  fillRect(buf, 0, 0, 16, 16, PALETTE.soil.midtone);
  for (const y of [2, 6, 10, 14]) {
    fillRect(buf, 0, y, 16, 1, PALETTE.soil.shadow);
  }
  fillRect(buf, 2, 4, 4, 1, PALETTE.soil.highlight);
  fillRect(buf, 10, 8, 4, 1, PALETTE.soil.highlight);
  fillRect(buf, 4, 12, 5, 1, PALETTE.soil.highlight);
  return bufferToTexture(buf);
}

function createWheatClump(variant: number): Texture {
  const buf = createBuffer(18, 18);
  const isRipe = variant >= 2;
  const flip = variant % 2 === 1;

  const stalkColor = isRipe ? PALETTE.wheat.stalkRipe : PALETTE.wheat.stalkGrow;
  const grainMid = isRipe ? PALETTE.wheat.ripeMid : PALETTE.wheat.growMid;
  const grainLight = isRipe ? PALETTE.wheat.ripeLight : PALETTE.wheat.growLight;

  const px = (x: number, y: number, hex: string): void => {
    setPx(buf, flip ? 17 - x : x, y, hexToRgba(hex, 255));
  };

  drawContactShadow(buf, 9, 15, 5, 2, 75);

  px(5, 14, PALETTE.wheat.leafDark);
  px(6, 13, PALETTE.wheat.leafLight);
  px(12, 14, PALETTE.wheat.leafDark);
  px(11, 13, PALETTE.wheat.leafLight);
  px(8, 14, PALETTE.wheat.leafDark);
  px(9, 14, PALETTE.wheat.leafLight);

  const stalks: { baseX: number; points: [number, number][]; tip: [number, number][] }[] = [
    { baseX: 7, points: [[6, 13], [5, 11], [4, 9]], tip: [[3, 7], [4, 8], [3, 8], [4, 6]] },
    { baseX: 8, points: [[7, 13], [7, 10], [6, 8]], tip: [[6, 5], [6, 6], [7, 6], [6, 7]] },
    { baseX: 9, points: [[9, 13], [9, 10], [9, 8]], tip: [[9, 4], [9, 5], [10, 5], [9, 6], [10, 6]] },
    { baseX: 10, points: [[10, 13], [11, 10], [11, 8]], tip: [[11, 5], [12, 6], [11, 6], [12, 7]] },
    { baseX: 11, points: [[11, 13], [12, 11], [13, 9]], tip: [[14, 7], [13, 8], [14, 8], [13, 9]] },
  ];

  for (const s of stalks) {
    px(s.baseX, 14, PALETTE.wheat.leafLight);
    for (const [sx, sy] of s.points) px(sx, sy, stalkColor);
    s.tip.forEach(([tx, ty], idx) => px(tx, ty, idx % 2 === 0 ? grainLight : grainMid));
  }

  applyColoredOutline(buf, PALETTE.soil.outline);
  return bufferToTexture(buf);
}

function createWall(mask: number): Texture {
  const buf = createBuffer(16, 24);
  const hasN = (mask & 1) !== 0;
  const hasE = (mask & 2) !== 0;
  const hasS = (mask & 4) !== 0;
  const hasW = (mask & 8) !== 0;

  fillRect(buf, 2, 2, 12, 14, PALETTE.wood.midtone);
  fillRect(buf, 3, 3, 10, 3, PALETTE.wood.highlight);

  if (hasN) {
    fillRect(buf, 2, 0, 12, 4, PALETTE.wood.midtone);
    fillRect(buf, 3, 0, 10, 3, PALETTE.wood.highlight);
  }
  if (hasE) {
    fillRect(buf, 12, 2, 4, 14, PALETTE.wood.midtone);
    fillRect(buf, 12, 3, 4, 3, PALETTE.wood.highlight);
  }
  if (hasW) {
    fillRect(buf, 0, 2, 4, 14, PALETTE.wood.midtone);
    fillRect(buf, 0, 3, 4, 3, PALETTE.wood.highlight);
  }
  if (hasS) {
    fillRect(buf, 2, 14, 12, 10, PALETTE.wood.midtone);
  } else {
    const fx = hasW ? 0 : 2;
    const fw = 12 + (hasW ? 2 : 0) + (hasE ? 2 : 0);
    fillRect(buf, fx, 14, fw, 7, PALETTE.wood.shadow);
    fillRect(buf, fx, 14, fw, 1, PALETTE.wood.plankHighlight);
    fillRect(buf, fx + 2, 15, 1, 5, PALETTE.wood.seam);
    fillRect(buf, fx + fw - 3, 15, 1, 5, PALETTE.wood.seam);
  }

  applyColoredOutline(buf, PALETTE.wood.outlineWall);

  if (!hasS) {
    const fx = hasW ? 0 : 2;
    const fw = 12 + (hasW ? 2 : 0) + (hasE ? 2 : 0);
    fillRect(buf, fx, 22, fw, 2, PALETTE.shadow.contact, 75);
  }
  return bufferToTexture(buf);
}

function createTreeSmallTrunk(): Texture {
  const buf = createBuffer(24, 32);
  drawContactShadow(buf, 12, 29, 8, 3, 75);
  fillRect(buf, 10, 17, 4, 11, PALETTE.wood.barkMid);
  fillRect(buf, 9, 26, 6, 3, PALETTE.wood.barkMid);
  fillRect(buf, 8, 27, 2, 2, PALETTE.wood.barkShadow);
  fillRect(buf, 14, 27, 2, 2, PALETTE.wood.barkShadow);
  fillRect(buf, 11, 18, 1, 9, PALETTE.wood.barkLight);
  applyColoredOutline(buf, PALETTE.wood.outline);
  return bufferToTexture(buf);
}

function createTreeSmallCanopy(): Texture {
  const buf = createBuffer(24, 32);
  drawFoliageCluster(buf, [
    { cx: 8, cy: 16, rx: 6, ry: 5, color: PALETTE.foliage.midShadow },
    { cx: 16, cy: 16, rx: 6, ry: 5, color: PALETTE.foliage.midShadow },
    { cx: 12, cy: 11, rx: 7, ry: 6, color: PALETTE.foliage.midtone },
    { cx: 9, cy: 13, rx: 5, ry: 4, color: PALETTE.foliage.midtone },
    { cx: 15, cy: 13, rx: 5, ry: 4, color: PALETTE.foliage.midtone },
    { cx: 10, cy: 9, rx: 4, ry: 3, color: PALETTE.foliage.highlight },
  ]);
  fillRect(buf, 8, 7, 3, 2, PALETTE.foliage.bright);
  fillRect(buf, 14, 11, 2, 2, PALETTE.foliage.highlight);
  applyColoredOutline(buf, PALETTE.foliage.outline);
  return bufferToTexture(buf);
}

function createTreeLargeTrunk(): Texture {
  const buf = createBuffer(32, 48);
  drawContactShadow(buf, 16, 44, 12, 4, 80);
  fillRect(buf, 12, 24, 8, 18, PALETTE.wood.barkMid);
  fillRect(buf, 10, 39, 12, 4, PALETTE.wood.barkMid);
  fillRect(buf, 8, 41, 4, 3, PALETTE.wood.barkShadow);
  fillRect(buf, 20, 41, 4, 3, PALETTE.wood.barkShadow);
  fillRect(buf, 14, 25, 2, 16, PALETTE.wood.barkLight);
  fillRect(buf, 18, 28, 1, 12, PALETTE.wood.dark);
  applyColoredOutline(buf, PALETTE.wood.outline);
  return bufferToTexture(buf);
}

function createTreeLargeCanopy(): Texture {
  const buf = createBuffer(32, 48);
  drawFoliageCluster(buf, [
    { cx: 9, cy: 24, rx: 7, ry: 6, color: PALETTE.foliage.shadow },
    { cx: 23, cy: 24, rx: 7, ry: 6, color: PALETTE.foliage.shadow },
    { cx: 16, cy: 26, rx: 9, ry: 6, color: PALETTE.foliage.midShadow },
    { cx: 11, cy: 17, rx: 7, ry: 6, color: PALETTE.foliage.midtone },
    { cx: 21, cy: 18, rx: 7, ry: 6, color: PALETTE.foliage.midtone },
    { cx: 16, cy: 12, rx: 8, ry: 7, color: PALETTE.foliage.midtone },
    { cx: 13, cy: 10, rx: 5, ry: 4, color: PALETTE.foliage.highlight },
    { cx: 19, cy: 14, rx: 4, ry: 3, color: PALETTE.foliage.highlight },
    { cx: 9, cy: 16, rx: 3, ry: 2, color: PALETTE.foliage.highlight },
  ]);
  fillRect(buf, 11, 7, 4, 2, PALETTE.foliage.bright);
  fillRect(buf, 17, 11, 2, 2, PALETTE.foliage.bright);
  applyColoredOutline(buf, PALETTE.foliage.outline);
  return bufferToTexture(buf);
}

function createOreDeposit(): Texture {
  const buf = createBuffer(32, 32);
  // Dark recessed rock hollow / crater beneath ore so it sits IN the rock
  fillEllipse(buf, 16, 23, 14, 5, PALETTE.warmStone.fissure, 160);
  drawContactShadow(buf, 16, 26, 13, 4, 90);

  fillPolygon(buf, [[4, 24], [7, 18], [13, 20], [11, 26]], PALETTE.warmStone.cliffFace);
  fillPolygon(buf, [[19, 21], [25, 17], [28, 23], [22, 26]], PALETTE.warmStone.fissure);
  fillPolygon(buf, [[10, 24], [16, 21], [22, 24], [16, 27]], PALETTE.warmStone.shadow);

  drawJaggedRock(buf, [[6, 21], [8, 12], [13, 15], [12, 22]], [[8, 12], [11, 13], [10, 18], [7, 17]], PALETTE.ore.deepMid, PALETTE.ore.bright);
  drawJaggedRock(buf, [[19, 21], [21, 11], [26, 14], [25, 21]], [[21, 11], [24, 13], [23, 17], [20, 16]], PALETTE.ore.deepMid, PALETTE.ore.highlight);
  drawJaggedRock(buf, [[12, 16], [15, 5], [20, 8], [19, 17]], [[15, 5], [18, 7], [16, 14], [13, 12]], PALETTE.ore.midtone, PALETTE.ore.highlight);
  fillRect(buf, 15, 6, 2, 3, PALETTE.ore.spark);
  drawJaggedRock(buf, [[9, 23], [11, 15], [16, 17], [15, 24]], [[11, 15], [14, 16], [13, 20], [10, 19]], PALETTE.ore.midtone, PALETTE.ore.highlight);
  drawJaggedRock(buf, [[16, 24], [18, 14], [23, 17], [21, 24]], [[16, 17], [19, 15], [20, 20], [17, 22]], PALETTE.ore.shadow, PALETTE.ore.midtone);
  fillRect(buf, 18, 15, 2, 2, PALETTE.ore.highlight);

  fillRect(buf, 13, 16, 1, 5, PALETTE.ore.shadow);
  fillRect(buf, 19, 17, 1, 4, PALETTE.ore.shadow);

  applyColoredOutline(buf, PALETTE.ore.outline);

  // Small scattered pebbles around the ore hollow
  fillRect(buf, 3, 25, 2, 1, PALETTE.warmStone.shadow);
  fillRect(buf, 27, 24, 2, 2, PALETTE.warmStone.shadow);
  fillRect(buf, 27, 24, 1, 1, PALETTE.warmStone.highlight);
  fillRect(buf, 15, 28, 2, 1, PALETTE.warmStone.fissure);
  return bufferToTexture(buf);
}

function createCinderDeposit(): Texture {
  const buf = createBuffer(32, 32);
  fillEllipse(buf, 16, 23, 14, 5, PALETTE.iron.outline, 175);
  drawContactShadow(buf, 16, 26, 13, 4, 100);

  fillPolygon(buf, [[4, 24], [7, 17], [13, 20], [11, 26]], PALETTE.iron.shadow);
  fillPolygon(buf, [[19, 21], [25, 16], [28, 23], [22, 26]], PALETTE.iron.shadow);
  fillPolygon(buf, [[10, 24], [16, 21], [22, 24], [16, 27]], PALETTE.warmStone.fissure);

  // Dark basalt shards with glowing ember cracks
  drawJaggedRock(buf, [[6, 21], [8, 12], [13, 15], [12, 22]], [[8, 12], [11, 13], [10, 18], [7, 17]], PALETTE.iron.shadow, PALETTE.iron.midtone);
  drawJaggedRock(buf, [[19, 21], [21, 11], [26, 14], [25, 21]], [[21, 11], [24, 13], [23, 17], [20, 16]], PALETTE.iron.shadow, PALETTE.iron.midtone);
  drawJaggedRock(buf, [[12, 17], [15, 5], [20, 8], [19, 18]], [[15, 5], [18, 7], [16, 14], [13, 12]], PALETTE.iron.midtone, PALETTE.iron.highlight);
  drawJaggedRock(buf, [[9, 23], [11, 15], [16, 17], [15, 24]], [[11, 15], [14, 16], [13, 20], [10, 19]], PALETTE.iron.shadow, PALETTE.iron.midtone);
  drawJaggedRock(buf, [[16, 24], [18, 14], [23, 17], [21, 24]], [[16, 17], [19, 15], [20, 20], [17, 22]], PALETTE.iron.shadow, PALETTE.iron.midtone);

  // Glowing ember veins
  fillRect(buf, 15, 9, 2, 4, PALETTE.ore.midtone);
  fillRect(buf, 16, 10, 1, 2, PALETTE.ore.spark);
  fillRect(buf, 9, 16, 2, 3, PALETTE.ore.highlight);
  fillRect(buf, 21, 15, 2, 3, PALETTE.ore.midtone);
  fillRect(buf, 22, 16, 1, 1, PALETTE.ore.spark);
  fillRect(buf, 13, 19, 3, 2, PALETTE.ore.midtone);
  fillRect(buf, 14, 20, 1, 1, PALETTE.ore.spark);

  applyColoredOutline(buf, PALETTE.iron.outline);
  fillRect(buf, 3, 25, 2, 1, PALETTE.iron.shadow);
  fillRect(buf, 27, 24, 2, 2, PALETTE.iron.shadow);
  return bufferToTexture(buf);
}

function createBed(): Texture {
  const buf = createBuffer(18, 32);
  drawContactShadow(buf, 9, 29, 7, 2, 80);

  fillRect(buf, 2, 3, 14, 25, PALETTE.wood.shadow);
  fillRect(buf, 3, 4, 12, 3, PALETTE.wood.midtone);
  fillRect(buf, 2, 26, 14, 2, PALETTE.wood.seam);

  fillRect(buf, 4, 7, 10, 6, PALETTE.fabric.midtone);
  fillRect(buf, 5, 8, 8, 3, PALETTE.fabric.highlight);
  fillRect(buf, 4, 12, 10, 1, PALETTE.fabric.shadow);

  // Warm dusty terracotta blanket matching honey-wood interior
  fillRect(buf, 3, 13, 12, 13, PALETTE.fabric.terracottaMid);
  fillRect(buf, 3, 13, 12, 3, PALETTE.fabric.terracottaLight);
  fillRect(buf, 3, 16, 12, 1, PALETTE.fabric.terracottaShadow);
  fillRect(buf, 4, 22, 10, 4, PALETTE.fabric.terracottaShadow);

  applyColoredOutline(buf, PALETTE.wood.outline);
  return bufferToTexture(buf);
}

function createBedBlanketOverlay(): Texture {
  const buf = createBuffer(18, 32);
  // Only the folded dusty terracotta blanket & lower frame border to render ABOVE sleeping villager
  fillRect(buf, 3, 13, 12, 13, PALETTE.fabric.terracottaMid);
  fillRect(buf, 3, 13, 12, 3, PALETTE.fabric.terracottaLight);
  fillRect(buf, 3, 16, 12, 1, PALETTE.fabric.terracottaShadow);
  fillRect(buf, 4, 22, 10, 4, PALETTE.fabric.terracottaShadow);
  fillRect(buf, 2, 13, 1, 13, PALETTE.wood.outline);
  fillRect(buf, 15, 13, 1, 13, PALETTE.wood.outline);
  fillRect(buf, 2, 26, 14, 2, PALETTE.wood.seam);
  fillRect(buf, 2, 28, 14, 1, PALETTE.wood.outline);
  return bufferToTexture(buf);
}

function createCrate(): Texture {
  const buf = createBuffer(16, 20);
  drawContactShadow(buf, 8, 17, 6, 2, 75);
  fillRect(buf, 2, 3, 12, 13, PALETTE.wood.shadow);
  fillRect(buf, 3, 4, 10, 2, PALETTE.wood.highlight);
  fillRect(buf, 3, 6, 10, 1, PALETTE.wood.seam);
  fillRect(buf, 3, 7, 10, 2, PALETTE.wood.midtone);
  fillRect(buf, 3, 10, 10, 2, PALETTE.wood.plankMid);
  fillRect(buf, 3, 12, 10, 1, PALETTE.wood.dark);
  fillRect(buf, 3, 13, 10, 2, PALETTE.wood.plankAlt);
  fillRect(buf, 2, 4, 2, 12, PALETTE.wood.plankHighlight);
  fillRect(buf, 12, 4, 2, 12, PALETTE.wood.plankHighlight);

  applyColoredOutline(buf, PALETTE.wood.outline);
  return bufferToTexture(buf);
}

function createBarrel(): Texture {
  const buf = createBuffer(16, 20);
  drawContactShadow(buf, 8, 17, 6, 2, 75);
  fillEllipse(buf, 8, 6, 5, 3, PALETTE.wood.midtone);
  fillRect(buf, 3, 6, 10, 9, PALETTE.wood.plankAlt);
  fillEllipse(buf, 8, 15, 5, 2, PALETTE.wood.shadow);
  fillRect(buf, 5, 7, 1, 8, PALETTE.wood.seam);
  fillRect(buf, 10, 7, 1, 8, PALETTE.wood.seam);
  fillEllipse(buf, 8, 6, 3, 2, PALETTE.wood.plankMid);
  fillRect(buf, 3, 8, 10, 2, PALETTE.iron.midtone);
  fillRect(buf, 5, 8, 4, 1, PALETTE.iron.highlight);
  fillRect(buf, 3, 13, 10, 2, PALETTE.iron.midtone);
  fillRect(buf, 5, 13, 4, 1, PALETTE.iron.highlight);

  applyColoredOutline(buf, PALETTE.wood.outline);
  return bufferToTexture(buf);
}

function createWorkbench(): Texture {
  const buf = createBuffer(32, 24);
  drawContactShadow(buf, 16, 20, 13, 2, 75);
  fillRect(buf, 4, 14, 3, 6, PALETTE.wood.seam);
  fillRect(buf, 25, 14, 3, 6, PALETTE.wood.seam);
  fillRect(buf, 3, 12, 26, 4, PALETTE.wood.shadow);
  fillRect(buf, 2, 5, 28, 7, PALETTE.wood.midtone);
  fillRect(buf, 3, 6, 26, 2, PALETTE.wood.highlight);
  fillRect(buf, 3, 9, 26, 1, PALETTE.wood.plankMid);

  fillRect(buf, 6, 5, 8, 5, PALETTE.fabric.midtone);
  fillRect(buf, 10, 5, 1, 5, PALETTE.fabric.shadow);
  fillRect(buf, 7, 6, 2, 1, PALETTE.fabric.ink);
  fillRect(buf, 11, 7, 2, 1, PALETTE.fabric.ink);

  fillRect(buf, 21, 7, 4, 3, PALETTE.fabric.terracottaMid);
  fillRect(buf, 20, 4, 2, 3, PALETTE.foliage.midtone);
  fillRect(buf, 22, 3, 2, 4, PALETTE.grass.midtone);
  fillRect(buf, 24, 4, 2, 3, PALETTE.foliage.midtone);

  applyColoredOutline(buf, PALETTE.wood.outline);
  return bufferToTexture(buf);
}

function bufferToCroppedPortraitDataUrl(
  buf: PixelBuffer,
  cropW = 16,
  cropH = 18
): string {
  const canvas = document.createElement('canvas');
  canvas.width = cropW;
  canvas.height = cropH;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  const img = ctx.createImageData(cropW, cropH);
  for (let y = 0; y < cropH; y++) {
    for (let x = 0; x < cropW; x++) {
      const srcIdx = (y * buf.width + x) * 4;
      const dstIdx = (y * cropW + x) * 4;
      img.data[dstIdx] = buf.data[srcIdx];
      img.data[dstIdx + 1] = buf.data[srcIdx + 1];
      img.data[dstIdx + 2] = buf.data[srcIdx + 2];
      img.data[dstIdx + 3] = buf.data[srcIdx + 3];
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas.toDataURL('image/png');
}

export type CharacterHairStyle =
  | 'bob_bangs'
  | 'short_crop'
  | 'long_side'
  | 'scholar_trim'
  | 'smith_crop'
  | 'headscarf'
  | 'wanderer_hat'
  | 'leaf_band'
  | 'straw_hat';

export type CharacterAccessory =
  | 'none'
  | 'belt_pouch'
  | 'leather_apron'
  | 'scholar_beard_book'
  | 'smith_beard_hammer'
  | 'market_apron_basket'
  | 'traveler_pack'
  | 'forest_cloak'
  | 'river_sash';

export interface CharacterVisualConfig {
  hairMain: string;
  hairHighlight: string;
  hairStyle: CharacterHairStyle;
  tunicMain: string;
  tunicHighlight: string;
  tunicShadow: string;
  pantsColor: string;
  pantsShadow: string;
  accessory: CharacterAccessory;
  age: LifeStage;
}

/**
 * Single unified 16×24 chibi pixel-art generator for ALL human characters:
 * village citizens, 3 neighbor tribes, 4 visiting merchants, and dedicated
 * pixel-aligned CHILD / ADULT / ELDER variants (zero mixels, zero fractional scaling).
 */
function buildCharacterBuffer(config: CharacterVisualConfig, frame: number): PixelBuffer {
  const buf = createBuffer(16, 24);
  const f = ((frame % 4) + 4) % 4;
  const isChild = config.age === 'CHILD';
  const isElder = config.age === 'ELDER';

  const bobY = f === 1 || f === 3 ? -1 : 0;
  const leftStep = f === 1 ? -1 : f === 3 ? 1 : 0;
  const rightStep = f === 1 ? 1 : f === 3 ? -1 : 0;

  const hairMain = isElder ? PALETTE.fabric.midtone : config.hairMain;
  const hairHi = isElder ? PALETTE.fabric.highlight : config.hairHighlight;
  const hairShadow = isElder ? PALETTE.fabric.shadow : PALETTE.wood.outline;

  // 1. Identical contact shadow on ground baseline (y = 22)
  drawContactShadow(buf, 8, 22, isChild ? 4 : 5, 2, isChild ? 80 : 85);

  // 2. Back accessory (backpack sits behind shoulders & arms)
  if (!isChild && config.accessory === 'traveler_pack') {
    fillRect(buf, 2, 12 + bobY, 3, 6, PALETTE.wood.barkMid);
    fillRect(buf, 2, 12 + bobY, 3, 2, PALETTE.wood.highlight);
    fillRect(buf, 2, 16 + bobY, 3, 2, PALETTE.wood.barkShadow);
  }

  // 3. Boots, pants, torso, arms — pixel-aligned proportions per age
  const headY = (isChild ? 9 : 5) + bobY;
  const headH = isChild ? 6 : 7;

  if (isChild) {
    // Dedicated pixel-aligned compact chibi body (1:1 crisp pixels, no mixels)
    fillRect(buf, 5, 21 + Math.min(0, leftStep), 2, 1, PALETTE.character.boot);
    fillRect(buf, 9, 21 + Math.min(0, rightStep), 2, 1, PALETTE.character.boot);

    fillRect(buf, 5, 19 + bobY, 6, 2, config.pantsColor);
    fillRect(buf, 5, 20 + bobY, 6, 1, config.pantsShadow);

    fillRect(buf, 5, 16 + bobY, 6, 3, config.tunicMain);
    fillRect(buf, 5, 16 + bobY, 3, 1, config.tunicHighlight);
    fillRect(buf, 9, 16 + bobY, 2, 3, config.tunicShadow);
    fillRect(buf, 5, 18 + bobY, 6, 1, config.tunicShadow);

    // Compact swinging arms
    fillRect(buf, 4, 16 + bobY + Math.max(0, rightStep), 1, 2, config.tunicMain);
    fillRect(buf, 4, 18 + bobY + Math.max(0, rightStep), 1, 1, PALETTE.character.skinMid);
    fillRect(buf, 11, 16 + bobY + Math.max(0, leftStep), 1, 2, config.tunicShadow);
    fillRect(buf, 11, 18 + bobY + Math.max(0, leftStep), 1, 1, PALETTE.character.skinShadow);
  } else {
    // Standard 16×24 Adult / Elder chibi body
    fillRect(buf, 5, 20 + Math.min(0, leftStep), 2, 2, PALETTE.character.boot);
    fillRect(buf, 9, 20 + Math.min(0, rightStep), 2, 2, PALETTE.character.boot);

    fillRect(buf, 5, 17 + bobY, 6, 3, config.pantsColor);
    fillRect(buf, 5, 19 + bobY, 6, 1, config.pantsShadow);

    // Tunic / robe with top-left highlight & right-bottom shadow
    fillRect(buf, 4, 13 + bobY, 8, 4, config.tunicMain);
    fillRect(buf, 4, 13 + bobY, 4, 1, config.tunicHighlight);
    fillRect(buf, 10, 13 + bobY, 2, 4, config.tunicShadow);
    fillRect(buf, 4, 16 + bobY, 8, 1, config.tunicShadow);

    // Body accessories
    if (config.accessory === 'belt_pouch') {
      fillRect(buf, 5, 16 + bobY, 6, 1, PALETTE.wood.shadow);
      fillRect(buf, 9, 16 + bobY, 2, 2, PALETTE.wood.midtone);
    } else if (config.accessory === 'leather_apron' || config.accessory === 'smith_beard_hammer') {
      fillRect(buf, 5, 13 + bobY, 6, 5, PALETTE.wood.barkMid);
      fillRect(buf, 5, 13 + bobY, 6, 1, PALETTE.wood.seam);
      fillRect(buf, 9, 14 + bobY, 2, 4, PALETTE.wood.barkShadow);
    } else if (config.accessory === 'forest_cloak') {
      fillRect(buf, 4, 13 + bobY, 8, 2, PALETTE.foliage.highlight);
      fillRect(buf, 5, 16 + bobY, 6, 1, PALETTE.wood.barkShadow);
    } else if (config.accessory === 'river_sash') {
      fillRect(buf, 4, 15 + bobY, 8, 2, PALETTE.fabric.terracottaMid);
      fillRect(buf, 4, 15 + bobY, 4, 1, PALETTE.fabric.terracottaLight);
    } else if (config.accessory === 'market_apron_basket') {
      fillRect(buf, 6, 14 + bobY, 4, 5, PALETTE.fabric.midtone);
      fillRect(buf, 6, 14 + bobY, 2, 2, PALETTE.fabric.highlight);
    } else if (config.accessory === 'traveler_pack') {
      fillRect(buf, 5, 13 + bobY, 6, 2, PALETTE.wood.midtone);
      fillRect(buf, 5, 13 + bobY, 3, 1, PALETTE.wood.highlight);
    } else if (config.accessory === 'scholar_beard_book') {
      fillRect(buf, 5, 16 + bobY, 6, 1, PALETTE.wood.shadow);
    }

    // Swinging arms & hands
    fillRect(buf, 3, 13 + bobY + Math.max(0, rightStep), 1, 3, config.tunicMain);
    fillRect(buf, 3, 16 + bobY + Math.max(0, rightStep), 1, 1, PALETTE.character.skinMid);
    fillRect(buf, 12, 13 + bobY + Math.max(0, leftStep), 1, 3, config.tunicShadow);
    fillRect(buf, 12, 16 + bobY + Math.max(0, leftStep), 1, 1, PALETTE.character.skinShadow);

    // Held merchant props (subtle swing on walk frame 1, gentle idle shift on neutral frame 2)
    if (config.accessory === 'scholar_beard_book') {
      const bookY = 14 + bobY + (f === 1 ? -1 : 0);
      fillRect(buf, 2, bookY, 4, 4, PALETTE.wood.midtone);
      fillRect(buf, 3, bookY + 1, 2, 2, f === 1 || f === 2 ? PALETTE.fabric.highlight : PALETTE.fabric.midtone);
    } else if (config.accessory === 'smith_beard_hammer') {
      const hamY = 12 + bobY + (f === 1 || f === 2 ? -1 : 0);
      fillRect(buf, 12, hamY + 1, 1, 5, PALETTE.wood.midtone);
      fillRect(buf, 11, hamY, 3, 2, PALETTE.iron.highlight);
      fillRect(buf, 13, hamY + 1, 1, 1, PALETTE.iron.shadow);
    } else if (config.accessory === 'market_apron_basket') {
      const basY = 14 + bobY + (f === 1 || f === 2 ? -1 : 0);
      fillRect(buf, 11, basY, 3, 4, PALETTE.wood.midtone);
      fillRect(buf, 11, basY + 2, 3, 2, PALETTE.wood.shadow);
      fillRect(buf, 11, basY - 1, 3, 1, PALETTE.wheat.ripeLight);
    }
  }

  // 4. Unified Chibi Head (8×7 adult/elder, 8×6 child) + Consistent 1×2 Eyes
  fillRect(buf, 4, headY, 8, headH, PALETTE.character.skinMid);
  fillRect(buf, 5, headY + headH - 1, 6, 1, PALETTE.character.skinShadow);
  fillRect(buf, 11, headY + 2, 1, headH - 3, PALETTE.character.skinShadow);

  const eyeY = isChild ? headY + 2 : headY + 3;
  fillRect(buf, 5, eyeY, 1, 2, PALETTE.character.eye);
  fillRect(buf, 10, eyeY, 1, 2, PALETTE.character.eye);

  // 5. Hair / Headgear (drawn relative to headY so CHILD/ADULT/ELDER share identical design)
  switch (config.hairStyle) {
    case 'bob_bangs':
      fillRect(buf, 4, headY - 2, 8, 3, hairMain);
      fillRect(buf, 5, headY - 1, 5, 1, hairHi);
      fillRect(buf, 4, headY + 1, 2, 1, hairMain);
      fillRect(buf, 7, headY + 1, 2, 1, hairMain);
      fillRect(buf, 10, headY + 1, 2, 1, hairMain);
      fillRect(buf, 3, headY, 1, headH - 1, hairMain);
      fillRect(buf, 12, headY, 1, headH - 1, hairMain);
      break;
    case 'short_crop':
      fillRect(buf, 4, headY - 2, 8, 3, hairMain);
      fillRect(buf, 5, headY - 1, 5, 1, hairHi);
      fillRect(buf, 4, headY + 1, 2, 1, hairMain);
      fillRect(buf, 10, headY + 1, 2, 1, hairMain);
      fillRect(buf, 3, headY, 1, 3, hairMain);
      fillRect(buf, 12, headY, 1, 3, hairMain);
      break;
    case 'long_side':
      fillRect(buf, 4, headY - 2, 8, 3, hairMain);
      fillRect(buf, 5, headY - 1, 6, 1, hairHi);
      fillRect(buf, 4, headY + 1, 3, 1, hairMain);
      fillRect(buf, 10, headY + 1, 2, 1, hairMain);
      fillRect(buf, 3, headY, 1, headH + 1, hairMain);
      fillRect(buf, 12, headY, 1, headH + 1, hairMain);
      break;
    case 'scholar_trim':
      fillRect(buf, 4, headY - 2, 8, 3, hairMain);
      fillRect(buf, 5, headY - 1, 5, 1, hairHi);
      fillRect(buf, 3, headY, 1, 4, hairMain);
      fillRect(buf, 12, headY, 1, 4, hairMain);
      break;
    case 'smith_crop':
      fillRect(buf, 4, headY - 2, 8, 3, hairMain);
      fillRect(buf, 5, headY - 1, 5, 1, hairHi);
      fillRect(buf, 3, headY, 1, 3, hairMain);
      fillRect(buf, 12, headY, 1, 3, hairMain);
      break;
    case 'headscarf':
      fillRect(buf, 3, headY - 2, 10, 3, config.hairHighlight);
      fillRect(buf, 4, headY - 1, 6, 1, PALETTE.fabric.highlight);
      fillRect(buf, 3, headY, 2, headH - 1, config.hairMain);
      fillRect(buf, 11, headY, 2, headH - 1, config.hairMain);
      break;
    case 'wanderer_hat':
      fillRect(buf, 4, headY - 3, 8, 2, config.hairHighlight);
      fillRect(buf, 5, headY - 3, 4, 1, PALETTE.wood.highlight);
      fillRect(buf, 2, headY - 1, 12, 2, config.hairMain);
      fillRect(buf, 3, headY + 1, 1, 2, isElder ? PALETTE.fabric.midtone : PALETTE.wood.barkShadow);
      fillRect(buf, 12, headY + 1, 1, 2, isElder ? PALETTE.fabric.midtone : PALETTE.wood.barkShadow);
      break;
    case 'leaf_band':
      fillRect(buf, 4, headY - 2, 8, 3, hairMain);
      fillRect(buf, 5, headY - 1, 4, 1, hairHi);
      fillRect(buf, 3, headY, 1, 4, hairMain);
      fillRect(buf, 12, headY, 1, 4, hairMain);
      // Signature Rimba forest leaf headband
      fillRect(buf, 4, headY, 8, 1, PALETTE.foliage.highlight);
      fillRect(buf, 10, headY - 1, 2, 1, PALETTE.foliage.bright);
      break;
    case 'straw_hat':
      fillRect(buf, 4, headY - 3, 8, 2, PALETTE.fabric.midtone);
      fillRect(buf, 5, headY - 3, 4, 1, PALETTE.fabric.highlight);
      fillRect(buf, 2, headY - 1, 12, 2, PALETTE.wheat.ripeMid);
      fillRect(buf, 3, headY - 1, 5, 1, PALETTE.wheat.ripeLight);
      fillRect(buf, 3, headY + 1, 1, 2, isElder ? PALETTE.fabric.midtone : PALETTE.character.hairMid);
      fillRect(buf, 12, headY + 1, 1, 2, isElder ? PALETTE.fabric.midtone : PALETTE.character.hairMid);
      break;
  }

  // 6. Beards for scholar / smith / elder adults (same clean 1px pixel alignment)
  if (!isChild) {
    if (config.accessory === 'scholar_beard_book') {
      fillRect(buf, 5, headY + 6, 6, 3, PALETTE.fabric.highlight);
      fillRect(buf, 6, headY + 8, 4, 1, PALETTE.fabric.shadow);
    } else if (config.accessory === 'smith_beard_hammer') {
      fillRect(buf, 5, headY + 6, 6, 2, PALETTE.warmStone.highlight);
      fillRect(buf, 6, headY + 7, 4, 1, PALETTE.warmStone.midtone);
    } else if (isElder && (config.hairStyle === 'short_crop' || config.hairStyle === 'leaf_band')) {
      fillRect(buf, 6, headY + 6, 4, 2, PALETTE.fabric.highlight);
      fillRect(buf, 6, headY + 7, 4, 1, hairShadow);
    }
  }

  // 7. Consistent warm colored outline for EVERY human character
  applyColoredOutline(buf, PALETTE.character.outline);
  return buf;
}

export function buildCharacterFrames(config: CharacterVisualConfig): Texture[] {
  return [0, 1, 2, 3].map((f) => bufferToTexture(buildCharacterBuffer(config, f)));
}

function buildAgeSet(base: Omit<CharacterVisualConfig, 'age'>): Record<LifeStage, Texture[]> {
  return {
    CHILD: buildCharacterFrames({ ...base, age: 'CHILD' }),
    ADULT: buildCharacterFrames({ ...base, age: 'ADULT' }),
    ELDER: buildCharacterFrames({ ...base, age: 'ELDER' }),
  };
}

const VILLAGER_BASE_CONFIGS: Record<VillagerVariant, Omit<CharacterVisualConfig, 'age'>> = {
  hana: {
    hairMain: PALETTE.character.hairMid,
    hairHighlight: PALETTE.character.hairHighlight,
    hairStyle: 'bob_bangs',
    tunicMain: PALETTE.fabric.midtone,
    tunicHighlight: PALETTE.fabric.highlight,
    tunicShadow: PALETTE.fabric.shadow,
    pantsColor: PALETTE.fabric.slateMid,
    pantsShadow: PALETTE.fabric.slateShadow,
    accessory: 'belt_pouch',
  },
  budi: {
    hairMain: PALETTE.wood.barkShadow,
    hairHighlight: PALETTE.wood.barkMid,
    hairStyle: 'short_crop',
    tunicMain: PALETTE.foliage.midtone,
    tunicHighlight: PALETTE.foliage.highlight,
    tunicShadow: PALETTE.foliage.shadow,
    pantsColor: PALETTE.wood.shadow,
    pantsShadow: PALETTE.wood.dark,
    accessory: 'belt_pouch',
  },
  eight: {
    hairMain: PALETTE.shadow.midtone,
    hairHighlight: PALETTE.shadow.highlight,
    hairStyle: 'long_side',
    tunicMain: PALETTE.wood.midtone,
    tunicHighlight: PALETTE.wood.highlight,
    tunicShadow: PALETTE.wood.shadow,
    pantsColor: PALETTE.fabric.slateShadow,
    pantsShadow: PALETTE.iron.shadow,
    accessory: 'belt_pouch',
  },
};

const TRIBE_BASE_CONFIGS: Record<TribeId, Omit<CharacterVisualConfig, 'age'>> = {
  rimba: {
    hairMain: PALETTE.wood.barkShadow,
    hairHighlight: PALETTE.wood.barkMid,
    hairStyle: 'leaf_band',
    tunicMain: PALETTE.foliage.midtone,
    tunicHighlight: PALETTE.foliage.highlight,
    tunicShadow: PALETTE.foliage.shadow,
    pantsColor: PALETTE.wood.barkShadow,
    pantsShadow: PALETTE.wood.dark,
    accessory: 'forest_cloak',
  },
  penempa: {
    hairMain: PALETTE.iron.midtone,
    hairHighlight: PALETTE.iron.highlight,
    hairStyle: 'short_crop',
    tunicMain: PALETTE.fabric.terracottaMid,
    tunicHighlight: PALETTE.fabric.terracottaLight,
    tunicShadow: PALETTE.fabric.terracottaShadow,
    pantsColor: PALETTE.iron.shadow,
    pantsShadow: PALETTE.iron.outline,
    accessory: 'leather_apron',
  },
  hilir: {
    hairMain: PALETTE.character.hairMid,
    hairHighlight: PALETTE.character.hairHighlight,
    hairStyle: 'straw_hat',
    tunicMain: PALETTE.fabric.slateMid,
    tunicHighlight: PALETTE.water.highlight,
    tunicShadow: PALETTE.fabric.slateShadow,
    pantsColor: PALETTE.fabric.slateShadow,
    pantsShadow: PALETTE.water.outline,
    accessory: 'river_sash',
  },
};

const MERCHANT_CONFIGS: Record<MerchantId, CharacterVisualConfig> = {
  pak_budi: {
    hairMain: PALETTE.fabric.midtone,
    hairHighlight: PALETTE.fabric.highlight,
    hairStyle: 'scholar_trim',
    tunicMain: PALETTE.foliage.midtone,
    tunicHighlight: PALETTE.foliage.highlight,
    tunicShadow: PALETTE.foliage.shadow,
    pantsColor: PALETTE.foliage.shadow,
    pantsShadow: PALETTE.foliage.outline,
    accessory: 'scholar_beard_book',
    age: 'ELDER',
  },
  mbah_darto: {
    hairMain: PALETTE.warmStone.midtone,
    hairHighlight: PALETTE.warmStone.highlight,
    hairStyle: 'smith_crop',
    tunicMain: PALETTE.iron.midtone,
    tunicHighlight: PALETTE.iron.highlight,
    tunicShadow: PALETTE.iron.shadow,
    pantsColor: PALETTE.iron.shadow,
    pantsShadow: PALETTE.iron.outline,
    accessory: 'smith_beard_hammer',
    age: 'ADULT',
  },
  bu_rini: {
    hairMain: PALETTE.fabric.terracottaMid,
    hairHighlight: PALETTE.fabric.terracottaLight,
    hairStyle: 'headscarf',
    tunicMain: PALETTE.fabric.terracottaMid,
    tunicHighlight: PALETTE.fabric.terracottaLight,
    tunicShadow: PALETTE.fabric.terracottaShadow,
    pantsColor: PALETTE.fabric.terracottaShadow,
    pantsShadow: PALETTE.wood.dark,
    accessory: 'market_apron_basket',
    age: 'ADULT',
  },
  ardi: {
    hairMain: PALETTE.wood.shadow,
    hairHighlight: PALETTE.wood.midtone,
    hairStyle: 'wanderer_hat',
    tunicMain: PALETTE.fabric.slateMid,
    tunicHighlight: PALETTE.water.highlight,
    tunicShadow: PALETTE.fabric.slateShadow,
    pantsColor: PALETTE.fabric.slateShadow,
    pantsShadow: PALETTE.iron.shadow,
    accessory: 'traveler_pack',
    age: 'ADULT',
  },
};

function createFence(mask: number): Texture {
  const buf = createBuffer(16, 20);
  const hasN = (mask & 1) !== 0;
  const hasE = (mask & 2) !== 0;
  const hasS = (mask & 4) !== 0;
  const hasW = (mask & 8) !== 0;

  drawContactShadow(buf, 8, 18, 5, 2, 70);
  // Center wooden post (3/4 top + front)
  fillRect(buf, 6, 4, 4, 13, PALETTE.wood.midtone);
  fillRect(buf, 6, 4, 4, 3, PALETTE.wood.highlight);
  fillRect(buf, 6, 13, 4, 4, PALETTE.wood.shadow);

  if (hasE) {
    fillRect(buf, 10, 7, 6, 2, PALETTE.wood.midtone);
    fillRect(buf, 10, 12, 6, 2, PALETTE.wood.shadow);
  }
  if (hasW) {
    fillRect(buf, 0, 7, 6, 2, PALETTE.wood.midtone);
    fillRect(buf, 0, 12, 6, 2, PALETTE.wood.shadow);
  }
  if (hasN) {
    fillRect(buf, 7, 0, 2, 5, PALETTE.wood.midtone);
  }
  if (hasS) {
    fillRect(buf, 7, 16, 2, 4, PALETTE.wood.shadow);
  }

  applyColoredOutline(buf, PALETTE.wood.outline);
  return bufferToTexture(buf);
}

function createTorch(): Texture {
  const buf = createBuffer(16, 20);
  drawContactShadow(buf, 8, 18, 4, 1, 70);
  // Post
  fillRect(buf, 7, 9, 2, 9, PALETTE.wood.shadow);
  fillRect(buf, 6, 7, 4, 3, PALETTE.iron.midtone);
  // Warm flame
  fillRect(buf, 6, 4, 4, 3, PALETTE.ore.bright);
  fillRect(buf, 7, 2, 2, 3, PALETTE.ore.highlight);
  fillRect(buf, 7, 3, 2, 2, PALETTE.ore.spark);
  applyColoredOutline(buf, PALETTE.wood.outline);
  return bufferToTexture(buf);
}

function createFlowerPot(): Texture {
  const buf = createBuffer(16, 20);
  drawContactShadow(buf, 8, 17, 5, 2, 70);
  // Terracotta pot
  fillRect(buf, 5, 11, 6, 5, PALETTE.fabric.terracottaMid);
  fillRect(buf, 4, 10, 8, 2, PALETTE.fabric.terracottaLight);
  fillRect(buf, 6, 14, 4, 2, PALETTE.fabric.terracottaShadow);
  // Leaves & bright blossoms
  fillRect(buf, 5, 6, 6, 4, PALETTE.foliage.midtone);
  fillRect(buf, 6, 5, 4, 2, PALETTE.foliage.highlight);
  fillRect(buf, 5, 5, 2, 2, PALETTE.ore.spark);
  fillRect(buf, 9, 6, 2, 2, PALETTE.grass.flowerPetal);
  applyColoredOutline(buf, PALETTE.wood.outline);
  return bufferToTexture(buf);
}

function createOven(): Texture {
  const buf = createBuffer(16, 24);
  drawContactShadow(buf, 8, 21, 7, 2, 80);
  // Warm stone hearth body (3/4 top + front)
  fillRect(buf, 2, 6, 12, 14, PALETTE.warmStone.cliffFace);
  fillRect(buf, 2, 4, 12, 5, PALETTE.warmStone.midtone);
  fillRect(buf, 3, 5, 10, 2, PALETTE.warmStone.highlight);
  // Chimney top
  fillRect(buf, 5, 1, 6, 4, PALETTE.warmStone.shadow);
  fillRect(buf, 6, 2, 4, 1, PALETTE.warmStone.fissure);
  // Glowing fire opening
  fillRect(buf, 5, 13, 6, 6, PALETTE.ore.shadow);
  fillRect(buf, 6, 14, 4, 4, PALETTE.ore.bright);
  fillRect(buf, 7, 15, 2, 2, PALETTE.ore.spark);
  applyColoredOutline(buf, PALETTE.warmStone.outline);
  return bufferToTexture(buf);
}

function createSmelter(): Texture {
  const buf = createBuffer(16, 24);
  drawContactShadow(buf, 8, 22, 7, 2, 85);
  // Heavy stone smelting furnace body (3/4 top + front)
  fillRect(buf, 2, 6, 12, 15, PALETTE.warmStone.cliffFace);
  fillRect(buf, 2, 4, 12, 5, PALETTE.warmStone.midtone);
  fillRect(buf, 3, 5, 10, 2, PALETTE.warmStone.highlight);
  // Iron chimney pipe & collar
  fillRect(buf, 5, 1, 6, 4, PALETTE.iron.midtone);
  fillRect(buf, 6, 1, 2, 3, PALETTE.iron.highlight);
  fillRect(buf, 4, 4, 8, 1, PALETTE.iron.shadow);
  // Bright glowing orange furnace mouth
  fillRect(buf, 4, 13, 8, 7, PALETTE.ore.shadow);
  fillRect(buf, 5, 14, 6, 5, PALETTE.ore.bright);
  fillRect(buf, 6, 15, 4, 3, PALETTE.ore.highlight);
  fillRect(buf, 7, 16, 2, 2, PALETTE.ore.spark);
  applyColoredOutline(buf, PALETTE.warmStone.outline);
  return bufferToTexture(buf);
}

function createAnvil(): Texture {
  const buf = createBuffer(16, 20);
  drawContactShadow(buf, 8, 18, 6, 2, 80);
  // Thick wooden stump base
  fillRect(buf, 4, 11, 8, 7, PALETTE.wood.barkMid);
  fillRect(buf, 5, 12, 2, 5, PALETTE.wood.barkLight);
  fillRect(buf, 4, 16, 8, 2, PALETTE.wood.barkShadow);
  // Dark iron anvil top (3/4 top + horn)
  fillRect(buf, 2, 6, 12, 3, PALETTE.iron.highlight);
  fillRect(buf, 3, 8, 10, 2, PALETTE.iron.midtone);
  fillRect(buf, 5, 10, 6, 2, PALETTE.iron.shadow);
  fillRect(buf, 1, 7, 2, 2, PALETTE.iron.midtone); // anvil horn
  applyColoredOutline(buf, PALETTE.iron.outline);
  return bufferToTexture(buf);
}

function createSleepBubble(): Texture {
  const buf = createBuffer(12, 13);
  fillRect(buf, 2, 1, 8, 8, PALETTE.fabric.highlight);
  fillRect(buf, 1, 2, 10, 6, PALETTE.fabric.highlight);
  fillRect(buf, 2, 8, 8, 1, PALETTE.fabric.shadow);
  fillRect(buf, 5, 9, 2, 2, PALETTE.fabric.shadow);
  // 'Z' icon
  fillRect(buf, 4, 3, 4, 1, PALETTE.fabric.slateMid);
  fillRect(buf, 6, 4, 1, 1, PALETTE.fabric.slateMid);
  fillRect(buf, 5, 5, 1, 1, PALETTE.fabric.slateMid);
  fillRect(buf, 4, 6, 4, 1, PALETTE.fabric.slateMid);
  applyColoredOutline(buf, PALETTE.wood.outline);
  return bufferToTexture(buf);
}

function createDoorWood(): Texture {
  const buf = createBuffer(16, 24);
  // Top frame header (kusen atas 3/4)
  fillRect(buf, 1, 2, 14, 5, PALETTE.wood.midtone);
  fillRect(buf, 2, 3, 12, 2, PALETTE.wood.highlight);
  // Left & right door jambs (kusen samping)
  fillRect(buf, 1, 7, 2, 15, PALETTE.wood.shadow);
  fillRect(buf, 13, 7, 2, 15, PALETTE.wood.shadow);
  // Recessed wooden door panel
  fillRect(buf, 3, 7, 10, 14, PALETTE.wood.plankAlt);
  fillRect(buf, 4, 8, 8, 12, PALETTE.wood.plankMid);
  fillRect(buf, 7, 8, 1, 12, PALETTE.wood.seam); // plank seam
  // Iron hinges (engsel besi) & handle
  fillRect(buf, 3, 9, 2, 2, PALETTE.iron.midtone);
  fillRect(buf, 3, 17, 2, 2, PALETTE.iron.midtone);
  fillRect(buf, 10, 13, 2, 2, PALETTE.iron.highlight);
  applyColoredOutline(buf, PALETTE.wood.outlineWall);
  // Subtle contact shadow
  fillRect(buf, 2, 22, 12, 2, PALETTE.shadow.contact, 65);
  return bufferToTexture(buf);
}

function drawCartWheel(
  buf: ReturnType<typeof createBuffer>,
  cx: number,
  cy: number,
  frame: number
): void {
  drawContactShadow(buf, cx, cy + 4, 4, 1, 100);
  fillEllipse(buf, cx, cy, 4, 4, PALETTE.wood.dark);
  fillEllipse(buf, cx, cy, 3, 3, PALETTE.wood.midtone);
  fillEllipse(buf, cx, cy, 2, 2, PALETTE.wood.shadow);
  const phase = frame % 4;
  if (phase === 0 || phase === 2) {
    setPx(buf, cx, cy - 2, hexToRgba(PALETTE.wood.highlight));
    setPx(buf, cx, cy + 2, hexToRgba(PALETTE.wood.highlight));
    setPx(buf, cx - 2, cy, hexToRgba(PALETTE.wood.highlight));
    setPx(buf, cx + 2, cy, hexToRgba(PALETTE.wood.highlight));
    if (phase === 2) {
      setPx(buf, cx - 1, cy - 2, hexToRgba(PALETTE.wood.plankHighlight));
      setPx(buf, cx + 1, cy + 2, hexToRgba(PALETTE.wood.plankHighlight));
    }
  } else {
    setPx(buf, cx - 1, cy - 1, hexToRgba(PALETTE.wood.highlight));
    setPx(buf, cx + 1, cy + 1, hexToRgba(PALETTE.wood.highlight));
    setPx(buf, cx - 1, cy + 1, hexToRgba(PALETTE.wood.highlight));
    setPx(buf, cx + 1, cy - 1, hexToRgba(PALETTE.wood.highlight));
  }
  setPx(buf, cx, cy, hexToRgba(PALETTE.iron.highlight));
}

function drawDraftAnimal(
  buf: ReturnType<typeof createBuffer>,
  kind: 'donkey' | 'ox' | 'horse',
  x: number,
  y: number,
  frame: number,
  seated: boolean,
  saddled = false
): void {
  const bodyColor =
    kind === 'donkey'
      ? PALETTE.warmStone.midtone
      : kind === 'ox'
        ? PALETTE.wood.barkMid
        : PALETTE.wood.shadow;
  const topColor =
    kind === 'donkey'
      ? PALETTE.warmStone.highlight
      : kind === 'ox'
        ? PALETTE.wood.midtone
        : PALETTE.wood.midtone;
  const darkColor =
    kind === 'donkey'
      ? PALETTE.warmStone.shadow
      : kind === 'ox'
        ? PALETTE.wood.barkShadow
        : PALETTE.wood.barkShadow;

  drawContactShadow(buf, x + 7, y + (seated ? 11 : 14), 7, 2, 95);

  const phase = frame % 4;
  if (!seated) {
    const strideA = phase === 1 ? 1 : phase === 3 ? -1 : 0;
    const strideB = -strideA;
    fillRect(buf, x + 2 + strideA, y + 9, 2, 5, darkColor);
    fillRect(buf, x + 5 + strideB, y + 9, 2, 5, bodyColor);
    fillRect(buf, x + 9 + strideB, y + 9, 2, 5, darkColor);
    fillRect(buf, x + 12 + strideA, y + 9, 2, 5, bodyColor);
  } else {
    fillRect(buf, x + 3, y + 10, 10, 2, darkColor);
  }

  // Body (3/4 top + side) with subtle 1px bob when walking or breathing
  const bodyBob = seated ? 0 : phase % 2 === 1 ? -1 : 0;
  const bodyY = (seated ? y + 4 : y + 2) + bodyBob;
  fillRect(buf, x + 2, bodyY, 12, 8, bodyColor);
  fillRect(buf, x + 2, bodyY, 12, 3, topColor);
  fillRect(buf, x + 2, bodyY + 6, 12, 2, darkColor);

  if (saddled) {
    fillRect(buf, x + 6, bodyY, 4, 5, PALETTE.fabric.terracottaMid);
    fillRect(buf, x + 7, bodyY + 1, 2, 3, PALETTE.fabric.midtone);
  }

  // Tail (flicks on odd frames)
  fillRect(buf, x + 14 + (phase % 2), bodyY + 2, 2, 4, darkColor);

  // Head facing left (dips 1px on seated frame 1 to eat hay/wheat!)
  const headDip = seated && frame === 1 ? 1 : 0;
  fillRect(buf, x - 2, bodyY - 2 + headDip, 5, 6, bodyColor);
  fillRect(buf, x - 2, bodyY - 2 + headDip, 5, 2, topColor);
  setPx(buf, x, bodyY + headDip, hexToRgba(PALETTE.character.eye));

  if (kind === 'donkey') {
    const earShift = seated && frame === 1 ? 1 : 0;
    fillRect(buf, x + earShift, bodyY - 5 + headDip, 1, 3, topColor);
    fillRect(buf, x + 2, bodyY - 5 + headDip, 1, 3, darkColor);
  } else if (kind === 'ox') {
    fillRect(buf, x - 2, bodyY - 4 + headDip, 2, 2, PALETTE.fabric.highlight);
    fillRect(buf, x + 2, bodyY - 4 + headDip, 2, 2, PALETTE.fabric.highlight);
  } else {
    fillRect(buf, x + 2, bodyY - 3 + headDip, 2, 4, darkColor);
  }
}

function createMerchantCart(id: MerchantId, frame: number): Texture {
  const buf = createBuffer(48, 32);
  drawContactShadow(buf, 31, 28, 15, 3, 95);

  const bobY = frame % 2 === 1 ? -1 : 0;

  // Pull harness bar & reins
  fillRect(buf, 11, 21 + bobY, 9, 2, PALETTE.wood.dark);
  fillRect(buf, 6, 17 + bobY, 12, 1, PALETTE.wood.seam);

  // Animal on left
  if (id === 'pak_budi') {
    drawDraftAnimal(buf, 'donkey', 3, 15, frame, false, false);
  } else if (id === 'mbah_darto') {
    drawDraftAnimal(buf, 'ox', 3, 15, frame, false, false);
  } else if (id === 'bu_rini') {
    drawDraftAnimal(buf, 'horse', 3, 15, frame, false, false);
  } else {
    drawDraftAnimal(buf, 'donkey', 3, 15, frame, false, true);
  }

  // Cart wooden base (right half) with 1px bobbing
  drawWoodPlanks(buf, 18, 17 + bobY, 26, 8);
  fillRect(buf, 18, 23 + bobY, 26, 2, PALETTE.wood.shadow);

  if (id === 'pak_budi') {
    // Cream canvas arched cover with folded cloth ribs + swaying lantern
    fillRect(buf, 19, 6 + bobY, 24, 12, PALETTE.fabric.midtone);
    fillRect(buf, 20, 5 + bobY, 22, 3, PALETTE.fabric.highlight);
    fillRect(buf, 19, 15 + bobY, 24, 3, PALETTE.fabric.shadow);
    fillRect(buf, 25, 6 + bobY, 1, 11, PALETTE.fabric.shadow);
    fillRect(buf, 31, 6 + bobY, 1, 11, PALETTE.fabric.shadow);
    fillRect(buf, 37, 6 + bobY, 1, 11, PALETTE.fabric.shadow);
    const sway = frame % 2 === 1 ? 1 : 0;
    fillRect(buf, 17, 9 + bobY + sway, 2, 4, PALETTE.iron.shadow);
    fillRect(buf, 17, 10 + bobY + sway, 2, 2, PALETTE.ore.spark);
  } else if (id === 'mbah_darto') {
    fillRect(buf, 19, 12 + bobY, 24, 6, PALETTE.wood.barkMid);
    fillRect(buf, 21, 7 + bobY, 9, 10, PALETTE.warmStone.midtone);
    fillRect(buf, 23, 11 + bobY, 5, 4, PALETTE.ore.bright);
    fillRect(buf, 24, 12 + bobY, 3, 2, frame % 2 === 0 ? PALETTE.ore.spark : PALETTE.ore.highlight);
    fillRect(buf, 33, 11 + bobY, 8, 5, PALETTE.iron.midtone);
    fillRect(buf, 32, 10 + bobY, 10, 2, PALETTE.iron.highlight);
  } else if (id === 'bu_rini') {
    fillRect(buf, 19, 7 + bobY, 24, 10, PALETTE.fabric.terracottaMid);
    fillRect(buf, 20, 6 + bobY, 22, 3, PALETTE.fabric.terracottaLight);
    fillRect(buf, 19, 14 + bobY, 24, 3, PALETTE.fabric.terracottaShadow);
    fillRect(buf, 22, 13 + bobY, 6, 5, PALETTE.fabric.midtone);
    fillRect(buf, 31, 13 + bobY, 6, 5, PALETTE.wood.highlight);
    fillRect(buf, 32, 12 + bobY, 4, 2, PALETTE.ore.spark);
  } else {
    fillRect(buf, 20, 10 + bobY, 10, 8, PALETTE.wood.midtone);
    fillRect(buf, 21, 11 + bobY, 8, 2, PALETTE.wood.highlight);
    fillRect(buf, 31, 9 + bobY, 11, 5, PALETTE.fabric.slateMid);
    fillRect(buf, 32, 8 + bobY, 9, 2, PALETTE.fabric.highlight);
    fillRect(buf, 32, 14 + bobY, 9, 4, PALETTE.wood.barkMid);
    const sway = frame % 2 === 1 ? 1 : 0;
    fillRect(buf, 43, 10 + bobY + sway, 2, 4, PALETTE.iron.shadow);
    fillRect(buf, 43, 11 + bobY + sway, 2, 2, PALETTE.ore.spark);
  }

  // Wheels (4-phase rotation)
  drawCartWheel(buf, 23, 25, frame);
  drawCartWheel(buf, 39, 25, frame);

  applyColoredOutline(buf, PALETTE.wood.outline);
  return bufferToTexture(buf);
}

function createMerchantStall(id: MerchantId, frame = 0): Texture {
  const buf = createBuffer(56, 36);
  drawContactShadow(buf, 28, 32, 25, 4, 95);

  if (id === 'pak_budi') {
    drawWoodPlanks(buf, 6, 18, 30, 11);
    fillRect(buf, 7, 6, 28, 13, PALETTE.fabric.midtone);
    fillRect(buf, 8, 5, 26, 3, PALETTE.fabric.highlight);
    fillRect(buf, 9, 9, 24, 9, PALETTE.wood.barkMid);
    fillRect(buf, 10, 10, 4, 4, PALETTE.foliage.midtone);
    fillRect(buf, 15, 10, 4, 4, PALETTE.fabric.terracottaMid);
    fillRect(buf, 20, 10, 4, 4, PALETTE.fabric.slateMid);
    fillRect(buf, 25, 10, 6, 4, PALETTE.ore.bright);
    fillRect(buf, 11, 24, 18, 7, PALETTE.wood.midtone);
    fillRect(buf, 11, 23, 18, 3, PALETTE.wood.highlight);
    fillRect(buf, 14, 22, 5, 3, PALETTE.fabric.highlight);
    fillRect(buf, 21, 22, 5, 3, PALETTE.fabric.terracottaLight);
    // Swaying lantern
    fillRect(buf, 5, 11 + frame, 2, 4, PALETTE.iron.shadow);
    fillRect(buf, 5, 12 + frame, 2, 2, frame === 0 ? PALETTE.ore.spark : PALETTE.ore.highlight);
    fillEllipse(buf, 46, 29, 6, 3, PALETTE.wheat.ripeLight);
    drawDraftAnimal(buf, 'donkey', 39, 17, frame, true, false);
  } else if (id === 'mbah_darto') {
    drawWoodPlanks(buf, 5, 18, 30, 12);
    fillRect(buf, 6, 7, 14, 14, PALETTE.warmStone.midtone);
    fillRect(buf, 7, 6, 12, 3, PALETTE.warmStone.highlight);
    fillRect(buf, 9, 13, 8, 6, frame === 0 ? PALETTE.ore.bright : PALETTE.ore.midtone);
    fillRect(buf, 10, 14, 6, 4, frame === 0 ? PALETTE.ore.spark : PALETTE.ore.highlight);
    fillRect(buf, 23, 21, 6, 7, PALETTE.wood.barkMid);
    fillRect(buf, 21, 17, 10, 4, PALETTE.iron.midtone);
    fillRect(buf, 20, 16, 12, 2, PALETTE.iron.highlight);
    fillRect(buf, 31, 22, 8, 8, PALETTE.wood.midtone);
    fillRect(buf, 32, 20, 6, 3, PALETTE.iron.highlight);
    drawDraftAnimal(buf, 'ox', 40, 18, frame, true, false);
  } else if (id === 'bu_rini') {
    drawWoodPlanks(buf, 6, 18, 28, 12);
    for (let sx = 6; sx < 34; sx += 4) {
      const col = ((sx - 6) / 4) % 2 === 0 ? PALETTE.fabric.highlight : PALETTE.fabric.terracottaMid;
      fillRect(buf, sx, 6, 4, 10, col);
    }
    fillRect(buf, 6, 15, 28, 2, PALETTE.fabric.terracottaShadow);
    fillRect(buf, 8, 22, 24, 7, PALETTE.wood.midtone);
    fillRect(buf, 10, 19, 6, 4, PALETTE.wood.highlight);
    fillRect(buf, 11, 18, 4, 2, PALETTE.ore.spark);
    fillRect(buf, 19, 19, 6, 4, PALETTE.fabric.midtone);
    fillRect(buf, 20, 18, 4, 2, PALETTE.wheat.ripeLight);
    fillRect(buf, 36, 23, 5, 6, PALETTE.fabric.midtone);
    drawDraftAnimal(buf, 'horse', 40, 16, frame, true, false);
  } else {
    fillPolygon(
      buf,
      [
        [18, 5],
        [32, 19],
        [4, 19],
      ],
      PALETTE.fabric.slateMid
    );
    fillPolygon(
      buf,
      [
        [18, 5],
        [24, 19],
        [12, 19],
      ],
      PALETTE.fabric.slateShadow
    );
    fillRect(buf, 8, 21, 18, 8, PALETTE.fabric.terracottaMid);
    fillRect(buf, 10, 23, 14, 4, PALETTE.fabric.midtone);
    fillRect(buf, 27, 20, 8, 8, PALETTE.wood.midtone);
    fillRect(buf, 28, 18, 6, 3, PALETTE.ore.bright);
    fillRect(buf, 4, 15 + frame, 2, 4, PALETTE.iron.shadow);
    fillRect(buf, 4, 16 + frame, 2, 2, frame === 0 ? PALETTE.ore.spark : PALETTE.ore.highlight);
    drawDraftAnimal(buf, 'donkey', 39, 18, frame, true, true);
  }

  applyColoredOutline(buf, PALETTE.wood.outline);
  return bufferToTexture(buf);
}

function createChatBubble(): Texture {
  const buf = createBuffer(12, 13);
  fillRect(buf, 2, 1, 8, 8, PALETTE.fabric.highlight);
  fillRect(buf, 1, 2, 10, 6, PALETTE.fabric.highlight);
  fillRect(buf, 2, 8, 8, 1, PALETTE.fabric.shadow);
  fillRect(buf, 5, 9, 2, 2, PALETTE.fabric.shadow);
  // Small warm pixel heart inside bubble
  fillRect(buf, 4, 3, 1, 2, PALETTE.ore.midtone);
  fillRect(buf, 7, 3, 1, 2, PALETTE.ore.midtone);
  fillRect(buf, 5, 4, 2, 2, PALETTE.ore.midtone);
  fillRect(buf, 5, 6, 2, 1, PALETTE.ore.midtone);
  applyColoredOutline(buf, PALETTE.wood.outline);
  return bufferToTexture(buf);
}

function createColdBubble(): Texture {
  const buf = createBuffer(12, 13);
  fillRect(buf, 2, 1, 8, 8, PALETTE.winterSnow.highlight);
  fillRect(buf, 1, 2, 10, 6, PALETTE.winterSnow.highlight);
  fillRect(buf, 2, 8, 8, 1, PALETTE.winterSnow.shadow);
  fillRect(buf, 5, 9, 2, 2, PALETTE.winterSnow.shadow);
  // Pixel snowflake icon
  const c = PALETTE.fabric.slateMid;
  fillRect(buf, 5, 3, 2, 4, c);
  fillRect(buf, 4, 4, 4, 2, c);
  fillRect(buf, 4, 3, 1, 1, PALETTE.winterSnow.outline);
  fillRect(buf, 7, 3, 1, 1, PALETTE.winterSnow.outline);
  fillRect(buf, 4, 6, 1, 1, PALETTE.winterSnow.outline);
  fillRect(buf, 7, 6, 1, 1, PALETTE.winterSnow.outline);
  applyColoredOutline(buf, PALETTE.fabric.slateShadow);
  return bufferToTexture(buf);
}

function createIdleBubble(): Texture {
  const buf = createBuffer(12, 13);
  // Speech bubble body
  fillRect(buf, 2, 1, 8, 8, PALETTE.fabric.highlight);
  fillRect(buf, 1, 2, 10, 6, PALETTE.fabric.highlight);
  fillRect(buf, 2, 8, 8, 1, PALETTE.fabric.shadow);
  // Bubble tail
  fillRect(buf, 5, 9, 2, 2, PALETTE.fabric.shadow);
  // '?' symbol inside bubble
  fillRect(buf, 5, 3, 2, 1, PALETTE.wood.shadow);
  fillRect(buf, 6, 4, 1, 1, PALETTE.wood.shadow);
  fillRect(buf, 5, 5, 1, 1, PALETTE.wood.shadow);
  fillRect(buf, 5, 7, 1, 1, PALETTE.wood.shadow);

  applyColoredOutline(buf, PALETTE.wood.outline);
  return bufferToTexture(buf);
}

function createTaskMarker(): Texture {
  const buf = createBuffer(16, 16);
  // Crisp corner brackets in warm amber
  const c = PALETTE.ore.spark;
  // Top-left
  fillRect(buf, 0, 0, 4, 1, c);
  fillRect(buf, 0, 0, 1, 4, c);
  // Top-right
  fillRect(buf, 12, 0, 4, 1, c);
  fillRect(buf, 15, 0, 1, 4, c);
  // Bottom-left
  fillRect(buf, 0, 15, 4, 1, c);
  fillRect(buf, 0, 12, 1, 4, c);
  // Bottom-right
  fillRect(buf, 12, 15, 4, 1, c);
  fillRect(buf, 15, 12, 1, 4, c);
  return bufferToTexture(buf);
}

function createExploreFlag(frame: number): Texture {
  const buf = createBuffer(16, 24);
  drawContactShadow(buf, 5, 21, 5, 2, 0.35);
  // Wooden pole
  fillRect(buf, 4, 4, 2, 18, PALETTE.wood.midtone);
  fillRect(buf, 4, 4, 1, 18, PALETTE.wood.highlight);
  // Gold finial
  fillRect(buf, 4, 2, 2, 2, PALETTE.ore.spark);
  // Waving flag cloth (2 frames)
  if (frame === 0) {
    fillRect(buf, 6, 4, 7, 6, PALETTE.fabric.terracottaMid);
    fillRect(buf, 6, 4, 5, 2, PALETTE.fabric.terracottaLight);
    fillRect(buf, 6, 8, 7, 2, PALETTE.fabric.terracottaShadow);
    fillRect(buf, 11, 5, 3, 4, PALETTE.fabric.terracottaMid);
    fillRect(buf, 8, 6, 2, 2, PALETTE.ore.spark);
  } else {
    fillRect(buf, 6, 5, 6, 6, PALETTE.fabric.terracottaMid);
    fillRect(buf, 6, 5, 4, 2, PALETTE.fabric.terracottaLight);
    fillRect(buf, 6, 9, 6, 2, PALETTE.fabric.terracottaShadow);
    fillRect(buf, 11, 4, 3, 5, PALETTE.fabric.terracottaLight);
    fillRect(buf, 8, 7, 2, 2, PALETTE.ore.spark);
  }
  applyColoredOutline(buf, PALETTE.wood.outline);
  return bufferToTexture(buf);
}

function createWaterFrame(frame: number): Texture {
  const buf = createBuffer(16, 16);
  fillRect(buf, 0, 0, 16, 16, PALETTE.water.midtone);
  fillRect(buf, 0, 0, 16, 4, PALETTE.water.shadow);
  const shift = frame * 4;
  fillRect(buf, (2 + shift) % 13, 3, 4, 1, PALETTE.water.highlight);
  fillRect(buf, (9 + shift) % 12, 8, 5, 1, PALETTE.water.highlight);
  fillRect(buf, (4 + shift) % 13, 13, 4, 1, PALETTE.water.highlight);
  fillRect(buf, (1 + shift) % 14, 11, 3, 1, PALETTE.water.shadow);
  return bufferToTexture(buf);
}

function createFrozenWater(): Texture {
  const buf = createBuffer(16, 16);
  fillRect(buf, 0, 0, 16, 16, PALETTE.frozenWater.midtone);
  fillRect(buf, 1, 2, 6, 3, PALETTE.frozenWater.highlight);
  fillRect(buf, 9, 10, 5, 3, PALETTE.frozenWater.highlight);
  fillRect(buf, 3, 6, 5, 1, PALETTE.frozenWater.crack);
  fillRect(buf, 7, 7, 3, 1, PALETTE.frozenWater.crack);
  fillRect(buf, 10, 4, 1, 4, PALETTE.frozenWater.crack);
  return bufferToTexture(buf);
}

function createBridgeWood(): Texture {
  const buf = createBuffer(16, 16);
  // Drop shadow on water below
  fillRect(buf, 0, 14, 16, 2, PALETTE.water.outline);
  // Wooden planks across
  drawWoodPlanks(buf, 0, 2, 16, 12);
  // Thin top & bottom bridge railings
  fillRect(buf, 0, 1, 16, 2, PALETTE.wood.highlight);
  fillRect(buf, 0, 12, 16, 2, PALETTE.wood.shadow);
  fillRect(buf, 2, 0, 2, 3, PALETTE.wood.barkMid);
  fillRect(buf, 12, 0, 2, 3, PALETTE.wood.barkMid);
  fillRect(buf, 2, 11, 2, 3, PALETTE.wood.barkShadow);
  fillRect(buf, 12, 11, 2, 3, PALETTE.wood.barkShadow);
  return bufferToTexture(buf);
}

function createBerryBush(withBerries: boolean): Texture {
  const buf = createBuffer(16, 16);
  drawContactShadow(buf, 8, 14, 6, 2, 85);
  fillEllipse(buf, 8, 10, 6, 4, PALETTE.foliage.shadow);
  fillEllipse(buf, 6, 8, 4, 3, PALETTE.foliage.midtone);
  fillEllipse(buf, 10, 9, 4, 3, PALETTE.foliage.midtone);
  fillEllipse(buf, 8, 6, 4, 3, PALETTE.foliage.highlight);
  if (withBerries) {
    fillRect(buf, 5, 7, 2, 2, PALETTE.ore.midtone);
    fillRect(buf, 10, 6, 2, 2, PALETTE.ore.midtone);
    fillRect(buf, 7, 10, 2, 2, PALETTE.ore.midtone);
    setPx(buf, 5, 7, hexToRgba(PALETTE.ore.highlight));
    setPx(buf, 10, 6, hexToRgba(PALETTE.ore.highlight));
  }
  applyColoredOutline(buf, PALETTE.foliage.outline);
  return bufferToTexture(buf);
}

function createAncientRuin(): Texture {
  const buf = createBuffer(32, 32);
  drawContactShadow(buf, 16, 28, 12, 4, 95);
  // Broken mossy stone floor slab
  fillRect(buf, 5, 18, 22, 10, PALETTE.warmStone.shadow);
  fillRect(buf, 6, 17, 20, 8, PALETTE.warmStone.midtone);
  // Left & right cracked stone pillars
  fillRect(buf, 5, 6, 5, 16, PALETTE.warmStone.midtone);
  fillRect(buf, 5, 6, 5, 3, PALETTE.warmStone.highlight);
  fillRect(buf, 5, 16, 5, 6, PALETTE.warmStone.cliffFace);
  fillRect(buf, 22, 9, 5, 13, PALETTE.warmStone.midtone);
  fillRect(buf, 22, 9, 5, 3, PALETTE.warmStone.highlight);
  fillRect(buf, 22, 17, 5, 5, PALETTE.warmStone.cliffFace);
  // Moss accents
  fillRect(buf, 6, 10, 3, 3, PALETTE.foliage.midtone);
  fillRect(buf, 23, 13, 3, 2, PALETTE.foliage.midtone);
  fillRect(buf, 9, 23, 4, 2, PALETTE.foliage.shadow);
  // Old treasure chest in center
  fillRect(buf, 12, 16, 8, 6, PALETTE.wood.barkMid);
  fillRect(buf, 12, 15, 8, 2, PALETTE.wood.highlight);
  fillRect(buf, 15, 17, 2, 2, PALETTE.ore.spark);
  applyColoredOutline(buf, PALETTE.warmStone.outline);
  return bufferToTexture(buf);
}

function createRoadStone(mask: number): Texture {
  const buf = createBuffer(16, 16);
  const hasN = (mask & 1) !== 0;
  const hasE = (mask & 2) !== 0;
  const hasS = (mask & 4) !== 0;
  const hasW = (mask & 8) !== 0;

  // Center cobblestone pad embedded in grass
  fillRect(buf, 2, 2, 12, 12, PALETTE.warmStone.shadow);
  fillRect(buf, 3, 3, 10, 10, PALETTE.warmStone.midtone);

  if (hasN) {
    fillRect(buf, 2, 0, 12, 3, PALETTE.warmStone.shadow);
    fillRect(buf, 3, 0, 10, 3, PALETTE.warmStone.midtone);
  }
  if (hasS) {
    fillRect(buf, 2, 13, 12, 3, PALETTE.warmStone.shadow);
    fillRect(buf, 3, 13, 10, 3, PALETTE.warmStone.midtone);
  }
  if (hasW) {
    fillRect(buf, 0, 2, 3, 12, PALETTE.warmStone.shadow);
    fillRect(buf, 0, 3, 3, 10, PALETTE.warmStone.midtone);
  }
  if (hasE) {
    fillRect(buf, 13, 2, 3, 12, PALETTE.warmStone.shadow);
    fillRect(buf, 13, 3, 3, 10, PALETTE.warmStone.midtone);
  }

  // Flat warm cobblestones with highlight & mortar gaps
  fillRect(buf, 4, 4, 4, 3, PALETTE.warmStone.highlight);
  fillRect(buf, 9, 4, 3, 4, PALETTE.warmStone.highlight);
  fillRect(buf, 4, 8, 5, 4, PALETTE.warmStone.highlight);
  fillRect(buf, 10, 9, 3, 3, PALETTE.warmStone.highlight);
  if (hasN) fillRect(buf, 5, 1, 5, 2, PALETTE.warmStone.highlight);
  if (hasS) fillRect(buf, 5, 13, 5, 2, PALETTE.warmStone.highlight);
  if (hasW) fillRect(buf, 1, 5, 2, 5, PALETTE.warmStone.highlight);
  if (hasE) fillRect(buf, 13, 5, 2, 5, PALETTE.warmStone.highlight);

  return bufferToTexture(buf);
}

function createWatchtower(): Texture {
  const buf = createBuffer(24, 40);
  drawContactShadow(buf, 12, 37, 10, 3, 95);

  // Sturdy wooden legs (3/4 perspective)
  fillRect(buf, 5, 22, 3, 15, PALETTE.wood.barkMid);
  fillRect(buf, 16, 22, 3, 15, PALETTE.wood.barkShadow);
  fillRect(buf, 7, 25, 10, 2, PALETTE.wood.shadow);
  fillRect(buf, 7, 31, 10, 2, PALETTE.wood.shadow);

  // Wooden ladder on front-left
  fillRect(buf, 9, 21, 1, 16, PALETTE.wood.midtone);
  fillRect(buf, 13, 21, 1, 16, PALETTE.wood.midtone);
  for (let ry = 23; ry <= 35; ry += 3) {
    fillRect(buf, 10, ry, 3, 1, PALETTE.wood.highlight);
  }

  // Lookout balcony platform + railings
  drawWoodPlanks(buf, 3, 16, 18, 6);
  fillRect(buf, 3, 12, 18, 4, PALETTE.wood.midtone);
  fillRect(buf, 3, 12, 18, 1, PALETTE.wood.highlight);
  fillRect(buf, 4, 15, 16, 2, PALETTE.wood.shadow);
  // Corner posts holding roof
  fillRect(buf, 4, 8, 2, 6, PALETTE.wood.barkMid);
  fillRect(buf, 18, 8, 2, 6, PALETTE.wood.barkShadow);

  // Peak lantern hanging under roof
  fillRect(buf, 11, 9, 2, 4, PALETTE.iron.shadow);
  fillRect(buf, 11, 10, 2, 2, PALETTE.ore.spark);

  // Pitched wooden roof (3/4 top-down)
  fillPolygon(
    buf,
    [
      [12, 1],
      [22, 9],
      [2, 9],
    ],
    PALETTE.wood.midtone
  );
  fillPolygon(
    buf,
    [
      [12, 1],
      [12, 9],
      [2, 9],
    ],
    PALETTE.wood.highlight
  );
  fillRect(buf, 3, 8, 18, 2, PALETTE.wood.shadow);

  applyColoredOutline(buf, PALETTE.wood.outline);
  return bufferToTexture(buf);
}

function createSeasonalOverlays() {
  const snowWall = createBuffer(16, 24);
  drawSnowCap(snowWall, 2, 2, 12, 5);

  const snowDoor = createBuffer(16, 24);
  drawSnowCap(snowDoor, 1, 2, 14, 7);

  const snowCliff = createBuffer(16, 16);
  drawSnowCap(snowCliff, 0, 0, 16, 9);

  const snowOre = createBuffer(32, 32);
  drawSnowCap(snowOre, 14, 5, 5, 3);
  drawSnowCap(snowOre, 8, 12, 4, 7);
  drawSnowCap(snowOre, 21, 11, 4, 11);

  const snowProp = createBuffer(16, 20);
  drawSnowCap(snowProp, 3, 3, 10, 3);

  const snowSmelter = createBuffer(16, 24);
  drawSnowCap(snowSmelter, 2, 4, 12, 6);

  const snowAnvil = createBuffer(16, 20);
  drawSnowCap(snowAnvil, 2, 6, 12, 4);

  const snowWheat = createBuffer(18, 18);
  drawSnowCap(snowWheat, 5, 5, 8, 4);

  const snowRoad = createBuffer(16, 16);
  drawSnowCap(snowRoad, 1, 1, 14, 4);

  const snowBridge = createBuffer(16, 16);
  drawSnowCap(snowBridge, 0, 1, 16, 3);

  const snowBerry = createBuffer(16, 16);
  drawSnowCap(snowBerry, 3, 3, 10, 4);

  const snowRuin = createBuffer(32, 32);
  drawSnowCap(snowRuin, 5, 6, 5, 3);
  drawSnowCap(snowRuin, 22, 9, 5, 3);

  const snowWatchtower = createBuffer(24, 40);
  drawSnowCap(snowWatchtower, 5, 3, 14, 6);

  const snowCart = createBuffer(48, 32);
  drawSnowCap(snowCart, 19, 5, 24, 5);

  const snowStall = createBuffer(56, 36);
  drawSnowCap(snowStall, 6, 5, 28, 5);

  const autumnWall = createBuffer(16, 24);
  drawAutumnLeavesOverlay(autumnWall, 2, 2, 12, 10, 11);

  const autumnGround = createBuffer(16, 16);
  drawAutumnLeavesOverlay(autumnGround, 2, 2, 12, 12, 17);

  const autumnRuin = createBuffer(32, 32);
  drawAutumnLeavesOverlay(autumnRuin, 5, 6, 22, 18, 31);

  const autumnWatchtower = createBuffer(24, 40);
  drawAutumnLeavesOverlay(autumnWatchtower, 4, 4, 16, 12, 29);

  const autumnStall = createBuffer(56, 36);
  drawAutumnLeavesOverlay(autumnStall, 6, 5, 30, 14, 23);

  return {
    snowCapWall: bufferToTexture(snowWall),
    snowCapDoor: bufferToTexture(snowDoor),
    snowCapCliff: bufferToTexture(snowCliff),
    snowCapOre: bufferToTexture(snowOre),
    snowCapProp: bufferToTexture(snowProp),
    snowCapSmelter: bufferToTexture(snowSmelter),
    snowCapAnvil: bufferToTexture(snowAnvil),
    snowCapWheat: bufferToTexture(snowWheat),
    snowCapRoad: bufferToTexture(snowRoad),
    snowCapBridge: bufferToTexture(snowBridge),
    snowCapBerry: bufferToTexture(snowBerry),
    snowCapRuin: bufferToTexture(snowRuin),
    snowCapWatchtower: bufferToTexture(snowWatchtower),
    snowCapCart: bufferToTexture(snowCart),
    snowCapStall: bufferToTexture(snowStall),
    autumnLeavesWall: bufferToTexture(autumnWall),
    autumnLeavesGround: bufferToTexture(autumnGround),
    autumnLeavesRuin: bufferToTexture(autumnRuin),
    autumnLeavesWatchtower: bufferToTexture(autumnWatchtower),
    autumnLeavesStall: bufferToTexture(autumnStall),
  };
}

function createOutpostBanner(frame: number): Texture {
  const buf = createBuffer(24, 36);
  drawContactShadow(buf, 12, 33, 10, 3, 95);
  // Supply crate at base
  fillRect(buf, 13, 25, 8, 8, PALETTE.wood.midtone);
  fillRect(buf, 13, 25, 8, 2, PALETTE.wood.highlight);
  fillRect(buf, 14, 28, 6, 1, PALETTE.wood.seam);
  // Sturdy wooden pole + crossbar
  fillRect(buf, 9, 4, 3, 29, PALETTE.wood.barkMid);
  fillRect(buf, 9, 4, 1, 29, PALETTE.wood.highlight);
  fillRect(buf, 5, 7, 13, 2, PALETTE.wood.midtone);
  // Hanging lantern on left
  fillRect(buf, 5, 9, 3, 4, PALETTE.iron.shadow);
  fillRect(buf, 6, 10, 1, 2, PALETTE.ore.spark);
  // Large waving banner cloth (2 frames)
  if (frame === 0) {
    fillRect(buf, 12, 8, 9, 13, PALETTE.fabric.terracottaMid);
    fillRect(buf, 12, 8, 7, 3, PALETTE.fabric.terracottaLight);
    fillRect(buf, 13, 18, 7, 3, PALETTE.fabric.terracottaShadow);
    fillRect(buf, 15, 11, 3, 4, PALETTE.ore.spark);
  } else {
    fillRect(buf, 12, 9, 8, 12, PALETTE.fabric.terracottaMid);
    fillRect(buf, 12, 9, 6, 3, PALETTE.fabric.terracottaLight);
    fillRect(buf, 12, 19, 8, 3, PALETTE.fabric.terracottaShadow);
    fillRect(buf, 14, 12, 3, 4, PALETTE.ore.spark);
    fillRect(buf, 20, 10, 2, 9, PALETTE.fabric.terracottaLight);
  }
  applyColoredOutline(buf, PALETTE.wood.outline);
  return bufferToTexture(buf);
}

function createBlastFurnace(): Texture {
  const buf = createBuffer(24, 32);
  drawContactShadow(buf, 12, 29, 10, 3, 95);
  // Tall stone & iron chimney
  fillRect(buf, 8, 2, 8, 13, PALETTE.iron.shadow);
  fillRect(buf, 9, 2, 6, 2, PALETTE.iron.highlight);
  fillRect(buf, 8, 6, 8, 1, PALETTE.iron.outline);
  // Main stone body
  fillRect(buf, 4, 13, 16, 8, PALETTE.warmStone.highlight);
  fillRect(buf, 4, 21, 16, 8, PALETTE.warmStone.cliffFace);
  fillRect(buf, 5, 14, 14, 2, PALETTE.iron.midtone);
  // Glowing lower hearth
  fillRect(buf, 7, 22, 10, 6, PALETTE.ore.shadow);
  fillRect(buf, 8, 23, 8, 4, PALETTE.ore.midtone);
  fillRect(buf, 9, 24, 6, 3, PALETTE.ore.highlight);
  fillRect(buf, 10, 25, 4, 2, PALETTE.ore.spark);
  applyColoredOutline(buf, PALETTE.iron.outline);
  return bufferToTexture(buf);
}

function createWatermill(frame: number): Texture {
  const buf = createBuffer(32, 32);
  drawContactShadow(buf, 16, 29, 14, 3, 90);
  // Wooden mill house on left
  fillRect(buf, 3, 12, 17, 16, PALETTE.wood.midtone);
  fillRect(buf, 4, 13, 15, 3, PALETTE.wood.highlight);
  fillPolygon(buf, [[1, 13], [11, 4], [21, 13]], PALETTE.wood.shadow);
  fillPolygon(buf, [[3, 12], [11, 5], [15, 12]], PALETTE.wood.plankHighlight);
  fillRect(buf, 9, 20, 5, 8, PALETTE.wood.dark);
  // Rotating paddle wheel on right (4 frames)
  fillEllipse(buf, 24, 21, 6, 6, PALETTE.wood.barkShadow);
  fillEllipse(buf, 24, 21, 4, 4, PALETTE.wood.barkMid);
  fillRect(buf, 23, 20, 2, 2, PALETTE.iron.highlight);
  if (frame % 2 === 0) {
    fillRect(buf, 23, 14, 2, 14, PALETTE.wood.highlight);
    fillRect(buf, 17, 20, 14, 2, PALETTE.wood.highlight);
  } else {
    fillRect(buf, 19, 16, 2, 2, PALETTE.wood.highlight);
    fillRect(buf, 27, 16, 2, 2, PALETTE.wood.highlight);
    fillRect(buf, 19, 24, 2, 2, PALETTE.wood.highlight);
    fillRect(buf, 27, 24, 2, 2, PALETTE.wood.highlight);
  }
  if (frame === 1 || frame === 3) {
    fillRect(buf, 21, 27, 6, 1, PALETTE.water.highlight);
  }
  applyColoredOutline(buf, PALETTE.wood.outline);
  return bufferToTexture(buf);
}

function createCovenantHall(): Texture {
  const buf = createBuffer(48, 40);
  drawContactShadow(buf, 24, 37, 21, 4, 100);
  // Stone foundation
  fillRect(buf, 4, 27, 40, 9, PALETTE.warmStone.cliffFace);
  fillRect(buf, 4, 26, 40, 2, PALETTE.warmStone.highlight);
  // Wooden grand hall walls
  fillRect(buf, 6, 15, 36, 12, PALETTE.wood.midtone);
  fillRect(buf, 7, 16, 34, 2, PALETTE.wood.highlight);
  // Gabled roof
  fillPolygon(buf, [[2, 16], [24, 3], [46, 16]], PALETTE.fabric.terracottaShadow);
  fillPolygon(buf, [[5, 15], [24, 4], [28, 15]], PALETTE.fabric.terracottaMid);
  // Grand doorway
  fillRect(buf, 20, 23, 8, 13, PALETTE.wood.dark);
  fillRect(buf, 21, 24, 6, 11, PALETTE.wood.barkShadow);
  // 3 Tribe banners (Rimba green, Penempa red, Hilir blue)
  fillRect(buf, 10, 17, 4, 8, PALETTE.foliage.midtone);
  fillRect(buf, 11, 18, 2, 2, PALETTE.ore.spark);
  fillRect(buf, 22, 13, 4, 7, PALETTE.fabric.terracottaLight);
  fillRect(buf, 23, 14, 2, 2, PALETTE.ore.spark);
  fillRect(buf, 34, 17, 4, 8, PALETTE.fabric.slateMid);
  fillRect(buf, 35, 18, 2, 2, PALETTE.ore.spark);
  // Brazier in front of door
  fillRect(buf, 14, 33, 5, 4, PALETTE.iron.shadow);
  fillRect(buf, 15, 30, 3, 3, PALETTE.ore.highlight);
  fillRect(buf, 16, 29, 2, 2, PALETTE.ore.spark);
  fillRect(buf, 29, 33, 5, 4, PALETTE.iron.shadow);
  fillRect(buf, 30, 30, 3, 3, PALETTE.ore.highlight);
  fillRect(buf, 31, 29, 2, 2, PALETTE.ore.spark);
  applyColoredOutline(buf, PALETTE.wood.outline);
  return bufferToTexture(buf);
}

function createCarryItem(item: CarryItemType): Texture {
  const buf = createBuffer(8, 8);
  if (item === 'wood') {
    fillRect(buf, 1, 2, 6, 4, PALETTE.wood.barkMid);
    fillRect(buf, 2, 2, 4, 1, PALETTE.wood.highlight);
    fillRect(buf, 1, 4, 1, 2, PALETTE.wood.plankHighlight);
  } else if (item === 'ore') {
    fillRect(buf, 2, 2, 4, 4, PALETTE.ore.midtone);
    fillRect(buf, 3, 2, 2, 2, PALETTE.ore.highlight);
    fillRect(buf, 3, 3, 1, 1, PALETTE.ore.spark);
  } else if (item === 'wheat') {
    fillRect(buf, 2, 1, 4, 5, PALETTE.wheat.ripeMid);
    fillRect(buf, 3, 1, 2, 3, PALETTE.wheat.ripeLight);
    fillRect(buf, 3, 6, 2, 1, PALETTE.wood.midtone);
  } else if (item === 'bread') {
    fillRect(buf, 1, 3, 6, 3, PALETTE.wood.highlight);
    fillRect(buf, 2, 2, 4, 2, PALETTE.ore.spark);
  } else {
    fillRect(buf, 1, 3, 6, 3, PALETTE.iron.midtone);
    fillRect(buf, 2, 3, 4, 1, PALETTE.iron.highlight);
  }
  applyColoredOutline(buf, PALETTE.wood.outline);
  return bufferToTexture(buf);
}

function createEmoteBubble(kind: 'chat' | 'heart' | 'work' | 'bread' | 'warm' | 'music'): Texture {
  const buf = createBuffer(12, 12);
  fillRect(buf, 1, 1, 10, 8, PALETTE.fabric.highlight);
  fillRect(buf, 5, 9, 2, 2, PALETTE.fabric.highlight);
  if (kind === 'heart') {
    fillRect(buf, 3, 3, 2, 2, PALETTE.fabric.terracottaMid);
    fillRect(buf, 7, 3, 2, 2, PALETTE.fabric.terracottaMid);
    fillRect(buf, 4, 4, 4, 2, PALETTE.fabric.terracottaLight);
    fillRect(buf, 5, 6, 2, 1, PALETTE.fabric.terracottaMid);
  } else if (kind === 'work') {
    fillRect(buf, 5, 3, 2, 5, PALETTE.wood.midtone);
    fillRect(buf, 3, 3, 6, 2, PALETTE.iron.midtone);
  } else if (kind === 'bread') {
    fillRect(buf, 3, 4, 6, 3, PALETTE.wood.highlight);
    fillRect(buf, 4, 3, 4, 1, PALETTE.ore.spark);
  } else if (kind === 'warm') {
    fillRect(buf, 4, 4, 4, 4, PALETTE.ore.midtone);
    fillRect(buf, 5, 3, 2, 4, PALETTE.ore.spark);
  } else if (kind === 'music') {
    fillRect(buf, 4, 3, 4, 1, PALETTE.fabric.slateMid);
    fillRect(buf, 4, 4, 1, 3, PALETTE.fabric.slateMid);
    fillRect(buf, 7, 4, 1, 3, PALETTE.fabric.slateMid);
    fillRect(buf, 3, 6, 2, 2, PALETTE.fabric.slateMid);
    fillRect(buf, 6, 6, 2, 2, PALETTE.fabric.slateMid);
  } else {
    fillRect(buf, 3, 4, 1, 2, PALETTE.wood.outline);
    fillRect(buf, 5, 4, 1, 2, PALETTE.wood.outline);
    fillRect(buf, 7, 4, 1, 2, PALETTE.wood.outline);
  }
  applyColoredOutline(buf, PALETTE.wood.outline);
  return bufferToTexture(buf);
}

function createGravestone(): Texture {
  const buf = createBuffer(12, 16);
  drawContactShadow(buf, 6, 14, 5, 2);
  fillRect(buf, 2, 12, 8, 2, PALETTE.warmStone.shadow);
  fillRect(buf, 3, 5, 6, 7, PALETTE.warmStone.midtone);
  fillRect(buf, 4, 3, 4, 2, PALETTE.warmStone.highlight);
  fillRect(buf, 3, 5, 2, 6, PALETTE.warmStone.highlight);
  fillRect(buf, 7, 6, 2, 6, PALETTE.warmStone.shadow);
  fillRect(buf, 6, 7, 1, 4, PALETTE.warmStone.outline);
  fillRect(buf, 5, 8, 3, 1, PALETTE.warmStone.outline);
  applyColoredOutline(buf, PALETTE.warmStone.outline);
  return bufferToTexture(buf);
}

function createTribeBanner(id: TribeId): Texture {
  const buf = createBuffer(16, 24);
  drawContactShadow(buf, 8, 22, 5, 2, 85);
  fillRect(buf, 6, 3, 2, 19, PALETTE.wood.barkMid);
  fillRect(buf, 6, 3, 1, 19, PALETTE.wood.highlight);
  fillRect(buf, 5, 5, 8, 2, PALETTE.wood.midtone);
  const cloth =
    id === 'rimba'
      ? PALETTE.foliage.midtone
      : id === 'penempa'
        ? PALETTE.fabric.terracottaMid
        : PALETTE.fabric.slateMid;
  const clothHi =
    id === 'rimba'
      ? PALETTE.foliage.highlight
      : id === 'penempa'
        ? PALETTE.fabric.terracottaLight
        : PALETTE.fabric.midtone;
  fillRect(buf, 6, 7, 6, 9, cloth);
  fillRect(buf, 7, 8, 4, 3, clothHi);
  fillRect(buf, 8, 11, 2, 2, PALETTE.ore.spark);
  applyColoredOutline(buf, PALETTE.wood.outline);
  return bufferToTexture(buf);
}

export function createColonyTextures(): ColonyTextures {
  return {
    grassBase: [createGrassBase(0), createGrassBase(1), createGrassBase(2)],
    grassDetail: [createGrassDetail(0), createGrassDetail(1), createGrassDetail(2)],
    stoneTop: createStoneTop(),
    stoneCliffFront: createStoneCliffFront(),
    waterFrames: [createWaterFrame(0), createWaterFrame(1), createWaterFrame(2)],
    frozenWater: createFrozenWater(),
    floorWood: createWoodFloor(),
    bridgeWood: createBridgeWood(),
    farmland: createFarmland(),
    wheatVariants: [0, 1, 2, 3].map((v) => createWheatClump(v)),
    berryBush: createBerryBush(true),
    berryBushEmpty: createBerryBush(false),
    ancientRuin: createAncientRuin(),
    oreDeposit: createOreDeposit(),
    cinderDeposit: createCinderDeposit(),
    treeSmallTrunk: createTreeSmallTrunk(),
    treeSmallCanopy: createTreeSmallCanopy(),
    treeLargeTrunk: createTreeLargeTrunk(),
    treeLargeCanopy: createTreeLargeCanopy(),
    bed: createBed(),
    bedBlanketOverlay: createBedBlanketOverlay(),
    crate: createCrate(),
    barrel: createBarrel(),
    workbench: createWorkbench(),
    torch: createTorch(),
    flowerPot: createFlowerPot(),
    oven: createOven(),
    smelter: createSmelter(),
    anvil: createAnvil(),
    watchtower: createWatchtower(),
    outpostBanner: [createOutpostBanner(0), createOutpostBanner(1)],
    blastFurnace: createBlastFurnace(),
    watermillFrames: [
      createWatermill(0),
      createWatermill(1),
      createWatermill(2),
      createWatermill(3),
    ],
    covenantHall: createCovenantHall(),
    roads: Array.from({ length: 16 }, (_, mask) => createRoadStone(mask)),
    fences: Array.from({ length: 16 }, (_, mask) => createFence(mask)),
    villagerFrames: {
      hana: buildAgeSet(VILLAGER_BASE_CONFIGS.hana),
      budi: buildAgeSet(VILLAGER_BASE_CONFIGS.budi),
      eight: buildAgeSet(VILLAGER_BASE_CONFIGS.eight),
    },
    villagerPortraits: {
      hana: bufferToCroppedPortraitDataUrl(
        buildCharacterBuffer({ ...VILLAGER_BASE_CONFIGS.hana, age: 'ADULT' }, 0)
      ),
      budi: bufferToCroppedPortraitDataUrl(
        buildCharacterBuffer({ ...VILLAGER_BASE_CONFIGS.budi, age: 'ADULT' }, 0)
      ),
      eight: bufferToCroppedPortraitDataUrl(
        buildCharacterBuffer({ ...VILLAGER_BASE_CONFIGS.eight, age: 'ADULT' }, 0)
      ),
    },
    merchants: {
      pak_budi: buildCharacterFrames(MERCHANT_CONFIGS.pak_budi),
      mbah_darto: buildCharacterFrames(MERCHANT_CONFIGS.mbah_darto),
      bu_rini: buildCharacterFrames(MERCHANT_CONFIGS.bu_rini),
      ardi: buildCharacterFrames(MERCHANT_CONFIGS.ardi),
    },
    merchantPortraits: {
      pak_budi: bufferToCroppedPortraitDataUrl(buildCharacterBuffer(MERCHANT_CONFIGS.pak_budi, 0)),
      mbah_darto: bufferToCroppedPortraitDataUrl(buildCharacterBuffer(MERCHANT_CONFIGS.mbah_darto, 0)),
      bu_rini: bufferToCroppedPortraitDataUrl(buildCharacterBuffer(MERCHANT_CONFIGS.bu_rini, 0)),
      ardi: bufferToCroppedPortraitDataUrl(buildCharacterBuffer(MERCHANT_CONFIGS.ardi, 0)),
    },
    merchantCarts: {
      pak_budi: [
        createMerchantCart('pak_budi', 0),
        createMerchantCart('pak_budi', 1),
        createMerchantCart('pak_budi', 2),
        createMerchantCart('pak_budi', 3),
      ],
      mbah_darto: [
        createMerchantCart('mbah_darto', 0),
        createMerchantCart('mbah_darto', 1),
        createMerchantCart('mbah_darto', 2),
        createMerchantCart('mbah_darto', 3),
      ],
      bu_rini: [
        createMerchantCart('bu_rini', 0),
        createMerchantCart('bu_rini', 1),
        createMerchantCart('bu_rini', 2),
        createMerchantCart('bu_rini', 3),
      ],
      ardi: [
        createMerchantCart('ardi', 0),
        createMerchantCart('ardi', 1),
        createMerchantCart('ardi', 2),
        createMerchantCart('ardi', 3),
      ],
    },
    merchantStalls: {
      pak_budi: [createMerchantStall('pak_budi', 0), createMerchantStall('pak_budi', 1)],
      mbah_darto: [createMerchantStall('mbah_darto', 0), createMerchantStall('mbah_darto', 1)],
      bu_rini: [createMerchantStall('bu_rini', 0), createMerchantStall('bu_rini', 1)],
      ardi: [createMerchantStall('ardi', 0), createMerchantStall('ardi', 1)],
    },
    tribeBanners: {
      rimba: createTribeBanner('rimba'),
      penempa: createTribeBanner('penempa'),
      hilir: createTribeBanner('hilir'),
    },
    gravestone: createGravestone(),
    tribeVillagerFrames: {
      rimba: buildAgeSet(TRIBE_BASE_CONFIGS.rimba),
      penempa: buildAgeSet(TRIBE_BASE_CONFIGS.penempa),
      hilir: buildAgeSet(TRIBE_BASE_CONFIGS.hilir),
    },
    carryItems: {
      wood: createCarryItem('wood'),
      ore: createCarryItem('ore'),
      wheat: createCarryItem('wheat'),
      bread: createCarryItem('bread'),
      iron: createCarryItem('iron'),
    },
    emoteBubbles: {
      chat: createEmoteBubble('chat'),
      heart: createEmoteBubble('heart'),
      work: createEmoteBubble('work'),
      bread: createEmoteBubble('bread'),
      warm: createEmoteBubble('warm'),
      music: createEmoteBubble('music'),
    },
    idleBubble: createIdleBubble(),
    sleepBubble: createSleepBubble(),
    coldBubble: createColdBubble(),
    chatBubble: createChatBubble(),
    taskMarker: createTaskMarker(),
    exploreFlag: [createExploreFlag(0), createExploreFlag(1)],
    doorWood: createDoorWood(),
    walls: Array.from({ length: 16 }, (_, mask) => createWall(mask)),
    seasonal: createSeasonalOverlays(),
  };
}
