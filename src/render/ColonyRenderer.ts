import { Application, Container, Graphics, Sprite, Text, Texture, TextureStyle } from 'pixi.js';
import { chunkKey } from '../sim/ChunkSystem';
import type { SimulationEngine } from '../sim/SimulationEngine';
import {
  CHUNK_SIZE,
  GRID_HEIGHT,
  GRID_WIDTH,
  MAX_CHUNK_COORD,
  MIN_CHUNK_COORD,
  TILE_SIZE,
} from '../sim/types';
import type {
  BedHoverInfo,
  MerchantId,
  RenderSimState,
  RoomInfo,
  SeasonType,
  TaskType,
  TileCell,
  ToolMode,
  VillagerVariant,
  WeatherType,
} from '../sim/types';
import { CameraController } from './CameraController';
import { useGameStore } from '../store/useGameStore';
import { lerpRgbColor, SEASON_PALETTES } from './palette';
import { createColonyTextures, type ColonyTextures } from './PixelArtFactory';

interface OccludableTarget {
  sprite: Sprite;
  baseTileX: number;
  baseTileY: number;
  radiusX: number;
  backRangeY: number;
  hiddenAlpha: number;
  isOccluder: boolean;
}

interface LightSource {
  x: number;
  y: number;
  radius: number;
  phase: number;
  isFurnace?: boolean;
}

interface WorkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  lifeMs: number;
  maxLifeMs: number;
  color: number;
}

interface WeatherParticle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  color: number;
  alpha: number;
}

const WEATHER_POOL_SIZE = 120;

interface VillagerVisual {
  variant: VillagerVariant;
  sprite: Sprite;
  carrySprite: Sprite;
  label: Text;
  idleBubble: Sprite;
  sleepBubble: Sprite;
  coldBubble: Sprite;
  chatBubble: Sprite;
  emoteSprite: Sprite;
  animAccumMs: number;
  frameIndex: number;
  renderX: number;
  renderY: number;
  facingLeft: boolean;
}

interface TribeNpcVisual {
  sprite: Sprite;
  carry: Sprite;
  emote: Sprite;
  renderX: number;
  renderY: number;
}

interface CourierVisual {
  sprite: Sprite;
  carry: Sprite;
  renderX: number;
  renderY: number;
}

interface CaravanVisual {
  vehicle: Sprite;
  npc: Sprite;
  renderX: number;
  renderY: number;
}

interface TaskVisual {
  type: TaskType;
  targetX: number;
  targetY: number;
  ghost: Sprite | null;
  marker: Sprite | null;
  flag: Sprite | null;
}

function interpolatePos(
  curX: number,
  curY: number,
  targetX: number,
  targetY: number,
  alpha: number
): { x: number; y: number } {
  const dx = targetX - curX;
  const dy = targetY - curY;
  const distSq = dx * dx + dy * dy;
  if (distSq > 16 || distSq < 0.000025) {
    return { x: targetX, y: targetY };
  }
  return { x: curX + dx * alpha, y: curY + dy * alpha };
}

function tileHash(x: number, y: number): number {
  const h = (x * 73856093) ^ (y * 19349663) ^ 0x9e3779b9;
  return Math.abs(h) % 100;
}

function clusterNoise(x: number, y: number): number {
  const n = Math.sin(x * 0.34 + y * 0.22) + Math.cos(x * 0.21 - y * 0.39);
  return (n + 2) / 4;
}

export class ColonyRenderer {
  private readonly engine: SimulationEngine;
  private lastTaskOverlayTick = -10;
  private readonly hostElement: HTMLElement;
  private app: Application | null = null;
  private camera: CameraController | null = null;

  private readonly worldContainer = new Container();
  private readonly terrainLayer = new Container();
  private readonly cliffBevelGraphics = new Graphics();
  private readonly floorLayer = new Container();
  private readonly farmlandEdgeGraphics = new Graphics();
  private readonly ySortedLayer = new Container();
  private readonly winterSnowOverlay = new Graphics();
  private readonly seasonalSnowLayer = new Container();
  private readonly seasonalAutumnLayer = new Container();
  private readonly torchMeltGraphics = new Graphics();
  private readonly lightmapCanvas: HTMLCanvasElement;
  private readonly lightmapCtx: CanvasRenderingContext2D | null;
  private readonly lightmapTexture: Texture;
  private readonly lightmapSprite: Sprite;
  private readonly warmGlowCanvas: HTMLCanvasElement;
  private readonly warmGlowCtx: CanvasRenderingContext2D | null;
  private readonly warmGlowTexture: Texture;
  private readonly warmGlowSprite: Sprite;
  private readonly fogLayer = new Container();
  private readonly gridOverlayGraphics = new Graphics();
  private readonly uiOverlayLayer = new Container();
  private readonly taskOverlayContainer = new Container();
  private readonly taskProgressGraphics = new Graphics();
  private readonly particleGraphics = new Graphics();
  private readonly weatherParticleGraphics = new Graphics();
  private readonly ghostContainer = new Container();
  private readonly ghostHighlight = new Graphics();
  private ghostSprite: Sprite | null = null;

  private readonly occludables: OccludableTarget[] = [];
  private readonly treeCanopies: Sprite[] = [];
  private readonly grassSprites: Sprite[] = [];
  private readonly waterSprites: Sprite[] = [];
  private readonly farmlandSprites: Sprite[] = [];
  private readonly wheatSprites: Sprite[] = [];
  private readonly lightSources: LightSource[] = [];
  private waterAnimAccumMs = 0;
  private waterFrameIndex = 0;
  private readonly chunkCache = new Map<
    string,
    {
      cx: number;
      cy: number;
      key: string;
      terrainContainer: Container;
      cliffBevelGraphics: Graphics;
      winterSnowGraphics: Graphics;
      torchMeltGraphics: Graphics;
      floorContainer: Container;
      farmlandEdgeGraphics: Graphics;
      snowContainer: Container;
      autumnContainer: Container;
      fogGraphics: Graphics;
      ySprites: Sprite[];
      grassSprites: Sprite[];
      waterSprites: Sprite[];
      farmlandSprites: Sprite[];
      wheatSprites: Sprite[];
      treeCanopies: Sprite[];
      occludables: OccludableTarget[];
      lightSources: LightSource[];
      revisionBuilt: number;
      attached: boolean;
    }
  >();
  private lastViewportChunkRange = '';
  private lastFogRevision = -1;
  private activeWorldBounds = { minX: 0, minY: 0, width: GRID_WIDTH * TILE_SIZE, height: GRID_HEIGHT * TILE_SIZE };
  private readonly particles: WorkParticle[] = [];
  private readonly weatherPool: WeatherParticle[] = Array.from({ length: WEATHER_POOL_SIZE }, () => ({
    active: false,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    w: 2,
    h: 2,
    color: 0xe3ebf2,
    alpha: 0.7,
  }));
  private particleSpawnAccumMs = 0;
  private emberSpawnAccumMs = 0;
  private breathSpawnAccumMs = 0;
  private weatherSpawnAccumMs = 0;
  private elapsedRenderMs = 0;
  private readonly villagerVisuals = new Map<string, VillagerVisual>();
  private readonly tribeNpcVisuals = new Map<string, TribeNpcVisual>();
  private readonly tribeCourierVisuals = new Map<string, CourierVisual>();
  private readonly caravanVisuals = new Map<string, CaravanVisual>();
  private readonly taskVisuals = new Map<string, TaskVisual>();
  private readonly reusableVisibleKeys = new Set<string>();
  private readonly reusableAliveVillagers = new Set<string>();
  private readonly reusableActiveTribeNpcs = new Set<string>();
  private readonly reusableAliveTribeNpcs = new Set<string>();
  private readonly reusableActiveCouriers = new Set<string>();
  private readonly reusableActiveCaravans = new Set<string>();
  private readonly reusableActiveTasks = new Set<string>();
  private lastSeasonalCacheKey = '';
  private lastWaterWinter: boolean | null = null;
  private waterDirty = true;
  private lightmapAccumMs = 0;
  private lightmapDirty = true;
  private lastLightmapDarkness = -1;
  private lastTaskProgressDrawn = false;
  private merchantRenderX = 0;
  private merchantRenderY = 0;
  private merchantPosInitialized = false;
  private merchantVehicleSprite: Sprite | null = null;
  private merchantSnowSprite: Sprite | null = null;
  private merchantAutumnSprite: Sprite | null = null;
  private merchantSprite: Sprite | null = null;
  private merchantLabel: Text | null = null;
  private lastMerchantId: MerchantId | null = null;
  private merchantAnimAccumMs = 0;
  private merchantCartFrame = 0;
  private merchantIdleFrame = 0;
  private merchantDustAccumMs = 0;
  private merchantDynamicLight: LightSource | null = null;
  private lastGridRevision = -1;

  private proximityHideEnabled = true;
  private toolMode: ToolMode = 'none';
  private hoveredTile: { x: number; y: number } | null = null;
  private isPaintingTool = false;
  private textures: ColonyTextures | null = null;

  private pointerDownPos: { x: number; y: number } | null = null;
  private onHoverRoomChange: ((room: RoomInfo | null) => void) | null = null;
  private onHoverBedChange: ((bed: BedHoverInfo | null) => void) | null = null;
  private onPortraitsReady:
    | ((
        merchants: Record<MerchantId, string>,
        villagers: Record<VillagerVariant, string>
      ) => void)
    | null = null;
  private lastHoveredRoomId: string | null = null;
  private lastHoveredBedKey: string | null = null;
  private readonly onPointerDownBound: (e: PointerEvent) => void;
  private readonly onPointerMoveBound: (e: PointerEvent) => void;
  private readonly onPointerUpBound: (e: PointerEvent) => void;
  private readonly onContextMenuBound: (e: MouseEvent) => void;
  private isDestroyed = false;

  constructor(engine: SimulationEngine, hostElement: HTMLElement) {
    this.engine = engine;
    this.hostElement = hostElement;
    this.ySortedLayer.sortableChildren = true;

    this.onPointerDownBound = this.onCanvasPointerDown.bind(this);
    this.onPointerMoveBound = this.onCanvasPointerMove.bind(this);
    this.onPointerUpBound = this.onCanvasPointerUp.bind(this);
    this.onContextMenuBound = (e: MouseEvent) => e.preventDefault();

    const lmW = (GRID_WIDTH * TILE_SIZE) / 2;
    const lmH = (GRID_HEIGHT * TILE_SIZE) / 2;

    this.lightmapCanvas = document.createElement('canvas');
    this.lightmapCanvas.width = lmW;
    this.lightmapCanvas.height = lmH;
    this.lightmapCtx = this.lightmapCanvas.getContext('2d');
    this.lightmapTexture = Texture.from(this.lightmapCanvas);
    this.lightmapSprite = new Sprite(this.lightmapTexture);
    this.lightmapSprite.scale.set(2);
    this.lightmapSprite.blendMode = 'multiply';
    this.lightmapSprite.visible = false;

    this.warmGlowCanvas = document.createElement('canvas');
    this.warmGlowCanvas.width = lmW;
    this.warmGlowCanvas.height = lmH;
    this.warmGlowCtx = this.warmGlowCanvas.getContext('2d');
    this.warmGlowTexture = Texture.from(this.warmGlowCanvas);
    this.warmGlowSprite = new Sprite(this.warmGlowTexture);
    this.warmGlowSprite.scale.set(2);
    this.warmGlowSprite.blendMode = 'add';
    this.warmGlowSprite.alpha = 0.16;
    this.warmGlowSprite.visible = false;
  }

  public async init(initialGridVisible: boolean, initialProximityHide: boolean): Promise<void> {
    TextureStyle.defaultOptions.scaleMode = 'nearest';
    this.proximityHideEnabled = initialProximityHide;

    const app = new Application();
    await app.init({
      resizeTo: this.hostElement,
      backgroundColor: 0x1b2632,
      antialias: false,
      roundPixels: true,
      resolution: window.devicePixelRatio || 1,
      autoDensity: true,
    });

    if (this.isDestroyed) {
      app.destroy(true, { children: true });
      return;
    }

    this.app = app;
    app.canvas.style.imageRendering = 'pixelated';
    app.canvas.style.cursor = 'grab';
    this.hostElement.appendChild(app.canvas);

    this.textures = createColonyTextures();
    this.onPortraitsReady?.(this.textures.merchantPortraits, this.textures.villagerPortraits);

    this.ghostContainer.addChild(this.ghostHighlight);
    this.uiOverlayLayer.addChild(
      this.taskOverlayContainer,
      this.taskProgressGraphics,
      this.ghostContainer
    );
    this.worldContainer.addChild(
      this.terrainLayer,
      this.cliffBevelGraphics,
      this.winterSnowOverlay,
      this.torchMeltGraphics,
      this.floorLayer,
      this.farmlandEdgeGraphics,
      this.ySortedLayer,
      this.seasonalAutumnLayer,
      this.seasonalSnowLayer,
      this.particleGraphics,
      this.weatherParticleGraphics,
      this.lightmapSprite,
      this.warmGlowSprite,
      this.fogLayer,
      this.gridOverlayGraphics,
      this.uiOverlayLayer
    );
    app.stage.addChild(this.worldContainer);
    this.fogLayer.visible = false;

    this.camera = new CameraController(this.worldContainer, app.canvas);
    this.camera.centerOnTile(28, 31, this.hostElement.clientWidth, this.hostElement.clientHeight);
    this.camera.setOnManualInteract(() => {
      if (useGameStore.getState().followTarget) {
        useGameStore.getState().setFollowTarget(null);
      }
    });

    this.syncVisibleChunks(0, 0);
    this.syncVillagerEntities();
    this.buildMerchantNpc();
    this.gridOverlayGraphics.visible = initialGridVisible;

    app.canvas.addEventListener('pointerdown', this.onPointerDownBound);
    app.canvas.addEventListener('pointermove', this.onPointerMoveBound);
    window.addEventListener('pointerup', this.onPointerUpBound);
    app.canvas.addEventListener('contextmenu', this.onContextMenuBound);

    app.ticker.add((ticker) => {
      const dt = Math.min(ticker.deltaMS, 50);
      this.engine.step(ticker.deltaMS);
      const state = this.engine.getRenderState();
      const gridChangedThisFrame = state.gridRevision !== this.lastGridRevision;
      this.syncVisibleChunks(state.gridRevision, state.fogRevision);
      this.elapsedRenderMs += dt;
      this.syncVillagerEntities();
      this.syncVillagersAndOcclusion(dt, state.tick, state.speed);
      this.syncTribeVillagers(dt, state.speed);
      this.syncMerchantNpc(state, dt);

      const follow = useGameStore.getState().followTarget;
      if (follow && this.camera) {
        let fx: number | null = null;
        let fy: number | null = null;
        if (follow.kind === 'villager') {
          const vis = this.villagerVisuals.get(follow.id);
          if (vis) {
            fx = vis.renderX;
            fy = vis.renderY;
          }
        } else if (follow.kind === 'tribe_villager') {
          const tvVis = this.tribeNpcVisuals.get(follow.id);
          if (tvVis) {
            fx = tvVis.renderX;
            fy = tvVis.renderY;
          } else {
            const tv = this.engine.tribeSystem.tribeVillagers.find((item) => item.id === follow.id);
            if (tv) {
              fx = tv.x;
              fy = tv.y;
            }
          }
        } else if (follow.kind === 'caravan') {
          const cVis = this.caravanVisuals.get(follow.id);
          if (cVis) {
            fx = cVis.renderX;
            fy = cVis.renderY;
          } else {
            const rc = this.engine.tribeSystem.regionalCaravans.find((item) => item.id === follow.id);
            if (rc) {
              fx = rc.x;
              fy = rc.y;
            }
          }
        }
        if (fx !== null && fy !== null) {
          this.camera.smoothFollowTile(
            fx,
            fy,
            this.hostElement.clientWidth,
            this.hostElement.clientHeight,
            dt
          );
        } else {
          useGameStore.getState().setFollowTarget(null);
        }
      }

      if (Math.abs(state.tick - this.lastTaskOverlayTick) >= 2 || gridChangedThisFrame) {
        this.lastTaskOverlayTick = state.tick;
        this.syncTaskOverlays(state.observerMode);
      }
      this.syncGhostPreview();
      this.updateParticles(dt, state.isNight, state.season);
      this.updateSeasonalVisuals(state.season, state.nextSeason, state.seasonTransition);
      this.updateWaterAnimation(dt, state.season);
      this.updateWeatherParticles(dt, state.season, state.weather, state.isNight);
      this.updateDayNightLighting(dt, state.timeOfDay, state.weather, state.furnacesLit);
    });
  }

