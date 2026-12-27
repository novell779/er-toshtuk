// Все числа игры. Единица = 1 метр. Меняйте здесь, остальной код трогать не нужно.
export const HERO = {
  maxHP: 5, run: 7.4, calmRun: 4.2, accel: 75, airAccel: 48, gravity: 33, fallGravity: 38, maxFall: 19,
  jump: 12.8, doubleJump: 11.8, jumpCut: 0.45, coyote: 0.11, buffer: 0.13,
  halfW: 0.36, height: 1.75, wallSlide: 2.6, wallJumpX: 7.2, wallJumpY: 12.2, wallLock: 0.15,
  dashSpeed: 19, dashTime: 0.2, dashCd: 0.75, invuln: 1.1, hurtX: 7, hurtY: 8, stun: 0.22,
};
export const ATTACK = { cd: 0.3, active: 0.14, reach: 1.9, high: 1.9, dmg: 1, stop: 0.055 };
export const VISION = { time: 6, cd: 7, warn: 1.2 };
export const GIANT = { hp: 12, angryAt: 6 };
export const KOK = { hp: 38, p2: 26, p3: 13 };
export const CAM = { fov: 38, dist: 16, look: 2.4, up: 1.6 };
export const THEMES = [null,
  { name: 'fire', bg: ['#140a18', '#5a2320', '#ff8436'], fog: '#6e2f2a', near: 21, far: 92, rock: '#453039', rock2: '#1a1016', top: '#6b4038', grass: ['#3a1d1c', '#c2592a'], grassN: .35, sun: '#ffb27a', sunI: 2.3, sky: '#7a4a6a', ground: '#ff7a30', hemi: 1.1, leaf: ['#ff9a2e', '#ffc35a', '#c94a1c'], trunk: '#2b1a1c', flower: ['#ff9b3d', '#ffd27a'], liquid: 'lava', dust: 'ember', bloom: .62, rays: '#ff9a50', trees: .35, music: 'm_1' },
  { name: 'steppe', bg: ['#081228', '#2a5a9a', '#a8d4f2'], fog: '#35649c', near: 22, far: 100, rock: '#3c4b60', rock2: '#131b2a', top: '#a88a34', grass: ['#6b531c', '#f0c454'], grassN: 1.35, sun: '#fff0c8', sunI: 2.5, sky: '#8ab8f0', ground: '#4a4a5a', hemi: 1.15, leaf: ['#ffc83a', '#ffe07a', '#e09a22'], trunk: '#4a3424', flower: ['#ffffff', '#c9a0ff', '#ffe27a'], liquid: 'water', dust: 'pollen', bloom: .45, rays: '#bfe2ff', trees: .9, music: 'm_2' },
  { name: 'urum', bg: ['#171a40', '#5a62ac', '#e2c2dc'], fog: '#6467a8', near: 22, far: 100, rock: '#50516e', rock2: '#1a1a30', top: '#7f8a3c', grass: ['#4a5222', '#c4c552'], grassN: 1.1, sun: '#ffe2c0', sunI: 2.4, sky: '#a8a6ec', ground: '#5a4a62', hemi: 1.15, leaf: ['#ffc23a', '#ffdc6a', '#f08fb0'], trunk: '#4c352a', flower: ['#d7b0ff', '#ffffff', '#ffb6d0'], liquid: 'water', dust: 'petal', bloom: .45, rays: '#ffd9f0', trees: 1.1, music: 'm_3' },
  { name: 'lair', bg: ['#010d0c', '#0b4a3a', '#58f0a0'], fog: '#0d5040', near: 20, far: 85, rock: '#24393c', rock2: '#060f10', top: '#33523a', grass: ['#14271d', '#4d8a52'], grassN: .6, sun: '#e6fff0', sunI: 1.9, sky: '#6ab89a', ground: '#1a5a3a', hemi: 1.0, leaf: ['#4aa84a', '#8de05a', '#2a6a3a'], trunk: '#141c1a', flower: ['#9dff6a', '#d0ff9a'], liquid: 'acid', dust: 'spore', bloom: .68, rays: '#5affa0', trees: .45, music: 'm_4' },
  { name: 'tree', bg: ['#4f58b4', '#bd9ade', '#ffdcae'], fog: '#bf9fd6', near: 24, far: 110, rock: '#7d7594', rock2: '#3a3358', top: '#8ea244', grass: ['#5f7030', '#cfe070'], grassN: 1.5, sun: '#fff0d0', sunI: 2.6, sky: '#d0c4ff', ground: '#8a6a7a', hemi: 1.25, leaf: ['#ffcf5a', '#ffe79a', '#ffb6cf'], trunk: '#7a5a48', flower: ['#ffffff', '#ffd0e4', '#ffe9a0'], liquid: 'mist', dust: 'petal', bloom: .5, rays: '#ffe6b8', trees: 1.2, music: 'm_5' },
];

// Модели персонажей. height — высота в метрах (своя модель подгоняется автоматически), turn — довернуть в градусах,
// up — поднять/опустить, scale — увеличить, keepPose: true — не опускать руки из T-позы.
export const MODELS = {
  akchenem: { height: 2.22, turn: 0, up: 0, scale: 1 },
  bektoro: { height: 2.26, turn: 0, up: 0, scale: 1 },
  deer: { height: 2.85, turn: 0, up: 0, scale: 1 },
  hawk: { height: 0.32, turn: 0, up: 0, scale: 1 },
  hero: { height: 2.22, turn: 0, up: 0, scale: 1 },
  horse: { height: 2.28, turn: 0, up: 0, scale: 1 },
  jelmoguz: { height: 2.07, turn: 0, up: 0, scale: 1 },
  kokdoo: { height: 3.84, turn: 0, up: 0, scale: 1 },
  konokbai: { height: 2.22, turn: 0, up: 0, scale: 1 },
  kunkulak: { height: 3.5, turn: 0, up: 0, scale: 1 },
  servant: { height: 2.08, turn: 0, up: 0, scale: 1 },
  skorohod: { height: 1.86, turn: 0, up: 0, scale: 1 },
  wisp: { height: 1.77, turn: 0, up: 0, scale: 1 },
  wolf: { height: 1.55, turn: 0, up: 0, scale: 1 },
  zorkiy: { height: 1.96, turn: 0, up: 0, scale: 1 },
  konokstone: { height: 3.2, turn: 0, up: 0, scale: 1 },
  akstone: { height: 2.75, turn: 0, up: 0, scale: 1 },
  witch: { height: 2.0, turn: 0, up: 0, scale: 1 },
  spearman: { height: 2.2, turn: 0, up: 0, scale: 1 },
  tulpar: { height: 2.75, turn: 0, up: 0, scale: 1 },
};
