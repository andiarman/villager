/**
 * Master Warm Earthy Palette — ART_BIBLE.md Colony Sim 60×60
 * DILARANG menggunakan hitam murni (#000000) atau putih murni (#FFFFFF).
 * Sumber cahaya konsisten dari KIRI ATAS (Top-Left).
 */
export const PALETTE = {
  shadow: {
    highlight: '#4a382c',
    midtone: '#36271e',
    shadow: '#2a1e17',
    outline: '#1f1611',
    contact: '#2a1e17',
  },
  grass: {
    highlight: '#81ab46',
    midtone: '#7ea844',
    shadow: '#7ca543',
    outline: '#4f6e26',
    tuftDark: '#557a29',
    tuftLight: '#9bd058',
    flowerPetal: '#f5f4dc',
    flowerCenter: '#ebbf42',
  },
  soil: {
    highlight: '#785534',
    midtone: '#6e4d2e',
    shadow: '#634427',
    deepShadow: '#50341c',
    outline: '#3d2e14',
  },
  wood: {
    highlight: '#dba05e',
    midtone: '#c88a4b',
    shadow: '#945e2b',
    outline: '#3b2618',
    outlineWall: '#4d2e14',
    dark: '#593317',
    seam: '#7a5029',
    plankMid: '#a87646',
    plankAlt: '#9c6b3d',
    plankWarm: '#ad7b4a',
    plankHighlight: '#b58352',
    barkShadow: '#633b1b',
    barkMid: '#7a4c26',
    barkLight: '#966134',
  },
  warmStone: {
    highlight: '#8c8982',
    midtone: '#7e7b76',
    shadow: '#63605c',
    cliffFace: '#5c5955',
    fissure: '#4a4844',
    outline: '#3f3d3a',
  },
  ore: {
    highlight: '#ffa630',
    midtone: '#d95626',
    shadow: '#7a2214',
    outline: '#3b1c12',
    bright: '#f07824',
    spark: '#ffd56b',
    deepMid: '#b53d1c',
  },
  foliage: {
    highlight: '#72ad49',
    midtone: '#4e8a38',
    shadow: '#325e26',
    outline: '#243b1d',
    midShadow: '#386b2a',
    bright: '#93bd53',
  },
  fabric: {
    highlight: '#f7f3eb',
    midtone: '#f0e6d2',
    shadow: '#cfc5b4',
    outline: '#6e5c49',
    terracottaLight: '#c78267',
    terracottaMid: '#b06b52',
    terracottaShadow: '#8a4f3b',
    slateMid: '#4e6d8a',
    slateShadow: '#3b536b',
    ink: '#7a6e5c',
  },
  iron: {
    highlight: '#858991',
    midtone: '#5c6068',
    shadow: '#42454c',
    outline: '#2b2d33',
  },
  winterSnow: {
    highlight: '#edf3f7',
    midtone: '#e3ebf2',
    shadow: '#c5d4e2',
    outline: '#98adc2',
  },
  water: {
    highlight: '#7fb5c4',
    midtone: '#528ea3',
    shadow: '#3e7185',
    shore: '#8c8062',
    outline: '#2b4f5e',
  },
  frozenWater: {
    highlight: '#d7e6f0',
    midtone: '#b4cde0',
    crack: '#89a8bf',
    outline: '#68859c',
  },
  wheat: {
    leafDark: '#567826',
    leafLight: '#739934',
    stalkGrow: '#769c36',
    stalkRipe: '#a6963a',
    growMid: '#9dc244',
    growLight: '#c9db58',
    ripeMid: '#dea835',
    ripeLight: '#f7d360',
  },
  character: {
    outline: '#422414',
    skinMid: '#f2c29b',
    skinShadow: '#e0ac84',
    hairMid: '#78472a',
    hairHighlight: '#a36942',
    boot: '#5c3820',
    eye: '#3d2312',
  },
} as const;

export const SEASON_PALETTES = {
  SPRING: {
    grassTint: 0xffffff,
    canopyTint: 0xffffff,
    farmlandTint: 0xebf2e1,
    wheatTint: 0xf7fae8,
    snowAlpha: 0,
    autumnAlpha: 0,
    petalColor: 0xf4c8d8,
  },
  SUMMER: {
    grassTint: 0xf7f2d0,
    canopyTint: 0xf2f7c8,
    farmlandTint: 0xffecd2,
    wheatTint: 0xffffff,
    snowAlpha: 0,
    autumnAlpha: 0,
    petalColor: 0xffe082,
  },
  AUTUMN: {
    grassTint: 0xe6d496,
    canopyTint: 0xe89c52,
    farmlandTint: 0xf2e1c4,
    wheatTint: 0xf5d996,
    snowAlpha: 0,
    autumnAlpha: 1,
    petalColor: 0xd97236,
  },
  WINTER: {
    grassTint: 0xd6e2eb,
    canopyTint: 0xcfe0ec,
    farmlandTint: 0xcfdbe6,
    wheatTint: 0xc5d2de,
    snowAlpha: 1,
    autumnAlpha: 0,
    petalColor: 0xe3ebf2,
  },
} as const;

export function lerpRgbColor(c1: number, c2: number, t: number): number {
  const clamped = Math.max(0, Math.min(1, t));
  const r1 = (c1 >> 16) & 0xff;
  const g1 = (c1 >> 8) & 0xff;
  const b1 = c1 & 0xff;
  const r2 = (c2 >> 16) & 0xff;
  const g2 = (c2 >> 8) & 0xff;
  const b2 = c2 & 0xff;
  const r = Math.round(r1 + (r2 - r1) * clamped);
  const g = Math.round(g1 + (g2 - g1) * clamped);
  const b = Math.round(b1 + (b2 - b1) * clamped);
  return (r << 16) | (g << 8) | b;
}