  private screenToTile(clientX: number, clientY: number): { x: number; y: number } | null {
    if (!this.app) return null;
    const rect = this.app.canvas.getBoundingClientRect();
    const screenX = clientX - rect.left;
    const screenY = clientY - rect.top;
    const worldX = (screenX - this.worldContainer.position.x) / this.worldContainer.scale.x;
    const worldY = (screenY - this.worldContainer.position.y) / this.worldContainer.scale.y;
    const tx = Math.floor(worldX / TILE_SIZE);
    const ty = Math.floor(worldY / TILE_SIZE);
    if (!this.engine.grid.inBounds(tx, ty)) return null;
    return { x: tx, y: ty };
  }

  private onCanvasPointerDown(e: PointerEvent): void {
    if (e.button !== 0) return;
    this.pointerDownPos = { x: e.clientX, y: e.clientY };

    if (this.toolMode !== 'none') {
      this.isPaintingTool = true;
      const tile = this.screenToTile(e.clientX, e.clientY);
      if (tile) {
        this.hoveredTile = tile;
        this.engine.applyToolAtTile(this.toolMode, tile.x, tile.y);
      }
    }
  }

  public setHoverRoomListener(cb: ((room: RoomInfo | null) => void) | null): void {
    this.onHoverRoomChange = cb;
  }

  public setHoverBedListener(cb: ((bed: BedHoverInfo | null) => void) | null): void {
    this.onHoverBedChange = cb;
  }

  public setPortraitsReadyListener(
    cb:
      | ((
          merchants: Record<MerchantId, string>,
          villagers: Record<VillagerVariant, string>
        ) => void)
      | null
  ): void {
    this.onPortraitsReady = cb;
    if (cb && this.textures) {
      cb(this.textures.merchantPortraits, this.textures.villagerPortraits);
    }
  }

  private onCanvasPointerMove(e: PointerEvent): void {
    const tile = this.screenToTile(e.clientX, e.clientY);
    this.hoveredTile = tile;
    if (this.onHoverRoomChange) {
      const room = tile
        ? this.engine.roomSystem.getRoomAtTile(tile.x, tile.y, this.engine.grid.width)
        : null;
      const roomId = room ? room.id : null;
      if (roomId !== this.lastHoveredRoomId) {
        this.lastHoveredRoomId = roomId;
        this.onHoverRoomChange(room);
      }
    }
    if (this.onHoverBedChange) {
      const bed = tile ? this.engine.getBedHoverInfo(tile.x, tile.y) : null;
      const bedKey = bed ? `${bed.x},${bed.y}:${bed.ownerId ?? ''}` : null;
      if (bedKey !== this.lastHoveredBedKey) {
        this.lastHoveredBedKey = bedKey;
        this.onHoverBedChange(bed);
      }
    }
    if (this.isPaintingTool && this.toolMode !== 'none' && tile) {
      this.engine.applyToolAtTile(this.toolMode, tile.x, tile.y);
    }
  }

  private onCanvasPointerUp(e: PointerEvent): void {
    this.isPaintingTool = false;
    if (e.button !== 0 || !this.pointerDownPos) return;
    const dist = Math.hypot(e.clientX - this.pointerDownPos.x, e.clientY - this.pointerDownPos.y);
    this.pointerDownPos = null;

    if (this.toolMode === 'none' && dist <= 5) {
      if (this.app) {
        const rect = this.app.canvas.getBoundingClientRect();
        const wx =
          (e.clientX - rect.left - this.worldContainer.position.x) /
          (this.worldContainer.scale.x * TILE_SIZE);
        const wy =
          (e.clientY - rect.top - this.worldContainer.position.y) /
          (this.worldContainer.scale.y * TILE_SIZE);
        for (const v of this.engine.world.entities) {
          if (Math.hypot(v.position.x - wx, v.position.y - wy) <= 1.25) {
            useGameStore.getState().setFollowTarget({ kind: 'villager', id: v.id, label: v.name });
            return;
          }
        }
        for (const tv of this.engine.tribeSystem.tribeVillagers) {
          if (Math.hypot(tv.x - wx, tv.y - wy) <= 1.25) {
            useGameStore
              .getState()
              .setFollowTarget({ kind: 'tribe_villager', id: tv.id, label: tv.name });
            return;
          }
        }
        for (const rc of this.engine.tribeSystem.regionalCaravans) {
          if (Math.hypot(rc.x - wx, rc.y - wy) <= 1.5) {
            useGameStore
              .getState()
              .setFollowTarget({ kind: 'caravan', id: rc.id, label: `Karavan ${rc.toTribeId}` });
            return;
          }
        }
      }
    }
  }

  public setGridVisible(visible: boolean): void {
    this.gridOverlayGraphics.visible = visible;
  }

  public setProximityHideEnabled(enabled: boolean): void {
    this.proximityHideEnabled = enabled;
  }

  public setToolMode(mode: ToolMode): void {
    this.toolMode = mode;
    this.camera?.setLeftDragPanEnabled(mode === 'none');
    if (mode === 'none') {
      this.ghostContainer.visible = false;
    }
  }

  public captureVillagePhoto(): string | null {
    if (!this.app) return null;
    const prevUiVisible = this.uiOverlayLayer.visible;
    const prevGridVisible = this.gridOverlayGraphics.visible;
    try {
      this.uiOverlayLayer.visible = false;
      this.gridOverlayGraphics.visible = false;
      const canvas = this.app.renderer.extract.canvas(this.app.stage);
      if ('toDataURL' in canvas && typeof canvas.toDataURL === 'function') {
        return canvas.toDataURL('image/png');
      }
      return null;
    } finally {
      this.uiOverlayLayer.visible = prevUiVisible;
      this.gridOverlayGraphics.visible = prevGridVisible;
    }
  }

  public captureTimelapseFrame(): string | null {
    if (!this.app) return null;
    const prevUiVisible = this.uiOverlayLayer.visible;
    const prevGridVisible = this.gridOverlayGraphics.visible;
    try {
      this.uiOverlayLayer.visible = false;
      this.gridOverlayGraphics.visible = false;
      const extracted = this.app.renderer.extract.canvas(this.app.stage);
      const out = document.createElement('canvas');
      out.width = 480;
      out.height = 480;
      const ctx = out.getContext('2d');
      if (!ctx) return null;
      ctx.imageSmoothingEnabled = false;
      const srcW = extracted.width || 480;
      const srcH = extracted.height || 480;
      const size = Math.min(srcW, srcH);
      const sx = Math.max(0, Math.floor((srcW - size) / 2));
      const sy = Math.max(0, Math.floor((srcH - size) / 2));
      ctx.drawImage(extracted as CanvasImageSource, sx, sy, size, size, 0, 0, 480, 480);
      return out.toDataURL('image/webp', 0.75);
    } finally {
      this.uiOverlayLayer.visible = prevUiVisible;
      this.gridOverlayGraphics.visible = prevGridVisible;
    }
  }

  public getCameraFocus(): { tileX: number; tileY: number; zoom: number } {
    const zoom = this.worldContainer.scale.x || 1;
    const centerScreenX = this.hostElement.clientWidth / 2;
    const centerScreenY = this.hostElement.clientHeight / 2;
    const worldX = (centerScreenX - this.worldContainer.position.x) / zoom;
    const worldY = (centerScreenY - this.worldContainer.position.y) / zoom;
    return {
      tileX: worldX / TILE_SIZE,
      tileY: worldY / TILE_SIZE,
      zoom,
    };
  }

  public centerOnTile(tileX: number, tileY: number): void {
    this.camera?.centerOnTile(
      tileX,
      tileY,
      this.hostElement.clientWidth,
      this.hostElement.clientHeight
    );
  }

  public getViewportTileBounds(): { minX: number; minY: number; maxX: number; maxY: number } {
    if (!this.camera) return { minX: 0, minY: 0, maxX: 60, maxY: 60 };
    const b = this.camera.getViewportWorldBounds(
      this.hostElement.clientWidth,
      this.hostElement.clientHeight
    );
    return {
      minX: b.minX / TILE_SIZE,
      minY: b.minY / TILE_SIZE,
      maxX: b.maxX / TILE_SIZE,
      maxY: b.maxY / TILE_SIZE,
    };
  }

  private updateParticles(deltaMS: number, isNight: boolean, season: SeasonType): void {
    const isSimRunning = this.engine.getSpeed() > 0;
    if (isSimRunning) {
      this.particleSpawnAccumMs += deltaMS * this.engine.getSpeed();
      if (this.particleSpawnAccumMs >= 160) {
        this.particleSpawnAccumMs = 0;
        for (const v of this.engine.world.entities) {
          if (v.taskState !== 'WORKING' || !v.currentTaskId) continue;
          const task = this.engine.taskManager.getTask(v.currentTaskId);
          if (!task) continue;
          const color =
            task.type === 'chop_tree'
              ? 0x93bd53
              : task.type === 'mine_ore'
                ? 0xffd56b
                : task.type === 'harvest_wheat'
                  ? 0xf7d360
                  : 0xdba05e;
          this.particles.push({
            x: v.position.x * TILE_SIZE + (Math.random() - 0.5) * 6,
            y: v.position.y * TILE_SIZE - 8,
            vx: (Math.random() - 0.5) * 0.025,
            vy: -0.02 - Math.random() * 0.02,
            lifeMs: 0,
            maxLifeMs: 420,
            color,
          });
        }
      }

      if (season === 'WINTER') {
        this.breathSpawnAccumMs += deltaMS;
        if (this.breathSpawnAccumMs >= 650) {
          this.breathSpawnAccumMs = 0;
          for (const v of this.engine.world.entities) {
            const tile = this.engine.grid.getTile(Math.floor(v.position.x), Math.floor(v.position.y));
            if (tile?.structure === 'floor_wood') continue;
            this.particles.push({
              x: v.position.x * TILE_SIZE + 1,
              y: v.position.y * TILE_SIZE - 13,
              vx: 0.006,
              vy: -0.012,
              lifeMs: 0,
              maxLifeMs: 550,
              color: 0xe3ebf2,
            });
          }
        }
      }

      if (isNight) {
        this.emberSpawnAccumMs += deltaMS;
        if (this.emberSpawnAccumMs >= 320) {
          this.emberSpawnAccumMs = 0;
          const spawnEmber = (light: LightSource) => {
            if (Math.random() < 0.65 && this.particles.length < 180) {
              this.particles.push({
                x: light.x + (Math.random() - 0.5) * 4,
                y: light.y,
                vx: (Math.random() - 0.5) * 0.008,
                vy: -0.015 - Math.random() * 0.01,
                lifeMs: 0,
                maxLifeMs: 650,
                color: Math.random() < 0.5 ? 0xffb84d : 0xffd56b,
              });
            }
          };
          for (let i = 0; i < this.lightSources.length; i++) {
            spawnEmber(this.lightSources[i]);
          }
          if (this.merchantDynamicLight) {
            spawnEmber(this.merchantDynamicLight);
          }
        }
      }
    }

    this.particleGraphics.clear();
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.lifeMs += deltaMS;
      if (p.lifeMs >= p.maxLifeMs) {
        this.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * deltaMS;
      p.y += p.vy * deltaMS;
      const alpha = 1 - p.lifeMs / p.maxLifeMs;
      this.particleGraphics
        .rect(Math.round(p.x), Math.round(p.y), 2, 2)
        .fill({ color: p.color, alpha });
    }
  }

  private updateSeasonalVisuals(
    season: SeasonType,
    nextSeason: SeasonType,
    blend: number
  ): void {
    const blendStep = Math.round(blend * 100);
    const cacheKey = `${season}|${nextSeason}|${blendStep}`;
    if (cacheKey === this.lastSeasonalCacheKey) return;
    this.lastSeasonalCacheKey = cacheKey;

    const cur = SEASON_PALETTES[season];
    const nxt = SEASON_PALETTES[nextSeason];
    const grassTint = blend > 0 ? lerpRgbColor(cur.grassTint, nxt.grassTint, blend) : cur.grassTint;
    const canopyTint = blend > 0 ? lerpRgbColor(cur.canopyTint, nxt.canopyTint, blend) : cur.canopyTint;
    const farmlandTint =
      blend > 0 ? lerpRgbColor(cur.farmlandTint, nxt.farmlandTint, blend) : cur.farmlandTint;
    const wheatTint = blend > 0 ? lerpRgbColor(cur.wheatTint, nxt.wheatTint, blend) : cur.wheatTint;
    const snowAlpha = cur.snowAlpha + (nxt.snowAlpha - cur.snowAlpha) * blend;
    const autumnAlpha = cur.autumnAlpha + (nxt.autumnAlpha - cur.autumnAlpha) * blend;

    for (let i = 0; i < this.grassSprites.length; i++) this.grassSprites[i].tint = grassTint;
    this.cliffBevelGraphics.tint = grassTint;
    for (let i = 0; i < this.treeCanopies.length; i++) this.treeCanopies[i].tint = canopyTint;
    for (let i = 0; i < this.farmlandSprites.length; i++) this.farmlandSprites[i].tint = farmlandTint;
    for (let i = 0; i < this.wheatSprites.length; i++) this.wheatSprites[i].tint = wheatTint;

    this.seasonalSnowLayer.alpha = snowAlpha;
    this.seasonalAutumnLayer.alpha = autumnAlpha;
    this.torchMeltGraphics.alpha = snowAlpha;
    this.winterSnowOverlay.alpha = snowAlpha > 0.05 ? Math.min(0.85, snowAlpha * 0.9) : 0;
  }

