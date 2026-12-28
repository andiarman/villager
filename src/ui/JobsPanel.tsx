import type { JobCategory } from '../sim/types';
import { useGameStore } from '../store/useGameStore';
import { PixelIcon, type PixelIconName } from './PixelIcons';
import { PixelButton, PixelCheckbox, PixelPanel } from './PixelUI';
import { TRAIT_LABELS } from './i18n';

const JOB_COLUMNS: { key: JobCategory; label: string; icon: PixelIconName }[] = [
  { key: 'build', label: 'Membangun', icon: 'hammer' },
  { key: 'farm', label: 'Pertanian', icon: 'hoe' },
  { key: 'gather', label: 'Mengumpulkan', icon: 'axe' },
  { key: 'cook', label: 'Memasak', icon: 'bread' },
];

export function JobsPanel() {
  const villagers = useGameStore((s) => s.villagers);
  const villagerPortraits = useGameStore((s) => s.villagerPortraits);
  const lang = useGameStore((s) => s.lang);
  const setVillagerPriority = useGameStore((s) => s.setVillagerPriority);
  const closePanel = useGameStore((s) => s.closePanel);

  return (
    <PixelPanel className="side-panel-right">
      <div className="panel-header">
        <span className="panel-header-title">
          <PixelIcon name="clipboard" size={16} />
          <span>Pekerjaan</span>
        </span>
        <PixelButton className="close-btn" onClick={closePanel}>
          <PixelIcon name="cross" size={12} />
        </PixelButton>
      </div>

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
                          <span title="Alat Besi (+35% Kerja)">
                            <PixelIcon name="ironTool" size={14} />
                          </span>
                        )}
                      </div>
                      <span className="trait-badge" title={TRAIT_LABELS[lang][v.trait].tip}>
                        {TRAIT_LABELS[lang][v.trait].label}
                      </span>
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
    </PixelPanel>
  );
}
