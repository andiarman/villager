import type { FogOfWarSystem } from './FogOfWarSystem';
import type { GridSystem } from './GridSystem';
import {
  applyTribeBuildStep,
  buildInitialTribeSettlement,
  getTribeExpansionBuilds,
} from './TribeSettlementBuilder';
import type {
  ActiveRumor,
  DemographicStats,
  RegionalCaravan,
  Stockpile,
  StockpileKey,
  TribeCourier,
  TribeId,
  TribeState,
  TribeStockpile,
  TribeVillager,
  WorldLogKind,
} from './types';

export interface TribeTradeOffer {
  readonly id: string;
  readonly giveResource: StockpileKey;
  readonly giveAmount: number;
  readonly receiveResource: StockpileKey;
  readonly receiveAmount: number;
}

function seededUnit(seed: number, salt: number): number {
  let h = Math.imul(seed, 374761393) + Math.imul(salt, 668265263);
  h = (h ^ (h >>> 13)) >>> 0;
  h = Math.imul(h, 1274126177) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function computeTribeHomeTiles(worldSeed: number): Record<TribeId, { x: number; y: number }> {
  const makePoint = (angleMin: number, angleMax: number, salt: number): { x: number; y: number } => {
    const angle = angleMin + seededUnit(worldSeed, salt) * (angleMax - angleMin);
    const radius = 58 + seededUnit(worldSeed, salt + 17) * 30; // 58..88 tiles in Zona 2
    return {
      x: Math.round(30 + Math.cos(angle) * radius),
      y: Math.round(30 + Math.sin(angle) * radius),
    };
  };

  return {
    rimba: makePoint(-1.1, -0.25, 101), // Northeast
    penempa: makePoint(-2.85, -1.95, 202), // Northwest
    hilir: makePoint(0.75, 2.25, 303), // South
  };
}

const TRIBE_NAMES: Record<TribeId, readonly string[]> = {
  rimba: ['Rimba', 'Sari', 'Lestari', 'Jati', 'Akar', 'Daun', 'Lumut', 'Kayu'],
  penempa: ['Bara', 'Darto', 'Besi', 'Paron', 'Palu', 'Arang', 'Logam', 'Tungku'],
  hilir: ['Tirta', 'Rini', 'Hilir', 'Arus', 'Muara', 'Padi', 'Dermaga', 'Air'],
};

function defaultTribeStockpile(id: TribeId): TribeStockpile {
  if (id === 'penempa') {
    return { wood: 32, ore: 28, wheat: 10, bread: 35, ironIngot: 18, coins: 120 };
  }
  if (id === 'hilir') {
    return { wood: 26, ore: 6, wheat: 40, bread: 30, ironIngot: 4, coins: 85 };
  }
  return { wood: 36, ore: 2, wheat: 6, bread: 16, ironIngot: 1, coins: 30 };
}

export class TribeSystem {
  public tribes: TribeState[] = [];
  public tribeVillagers: TribeVillager[] = [];
  public tribeCouriers: TribeCourier[] = [];
  public regionalCaravans: RegionalCaravan[] = [];
  public activeRumor: ActiveRumor | null = null;
  private npcCounter = 1;
  private courierCounter = 1;

  constructor(worldSeed = 2026) {
    this.reset(worldSeed);
  }

  public reset(worldSeed: number): void {
    const homes = computeTribeHomeTiles(worldSeed);
    this.tribes = [
      {
        id: 'rimba',
        name: 'Suku Rimba',
        cityName: 'Dusun Rimba',
        biome: 'DEEP_FOREST',
        homeTile: homes.rimba,
        discovered: false,
        reputation: 0,
        tributeCooldownUntilDay: 0,
        activeCondition: 'NORMAL',
        expansionLevel: 1,
        expansionProgress: 0,
        pendingBuilds: [],
        stockpile: defaultTribeStockpile('rimba'),
      },
      {
        id: 'penempa',
        name: 'Klan Penempa',
        cityName: 'Benteng Bara',
        biome: 'HIGHLANDS',
        homeTile: homes.penempa,
        discovered: false,
        reputation: 0,
        tributeCooldownUntilDay: 0,
        activeCondition: 'NORMAL',
        expansionLevel: 4,
        expansionProgress: 0,
        pendingBuilds: [],
        stockpile: defaultTribeStockpile('penempa'),
      },
      {
        id: 'hilir',
        name: 'Suku Hilir',
        cityName: 'Bandar Sungai',
        biome: 'RIVERLANDS',
        homeTile: homes.hilir,
        discovered: false,
        reputation: 0,
        tributeCooldownUntilDay: 0,
        activeCondition: 'NORMAL',
        expansionLevel: 3,
        expansionProgress: 0,
        pendingBuilds: [],
        stockpile: defaultTribeStockpile('hilir'),
      },
    ];
    this.tribeVillagers = [];
    this.tribeCouriers = [];
    this.regionalCaravans = [];
    this.npcCounter = 1;
    this.courierCounter = 1;
    this.activeRumor = null;
  }

  public initializeSettlements(grid: GridSystem): void {
    this.tribeVillagers = [];
    this.tribeCouriers = [];
    this.regionalCaravans = [];
    this.npcCounter = 1;
    this.courierCounter = 1;
    for (const tribe of this.tribes) {
      const { beds } = buildInitialTribeSettlement(
        grid,
        tribe.id,
        tribe.homeTile.x,
        tribe.homeTile.y
      );
      const count = tribe.id === 'penempa' ? 15 : tribe.id === 'hilir' ? 11 : 6;
      this.spawnTribeNpcs(tribe, count, beds);
    }
    this.spawnInitialCaravans();
  }

  private spawnInitialCaravans(): void {
    const hilir = this.getTribe('hilir');
    const penempa = this.getTribe('penempa');
    const rimba = this.getTribe('rimba');
    if (!hilir || !penempa || !rimba) return;
    this.regionalCaravans = [
      {
        id: 'caravan_1',
        merchantVariant: 'bu_rini',
        fromTribeId: 'hilir',
        toTribeId: 'penempa',
        x: hilir.homeTile.x + 0.5,
        y: hilir.homeTile.y + 2.5,
        phase: 'TRAVELING',
        facing: 'left',
        waitTicks: 0,
        cargo: { item: 'bread', amount: 10 },
      },
      {
        id: 'caravan_2',
        merchantVariant: 'mbah_darto',
        fromTribeId: 'penempa',
        toTribeId: 'rimba',
        x: penempa.homeTile.x + 0.5,
        y: penempa.homeTile.y + 2.5,
        phase: 'TRAVELING',
        facing: 'right',
        waitTicks: 0,
        cargo: { item: 'iron', amount: 4 },
      },
      {
        id: 'caravan_3',
        merchantVariant: 'ardi',
        fromTribeId: 'rimba',
        toTribeId: 'hilir',
        x: rimba.homeTile.x + 0.5,
        y: rimba.homeTile.y + 2.5,
        phase: 'TRAVELING',
        facing: 'left',
        waitTicks: 0,
        cargo: { item: 'wood', amount: 12 },
      },
      {
        id: 'caravan_4',
        merchantVariant: 'bu_rini',
        fromTribeId: 'hilir',
        toTribeId: 'penempa',
        x: penempa.homeTile.x - 4,
        y: penempa.homeTile.y + 4,
        phase: 'TRAVELING',
        facing: 'right',
        waitTicks: 0,
        cargo: { item: 'bread', amount: 8 },
      },
    ];
  }

  private spawnTribeNpcs(
    tribe: TribeState,
    count: number,
    beds: { x: number; y: number }[]
  ): void {
    const names = TRIBE_NAMES[tribe.id];
    for (let i = 0; i < count; i++) {
      const idx = this.npcCounter++;
      const bed = beds[i % Math.max(1, beds.length)] ?? tribe.homeTile;
      const ageYrs = 18 + ((idx * 7) % 24);
      this.tribeVillagers.push({
        id: `tnpc_${tribe.id}_${idx}`,
        tribeId: tribe.id,
        name: names[idx % names.length],
        x: tribe.homeTile.x + ((i % 3) - 1) + 0.5,
        y: tribe.homeTile.y + 3.5,
        targetX: tribe.homeTile.x + 0.5,
        targetY: tribe.homeTile.y + 3.5,
        state: 'IDLE',
        facing: 'right',
        bedTile: bed ? { ...bed } : null,
        ageDays: ageYrs * 48,
        health: 100,
        isSick: false,
        sickTicksRemaining: 0,
        lifeStage: 'ADULT',
        workTicks: 0,
      });
    }
  }

  public addExpansionProgress(tribeId: TribeId, amount: number): void {
    const tribe = this.getTribe(tribeId);
    if (!tribe) return;
    tribe.expansionProgress += amount;
    if (tribe.expansionProgress >= 5) {
      tribe.expansionProgress = 0;
      if (tribe.expansionLevel < 4) {
        const nextLv = (tribe.expansionLevel + 1) as 2 | 3 | 4;
        tribe.expansionLevel = nextLv;
        const { builds, newBeds } = getTribeExpansionBuilds(
          tribe.id,
          tribe.homeTile.x,
          tribe.homeTile.y,
          nextLv
        );
        tribe.pendingBuilds.push(...builds);
        const addCount = nextLv === 4 ? 3 : 2;
        this.spawnTribeNpcs(
          tribe,
          addCount,
          newBeds.length > 0 ? newBeds : [tribe.homeTile]
        );
      } else if (tribe.pendingBuilds.length === 0) {
        // Periodic satellite expansion for mature cities
        const { builds } = getTribeExpansionBuilds(
          tribe.id,
          tribe.homeTile.x,
          tribe.homeTile.y,
          4
        );
        tribe.pendingBuilds.push(...builds.slice(0, 2));
      }
    }
  }

  public tickTribeVillagers(
    grid: GridSystem,
    deltaTick: number,
    isNight: boolean,
    severeStorm: boolean,
    isDusk = false,
    cameraFocusX = 30,
    cameraFocusY = 30,
    tickCount = 0
  ): boolean {
    let gridChanged = false;

    const nearMap: Record<TribeId, boolean> = {
      rimba: true,
      penempa: true,
      hilir: true,
    };
    for (const t of this.tribes) {
      const dist = Math.hypot(t.homeTile.x - cameraFocusX, t.homeTile.y - cameraFocusY);
      nearMap[t.id] = dist <= 48;
    }

    for (const v of this.tribeVillagers) {
      const tribe = this.getTribe(v.tribeId);
      if (!tribe) continue;
      const isNear = nearMap[v.tribeId];
      if (!isNear && tickCount % 30 !== 0) continue;

      const effectiveDelta = isNear ? deltaTick : deltaTick * 6;
      const speed = 0.22 * effectiveDelta;

      if (isNight || severeStorm) {
        v.carryingItem = null;
        v.goal = 'IDLE';
        v.goalTile = null;
        v.emote = 'rest';
        const bed = v.bedTile ?? tribe.homeTile;
        const tx = bed.x + 0.5;
        const ty = bed.y + 0.5;
        const dx = tx - v.x;
        const dy = ty - v.y;
        const dist = Math.hypot(dx, dy);
        if (dist <= 0.35) {
          v.x = tx;
          v.y = ty;
          v.state = 'SLEEPING';
        } else {
          v.state = 'MOVING';
          v.facing = dx >= 0 ? 'right' : 'left';
          v.x += (dx / dist) * Math.min(speed, dist);
          v.y += (dy / dist) * Math.min(speed, dist);
        }
        continue;
      }

      if (v.state === 'SLEEPING') {
        v.state = 'IDLE';
        v.emote = null;
      }

      if (tribe.pendingBuilds.length > 0 && tribe.stockpile.wood >= 2) {
        const step = tribe.pendingBuilds[0];
        const tx = step.x + 0.5;
        const ty = step.y + 0.5;
        const dx = tx - v.x;
        const dy = ty - v.y;
        const dist = Math.hypot(dx, dy);
        if (dist <= 1.2) {
          v.state = 'WORKING';
          v.emote = 'work';
          v.carryingItem = 'wood';
          v.workTicks += effectiveDelta;
          if (v.workTicks >= 10) {
            tribe.pendingBuilds.shift();
            tribe.stockpile.wood = Math.max(0, tribe.stockpile.wood - 1);
            if (step.structure === 'road_stone') {
              tribe.stockpile.ore = Math.max(0, tribe.stockpile.ore - 1);
            } else if (step.prop) {
              tribe.stockpile.ironIngot = Math.max(0, tribe.stockpile.ironIngot - 1);
            }
            applyTribeBuildStep(grid, tribe.id, step);
            v.workTicks = 0;
            v.state = 'IDLE';
            v.emote = null;
            v.carryingItem = null;
            gridChanged = true;
          }
        } else {
          v.state = 'MOVING';
          v.emote = null;
          v.carryingItem = 'wood';
          v.facing = dx >= 0 ? 'right' : 'left';
          v.x += (dx / dist) * Math.min(speed, dist);
          v.y += (dy / dist) * Math.min(speed, dist);
        }
        continue;
      }

      if (v.state === 'IDLE') {
        this.assignTribeNpcGoal(grid, tribe, v, isDusk, isNear);
      } else if (v.state === 'MOVING') {
        const dx = v.targetX - v.x;
        const dy = v.targetY - v.y;
        const dist = Math.hypot(dx, dy);
        if (dist <= 0.4) {
          if (v.goal === 'RETURN_CRATE') {
            if (v.carryingItem === 'wood') tribe.stockpile.wood += 3;
            else if (v.carryingItem === 'wheat') tribe.stockpile.wheat += 2;
            else if (v.carryingItem === 'ore') tribe.stockpile.ore += 2;
            else if (v.carryingItem === 'bread') tribe.stockpile.bread += 2;
            else if (v.carryingItem === 'iron') tribe.stockpile.ironIngot += 1;
            v.carryingItem = null;
            v.goal = 'IDLE';
            v.state = 'IDLE';
            v.emote = null;
          } else {
            v.state = 'WORKING';
            v.emote =
              v.goal === 'BROWSE_CARAVAN'
                ? 'chat'
                : isDusk
                  ? 'music'
                  : v.goal === 'COOK'
                    ? 'bread'
                    : 'work';
            v.workTicks = 0;
          }
        } else {
          v.facing = dx >= 0 ? 'right' : 'left';
          v.x += (dx / dist) * Math.min(speed, dist);
          v.y += (dy / dist) * Math.min(speed, dist);
        }
      } else if (v.state === 'WORKING') {
        v.workTicks += effectiveDelta;
        if (v.workTicks >= 16) {
          v.workTicks = 0;
          if (isNear && this.completeTribeNpcGoal(grid, tribe, v)) {
            gridChanged = true;
          } else {
            v.state = 'IDLE';
            v.emote = null;
          }
        }
      }
    }

    if (tickCount % 30 === 0) {
      for (const tribe of this.tribes) {
        if (tribe.pendingBuilds.length === 0 && tribe.stockpile.wood >= 36) {
          this.planAutonomousTribeHouse(grid, tribe);
        }
        if (!nearMap[tribe.id]) {
          if (tribe.id === 'penempa') {
            if (tribe.stockpile.ore < 70) tribe.stockpile.ore += 1;
            if (tribe.stockpile.ore >= 2 && tribe.stockpile.ironIngot < 55) {
              tribe.stockpile.ore -= 2;
              tribe.stockpile.ironIngot += 1;
            }
          } else if (tribe.id === 'hilir') {
            if (tribe.stockpile.wheat < 90) tribe.stockpile.wheat += 2;
            if (tribe.stockpile.wheat >= 2 && tribe.stockpile.bread < 110) {
              tribe.stockpile.wheat -= 2;
              tribe.stockpile.bread += 2;
            }
          } else {
            if (tribe.stockpile.wood < 110) tribe.stockpile.wood += 2;
            if (tribe.stockpile.bread < 90) tribe.stockpile.bread += 1;
          }
        }
      }
    }

    return gridChanged;
  }

  private assignTribeNpcGoal(
    grid: GridSystem,
    tribe: TribeState,
    v: TribeVillager,
    isDusk: boolean,
    _isNear: boolean
  ): void {
    const seed = Math.abs(Math.floor(v.x * 17 + v.y * 31 + v.name.length * 7 + (v.ageDays ?? 0)));

    const tradingCaravan = this.regionalCaravans.find(
      (c) => c.toTribeId === tribe.id && c.phase === 'TRADING'
    );
    if (tradingCaravan && seed % 4 === 0) {
      v.goal = 'BROWSE_CARAVAN';
      v.targetX = tradingCaravan.x + ((seed % 3) - 1);
      v.targetY = tradingCaravan.y + 1;
      v.carryingItem = null;
      v.state = 'MOVING';
      return;
    }

    if (isDusk) {
      v.goal = 'IDLE';
      v.targetX = tribe.homeTile.x + ((seed % 3) - 1) + 0.5;
      v.targetY = tribe.homeTile.y + (tribe.id === 'penempa' ? 0.5 : 2.2);
      v.carryingItem = null;
      v.state = 'MOVING';
      return;
    }

    // 1. Chop trees (all tribes chop wood when below 80)
    if (tribe.stockpile.wood < 80 && seed % 4 === 0) {
      const tree = this.findNearbyTile(grid, tribe.homeTile.x, tribe.homeTile.y, 28, (t) => {
        return !t.tribeOwnerId && (t.resource === 'tree_large' || t.resource === 'tree_small');
      });
      if (tree) {
        v.goal = 'CHOP';
        v.goalTile = { x: tree.x, y: tree.y };
        v.targetX = tree.x + 0.5;
        v.targetY = tree.y + 0.5;
        v.state = 'MOVING';
        return;
      }
    }

    // 2. Mine ore_deposit (all tribes mine ore when below 50)
    if (tribe.stockpile.ore < 50 && seed % 4 === 1) {
      const oreNode = this.findNearbyTile(grid, tribe.homeTile.x, tribe.homeTile.y, 30, (t) => {
        return t.resource === 'ore_deposit';
      });
      if (oreNode) {
        v.goal = 'MINE';
        v.goalTile = { x: oreNode.x, y: oreNode.y };
        v.targetX = oreNode.x + 0.5;
        v.targetY = oreNode.y + 0.5;
        v.state = 'MOVING';
        return;
      }
    }

    // 3. Reforestation around settlement if trees get sparse
    if (tribe.id === 'rimba' && seed % 5 === 2) {
      let treeCount = 0;
      for (let dy = -16; dy <= 16; dy++) {
        for (let dx = -16; dx <= 16; dx++) {
          const t = grid.getTile(tribe.homeTile.x + dx, tribe.homeTile.y + dy);
          if (t && (t.resource === 'tree_large' || t.resource === 'tree_small')) treeCount++;
        }
      }
      if (treeCount < 10) {
        const spot = this.findNearbyTile(grid, tribe.homeTile.x, tribe.homeTile.y, 16, (t) => {
          return (
            !t.tribeOwnerId &&
            t.terrain === 'grass' &&
            t.structure === 'none' &&
            t.resource === 'none' &&
            t.prop === 'none'
          );
        });
        if (spot) {
          v.goal = 'REFOREST';
          v.goalTile = { x: spot.x, y: spot.y };
          v.targetX = spot.x + 0.5;
          v.targetY = spot.y + 0.5;
          v.state = 'MOVING';
          return;
        }
      }
    }

    // 4. Farming & harvesting
    if (seed % 3 === 2 || tribe.id === 'hilir') {
      const ripe = this.findNearbyTile(grid, tribe.homeTile.x, tribe.homeTile.y, 18, (t) => {
        return t.tribeOwnerId === tribe.id && t.structure === 'farmland' && t.resource === 'wheat';
      });
      if (ripe) {
        v.goal = 'FARM_HARVEST';
        v.goalTile = { x: ripe.x, y: ripe.y };
        v.targetX = ripe.x + 0.5;
        v.targetY = ripe.y + 0.5;
        v.state = 'MOVING';
        return;
      }
      const emptyFarm = this.findNearbyTile(grid, tribe.homeTile.x, tribe.homeTile.y, 18, (t) => {
        return t.tribeOwnerId === tribe.id && t.structure === 'farmland' && t.resource === 'none';
      });
      if (emptyFarm) {
        v.goal = 'FARM_PLANT';
        v.goalTile = { x: emptyFarm.x, y: emptyFarm.y };
        v.targetX = emptyFarm.x + 0.5;
        v.targetY = emptyFarm.y + 0.5;
        v.state = 'MOVING';
        return;
      }
    }

    // 5. Cooking bread
    if (tribe.stockpile.wheat >= 2 && seed % 3 === 1) {
      const oven = this.findNearbyTile(grid, tribe.homeTile.x, tribe.homeTile.y, 16, (t) => {
        return t.tribeOwnerId === tribe.id && t.prop === 'oven';
      });
      if (oven) {
        v.goal = 'COOK';
        v.goalTile = { x: oven.x, y: oven.y };
        v.targetX = oven.x + 0.5;
        v.targetY = oven.y + 0.5;
        v.state = 'MOVING';
        return;
      }
    }

    // 6. Smelting iron
    if (tribe.stockpile.ore >= 2) {
      const smelter = this.findNearbyTile(grid, tribe.homeTile.x, tribe.homeTile.y, 18, (t) => {
        return t.tribeOwnerId === tribe.id && (t.prop === 'smelter' || t.prop === 'blast_furnace');
      });
      if (smelter) {
        v.goal = 'SMELT';
        v.goalTile = { x: smelter.x, y: smelter.y };
        v.targetX = smelter.x + 0.5;
        v.targetY = smelter.y + 0.5;
        v.carryingItem = 'ore';
        v.state = 'MOVING';
        return;
      }
    }

    // Fallback: still actively chop/mine/patrol so neighbors never sit frozen
    const fallbackTree = this.findNearbyTile(grid, tribe.homeTile.x, tribe.homeTile.y, 28, (t) => {
      return !t.tribeOwnerId && (t.resource === 'tree_large' || t.resource === 'tree_small');
    });
    if (fallbackTree) {
      v.goal = 'CHOP';
      v.goalTile = { x: fallbackTree.x, y: fallbackTree.y };
      v.targetX = fallbackTree.x + 0.5;
      v.targetY = fallbackTree.y + 0.5;
      v.state = 'MOVING';
      return;
    }

    v.goal = 'IDLE';
    v.goalTile = null;
    v.targetX = tribe.homeTile.x + ((seed % 9) - 4) + 0.5;
    v.targetY = tribe.homeTile.y + (((seed * 3) % 9) - 4) + 0.5;
    v.carryingItem = null;
    v.state = 'MOVING';
  }

  private planAutonomousTribeHouse(grid: GridSystem, tribe: TribeState): void {
    const W = 5;
    const H = 4;
    for (let r = 8; r <= 20; r += 3) {
      for (let a = 0; a < 8; a++) {
        const ang = (a / 8) * Math.PI * 2;
        const bx = Math.round(tribe.homeTile.x + Math.cos(ang) * r);
        const by = Math.round(tribe.homeTile.y + Math.sin(ang) * r);
        let ok = true;
        for (let dy = -1; dy <= H && ok; dy++) {
          for (let dx = -1; dx <= W && ok; dx++) {
            const tile = grid.getTile(bx + dx, by + dy);
            if (!tile || tile.terrain !== 'grass' || tile.structure !== 'none' || tile.prop !== 'none') {
              ok = false;
            }
          }
        }
        if (ok) {
          for (let dy = 0; dy < H; dy++) {
            for (let dx = 0; dx < W; dx++) {
              const tx = bx + dx;
              const ty = by + dy;
              const isBorder = dx === 0 || dx === W - 1 || dy === 0 || dy === H - 1;
              const isDoor = dy === H - 1 && dx === 2;
              if (isDoor) {
                tribe.pendingBuilds.push({ x: tx, y: ty, structure: 'door_wood', resource: 'none' });
              } else if (isBorder) {
                tribe.pendingBuilds.push({ x: tx, y: ty, structure: 'wall_wood', resource: 'none' });
              } else {
                tribe.pendingBuilds.push({ x: tx, y: ty, structure: 'floor_wood', resource: 'none' });
              }
            }
          }
          tribe.pendingBuilds.push({ x: bx + 1, y: by + 1, prop: 'bed' });
          tribe.pendingBuilds.push({ x: bx + 3, y: by + 1, prop: 'bed' });
          tribe.pendingBuilds.push({ x: bx + 2, y: by + 1, prop: 'crate' });
          return;
        }
      }
    }
  }

  private completeTribeNpcGoal(
    grid: GridSystem,
    tribe: TribeState,
    v: TribeVillager
  ): boolean {
    const gt = v.goalTile;
    let mutated = false;

    if (v.goal === 'CHOP' && gt) {
      const tile = grid.getTile(gt.x, gt.y);
      if (tile && (tile.resource === 'tree_large' || tile.resource === 'tree_small')) {
        grid.setResource(gt.x, gt.y, 'none');
        mutated = true;
      }
      v.carryingItem = 'wood';
      this.sendNpcToCrate(grid, tribe, v);
      return mutated;
    }

    if (v.goal === 'REFOREST' && gt) {
      const tile = grid.getTile(gt.x, gt.y);
      if (tile && tile.terrain === 'grass' && tile.resource === 'none' && tile.prop === 'none') {
        grid.setResource(gt.x, gt.y, 'tree_small');
        mutated = true;
      }
      v.goal = 'IDLE';
      v.state = 'IDLE';
      return mutated;
    }

    if (v.goal === 'FARM_HARVEST' && gt) {
      const tile = grid.getTile(gt.x, gt.y);
      if (tile && tile.resource === 'wheat') {
        grid.setResource(gt.x, gt.y, 'none');
        mutated = true;
      }
      v.carryingItem = 'wheat';
      this.sendNpcToCrate(grid, tribe, v);
      return mutated;
    }

    if (v.goal === 'FARM_PLANT' && gt) {
      const tile = grid.getTile(gt.x, gt.y);
      if (tile && tile.structure === 'farmland' && tile.resource === 'none') {
        grid.setResource(gt.x, gt.y, 'wheat');
        mutated = true;
      }
      v.goal = 'IDLE';
      v.state = 'IDLE';
      return mutated;
    }

    if (v.goal === 'COOK' && tribe.stockpile.wheat >= 2) {
      tribe.stockpile.wheat -= 2;
      v.carryingItem = 'bread';
      this.sendNpcToCrate(grid, tribe, v);
      return false;
    }

    if (v.goal === 'MINE' && gt) {
      const tile = grid.getTile(gt.x, gt.y);
      if (tile && tile.resource === 'ore_deposit') {
        const res = grid.depleteResource(gt.x, gt.y, 2);
        mutated = res.depleted;
      }
      v.carryingItem = 'ore';
      this.sendNpcToCrate(grid, tribe, v);
      return mutated;
    }

    if (v.goal === 'SMELT' && tribe.stockpile.ore >= 2) {
      tribe.stockpile.ore -= 2;
      v.carryingItem = 'iron';
      this.sendNpcToCrate(grid, tribe, v);
      return false;
    }

    v.goal = 'IDLE';
    v.state = 'IDLE';
    v.emote = null;
    return false;
  }

  private sendNpcToCrate(grid: GridSystem, tribe: TribeState, v: TribeVillager): void {
    const crate = this.findNearbyTile(grid, tribe.homeTile.x, tribe.homeTile.y, 16, (t) => {
      return t.tribeOwnerId === tribe.id && t.prop === 'crate';
    });
    v.goal = 'RETURN_CRATE';
    v.goalTile = crate ? { x: crate.x, y: crate.y } : { ...tribe.homeTile };
    v.targetX = (v.goalTile?.x ?? tribe.homeTile.x) + 0.5;
    v.targetY = (v.goalTile?.y ?? tribe.homeTile.y) + 0.5;
    v.state = 'MOVING';
    v.emote = null;
  }

  private findNearbyTile(
    grid: GridSystem,
    cx: number,
    cy: number,
    radius: number,
    pred: (tile: {
      x: number;
      y: number;
      terrain: string;
      structure: string;
      resource: string;
      prop: string;
      tribeOwnerId?: TribeId | null;
    }) => boolean
  ): { x: number; y: number } | null {
    let best: { x: number; y: number } | null = null;
    let bestDist = Infinity;
    for (let dy = -radius; dy <= radius; dy += 1) {
      for (let dx = -radius; dx <= radius; dx += 1) {
        const tx = cx + dx;
        const ty = cy + dy;
        const t = grid.getTile(tx, ty);
        if (t && pred(t)) {
          const d = dx * dx + dy * dy;
          if (d < bestDist) {
            bestDist = d;
            best = { x: tx, y: ty };
          }
        }
      }
    }
    return best;
  }

  public tickRegionalCaravans(grid: GridSystem, deltaTick: number): void {
    const speed = 0.2 * deltaTick;
    for (const c of this.regionalCaravans) {
      const dest = this.getTribe(c.toTribeId);
      if (!dest) continue;

      if (c.phase === 'TRADING') {
        c.waitTicks -= deltaTick;
        if (c.waitTicks <= 0) {
          if (c.cargo.item === 'bread') {
            dest.stockpile.bread += c.cargo.amount;
            dest.stockpile.coins = Math.max(0, dest.stockpile.coins - c.cargo.amount * 2);
          } else if (c.cargo.item === 'iron') {
            dest.stockpile.ironIngot += c.cargo.amount;
            dest.stockpile.coins = Math.max(0, dest.stockpile.coins - c.cargo.amount * 5);
          } else if (c.cargo.item === 'wood') {
            dest.stockpile.wood += c.cargo.amount;
            dest.stockpile.coins = Math.max(0, dest.stockpile.coins - c.cargo.amount);
          }

          let bestNext: TribeState | null = null;
          let bestItem: 'iron' | 'bread' | 'wood' = 'wood';
          let bestProfit = -Infinity;

          for (const candidate of this.tribes) {
            if (candidate.id === dest.id) continue;
            const dCost =
              Math.hypot(candidate.homeTile.x - dest.homeTile.x, candidate.homeTile.y - dest.homeTile.y) *
              0.08;
            if (dest.stockpile.ironIngot >= 3) {
              const profit = Math.max(2, 16 - candidate.stockpile.ironIngot) * 2.5 - dCost;
              if (profit > bestProfit) {
                bestProfit = profit;
                bestNext = candidate;
                bestItem = 'iron';
              }
            }
            if (dest.stockpile.bread >= 6) {
              const profit = Math.max(2, 26 - candidate.stockpile.bread) * 1.6 - dCost;
              if (profit > bestProfit) {
                bestProfit = profit;
                bestNext = candidate;
                bestItem = 'bread';
              }
            }
            if (dest.stockpile.wood >= 8) {
              const profit = Math.max(2, 32 - candidate.stockpile.wood) * 1.1 - dCost;
              if (profit > bestProfit) {
                bestProfit = profit;
                bestNext = candidate;
                bestItem = 'wood';
              }
            }
          }

          const fallbackRoute: Record<TribeId, TribeId> = {
            penempa: 'rimba',
            rimba: 'hilir',
            hilir: 'penempa',
          };
          c.fromTribeId = dest.id;
          c.toTribeId = bestNext ? bestNext.id : fallbackRoute[dest.id];
          if (bestItem === 'iron' && dest.stockpile.ironIngot >= 3) {
            dest.stockpile.ironIngot -= 3;
            c.cargo = { item: 'iron', amount: 3 };
          } else if (bestItem === 'bread' && dest.stockpile.bread >= 6) {
            dest.stockpile.bread -= 6;
            c.cargo = { item: 'bread', amount: 6 };
          } else if (dest.stockpile.wood >= 8) {
            dest.stockpile.wood -= 8;
            c.cargo = { item: 'wood', amount: 8 };
          } else {
            c.cargo = { item: 'wood', amount: 4 };
          }
          c.phase = 'TRAVELING';
        }
        continue;
      }

      const gx = dest.homeTile.x + 0.5;
      const gy = dest.homeTile.y + (dest.id === 'penempa' ? 1.5 : 2.5);
      const dx = gx - c.x;
      const dy = gy - c.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= 2.5) {
        c.phase = 'TRADING';
        c.waitTicks = 250;
        continue;
      }

      const underfoot = grid.getTile(Math.floor(c.x), Math.floor(c.y));
      const stepSpeed = underfoot?.structure === 'road_stone' ? speed * 1.35 : speed;
      let nx = c.x + (dx / dist) * Math.min(stepSpeed, dist);
      let ny = c.y + (dy / dist) * Math.min(stepSpeed, dist);
      const ahead = grid.getTile(Math.floor(nx), Math.floor(ny));
      if (ahead && ahead.terrain === 'water' && ahead.structure !== 'bridge_wood') {
        nx = c.x + (-dy / dist) * speed;
        ny = c.y + (dx / dist) * speed;
      }
      c.facing = nx >= c.x ? 'right' : 'left';
      c.x = nx;
      c.y = ny;
    }
  }

  public tickCouriers(
    grid: GridSystem,
    deltaTick: number,
    villageTarget: { x: number; y: number }
  ): { visited: boolean } {
    let visited = false;
    const speed = 0.24 * deltaTick;

    for (let i = this.tribeCouriers.length - 1; i >= 0; i--) {
      const c = this.tribeCouriers[i];
      const tribe = this.getTribe(c.fromTribeId);
      if (!tribe) {
        this.tribeCouriers.splice(i, 1);
        continue;
      }

      if (c.phase === 'VISITING') {
        c.waitTicks -= deltaTick;
        if (c.waitTicks <= 0) {
          c.phase = 'RETURNING';
        }
        continue;
      }

      const goalX = c.phase === 'TO_VILLAGE' ? villageTarget.x : tribe.homeTile.x + 0.5;
      const goalY = c.phase === 'TO_VILLAGE' ? villageTarget.y : tribe.homeTile.y + 3.5;
      const dx = goalX - c.x;
      const dy = goalY - c.y;
      const dist = Math.hypot(dx, dy);

      if (dist <= 1.5) {
        if (c.phase === 'TO_VILLAGE') {
          c.phase = 'VISITING';
          c.waitTicks = 150;
          visited = true;
        } else {
          this.tribeCouriers.splice(i, 1);
        }
        continue;
      }

      const underfoot = grid.getTile(Math.floor(c.x), Math.floor(c.y));
      const stepSpeed = underfoot?.structure === 'road_stone' ? speed * 1.35 : speed;
      let nx = c.x + (dx / dist) * Math.min(stepSpeed, dist);
      let ny = c.y + (dy / dist) * Math.min(stepSpeed, dist);
      const ahead = grid.getTile(Math.floor(nx), Math.floor(ny));
      if (ahead && ahead.terrain === 'water' && ahead.structure !== 'bridge_wood') {
        // Simple perpendicular nudge around unbridged water
        nx = c.x + (-dy / dist) * speed;
        ny = c.y + (dx / dist) * speed;
      }
      c.facing = nx >= c.x ? 'right' : 'left';
      c.x = nx;
      c.y = ny;
    }

    return { visited };
  }

  public getTribe(id: TribeId): TribeState | undefined {
    return this.tribes.find((t) => t.id === id);
  }

  public isAllied(id: TribeId): boolean {
    const t = this.getTribe(id);
    return (t?.reputation ?? 0) >= 60;
  }

  public checkDiscoveries(fog: FogOfWarSystem): TribeState[] {
    const newly: TribeState[] = [];
    for (const tribe of this.tribes) {
      if (!tribe.discovered && fog.isExplored(tribe.homeTile.x, tribe.homeTile.y)) {
        tribe.discovered = true;
        newly.push(tribe);
      }
    }
    return newly;
  }

  public onTreeChoppedNear(x: number, y: number): boolean {
    const rimba = this.getTribe('rimba');
    if (!rimba) return false;
    if (Math.hypot(x - rimba.homeTile.x, y - rimba.homeTile.y) <= 14) {
      rimba.reputation = Math.max(-100, rimba.reputation - 3);
      return true;
    }
    return false;
  }

  public advanceDay(dayCount: number, _worldSeed: number): void {
    this.activeRumor = null;
    for (const tribe of this.tribes) {
      const npcCount = this.tribeVillagers.filter((n) => n.tribeId === tribe.id).length;
      const foodEat = Math.max(1, Math.floor(npcCount / 2));
      tribe.stockpile.bread = Math.max(0, tribe.stockpile.bread - foodEat);

      if (tribe.stockpile.bread < npcCount * 2) {
        tribe.activeCondition = 'CROP_FAILURE';
      } else if (tribe.stockpile.wood < 15) {
        tribe.activeCondition = 'WOOD_SHORTAGE';
      } else if (tribe.stockpile.ironIngot > 15) {
        tribe.activeCondition = 'ORE_BOOM';
      } else if (dayCount % 12 === 0 && tribe.stockpile.bread >= npcCount * 3) {
        tribe.activeCondition = 'FESTIVAL';
      } else {
        tribe.activeCondition = 'NORMAL';
      }

      if (tribe.activeCondition !== 'NORMAL' && !this.activeRumor) {
        this.activeRumor = {
          tribeId: tribe.id,
          condition: tribe.activeCondition,
          conditionDaysLeft: 1,
        };
      }

      this.addExpansionProgress(tribe.id, 1);
      if (
        tribe.discovered &&
        this.tribeCouriers.length < 4 &&
        (dayCount % 2 === 0 || tribe.reputation >= 25) &&
        !this.tribeCouriers.some((c) => c.fromTribeId === tribe.id)
      ) {
        this.tribeCouriers.push({
          id: `courier_${this.courierCounter++}`,
          fromTribeId: tribe.id,
          x: tribe.homeTile.x + 0.5,
          y: tribe.homeTile.y + 3.5,
          phase: 'TO_VILLAGE',
          facing: 'left',
          waitTicks: 0,
        });
      }
    }
  }

  public sendTribute(
    tribeId: TribeId,
    stockpile: Stockpile,
    dayCount: number,
    hasCovenantHall = false
  ): boolean {
    const tribe = this.getTribe(tribeId);
    if (!tribe || !tribe.discovered || dayCount < tribe.tributeCooldownUntilDay) {
      return false;
    }

    let paid = false;
    if (tribeId === 'rimba') {
      if (stockpile.bread >= 10) {
        stockpile.bread -= 10;
        paid = true;
      } else if (stockpile.ironTool >= 1) {
        stockpile.ironTool -= 1;
        paid = true;
      }
    } else if (tribeId === 'penempa') {
      if (stockpile.ancientEmber >= 2) {
        stockpile.ancientEmber -= 2;
        paid = true;
      } else if (stockpile.bread >= 25) {
        stockpile.bread -= 25;
        paid = true;
      }
    } else if (tribeId === 'hilir') {
      if (stockpile.wood >= 12) {
        stockpile.wood -= 12;
        paid = true;
      } else if (stockpile.ironIngot >= 4) {
        stockpile.ironIngot -= 4;
        paid = true;
      }
    }

    if (!paid) return false;

    const baseGain = tribe.activeCondition === 'FESTIVAL' ? 23 : 15;
    const gain = hasCovenantHall ? baseGain * 2 : baseGain;
    tribe.reputation = Math.min(100, tribe.reputation + gain);
    tribe.tributeCooldownUntilDay = dayCount + 3;

    // Subtle industry vs forest conflict
    if (tribeId === 'penempa') {
      const rimba = this.getTribe('rimba');
      if (rimba) {
        rimba.reputation = Math.max(-100, rimba.reputation - 3);
      }
    }
    this.addExpansionProgress(tribeId, 2);
    return true;
  }

  public getTribeOffers(tribeId: TribeId, inflationRate = 1.0): TribeTradeOffer[] {
    const tribe = this.getTribe(tribeId);
    if (!tribe) return [];
    const penempaAlly = this.isAllied('penempa');
    const hilirCropFail = this.getTribe('hilir')?.activeCondition === 'CROP_FAILURE';
    const penempaOreBoom = this.getTribe('penempa')?.activeCondition === 'ORE_BOOM';
    const scaleCoin = (n: number): number => Math.max(1, Math.round(n * inflationRate));

    if (tribeId === 'rimba') {
      return [
        {
          id: 'rimba_wood_bread',
          giveResource: 'wood',
          giveAmount: 4,
          receiveResource: 'bread',
          receiveAmount: 4,
        },
        {
          id: 'rimba_coins_ember',
          giveResource: 'coins',
          giveAmount: scaleCoin(penempaAlly ? 11 : 14),
          receiveResource: 'ancientEmber',
          receiveAmount: 1,
        },
      ];
    }

    if (tribeId === 'penempa') {
      const ingotCoins = scaleCoin(Math.max(4, Math.round((penempaOreBoom ? 6 : 9) * (penempaAlly ? 0.75 : 1))));
      const offers: TribeTradeOffer[] = [
        {
          id: 'penempa_ore_ingot',
          giveResource: 'ore',
          giveAmount: penempaOreBoom ? 3 : 4,
          receiveResource: 'ironIngot',
          receiveAmount: 2,
        },
        {
          id: 'penempa_coins_tool',
          giveResource: 'coins',
          giveAmount: scaleCoin(penempaAlly ? 14 : 18),
          receiveResource: 'ironTool',
          receiveAmount: 1,
        },
        {
          id: 'penempa_coins_ingot',
          giveResource: 'coins',
          giveAmount: ingotCoins,
          receiveResource: 'ironIngot',
          receiveAmount: 1,
        },
      ];
      if (penempaAlly) {
        offers.push({
          id: 'penempa_ember_blueprint',
          giveResource: 'ancientEmber',
          giveAmount: 2,
          receiveResource: 'ancientBlueprint',
          receiveAmount: 1,
        });
      }
      return offers;
    }

    // hilir
    return [
      {
        id: 'hilir_wood_wheat',
        giveResource: 'wood',
        giveAmount: 4,
        receiveResource: 'wheat',
        receiveAmount: 5,
      },
      {
        id: 'hilir_bread_coins',
        giveResource: 'bread',
        giveAmount: 3,
        receiveResource: 'coins',
        receiveAmount: scaleCoin(hilirCropFail ? 18 : 9),
      },
    ];
  }

  public executeTribeTrade(
    tribeId: TribeId,
    offerId: string,
    stockpile: Stockpile,
    inflationRate = 1.0
  ): boolean {
    const tribe = this.getTribe(tribeId);
    if (!tribe || !tribe.discovered || tribe.reputation < 25) return false;
    const offer = this.getTribeOffers(tribeId, inflationRate).find((o) => o.id === offerId);
    if (!offer) return false;
    if (stockpile[offer.giveResource] < offer.giveAmount) return false;

    stockpile[offer.giveResource] -= offer.giveAmount;
    stockpile[offer.receiveResource] += offer.receiveAmount;
    this.addExpansionProgress(tribeId, 1);
    return true;
  }

  public exportTribes(): {
    tribes: TribeState[];
    tribeVillagers: TribeVillager[];
    tribeCouriers: TribeCourier[];
    regionalCaravans: RegionalCaravan[];
    activeRumor: ActiveRumor | null;
  } {
    return {
      tribes: this.tribes.map((t) => ({
        ...t,
        homeTile: { ...t.homeTile },
        pendingBuilds: t.pendingBuilds.map((b) => ({ ...b })),
        stockpile: { ...t.stockpile },
      })),
      tribeVillagers: this.tribeVillagers.map((v) => ({
        ...v,
        bedTile: v.bedTile ? { ...v.bedTile } : null,
      })),
      tribeCouriers: this.tribeCouriers.map((c) => ({ ...c })),
      regionalCaravans: this.regionalCaravans.map((c) => ({ ...c, cargo: { ...c.cargo } })),
      activeRumor: this.activeRumor ? { ...this.activeRumor } : null,
    };
  }

  public importTribes(
    worldSeed: number,
    grid: GridSystem,
    savedTribes?: readonly TribeState[],
    savedNpcs?: readonly TribeVillager[],
    savedRumor?: ActiveRumor | null,
    savedCouriers?: readonly TribeCourier[],
    savedCaravans?: readonly RegionalCaravan[]
  ): void {
    this.reset(worldSeed);
    if (savedTribes && savedTribes.length > 0) {
      for (const st of savedTribes) {
        const target = this.getTribe(st.id);
        if (target) {
          target.discovered = st.discovered;
          target.reputation = st.reputation;
          target.tributeCooldownUntilDay = st.tributeCooldownUntilDay;
          target.activeCondition = st.activeCondition;
          target.expansionLevel = st.expansionLevel ?? 1;
          target.expansionProgress = st.expansionProgress ?? 0;
          target.pendingBuilds = st.pendingBuilds ? st.pendingBuilds.map((b) => ({ ...b })) : [];
          if (st.stockpile) {
            target.stockpile = { ...st.stockpile };
          }
        }
      }
    }
    if (savedNpcs && savedNpcs.length > 0) {
      this.tribeVillagers = savedNpcs.map((v) => ({
        ...v,
        ageDays: v.ageDays ?? 24 * 48,
        health: v.health ?? 100,
        isSick: v.isSick ?? false,
        sickTicksRemaining: v.sickTicksRemaining ?? 0,
        lifeStage: v.lifeStage ?? 'ADULT',
        bedTile: v.bedTile ? { ...v.bedTile } : null,
      }));
      this.npcCounter = this.tribeVillagers.length + 1;
    } else {
      this.initializeSettlements(grid);
    }
    this.tribeCouriers = savedCouriers ? savedCouriers.map((c) => ({ ...c })) : [];
    this.courierCounter = this.tribeCouriers.length + 1;
    if (savedCaravans && savedCaravans.length > 0) {
      this.regionalCaravans = savedCaravans.map((c) => ({ ...c, cargo: { ...c.cargo } }));
    } else {
      this.spawnInitialCaravans();
    }
    this.activeRumor = savedRumor ? { ...savedRumor } : null;
  }

  public tickDailyDemographics(
    grid: GridSystem,
    dayCount: number,
    stats: DemographicStats,
    addLog: (kind: WorldLogKind, text: string) => void
  ): boolean {
    const DAYS_PER_YEAR = 48;
    const toRemove = new Set<string>();
    let gridMutated = false;

    for (const v of this.tribeVillagers) {
      v.ageDays += 1;
      if (v.ageDays < 12 * DAYS_PER_YEAR) v.lifeStage = 'CHILD';
      else if (v.ageDays >= 55 * DAYS_PER_YEAR) v.lifeStage = 'ELDER';
      else v.lifeStage = 'ADULT';

      const tribe = this.getTribe(v.tribeId);
      if (!tribe) continue;

      if (tribe.stockpile.bread <= 0) {
        v.health = Math.max(0, v.health - 24);
        if (v.health <= 0) {
          toRemove.add(v.id);
          stats.deathsStarvation++;
          if (this.placeTribeGravestone(grid, v)) gridMutated = true;
          addLog('death', `${v.name} (${tribe.name}) meninggal karena kelaparan.`);
          continue;
        }
      } else if (v.isSick) {
        v.health = Math.max(0, v.health - 12);
        v.sickTicksRemaining -= 240;
        if (v.sickTicksRemaining <= 0) v.isSick = false;
        if (v.health <= 0) {
          toRemove.add(v.id);
          stats.deathsPlague++;
          if (this.placeTribeGravestone(grid, v)) gridMutated = true;
          addLog('death', `${v.name} (${tribe.name}) meninggal karena wabah.`);
          continue;
        }
      } else {
        v.health = Math.min(100, v.health + 10);
      }

      if (v.ageDays > 60 * DAYS_PER_YEAR) {
        const roll = ((dayCount * 19 + v.ageDays + v.name.length) % 100) / 100;
        if (roll < 0.04) {
          toRemove.add(v.id);
          stats.deathsOldAge++;
          if (this.placeTribeGravestone(grid, v)) gridMutated = true;
          addLog('death', `${v.name} (${tribe.name}) meninggal karena usia tua.`);
        }
      }
    }

    if (toRemove.size > 0) {
      this.tribeVillagers = this.tribeVillagers.filter((v) => !toRemove.has(v.id));
      for (const survivor of this.tribeVillagers) {
        if (survivor.spouseId && toRemove.has(survivor.spouseId)) {
          survivor.spouseId = null;
        }
      }
    }

    // Per-tribe births & plague (soft cap 50 per tribe = 150 total)
    for (const tribe of this.tribes) {
      const members = this.tribeVillagers.filter((v) => v.tribeId === tribe.id);
      if (members.length > 25 && tribe.stockpile.bread < members.length) {
        if ((dayCount + tribe.id.length) % 5 === 0 && members.length > 0) {
          const target = members[dayCount % members.length];
          if (!target.isSick) {
            target.isSick = true;
            target.sickTicksRemaining = 720;
            addLog('plague', `Wabah kepadatan muncul di ${tribe.name}!`);
          }
        }
      }
      if (members.length < 50 && tribe.stockpile.bread >= Math.max(10, members.length * 2)) {
        // Tribe marriages
        const adults = members.filter((m) => m.lifeStage === 'ADULT' && !m.spouseId);
        if (adults.length >= 2 && (dayCount + tribe.id.length) % 2 === 0) {
          adults[0].spouseId = adults[1].id;
          adults[1].spouseId = adults[0].id;
          stats.totalMarriages = (stats.totalMarriages ?? 0) + 1;
          addLog(
            'marriage',
            `Pernikahan di ${tribe.name}: ${adults[0].name} & ${adults[1].name} menikah!`
          );
        }

        const marriedPairs = members.filter((m) => Boolean(m.spouseId)).length / 2;
        const birthInterval = marriedPairs >= 1 ? 2 : 4;
        if (dayCount % birthInterval === 0) {
          const idx = this.npcCounter++;
          const names = TRIBE_NAMES[tribe.id];
          const childName = names[idx % names.length];
          this.tribeVillagers.push({
            id: `tnpc_${tribe.id}_${idx}`,
            tribeId: tribe.id,
            name: childName,
            x: tribe.homeTile.x + 0.5,
            y: tribe.homeTile.y + 2.5,
            targetX: tribe.homeTile.x + 0.5,
            targetY: tribe.homeTile.y + 3.5,
            state: 'IDLE',
            facing: 'right',
            bedTile: { ...tribe.homeTile },
            ageDays: 0,
            health: 100,
            isSick: false,
            sickTicksRemaining: 0,
            lifeStage: 'CHILD',
            spouseId: null,
            workTicks: 0,
          });
          stats.totalBirths++;
        }
      }

      // Autonomous Tribe City Growth based on real economy
      if (tribe.expansionLevel < 4 && tribe.stockpile.wood >= 28 && tribe.stockpile.coins >= 40) {
        tribe.stockpile.wood -= 15;
        tribe.stockpile.coins -= 25;
        this.addExpansionProgress(tribe.id, 5);
        addLog('build', `${tribe.cityName ?? tribe.name} berkembang ke Tingkat ${tribe.expansionLevel}!`);
      }
    }
    return gridMutated;
  }

  private placeTribeGravestone(grid: GridSystem, v: TribeVillager): boolean {
    const tx = Math.floor(v.x);
    const ty = Math.floor(v.y);
    const tile = grid.getTile(tx, ty);
    if (tile && tile.terrain !== 'water' && tile.prop === 'none' && tile.structure !== 'wall_wood') {
      grid.setProp(tx, ty, 'gravestone');
      return true;
    }
    return false;
  }
}