  private updateWeatherParticles(
    deltaMS: number,
    season: SeasonType,
    weather: WeatherType,
    isNight: boolean
  ): void {
    const isRunning = this.engine.getSpeed() > 0;
    const mapW = GRID_WIDTH * TILE_SIZE;
    const mapH = GRID_HEIGHT * TILE_SIZE;

    if (isRunning) {
      this.weatherSpawnAccumMs += deltaMS * this.engine.getSpeed();
      const spawnInterval =
        weather === 'HEAVY_STORM' || weather === 'BLIZZARD'
          ? 18
          : weather === 'LIGHT_RAIN' || weather === 'LIGHT_SNOW' || weather === 'GALE'
            ? 35
            : 130;

      if (this.weatherSpawnAccumMs >= spawnInterval) {
        this.weatherSpawnAccumMs = 0;
        const slot = this.weatherPool.find((p) => !p.active);
        if (slot) {
          slot.active = true;
          slot.x = Math.random() * mapW;
          slot.y = Math.random() * mapH * 0.85;

          if (weather === 'LIGHT_RAIN' || weather === 'HEAVY_STORM') {
            slot.vx = weather === 'HEAVY_STORM' ? -0.14 : -0.06;
            slot.vy = weather === 'HEAVY_STORM' ? 0.34 : 0.22;
            slot.w = 1;
            slot.h = weather === 'HEAVY_STORM' ? 5 : 4;
            slot.color = 0xa9cbe0;
            slot.alpha = weather === 'HEAVY_STORM' ? 0.72 : 0.52;
          } else if (weather === 'LIGHT_SNOW' || weather === 'BLIZZARD' || season === 'WINTER') {
            slot.vx = weather === 'BLIZZARD' ? -0.16 : -0.02 + Math.random() * 0.04;
            slot.vy = weather === 'BLIZZARD' ? 0.14 : 0.045;
            slot.w = 2;
            slot.h = 2;
            slot.color = 0xe3ebf2;
            slot.alpha = 0.8;
          } else if (isNight && (season === 'SPRING' || season === 'SUMMER')) {
            // Fireflies at night
            slot.vx = (Math.random() - 0.5) * 0.02;
            slot.vy = (Math.random() - 0.5) * 0.02;
            slot.w = 2;
            slot.h = 2;
            slot.color = 0xffeb75;
            slot.alpha = 0.85;
          } else {
            // Spring blossom petals / Autumn falling leaves
            slot.vx = weather === 'GALE' ? -0.12 : -0.015 + Math.random() * 0.03;
            slot.vy = weather === 'GALE' ? 0.07 : 0.025;
            slot.w = 2;
            slot.h = 2;
            slot.color = SEASON_PALETTES[season].petalColor;
            slot.alpha = 0.75;
          }
        }
      }
    }

    this.weatherParticleGraphics.clear();
    for (const p of this.weatherPool) {
      if (!p.active) continue;
      if (isRunning) {
        p.x += p.vx * deltaMS;
        p.y += p.vy * deltaMS;
      }
      if (p.x < 0 || p.x > mapW || p.y < 0 || p.y > mapH) {
        p.active = false;
        continue;
      }
      this.weatherParticleGraphics
        .rect(Math.round(p.x), Math.round(p.y), p.w, p.h)
        .fill({ color: p.color, alpha: p.alpha });
    }
  }

  private updateDayNightLighting(
    deltaMS: number,
    timeOfDay: number,
    weather: WeatherType,
    furnacesLit: boolean
  ): void {
    const d = this.engine.seasonSystem.getDaylightRange();
    let darkness = 0;
    if (timeOfDay >= d.duskStart && timeOfDay < d.nightStart) {
      const t = (timeOfDay - d.duskStart) / (d.nightStart - d.duskStart);
      darkness = t * 0.78;
    } else if (timeOfDay >= d.nightStart || timeOfDay < d.dawnStart) {
      darkness = 0.78;
    } else if (timeOfDay >= d.dawnStart && timeOfDay < d.dayStart) {
      const t = 1 - (timeOfDay - d.dawnStart) / (d.dayStart - d.dawnStart);
      darkness = t * 0.78;
    }

    if (weather === 'HEAVY_STORM' || weather === 'BLIZZARD') {
      darkness = Math.max(darkness, 0.35);
    }

    if (darkness <= 0.01 || !this.lightmapCtx || !this.warmGlowCtx) {
      this.lightmapSprite.visible = false;
      this.warmGlowSprite.visible = false;
      this.lastLightmapDarkness = 0;
      return;
    }

    this.lightmapSprite.visible = true;
    this.warmGlowSprite.visible = true;

    // Throttle lightmap canvas redraw & GPU texture upload to ~20 Hz (50ms) unless camera/darkness changed.
    this.lightmapAccumMs += deltaMS;
    const darknessDelta = Math.abs(darkness - this.lastLightmapDarkness);
    if (!this.lightmapDirty && darknessDelta < 0.015 && this.lightmapAccumMs < 50) {
      return;
    }
    this.lightmapAccumMs = 0;
    this.lightmapDirty = false;
    this.lastLightmapDarkness = darkness;

    const w = this.lightmapCanvas.width;
    const h = this.lightmapCanvas.height;
    const ctx = this.lightmapCtx;

    // 1. Fill Darkness Lightmap with cool midnight indigo (#18203d)
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = `rgba(24, 32, 61, ${darkness.toFixed(3)})`;
    ctx.fillRect(0, 0, w, h);

    const { minX, minY, width: worldW, height: worldH } = this.activeWorldBounds;
    this.lightmapSprite.position.set(minX, minY);
    this.lightmapSprite.width = worldW;
    this.lightmapSprite.height = worldH;
    this.warmGlowSprite.position.set(minX, minY);
    this.warmGlowSprite.width = worldW;
    this.warmGlowSprite.height = worldH;

    const scaleX = w / Math.max(1, worldW);
    const scaleY = h / Math.max(1, worldH);

    // 2. Punch soft radial gradients out of lightmap using destination-out
    ctx.globalCompositeOperation = 'destination-out';
    const glowCtx = this.warmGlowCtx;
    glowCtx.clearRect(0, 0, w, h);

    const drawLight = (light: LightSource) => {
      if (light.isFurnace && !furnacesLit) return;
      const flicker =
        1 +
        Math.sin(this.elapsedRenderMs * 0.008 + light.phase) * 0.035 +
        Math.sin(this.elapsedRenderMs * 0.023 + light.phase * 2.1) * 0.015;
      const lx = (light.x - minX) * scaleX;
      const ly = (light.y - minY) * scaleY;
      const r = light.radius * scaleX * flicker;

      const punch = ctx.createRadialGradient(lx, ly, 0, lx, ly, r);
      punch.addColorStop(0, 'rgba(0, 0, 0, 1)');
      punch.addColorStop(0.45, 'rgba(0, 0, 0, 0.75)');
      punch.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = punch;
      ctx.beginPath();
      ctx.arc(lx, ly, r, 0, Math.PI * 2);
      ctx.fill();

      // 3. Soft warm amber glow layer (blendMode: 'add', low alpha 0.14-0.18)
      const glowR = r * 0.95;
      const glow = glowCtx.createRadialGradient(lx, ly, 0, lx, ly, glowR);
      glow.addColorStop(0, 'rgba(255, 158, 61, 0.95)');
      glow.addColorStop(0.5, 'rgba(255, 158, 61, 0.35)');
      glow.addColorStop(1, 'rgba(255, 158, 61, 0)');
      glowCtx.fillStyle = glow;
      glowCtx.beginPath();
      glowCtx.arc(lx, ly, glowR, 0, Math.PI * 2);
      glowCtx.fill();
    };

    for (let i = 0; i < this.lightSources.length; i++) {
      drawLight(this.lightSources[i]);
    }
    if (this.merchantDynamicLight) {
      drawLight(this.merchantDynamicLight);
    }

    this.warmGlowSprite.alpha = Math.min(0.18, (darkness / 0.78) * 0.16);
    this.lightmapTexture.source.update();
    this.warmGlowTexture.source.update();
  }

  private syncVisibleChunks(gridRevision: number, fogRevision: number): void {
    if (!this.textures || !this.camera) return;

    const bounds = this.camera.getViewportWorldBounds(
      this.hostElement.clientWidth,
      this.hostElement.clientHeight
    );
    this.engine.setCameraFocus(
      (bounds.minX + bounds.maxX) / (2 * TILE_SIZE),
      (bounds.minY + bounds.maxY) / (2 * TILE_SIZE)
    );
    const chunkPx = CHUNK_SIZE * TILE_SIZE;
    const minCx = Math.max(MIN_CHUNK_COORD, Math.floor(bounds.minX / chunkPx) - 1);
    const maxCx = Math.min(MAX_CHUNK_COORD, Math.floor(bounds.maxX / chunkPx) + 1);
    const minCy = Math.max(MIN_CHUNK_COORD, Math.floor(bounds.minY / chunkPx) - 1);
    const maxCy = Math.min(MAX_CHUNK_COORD, Math.floor(bounds.maxY / chunkPx) + 1);

    const rangeKey = `${minCx},${maxCx},${minCy},${maxCy}`;
    const rangeChanged = rangeKey !== this.lastViewportChunkRange;
    const revisionChanged = gridRevision !== this.lastGridRevision;
    const fogChanged = fogRevision !== this.lastFogRevision;
    if (!rangeChanged && !revisionChanged) {
      if (fogChanged) {
        this.lastFogRevision = fogRevision;
        this.redrawVisibleFog(minCx, maxCx, minCy, maxCy);
      }
      return;
    }

    // Fast path: when gridRevision bumped from an off-screen chunk (e.g. distant tribe),
    // verify whether ANY visible chunk actually changed its per-chunk revision before rebuilding anything.
    if (!rangeChanged && revisionChanged) {
      let anyVisibleDirty = false;
      for (let cy = minCy; cy <= maxCy && !anyVisibleDirty; cy++) {
        for (let cx = minCx; cx <= maxCx; cx++) {
          const key = chunkKey(cx, cy);
          const existing = this.chunkCache.get(key);
          const worldChunk = this.engine.grid.chunkSystem.getChunkIfLoaded(cx, cy);
          const targetRev = worldChunk ? worldChunk.revision : 0;
          if (!existing || !existing.attached || existing.revisionBuilt !== targetRev) {
            anyVisibleDirty = true;
            break;
          }
        }
      }
      this.lastGridRevision = gridRevision;
      if (!anyVisibleDirty) {
        if (fogChanged) {
          this.lastFogRevision = fogRevision;
          this.redrawVisibleFog(minCx, maxCx, minCy, maxCy);
        }
        return;
      }
    }

    this.lastViewportChunkRange = rangeKey;
    this.lastGridRevision = gridRevision;
    this.lastFogRevision = fogRevision;

    this.activeWorldBounds = {
      minX: minCx * chunkPx,
      minY: minCy * chunkPx,
      width: (maxCx - minCx + 1) * chunkPx,
      height: (maxCy - minCy + 1) * chunkPx,
    };

    this.reusableVisibleKeys.clear();
    for (let cy = minCy; cy <= maxCy; cy++) {
      for (let cx = minCx; cx <= maxCx; cx++) {
        this.reusableVisibleKeys.add(chunkKey(cx, cy));
      }
    }

    // 1. Detach chunks that moved outside viewport
    for (const [key, entry] of this.chunkCache.entries()) {
      if (!this.reusableVisibleKeys.has(key) && entry.attached) {
        this.detachChunkEntry(entry);
      }
    }

    // 2. Evict oldest detached chunks if cache exceeds 64
    if (this.chunkCache.size > 64) {
      for (const [key, entry] of this.chunkCache.entries()) {
        if (!entry.attached) {
          this.destroyChunkEntry(entry);
          this.chunkCache.delete(key);
          if (this.chunkCache.size <= 64) break;
        }
      }
    }

    // 3. Build or attach ONLY visible chunks whose own per-chunk revision changed
    for (let cy = minCy; cy <= maxCy; cy++) {
      for (let cx = minCx; cx <= maxCx; cx++) {
        const key = chunkKey(cx, cy);
        const existing = this.chunkCache.get(key);
        const worldChunk = this.engine.grid.chunkSystem.getOrCreateChunk(cx, cy);
        const targetRev = worldChunk ? worldChunk.revision : 0;
        const needsRebuild = !existing || existing.revisionBuilt !== targetRev;
        if (needsRebuild) {
          if (existing) {
            if (existing.attached) this.detachChunkEntry(existing);
            this.destroyChunkEntry(existing);
          }
          const built = this.buildChunkEntry(cx, cy, key, targetRev);
          if (built) {
            this.chunkCache.set(key, built);
            this.attachChunkEntry(built);
          }
        } else if (!existing.attached) {
          this.attachChunkEntry(existing);
        }
      }
    }

    // 4. Rebuild active lists ONLY from visible chunks
    this.grassSprites.length = 0;
    this.waterSprites.length = 0;
    this.farmlandSprites.length = 0;
    this.wheatSprites.length = 0;
    this.treeCanopies.length = 0;
    this.occludables.length = 0;
    this.lightSources.length = 0;

    for (const key of this.reusableVisibleKeys) {
      const entry = this.chunkCache.get(key);
      if (!entry || !entry.attached) continue;
      this.grassSprites.push(...entry.grassSprites);
      this.waterSprites.push(...entry.waterSprites);
      this.farmlandSprites.push(...entry.farmlandSprites);
      this.wheatSprites.push(...entry.wheatSprites);
      this.treeCanopies.push(...entry.treeCanopies);
      this.occludables.push(...entry.occludables);
      this.lightSources.push(...entry.lightSources);
    }

    // Invalidate seasonal/water/lightmap caches so freshly built/attached chunks pick up tints immediately
    this.lastSeasonalCacheKey = '';
    this.waterDirty = true;
    this.lightmapDirty = true;

    if (rangeChanged) {
      this.drawGridOverlayForRange(minCx, maxCx, minCy, maxCy);
    }
    this.redrawVisibleFog(minCx, maxCx, minCy, maxCy);
  }

  private redrawVisibleFog(minCx: number, maxCx: number, minCy: number, maxCy: number): void {
    if (this.engine.fogSystem.allRevealed) return;
    for (let cy = minCy; cy <= maxCy; cy++) {
      for (let cx = minCx; cx <= maxCx; cx++) {
        const entry = this.chunkCache.get(chunkKey(cx, cy));
        if (!entry) continue;
        const g = entry.fogGraphics;
        g.clear();
        if (this.engine.fogSystem.allRevealed) continue;

        const baseX = cx * CHUNK_SIZE;
        const baseY = cy * CHUNK_SIZE;
        for (let ly = 0; ly < CHUNK_SIZE; ly++) {
          const wy = baseY + ly;
          for (let lx = 0; lx < CHUNK_SIZE; lx++) {
            const wx = baseX + lx;
            if (this.engine.fogSystem.isExplored(wx, wy)) continue;

            const px = wx * TILE_SIZE;
            const py = wy * TILE_SIZE;
            const adjExplored =
              this.engine.fogSystem.isExplored(wx, wy - 1) ||
              this.engine.fogSystem.isExplored(wx + 1, wy) ||
              this.engine.fogSystem.isExplored(wx, wy + 1) ||
              this.engine.fogSystem.isExplored(wx - 1, wy);

            g.rect(px, py, TILE_SIZE, TILE_SIZE).fill({
              color: 0x362a22,
              alpha: adjExplored ? 0.55 : 0.98,
            });
          }
        }
      }
    }
  }

