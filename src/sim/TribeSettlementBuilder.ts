import type { GridSystem } from './GridSystem';
import type {
  PropType,
  ResourceType,
  StructureType,
  TribeId,
  TribePendingBuild,
} from './types';

function applyTribeTile(
  grid: GridSystem,
  tribeId: TribeId,
  x: number,
  y: number,
  opts: { structure?: StructureType; prop?: PropType; resource?: ResourceType }
): void {
  const tile = grid.getTile(x, y);
  if (!tile) return;
  if (tile.terrain === 'water') {
    grid.setTerrain(x, y, 'grass');
  }
  if (opts.structure !== undefined) {
    grid.setStructure(x, y, opts.structure);
  }
  if (opts.resource !== undefined) {
    grid.setResource(x, y, opts.resource);
  } else if (opts.structure === 'wall_wood' || opts.structure === 'door_wood' || opts.prop) {
    grid.setResource(x, y, 'none');
  }
  if (opts.prop !== undefined) {
    grid.setProp(x, y, opts.prop);
  }
  tile.tribeOwnerId = tribeId;
}

function buildHouse(
  grid: GridSystem,
  tribeId: TribeId,
  x0: number,
  y0: number,
  w: number,
  h: number,
  doorSide: 'south' | 'north' | 'west' | 'east',
  beds: { x: number; y: number }[],
  extraProp?: PropType
): void {
  const doorX = Math.floor(w / 2);
  const doorY = Math.floor(h / 2);
  for (let dy = 0; dy < h; dy++) {
    for (let dx = 0; dx < w; dx++) {
      const tx = x0 + dx;
      const ty = y0 + dy;
      const isBorder = dx === 0 || dx === w - 1 || dy === 0 || dy === h - 1;
      const isDoor =
        (doorSide === 'south' && dy === h - 1 && dx === doorX) ||
        (doorSide === 'north' && dy === 0 && dx === doorX) ||
        (doorSide === 'west' && dx === 0 && dy === doorY) ||
        (doorSide === 'east' && dx === w - 1 && dy === doorY);

      if (isDoor) {
        applyTribeTile(grid, tribeId, tx, ty, { structure: 'door_wood', resource: 'none', prop: 'none' });
      } else if (isBorder) {
        applyTribeTile(grid, tribeId, tx, ty, { structure: 'wall_wood', resource: 'none', prop: 'none' });
      } else {
        applyTribeTile(grid, tribeId, tx, ty, { structure: 'floor_wood', resource: 'none', prop: 'none' });
      }
    }
  }

  // Place 2 beds in top-left/top-right interior corners
  if (w >= 5 && h >= 4) {
    const b1 = { x: x0 + 1, y: y0 + 1 };
    const b2 = { x: x0 + w - 2, y: y0 + 1 };
    applyTribeTile(grid, tribeId, b1.x, b1.y, { prop: 'bed' });
    applyTribeTile(grid, tribeId, b2.x, b2.y, { prop: 'bed' });
    beds.push(b1, b2);
    if (extraProp && h >= 5) {
      applyTribeTile(grid, tribeId, x0 + 1, y0 + h - 2, { prop: extraProp });
    }
    applyTribeTile(grid, tribeId, x0 + w - 2, y0 + h - 2, { prop: 'crate' });
  }
}

export function buildInitialTribeSettlement(
  grid: GridSystem,
  tribeId: TribeId,
  hx: number,
  hy: number
): { beds: { x: number; y: number }[] } {
  if (tribeId === 'penempa') {
    return buildBentengBara(grid, hx, hy);
  }
  if (tribeId === 'hilir') {
    return buildBandarSungai(grid, hx, hy);
  }
  return buildDusunRimba(grid, hx, hy);
}

/**
 * Klan Penempa — "Benteng Bara" (Level 4, ~26x26 fortress city in Highlands)
 */
