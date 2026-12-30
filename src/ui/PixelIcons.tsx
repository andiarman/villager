import { PALETTE } from '../render/palette';

export type PixelIconName =
  | 'wood'
  | 'ore'
  | 'wheat'
  | 'bread'
  | 'coins'
  | 'ironIngot'
  | 'ironTool'
  | 'ancientEmber'
  | 'ancientBlueprint'
  | 'axe'
  | 'hoe'
  | 'explore'
  | 'hammer'
  | 'broom'
  | 'cancel'
  | 'wall'
  | 'floor'
  | 'road'
  | 'bridge'
  | 'door'
  | 'fence'
  | 'bed'
  | 'crate'
  | 'torch'
  | 'flowerPot'
  | 'oven'
  | 'smelter'
  | 'anvil'
  | 'watchtower'
  | 'outpost'
  | 'blastFurnace'
  | 'watermill'
  | 'covenantHall'
  | 'lock'
  | 'sun'
  | 'moon'
  | 'rain'
  | 'snow'
  | 'storm'
  | 'wind'
  | 'heat'
  | 'crown'
  | 'cart'
  | 'diplomacy'
  | 'clipboard'
  | 'house'
  | 'gear'
  | 'help'
  | 'camera'
  | 'film'
  | 'eye'
  | 'arrowDown'
  | 'play'
  | 'pause'
  | 'fastForward'
  | 'speaker'
  | 'speakerOff'
  | 'globe'
  | 'save'
  | 'load'
  | 'trash'
  | 'export'
  | 'import'
  | 'check'
  | 'cross'
  | 'users'
  | 'smile'
  | 'grid'
  | 'wanderer'
  | 'festival';

interface PixelIconProps {
  name: PixelIconName;
  size?: number;
  className?: string;
}

export function PixelIcon({ name, size = 20, className }: PixelIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      className={className ? `pixel-svg-icon ${className}` : 'pixel-svg-icon'}
      aria-hidden="true"
    >
      {renderIconGlyph(name)}
    </svg>
  );
}

