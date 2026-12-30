import type { FogOfWarSystem } from './FogOfWarSystem';
import type { GridSystem } from './GridSystem';
import type { InfluenceMapSystem } from './ai/InfluenceMapSystem';
import type { TaskManager } from './TaskManager';
import type {
  MerchantPhase,
  OutpostInfo,
  RoomInfo,
  Stockpile,
  TierStatus,
  ToolMode,
  TradeOffer,
  TribeId,
  TribeState,
  VillagerEntity,
  WorldLogKind,
} from './types';

export interface MayorContext {
  readonly grid: GridSystem;
  readonly fogSystem: FogOfWarSystem;
  readonly influenceSystem: InfluenceMapSystem;
  readonly taskManager: TaskManager;
  readonly stockpile: Stockpile;
  readonly villagers: readonly VillagerEntity[];
  readonly rooms: readonly RoomInfo[];
  readonly tierStatus: TierStatus;
  readonly outposts: readonly OutpostInfo[];
  readonly merchantPhase: MerchantPhase;
  readonly tradeOffers: readonly TradeOffer[];
  readonly tribes: readonly TribeState[];
  readonly dayCount: number;
  readonly queueTool: (mode: ToolMode, x: number, y: number) => boolean;
  readonly upgradeTier: () => boolean;
  readonly executeTrade: (offerId: string) => boolean;
  readonly sendTribute: (tribeId: TribeId) => boolean;
  readonly addWorldLog: (kind: WorldLogKind, text: string) => void;
}

export class AutonomousMayorSystem {
  private lastHouseBuildDay = -5;
  private lastLogTreeDay = -5;

  public reset(): void {
    this.lastHouseBuildDay = -5;
    this.lastLogTreeDay = -5;
  }