function buildBentengBara(
  grid: GridSystem,
  hx: number,
  hy: number
): { beds: { x: number; y: number }[] } {
  const beds: { x: number; y: number }[] = [];

  // 1. Clear wild trees/water in 26x26 area (-13..12)
  for (let dy = -13; dy <= 12; dy++) {
    for (let dx = -13; dx <= 12; dx++) {
      const tx = hx + dx;
      const ty = hy + dy;
      const t = grid.getTile(tx, ty);
      if (t) {
        if (t.terrain === 'water') grid.setTerrain(tx, ty, 'stone');
        grid.setResource(tx, ty, 'none');
        grid.setProp(tx, ty, 'none');
        grid.setStructure(tx, ty, 'none');
        t.tribeOwnerId = 'penempa';
      }
    }
  }

  // 2. Perimeter wall (-12..11) with 3-tile South Main Gate (dx: -1..1, dy: 11)
  for (let dy = -12; dy <= 11; dy++) {
    for (let dx = -12; dx <= 11; dx++) {
      const isEdge = dx === -12 || dx === 11 || dy === -12 || dy === 11;
      if (!isEdge) continue;
      if (dy === 11 && dx >= -1 && dx <= 1) continue; // Main Gate
      applyTribeTile(grid, 'penempa', hx + dx, hy + dy, { structure: 'wall_wood' });
    }
  }

  // Gate Watchtowers + exterior arterial road
  applyTribeTile(grid, 'penempa', hx - 3, hy + 12, { prop: 'watchtower' });
  applyTribeTile(grid, 'penempa', hx + 3, hy + 12, { prop: 'watchtower' });
  for (let dy = 11; dy <= 16; dy++) {
    applyTribeTile(grid, 'penempa', hx - 1, hy + dy, { structure: 'road_stone' });
    applyTribeTile(grid, 'penempa', hx, hy + dy, { structure: 'road_stone' });
    applyTribeTile(grid, 'penempa', hx + 1, hy + dy, { structure: 'road_stone' });
  }

  // 3. Central Plaza (6x6: -3..2, -3..2) + 4 corner torches + central Tribe Banner
  for (let dy = -3; dy <= 2; dy++) {
    for (let dx = -3; dx <= 2; dx++) {
      applyTribeTile(grid, 'penempa', hx + dx, hy + dy, { structure: 'road_stone' });
    }
  }
  applyTribeTile(grid, 'penempa', hx, hy, { prop: 'tribe_banner' });
  applyTribeTile(grid, 'penempa', hx - 3, hy - 3, { prop: 'torch' });
  applyTribeTile(grid, 'penempa', hx + 2, hy - 3, { prop: 'torch' });
  applyTribeTile(grid, 'penempa', hx - 3, hy + 2, { prop: 'torch' });
  applyTribeTile(grid, 'penempa', hx + 2, hy + 2, { prop: 'torch' });

  // 4. Arterial Roads (2-tile wide) + street torches
  // South Gate -> Plaza
  for (let dy = 3; dy <= 10; dy++) {
    applyTribeTile(grid, 'penempa', hx, hy + dy, { structure: 'road_stone' });
    applyTribeTile(grid, 'penempa', hx + 1, hy + dy, { structure: 'road_stone' });
  }
  applyTribeTile(grid, 'penempa', hx - 1, hy + 6, { prop: 'torch' });
  applyTribeTile(grid, 'penempa', hx + 2, hy + 6, { prop: 'torch' });
  applyTribeTile(grid, 'penempa', hx - 1, hy + 9, { prop: 'torch' });
  applyTribeTile(grid, 'penempa', hx + 2, hy + 9, { prop: 'torch' });

  // Plaza -> West Industrial District
  for (let dx = -10; dx <= -4; dx++) {
    applyTribeTile(grid, 'penempa', hx + dx, hy - 1, { structure: 'road_stone' });
    applyTribeTile(grid, 'penempa', hx + dx, hy, { structure: 'road_stone' });
  }
  applyTribeTile(grid, 'penempa', hx - 7, hy + 1, { prop: 'torch' });

  // Plaza -> East Residential District
  for (let dx = 3; dx <= 9; dx++) {
    applyTribeTile(grid, 'penempa', hx + dx, hy - 1, { structure: 'road_stone' });
    applyTribeTile(grid, 'penempa', hx + dx, hy, { structure: 'road_stone' });
  }
  applyTribeTile(grid, 'penempa', hx + 6, hy + 1, { prop: 'torch' });

  // 5. Industrial District (West: -10..-4, -9..-3 & 2..6)
  for (let dy = -9; dy <= -3; dy++) {
    for (let dx = -10; dx <= -5; dx++) {
      applyTribeTile(grid, 'penempa', hx + dx, hy + dy, { structure: 'road_stone' });
    }
  }
  applyTribeTile(grid, 'penempa', hx - 8, hy - 7, { prop: 'blast_furnace' });
  applyTribeTile(grid, 'penempa', hx - 6, hy - 7, { prop: 'smelter' });
  applyTribeTile(grid, 'penempa', hx - 6, hy - 5, { prop: 'smelter' });
  applyTribeTile(grid, 'penempa', hx - 9, hy - 5, { prop: 'anvil' });
  applyTribeTile(grid, 'penempa', hx - 9, hy - 4, { prop: 'anvil' });
  applyTribeTile(grid, 'penempa', hx - 10, hy - 8, { prop: 'crate' });
  applyTribeTile(grid, 'penempa', hx - 9, hy - 8, { prop: 'crate' });
  applyTribeTile(grid, 'penempa', hx - 5, hy - 3, { prop: 'torch' });

  // 6. Residential District (4-5 varied houses)
  buildHouse(grid, 'penempa', hx + 4, hy - 9, 6, 5, 'south', beds, 'oven');
  buildHouse(grid, 'penempa', hx + 4, hy + 3, 6, 5, 'north', beds, 'flower_pot');
  buildHouse(grid, 'penempa', hx - 2, hy - 10, 5, 5, 'south', beds, 'oven');
  buildHouse(grid, 'penempa', hx - 10, hy + 3, 6, 5, 'north', beds, 'flower_pot');

  return { beds };
}