function renderIconGlyph(name: PixelIconName) {
  switch (name) {
    case 'wood':
      return (
        <>
          <rect x="1" y="4" width="14" height="8" fill={PALETTE.wood.outline} />
          <rect x="2" y="5" width="9" height="6" fill={PALETTE.wood.barkMid} />
          <rect x="2" y="5" width="9" height="2" fill={PALETTE.wood.barkLight} />
          <rect x="2" y="9" width="9" height="2" fill={PALETTE.wood.barkShadow} />
          <rect x="4" y="7" width="4" height="1" fill={PALETTE.wood.barkShadow} />
          <rect x="11" y="5" width="3" height="6" fill={PALETTE.wood.midtone} />
          <rect x="11" y="5" width="2" height="2" fill={PALETTE.wood.highlight} />
          <rect x="12" y="7" width="1" height="2" fill={PALETTE.wood.shadow} />
        </>
      );
    case 'ore':
      return (
        <>
          <rect x="3" y="4" width="10" height="9" fill={PALETTE.ore.outline} />
          <rect x="2" y="6" width="12" height="6" fill={PALETTE.ore.outline} />
          <rect x="3" y="6" width="10" height="5" fill={PALETTE.ore.midtone} />
          <rect x="4" y="5" width="5" height="3" fill={PALETTE.ore.highlight} />
          <rect x="5" y="4" width="3" height="2" fill={PALETTE.ore.spark} />
          <rect x="9" y="7" width="3" height="3" fill={PALETTE.ore.bright} />
          <rect x="10" y="7" width="2" height="1" fill={PALETTE.ore.spark} />
          <rect x="4" y="10" width="8" height="2" fill={PALETTE.ore.shadow} />
        </>
      );
    case 'wheat':
      return (
        <>
          <rect x="7" y="8" width="2" height="6" fill={PALETTE.wheat.stalkRipe} />
          <rect x="4" y="3" width="3" height="6" fill={PALETTE.wood.outline} />
          <rect x="9" y="2" width="3" height="7" fill={PALETTE.wood.outline} />
          <rect x="5" y="4" width="2" height="4" fill={PALETTE.wheat.ripeMid} />
          <rect x="9" y="3" width="2" height="5" fill={PALETTE.wheat.ripeLight} />
          <rect x="7" y="2" width="2" height="6" fill={PALETTE.wheat.ripeLight} />
          <rect x="4" y="10" width="3" height="3" fill={PALETTE.foliage.midtone} />
          <rect x="9" y="10" width="3" height="3" fill={PALETTE.foliage.shadow} />
        </>
      );
    case 'bread':
      return (
        <>
          <rect x="2" y="5" width="12" height="7" fill={PALETTE.wood.outline} />
          <rect x="1" y="7" width="14" height="4" fill={PALETTE.wood.outline} />
          <rect x="3" y="6" width="10" height="2" fill={PALETTE.wood.highlight} />
          <rect x="2" y="8" width="12" height="3" fill={PALETTE.wood.midtone} />
          <rect x="3" y="10" width="10" height="1" fill={PALETTE.wood.shadow} />
          <rect x="5" y="6" width="2" height="2" fill={PALETTE.fabric.highlight} />
          <rect x="9" y="6" width="2" height="2" fill={PALETTE.fabric.highlight} />
        </>
      );
    case 'coins':
      return (
        <>
          <rect x="3" y="3" width="10" height="10" fill={PALETTE.wood.outline} />
          <rect x="4" y="2" width="8" height="12" fill={PALETTE.wood.outline} />
          <rect x="4" y="4" width="8" height="8" fill={PALETTE.ore.highlight} />
          <rect x="5" y="3" width="6" height="9" fill={PALETTE.ore.spark} />
          <rect x="6" y="4" width="2" height="6" fill={PALETTE.fabric.highlight} />
          <rect x="9" y="5" width="2" height="6" fill={PALETTE.ore.bright} />
          <rect x="5" y="11" width="6" height="1" fill={PALETTE.ore.midtone} />
        </>
      );
    case 'ironIngot':
      return (
        <>
          <rect x="2" y="5" width="12" height="7" fill={PALETTE.iron.outline} />
          <rect x="1" y="7" width="14" height="4" fill={PALETTE.iron.outline} />
          <rect x="4" y="6" width="8" height="2" fill={PALETTE.iron.highlight} />
          <rect x="2" y="8" width="12" height="2" fill={PALETTE.iron.midtone} />
          <rect x="3" y="10" width="10" height="1" fill={PALETTE.iron.shadow} />
        </>
      );
    case 'ironTool':
      return (
        <>
          <rect x="6" y="5" width="4" height="9" fill={PALETTE.wood.outline} />
          <rect x="7" y="5" width="2" height="8" fill={PALETTE.wood.midtone} />
          <rect x="2" y="2" width="12" height="4" fill={PALETTE.iron.outline} />
          <rect x="3" y="3" width="10" height="2" fill={PALETTE.iron.highlight} />
          <rect x="10" y="5" width="2" height="2" fill={PALETTE.iron.midtone} />
        </>
      );
    case 'axe':
      return (
        <>
          <rect x="6" y="4" width="4" height="10" fill={PALETTE.wood.outline} />
          <rect x="7" y="4" width="2" height="9" fill={PALETTE.wood.midtone} />
          <rect x="3" y="2" width="7" height="6" fill={PALETTE.iron.outline} />
          <rect x="4" y="3" width="5" height="4" fill={PALETTE.iron.midtone} />
          <rect x="3" y="3" width="2" height="4" fill={PALETTE.iron.highlight} />
        </>
      );
    case 'hoe':
      return (
        <>
          <rect x="6" y="4" width="4" height="10" fill={PALETTE.wood.outline} />
          <rect x="7" y="4" width="2" height="9" fill={PALETTE.wood.midtone} />
          <rect x="3" y="2" width="8" height="3" fill={PALETTE.iron.outline} />
          <rect x="4" y="3" width="6" height="2" fill={PALETTE.iron.highlight} />
          <rect x="3" y="5" width="3" height="3" fill={PALETTE.iron.midtone} />
        </>
      );
    case 'hammer':
      return (
        <>
          <rect x="6" y="6" width="4" height="8" fill={PALETTE.wood.outline} />
          <rect x="7" y="6" width="2" height="7" fill={PALETTE.wood.midtone} />
          <rect x="2" y="2" width="12" height="5" fill={PALETTE.iron.outline} />
          <rect x="3" y="3" width="10" height="2" fill={PALETTE.iron.highlight} />
          <rect x="3" y="5" width="10" height="1" fill={PALETTE.iron.shadow} />
        </>
      );
    case 'broom':
      return (
        <>
          <rect x="7" y="2" width="2" height="7" fill={PALETTE.wood.midtone} />
          <rect x="3" y="8" width="10" height="6" fill={PALETTE.wood.outline} />
          <rect x="4" y="9" width="8" height="4" fill={PALETTE.wheat.ripeMid} />
          <rect x="5" y="9" width="6" height="1" fill={PALETTE.fabric.terracottaMid} />
          <rect x="5" y="12" width="2" height="1" fill={PALETTE.wheat.ripeLight} />
          <rect x="9" y="12" width="2" height="1" fill={PALETTE.wheat.ripeLight} />
        </>
      );
    case 'cancel':
      return (
        <>
          <rect x="2" y="2" width="12" height="12" fill={PALETTE.wood.outline} />
          <rect x="3" y="3" width="10" height="10" fill={PALETTE.fabric.terracottaShadow} />
          <rect x="4" y="4" width="8" height="8" fill={PALETTE.fabric.terracottaMid} />
          <rect x="5" y="5" width="2" height="2" fill={PALETTE.fabric.highlight} />
          <rect x="9" y="5" width="2" height="2" fill={PALETTE.fabric.highlight} />
          <rect x="7" y="7" width="2" height="2" fill={PALETTE.fabric.highlight} />
          <rect x="5" y="9" width="2" height="2" fill={PALETTE.fabric.highlight} />
          <rect x="9" y="9" width="2" height="2" fill={PALETTE.fabric.highlight} />
        </>
      );
    case 'wall':
      return (
        <>
          <rect x="2" y="3" width="12" height="10" fill={PALETTE.wood.outlineWall} />
          <rect x="3" y="4" width="10" height="4" fill={PALETTE.wood.highlight} />
          <rect x="3" y="8" width="10" height="4" fill={PALETTE.wood.midtone} />
          <rect x="7" y="4" width="1" height="4" fill={PALETTE.wood.seam} />
          <rect x="5" y="8" width="1" height="4" fill={PALETTE.wood.seam} />
        </>
      );
    case 'floor':
      return (
        <>
          <rect x="2" y="3" width="12" height="10" fill={PALETTE.wood.outline} />
          <rect x="3" y="4" width="10" height="8" fill={PALETTE.wood.plankMid} />
          <rect x="3" y="4" width="10" height="2" fill={PALETTE.wood.plankHighlight} />
          <rect x="3" y="6" width="10" height="1" fill={PALETTE.wood.seam} />
          <rect x="3" y="9" width="10" height="1" fill={PALETTE.wood.seam} />
        </>
      );
    case 'road':
      return (
        <>
          <rect x="2" y="2" width="12" height="12" fill={PALETTE.warmStone.outline} />
          <rect x="3" y="3" width="10" height="10" fill={PALETTE.warmStone.shadow} />
          <rect x="3" y="3" width="5" height="4" fill={PALETTE.warmStone.highlight} />
          <rect x="9" y="3" width="4" height="5" fill={PALETTE.warmStone.midtone} />
          <rect x="3" y="8" width="6" height="4" fill={PALETTE.warmStone.midtone} />
          <rect x="10" y="9" width="3" height="4" fill={PALETTE.warmStone.highlight} />
        </>
      );
    case 'bridge':
      return (
        <>
          <rect x="1" y="2" width="14" height="12" fill={PALETTE.water.midtone} />
          <rect x="1" y="4" width="14" height="8" fill={PALETTE.wood.midtone} />
          <rect x="1" y="3" width="14" height="2" fill={PALETTE.wood.highlight} />
          <rect x="1" y="10" width="14" height="2" fill={PALETTE.wood.shadow} />
          <rect x="5" y="4" width="1" height="7" fill={PALETTE.wood.seam} />
          <rect x="10" y="4" width="1" height="7" fill={PALETTE.wood.seam} />
        </>
      );
    case 'door':
      return (
        <>
          <rect x="3" y="2" width="10" height="12" fill={PALETTE.wood.outline} />
          <rect x="4" y="3" width="8" height="10" fill={PALETTE.wood.midtone} />
          <rect x="5" y="4" width="6" height="8" fill={PALETTE.wood.highlight} />
          <rect x="9" y="7" width="2" height="2" fill={PALETTE.iron.highlight} />
        </>
      );
    case 'fence':
      return (
        <>
          <rect x="3" y="4" width="3" height="9" fill={PALETTE.wood.outline} />
          <rect x="10" y="4" width="3" height="9" fill={PALETTE.wood.outline} />
          <rect x="4" y="5" width="1" height="7" fill={PALETTE.wood.midtone} />
          <rect x="11" y="5" width="1" height="7" fill={PALETTE.wood.midtone} />
          <rect x="2" y="6" width="12" height="2" fill={PALETTE.wood.highlight} />
          <rect x="2" y="10" width="12" height="2" fill={PALETTE.wood.shadow} />
        </>
      );
    case 'bed':
      return (
        <>
          <rect x="3" y="2" width="10" height="12" fill={PALETTE.wood.outline} />
          <rect x="4" y="3" width="8" height="3" fill={PALETTE.fabric.highlight} />
          <rect x="4" y="6" width="8" height="6" fill={PALETTE.fabric.terracottaMid} />
          <rect x="4" y="10" width="8" height="2" fill={PALETTE.fabric.terracottaShadow} />
        </>
      );
    case 'crate':
      return (
        <>
          <rect x="2" y="2" width="12" height="12" fill={PALETTE.wood.outline} />
          <rect x="3" y="3" width="10" height="10" fill={PALETTE.wood.midtone} />
          <rect x="4" y="4" width="8" height="8" fill={PALETTE.wood.plankHighlight} />
          <rect x="3" y="7" width="10" height="2" fill={PALETTE.wood.shadow} />
        </>
      );
    case 'torch':
      return (
        <>
          <rect x="6" y="7" width="4" height="7" fill={PALETTE.wood.outline} />
          <rect x="7" y="7" width="2" height="6" fill={PALETTE.wood.barkMid} />
          <rect x="5" y="2" width="6" height="5" fill={PALETTE.ore.outline} />
          <rect x="6" y="3" width="4" height="4" fill={PALETTE.ore.bright} />
          <rect x="7" y="4" width="2" height="2" fill={PALETTE.ore.spark} />
        </>
      );
    case 'flowerPot':
      return (
        <>
          <rect x="4" y="8" width="8" height="6" fill={PALETTE.wood.outline} />
          <rect x="5" y="9" width="6" height="4" fill={PALETTE.fabric.terracottaMid} />
          <rect x="4" y="8" width="8" height="2" fill={PALETTE.fabric.terracottaLight} />
          <rect x="7" y="5" width="2" height="3" fill={PALETTE.foliage.midtone} />
          <rect x="5" y="2" width="6" height="4" fill={PALETTE.ore.spark} />
          <rect x="7" y="3" width="2" height="2" fill={PALETTE.ore.midtone} />
        </>
      );
    case 'oven':
      return (
        <>
          <rect x="2" y="2" width="12" height="12" fill={PALETTE.warmStone.outline} />
          <rect x="3" y="3" width="10" height="10" fill={PALETTE.warmStone.midtone} />
          <rect x="4" y="3" width="8" height="2" fill={PALETTE.warmStone.highlight} />
          <rect x="5" y="8" width="6" height="4" fill={PALETTE.ore.bright} />
          <rect x="6" y="9" width="4" height="2" fill={PALETTE.ore.spark} />
        </>
      );
    case 'smelter':
      return (
        <>
          <rect x="5" y="1" width="6" height="4" fill={PALETTE.iron.outline} />
          <rect x="6" y="2" width="4" height="3" fill={PALETTE.iron.midtone} />
          <rect x="2" y="5" width="12" height="9" fill={PALETTE.warmStone.outline} />
          <rect x="3" y="6" width="10" height="7" fill={PALETTE.warmStone.cliffFace} />
          <rect x="5" y="9" width="6" height="4" fill={PALETTE.ore.highlight} />
          <rect x="6" y="10" width="4" height="2" fill={PALETTE.ore.spark} />
        </>
      );
    case 'anvil':
      return (
        <>
          <rect x="4" y="9" width="8" height="5" fill={PALETTE.wood.outline} />
          <rect x="5" y="10" width="6" height="3" fill={PALETTE.wood.barkMid} />
          <rect x="1" y="4" width="14" height="5" fill={PALETTE.iron.outline} />
          <rect x="2" y="5" width="12" height="2" fill={PALETTE.iron.highlight} />
          <rect x="4" y="7" width="8" height="2" fill={PALETTE.iron.midtone} />
        </>
      );
    case 'watchtower':
      return (
        <>
          <rect x="6" y="1" width="4" height="2" fill={PALETTE.wood.highlight} />
          <rect x="3" y="3" width="10" height="3" fill={PALETTE.wood.midtone} />
          <rect x="4" y="6" width="8" height="3" fill={PALETTE.wood.barkMid} />
          <rect x="7" y="6" width="2" height="2" fill={PALETTE.ore.spark} />
          <rect x="5" y="9" width="2" height="6" fill={PALETTE.wood.shadow} />
          <rect x="9" y="9" width="2" height="6" fill={PALETTE.wood.shadow} />
          <rect x="6" y="11" width="4" height="1" fill={PALETTE.wood.midtone} />
        </>
      );
    case 'lock':
      return (
        <>
          <rect x="5" y="2" width="6" height="5" fill={PALETTE.iron.midtone} />
          <rect x="6" y="3" width="4" height="3" fill={PALETTE.fabric.midtone} />
          <rect x="3" y="7" width="10" height="7" fill={PALETTE.iron.outline} />
          <rect x="4" y="8" width="8" height="5" fill={PALETTE.iron.highlight} />
        </>
      );
    case 'sun':
      return (
        <>
          <rect x="5" y="5" width="6" height="6" fill={PALETTE.ore.spark} />
          <rect x="6" y="6" width="4" height="4" fill={PALETTE.fabric.highlight} />
          <rect x="7" y="2" width="2" height="2" fill={PALETTE.ore.highlight} />
          <rect x="7" y="12" width="2" height="2" fill={PALETTE.ore.highlight} />
          <rect x="2" y="7" width="2" height="2" fill={PALETTE.ore.highlight} />
          <rect x="12" y="7" width="2" height="2" fill={PALETTE.ore.highlight} />
        </>
      );
    case 'moon':
      return (
        <>
          <rect x="4" y="3" width="7" height="10" fill={PALETTE.fabric.slateShadow} />
          <rect x="4" y="4" width="5" height="8" fill={PALETTE.ore.spark} />
          <rect x="7" y="4" width="5" height="8" fill={PALETTE.fabric.midtone} />
        </>
      );
    case 'rain':
      return (
        <>
          <rect x="2" y="3" width="12" height="5" fill={PALETTE.warmStone.outline} />
          <rect x="3" y="4" width="10" height="3" fill={PALETTE.warmStone.highlight} />
          <rect x="4" y="9" width="2" height="3" fill={PALETTE.fabric.slateMid} />
          <rect x="7" y="10" width="2" height="3" fill={PALETTE.fabric.slateMid} />
          <rect x="10" y="9" width="2" height="3" fill={PALETTE.fabric.slateMid} />
        </>
      );
    case 'snow':
      return (
        <>
          <rect x="7" y="2" width="2" height="12" fill={PALETTE.winterSnow.highlight} />
          <rect x="2" y="7" width="12" height="2" fill={PALETTE.winterSnow.highlight} />
          <rect x="4" y="4" width="2" height="2" fill={PALETTE.winterSnow.midtone} />
          <rect x="10" y="4" width="2" height="2" fill={PALETTE.winterSnow.midtone} />
          <rect x="4" y="10" width="2" height="2" fill={PALETTE.winterSnow.midtone} />
          <rect x="10" y="10" width="2" height="2" fill={PALETTE.winterSnow.midtone} />
        </>
      );
    case 'storm':
      return (
        <>
          <rect x="2" y="2" width="12" height="5" fill={PALETTE.warmStone.outline} />
          <rect x="3" y="3" width="10" height="3" fill={PALETTE.warmStone.cliffFace} />
          <rect x="7" y="7" width="3" height="3" fill={PALETTE.ore.spark} />
          <rect x="6" y="10" width="3" height="3" fill={PALETTE.ore.highlight} />
        </>
      );
    case 'wind':
      return (
        <>
          <rect x="2" y="5" width="10" height="2" fill={PALETTE.fabric.slateMid} />
          <rect x="4" y="9" width="10" height="2" fill={PALETTE.warmStone.highlight} />
          <rect x="11" y="4" width="2" height="2" fill={PALETTE.fabric.slateMid} />
        </>
      );
    case 'heat':
      return (
        <>
          <rect x="5" y="2" width="6" height="12" fill={PALETTE.ore.outline} />
          <rect x="4" y="6" width="8" height="7" fill={PALETTE.ore.midtone} />
          <rect x="6" y="4" width="4" height="7" fill={PALETTE.ore.bright} />
          <rect x="7" y="7" width="2" height="4" fill={PALETTE.ore.spark} />
        </>
      );
    case 'crown':
      return (
        <>
          <rect x="2" y="4" width="12" height="9" fill={PALETTE.wood.outline} />
          <rect x="3" y="5" width="2" height="5" fill={PALETTE.ore.spark} />
          <rect x="7" y="3" width="2" height="7" fill={PALETTE.ore.spark} />
          <rect x="11" y="5" width="2" height="5" fill={PALETTE.ore.spark} />
          <rect x="3" y="9" width="10" height="3" fill={PALETTE.ore.highlight} />
          <rect x="7" y="10" width="2" height="2" fill={PALETTE.ore.midtone} />
        </>
      );
    case 'cart':
      return (
        <>
          <rect x="2" y="4" width="11" height="7" fill={PALETTE.wood.outline} />
          <rect x="3" y="5" width="9" height="5" fill={PALETTE.wood.midtone} />
          <rect x="3" y="4" width="9" height="2" fill={PALETTE.fabric.highlight} />
          <rect x="12" y="7" width="3" height="2" fill={PALETTE.wood.dark} />
          <rect x="3" y="10" width="3" height="3" fill={PALETTE.wood.outline} />
          <rect x="4" y="11" width="1" height="1" fill={PALETTE.iron.highlight} />
          <rect x="9" y="10" width="3" height="3" fill={PALETTE.wood.outline} />
          <rect x="10" y="11" width="1" height="1" fill={PALETTE.iron.highlight} />
        </>
      );
    case 'clipboard':
      return (
        <>
          <rect x="2" y="3" width="12" height="11" fill={PALETTE.wood.outline} />
          <rect x="3" y="4" width="10" height="9" fill={PALETTE.fabric.highlight} />
          <rect x="6" y="2" width="4" height="2" fill={PALETTE.iron.midtone} />
          <rect x="5" y="6" width="6" height="1" fill={PALETTE.wood.seam} />
          <rect x="5" y="8" width="6" height="1" fill={PALETTE.wood.seam} />
          <rect x="5" y="10" width="4" height="1" fill={PALETTE.wood.seam} />
        </>
      );
    case 'house':
      return (
        <>
          <rect x="5" y="2" width="6" height="2" fill={PALETTE.wood.outline} />
          <rect x="3" y="4" width="10" height="2" fill={PALETTE.fabric.terracottaMid} />
          <rect x="1" y="6" width="14" height="3" fill={PALETTE.fabric.terracottaShadow} />
          <rect x="3" y="9" width="10" height="5" fill={PALETTE.wood.midtone} />
          <rect x="7" y="10" width="2" height="4" fill={PALETTE.wood.dark} />
        </>
      );
    case 'gear':
      return (
        <>
          <rect x="5" y="2" width="6" height="12" fill={PALETTE.iron.outline} />
          <rect x="2" y="5" width="12" height="6" fill={PALETTE.iron.outline} />
          <rect x="6" y="3" width="4" height="10" fill={PALETTE.iron.midtone} />
          <rect x="3" y="6" width="10" height="4" fill={PALETTE.iron.midtone} />
          <rect x="4" y="4" width="8" height="8" fill={PALETTE.iron.highlight} />
          <rect x="6" y="6" width="4" height="4" fill={PALETTE.fabric.midtone} />
        </>
      );
    case 'help':
      return (
        <>
          <rect x="5" y="3" width="6" height="2" fill={PALETTE.wood.outline} />
          <rect x="9" y="5" width="2" height="3" fill={PALETTE.wood.outline} />
          <rect x="7" y="7" width="2" height="3" fill={PALETTE.wood.outline} />
          <rect x="7" y="11" width="2" height="2" fill={PALETTE.wood.outline} />
        </>
      );
    case 'camera':
      return (
        <>
          <rect x="2" y="5" width="12" height="8" fill={PALETTE.iron.outline} />
          <rect x="3" y="6" width="10" height="6" fill={PALETTE.iron.midtone} />
          <rect x="6" y="4" width="4" height="2" fill={PALETTE.iron.highlight} />
          <rect x="6" y="7" width="4" height="4" fill={PALETTE.fabric.slateMid} />
        </>
      );
    case 'film':
      return (
        <>
          <rect x="2" y="3" width="12" height="10" fill={PALETTE.wood.outline} />
          <rect x="4" y="4" width="8" height="8" fill={PALETTE.fabric.slateMid} />
          <rect x="6" y="6" width="4" height="4" fill={PALETTE.ore.spark} />
        </>
      );
    case 'eye':
      return (
        <>
          <rect x="2" y="6" width="12" height="4" fill={PALETTE.fabric.highlight} />
          <rect x="4" y="5" width="8" height="6" fill={PALETTE.fabric.highlight} />
          <rect x="6" y="6" width="4" height="4" fill={PALETTE.fabric.slateMid} />
          <rect x="7" y="7" width="2" height="2" fill={PALETTE.wood.outline} />
        </>
      );
    case 'arrowDown':
      return (
        <>
          <rect x="4" y="5" width="8" height="2" fill={PALETTE.wood.outline} />
          <rect x="5" y="7" width="6" height="2" fill={PALETTE.wood.outline} />
          <rect x="7" y="9" width="2" height="2" fill={PALETTE.wood.outline} />
        </>
      );
    case 'play':
      return (
        <>
          <rect x="5" y="3" width="2" height="10" fill={PALETTE.wood.outline} />
          <rect x="7" y="5" width="2" height="6" fill={PALETTE.wood.outline} />
          <rect x="9" y="7" width="2" height="2" fill={PALETTE.wood.outline} />
        </>
      );
    case 'pause':
      return (
        <>
          <rect x="4" y="3" width="3" height="10" fill={PALETTE.wood.outline} />
          <rect x="9" y="3" width="3" height="10" fill={PALETTE.wood.outline} />
        </>
      );
    case 'fastForward':
      return (
        <>
          <rect x="2" y="4" width="2" height="8" fill={PALETTE.wood.outline} />
          <rect x="4" y="6" width="2" height="4" fill={PALETTE.wood.outline} />
          <rect x="8" y="4" width="2" height="8" fill={PALETTE.wood.outline} />
          <rect x="10" y="6" width="2" height="4" fill={PALETTE.wood.outline} />
        </>
      );
    case 'speaker':
      return (
        <>
          <rect x="3" y="6" width="3" height="4" fill={PALETTE.wood.outline} />
          <rect x="6" y="4" width="3" height="8" fill={PALETTE.wood.outline} />
          <rect x="11" y="5" width="2" height="6" fill={PALETTE.foliage.midtone} />
        </>
      );
    case 'speakerOff':
      return (
        <>
          <rect x="3" y="6" width="3" height="4" fill={PALETTE.wood.outline} />
          <rect x="6" y="4" width="3" height="8" fill={PALETTE.wood.outline} />
          <rect x="11" y="6" width="2" height="4" fill={PALETTE.fabric.terracottaMid} />
        </>
      );
    case 'globe':
      return (
        <>
          <rect x="4" y="3" width="8" height="10" fill={PALETTE.fabric.slateMid} />
          <rect x="3" y="5" width="10" height="6" fill={PALETTE.fabric.slateMid} />
          <rect x="5" y="4" width="3" height="4" fill={PALETTE.foliage.midtone} />
          <rect x="8" y="8" width="3" height="4" fill={PALETTE.foliage.midtone} />
        </>
      );
    case 'save':
      return (
        <>
          <rect x="3" y="3" width="10" height="10" fill={PALETTE.fabric.slateShadow} />
          <rect x="5" y="3" width="6" height="4" fill={PALETTE.fabric.highlight} />
          <rect x="5" y="8" width="6" height="4" fill={PALETTE.fabric.midtone} />
        </>
      );
    case 'load':
      return (
        <>
          <rect x="3" y="4" width="10" height="9" fill={PALETTE.wood.midtone} />
          <rect x="4" y="3" width="5" height="2" fill={PALETTE.wood.highlight} />
          <rect x="7" y="6" width="2" height="4" fill={PALETTE.fabric.highlight} />
        </>
      );
    case 'trash':
      return (
        <>
          <rect x="4" y="4" width="8" height="2" fill={PALETTE.iron.midtone} />
          <rect x="5" y="6" width="6" height="7" fill={PALETTE.iron.shadow} />
          <rect x="6" y="7" width="1" height="5" fill={PALETTE.iron.highlight} />
          <rect x="9" y="7" width="1" height="5" fill={PALETTE.iron.highlight} />
        </>
      );
    case 'export':
      return (
        <>
          <rect x="7" y="3" width="2" height="7" fill={PALETTE.wood.outline} />
          <rect x="5" y="5" width="6" height="2" fill={PALETTE.wood.outline} />
          <rect x="3" y="10" width="10" height="3" fill={PALETTE.wood.midtone} />
        </>
      );
    case 'import':
      return (
        <>
          <rect x="7" y="3" width="2" height="7" fill={PALETTE.wood.outline} />
          <rect x="5" y="7" width="6" height="2" fill={PALETTE.wood.outline} />
          <rect x="3" y="10" width="10" height="3" fill={PALETTE.wood.midtone} />
        </>
      );
    case 'check':
      return (
        <>
          <rect x="3" y="8" width="2" height="2" fill={PALETTE.foliage.midtone} />
          <rect x="5" y="10" width="2" height="2" fill={PALETTE.foliage.midtone} />
          <rect x="7" y="8" width="2" height="2" fill={PALETTE.foliage.midtone} />
          <rect x="9" y="6" width="2" height="2" fill={PALETTE.foliage.midtone} />
          <rect x="11" y="4" width="2" height="2" fill={PALETTE.foliage.midtone} />
        </>
      );
    case 'cross':
      return (
        <>
          <rect x="4" y="4" width="2" height="2" fill={PALETTE.fabric.terracottaMid} />
          <rect x="10" y="4" width="2" height="2" fill={PALETTE.fabric.terracottaMid} />
          <rect x="7" y="7" width="2" height="2" fill={PALETTE.fabric.terracottaMid} />
          <rect x="4" y="10" width="2" height="2" fill={PALETTE.fabric.terracottaMid} />
          <rect x="10" y="10" width="2" height="2" fill={PALETTE.fabric.terracottaMid} />
        </>
      );
    case 'users':
      return (
        <>
          <rect x="5" y="3" width="6" height="5" fill={PALETTE.character.skinMid} />
          <rect x="5" y="2" width="6" height="2" fill={PALETTE.wood.barkMid} />
          <rect x="4" y="8" width="8" height="5" fill={PALETTE.foliage.midtone} />
        </>
      );
    case 'smile':
      return (
        <>
          <rect x="3" y="3" width="10" height="10" fill={PALETTE.foliage.highlight} />
          <rect x="5" y="6" width="2" height="2" fill={PALETTE.foliage.outline} />
          <rect x="9" y="6" width="2" height="2" fill={PALETTE.foliage.outline} />
          <rect x="5" y="10" width="6" height="1" fill={PALETTE.foliage.outline} />
        </>
      );
    case 'grid':
      return (
        <>
          <rect x="3" y="3" width="10" height="10" fill={PALETTE.wood.outline} />
          <rect x="4" y="4" width="3" height="3" fill={PALETTE.fabric.highlight} />
          <rect x="9" y="4" width="3" height="3" fill={PALETTE.fabric.highlight} />
          <rect x="4" y="9" width="3" height="3" fill={PALETTE.fabric.highlight} />
          <rect x="9" y="9" width="3" height="3" fill={PALETTE.fabric.highlight} />
        </>
      );
    case 'wanderer':
      return (
        <>
          <rect x="3" y="5" width="10" height="2" fill={PALETTE.wood.shadow} />
          <rect x="5" y="3" width="6" height="2" fill={PALETTE.wood.midtone} />
          <rect x="5" y="7" width="6" height="4" fill={PALETTE.character.skinMid} />
          <rect x="4" y="11" width="8" height="3" fill={PALETTE.fabric.slateMid} />
        </>
      );
    case 'festival':
      return (
        <>
          <rect x="4" y="3" width="8" height="4" fill={PALETTE.ore.spark} />
          <rect x="3" y="7" width="10" height="6" fill={PALETTE.fabric.terracottaMid} />
          <rect x="6" y="8" width="4" height="4" fill={PALETTE.fabric.highlight} />
        </>
      );
    case 'explore':
      return (
        <>
          <rect x="3" y="2" width="2" height="12" fill={PALETTE.wood.outline} />
          <rect x="4" y="2" width="1" height="12" fill={PALETTE.wood.highlight} />
          <rect x="5" y="3" width="8" height="6" fill={PALETTE.wood.outline} />
          <rect x="5" y="3" width="7" height="5" fill={PALETTE.fabric.terracottaMid} />
          <rect x="5" y="3" width="5" height="2" fill={PALETTE.fabric.terracottaLight} />
          <rect x="7" y="4" width="2" height="2" fill={PALETTE.ore.spark} />
          <rect x="2" y="13" width="5" height="1" fill={PALETTE.wood.outline} />
        </>
      );
    case 'ancientEmber':
      return (
        <>
          <rect x="4" y="4" width="8" height="8" fill={PALETTE.iron.outline} />
          <rect x="5" y="3" width="6" height="10" fill={PALETTE.iron.shadow} />
          <rect x="3" y="6" width="10" height="5" fill={PALETTE.iron.shadow} />
          <rect x="6" y="5" width="4" height="5" fill={PALETTE.ore.midtone} />
          <rect x="7" y="6" width="2" height="3" fill={PALETTE.ore.highlight} />
          <rect x="7" y="7" width="1" height="1" fill={PALETTE.ore.spark} />
        </>
      );
    case 'diplomacy':
      return (
        <>
          <rect x="3" y="2" width="10" height="8" fill={PALETTE.iron.outline} />
          <rect x="4" y="3" width="8" height="7" fill={PALETTE.fabric.slateMid} />
          <rect x="5" y="10" width="6" height="2" fill={PALETTE.iron.outline} />
          <rect x="6" y="12" width="4" height="2" fill={PALETTE.iron.outline} />
          <rect x="5" y="4" width="6" height="5" fill={PALETTE.ore.spark} />
          <rect x="7" y="5" width="2" height="3" fill={PALETTE.fabric.terracottaMid} />
        </>
      );
    case 'outpost':
      return (
        <>
          <rect x="4" y="2" width="2" height="12" fill={PALETTE.wood.outline} />
          <rect x="4" y="2" width="1" height="12" fill={PALETTE.wood.highlight} />
          <rect x="6" y="3" width="7" height="7" fill={PALETTE.fabric.terracottaMid} />
          <rect x="6" y="3" width="5" height="2" fill={PALETTE.fabric.terracottaLight} />
          <rect x="8" y="5" width="3" height="3" fill={PALETTE.ore.spark} />
          <rect x="2" y="10" width="2" height="3" fill={PALETTE.ore.spark} />
          <rect x="7" y="11" width="5" height="3" fill={PALETTE.wood.midtone} />
        </>
      );
    case 'blastFurnace':
      return (
        <>
          <rect x="5" y="2" width="6" height="6" fill={PALETTE.iron.shadow} />
          <rect x="6" y="2" width="4" height="2" fill={PALETTE.iron.highlight} />
          <rect x="3" y="7" width="10" height="7" fill={PALETTE.warmStone.cliffFace} />
          <rect x="4" y="7" width="8" height="2" fill={PALETTE.warmStone.highlight} />
          <rect x="5" y="10" width="6" height="4" fill={PALETTE.ore.midtone} />
          <rect x="6" y="11" width="4" height="3" fill={PALETTE.ore.spark} />
        </>
      );
    case 'watermill':
      return (
        <>
          <rect x="2" y="6" width="8" height="8" fill={PALETTE.wood.midtone} />
          <rect x="1" y="4" width="10" height="3" fill={PALETTE.wood.shadow} />
          <rect x="9" y="6" width="5" height="6" fill={PALETTE.wood.barkShadow} />
          <rect x="10" y="7" width="3" height="4" fill={PALETTE.wood.highlight} />
          <rect x="8" y="13" width="7" height="2" fill={PALETTE.water.highlight} />
        </>
      );
    case 'covenantHall':
      return (
        <>
          <rect x="2" y="6" width="12" height="2" fill={PALETTE.fabric.terracottaMid} />
          <rect x="4" y="4" width="8" height="2" fill={PALETTE.fabric.terracottaLight} />
          <rect x="3" y="8" width="10" height="6" fill={PALETTE.wood.midtone} />
          <rect x="4" y="9" width="2" height="3" fill={PALETTE.foliage.midtone} />
          <rect x="7" y="9" width="2" height="5" fill={PALETTE.wood.dark} />
          <rect x="10" y="9" width="2" height="3" fill={PALETTE.fabric.slateMid} />
        </>
      );
    case 'ancientBlueprint':
      return (
        <>
          <rect x="2" y="3" width="12" height="10" fill={PALETTE.fabric.slateShadow} />
          <rect x="3" y="4" width="10" height="8" fill={PALETTE.fabric.slateMid} />
          <rect x="4" y="5" width="8" height="1" fill={PALETTE.fabric.highlight} />
          <rect x="5" y="7" width="6" height="3" fill={PALETTE.fabric.highlight} />
          <rect x="6" y="8" width="4" height="1" fill={PALETTE.fabric.slateShadow} />
          <rect x="11" y="2" width="2" height="12" fill={PALETTE.wood.midtone} />
        </>
      );
  }
}