  public tick(ctx: MayorContext): void {
    // 1. Tier Upgrade check
    if (ctx.tierStatus.canUpgrade) {
      const next = ctx.tierStatus.nextTier;
      if (ctx.upgradeTier() && next) {
        ctx.addWorldLog('build', `Desa naik ke Tingkat ${next} secara otonom!`);
      }
    }

    // 2. Trade & Diplomacy
    this.handleTradeAndDiplomacy(ctx);

    // 3. Scan loaded village chunks within full build radius (±50 around 30,30)
    let bedCount = 0;
    let farmlandCount = 0;
    let ovenCount = 0;
    let smelterCount = 0;
    let anvilCount = 0;
    let watchtowerCount = 0;
    let blastFurnaceCount = 0;
    let watermillCount = 0;
    let covenantHallCount = 0;
    let localTrees = 0;
    let localOre = 0;

    for (const chunk of ctx.grid.chunkSystem.getLoadedChunks()) {
      for (const t of chunk.cells) {
        if (t.tribeOwnerId) continue;
        const dx = t.x - 30;
        const dy = t.y - 30;
        if (Math.abs(dx) > 50 || Math.abs(dy) > 50) continue;
        if (t.prop === 'bed') bedCount++;
        if (t.prop === 'oven') ovenCount++;
        if (t.prop === 'smelter') smelterCount++;
        if (t.prop === 'anvil') anvilCount++;
        if (t.prop === 'watchtower') watchtowerCount++;
        if (t.prop === 'blast_furnace') blastFurnaceCount++;
        if (t.prop === 'watermill') watermillCount++;
        if (t.prop === 'covenant_hall') covenantHallCount++;
        if (t.structure === 'farmland') farmlandCount++;
        if (dx * dx + dy * dy <= 625) {
          if (t.resource === 'tree_large' || t.resource === 'tree_small') localTrees++;
          if (t.resource === 'ore_deposit') localOre++;
        }
      }
    }

    // 4. Adaptive Reforestation
    if (localTrees < 15 && ctx.stockpile.wood >= 4) {
      let activePlantTree = 0;
      for (const task of ctx.taskManager.getAllTasks()) {
        if (task.type === 'plant_tree') activePlantTree++;
      }
      if (activePlantTree < 3) {
        let queued = 0;
        for (let attempt = 0; attempt < 36 && queued < 3; attempt++) {
          const angle = ((ctx.dayCount * 17 + attempt * 43) % 360) * (Math.PI / 180);
          const dist = 11 + (attempt % 13);
          const tx = Math.round(30 + Math.cos(angle) * dist);
          const ty = Math.round(30 + Math.sin(angle) * dist);
          const tile = ctx.grid.getTile(tx, ty);
          if (
            tile &&
            tile.terrain === 'grass' &&
            tile.structure === 'none' &&
            tile.resource === 'none' &&
            tile.prop === 'none' &&
            !tile.tribeOwnerId &&
            ctx.fogSystem.isExplored(tx, ty)
          ) {
            if (ctx.taskManager.enqueueTask('plant_tree', tx, ty)) {
              queued++;
            }
          }
        }
        if (queued > 0 && ctx.dayCount - this.lastLogTreeDay >= 3) {
          ctx.addWorldLog('build', 'Warga menanam ulang bibit pohon di sekitar desa.');
          this.lastLogTreeDay = ctx.dayCount;
        }
      }
    }

    // 4b. Furnish any existing house floors that lack beds, crates, or flower pots
    this.furnishExistingHouses(ctx);

    // 5. Housing expansion (6x5 cottage: 17 walls*2 + 1 door*2 + 12 floors*1 + 1 torch*1 = 49 wood, plus 6 wood reserve for beds = 55 wood)
    let pendingHouseWalls = 0;
    let pendingBeds = 0;
    for (const task of ctx.taskManager.getAllTasks()) {
      if (task.type === 'build_wall' || task.type === 'build_door') pendingHouseWalls++;
      else if (task.type === 'build_bed') pendingBeds++;
    }
    if (
      pendingHouseWalls === 0 &&
      bedCount + pendingBeds <= ctx.villagers.length + 1 &&
      ctx.stockpile.wood >= 55 &&
      ctx.dayCount - this.lastHouseBuildDay >= 1
    ) {
      if (this.tryPlanHouse(ctx)) {
        this.lastHouseBuildDay = ctx.dayCount;
        ctx.addWorldLog('build', 'Desa membangun rumah baru lengkap dengan kasur & perabot.');
      }
    }

    // 6. Farmland expansion using Influence Zoning
    if (farmlandCount < ctx.villagers.length * 3) {
      const candidates: { x: number; y: number; score: number }[] = [];
      for (let y = 16; y <= 32; y++) {
        for (let x = 16; x <= 40; x++) {
          const tile = ctx.grid.getTile(x, y);
          if (
            tile &&
            tile.terrain === 'grass' &&
            tile.structure === 'none' &&
            tile.resource === 'none' &&
            tile.prop === 'none' &&
            ctx.fogSystem.isExplored(x, y)
          ) {
            candidates.push({ x, y, score: ctx.influenceSystem.scoreFarmlandSite(ctx.grid, x, y) });
          }
        }
      }
      candidates.sort((a, b) => b.score - a.score);
      let added = 0;
      for (const c of candidates) {
        if (added >= 3) break;
        if (ctx.queueTool('farm_plot', c.x, c.y)) added++;
      }
    }

    // 6b. Desire Paths Auto-Paving (only pave if cardinally adjacent to an existing road/door so roads never look scattered!)
    if (ctx.stockpile.ore >= 6) {
      const hotspots = ctx.influenceSystem.getHighTrafficTiles(48, 4);
      for (const spot of hotspots) {
        if (spot.x >= 34 && spot.y >= 33 && spot.y <= 35) continue;
        const tile = ctx.grid.getTile(spot.x, spot.y);
        if (
          tile &&
          tile.terrain !== 'water' &&
          tile.structure === 'none' &&
          tile.resource === 'none' &&
          tile.prop === 'none' &&
          !tile.tribeOwnerId &&
          ctx.fogSystem.isExplored(spot.x, spot.y)
        ) {
          const adjConnected =
            ctx.grid.getTile(spot.x + 1, spot.y)?.structure === 'road_stone' ||
            ctx.grid.getTile(spot.x - 1, spot.y)?.structure === 'road_stone' ||
            ctx.grid.getTile(spot.x, spot.y + 1)?.structure === 'road_stone' ||
            ctx.grid.getTile(spot.x, spot.y - 1)?.structure === 'road_stone' ||
            ctx.grid.getTile(spot.x, spot.y - 1)?.structure === 'door_wood';
          if (adjConnected) {
            ctx.queueTool('build_road', spot.x, spot.y);
            break;
          }
        }
      }
    }

    let activeWatchtowerTasks = 0;
    let activeOvenTasks = 0;
    let activeSmelterTasks = 0;
    let activeAnvilTasks = 0;
    let activeBlastTasks = 0;
    let activeWatermillTasks = 0;
    let activeCovenantTasks = 0;
    for (const task of ctx.taskManager.getAllTasks()) {
      if (task.type === 'build_watchtower') activeWatchtowerTasks++;
      else if (task.type === 'build_oven') activeOvenTasks++;
      else if (task.type === 'build_smelter') activeSmelterTasks++;
      else if (task.type === 'build_anvil') activeAnvilTasks++;
      else if (task.type === 'build_blast_furnace') activeBlastTasks++;
      else if (task.type === 'build_watermill') activeWatermillTasks++;
      else if (task.type === 'build_covenant_hall') activeCovenantTasks++;
    }

    // 7. Industry & Pinnacle buildings (strictly check pending tasks so we never spam!)
    if (ovenCount === 0 && activeOvenTasks === 0 && ctx.stockpile.wood >= 2 && ctx.stockpile.ore >= 1) {
      this.placeNearVillage(ctx, 'build_oven', 32, 28, 6);
    }
    if (ctx.tierStatus.tier >= 2) {
      if (smelterCount === 0 && activeSmelterTasks === 0 && ctx.stockpile.wood >= 3 && ctx.stockpile.ore >= 3) {
        this.placeNearVillage(ctx, 'build_smelter', 36, 29, 8);
      }
      if (anvilCount === 0 && activeAnvilTasks === 0 && ctx.stockpile.wood >= 2 && ctx.stockpile.ironIngot >= 2) {
        this.placeNearVillage(ctx, 'build_anvil', 37, 29, 8);
      }
    }
    if (watchtowerCount === 0 && activeWatchtowerTasks === 0 && ctx.stockpile.wood >= 4 && ctx.stockpile.ore >= 2) {
      this.placeNearVillage(ctx, 'build_watchtower', 20, 30, 8);
    }
    if (
      blastFurnaceCount === 0 &&
      activeBlastTasks === 0 &&
      ctx.stockpile.ancientBlueprint >= 1 &&
      ctx.stockpile.wood >= 6 &&
      ctx.stockpile.ore >= 6 &&
      ctx.stockpile.ironIngot >= 3
    ) {
      this.placeNearVillage(ctx, 'build_blast_furnace', 38, 27, 10);
    }
    if (
      watermillCount === 0 &&
      activeWatermillTasks === 0 &&
      ctx.stockpile.ancientBlueprint >= 1 &&
      ctx.stockpile.wood >= 6 &&
      ctx.stockpile.ore >= 4 &&
      ctx.stockpile.ironIngot >= 2
    ) {
      this.tryPlaceWatermill(ctx);
    }
    if (
      covenantHallCount === 0 &&
      activeCovenantTasks === 0 &&
      ctx.tierStatus.tier >= 5 &&
      ctx.stockpile.ancientBlueprint >= 2 &&
      ctx.stockpile.ancientEmber >= 2 &&
      ctx.stockpile.wood >= 12 &&
      ctx.stockpile.ore >= 8 &&
      ctx.stockpile.ironIngot >= 4
    ) {
      this.placeNearVillage(ctx, 'build_covenant_hall', 29, 40, 12);
    }

    // 7b. Map-wide autonomous gathering (trees, ore, cinder, berries, ruins across loaded chunks!)
    this.planMapWideGathering(ctx);

    // 7c. Inter-city stone roads & bridges connecting our settlement to the 3 neighbor cities
    this.planInterCityHighways(ctx);

    // 8. Outpost expansion in Zona 2-3
    if (
      ctx.outposts.length < 12 &&
      ctx.stockpile.wood >= 6 &&
      ctx.stockpile.ore >= 4 &&
      ctx.stockpile.ironIngot >= 1
    ) {
      this.tryPlanOutpost(ctx);
    }
  }

