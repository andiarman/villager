import { useCallback, useEffect, useRef, useState } from 'react';
import { worldToChunkCoord } from '../sim/ChunkSystem';
import type { SimulationEngine } from '../sim/SimulationEngine';
import { useGameStore } from '../store/useGameStore';
import { PixelIcon } from './PixelIcons';
import { PixelButton, PixelPanel } from './PixelUI';
import { TEXTS } from './i18n';

const MINIMAP_PX = 176;
const WORLD_MODAL_PX = 520;
const ZOOM_SCALES = [64, 96, 128, 256, 512] as const;

function drawMapSnapshot(
  canvas: HTMLCanvasElement,
  pixelSize: number,
  engine: SimulationEngine,
  originTileX: number,
  originTileY: number,
  spanTiles: number,
  viewportBoundsGetter: (() => { minX: number; minY: number; maxX: number; maxY: number }) | null
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const img = ctx.createImageData(pixelSize, pixelSize);
  const data = img.data;
  const tilesPerPx = spanTiles / pixelSize;

  for (let py = 0; py < pixelSize; py++) {
    const wy = Math.floor(originTileY + py * tilesPerPx);
    const cy = worldToChunkCoord(wy);
    for (let px = 0; px < pixelSize; px++) {
      const wx = Math.floor(originTileX + px * tilesPerPx);
      const idx = (py * pixelSize + px) * 4;

      if (!engine.fogSystem.isExplored(wx, wy)) {
        data[idx] = 52;
        data[idx + 1] = 62;
        data[idx + 2] = 54;
        data[idx + 3] = 255;
        continue;
      }

      const cx = worldToChunkCoord(wx);
      const chunk = engine.grid.chunkSystem.getChunkIfLoaded(cx, cy);
      const tile = chunk ? engine.grid.getTile(wx, wy) : null;

      if (!tile) {
        data[idx] = 110;
        data[idx + 1] = 148;
        data[idx + 2] = 64;
        data[idx + 3] = 255;
        continue;
      }

      if (tile.structure === 'wall_wood' || tile.structure === 'door_wood') {
        data[idx] = 200;
        data[idx + 1] = 138;
        data[idx + 2] = 75;
      } else if (tile.structure === 'bridge_wood') {
        data[idx] = 186;
        data[idx + 1] = 122;
        data[idx + 2] = 62;
      } else if (tile.terrain === 'water') {
        data[idx] = engine.seasonSystem.season === 'WINTER' ? 180 : 82;
        data[idx + 1] = engine.seasonSystem.season === 'WINTER' ? 205 : 142;
        data[idx + 2] = engine.seasonSystem.season === 'WINTER' ? 224 : 163;
      } else if (tile.resource === 'ancient_ruin') {
        data[idx] = 255;
        data[idx + 1] = 213;
        data[idx + 2] = 107;
      } else if (tile.resource === 'cinder_deposit') {
        data[idx] = 255;
        data[idx + 1] = 78;
        data[idx + 2] = 36;
      } else if (tile.structure === 'road_stone') {
        data[idx] = 166;
        data[idx + 1] = 162;
        data[idx + 2] = 154;
      } else if (tile.structure === 'floor_wood' || tile.structure === 'farmland') {
        data[idx] = 138;
        data[idx + 1] = 95;
        data[idx + 2] = 52;
      } else if (tile.prop === 'covenant_hall') {
        data[idx] = 255;
        data[idx + 1] = 213;
        data[idx + 2] = 107;
      } else if (tile.prop === 'watchtower') {
        data[idx] = 255;
        data[idx + 1] = 190;
        data[idx + 2] = 75;
      } else if (tile.resource === 'tree_large' || tile.resource === 'tree_small') {
        data[idx] = 50;
        data[idx + 1] = 94;
        data[idx + 2] = 38;
      } else if (tile.terrain === 'stone') {
        data[idx] = 126;
        data[idx + 1] = 123;
        data[idx + 2] = 118;
      } else {
        data[idx] = 126;
        data[idx + 1] = 168;
        data[idx + 2] = 68;
      }
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  // Active explore flags
  for (const task of engine.taskManager.getAllTasks()) {
    if (task.type !== 'EXPLORE') continue;
    const fx = Math.floor((task.targetX + 0.5 - originTileX) / tilesPerPx);
    const fy = Math.floor((task.targetY + 0.5 - originTileY) / tilesPerPx);
    if (fx >= 0 && fx < pixelSize && fy >= 0 && fy < pixelSize) {
      ctx.fillStyle = '#ffa630';
      ctx.fillRect(fx - 2, fy - 2, 4, 4);
      ctx.fillStyle = '#ffd56b';
      ctx.fillRect(fx - 1, fy - 1, 2, 2);
    }
  }

  // Active Outposts
  for (const outpost of engine.outpostSystem.outposts) {
    const ox = Math.floor((outpost.x + 0.5 - originTileX) / tilesPerPx);
    const oy = Math.floor((outpost.y + 0.5 - originTileY) / tilesPerPx);
    if (ox >= 0 && ox < pixelSize && oy >= 0 && oy < pixelSize) {
      ctx.fillStyle = '#a855f7';
      ctx.fillRect(ox - 2, oy - 2, 5, 5);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(ox - 1, oy - 1, 3, 3);
    }
  }

  // Discovered Tribes
  const tribeColors = {
    rimba: '#2d6a2e',
    penempa: '#b83b28',
    hilir: '#3b78b8',
  } as const;
  for (const tribe of engine.tribeSystem.tribes) {
    if (!tribe.discovered) continue;
    const tx = Math.floor((tribe.homeTile.x + 0.5 - originTileX) / tilesPerPx);
    const ty = Math.floor((tribe.homeTile.y + 0.5 - originTileY) / tilesPerPx);
    if (tx >= 0 && tx < pixelSize && ty >= 0 && ty < pixelSize) {
      ctx.fillStyle = '#f7f3eb';
      ctx.fillRect(tx - 3, ty - 3, 6, 6);
      ctx.fillStyle = tribeColors[tribe.id];
      ctx.fillRect(tx - 2, ty - 2, 4, 4);
    }
  }

  // Villagers
  for (const v of engine.world.entities) {
    const vx = Math.floor((v.position.x - originTileX) / tilesPerPx);
    const vy = Math.floor((v.position.y - originTileY) / tilesPerPx);
    if (vx >= 0 && vx < pixelSize && vy >= 0 && vy < pixelSize) {
      ctx.fillStyle = '#ffd56b';
      ctx.fillRect(vx - 1, vy - 1, 3, 3);
    }
  }

  // Regional Merchant Caravans in explored area
  for (const car of engine.tribeSystem.regionalCaravans) {
    if (!engine.fogSystem.isExplored(Math.floor(car.x), Math.floor(car.y))) continue;
    const cx = Math.floor((car.x - originTileX) / tilesPerPx);
    const cy = Math.floor((car.y - originTileY) / tilesPerPx);
    if (cx >= 0 && cx < pixelSize && cy >= 0 && cy < pixelSize) {
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(cx - 2, cy - 2, 4, 4);
    }
  }

  // Merchant
  const mPos = engine.merchantSystem.pos;
  const mx = Math.floor((mPos.x - originTileX) / tilesPerPx);
  const my = Math.floor((mPos.y - originTileY) / tilesPerPx);
  if (mx >= 0 && mx < pixelSize && my >= 0 && my < pixelSize) {
    ctx.fillStyle = '#60a5fa';
    ctx.fillRect(mx - 1, my - 1, 3, 3);
  }

  // Viewport rectangle
  if (viewportBoundsGetter) {
    const vb = viewportBoundsGetter();
    const rx = (vb.minX - originTileX) / tilesPerPx;
    const ry = (vb.minY - originTileY) / tilesPerPx;
    const rw = (vb.maxX - vb.minX) / tilesPerPx;
    const rh = (vb.maxY - vb.minY) / tilesPerPx;
    ctx.strokeStyle = '#f7f3eb';
    ctx.lineWidth = 1;
    ctx.strokeRect(
      Math.round(rx) + 0.5,
      Math.round(ry) + 0.5,
      Math.max(4, rw),
      Math.max(4, rh)
    );
  }
}

export function Minimap() {
  const [collapsed, setCollapsed] = useState(false);
  const [worldMapOpen, setWorldMapOpen] = useState(false);
  const [zoomIdx, setZoomIdx] = useState(1); // Default 96x96 local view
  const [isDragging, setIsDragging] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const modalCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const engine = useGameStore((s) => s.engine);
  const lang = useGameStore((s) => s.lang);
  const cameraCenterer = useGameStore((s) => s.cameraCenterer);
  const viewportBoundsGetter = useGameStore((s) => s.viewportBoundsGetter);

  const t = TEXTS[lang];
  const spanTiles = ZOOM_SCALES[zoomIdx];

  const getOriginForMini = useCallback((): { ox: number; oy: number } => {
    if (spanTiles >= 512) return { ox: -256, oy: -256 };
    const vb = viewportBoundsGetter?.();
    const cx = vb ? (vb.minX + vb.maxX) / 2 : 28;
    const cy = vb ? (vb.minY + vb.maxY) / 2 : 31;
    return {
      ox: Math.round(cx - spanTiles / 2),
      oy: Math.round(cy - spanTiles / 2),
    };
  }, [spanTiles, viewportBoundsGetter]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'm' || e.key === 'M') {
        if (document.activeElement?.tagName === 'INPUT') return;
        setWorldMapOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if ((collapsed && !worldMapOpen) || !engine) return;

    const tickDraw = () => {
      if (!collapsed && canvasRef.current) {
        const { ox, oy } = getOriginForMini();
        drawMapSnapshot(
          canvasRef.current,
          MINIMAP_PX,
          engine,
          ox,
          oy,
          spanTiles,
          viewportBoundsGetter
        );
      }
      if (worldMapOpen && modalCanvasRef.current) {
        drawMapSnapshot(
          modalCanvasRef.current,
          WORLD_MODAL_PX,
          engine,
          -256,
          -256,
          512,
          viewportBoundsGetter
        );
      }
    };

    tickDraw();
    const timer = window.setInterval(tickDraw, 220);
    return () => window.clearInterval(timer);
  }, [collapsed, worldMapOpen, engine, spanTiles, getOriginForMini, viewportBoundsGetter]);

  const jumpFromMini = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas || !cameraCenterer) return;
    const rect = canvas.getBoundingClientRect();
    const px = Math.max(0, Math.min(MINIMAP_PX, clientX - rect.left));
    const py = Math.max(0, Math.min(MINIMAP_PX, clientY - rect.top));
    const { ox, oy } = getOriginForMini();
    const tilesPerPx = spanTiles / MINIMAP_PX;
    cameraCenterer(ox + px * tilesPerPx, oy + py * tilesPerPx);
  };

  const jumpFromWorldModal = (clientX: number, clientY: number) => {
    const canvas = modalCanvasRef.current;
    if (!canvas || !cameraCenterer) return;
    const rect = canvas.getBoundingClientRect();
    const px = Math.max(0, Math.min(WORLD_MODAL_PX, clientX - rect.left));
    const py = Math.max(0, Math.min(WORLD_MODAL_PX, clientY - rect.top));
    const tilesPerPx = 512 / WORLD_MODAL_PX;
    cameraCenterer(-256 + px * tilesPerPx, -256 + py * tilesPerPx);
  };

  return (
    <>
      {collapsed ? (
        <PixelButton className="minimap-collapse-btn" onClick={() => setCollapsed(false)}>
          {t.minimapTitle} [+]
        </PixelButton>
      ) : (
        <PixelPanel className="minimap-panel">
          <div className="minimap-header">
            <span>
              {t.minimapTitle} ({spanTiles >= 512 ? 'Full' : `${spanTiles}`})
            </span>
            <div className="minimap-header-btns">
              <PixelButton
                className="minimap-ctrl-btn"
                title={t.centerVillage}
                onClick={() => cameraCenterer?.(28, 31)}
              >
                <PixelIcon name="house" size={12} />
              </PixelButton>
              <PixelButton
                className="minimap-ctrl-btn"
                title={t.worldMapTitle}
                onClick={() => setWorldMapOpen(true)}
              >
                M
              </PixelButton>
              <PixelButton className="minimap-ctrl-btn" onClick={() => setCollapsed(true)}>
                -
              </PixelButton>
            </div>
          </div>

          <canvas
            ref={canvasRef}
            width={MINIMAP_PX}
            height={MINIMAP_PX}
            className="minimap-canvas"
            onPointerDown={(e) => {
              setIsDragging(true);
              jumpFromMini(e.clientX, e.clientY);
            }}
            onPointerMove={(e) => {
              if (isDragging) jumpFromMini(e.clientX, e.clientY);
            }}
            onPointerUp={() => setIsDragging(false)}
            onPointerLeave={() => setIsDragging(false)}
          />

          <div className="minimap-footer">
            <PixelButton
              className="minimap-zoom-btn"
              disabled={zoomIdx <= 0}
              onClick={() => setZoomIdx((i) => Math.max(0, i - 1))}
            >
              +
            </PixelButton>
            <PixelButton
              className="minimap-zoom-btn"
              disabled={zoomIdx >= ZOOM_SCALES.length - 1}
              onClick={() => setZoomIdx((i) => Math.min(ZOOM_SCALES.length - 1, i + 1))}
            >
              -
            </PixelButton>
          </div>
        </PixelPanel>
      )}

      {worldMapOpen && (
        <div className="timelapse-backdrop" onClick={() => setWorldMapOpen(false)}>
          <div className="timelapse-modal-wrap" onClick={(e) => e.stopPropagation()}>
            <PixelPanel className="world-map-modal">
              <div className="panel-header">
                <span className="panel-header-title">
                  <PixelIcon name="globe" size={16} />
                  <span>{t.worldMapTitle} (512×512)</span>
                </span>
                <PixelButton className="close-btn" onClick={() => setWorldMapOpen(false)}>
                  <PixelIcon name="cross" size={12} />
                </PixelButton>
              </div>
              <canvas
                ref={modalCanvasRef}
                width={WORLD_MODAL_PX}
                height={WORLD_MODAL_PX}
                className="world-map-canvas"
                onClick={(e) => {
                  jumpFromWorldModal(e.clientX, e.clientY);
                  setWorldMapOpen(false);
                }}
              />
              <div className="world-map-footer">
                <PixelButton
                  onClick={() => {
                    cameraCenterer?.(28, 31);
                    setWorldMapOpen(false);
                  }}
                >
                  <PixelIcon name="house" size={14} />
                  <span>{t.centerVillage}</span>
                </PixelButton>
                <PixelButton onClick={() => setWorldMapOpen(false)}>{t.close}</PixelButton>
              </div>
            </PixelPanel>
          </div>
        </div>
      )}
    </>
  );
}