/**
 * Suku Hilir — "Bandar Sungai" (Level 3, ~20x20 riverside trade city)
 */
function buildBandarSungai(
  grid: GridSystem,
  hx: number,
  hy: number
): { beds: { x: number; y: number }[] } {
  const beds: { x: number; y: number }[] = [];

  for (let dy = -10; dy <= 9; dy++) {
    for (let dx = -10; dx <= 9; dx++) {
      const tx = hx + dx;
      const ty = hy + dy;
      const t = grid.getTile(tx, ty);
      if (t) {
        if (dy >= 6 && dy <= 8) {
          grid.setTerrain(tx, ty, 'water');
          grid.setResource(tx, ty, 'none');
          grid.setProp(tx, ty, 'none');
          grid.setStructure(tx, ty, 'none');
        } else {
          if (t.terrain === 'water') grid.setTerrain(tx, ty, 'grass');
          grid.setResource(tx, ty, 'none');
          grid.setProp(tx, ty, 'none');
          grid.setStructure(tx, ty, 'none');
        }
        t.tribeOwnerId = 'hilir';
      }
    }
  }

  // Bridge crossing the river channel at dx = 0..1
  for (let dy = 6; dy <= 8; dy++) {
    applyTribeTile(grid, 'hilir', hx, hy + dy, { structure: 'bridge_wood' });
    const b2 = grid.getTile(hx + 1, hy + dy);
    if (b2) {
      grid.setStructure(hx + 1, hy + dy, 'bridge_wood');
      b2.tribeOwnerId = 'hilir';
    }
  }
  // Re-ensure water under bridge (applyTribeTile sets grass, so restore water for bridge tiles)
  for (let dy = 6; dy <= 8; dy++) {
    grid.setTerrain(hx, hy + dy, 'water');
    grid.setTerrain(hx + 1, hy + dy, 'water');
  }

  // Watermill on riverbank adjacent to water (dy = 5, dx = -2, clear of house wall)
  applyTribeTile(grid, 'hilir', hx - 2, hy + 5, { prop: 'watermill', resource: 'none' });

  // Stone road spine + plaza + banner
  for (let dx = -7; dx <= 7; dx++) {
    applyTribeTile(grid, 'hilir', hx + dx, hy + 2, { structure: 'road_stone' });
  }
  for (let dy = -3; dy <= 5; dy++) {
    applyTribeTile(grid, 'hilir', hx, hy + dy, { structure: 'road_stone' });
  }
  applyTribeTile(grid, 'hilir', hx - 1, hy + 2, { prop: 'tribe_banner' });
  applyTribeTile(grid, 'hilir', hx + 2, hy + 2, { prop: 'torch' });
  applyTribeTile(grid, 'hilir', hx - 5, hy + 2, { prop: 'torch' });
  applyTribeTile(grid, 'hilir', hx + 5, hy + 2, { prop: 'torch' });

  // 3 residential houses
  buildHouse(grid, 'hilir', hx - 8, hy - 5, 6, 5, 'south', beds, 'oven');
  buildHouse(grid, 'hilir', hx + 2, hy - 5, 6, 5, 'south', beds, 'flower_pot');
  buildHouse(grid, 'hilir', hx - 8, hy + 3, 5, 4, 'north', beds);

  // Large crate warehouse (east)
  for (let dy = -2; dy <= 0; dy++) {
    for (let dx = 4; dx <= 7; dx++) {
      applyTribeTile(grid, 'hilir', hx + dx, hy + dy, { structure: 'floor_wood', prop: 'crate' });
    }
  }

  // Neat wheat farmland (south bank dy = 3..5, dx = 2..7)
  for (let dy = 3; dy <= 5; dy++) {
    for (let dx = 2; dx <= 7; dx++) {
      applyTribeTile(grid, 'hilir', hx + dx, hy + dy, { structure: 'farmland', resource: 'wheat' });
    }
  }

  return { beds };
}