  private handleTradeAndDiplomacy(ctx: MayorContext): void {
    if (ctx.merchantPhase === 'PARKED') {
      for (const offer of ctx.tradeOffers) {
        if (offer.specialAction) continue;
        if (offer.receiveResource === 'coins') {
          const surplusThreshold =
            offer.giveResource === 'wood'
              ? 18
              : offer.giveResource === 'bread'
                ? ctx.villagers.length * 3
                : offer.giveResource === 'ore'
                  ? 10
                  : 6;
          if (ctx.stockpile[offer.giveResource] >= surplusThreshold + offer.giveAmount) {
            ctx.executeTrade(offer.id);
            break;
          }
        } else if (offer.giveResource === 'coins' && ctx.stockpile.coins >= offer.giveAmount) {
          const isFoodShort =
            (offer.receiveResource === 'bread' || offer.receiveResource === 'wheat') &&
            ctx.stockpile.bread < ctx.villagers.length * 2;
          const isWoodShort = offer.receiveResource === 'wood' && ctx.stockpile.wood < 16;
          const isOreShort = offer.receiveResource === 'ore' && ctx.stockpile.ore < 6;
          const isToolNeed = offer.receiveResource === 'ironTool' && ctx.stockpile.ironTool === 0;
          if (isFoodShort || isWoodShort || isOreShort || isToolNeed) {
            ctx.executeTrade(offer.id);
            break;
          }
        }
      }
    }

    // Send tribute if abundant surplus
    if (ctx.stockpile.bread >= 24 && ctx.stockpile.wood >= 36 && ctx.stockpile.ironIngot >= 4) {
      for (const tribe of ctx.tribes) {
        if (
          tribe.discovered &&
          tribe.reputation < 60 &&
          ctx.dayCount >= tribe.tributeCooldownUntilDay
        ) {
          if (ctx.sendTribute(tribe.id)) {
            ctx.addWorldLog('diplomacy', `Desa mengirim upeti ke ${tribe.name}.`);
            break;
          }
        }
      }
    }
  }

