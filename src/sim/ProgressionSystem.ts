import type { RoomInfo, Stockpile, TierRequirement, TierStatus, VillagerEntity } from './types';

export function getMaxVillagersForTier(tier: number): number {
  switch (tier) {
    case 1:
      return 5;
    case 2:
      return 9;
    case 3:
      return 14;
    default:
      return 20;
  }
}

export class ProgressionSystem {
  public evaluateTierStatus(
    tier: number,
    rooms: readonly RoomInfo[],
    villagers: readonly VillagerEntity[],
    stockpile: Stockpile,
    happiness: number
  ): TierStatus {
    const maxVillagers = getMaxVillagersForTier(tier);

    if (tier >= 4) {
      return {
        tier: 4,
        maxVillagers,
        nextTier: null,
        upgradeCostCoins: 0,
        requirements: [],
        canUpgrade: false,
      };
    }

    if (tier === 1) {
      const hasBedroom = rooms.some((r) => r.type === 'BEDROOM');
      const hasKitchen = rooms.some((r) => r.type === 'KITCHEN');
      const hasCoins = stockpile.coins >= 40;
      const requirements: TierRequirement[] = [
        { id: 'bedroom', labelKey: 'reqBedroom', met: hasBedroom },
        { id: 'kitchen', labelKey: 'reqKitchen', met: hasKitchen },
        { id: 'coins40', labelKey: 'reqCoins40', met: hasCoins },
      ];
      return {
        tier: 1,
        maxVillagers,
        nextTier: 2,
        upgradeCostCoins: 40,
        requirements,
        canUpgrade: hasBedroom && hasKitchen && hasCoins,
      };
    }

    if (tier === 2) {
      const hasWorkshop = rooms.some((r) => r.type === 'WORKSHOP');
      const toolCount = villagers.filter((v) => v.hasIronTool).length;
      const hasTwoTools = toolCount >= 2;
      const hasCoins = stockpile.coins >= 120;
      const requirements: TierRequirement[] = [
        { id: 'workshop', labelKey: 'reqWorkshop', met: hasWorkshop },
        { id: 'tools2', labelKey: 'reqTools2', met: hasTwoTools },
        { id: 'coins120', labelKey: 'reqCoins120', met: hasCoins },
      ];
      return {
        tier: 2,
        maxVillagers,
        nextTier: 3,
        upgradeCostCoins: 120,
        requirements,
        canUpgrade: hasWorkshop && hasTwoTools && hasCoins,
      };
    }

    // tier === 3 -> 4
    const hasEightVillagers = villagers.length >= 8;
    const hasHappiness = happiness >= 80;
    const hasCoins = stockpile.coins >= 250;
    const requirements: TierRequirement[] = [
      { id: 'villagers8', labelKey: 'reqVillagers8', met: hasEightVillagers },
      { id: 'happiness80', labelKey: 'reqHappiness80', met: hasHappiness },
      { id: 'coins250', labelKey: 'reqCoins250', met: hasCoins },
    ];
    return {
      tier: 3,
      maxVillagers,
      nextTier: 4,
      upgradeCostCoins: 250,
      requirements,
      canUpgrade: hasEightVillagers && hasHappiness && hasCoins,
    };
  }
}