/**
 * Suku Rimba — "Dusun Rimba" (Level 1, small & organic amidst Deep Forest trees)
 */
function buildDusunRimba(
  grid: GridSystem,
  hx: number,
  hy: number
): { beds: { x: number; y: number }[] } {
  const beds: { x: number; y: number }[] = [];

  // Only clear small footprints for 2 huts + central gathering campfire (preserve surrounding forest!)
  for (let dy = -3; dy <= 3; dy++) {
    for (let dx = -3; dx <= 3; dx++) {
      const t = grid.getTile(hx + dx, hy + dy);
      if (t) {
        if (t.terrain === 'water') grid.setTerrain(hx + dx, hy + dy, 'grass');
        grid.setResource(hx + dx, hy + dy, 'none');
        t.tribeOwnerId = 'rimba';
      }
    }
  }

  // Central campfire/torch + banner
  applyTribeTile(grid, 'rimba', hx, hy + 1, { prop: 'torch' });
  applyTribeTile(grid, 'rimba', hx - 1, hy + 1, { prop: 'tribe_banner' });

  // 2 separated organic wooden huts
  buildHouse(grid, 'rimba', hx - 6, hy - 5, 5, 4, 'south', beds, 'oven');
  buildHouse(grid, 'rimba', hx + 2, hy - 4, 5, 4, 'south', beds, 'flower_pot');

  // Tended berry bushes & light wooden fence
  applyTribeTile(grid, 'rimba', hx - 3, hy + 3, { resource: 'berry_bush' });
  applyTribeTile(grid, 'rimba', hx + 3, hy + 3, { resource: 'berry_bush' });
  applyTribeTile(grid, 'rimba', hx - 2, hy + 4, { prop: 'fence' });
  applyTribeTile(grid, 'rimba', hx + 2, hy + 4, { prop: 'fence' });

  return { beds };
}

export function getTribeExpansionBuilds(
  tribeId: TribeId,
  hx: number,
  hy: number,
  level: 2 | 3 | 4
): { builds: TribePendingBuild[]; newBeds: { x: number; y: number }[] } {
  const builds: TribePendingBuild[] = [];
  const newBeds: { x: number; y: number }[] = [];

  if (tribeId === 'rimba') {
    if (level === 2) {
      builds.push({ x: hx - 4, y: hy + 2, prop: 'flower_pot' });
      builds.push({ x: hx + 4, y: hy + 2, prop: 'crate' });
      builds.push({ x: hx + 4, y: hy - 1, prop: 'torch' });
    } else if (level === 3) {
      for (let dx = -4; dx <= 4; dx++) {
        builds.push({ x: hx + dx, y: hy + 2, structure: 'road_stone' });
      }
      builds.push({ x: hx - 5, y: hy + 3, prop: 'watchtower' });
    } else {
      builds.push({ x: hx + 6, y: hy + 2, prop: 'crate' });
      builds.push({ x: hx + 5, y: hy + 3, prop: 'torch' });
    }
    return { builds, newBeds };
  }

  // Satellite expansion for large cities (Hilir & Penempa)
  const offset = level === 4 ? 14 : 11;
  builds.push({ x: hx, y: hy + offset, structure: 'road_stone' });
  builds.push({ x: hx + 1, y: hy + offset, structure: 'road_stone' });
  builds.push({ x: hx + 2, y: hy + offset, prop: 'torch' });
  builds.push({ x: hx - 2, y: hy + offset, prop: 'crate' });

  return { builds, newBeds };
}

export function applyTribeBuildStep(
  grid: GridSystem,
  tribeId: TribeId,
  step: TribePendingBuild
): void {
  applyTribeTile(grid, tribeId, step.x, step.y, {
    structure: step.structure,
    prop: step.prop,
    resource: step.resource,
  });
}