  private furnishExistingHouses(ctx: MayorContext): void {
    if (ctx.stockpile.wood < 1) return;
    const tasks = ctx.taskManager.getAllTasks();
    let queued = 0;

    for (const chunk of ctx.grid.chunkSystem.getLoadedChunks()) {
      if (queued >= 2) break;
      for (const t of chunk.cells) {
        if (queued >= 2) break;
        const x = t.x;
        const y = t.y;
        if (Math.abs(x - 30) > 50 || Math.abs(y - 30) > 50) continue;
        // Never overwrite or clutter the starter main house
        if (x >= 24 && x <= 33 && y >= 27 && y <= 33) continue;
        if (t.tribeOwnerId || t.structure !== 'floor_wood' || t.prop !== 'none') continue;

        // Place furniture neatly against a wall only, keeping central aisle & doors clear
        const touchesWall =
          ctx.grid.getTile(x, y - 1)?.structure === 'wall_wood' ||
          ctx.grid.getTile(x - 1, y)?.structure === 'wall_wood' ||
          ctx.grid.getTile(x + 1, y)?.structure === 'wall_wood';
        if (!touchesWall) continue;

        const nearDoor =
          ctx.grid.getTile(x, y + 1)?.structure === 'door_wood' ||
          ctx.grid.getTile(x, y - 1)?.structure === 'door_wood' ||
          ctx.grid.getTile(x + 1, y)?.structure === 'door_wood' ||
          ctx.grid.getTile(x - 1, y)?.structure === 'door_wood';
        if (nearDoor) continue;

        let nearbyBeds = 0;
        let nearbyCrates = 0;
        let nearbyPots = 0;
        for (let dy = -3; dy <= 3; dy++) {
          for (let dx = -3; dx <= 3; dx++) {
            const nt = ctx.grid.getTile(x + dx, y + dy);
            if (!nt) continue;
            if (nt.prop === 'bed') nearbyBeds++;
            if (nt.prop === 'crate') nearbyCrates++;
            if (nt.prop === 'flower_pot') nearbyPots++;
          }
        }
        // Also count queued furniture tasks in radius 3 so we never double-queue!
        for (const task of tasks) {
          if (Math.abs(task.targetX - x) <= 3 && Math.abs(task.targetY - y) <= 3) {
            if (task.type === 'build_bed') nearbyBeds++;
            else if (task.type === 'build_crate') nearbyCrates++;
            else if (task.type === 'build_flower_pot') nearbyPots++;
          }
        }

        if (nearbyBeds < 2 && ctx.stockpile.wood >= 3) {
          if (ctx.queueTool('build_bed', x, y)) queued++;
        } else if (nearbyCrates === 0 && ctx.stockpile.wood >= 2) {
          if (ctx.queueTool('build_crate', x, y)) queued++;
        } else if (nearbyPots === 0 && ctx.stockpile.wood >= 1) {
          if (ctx.queueTool('build_flower_pot', x, y)) queued++;
        }
      }
    }
  }

