import { campaign } from './campaign';
import type { PodBlast } from './explosions';
import { DRONE_RADIUS, PHONE_DRONE_RADIUS, type TargetType } from './targets';

export const LEVELS_PER_CHAPTER = 20;
export const WIDTH = 1120;
export const HEIGHT = 560;
export const GROUND = 475;
export const SLING = { x: 158, y: 373 };
export const SUN_X = 852;

export type Ammo = 'seed' | 'wing' | 'stone' | 'burst';
export type Material = 'wood' | 'glass' | 'rock' | 'pod' | 'bumper';
export type Block = { x: number; y: number; w: number; h: number; material: Material; blast?: PodBlast };
export type Target = { x: number; y: number; type: TargetType; radius: number };
export type Level = { id: number; chapter: number; name: string; blocks: Block[]; targets: Target[]; ammo: Ammo[]; par: number; armorScale: number; lesson?: string };

export const chapters = [
  { name: '晨光草原', color: '#ffd16a', sky: '#77caf0', horizon: '#e3f8d8', hill: '#629b81', grass: '#8fba49' },
  { name: '潮汐海岸', color: '#8de0e7', sky: '#64badf', horizon: '#dcf8f1', hill: '#5399ac', grass: '#69ad87' },
  { name: '琥珀峡谷', color: '#ffaf76', sky: '#ee9d75', horizon: '#ffe9b7', hill: '#c37961', grass: '#b78a52' },
  { name: '薄暮松林', color: '#e6baee', sky: '#9994d5', horizon: '#fbd8d9', hill: '#666990', grass: '#7e9981' },
  { name: '霜雪山脊', color: '#c1e1ff', sky: '#769bd0', horizon: '#e6f5fc', hill: '#738eb1', grass: '#b2d6d8' },
  { name: '极光之巅', color: '#97e5c1', sky: '#526594', horizon: '#a7ead7', hill: '#506e88', grass: '#6ca898' },
];

const chapterAmmo: Ammo[][] = [
  ['seed', 'wing', 'stone', 'burst'],
  ['wing', 'seed', 'stone', 'wing'],
  ['stone', 'wing', 'burst', 'stone'],
  ['stone', 'burst', 'wing', 'stone', 'wing'],
  ['burst', 'wing', 'stone', 'stone', 'seed'],
  ['burst', 'stone', 'wing', 'stone', 'wing'],
];

function makeLevels(standalone: boolean): Level[] {
  const radius = standalone ? PHONE_DRONE_RADIUS : DRONE_RADIUS;
  return campaign.flatMap((missions, chapter) => missions.map((mission, slot) => {
    const blocks: Block[] = [];
    const targets: Target[] = [];

    function block(x: number, bottom: number, w: number, h: number, material: Material, blast?: PodBlast) {
      blocks.push({ x, y: bottom - h / 2, w, h, material, blast });
    }

    function drone(x: number, bottom: number, type: TargetType) {
      targets.push({ x, y: bottom - radius, type, radius });
    }

    for (const formation of mission.field) {
      const { x, kind } = formation;
      switch (kind) {
        case 'target':
          drone(x, GROUND, formation.type);
          break;
        case 'screen':
          block(x, GROUND, formation.material === 'rock' ? 28 : 20, formation.height, formation.material);
          break;
        case 'ledge':
          block(x, GROUND, 52, formation.height, formation.material);
          drone(x, GROUND - formation.height, formation.type);
          break;
        case 'tower': {
          const { height, material, bottom, top } = formation;
          block(x - 46, GROUND, 18, height, material);
          block(x + 46, GROUND, 18, height, material);
          block(x, GROUND - height, 122, 16, material === 'rock' ? 'wood' : material);
          drone(x + 4, GROUND - height - 16, top);
          if (bottom) drone(x - 5, GROUND, bottom);
          break;
        }
        case 'pod':
          block(x, GROUND, 36, 36, 'pod', formation.blast);
          break;
        case 'bumper':
          block(x, GROUND, 58, 17, 'bumper');
          break;
      }
    }

    if (targets.length === 1) {
      const offset = SUN_X - targets[0].x;
      for (const piece of [...blocks, ...targets]) piece.x += offset;
    } else if (standalone) {
      const rightEdge = Math.max(
        ...blocks.map(({ x, w }) => x + w / 2),
        ...targets.map(target => target.x + target.radius),
      );
      const offset = Math.max(0, WIDTH - 20 - rightEdge);
      for (const piece of [...blocks, ...targets]) piece.x += offset;
    }

    const id = chapter * LEVELS_PER_CHAPTER + slot + 1;
    const ammo = mission.ammo ?? chapterAmmo[chapter];
    const par = Math.max(1, Math.min(Math.ceil(targets.length * .65), ammo.length - (chapter >= 2 ? 2 : 1)));
    const armorScale = 1 + chapter * .05 + slot * .004;
    return { id, chapter, name: mission.name, blocks, targets, ammo, par, armorScale, lesson: mission.lesson };
  }));
}

export const levels = makeLevels(false);
export const phoneLevels = makeLevels(true);
