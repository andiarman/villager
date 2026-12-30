import { useState } from 'react';
import type { StockpileKey, ToolMode } from '../sim/types';
import { useGameStore } from '../store/useGameStore';
import { PixelIcon, type PixelIconName } from './PixelIcons';
import { PixelButton, PixelPanel } from './PixelUI';
import { TEXTS } from './i18n';

type BuildTab = 'actions' | 'build' | 'furniture' | 'production';

interface BuildToolOption {
  mode: ToolMode;
  tab: BuildTab;
  icon: PixelIconName;
  label: string;
  costs?: Partial<Record<StockpileKey, number>>;
  costLabel?: string;
  minTier?: number;
}

const BUILD_TOOLS: readonly BuildToolOption[] = [
  // Actions
  { mode: 'gather', tab: 'actions', icon: 'axe', label: 'Mengumpulkan' },
  { mode: 'farm_plot', tab: 'actions', icon: 'hoe', label: 'Pertanian' },
  { mode: 'explore', tab: 'actions', icon: 'explore', label: 'Eksplorasi' },
  { mode: 'deconstruct', tab: 'actions', icon: 'hammer', label: 'Dekonstruksi' },
  { mode: 'remove_floor', tab: 'actions', icon: 'broom', label: 'Hapus Lantai' },
  { mode: 'cancel', tab: 'actions', icon: 'cancel', label: 'Batal' },
  // Build
  {
    mode: 'build_wall',
    tab: 'build',
    icon: 'wall',
    label: 'Dinding',
    costs: { wood: 2 },
    costLabel: '2 Kayu',
  },
  {
    mode: 'build_floor',
    tab: 'build',
    icon: 'floor',
    label: 'Lantai',
    costs: { wood: 1 },
    costLabel: '1 Kayu',
  },
  {
    mode: 'build_road',
    tab: 'build',
    icon: 'road',
    label: 'Jalan Batu',
    costs: { ore: 1 },
    costLabel: '1 Bijih',
  },
  {
    mode: 'build_bridge',
    tab: 'build',
    icon: 'bridge',
    label: 'Jembatan',
    costs: { wood: 2 },
    costLabel: '2 Kayu',
  },
  {
    mode: 'build_watchtower',
    tab: 'build',
    icon: 'watchtower',
    label: 'Menara',
    costs: { wood: 4, ore: 2 },
    costLabel: '4K, 2B',
  },
  {
    mode: 'build_outpost',
    tab: 'build',
    icon: 'outpost',
    label: 'Pos Terdepan',
    costs: { wood: 6, ore: 4, ironIngot: 1 },
    costLabel: '6K, 4B, 1Bs',
  },
  {
    mode: 'build_watermill',
    tab: 'build',
    icon: 'watermill',
    label: 'Kincir Air',
    costs: { wood: 6, ore: 4, ironIngot: 2, ancientBlueprint: 1 },
    costLabel: '6K,4B,2Fe,1BP',
  },
  {
    mode: 'build_covenant_hall',
    tab: 'build',
    icon: 'covenantHall',
    label: 'Balai Persekutuan',
    costs: { wood: 12, ore: 8, ironIngot: 4, ancientEmber: 2, ancientBlueprint: 2 },
    costLabel: '12K,8B,4Fe,2Br,2BP',
  },
  {
    mode: 'build_door',
    tab: 'build',
    icon: 'door',
    label: 'Pintu Kayu',
    costs: { wood: 2 },
    costLabel: '2 Kayu',
  },
  {
    mode: 'build_fence',
    tab: 'build',
    icon: 'fence',
    label: 'Pagar',
    costs: { wood: 1 },
    costLabel: '1 Kayu',
  },
  // Furniture
  {
    mode: 'build_bed',
    tab: 'furniture',
    icon: 'bed',
    label: 'Kasur',
    costs: { wood: 3 },
    costLabel: '3 Kayu',
  },
  {
    mode: 'build_crate',
    tab: 'furniture',
    icon: 'crate',
    label: 'Peti',
    costs: { wood: 2 },
    costLabel: '2 Kayu',
  },
  {
    mode: 'build_torch',
    tab: 'furniture',
    icon: 'torch',
    label: 'Obor',
    costs: { wood: 1 },
    costLabel: '1 Kayu',
  },
  {
    mode: 'build_flower_pot',
    tab: 'furniture',
    icon: 'flowerPot',
    label: 'Pot Bunga',
    costs: { wood: 1 },
    costLabel: '1 Kayu',
  },
  // Production
  {
    mode: 'build_oven',
    tab: 'production',
    icon: 'oven',
    label: 'Tungku',
    costs: { wood: 2, ore: 1 },
    costLabel: '2K, 1B',
  },
  {
    mode: 'build_smelter',
    tab: 'production',
    icon: 'smelter',
    label: 'Peleburan',
    costs: { wood: 3, ore: 3 },
    costLabel: '3K, 3B',
    minTier: 2,
  },
  {
    mode: 'build_anvil',
    tab: 'production',
    icon: 'anvil',
    label: 'Paron',
    costs: { wood: 2, ironIngot: 2 },
    costLabel: '2K, 2Fe',
    minTier: 2,
  },
  {
    mode: 'build_blast_furnace',
    tab: 'production',
    icon: 'blastFurnace',
    label: 'Tungku Tinggi',
    costs: { wood: 6, ore: 6, ironIngot: 3, ancientBlueprint: 1 },
    costLabel: '6K,6B,3Fe,1BP',
    minTier: 2,
  },
];

