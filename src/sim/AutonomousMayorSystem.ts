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

    // 3. Scan local village area (8..54) once per mayor tick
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

    for (let y = 5; y <= 55; y++) {
      for (let x = 5; x <= 55; x++) {
        const t = ctx.grid.getTile(x, y);
        if (!t) continue;
        if (t.tribeOwnerId) continue;
        if (t.prop === 'bed') bedCount++;
        if (t.prop === 'oven') ovenCount++;
        if (t.prop === 'smelter') smelterCount++;
        if (t.prop === 'anvil') anvilCount++;
        if (t.prop === 'watchtower') watchtowerCount++;
        if (t.prop === 'blast_furnace') blastFurnaceCount++;
        if (t.prop === 'watermill') watermillCount++;
        if (t.prop === 'covenant_hall') covenantHallCount++;
        if (t.structure === 'farmland') farmlandCount++;
        if (Math.hypot(x - 30, y - 30) <= 25) {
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

    // 5. Housing expansion if beds <= villagers.length
    if (
      bedCount <= ctx.villagers.length &&
      ctx.stockpile.wood >= 24 &&
      ctx.dayCount - this.lastHouseBuildDay >= 1
    ) {
      if (this.tryPlanHouse(ctx)) {
        this.lastHouseBuildDay = ctx.dayCount;
        ctx.addWorldLog('build', 'Desa merencanakan pembangunan rumah baru.');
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

    // 6b. Desire Paths Auto-Paving
    if (ctx.stockpile.ore >= 3) {
      const hotspots = ctx.influenceSystem.getHighTrafficTiles(44, 4);
      for (const spot of hotspots) {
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
          ctx.queueTool('build_road', spot.x, spot.y);
        }
      }
    }

    // 7. Industry & Pinnacle buildings
    if (ovenCount === 0 && ctx.stockpile.wood >= 2 && ctx.stockpile.ore >= 1) {
      this.placeNearVillage(ctx, 'build_oven', 32, 28, 6);
    }
    if (ctx.tierStatus.tier >= 2) {
      if (smelterCount === 0 && ctx.stockpile.wood >= 3 && ctx.stockpile.ore >= 3) {
        this.placeNearVillage(ctx, 'build_smelter', 35, 29, 8);
      }
      if (anvilCount === 0 && ctx.stockpile.wood >= 2 && ctx.stockpile.ironIngot >= 2) {
        this.placeNearVillage(ctx, 'build_anvil', 36, 29, 8);
      }
    }
    if (watchtowerCount === 0 && ctx.stockpile.wood >= 4 && ctx.stockpile.ore >= 2) {
      this.placeNearVillage(ctx, 'build_watchtower', 20, 30, 8);
    }
    if (
      blastFurnaceCount === 0 &&
      ctx.stockpile.ancientBlueprint >= 1 &&
      ctx.stockpile.wood >= 6 &&
      ctx.stockpile.ore >= 6 &&
      ctx.stockpile.ironIngot >= 3
    ) {
      this.placeNearVillage(ctx, 'build_blast_furnace', 37, 27, 10);
    }
    if (
      watermillCount === 0 &&
      ctx.stockpile.ancientBlueprint >= 1 &&
      ctx.stockpile.wood >= 6 &&
      ctx.stockpile.ore >= 4 &&
      ctx.stockpile.ironIngot >= 2
    ) {
      this.tryPlaceWatermill(ctx);
    }
    if (
      covenantHallCount === 0 &&
      ctx.tierStatus.tier >= 5 &&
      ctx.stockpile.ancientBlueprint >= 2 &&
      ctx.stockpile.ancientEmber >= 2 &&
      ctx.stockpile.wood >= 12 &&
      ctx.stockpile.ore >= 8 &&
      ctx.stockpile.ironIngot >= 4
    ) {
      this.placeNearVillage(ctx, 'build_covenant_hall', 29, 38, 12);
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

  private tryPlanHouse(ctx: MayorContext): boolean {
    let bestSite: { x: number; y: number; score: number } | null = null;
    for (let r = 8; r <= 44; r += 3) {
      for (let angleIdx = 0; angleIdx < 12; angleIdx++) {
        const angle = (angleIdx / 12) * Math.PI * 2;
        const bx = Math.round(30 + Math.cos(angle) * r);
        const by = Math.round(30 + Math.sin(angle) * r);
        if (this.isFlatBuildableRect(ctx, bx, by, 4, 4)) {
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
    for (let dy = 0; dy < 4; dy++) {
      for (let dx = 0; dx < 4; dx++) {
        const tx = bx + dx;
        const ty = by + dy;
        const isBorder = dx === 0 || dx === 3 || dy === 0 || dy === 3;
        const isDoor = dy === 3 && dx === 1;
        if (isDoor) {
          ctx.queueTool('build_door', tx, ty);
        } else if (isBorder) {
          ctx.queueTool('build_wall', tx, ty);
        } else {
          ctx.queueTool('build_floor', tx, ty);
        }
      }
    }
    ctx.queueTool('build_bed', bx + 1, by + 1);
    ctx.queueTool('build_bed', bx + 2, by + 1);
    ctx.queueTool('build_torch', bx + 1, by + 4);
    return true;
  }

  private isFlatBuildableRect(ctx: MayorContext, bx: number, by: number, w: number, h: number): boolean {
    for (let dy = -1; dy <= h; dy++) {
      for (let dx = -1; dx <= w; dx++) {
        const tx = bx + dx;
        const ty = by + dy;
        if (!ctx.fogSystem.isExplored(tx, ty)) return false;
        const tile = ctx.grid.getTile(tx, ty);
        if (!tile || tile.terrain !== 'grass' || tile.tribeOwnerId) return false;
        if (dx >= 0 && dx < w && dy >= 0 && dy < h) {
          if (tile.structure !== 'none' || tile.resource !== 'none' || tile.prop !== 'none') {
            return false;
          }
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
    if (ctx.stockpile.ore < 2 && ctx.stockpile.wood < 4) return;
    if (ctx.tribes.length === 0) return;

    const targetTribe = ctx.tribes[ctx.dayCount % ctx.tribes.length];
    const sx = 30;
    const sy = 34;
    const tx = targetTribe.homeTile.x;
    const ty = targetTribe.homeTile.y;
    const steps = Math.max(1, Math.round(Math.hypot(tx - sx, ty - sy)));

    let queued = 0;
    for (let s = 4; s <= steps - 6 && queued < 2; s++) {
      const t = s / steps;
      const wx = Math.round(sx + (tx - sx) * t);
      const wy = Math.round(sy + (ty - sy) * t);
      const tile = ctx.grid.getTile(wx, wy);
      if (!tile || tile.tribeOwnerId) continue;
      if (tile.terrain === 'water' && tile.structure === 'none' && ctx.stockpile.wood >= 2) {
        if (ctx.queueTool('build_bridge', wx, wy)) queued++;
      } else if (
        tile.terrain !== 'water' &&
        tile.structure === 'none' &&
        tile.prop === 'none' &&
        tile.resource === 'none' &&
        ctx.stockpile.ore >= 1
      ) {
        if (ctx.queueTool('build_road', wx, wy)) queued++;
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
