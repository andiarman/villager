import type { Container } from 'pixi.js';
import { TILE_SIZE } from '../sim/types';

export class CameraController {
  private readonly target: Container;
  private readonly domElement: HTMLElement;

  private zoom = 2;
  private readonly minZoom = 0.5;
  private readonly maxZoom = 4;

  private panX = 0;
  private panY = 0;
  private leftDragPanEnabled = true;
  private isDragging = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private onManualInteract?: () => void;

  private readonly onPointerDownBound: (e: PointerEvent) => void;
  private readonly onPointerMoveBound: (e: PointerEvent) => void;
  private readonly onPointerUpBound: () => void;
  private readonly onWheelBound: (e: WheelEvent) => void;

  constructor(target: Container, domElement: HTMLElement) {
    this.target = target;
    this.domElement = domElement;

    this.onPointerDownBound = this.onPointerDown.bind(this);
    this.onPointerMoveBound = this.onPointerMove.bind(this);
    this.onPointerUpBound = this.onPointerUp.bind(this);
    this.onWheelBound = this.onWheel.bind(this);

    this.domElement.addEventListener('pointerdown', this.onPointerDownBound);
    window.addEventListener('pointermove', this.onPointerMoveBound);
    window.addEventListener('pointerup', this.onPointerUpBound);
    this.domElement.addEventListener('wheel', this.onWheelBound, { passive: false });
  }

  public centerOnTile(tileX: number, tileY: number, viewportWidth: number, viewportHeight: number): void {
    const worldX = tileX * TILE_SIZE + TILE_SIZE / 2;
    const worldY = tileY * TILE_SIZE + TILE_SIZE / 2;
    this.panX = viewportWidth / 2 - worldX * this.zoom;
    this.panY = viewportHeight / 2 - worldY * this.zoom;
    this.applyTransform();
  }

  public smoothFollowTile(
    tileX: number,
    tileY: number,
    viewportWidth: number,
    viewportHeight: number,
    deltaMS = 16.67
  ): void {
    const worldX = tileX * TILE_SIZE;
    const worldY = tileY * TILE_SIZE;
    const targetPanX = viewportWidth / 2 - worldX * this.zoom;
    const targetPanY = viewportHeight / 2 - worldY * this.zoom;
    const alpha = 1 - Math.exp(-Math.min(deltaMS, 50) * 0.012);
    this.panX += (targetPanX - this.panX) * alpha;
    this.panY += (targetPanY - this.panY) * alpha;
    this.applyTransform();
  }

  public setOnManualInteract(cb: (() => void) | undefined): void {
    this.onManualInteract = cb;
  }

  public setLeftDragPanEnabled(enabled: boolean): void {
    this.leftDragPanEnabled = enabled;
    this.domElement.style.cursor = enabled ? 'grab' : 'crosshair';
  }

  private onPointerDown(e: PointerEvent): void {
    if (e.button === 2) {
      this.onManualInteract?.();
    }
    const isLeftAllowed = e.button === 0 && this.leftDragPanEnabled;
    if (!isLeftAllowed && e.button !== 1 && e.button !== 2) return;
    this.isDragging = true;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.domElement.style.cursor = 'grabbing';
  }

  private onPointerMove(e: PointerEvent): void {
    if (!this.isDragging) return;
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    if (Math.abs(dx) > 2 || Math.abs(dy) > 2) {
      this.onManualInteract?.();
    }
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;

    this.panX += dx;
    this.panY += dy;
    this.applyTransform();
  }

  private onPointerUp(): void {
    if (!this.isDragging) return;
    this.isDragging = false;
    this.domElement.style.cursor = 'grab';
  }

  private onWheel(e: WheelEvent): void {
    e.preventDefault();
    const rect = this.domElement.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;

    const worldBeforeX = (mouseX - this.panX) / this.zoom;
    const worldBeforeY = (mouseY - this.panY) / this.zoom;

    const zoomFactor = e.deltaY < 0 ? 1.15 : 1 / 1.15;
    const nextZoom = Math.min(this.maxZoom, Math.max(this.minZoom, this.zoom * zoomFactor));
    this.zoom = Math.round(nextZoom * 100) / 100;

    this.panX = mouseX - worldBeforeX * this.zoom;
    this.panY = mouseY - worldBeforeY * this.zoom;
    this.applyTransform();
  }

  public getViewportWorldBounds(
    viewportWidth: number,
    viewportHeight: number
  ): { minX: number; minY: number; maxX: number; maxY: number } {
    return {
      minX: -this.panX / this.zoom,
      minY: -this.panY / this.zoom,
      maxX: (viewportWidth - this.panX) / this.zoom,
      maxY: (viewportHeight - this.panY) / this.zoom,
    };
  }

  private applyTransform(): void {
    this.target.scale.set(this.zoom);
    this.target.position.set(Math.round(this.panX), Math.round(this.panY));
  }

  public destroy(): void {
    this.domElement.removeEventListener('pointerdown', this.onPointerDownBound);
    window.removeEventListener('pointermove', this.onPointerMoveBound);
    window.removeEventListener('pointerup', this.onPointerUpBound);
    this.domElement.removeEventListener('wheel', this.onWheelBound);
  }
}