export function BuildPanel() {
  const [activeTab, setActiveTab] = useState<BuildTab>('actions');

  const activeTool = useGameStore((s) => s.activeTool);
  const stockpile = useGameStore((s) => s.stockpile);
  const tier = useGameStore((s) => s.tierStatus.tier);
  const lang = useGameStore((s) => s.lang);
  const setActiveTool = useGameStore((s) => s.setActiveTool);
  const queueCookBread = useGameStore((s) => s.queueCookBread);
  const queueSmeltIron = useGameStore((s) => s.queueSmeltIron);
  const queueCraftTool = useGameStore((s) => s.queueCraftTool);
  const closePanel = useGameStore((s) => s.closePanel);

  const t = TEXTS[lang];
  const visibleTools = BUILD_TOOLS.filter((tool) => tool.tab === activeTab);

  const hasEnoughCosts = (costs?: Partial<Record<StockpileKey, number>>): boolean => {
    if (!costs) return true;
    for (const [k, amt] of Object.entries(costs)) {
      if (amt !== undefined && stockpile[k as StockpileKey] < amt) return false;
    }
    return true;
  };

  return (
    <PixelPanel className="side-panel-left">
      <div className="panel-header">
        <span className="panel-header-title">
          <PixelIcon name="house" size={14} />
          <span>Bangun &amp; Aksi</span>
        </span>
        <PixelButton className="close-btn" onClick={closePanel}>
          <PixelIcon name="cross" size={10} />
        </PixelButton>
      </div>

      <div className="panel-tabs">
        <PixelButton
          className="tab-btn"
          active={activeTab === 'actions'}
          onClick={() => setActiveTab('actions')}
        >
          {t.tabActions}
        </PixelButton>
        <PixelButton
          className="tab-btn"
          active={activeTab === 'build'}
          onClick={() => setActiveTab('build')}
        >
          {t.tabBuild}
        </PixelButton>
        <PixelButton
          className="tab-btn"
          active={activeTab === 'furniture'}
          onClick={() => setActiveTab('furniture')}
        >
          {t.tabFurniture}
        </PixelButton>
        <PixelButton
          className="tab-btn"
          active={activeTab === 'production'}
          onClick={() => setActiveTab('production')}
        >
          {t.tabProduction}
        </PixelButton>
      </div>

      <div className="build-grid">
        {visibleTools.map((tool) => {
          const locked = tool.minTier !== undefined && tier < tool.minTier;
          const affordable = hasEnoughCosts(tool.costs);
          return (
            <PixelButton
              key={tool.mode}
              disabled={locked}
              active={activeTool === tool.mode}
              title={locked ? t.unlockTier2 : tool.label}
              className="build-card"
              onClick={() => setActiveTool(tool.mode)}
            >
              <PixelIcon name={locked ? 'lock' : tool.icon} size={16} />
              <span className="build-label">{locked ? `Tier ${tool.minTier}` : tool.label}</span>
              {tool.costLabel && !locked && (
                <span className={`build-cost ${affordable ? '' : 'shortage'}`}>
                  {tool.costLabel}
                </span>
              )}
            </PixelButton>
          );
        })}
      </div>

      {activeTab === 'production' && (
        <div className="recipe-list">
          <PixelButton
            className="recipe-btn"
            disabled={stockpile.wheat < 2}
            onClick={queueCookBread}
          >
            <PixelIcon name="bread" size={14} />
            <span>Masak Roti (2 Gandum → 2 Roti)</span>
          </PixelButton>
          <PixelButton
            className="recipe-btn"
            disabled={tier < 2 || stockpile.ore < 2 || stockpile.wood < 1}
            onClick={queueSmeltIron}
          >
            <PixelIcon name="ironIngot" size={14} />
            <span>Lebur Besi (2 Bijih, 1K → 1 Besi)</span>
          </PixelButton>
          <PixelButton
            className="recipe-btn"
            disabled={tier < 2 || stockpile.ironIngot < 2 || stockpile.wood < 1}
            onClick={queueCraftTool}
          >
            <PixelIcon name="ironTool" size={14} />
            <span>Tempa Alat (2 Besi, 1K → 1 Alat)</span>
          </PixelButton>
        </div>
      )}

      {activeTool !== 'none' && (
        <PixelButton className="clear-tool-btn" onClick={() => setActiveTool('none')}>
          <PixelIcon name="cancel" size={12} />
          <span>Lepas Alat (Mode Kamera)</span>
        </PixelButton>
      )}
    </PixelPanel>
  );
}