  private tryPlanHouse(ctx: MayorContext): boolean {
    const W = 6;
    const H = 5;
    let bestSite: { x: number; y: number; score: number } | null = null;
    for (let r = 10; r <= 44; r += 3) {
      for (let angleIdx = 0; angleIdx < 16; angleIdx++) {
        const angle = (angleIdx / 16) * Math.PI * 2;
        const bx = Math.round(30 + Math.cos(angle) * r);
        const by = Math.round(30 + Math.sin(angle) * r);
        if (this.isFlatBuildableRect(ctx, bx, by, W, H)) {
          const s = ctx.influenceSystem.scoreResidentialSite(ctx.grid, bx, by);
          if (!bestSite || s > bestSite.score) {
            bestSite = { x: bx, y: by, score: s };
          }
        }
      }
      if (bestSite) break;
    }
    if (!bestSite) return false;
    const { x: bx, y: by } = bestSite;

    // Queue perimeter walls & door FIRST (guaranteed enclosure), then interior floor, then entrance torch
    for (let dy = 0; dy < H; dy++) {
      for (let dx = 0; dx < W; dx++) {
        const isBorder = dx === 0 || dx === W - 1 || dy === 0 || dy === H - 1;
        if (!isBorder) continue;
        const tx = bx + dx;
        const ty = by + dy;
        const isDoor = dy === H - 1 && dx === 2;
        ctx.queueTool(isDoor ? 'build_door' : 'build_wall', tx, ty);
      }
    }
    for (let dy = 1; dy < H - 1; dy++) {
      for (let dx = 1; dx < W - 1; dx++) {
        ctx.queueTool('build_floor', bx + dx, by + dy);
      }
    }
    ctx.queueTool('build_torch', bx + 1, by + H);
    return true;
  }