  private attachChunkEntry(entry: {
    terrainContainer: Container;
    cliffBevelGraphics: Graphics;
    winterSnowGraphics: Graphics;
    torchMeltGraphics: Graphics;
    floorContainer: Container;
    farmlandEdgeGraphics: Graphics;
    snowContainer: Container;
    autumnContainer: Container;
    fogGraphics: Graphics;
    ySprites: Sprite[];
    attached: boolean;
  }): void {
    if (entry.attached) return;
    this.terrainLayer.addChild(entry.terrainContainer);
    this.cliffBevelGraphics.addChild(entry.cliffBevelGraphics);
    this.winterSnowOverlay.addChild(entry.winterSnowGraphics);
    this.torchMeltGraphics.addChild(entry.torchMeltGraphics);
    this.floorLayer.addChild(entry.floorContainer);
    this.farmlandEdgeGraphics.addChild(entry.farmlandEdgeGraphics);
    this.seasonalSnowLayer.addChild(entry.snowContainer);
    this.seasonalAutumnLayer.addChild(entry.autumnContainer);
    this.fogLayer.addChild(entry.fogGraphics);
    for (const sp of entry.ySprites) {
      this.ySortedLayer.addChild(sp);
    }
    entry.attached = true;
  }

  private detachChunkEntry(entry: {
    terrainContainer: Container;
    cliffBevelGraphics: Graphics;
    winterSnowGraphics: Graphics;
    torchMeltGraphics: Graphics;
    floorContainer: Container;
    farmlandEdgeGraphics: Graphics;
    snowContainer: Container;
    autumnContainer: Container;
    fogGraphics: Graphics;
    ySprites: Sprite[];
    attached: boolean;
  }): void {
    if (!entry.attached) return;
    entry.terrainContainer.removeFromParent();
    entry.cliffBevelGraphics.removeFromParent();
    entry.winterSnowGraphics.removeFromParent();
    entry.torchMeltGraphics.removeFromParent();
    entry.floorContainer.removeFromParent();
    entry.farmlandEdgeGraphics.removeFromParent();
    entry.snowContainer.removeFromParent();
    entry.autumnContainer.removeFromParent();
    entry.fogGraphics.removeFromParent();
    for (const sp of entry.ySprites) {
      sp.removeFromParent();
    }
    entry.attached = false;
  }

  private destroyChunkEntry(entry: {
    terrainContainer: Container;
    cliffBevelGraphics: Graphics;
    winterSnowGraphics: Graphics;
    torchMeltGraphics: Graphics;
    floorContainer: Container;
    farmlandEdgeGraphics: Graphics;
    snowContainer: Container;
    autumnContainer: Container;
    fogGraphics: Graphics;
    ySprites: Sprite[];
  }): void {
    entry.terrainContainer.destroy({ children: true });
    entry.cliffBevelGraphics.destroy();
    entry.winterSnowGraphics.destroy();
    entry.torchMeltGraphics.destroy();
    entry.floorContainer.destroy({ children: true });
    entry.farmlandEdgeGraphics.destroy();
    entry.snowContainer.destroy({ children: true });
    entry.autumnContainer.destroy({ children: true });
    entry.fogGraphics.destroy();
    for (const sp of entry.ySprites) {
      sp.destroy();
    }
  }

  private buildChunkEntry(cx: number, cy: number, key: string, revisionBuilt: number) {
    if (!this.textures) return null;
    const chunk = this.engine.grid.chunkSystem.getOrCreateChunk(cx, cy);
    if (!chunk) return null;

    const terrainContainer = new Container();
    const cliffBevelGraphics = new Graphics();
    const winterSnowGraphics = new Graphics();
    const torchMeltGraphics = new Graphics();
    const floorContainer = new Container();
    const farmlandEdgeGraphics = new Graphics();
    const snowContainer = new Container();
    const autumnContainer = new Container();
    const fogGraphics = new Graphics();
    const ySprites: Sprite[] = [];
    const grassSprites: Sprite[] = [];
    const waterSprites: Sprite[] = [];
    const farmlandSprites: Sprite[] = [];
    const wheatSprites: Sprite[] = [];
    const treeCanopies: Sprite[] = [];
    const occludables: OccludableTarget[] = [];
    const lightSources: LightSource[] = [];

    for (const tile of chunk.cells) {
      this.populateTerrainIntoChunk(
        tile,
        terrainContainer,
        cliffBevelGraphics,
        winterSnowGraphics,
        grassSprites,
        waterSprites
      );
      this.populateFloorIntoChunk(tile, floorContainer, farmlandEdgeGraphics, farmlandSprites);
      this.populateObjectsIntoChunk(
        tile,
        ySprites,
        wheatSprites,
        treeCanopies,
        occludables,
        lightSources,
        torchMeltGraphics
      );
      this.populateSeasonalIntoChunk(tile, snowContainer, autumnContainer);
    }

    // Workbench at (30, 29) inside starter chunk (1, 1)
    if (cx === 1 && cy === 1) {
      const wbBaseX = 30 * TILE_SIZE;
      const wbBaseY = 29 * TILE_SIZE;
      const workbench = new Sprite(this.textures.workbench);
      workbench.anchor.set(0, 1);
      workbench.position.set(wbBaseX, wbBaseY);
      workbench.zIndex = wbBaseY;
      ySprites.push(workbench);
    }

    return {
      cx,
      cy,
      key,
      terrainContainer,
      cliffBevelGraphics,
      winterSnowGraphics,
      torchMeltGraphics,
      floorContainer,
      farmlandEdgeGraphics,
      snowContainer,
      autumnContainer,
      fogGraphics,
      ySprites,
      grassSprites,
      waterSprites,
      farmlandSprites,
      wheatSprites,
      treeCanopies,
      occludables,
      lightSources,
      revisionBuilt,
      attached: false,
    };
  }

  private drawGridOverlayForRange(
    minCx: number,
    maxCx: number,
    minCy: number,
    maxCy: number
  ): void {
    const minTileX = minCx * CHUNK_SIZE;
    const maxTileX = (maxCx + 1) * CHUNK_SIZE;
    const minTileY = minCy * CHUNK_SIZE;
    const maxTileY = (maxCy + 1) * CHUNK_SIZE;
    const minPxX = minTileX * TILE_SIZE;
    const maxPxX = maxTileX * TILE_SIZE;
    const minPxY = minTileY * TILE_SIZE;
    const maxPxY = maxTileY * TILE_SIZE;

    this.gridOverlayGraphics.clear();
    for (let x = minTileX; x <= maxTileX; x++) {
      this.gridOverlayGraphics.moveTo(x * TILE_SIZE, minPxY).lineTo(x * TILE_SIZE, maxPxY);
    }
    for (let y = minTileY; y <= maxTileY; y++) {
      this.gridOverlayGraphics.moveTo(minPxX, y * TILE_SIZE).lineTo(maxPxX, y * TILE_SIZE);
    }
    this.gridOverlayGraphics.stroke({ width: 1, color: 0x1e293b, alpha: 0.25 });
  }

  private populateSeasonalIntoChunk(
    tile: TileCell,
    snowContainer: Container,
    autumnContainer: Container
  ): void {
    if (!this.textures) return;
    const basePx = tile.x * TILE_SIZE;
    const basePy = (tile.y + 1) * TILE_SIZE;

    if (
      tile.terrain === 'stone' &&
      this.engine.grid.getTile(tile.x, tile.y - 1)?.terrain !== 'stone'
    ) {
      const cliffSnow = new Sprite(this.textures.seasonal.snowCapCliff);
      cliffSnow.position.set(basePx, tile.y * TILE_SIZE);
      snowContainer.addChild(cliffSnow);
    }

    if (tile.structure === 'wall_wood') {
      const snowWall = new Sprite(this.textures.seasonal.snowCapWall);
      snowWall.anchor.set(0, 1);
      snowWall.position.set(basePx, basePy);
      snowContainer.addChild(snowWall);

      const autumnWall = new Sprite(this.textures.seasonal.autumnLeavesWall);
      autumnWall.anchor.set(0, 1);
      autumnWall.position.set(basePx, basePy);
      autumnContainer.addChild(autumnWall);
    } else if (tile.structure === 'door_wood') {
      const snowDoor = new Sprite(this.textures.seasonal.snowCapDoor);
      snowDoor.anchor.set(0, 1);
      snowDoor.position.set(basePx, basePy);
      snowContainer.addChild(snowDoor);
    }

    if (tile.resource === 'ore_deposit' || tile.resource === 'cinder_deposit') {
      const snowOre = new Sprite(this.textures.seasonal.snowCapOre);
      snowOre.anchor.set(0.5, 0.85);
      snowOre.position.set(basePx + TILE_SIZE / 2, basePy);
      snowContainer.addChild(snowOre);
    }

    if (tile.resource === 'wheat') {
      const snowWheat = new Sprite(this.textures.seasonal.snowCapWheat);
      snowWheat.anchor.set(0.5, 1);
      snowWheat.position.set(basePx + TILE_SIZE / 2, basePy);
      snowContainer.addChild(snowWheat);
    }

    if (tile.structure === 'road_stone') {
      const snowRoad = new Sprite(this.textures.seasonal.snowCapRoad);
      snowRoad.position.set(basePx, tile.y * TILE_SIZE);
      snowContainer.addChild(snowRoad);
    } else if (tile.structure === 'bridge_wood') {
      const snowBridge = new Sprite(this.textures.seasonal.snowCapBridge);
      snowBridge.position.set(basePx, tile.y * TILE_SIZE);
      snowContainer.addChild(snowBridge);
    }

    if (tile.resource === 'berry_bush' || tile.resource === 'berry_bush_empty') {
      const snowBerry = new Sprite(this.textures.seasonal.snowCapBerry);
      snowBerry.anchor.set(0.5, 1);
      snowBerry.position.set(basePx + TILE_SIZE / 2, basePy);
      snowContainer.addChild(snowBerry);
    } else if (tile.resource === 'ancient_ruin') {
      const snowRuin = new Sprite(this.textures.seasonal.snowCapRuin);
      snowRuin.anchor.set(0.5, 0.85);
      snowRuin.position.set(basePx + TILE_SIZE / 2, basePy);
      snowContainer.addChild(snowRuin);

      const autumnRuin = new Sprite(this.textures.seasonal.autumnLeavesRuin);
      autumnRuin.anchor.set(0.5, 0.85);
      autumnRuin.position.set(basePx + TILE_SIZE / 2, basePy);
      autumnContainer.addChild(autumnRuin);
    }

    if (tile.prop === 'watchtower') {
      const snowTower = new Sprite(this.textures.seasonal.snowCapWatchtower);
      snowTower.anchor.set(0.5, 1);
      snowTower.position.set(basePx + TILE_SIZE / 2, basePy);
      snowContainer.addChild(snowTower);

      const autumnTower = new Sprite(this.textures.seasonal.autumnLeavesWatchtower);
      autumnTower.anchor.set(0.5, 1);
      autumnTower.position.set(basePx + TILE_SIZE / 2, basePy);
      autumnContainer.addChild(autumnTower);
    } else if (tile.prop === 'outpost_banner') {
      const snowOutpost = new Sprite(this.textures.seasonal.snowCapProp);
      snowOutpost.anchor.set(0.5, 1);
      snowOutpost.position.set(basePx + TILE_SIZE / 2, basePy - 20);
      snowContainer.addChild(snowOutpost);

      const autumnOutpost = new Sprite(this.textures.seasonal.autumnLeavesWall);
      autumnOutpost.anchor.set(0.5, 1);
      autumnOutpost.position.set(basePx + TILE_SIZE / 2, basePy - 16);
      autumnContainer.addChild(autumnOutpost);
    } else if (tile.prop === 'blast_furnace') {
      const snowBlast = new Sprite(this.textures.seasonal.snowCapSmelter);
      snowBlast.anchor.set(0.5, 1);
      snowBlast.position.set(basePx + TILE_SIZE / 2, basePy - 20);
      snowContainer.addChild(snowBlast);

      const autumnBlast = new Sprite(this.textures.seasonal.autumnLeavesWall);
      autumnBlast.anchor.set(0.5, 1);
      autumnBlast.position.set(basePx + TILE_SIZE / 2, basePy - 10);
      autumnContainer.addChild(autumnBlast);
    } else if (tile.prop === 'watermill') {
      const snowMill = new Sprite(this.textures.seasonal.snowCapStall);
      snowMill.anchor.set(0.5, 1);
      snowMill.position.set(basePx + TILE_SIZE / 2, basePy - 16);
      snowContainer.addChild(snowMill);

      const autumnMill = new Sprite(this.textures.seasonal.autumnLeavesStall);
      autumnMill.anchor.set(0.5, 1);
      autumnMill.position.set(basePx + TILE_SIZE / 2, basePy - 14);
      autumnContainer.addChild(autumnMill);
    } else if (tile.prop === 'covenant_hall') {
      const snowHall = new Sprite(this.textures.seasonal.snowCapStall);
      snowHall.anchor.set(0.5, 1);
      snowHall.position.set(basePx + TILE_SIZE / 2, basePy - 24);
      snowContainer.addChild(snowHall);

      const autumnHall = new Sprite(this.textures.seasonal.autumnLeavesStall);
      autumnHall.anchor.set(0.5, 1);
      autumnHall.position.set(basePx + TILE_SIZE / 2, basePy - 20);
      autumnContainer.addChild(autumnHall);
    } else if (tile.prop === 'tribe_banner') {
      const snowBanner = new Sprite(this.textures.seasonal.snowCapProp);
      snowBanner.anchor.set(0.5, 1);
      snowBanner.position.set(basePx + TILE_SIZE / 2, basePy - 16);
      snowContainer.addChild(snowBanner);

      const autumnBanner = new Sprite(this.textures.seasonal.autumnLeavesWall);
      autumnBanner.anchor.set(0.5, 1);
      autumnBanner.position.set(basePx + TILE_SIZE / 2, basePy - 12);
      autumnContainer.addChild(autumnBanner);
    } else if (tile.prop === 'gravestone') {
      const snowGrave = new Sprite(this.textures.seasonal.snowCapProp);
      snowGrave.anchor.set(0.5, 1);
      snowGrave.position.set(basePx + TILE_SIZE / 2, basePy - 10);
      snowContainer.addChild(snowGrave);
    }

    if (
      tile.structure !== 'floor_wood' &&
      (tile.prop === 'crate' ||
        tile.prop === 'fence' ||
        tile.prop === 'flower_pot' ||
        tile.prop === 'smelter' ||
        tile.prop === 'anvil')
    ) {
      const snowTex =
        tile.prop === 'smelter'
          ? this.textures.seasonal.snowCapSmelter
          : tile.prop === 'anvil'
            ? this.textures.seasonal.snowCapAnvil
            : this.textures.seasonal.snowCapProp;
      const snowProp = new Sprite(snowTex);
      snowProp.anchor.set(0, 1);
      snowProp.position.set(basePx, basePy);
      snowContainer.addChild(snowProp);

      const autumnProp = new Sprite(this.textures.seasonal.autumnLeavesGround);
      autumnProp.anchor.set(0, 1);
      autumnProp.position.set(basePx, basePy);
      autumnContainer.addChild(autumnProp);
    }
  }

