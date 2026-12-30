import { useState } from 'react';
import { GUILDS_ORDER } from '../sim/GuildSystem';
import type { GuildId, JobCategory } from '../sim/types';
import { useGameStore } from '../store/useGameStore';
import { PixelIcon, type PixelIconName } from './PixelIcons';
import { PixelButton, PixelCheckbox, PixelPanel } from './PixelUI';
import { TEXTS, TRAIT_LABELS } from './i18n';

const JOB_COLUMNS: { key: JobCategory; label: string; icon: PixelIconName }[] = [
  { key: 'build', label: 'Membangun', icon: 'hammer' },
  { key: 'farm', label: 'Pertanian', icon: 'hoe' },
  { key: 'gather', label: 'Mengumpulkan', icon: 'axe' },
  { key: 'cook', label: 'Memasak', icon: 'bread' },
];

export function JobsPanel() {
  const [tab, setTab] = useState<'guild' | 'villagers'>('villagers');
  const villagers = useGameStore((s) => s.villagers);
  const outposts = useGameStore((s) => s.outposts);
  const guildPriorities = useGameStore((s) => s.guildPriorities);
  const villagerPortraits = useGameStore((s) => s.villagerPortraits);
  const lang = useGameStore((s) => s.lang);
  const setVillagerPriority = useGameStore((s) => s.setVillagerPriority);
  const setGuildPriority = useGameStore((s) => s.setGuildPriority);
  const setVillagerGuild = useGameStore((s) => s.setVillagerGuild);
  const setVillagerOutpost = useGameStore((s) => s.setVillagerOutpost);
  const autoMaintainEnabled = useGameStore((s) => s.autoMaintainEnabled);
  const setAutoMaintain = useGameStore((s) => s.setAutoMaintain);
  const closePanel = useGameStore((s) => s.closePanel);

  const t = TEXTS[lang];

  const getGuildLabel = (g: GuildId): string => {
    switch (g) {
      case 'builders':
        return t.guildBuilders;
      case 'harvesters':
        return t.guildHarvesters;
      case 'explorers':
        return t.guildExplorers;
      default:
        return t.guildGeneral;
    }
  };

  return (
    <PixelPanel className="side-panel-right">
      <div className="panel-header">
        <span className="panel-header-title">
          <PixelIcon name="clipboard" size={16} />
          <span>{t.jobsTitle}</span>
        </span>
        <PixelButton className="close-btn" onClick={closePanel}>
          <PixelIcon name="cross" size={12} />
        </PixelButton>
      </div>

      <div className="panel-tabs" style={{ marginBottom: 8 }}>
        <PixelButton active={tab === 'guild'} onClick={() => setTab('guild')}>
          {t.tabGuild}
        </PixelButton>
        <PixelButton active={tab === 'villagers'} onClick={() => setTab('villagers')}>
          {t.tabVillagers}
        </PixelButton>
      </div>

      <label
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          fontSize: 12,
          marginBottom: 8,
          cursor: 'pointer',
        }}
      >
        <PixelCheckbox checked={autoMaintainEnabled} onChange={setAutoMaintain} />
        <span>{t.autoMaintainLabel}</span>
      </label>

      {tab === 'guild' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ fontSize: 11, opacity: 0.85 }}>{t.guildSynergyHint}</div>
          {GUILDS_ORDER.map((gId) => {
            const memberCount = villagers.filter((v) => v.guildId === gId).length;
            const prios = guildPriorities[gId];
            return (
              <div
                key={gId}
                className="trade-profile-card"
                style={{ flexDirection: 'column', alignItems: 'stretch', gap: 6 }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <strong>{getGuildLabel(gId)}</strong>
                  <span style={{ fontSize: 11, fontWeight: 700 }}>
                    {memberCount} {t.guildMembers}
                  </span>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6 }}>
                  {JOB_COLUMNS.map((col) => (
                    <div
                      key={col.key}
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        gap: 3,
                        fontSize: 10,
                      }}
                    >
                      <PixelIcon name={col.icon} size={14} />
                      <span>{col.label}</span>
                      <PixelCheckbox
                        checked={prios[col.key]}
                        onChange={(next) => setGuildPriority(gId, col.key, next)}
                      />
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <table className="jobs-table">
          <thead>
            <tr>
              <th>Warga</th>
              {JOB_COLUMNS.map((col) => (
                <th key={col.key}>
                  <span className="job-th-inner">
                    <PixelIcon name={col.icon} size={14} />
                    <span>{col.label}</span>
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {villagers.map((v) => {
              const avatarSrc = villagerPortraits[v.variant];
              return (
                <tr key={v.id}>
                  <td className="villager-cell">
                    <div className="villager-name-row">
                      <div className="portrait-frame portrait-sm">
                        {avatarSrc && (
                          <img src={avatarSrc} alt={v.name} className="portrait-img" />
                        )}
                      </div>
                      <div>
                        <div className="villager-name-top">
                          <strong>{v.name}</strong>
                          {v.hasIronTool && (
                            <span
                              title={`${t.toolDurability}: ${v.toolDurability}/150`}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 3,
                                fontSize: 10,
                                color:
                                  v.toolDurability <= 0
                                    ? '#dc2626'
                                    : v.toolDurability < 30
                                      ? '#d97706'
                                      : '#4a382c',
                                fontWeight: 700,
                              }}
                            >
                              <PixelIcon name="ironTool" size={14} />
                              <span>{v.toolDurability}</span>
                            </span>
                          )}
                        </div>
                        <span className="trait-badge" title={TRAIT_LABELS[lang][v.trait].tip}>
                          {TRAIT_LABELS[lang][v.trait].label}
                        </span>
                        <div style={{ display: 'flex', gap: 4, marginTop: 3 }}>
                          <select
                            aria-label="Guild"
                            value={v.guildId}
                            onChange={(e) => setVillagerGuild(v.id, e.target.value as GuildId)}
                            style={{ fontSize: 10, padding: '1px 2px', maxWidth: 82 }}
                          >
                            {GUILDS_ORDER.map((gId) => (
                              <option key={gId} value={gId}>
                                {getGuildLabel(gId)}
                              </option>
                            ))}
                          </select>
                          <select
                            aria-label="Outpost"
                            value={v.assignedOutpostId ?? ''}
                            onChange={(e) =>
                              setVillagerOutpost(v.id, e.target.value === '' ? null : e.target.value)
                            }
                            style={{ fontSize: 10, padding: '1px 2px', maxWidth: 82 }}
                          >
                            <option value="">{t.mainVillage}</option>
                            {outposts.map((o) => (
                              <option key={o.id} value={o.id}>
                                {o.name}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    </div>
                  </td>
                  {JOB_COLUMNS.map((col) => {
                    const checked = v.priorities[col.key];
                    const level = v.skills[col.key];
                    return (
                      <td key={col.key} className="job-cell">
                        <div className="job-checkbox-wrap">
                          <PixelCheckbox
                            checked={checked}
                            onChange={(next) => setVillagerPriority(v.id, col.key, next)}
                          />
                          <span className="skill-lvl">Tkt.{level}</span>
                        </div>
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </PixelPanel>
  );
}
