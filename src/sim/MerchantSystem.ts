import type { MerchantFacing, MerchantId, MerchantInfo, MerchantPhase, TradeOffer } from './types';

export const MERCHANT_PARKING_TILE = { x: 36, y: 34 };
const MERCHANT_EDGE_X = 59.2;
const MERCHANT_SPEED_TILES_PER_TICK = 0.14;

export const MERCHANTS_ORDER: readonly MerchantId[] = [
  'pak_budi',
  'mbah_darto',
  'bu_rini',
  'ardi',
];

export const MERCHANT_PROFILES: Record<MerchantId, MerchantInfo> = {
  pak_budi: {
    id: 'pak_budi',
    name: 'Pak Budi',
    roleKey: 'roleWriter',
    accentColor: '#6b8e4e',
  },
  mbah_darto: {
    id: 'mbah_darto',
    name: 'Mbah Darto',
    roleKey: 'roleBlacksmith',
    accentColor: '#5c6068',
  },
  bu_rini: {
    id: 'bu_rini',
    name: 'Bu Rini',
    roleKey: 'roleFoodTrader',
    accentColor: '#b06b52',
  },
  ardi: {
    id: 'ardi',
    name: 'Ardi',
    roleKey: 'roleWanderer',
    accentColor: '#4e6d8a',
  },
};

export const MERCHANT_OFFERS: Record<MerchantId, readonly TradeOffer[]> = {
  pak_budi: [
    {
      id: 'budi_wood_coins',
      merchantName: 'Pak Budi',
      merchantRole: 'Penulis',
      giveResource: 'wood',
      giveAmount: 6,
      receiveResource: 'coins',
      receiveAmount: 8,
    },
    {
      id: 'budi_coins_wheat',
      merchantName: 'Pak Budi',
      merchantRole: 'Penulis',
      giveResource: 'coins',
      giveAmount: 5,
      receiveResource: 'wheat',
      receiveAmount: 4,
    },
    {
      id: 'budi_training_book',
      merchantName: 'Pak Budi',
      merchantRole: 'Penulis',
      giveResource: 'coins',
      giveAmount: 15,
      receiveResource: 'coins',
      receiveAmount: 0,
      specialAction: 'TRAIN_ALL_SKILLS',
    },
  ],
  mbah_darto: [
    {
      id: 'darto_ore_coins',
      merchantName: 'Mbah Darto',
      merchantRole: 'Pandai Besi',
      giveResource: 'ore',
      giveAmount: 3,
      receiveResource: 'coins',
      receiveAmount: 12,
    },
    {
      id: 'darto_coins_ingot',
      merchantName: 'Mbah Darto',
      merchantRole: 'Pandai Besi',
      giveResource: 'coins',
      giveAmount: 8,
      receiveResource: 'ironIngot',
      receiveAmount: 1,
    },
    {
      id: 'darto_coins_tool',
      merchantName: 'Mbah Darto',
      merchantRole: 'Pandai Besi',
      giveResource: 'coins',
      giveAmount: 16,
      receiveResource: 'ironTool',
      receiveAmount: 1,
    },
  ],
  bu_rini: [
    {
      id: 'rini_coins_wheat_bulk',
      merchantName: 'Bu Rini',
      merchantRole: 'Pedagang Pangan',
      giveResource: 'coins',
      giveAmount: 6,
      receiveResource: 'wheat',
      receiveAmount: 6,
    },
    {
      id: 'rini_coins_bread_bulk',
      merchantName: 'Bu Rini',
      merchantRole: 'Pedagang Pangan',
      giveResource: 'coins',
      giveAmount: 10,
      receiveResource: 'bread',
      receiveAmount: 5,
    },
    {
      id: 'rini_bread_coins_bulk',
      merchantName: 'Bu Rini',
      merchantRole: 'Pedagang Pangan',
      giveResource: 'bread',
      giveAmount: 5,
      receiveResource: 'coins',
      receiveAmount: 14,
    },
  ],
  ardi: [
    {
      id: 'ardi_tool_coins',
      merchantName: 'Ardi',
      merchantRole: 'Pengelana',
      giveResource: 'ironTool',
      giveAmount: 1,
      receiveResource: 'coins',
      receiveAmount: 22,
    },
    {
      id: 'ardi_coins_wood_bundle',
      merchantName: 'Ardi',
      merchantRole: 'Pengelana',
      giveResource: 'coins',
      giveAmount: 8,
      receiveResource: 'wood',
      receiveAmount: 10,
    },
    {
      id: 'ardi_coins_ore_bundle',
      merchantName: 'Ardi',
      merchantRole: 'Pengelana',
      giveResource: 'coins',
      giveAmount: 10,
      receiveResource: 'ore',
      receiveAmount: 4,
    },
  ],
};

export class MerchantSystem {
  public rotationIndex = 0;
  public phase: MerchantPhase = 'PARKED';
  public pos: { x: number; y: number } = {
    x: MERCHANT_PARKING_TILE.x + 0.5,
    y: MERCHANT_PARKING_TILE.y + 0.5,
  };
  public facing: MerchantFacing = 'left';

  public get activeMerchantId(): MerchantId {
    return MERCHANTS_ORDER[this.rotationIndex % MERCHANTS_ORDER.length];
  }

  public get activeMerchant(): MerchantInfo {
    return MERCHANT_PROFILES[this.activeMerchantId];
  }

  public getOffers(): readonly TradeOffer[] {
    return MERCHANT_OFFERS[this.activeMerchantId];
  }

  public startDeparture(): void {
    this.phase = 'DEPARTING';
    this.facing = 'right';
  }

  public tickMovement(deltaTick: number): boolean {
    if (this.phase === 'PARKED') return false;
    const step = MERCHANT_SPEED_TILES_PER_TICK * deltaTick;

    if (this.phase === 'DEPARTING') {
      this.facing = 'right';
      const targetX = MERCHANT_EDGE_X;
      const targetY = MERCHANT_PARKING_TILE.y + 0.5;
      const dx = targetX - this.pos.x;
      const dy = targetY - this.pos.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= step) {
        this.rotate();
        this.pos = { x: MERCHANT_EDGE_X, y: targetY };
        this.phase = 'ARRIVING';
        this.facing = 'left';
        return true;
      }
      this.pos.x += (dx / dist) * step;
      this.pos.y += (dy / dist) * step;
      return false;
    }

    // ARRIVING
    this.facing = 'left';
    const targetX = MERCHANT_PARKING_TILE.x + 0.5;
    const targetY = MERCHANT_PARKING_TILE.y + 0.5;
    const dx = targetX - this.pos.x;
    const dy = targetY - this.pos.y;
    const dist = Math.hypot(dx, dy);
    if (dist <= step) {
      this.pos = { x: targetX, y: targetY };
      this.phase = 'PARKED';
      this.facing = 'left';
      return true;
    }
    this.pos.x += (dx / dist) * step;
    this.pos.y += (dy / dist) * step;
    return false;
  }

  public rotate(): void {
    this.rotationIndex = (this.rotationIndex + 1) % MERCHANTS_ORDER.length;
  }

  public setMerchantById(id: MerchantId): void {
    const idx = MERCHANTS_ORDER.indexOf(id);
    if (idx >= 0) this.rotationIndex = idx;
  }
}