  private updateWaterAnimation(deltaMS: number, season: SeasonType): void {
    if (!this.textures || this.waterSprites.length === 0) return;
    const isWinter = season === 'WINTER';
    if (isWinter) {
      if (this.lastWaterWinter === true && !this.waterDirty) return;
      this.lastWaterWinter = true;
      this.waterDirty = false;
      for (let i = 0; i < this.waterSprites.length; i++) {
        this.waterSprites[i].texture = this.textures.frozenWater;
      }
      return;
    }

    let frameSwitched = false;
    this.waterAnimAccumMs += deltaMS;
    if (this.waterAnimAccumMs >= 380) {
      this.waterAnimAccumMs = 0;
      this.waterFrameIndex = (this.waterFrameIndex + 1) % 3;
      frameSwitched = true;
    }
    if (!frameSwitched && this.lastWaterWinter !== true && !this.waterDirty) return;
    this.lastWaterWinter = false;
    this.waterDirty = false;
    const targetTex = this.textures.waterFrames[this.waterFrameIndex];
    for (let i = 0; i < this.waterSprites.length; i++) {
      this.waterSprites[i].texture = targetTex;
    }
  }

  private populateTerrainIntoChunk(
    tile: TileCell,
    terrainContainer: Container,
    cliffBevelGraphics: Graphics,
    winterSnowGraphics: Graphics,
    grassSprites: Sprite[],
    waterSprites: Sprite[]
  ): void {
    if (!this.textures) return;
    const px = tile.x * TILE_SIZE;
    const py = tile.y * TILE_SIZE;

    const h = tileHash(tile.x, tile.y);
    if (tile.structure === 'none') {
      if (tile.terrain === 'stone' && h < 30) {
        winterSnowGraphics
          .rect(px + (h % 12), py + ((h >> 2) % 12), 2, 1)
          .fill({ color: 0xe3ebf2, alpha: 1 });
      } else if (tile.terrain === 'grass' && h < 22) {
        winterSnowGraphics
          .rect(px + (h % 13), py + ((h >> 1) % 13), 2, 2)
          .fill({ color: 0xe3ebf2, alpha: 1 });
      }
    }

    if (tile.terrain === 'water') {
      const water = new Sprite(this.textures.waterFrames[this.waterFrameIndex]);
      water.position.set(px, py);
      terrainContainer.addChild(water);
      waterSprites.push(water);

      const nLand = this.engine.grid.getTile(tile.x, tile.y - 1)?.terrain !== 'water';
      const sLand = this.engine.grid.getTile(tile.x, tile.y + 1)?.terrain !== 'water';
      const wLand = this.engine.grid.getTile(tile.x - 1, tile.y)?.terrain !== 'water';
      const eLand = this.engine.grid.getTile(tile.x + 1, tile.y)?.terrain !== 'water';
      if (nLand) cliffBevelGraphics.rect(px, py, TILE_SIZE, 2).fill(0x8c8062);
      if (sLand) cliffBevelGraphics.rect(px, py + TILE_SIZE - 2, TILE_SIZE, 2).fill(0x6e5e46);
      if (wLand) cliffBevelGraphics.rect(px, py, 2, TILE_SIZE).fill(0x8c8062);
      if (eLand) cliffBevelGraphics.rect(px + TILE_SIZE - 2, py, 2, TILE_SIZE).fill(0x6e5e46);
      return;
    }

    if (tile.terrain === 'stone') {
      const sprite = new Sprite(this.textures.stoneTop);
      sprite.position.set(px, py);
      terrainContainer.addChild(sprite);

      const nGrass = this.engine.grid.getTile(tile.x, tile.y - 1)?.terrain !== 'stone';
      const sGrass = this.engine.grid.getTile(tile.x, tile.y + 1)?.terrain !== 'stone';
      const wGrass = this.engine.grid.getTile(tile.x - 1, tile.y)?.terrain !== 'stone';
      const eGrass = this.engine.grid.getTile(tile.x + 1, tile.y)?.terrain !== 'stone';

      if (nGrass) {
        cliffBevelGraphics.rect(px, py, TILE_SIZE, 2).fill(0x8c8982);
        cliffBevelGraphics.rect(px + 2, py, 4, 1).fill(0x3f3d3a);
        cliffBevelGraphics.rect(px + 9, py, 5, 1).fill(0x3f3d3a);
      }
      if (wGrass) {
        cliffBevelGraphics.rect(px, py, 2, TILE_SIZE).fill(0x8c8982);
        cliffBevelGraphics.rect(px, py + 1, 1, 6).fill(0x3f3d3a);
        cliffBevelGraphics.rect(px, py + 10, 1, 5).fill(0x3f3d3a);
      }
      if (eGrass) {
        cliffBevelGraphics.rect(px + TILE_SIZE - 2, py, 2, TILE_SIZE).fill(0x63605c);
        cliffBevelGraphics.rect(px + TILE_SIZE - 1, py + 2, 1, 5).fill(0x3f3d3a);
        cliffBevelGraphics.rect(px + TILE_SIZE - 1, py + 9, 1, 6).fill(0x3f3d3a);
      }
      if (sGrass) {
        const cliff = new Sprite(this.textures.stoneCliffFront);
        cliff.position.set(px, py + TILE_SIZE - 3);
        terrainContainer.addChild(cliff);
      }
      return;
    }

    const baseSprite = new Sprite(this.textures.grassBase[0]);
    baseSprite.position.set(px, py);
    terrainContainer.addChild(baseSprite);
    grassSprites.push(baseSprite);

    const c = clusterNoise(tile.x, tile.y);
    if (c < 0.36 && h < 35) {
      cliffBevelGraphics.ellipse(px + 8, py + 8, 12, 9).fill(0x79a240);
    } else if (c > 0.64 && h < 35) {
      cliffBevelGraphics.ellipse(px + 8, py + 8, 12, 9).fill(0x83ad48);
    }
    if (c > 0.52 && h < 22) {
      const detail = new Sprite(this.textures.grassDetail[h % this.textures.grassDetail.length]);
      detail.position.set(px, py);
      terrainContainer.addChild(detail);
    }
  }

  private populateFloorIntoChunk(
    tile: TileCell,
    floorContainer: Container,
    farmlandEdgeGraphics: Graphics,
    farmlandSprites: Sprite[]
  ): void {
    if (!this.textures) return;
    if (tile.structure === 'floor_wood') {
      const sprite = new Sprite(this.textures.floorWood);
      sprite.position.set(tile.x * TILE_SIZE, tile.y * TILE_SIZE);
      floorContainer.addChild(sprite);
    } else if (tile.structure === 'road_stone') {
      const mask = this.engine.grid.getRoadMask(tile.x, tile.y);
      const sprite = new Sprite(this.textures.roads[mask]);
      sprite.position.set(tile.x * TILE_SIZE, tile.y * TILE_SIZE);
      floorContainer.addChild(sprite);
    } else if (tile.structure === 'bridge_wood') {
      const sprite = new Sprite(this.textures.bridgeWood);
      sprite.position.set(tile.x * TILE_SIZE, tile.y * TILE_SIZE);
      floorContainer.addChild(sprite);
    } else if (tile.structure === 'farmland') {
      const px = tile.x * TILE_SIZE;
      const py = tile.y * TILE_SIZE;
      const sprite = new Sprite(this.textures.farmland);
      sprite.position.set(px, py);
      floorContainer.addChild(sprite);
      farmlandSprites.push(sprite);

      const nFarm = this.engine.grid.getTile(tile.x, tile.y - 1)?.structure === 'farmland';
      const sFarm = this.engine.grid.getTile(tile.x, tile.y + 1)?.structure === 'farmland';
      const wFarm = this.engine.grid.getTile(tile.x - 1, tile.y)?.structure === 'farmland';
      const eFarm = this.engine.grid.getTile(tile.x + 1, tile.y)?.structure === 'farmland';

      if (!nFarm) {
        farmlandEdgeGraphics.rect(px + 2, py - 2, 4, 2).fill(0x6e4d2e);
        farmlandEdgeGraphics.rect(px + 8, py - 1, 6, 1).fill(0x634427);
        farmlandEdgeGraphics.rect(px + 3, py - 1, 2, 1).fill(0x785534);
      }
      if (!sFarm) {
        farmlandEdgeGraphics.rect(px + 1, py + TILE_SIZE, 5, 2).fill(0x50341c);
        farmlandEdgeGraphics.rect(px + 8, py + TILE_SIZE, 6, 1).fill(0x634427);
        farmlandEdgeGraphics
          .rect(px + 2, py + TILE_SIZE + 2, 4, 1)
          .fill({ color: 0x2a1e17, alpha: 0.28 });
      }
      if (!wFarm) {
        farmlandEdgeGraphics.rect(px - 2, py + 2, 2, 5).fill(0x6e4d2e);
        farmlandEdgeGraphics.rect(px - 1, py + 9, 1, 4).fill(0x634427);
      }
      if (!eFarm) {
        farmlandEdgeGraphics.rect(px + TILE_SIZE, py + 3, 2, 4).fill(0x634427);
        farmlandEdgeGraphics.rect(px + TILE_SIZE, py + 10, 1, 4).fill(0x50341c);
      }
    }
  }