  private isFlatBuildableRect(ctx: MayorContext, bx: number, by: number, w: number, h: number): boolean {
    // Enforce a strict 2-tile clear buffer around the entire house so it never fuses into other structures
    for (let dy = -2; dy <= h + 1; dy++) {
      for (let dx = -2; dx <= w + 1; dx++) {
        const tx = bx + dx;
        const ty = by + dy;
        // Keep merchant road & parking corridor clear
        if (tx >= 34 && ty >= 33 && ty <= 35) return false;
        if (!ctx.fogSystem.isExplored(tx, ty)) return false;
        const tile = ctx.grid.getTile(tx, ty);
        if (!tile || tile.terrain !== 'grass' || tile.tribeOwnerId) return false;
        if (tile.structure !== 'none' || tile.resource !== 'none' || tile.prop !== 'none') {
          return false;
        }
      }
    }
    return true;
  }

  private placeNearVillage(
    ctx: MayorContext,
    tool: ToolMode,
    cx: number,
    cy: number,
    radius: number
  ): boolean {
    for (let r = 0; r <= radius; r++) {
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          const tx = cx + dx;
          const ty = cy + dy;
          if (!ctx.fogSystem.isExplored(tx, ty)) continue;
          const t = ctx.grid.getTile(tx, ty);
          if (
            t &&
            t.terrain !== 'water' &&
            t.prop === 'none' &&
            t.resource === 'none' &&
            t.structure !== 'wall_wood' &&
            t.structure !== 'door_wood' &&
            !t.tribeOwnerId
          ) {
            if (ctx.queueTool(tool, tx, ty)) return true;
          }
        }
      }
    }
    return false;
  }

  private tryPlaceWatermill(ctx: MayorContext): boolean {
    for (const chunk of ctx.grid.chunkSystem.getLoadedChunks()) {
      for (const cell of chunk.cells) {
        if (cell.terrain === 'water' || cell.prop !== 'none' || cell.resource !== 'none') continue;
        if (!ctx.fogSystem.isExplored(cell.x, cell.y)) continue;
        const adjWater =
          ctx.grid.getTile(cell.x + 1, cell.y)?.terrain === 'water' ||
          ctx.grid.getTile(cell.x - 1, cell.y)?.terrain === 'water' ||
          ctx.grid.getTile(cell.x, cell.y + 1)?.terrain === 'water' ||
          ctx.grid.getTile(cell.x, cell.y - 1)?.terrain === 'water';
        if (adjWater && ctx.queueTool('build_watermill', cell.x, cell.y)) {
          ctx.addWorldLog('build', 'Kincir Air mulai dibangun di tepi sungai.');
          return true;
        }
      }
    }
    return false;
  }

  private planMapWideGathering(ctx: MayorContext): void {
    let gatherActive = 0;
    for (const t of ctx.taskManager.getAllTasks()) {
      if (t.category === 'gather') gatherActive++;
    }
    if (gatherActive >= 6) return;

    const candidates: { x: number; y: number; dist: number; kind: 'ruin' | 'cinder' | 'ore' | 'berry' | 'tree' }[] = [];
    for (const chunk of ctx.grid.chunkSystem.getLoadedChunks()) {
      for (const cell of chunk.cells) {
        if (cell.tribeOwnerId) continue;
        if (
          cell.resource !== 'ancient_ruin' &&
          cell.resource !== 'cinder_deposit' &&
          cell.resource !== 'ore_deposit' &&
          cell.resource !== 'berry_bush' &&
          cell.resource !== 'tree_large' &&
          cell.resource !== 'tree_small'
        ) {
          continue;
        }
        const dist = Math.hypot(cell.x - 30, cell.y - 30);
        if (dist > 110) continue;
        const kind =
          cell.resource === 'ancient_ruin'
            ? 'ruin'
            : cell.resource === 'cinder_deposit'
              ? 'cinder'
              : cell.resource === 'ore_deposit'
                ? 'ore'
                : cell.resource === 'berry_bush'
                  ? 'berry'
                  : 'tree';
        candidates.push({ x: cell.x, y: cell.y, dist, kind });
      }
    }

    // Prioritize ruins, cinder, ore, berries, and varied trees (not always the closest 1-tile spot)
    candidates.sort((a, b) => {
      const weight = (k: typeof a.kind) =>
        k === 'ruin' ? -40 : k === 'cinder' ? -30 : k === 'ore' ? -18 : k === 'berry' ? -12 : 0;
      return a.dist + weight(a.kind) - (b.dist + weight(b.kind));
    });

    let added = 0;
    for (const c of candidates) {
      if (added >= 3) break;
      if (c.kind === 'tree' && ctx.stockpile.wood > 45) continue;
      if (c.kind === 'ore' && ctx.stockpile.ore > 30) continue;
      if (ctx.queueTool('gather', c.x, c.y)) {
        added++;
      }
    }
  }

  private planInterCityHighways(ctx: MayorContext): void {
    if (ctx.stockpile.wood < 30 || ctx.stockpile.ore < 8) return;
    if (ctx.tribes.length === 0) return;

    const targetTribe = ctx.tribes[ctx.dayCount % ctx.tribes.length];
    const sx = 29;
    const sy = 36;
    const tx = targetTribe.homeTile.x;
    const ty = targetTribe.homeTile.y;

    // Purely orthogonal L-shaped highway (X first, then Y) so every road_stone connects cardinally!
    const stepX = tx >= sx ? 1 : -1;
    for (let x = sx; x !== tx; x += stepX) {
      if (x >= 34 && sy >= 33 && sy <= 35) continue;
      const tile = ctx.grid.getTile(x, sy);
      if (!tile || tile.tribeOwnerId) continue;
      if (tile.structure === 'road_stone' || tile.structure === 'bridge_wood') continue;
      if (tile.terrain === 'water' && tile.structure === 'none' && ctx.stockpile.wood >= 2) {
        ctx.queueTool('build_bridge', x, sy);
        return;
      } else if (
        tile.terrain !== 'water' &&
        tile.structure === 'none' &&
        tile.prop === 'none' &&
        tile.resource === 'none' &&
        ctx.stockpile.ore >= 1
      ) {
        ctx.queueTool('build_road', x, sy);
        return;
      }
    }

    const stepY = ty >= sy ? 1 : -1;
    for (let y = sy; y !== ty; y += stepY) {
      if (Math.abs(y - ty) <= 5) break;
      if (tx >= 34 && y >= 33 && y <= 35) continue;
      const tile = ctx.grid.getTile(tx, y);
      if (!tile || tile.tribeOwnerId) continue;
      if (tile.structure === 'road_stone' || tile.structure === 'bridge_wood') continue;
      if (tile.terrain === 'water' && tile.structure === 'none' && ctx.stockpile.wood >= 2) {
        ctx.queueTool('build_bridge', tx, y);
        return;
      } else if (
        tile.terrain !== 'water' &&
        tile.structure === 'none' &&
        tile.prop === 'none' &&
        tile.resource === 'none' &&
        ctx.stockpile.ore >= 1
      ) {
        ctx.queueTool('build_road', tx, y);
        return;
      }
    }
  }

  private tryPlanOutpost(ctx: MayorContext): void {
    for (const chunk of ctx.grid.chunkSystem.getLoadedChunks()) {
      for (const cell of chunk.cells) {
        if (cell.resource !== 'ore_deposit' && cell.resource !== 'cinder_deposit') continue;
        if (!ctx.fogSystem.isExplored(cell.x, cell.y)) continue;
        const dist = Math.hypot(cell.x - 30, cell.y - 30);
        if (dist < 30 || dist > 70) continue;
        const spot = ctx.grid.getTile(cell.x + 1, cell.y);
        if (
          spot &&
          spot.terrain !== 'water' &&
          spot.prop === 'none' &&
          spot.resource === 'none' &&
          !spot.tribeOwnerId &&
          ctx.fogSystem.isExplored(spot.x, spot.y)
        ) {
          if (ctx.queueTool('build_outpost', spot.x, spot.y)) {
            ctx.addWorldLog('build', `Pos Terdepan baru didirikan di (${spot.x}, ${spot.y}).`);
            return;
          }
        }
      }
    }
  }
}
