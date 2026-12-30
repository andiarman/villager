import type { GuildId, JobCategory, VillagerEntity } from './types';

export const GUILDS_ORDER: readonly GuildId[] = ['general', 'builders', 'harvesters', 'explorers'];

export function createDefaultGuildPriorities(): Record<GuildId, Record<JobCategory, boolean>> {
  return {
    general: { build: true, farm: true, gather: true, cook: true },
    builders: { build: true, farm: false, gather: false, cook: true },
    harvesters: { build: false, farm: true, gather: false, cook: true },
    explorers: { build: false, farm: false, gather: true, cook: false },
  };
}

export class GuildSystem {
  public priorities: Record<GuildId, Record<JobCategory, boolean>> = createDefaultGuildPriorities();

  public reset(): void {
    this.priorities = createDefaultGuildPriorities();
  }

  public setGuildPriority(
    guildId: GuildId,
    category: JobCategory,
    enabled: boolean,
    villagers: Iterable<VillagerEntity>
  ): void {
    this.priorities[guildId][category] = enabled;
    for (const v of villagers) {
      if (v.guildId === guildId) {
        v.priorities[category] = enabled;
      }
    }
  }

  public assignVillagerGuild(v: VillagerEntity, guildId: GuildId): void {
    v.guildId = guildId;
    v.priorities = { ...this.priorities[guildId] };
  }

  public exportPriorities(): Record<GuildId, Record<JobCategory, boolean>> {
    return {
      general: { ...this.priorities.general },
      builders: { ...this.priorities.builders },
      harvesters: { ...this.priorities.harvesters },
      explorers: { ...this.priorities.explorers },
    };
  }

  public importPriorities(saved?: Record<GuildId, Record<JobCategory, boolean>>): void {
    this.priorities = createDefaultGuildPriorities();
    if (!saved) return;
    for (const g of GUILDS_ORDER) {
      if (saved[g]) {
        this.priorities[g] = { ...this.priorities[g], ...saved[g] };
      }
    }
  }
}