  private populateObjectsIntoChunk(
    tile: TileCell,
    ySprites: Sprite[],
    wheatSprites: Sprite[],
    treeCanopies: Sprite[],
    occludables: OccludableTarget[],
    lightSources: LightSource[],
    torchMeltGraphics: Graphics
  ): void {
    if (!this.textures) return;
    const basePx = tile.x * TILE_SIZE;
    const basePy = (tile.y + 1) * TILE_SIZE;

    if (tile.structure === 'wall_wood') {
      const mask = this.engine.grid.getWallMask(tile.x, tile.y);
      const wall = new Sprite(this.textures.walls[mask]);
      wall.anchor.set(0, 1);
      wall.position.set(basePx, basePy);
      wall.zIndex = basePy;
      ySprites.push(wall);
      occludables.push({
        sprite: wall,
        baseTileX: tile.x + 0.5,
        baseTileY: tile.y + 1,
        radiusX: 1.1,
        backRangeY: 1.6,
        hiddenAlpha: 0.35,
        isOccluder: true,
      });
    } else if (tile.structure === 'door_wood') {
      const door = new Sprite(this.textures.doorWood);
      door.anchor.set(0, 1);
      door.position.set(basePx, basePy);
      door.zIndex = basePy;
      ySprites.push(door);
      occludables.push({
        sprite: door,
        baseTileX: tile.x + 0.5,
        baseTileY: tile.y + 1,
        radiusX: 1.0,
        backRangeY: 1.5,
        hiddenAlpha: 0.4,
        isOccluder: true,
      });
    }

    if (tile.resource === 'wheat') {
      const h = tileHash(tile.x, tile.y);
      const variantIdx = h % this.textures.wheatVariants.length;
      const ox = (h % 3) - 1;
      const oy = ((h >> 2) % 3) - 1;
      const wheat = new Sprite(this.textures.wheatVariants[variantIdx]);
      wheat.anchor.set(0.5, 1);
      wheat.position.set(basePx + TILE_SIZE / 2 + ox, basePy + oy);
      wheat.zIndex = basePy + oy - 1;
      ySprites.push(wheat);
      wheatSprites.push(wheat);
    }

    if (tile.resource === 'ore_deposit') {
      const ore = new Sprite(this.textures.oreDeposit);
      ore.anchor.set(0.5, 0.85);
      ore.position.set(basePx + TILE_SIZE / 2, basePy);
      ore.zIndex = basePy;
      ySprites.push(ore);
    } else if (tile.resource === 'cinder_deposit') {
      const cinder = new Sprite(this.textures.cinderDeposit);
      cinder.anchor.set(0.5, 0.85);
      cinder.position.set(basePx + TILE_SIZE / 2, basePy);
      cinder.zIndex = basePy;
      ySprites.push(cinder);
      lightSources.push({
        x: basePx + 8,
        y: basePy - 8,
        radius: 44,
        phase: tile.x * 2.1 + tile.y,
      });
    }

    if (tile.resource === 'berry_bush' || tile.resource === 'berry_bush_empty') {
      const bush = new Sprite(
        tile.resource === 'berry_bush' ? this.textures.berryBush : this.textures.berryBushEmpty
      );
      bush.anchor.set(0.5, 1);
      bush.position.set(basePx + TILE_SIZE / 2, basePy);
      bush.zIndex = basePy;
      ySprites.push(bush);
    }

    if (tile.resource === 'ancient_ruin') {
      const ruin = new Sprite(this.textures.ancientRuin);
      ruin.anchor.set(0.5, 0.85);
      ruin.position.set(basePx + TILE_SIZE / 2, basePy);
      ruin.zIndex = basePy;
      ySprites.push(ruin);
    }

    if (tile.resource === 'tree_small') {
      const trunk = new Sprite(this.textures.treeSmallTrunk);
      trunk.anchor.set(0.5, 1);
      trunk.position.set(basePx + TILE_SIZE / 2, basePy);
      trunk.zIndex = basePy;
      ySprites.push(trunk);

      const canopy = new Sprite(this.textures.treeSmallCanopy);
      canopy.anchor.set(0.5, 1);
      canopy.position.set(basePx + TILE_SIZE / 2, basePy);
      canopy.zIndex = basePy + 1;
      ySprites.push(canopy);
      treeCanopies.push(canopy);

      occludables.push({
        sprite: canopy,
        baseTileX: tile.x + 0.5,
        baseTileY: tile.y + 1,
        radiusX: 1.35,
        backRangeY: 2.2,
        hiddenAlpha: 0.14,
        isOccluder: true,
      });
    }

    if (tile.resource === 'tree_large') {
      const trunk = new Sprite(this.textures.treeLargeTrunk);
      trunk.anchor.set(0.5, 1);
      trunk.position.set(basePx + TILE_SIZE / 2, basePy);
      trunk.zIndex = basePy;
      ySprites.push(trunk);

      const canopy = new Sprite(this.textures.treeLargeCanopy);
      canopy.anchor.set(0.5, 1);
      canopy.position.set(basePx + TILE_SIZE / 2, basePy);
      canopy.zIndex = basePy + 1;
      ySprites.push(canopy);
      treeCanopies.push(canopy);

      occludables.push({
        sprite: canopy,
        baseTileX: tile.x + 0.5,
        baseTileY: tile.y + 1,
        radiusX: 1.75,
        backRangeY: 3.0,
        hiddenAlpha: 0.12,
        isOccluder: true,
      });
    }

    if (tile.prop === 'bed') {
      const bed = new Sprite(this.textures.bed);
      bed.anchor.set(0.06, 1);
      bed.position.set(basePx, basePy);
      bed.zIndex = basePy - 4;
      ySprites.push(bed);

      const blanket = new Sprite(this.textures.bedBlanketOverlay);
      blanket.anchor.set(0.06, 1);
      blanket.position.set(basePx, basePy);
      blanket.zIndex = basePy;
      ySprites.push(blanket);
    } else if (tile.prop === 'crate') {
      const isBarrel = Math.abs(tile.x) % 2 === 0;
      const propSprite = new Sprite(isBarrel ? this.textures.barrel : this.textures.crate);
      propSprite.anchor.set(0, 1);
      propSprite.position.set(basePx, basePy);
      propSprite.zIndex = basePy;
      ySprites.push(propSprite);
    } else if (tile.prop === 'fence') {
      const mask = this.engine.grid.getFenceMask(tile.x, tile.y);
      const fence = new Sprite(this.textures.fences[mask]);
      fence.anchor.set(0, 1);
      fence.position.set(basePx, basePy);
      fence.zIndex = basePy;
      ySprites.push(fence);
    } else if (tile.prop === 'torch') {
      const torch = new Sprite(this.textures.torch);
      torch.anchor.set(0, 1);
      torch.position.set(basePx, basePy);
      torch.zIndex = basePy;
      ySprites.push(torch);
      lightSources.push({ x: basePx + 8, y: basePy - 12, radius: 64, phase: tile.x * 1.7 + tile.y });
      if (tile.structure !== 'floor_wood') {
        torchMeltGraphics.circle(basePx + 8, basePy - 2, 18).fill({ color: 0x6e8c36, alpha: 0.75 });
        torchMeltGraphics.circle(basePx + 8, basePy - 2, 10).fill({ color: 0x6b4c2c, alpha: 0.75 });
      }
    } else if (tile.prop === 'flower_pot') {
      const pot = new Sprite(this.textures.flowerPot);
      pot.anchor.set(0, 1);
      pot.position.set(basePx, basePy);
      pot.zIndex = basePy;
      ySprites.push(pot);
    } else if (tile.prop === 'oven') {
      const oven = new Sprite(this.textures.oven);
      oven.anchor.set(0, 1);
      oven.position.set(basePx, basePy);
      oven.zIndex = basePy;
      ySprites.push(oven);
      lightSources.push({ x: basePx + 8, y: basePy - 8, radius: 56, phase: tile.x * 2.3 + tile.y, isFurnace: true });
    } else if (tile.prop === 'smelter') {
      const smelter = new Sprite(this.textures.smelter);
      smelter.anchor.set(0, 1);
      smelter.position.set(basePx, basePy);
      smelter.zIndex = basePy;
      ySprites.push(smelter);
      lightSources.push({ x: basePx + 8, y: basePy - 7, radius: 68, phase: tile.x * 1.9 + tile.y, isFurnace: true });
    } else if (tile.prop === 'anvil') {
      const anvil = new Sprite(this.textures.anvil);
      anvil.anchor.set(0, 1);
      anvil.position.set(basePx, basePy);
      anvil.zIndex = basePy;
      ySprites.push(anvil);
    } else if (tile.prop === 'watchtower') {
      const tower = new Sprite(this.textures.watchtower);
      tower.anchor.set(0.5, 1);
      tower.position.set(basePx + TILE_SIZE / 2, basePy);
      tower.zIndex = basePy;
      ySprites.push(tower);
      lightSources.push({
        x: basePx + TILE_SIZE / 2,
        y: basePy - 30,
        radius: 92,
        phase: tile.x * 1.3 + tile.y,
      });
    } else if (tile.prop === 'outpost_banner') {
      const banner = new Sprite(this.textures.outpostBanner[0]);
      banner.anchor.set(0.5, 1);
      banner.position.set(basePx + TILE_SIZE / 2, basePy);
      banner.zIndex = basePy;
      ySprites.push(banner);
      lightSources.push({
        x: basePx + TILE_SIZE / 2 - 4,
        y: basePy - 22,
        radius: 84,
        phase: tile.x * 1.7 + tile.y,
      });
    } else if (tile.prop === 'blast_furnace') {
      const bf = new Sprite(this.textures.blastFurnace);
      bf.anchor.set(0.5, 1);
      bf.position.set(basePx + TILE_SIZE / 2, basePy);
      bf.zIndex = basePy;
      ySprites.push(bf);
      lightSources.push({
        x: basePx + TILE_SIZE / 2,
        y: basePy - 8,
        radius: 104,
        phase: tile.x * 2.1 + tile.y,
        isFurnace: true,
      });
    } else if (tile.prop === 'watermill') {
      const frame =
        this.engine.seasonSystem.season === 'WINTER'
          ? 0
          : Math.floor(this.elapsedRenderMs / 200) % 4;
      const mill = new Sprite(this.textures.watermillFrames[frame]);
      mill.anchor.set(0.5, 1);
      mill.position.set(basePx + TILE_SIZE / 2, basePy);
      mill.zIndex = basePy;
      ySprites.push(mill);
    } else if (tile.prop === 'covenant_hall') {
      const hall = new Sprite(this.textures.covenantHall);
      hall.anchor.set(0.5, 1);
      hall.position.set(basePx + TILE_SIZE / 2, basePy);
      hall.zIndex = basePy;
      ySprites.push(hall);
      lightSources.push({
        x: basePx + TILE_SIZE / 2,
        y: basePy - 8,
        radius: 96,
        phase: tile.x * 1.5 + tile.y,
      });
    } else if (tile.prop === 'tribe_banner') {
      const tb = new Sprite(this.textures.tribeBanners[tile.tribeOwnerId ?? 'rimba']);
      tb.anchor.set(0.5, 1);
      tb.position.set(basePx + TILE_SIZE / 2, basePy);
      tb.zIndex = basePy;
      ySprites.push(tb);
    } else if (tile.prop === 'gravestone') {
      const gs = new Sprite(this.textures.gravestone);
      gs.anchor.set(0.5, 1);
      gs.position.set(basePx + TILE_SIZE / 2, basePy);
      gs.zIndex = basePy;
      ySprites.push(gs);
    }
  }

  private syncVillagerEntities(): void {
    if (!this.textures) return;
    this.reusableAliveVillagers.clear();
    for (const v of this.engine.world.entities) {
      this.reusableAliveVillagers.add(v.id);
    }
    for (const [id, vis] of this.villagerVisuals.entries()) {
      if (!this.reusableAliveVillagers.has(id)) {
        vis.sprite.destroy();
        vis.carrySprite.destroy();
        vis.label.destroy();
        vis.idleBubble.destroy();
        vis.sleepBubble.destroy();
        vis.coldBubble.destroy();
        vis.chatBubble.destroy();
        vis.emoteSprite.destroy();
        this.villagerVisuals.delete(id);
      }
    }
    for (const v of this.engine.world.entities) {
      if (this.villagerVisuals.has(v.id)) continue;

      const sprite = new Sprite(this.textures.villagerFrames[v.variant][v.lifeStage][0]);
      sprite.anchor.set(0.5, 1);
      this.ySortedLayer.addChild(sprite);

      const carrySprite = new Sprite(this.textures.carryItems.wood);
      carrySprite.anchor.set(0.5, 1);
      carrySprite.visible = false;
      this.ySortedLayer.addChild(carrySprite);

      const label = new Text({
        text: v.name,
        style: {
          fontFamily: 'monospace',
          fontSize: 8,
          fill: 0xf7f3eb,
          stroke: { color: 0x422414, width: 2 },
        },
      });
      label.anchor.set(0.5, 0);
      this.uiOverlayLayer.addChild(label);

      const idleBubble = new Sprite(this.textures.idleBubble);
      idleBubble.anchor.set(0.5, 1);
      this.uiOverlayLayer.addChild(idleBubble);

      const sleepBubble = new Sprite(this.textures.sleepBubble);
      sleepBubble.anchor.set(0.5, 1);
      this.uiOverlayLayer.addChild(sleepBubble);

      const coldBubble = new Sprite(this.textures.coldBubble);
      coldBubble.anchor.set(0.5, 1);
      this.uiOverlayLayer.addChild(coldBubble);

      const chatBubble = new Sprite(this.textures.chatBubble);
      chatBubble.anchor.set(0.5, 1);
      this.uiOverlayLayer.addChild(chatBubble);

      const emoteSprite = new Sprite(this.textures.emoteBubbles.chat);
      emoteSprite.anchor.set(0.5, 1);
      emoteSprite.visible = false;
      this.uiOverlayLayer.addChild(emoteSprite);

      this.villagerVisuals.set(v.id, {
        variant: v.variant,
        sprite,
        carrySprite,
        label,
        idleBubble,
        sleepBubble,
        coldBubble,
        chatBubble,
        emoteSprite,
        animAccumMs: 0,
        frameIndex: 0,
        renderX: v.position.x,
        renderY: v.position.y,
        facingLeft: false,
      });
    }
  }

  private buildMerchantNpc(): void {
    if (!this.textures) return;
    const state = this.engine.getRenderState();
    this.merchantRenderX = state.merchantPos.x;
    this.merchantRenderY = state.merchantPos.y;
    this.merchantPosInitialized = true;
    const px = this.merchantRenderX * TILE_SIZE;
    const py = this.merchantRenderY * TILE_SIZE;

    const vehicle = new Sprite(this.textures.merchantStalls[state.activeMerchant.id][0]);
    vehicle.anchor.set(0.5, 1);
    vehicle.position.set(px, py);
    vehicle.zIndex = py;
    this.merchantVehicleSprite = vehicle;

    const snowOverlay = new Sprite(this.textures.seasonal.snowCapStall);
    snowOverlay.anchor.set(0.5, 1);
    snowOverlay.position.set(px, py);
    snowOverlay.zIndex = py + 0.1;
    snowOverlay.alpha = this.seasonalSnowLayer.alpha;
    this.ySortedLayer.addChild(snowOverlay);
    this.merchantSnowSprite = snowOverlay;

    const autumnOverlay = new Sprite(this.textures.seasonal.autumnLeavesStall);
    autumnOverlay.anchor.set(0.5, 1);
    autumnOverlay.position.set(px, py);
    autumnOverlay.zIndex = py + 0.2;
    autumnOverlay.alpha = this.seasonalAutumnLayer.alpha;
    this.ySortedLayer.addChild(autumnOverlay);
    this.merchantAutumnSprite = autumnOverlay;

    this.ySortedLayer.addChild(vehicle);

    const npc = new Sprite(this.textures.merchants[state.activeMerchant.id][0]);
    npc.anchor.set(0.5, 1);
    npc.position.set(px - 22, py + 2);
    npc.zIndex = py + 2;
    this.merchantSprite = npc;
    this.ySortedLayer.addChild(npc);

    const label = new Text({
      text: state.activeMerchant.name,
      style: {
        fontFamily: 'monospace',
        fontSize: 8,
        fill: 0xf7f3eb,
        stroke: { color: 0x422414, width: 2 },
      },
    });
    label.anchor.set(0.5, 0);
    label.position.set(px - 22, py + 3);
    this.merchantLabel = label;
    this.lastMerchantId = state.activeMerchant.id;
    this.uiOverlayLayer.addChild(label);
  }

  private syncTribeVillagers(deltaMS: number, speed: number): void {
    if (!this.textures) return;
    const moveAlpha = 1 - Math.exp(-deltaMS * 0.018 * Math.max(1, speed));
    const walkFrame = Math.floor(this.elapsedRenderMs / 150) % 4;
    this.reusableActiveTribeNpcs.clear();
    this.reusableAliveTribeNpcs.clear();

    for (const npc of this.engine.tribeSystem.tribeVillagers) {
      this.reusableAliveTribeNpcs.add(npc.id);
      const cx = Math.floor(npc.x / CHUNK_SIZE);
      const cy = Math.floor(npc.y / CHUNK_SIZE);
      const chunk = this.chunkCache.get(`${cx},${cy}`);
      if (!chunk || !chunk.attached) {
        const existing = this.tribeNpcVisuals.get(npc.id);
        if (existing) {
          existing.renderX = npc.x;
          existing.renderY = npc.y;
          existing.sprite.visible = false;
          existing.carry.visible = false;
          existing.emote.visible = false;
        }
        continue;
      }

      this.reusableActiveTribeNpcs.add(npc.id);
      let vis = this.tribeNpcVisuals.get(npc.id);
      if (!vis) {
        const sprite = new Sprite(this.textures.tribeVillagerFrames[npc.tribeId][npc.lifeStage][0]);
        sprite.anchor.set(0.5, 1);
        this.ySortedLayer.addChild(sprite);

        const carry = new Sprite(this.textures.carryItems.wood);
        carry.anchor.set(0.5, 1);
        carry.visible = false;
        this.ySortedLayer.addChild(carry);

        const emote = new Sprite(this.textures.emoteBubbles.chat);
        emote.anchor.set(0.5, 1);
        emote.visible = false;
        this.uiOverlayLayer.addChild(emote);

        vis = { sprite, carry, emote, renderX: npc.x, renderY: npc.y };
        this.tribeNpcVisuals.set(npc.id, vis);
      }

      const nextPos = interpolatePos(vis.renderX, vis.renderY, npc.x, npc.y, moveAlpha);
      vis.renderX = nextPos.x;
      vis.renderY = nextPos.y;

      vis.sprite.visible = true;
      // Integer 1:1 scale (dedicated pixel-aligned CHILD / ADULT / ELDER frames — zero mixels!)
      vis.sprite.scale.set(npc.facing === 'left' ? -1 : 1, 1);
      vis.sprite.tint = npc.isSick ? 0xc2e6b0 : 0xffffff;
      const frame = npc.state === 'MOVING' ? walkFrame : 0;
      vis.sprite.texture = this.textures.tribeVillagerFrames[npc.tribeId][npc.lifeStage][frame];
      const px = vis.renderX * TILE_SIZE;
      const py = vis.renderY * TILE_SIZE;
      vis.sprite.position.set(px, py);
      vis.sprite.zIndex = npc.state === 'SLEEPING' ? py - 6 : py;

      if (npc.carryingItem && npc.state !== 'SLEEPING') {
        vis.carry.texture = this.textures.carryItems[npc.carryingItem];
        vis.carry.position.set(px + (npc.facing === 'left' ? -4 : 4), py - 5);
        vis.carry.zIndex = py + 1;
        vis.carry.visible = true;
      } else {
        vis.carry.visible = false;
      }

      if (npc.emote && npc.state !== 'MOVING') {
        const bKey = npc.emote === 'rest' ? 'warm' : npc.emote;
        vis.emote.texture = this.textures.emoteBubbles[bKey];
        vis.emote.position.set(px, py - 24);
        vis.emote.visible = true;
      } else {
        vis.emote.visible = false;
      }

      if (npc.state === 'WORKING' && Math.random() < 0.08 && this.particles.length < 180) {
        const color = npc.tribeId === 'penempa' ? 0xffa630 : npc.tribeId === 'hilir' ? 0x8ad4e6 : 0xc88a4b;
        this.particles.push({
          x: px + (Math.random() - 0.5) * 6,
          y: py - 6,
          vx: (Math.random() - 0.5) * 0.02,
          vy: -0.02,
          lifeMs: 0,
          maxLifeMs: 360,
          color,
        });
      }
    }

    for (const [id, vis] of this.tribeNpcVisuals.entries()) {
      if (!this.reusableAliveTribeNpcs.has(id)) {
        vis.sprite.destroy();
        vis.carry.destroy();
        vis.emote.destroy();
        this.tribeNpcVisuals.delete(id);
      } else if (!this.reusableActiveTribeNpcs.has(id)) {
        vis.sprite.visible = false;
        vis.carry.visible = false;
        vis.emote.visible = false;
      }
    }

    // Couriers
    this.reusableActiveCouriers.clear();
    for (const c of this.engine.tribeSystem.tribeCouriers) {
      const cx = Math.floor(c.x / CHUNK_SIZE);
      const cy = Math.floor(c.y / CHUNK_SIZE);
      const chunk = this.chunkCache.get(`${cx},${cy}`);
      if (!chunk || !chunk.attached) {
        const existing = this.tribeCourierVisuals.get(c.id);
        if (existing) {
          existing.renderX = c.x;
          existing.renderY = c.y;
          existing.sprite.visible = false;
          existing.carry.visible = false;
        }
        continue;
      }

      this.reusableActiveCouriers.add(c.id);
      let cVis = this.tribeCourierVisuals.get(c.id);
      if (!cVis) {
        const sprite = new Sprite(this.textures.tribeVillagerFrames[c.fromTribeId].ADULT[0]);
        sprite.anchor.set(0.5, 1);
        this.ySortedLayer.addChild(sprite);

        const carry = new Sprite(this.textures.carryItems.bread);
        carry.anchor.set(0.5, 1);
        this.ySortedLayer.addChild(carry);

        cVis = { sprite, carry, renderX: c.x, renderY: c.y };
        this.tribeCourierVisuals.set(c.id, cVis);
      }
      const nextPos = interpolatePos(cVis.renderX, cVis.renderY, c.x, c.y, moveAlpha);
      cVis.renderX = nextPos.x;
      cVis.renderY = nextPos.y;

      const frame = c.phase === 'VISITING' ? 0 : walkFrame;
      cVis.sprite.texture = this.textures.tribeVillagerFrames[c.fromTribeId].ADULT[frame];
      const px = cVis.renderX * TILE_SIZE;
      const py = cVis.renderY * TILE_SIZE;
      cVis.sprite.position.set(px, py);
      cVis.sprite.scale.set(c.facing === 'left' ? -1 : 1, 1);
      cVis.sprite.zIndex = py;
      cVis.sprite.visible = true;

      cVis.carry.position.set(px + (c.facing === 'left' ? -4 : 4), py - 5);
      cVis.carry.zIndex = py + 1;
      cVis.carry.visible = true;
    }

    for (const [id, cVis] of this.tribeCourierVisuals.entries()) {
      if (!this.reusableActiveCouriers.has(id)) {
        cVis.sprite.visible = false;
        cVis.carry.visible = false;
      }
    }

    // Regional Merchant Caravans
    this.reusableActiveCaravans.clear();
    const stallFrame = Math.floor(this.elapsedRenderMs / 450) % 2;
    for (const car of this.engine.tribeSystem.regionalCaravans) {
      const cx = Math.floor(car.x / CHUNK_SIZE);
      const cy = Math.floor(car.y / CHUNK_SIZE);
      const chunk = this.chunkCache.get(`${cx},${cy}`);
      if (!chunk || !chunk.attached) {
        const existing = this.caravanVisuals.get(car.id);
        if (existing) {
          existing.renderX = car.x;
          existing.renderY = car.y;
          existing.vehicle.visible = false;
          existing.npc.visible = false;
        }
        continue;
      }

      this.reusableActiveCaravans.add(car.id);
      let vis = this.caravanVisuals.get(car.id);
      if (!vis) {
        const vehicle = new Sprite(this.textures.merchantCarts[car.merchantVariant][0]);
        vehicle.anchor.set(0.5, 1);
        this.ySortedLayer.addChild(vehicle);

        const npc = new Sprite(this.textures.merchants[car.merchantVariant][0]);
        npc.anchor.set(0.5, 1);
        this.ySortedLayer.addChild(npc);

        vis = { vehicle, npc, renderX: car.x, renderY: car.y };
        this.caravanVisuals.set(car.id, vis);
      }

      const nextPos = interpolatePos(vis.renderX, vis.renderY, car.x, car.y, moveAlpha);
      vis.renderX = nextPos.x;
      vis.renderY = nextPos.y;

      const px = vis.renderX * TILE_SIZE;
      const py = vis.renderY * TILE_SIZE;
      vis.vehicle.visible = true;
      vis.npc.visible = true;

      if (car.phase === 'TRADING') {
        vis.vehicle.texture = this.textures.merchantStalls[car.merchantVariant][stallFrame];
        vis.vehicle.scale.set(1, 1);
        vis.vehicle.position.set(px, py);
        vis.vehicle.zIndex = py;

        vis.npc.texture = this.textures.merchants[car.merchantVariant][stallFrame === 1 ? 2 : 0];
        vis.npc.scale.set(1, 1);
        vis.npc.position.set(px - 20, py + 2);
        vis.npc.zIndex = py + 1;
      } else {
        vis.vehicle.texture = this.textures.merchantCarts[car.merchantVariant][walkFrame];
        vis.vehicle.scale.set(car.facing === 'right' ? -1 : 1, 1);
        vis.vehicle.position.set(px, py);
        vis.vehicle.zIndex = py;

        vis.npc.texture = this.textures.merchants[car.merchantVariant][walkFrame];
        vis.npc.scale.set(car.facing === 'right' ? -1 : 1, 1);
        vis.npc.position.set(px + (car.facing === 'right' ? -16 : 16), py + 2);
        vis.npc.zIndex = py + 1;

        if (Math.random() < 0.15 && this.particles.length < 180) {
          this.particles.push({
            x: px + (car.facing === 'right' ? -10 : 10),
            y: py - 2,
            vx: 0,
            vy: -0.01,
            lifeMs: 0,
            maxLifeMs: 360,
            color: 0xb89c72,
          });
        }
      }
    }

    for (const [id, vis] of this.caravanVisuals.entries()) {
      if (!this.reusableActiveCaravans.has(id)) {
        vis.vehicle.visible = false;
        vis.npc.visible = false;
      }
    }
  }

  private syncMerchantNpc(state: RenderSimState, deltaMS: number): void {
    if (
      !this.textures ||
      !this.merchantVehicleSprite ||
      !this.merchantSnowSprite ||
      !this.merchantAutumnSprite ||
      !this.merchantSprite ||
      !this.merchantLabel
    ) {
      return;
    }

    const merchantId = state.activeMerchant.id;
    if (this.lastMerchantId !== merchantId) {
      this.lastMerchantId = merchantId;
      this.merchantLabel.text = state.activeMerchant.name;
      this.merchantRenderX = state.merchantPos.x;
      this.merchantRenderY = state.merchantPos.y;
    }

    if (!this.merchantPosInitialized) {
      this.merchantRenderX = state.merchantPos.x;
      this.merchantRenderY = state.merchantPos.y;
      this.merchantPosInitialized = true;
    } else {
      const moveAlpha = 1 - Math.exp(-deltaMS * 0.018 * Math.max(1, state.speed));
      const nextPos = interpolatePos(
        this.merchantRenderX,
        this.merchantRenderY,
        state.merchantPos.x,
        state.merchantPos.y,
        moveAlpha
      );
      this.merchantRenderX = nextPos.x;
      this.merchantRenderY = nextPos.y;
    }

    const px = this.merchantRenderX * TILE_SIZE;
    const py = this.merchantRenderY * TILE_SIZE;

    if (state.merchantPhase === 'PARKED') {
      if (state.speed > 0) {
        this.merchantAnimAccumMs += deltaMS * state.speed;
        if (this.merchantAnimAccumMs >= 480) {
          this.merchantAnimAccumMs = 0;
          this.merchantIdleFrame = (this.merchantIdleFrame + 1) % 2;
        }
      }
      this.merchantCartFrame = 0;
      this.merchantDustAccumMs = 0;
      this.merchantVehicleSprite.texture =
        this.textures.merchantStalls[merchantId][this.merchantIdleFrame];
      this.merchantVehicleSprite.scale.set(1, 1);
      this.merchantVehicleSprite.position.set(px, py);
      this.merchantVehicleSprite.zIndex = py;

      this.merchantSnowSprite.texture = this.textures.seasonal.snowCapStall;
      this.merchantSnowSprite.scale.set(1, 1);
      this.merchantSnowSprite.position.set(px, py);
      this.merchantSnowSprite.zIndex = py + 0.1;
      this.merchantAutumnSprite.texture = this.textures.seasonal.autumnLeavesStall;
      this.merchantAutumnSprite.scale.set(1, 1);
      this.merchantAutumnSprite.position.set(px, py);
      this.merchantAutumnSprite.zIndex = py + 0.2;
      this.merchantAutumnSprite.visible = true;

      this.merchantSprite.texture = this.textures.merchants[merchantId][this.merchantIdleFrame === 1 ? 2 : 0];
      this.merchantSprite.scale.set(1, 1);
      this.merchantSprite.visible = true;
      this.merchantSprite.position.set(px - 22, py + 2);
      this.merchantSprite.zIndex = py + 2;
      this.merchantLabel.position.set(px - 22, py + 3);
    } else {
      if (state.speed > 0) {
        this.merchantAnimAccumMs += deltaMS * state.speed;
        if (this.merchantAnimAccumMs >= 130) {
          this.merchantAnimAccumMs = 0;
          this.merchantCartFrame = (this.merchantCartFrame + 1) % 4;
        }
        // Wheel dust particles while cart is moving
        this.merchantDustAccumMs += deltaMS * state.speed;
        if (this.merchantDustAccumMs >= 180 && this.particles.length < 180) {
          this.merchantDustAccumMs = 0;
          const dustDir = state.merchantFacing === 'right' ? -1 : 1;
          this.particles.push({
            x: px + dustDir * 12,
            y: py - 2,
            vx: dustDir * 0.012,
            vy: -0.01,
            lifeMs: 0,
            maxLifeMs: 420,
            color: 0xb89c72,
          });
        }
      }
      this.merchantVehicleSprite.texture =
        this.textures.merchantCarts[merchantId][this.merchantCartFrame];
      this.merchantVehicleSprite.scale.set(state.merchantFacing === 'right' ? -1 : 1, 1);
      this.merchantVehicleSprite.position.set(px, py);
      this.merchantVehicleSprite.zIndex = py;

      this.merchantSnowSprite.texture = this.textures.seasonal.snowCapCart;
      this.merchantSnowSprite.scale.set(this.merchantVehicleSprite.scale.x, 1);
      this.merchantSnowSprite.position.set(px, py);
      this.merchantSnowSprite.zIndex = py + 0.1;
      this.merchantAutumnSprite.visible = false;

      const walkSide = state.merchantFacing === 'right' ? -18 : 18;
      this.merchantSprite.texture = this.textures.merchants[merchantId][this.merchantCartFrame];
      this.merchantSprite.visible = true;
      this.merchantSprite.scale.set(state.merchantFacing === 'right' ? -1 : 1, 1);
      this.merchantSprite.position.set(px + walkSide, py + 2);
      this.merchantSprite.zIndex = py + 2;
      this.merchantLabel.position.set(px, py + 3);
    }

    this.merchantSnowSprite.alpha = this.seasonalSnowLayer.alpha;
    this.merchantAutumnSprite.alpha = this.seasonalAutumnLayer.alpha;

    if (merchantId === 'pak_budi' || merchantId === 'ardi' || merchantId === 'mbah_darto') {
      const lx =
        state.merchantPhase === 'PARKED'
          ? px - 14
          : state.merchantFacing === 'right'
            ? px + 10
            : px - 10;
      this.merchantDynamicLight = {
        x: lx,
        y: py - 16,
        radius: state.merchantPhase === 'PARKED' ? 76 : 58,
        phase: 1.7,
      };
    } else {
      this.merchantDynamicLight = null;
    }
  }

  private syncVillagersAndOcclusion(deltaMS: number, currentTick: number, speed: number): void {
    if (!this.textures) return;
    const isSimRunning = speed > 0;
    const villagers = this.engine.world.entities;
    const moveAlpha = 1 - Math.exp(-deltaMS * 0.018 * Math.max(1, speed));

    // Compute viewport bounds ONCE outside loop (zero per-entity allocation)
    const bounds = this.camera?.getViewportWorldBounds(
      this.hostElement.clientWidth,
      this.hostElement.clientHeight
    );

    for (const v of villagers) {
      const vis = this.villagerVisuals.get(v.id);
      if (!vis) continue;

      const dxRaw = v.position.x - vis.renderX;
      if (Math.abs(dxRaw) > 0.02) {
        vis.facingLeft = dxRaw < 0;
      }
      const nextPos = interpolatePos(vis.renderX, vis.renderY, v.position.x, v.position.y, moveAlpha);
      vis.renderX = nextPos.x;
      vis.renderY = nextPos.y;

      const isMoving = isSimRunning && v.taskState === 'MOVING';
      if (isMoving) {
        vis.animAccumMs += deltaMS * speed;
        if (vis.animAccumMs >= 130) {
          vis.animAccumMs = 0;
          vis.frameIndex = (vis.frameIndex + 1) % 4;
        }
      } else {
        vis.animAccumMs = 0;
        vis.frameIndex = 0;
      }

      vis.sprite.texture = this.textures.villagerFrames[vis.variant][v.lifeStage][vis.frameIndex];

      const px = vis.renderX * TILE_SIZE;
      const isSleeping = v.taskState === 'SLEEPING' && v.sleepTarget !== null;
      const bedBaseY = isSleeping && v.sleepTarget ? (Math.floor(v.sleepTarget.y) + 1) * TILE_SIZE : 0;
      const py = isSleeping ? bedBaseY - 8 : vis.renderY * TILE_SIZE;

      const inView =
        !bounds ||
        (px >= bounds.minX - 32 &&
          px <= bounds.maxX + 32 &&
          py >= bounds.minY - 32 &&
          py <= bounds.maxY + 32);

      vis.sprite.visible = inView;
      if (!inView) {
        vis.carrySprite.visible = false;
        vis.label.visible = false;
        vis.idleBubble.visible = false;
        vis.sleepBubble.visible = false;
        vis.coldBubble.visible = false;
        vis.chatBubble.visible = false;
        vis.emoteSprite.visible = false;
        continue;
      }

      // Integer 1:1 scale (dedicated pixel-aligned CHILD / ADULT / ELDER frames — zero mixels!)
      vis.sprite.scale.set(vis.facingLeft ? -1 : 1, 1);
      vis.sprite.tint = v.isSick ? 0xc2e6b0 : 0xffffff;
      vis.label.visible = true;

      vis.sprite.position.set(px, py);
      vis.sprite.zIndex = isSleeping ? bedBaseY - 2 : py;

      if (v.carryingItem && !isSleeping) {
        vis.carrySprite.texture = this.textures.carryItems[v.carryingItem];
        vis.carrySprite.position.set(px + (vis.facingLeft ? -4 : 4), py - 5);
        vis.carrySprite.zIndex = py + 1;
        vis.carrySprite.visible = true;
      } else {
        vis.carrySprite.visible = false;
      }

      if (v.taskState === 'WORKING' && isSimRunning && Math.random() < 0.09 && this.particles.length < 180) {
        const task = v.currentTaskId ? this.engine.taskManager.getTask(v.currentTaskId) : null;
        const pColor =
          task?.type === 'CRAFT_TOOL' || task?.type === 'SMELT_IRON'
            ? 0xffa630
            : task?.category === 'farm'
              ? 0x8ad4e6
              : 0xc88a4b;
        this.particles.push({
          x: px + (Math.random() - 0.5) * 6,
          y: py - 6,
          vx: (Math.random() - 0.5) * 0.025,
          vy: -0.025,
          lifeMs: 0,
          maxLifeMs: 360,
          color: pColor,
        });
      }

      vis.label.position.set(px, (isSleeping ? bedBaseY : py) + 1);
      const isCold = v.warmth < 30;
      const isChatting = currentTick < v.chattingUntilTick;
      const hasActivity = v.idleActivity && v.idleActivity !== 'NONE';
      vis.coldBubble.visible = isCold;
      vis.coldBubble.position.set(px, py - 24);
      vis.chatBubble.visible = !isCold && isChatting;
      vis.chatBubble.position.set(px, py - 24);

      if (!isCold && !isChatting && hasActivity && v.taskState !== 'SLEEPING') {
        const emoteKey =
          v.idleActivity === 'BROWSE_MERCHANT'
            ? 'bread'
            : v.idleActivity === 'WARM_GATHER'
              ? 'music'
              : v.idleActivity === 'TEND_GARDEN'
                ? 'heart'
                : v.idleActivity === 'INSPECT_CRATE'
                  ? 'work'
                  : 'chat';
        vis.emoteSprite.texture = this.textures.emoteBubbles[emoteKey];
        vis.emoteSprite.position.set(px, py - 24);
        vis.emoteSprite.visible = true;
      } else {
        vis.emoteSprite.visible = false;
      }

      vis.idleBubble.visible =
        !isCold &&
        !isChatting &&
        !hasActivity &&
        v.taskState === 'IDLE' &&
        (v.idleCooldownTicks ?? 0) === 0 &&
        !v.isWaitingPath;
      vis.idleBubble.position.set(px, py - 24);
      vis.sleepBubble.visible = !isCold && v.taskState === 'SLEEPING';
      vis.sleepBubble.position.set(px, py - 24);
    }

    const fadeStep = Math.min(1, deltaMS * 0.015);
    for (let i = 0; i < this.occludables.length; i++) {
      const item = this.occludables[i];
      let shouldHide = false;
      if (this.proximityHideEnabled && item.isOccluder) {
        for (let j = 0; j < villagers.length; j++) {
          const v = villagers[j];
          const dx = Math.abs(v.position.x - item.baseTileX);
          const dy = item.baseTileY - v.position.y;
          if (dx <= item.radiusX && dy >= -0.15 && dy <= item.backRangeY) {
            shouldHide = true;
            break;
          }
        }
      }
      const targetAlpha = shouldHide ? item.hiddenAlpha : 1.0;
      item.sprite.alpha += (targetAlpha - item.sprite.alpha) * fadeStep;
    }
  }

  private getBlueprintTexture(type: TaskType): Texture | null {
    if (!this.textures) return null;
    switch (type) {
      case 'build_wall': return this.textures.walls[0];
      case 'build_door': return this.textures.doorWood;
      case 'build_floor': return this.textures.floorWood;
      case 'build_bed': return this.textures.bed;
      case 'build_crate': return this.textures.crate;
      case 'build_fence': return this.textures.fences[0];
      case 'build_torch': return this.textures.torch;
      case 'build_flower_pot': return this.textures.flowerPot;
      case 'build_oven': return this.textures.oven;
      case 'build_smelter': return this.textures.smelter;
      case 'build_anvil': return this.textures.anvil;
      case 'build_road': return this.textures.roads[0];
      case 'build_bridge': return this.textures.bridgeWood;
      case 'build_watchtower': return this.textures.watchtower;
      case 'build_outpost': return this.textures.outpostBanner[0];
      case 'build_blast_furnace': return this.textures.blastFurnace;
      case 'build_watermill': return this.textures.watermillFrames[0];
      case 'build_covenant_hall': return this.textures.covenantHall;
      case 'plant_wheat': return this.textures.farmland;
      default: return null;
    }
  }

  private isBottomAnchoredTask(type: TaskType): boolean {
    return (
      type === 'build_wall' ||
      type === 'build_door' ||
      type === 'build_bed' ||
      type === 'build_crate' ||
      type === 'build_fence' ||
      type === 'build_torch' ||
      type === 'build_flower_pot' ||
      type === 'build_oven' ||
      type === 'build_smelter' ||
      type === 'build_anvil' ||
      type === 'build_watchtower' ||
      type === 'build_outpost' ||
      type === 'build_blast_furnace' ||
      type === 'build_watermill' ||
      type === 'build_covenant_hall'
    );
  }

  private syncTaskOverlays(observerView: boolean): void {
    if (!this.textures) return;
    const tasks = this.engine.taskManager.getAllTasks();
    this.reusableActiveTasks.clear();

    let hasAnyProgress = false;
    for (let i = 0; i < tasks.length; i++) {
      const task = tasks[i];
      this.reusableActiveTasks.add(task.id);
      const px = task.targetX * TILE_SIZE;
      const py = task.targetY * TILE_SIZE;

      let vis = this.taskVisuals.get(task.id);
      if (!vis || vis.type !== task.type || vis.targetX !== task.targetX || vis.targetY !== task.targetY) {
        if (vis) {
          vis.ghost?.destroy();
          vis.marker?.destroy();
          vis.flag?.destroy();
        }
        let ghost: Sprite | null = null;
        let marker: Sprite | null = null;
        let flag: Sprite | null = null;

        const blueprintTex = this.getBlueprintTexture(task.type);
        if (blueprintTex) {
          ghost = new Sprite(blueprintTex);
          if (this.isBottomAnchoredTask(task.type)) {
            ghost.anchor.set(0, 1);
            ghost.position.set(px, py + TILE_SIZE);
          } else {
            ghost.position.set(px, py);
          }
          ghost.alpha = 0.5;
          ghost.tint = 0xc9e8a8;
          this.taskOverlayContainer.addChild(ghost);
        }

        if (task.type === 'EXPLORE') {
          flag = new Sprite(this.textures.exploreFlag[this.merchantIdleFrame]);
          flag.anchor.set(0, 1);
          flag.position.set(px, py + TILE_SIZE);
          this.taskOverlayContainer.addChild(flag);
        } else if (!observerView) {
          marker = new Sprite(this.textures.taskMarker);
          marker.position.set(px, py);
          this.taskOverlayContainer.addChild(marker);
        }

        vis = { type: task.type, targetX: task.targetX, targetY: task.targetY, ghost, marker, flag };
        this.taskVisuals.set(task.id, vis);
      } else if (vis.flag) {
        vis.flag.texture = this.textures.exploreFlag[this.merchantIdleFrame];
      }

      if (task.progressTicks > 0) {
        hasAnyProgress = true;
      }
    }

    for (const [id, vis] of this.taskVisuals.entries()) {
      if (!this.reusableActiveTasks.has(id)) {
        vis.ghost?.destroy();
        vis.marker?.destroy();
        vis.flag?.destroy();
        this.taskVisuals.delete(id);
      }
    }

    if (hasAnyProgress || this.lastTaskProgressDrawn) {
      this.taskProgressGraphics.clear();
      this.lastTaskProgressDrawn = hasAnyProgress;
      if (hasAnyProgress) {
        for (let i = 0; i < tasks.length; i++) {
          const task = tasks[i];
          if (task.progressTicks <= 0 || task.type === 'EXPLORE') continue;
          const px = task.targetX * TILE_SIZE;
          const py = task.targetY * TILE_SIZE;
          const pct = Math.min(1, task.progressTicks / task.workTicksRequired);
          this.taskProgressGraphics.rect(px + 2, py - 4, 12, 3).fill(0x3b2618);
          this.taskProgressGraphics.rect(px + 3, py - 3, Math.round(10 * pct), 1).fill(0xffa630);
        }
      }
    }
  }

  private syncGhostPreview(): void {
    if (!this.textures || !this.hoveredTile) {
      this.ghostContainer.visible = false;
      return;
    }

    const { x, y } = this.hoveredTile;
    const px = x * TILE_SIZE;
    const py = y * TILE_SIZE;
    const hoveredCell = this.engine.grid.getTile(x, y);

    if (this.toolMode === 'none') {
      if (hoveredCell?.prop === 'outpost_banner') {
        this.ghostContainer.visible = true;
        this.ghostHighlight.clear();
        this.ghostHighlight
          .circle(px + TILE_SIZE / 2, py + TILE_SIZE / 2, 14 * TILE_SIZE)
          .stroke({ width: 1.5, color: 0xa855f7, alpha: 0.75 });
        if (this.ghostSprite) this.ghostSprite.visible = false;
      } else {
        this.ghostContainer.visible = false;
      }
      return;
    }

    this.ghostContainer.visible = true;
    const valid = this.engine.canApplyToolAtTile(this.toolMode, x, y);

    this.ghostHighlight.clear();
    this.ghostHighlight
      .rect(px, py, TILE_SIZE, TILE_SIZE)
      .fill({ color: valid ? 0x84cc16 : 0xef4444, alpha: 0.25 })
      .stroke({ width: 1, color: valid ? 0xa3e635 : 0xf87171, alpha: 0.9 });
    if (this.toolMode === 'build_outpost') {
      this.ghostHighlight
        .circle(px + TILE_SIZE / 2, py + TILE_SIZE / 2, 14 * TILE_SIZE)
        .stroke({ width: 1.5, color: valid ? 0xa855f7 : 0xf87171, alpha: 0.7 });
    }

    let previewTex = null;
    if (this.toolMode === 'build_wall') previewTex = this.textures.walls[0];
    else if (this.toolMode === 'build_door') previewTex = this.textures.doorWood;
    else if (this.toolMode === 'build_floor') previewTex = this.textures.floorWood;
    else if (this.toolMode === 'build_bed') previewTex = this.textures.bed;
    else if (this.toolMode === 'build_crate') previewTex = this.textures.crate;
    else if (this.toolMode === 'build_fence') previewTex = this.textures.fences[0];
    else if (this.toolMode === 'build_torch') previewTex = this.textures.torch;
    else if (this.toolMode === 'build_flower_pot') previewTex = this.textures.flowerPot;
    else if (this.toolMode === 'build_oven') previewTex = this.textures.oven;
    else if (this.toolMode === 'build_smelter') previewTex = this.textures.smelter;
    else if (this.toolMode === 'build_anvil') previewTex = this.textures.anvil;
    else if (this.toolMode === 'build_road') previewTex = this.textures.roads[0];
    else if (this.toolMode === 'build_bridge') previewTex = this.textures.bridgeWood;
    else if (this.toolMode === 'build_watchtower') previewTex = this.textures.watchtower;
    else if (this.toolMode === 'build_outpost') previewTex = this.textures.outpostBanner[0];
    else if (this.toolMode === 'build_blast_furnace') previewTex = this.textures.blastFurnace;
    else if (this.toolMode === 'build_watermill') previewTex = this.textures.watermillFrames[0];
    else if (this.toolMode === 'build_covenant_hall') previewTex = this.textures.covenantHall;
    else if (this.toolMode === 'farm_plot') previewTex = this.textures.farmland;
    else if (this.toolMode === 'explore') previewTex = this.textures.exploreFlag[0];

    if (previewTex) {
      if (!this.ghostSprite) {
        this.ghostSprite = new Sprite(previewTex);
        this.ghostContainer.addChild(this.ghostSprite);
      } else {
        this.ghostSprite.texture = previewTex;
      }
      this.ghostSprite.visible = true;
      if (
        this.toolMode === 'build_wall' ||
        this.toolMode === 'build_door' ||
        this.toolMode === 'build_bed' ||
        this.toolMode === 'build_crate' ||
        this.toolMode === 'build_fence' ||
        this.toolMode === 'build_torch' ||
        this.toolMode === 'build_flower_pot' ||
        this.toolMode === 'build_oven' ||
        this.toolMode === 'build_smelter' ||
        this.toolMode === 'build_anvil' ||
        this.toolMode === 'build_watchtower' ||
        this.toolMode === 'build_outpost' ||
        this.toolMode === 'build_blast_furnace' ||
        this.toolMode === 'build_watermill' ||
        this.toolMode === 'build_covenant_hall' ||
        this.toolMode === 'explore'
      ) {
        this.ghostSprite.anchor.set(0, 1);
        this.ghostSprite.position.set(px, py + TILE_SIZE);
      } else {
        this.ghostSprite.anchor.set(0, 0);
        this.ghostSprite.position.set(px, py);
      }
      this.ghostSprite.alpha = 0.6;
      this.ghostSprite.tint = valid ? 0xd9f99d : 0xfca5a5;
    } else if (this.ghostSprite) {
      this.ghostSprite.visible = false;
    }
  }

  public destroy(): void {
    this.isDestroyed = true;
    for (const vis of this.taskVisuals.values()) {
      vis.ghost?.destroy();
      vis.marker?.destroy();
      vis.flag?.destroy();
    }
    this.taskVisuals.clear();
    if (this.app) {
      this.app.canvas.removeEventListener('pointerdown', this.onPointerDownBound);
      this.app.canvas.removeEventListener('pointermove', this.onPointerMoveBound);
      this.app.canvas.removeEventListener('contextmenu', this.onContextMenuBound);
    }
    window.removeEventListener('pointerup', this.onPointerUpBound);
    this.camera?.destroy();
    this.camera = null;
    if (this.app) {
      this.app.destroy(true, { children: true });
      this.app = null;
    }
  }
}
