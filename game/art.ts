import { DRONE_RADIUS, targetTypes, type TargetType } from './targets';
import { chapters, GROUND, SLING, WIDTH, type Ammo } from './levels';
import { BLAST_WAVE_TICKS, BOOST_WAVE_TICKS, launchVelocity, type GameWorld, type Point } from './physics';

type Ink = CanvasRenderingContext2D;
const blockPalette = {
  wood: ['#75452d', '#cd853d', '#edb463'],
  glass: ['#3c737e', '#78c4d2', '#c0f6f5'],
  rock: ['#465160', '#89959e', '#b8c3c9'],
  pod: ['#75342e', '#ef8449', '#ffe188'],
  bumper: ['#285057', '#55b4bc', '#b2fcf0'],
};

function ellipse(ctx: Ink, x: number, y: number, w: number, h: number, color: string | CanvasGradient) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, w, h, 0, 0, Math.PI * 2);
  ctx.fill();
}

function shape(ctx: Ink, color: string, draw: (path: Ink) => void) {
  ctx.beginPath();
  draw(ctx);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

function line(ctx: Ink, points: Point[], color: string, width: number) {
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (const p of points.slice(1)) ctx.lineTo(p.x, p.y);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

function random(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

export function drawScenery(ctx: Ink, layout: {
  chapter: number; width: number; height: number; ground: number; sun: number | null; image: HTMLImageElement;
}) {
  const { chapter, width, height, ground, sun, image } = layout;
  const theme = chapters[chapter];
  const sky = ctx.createLinearGradient(0, 0, 0, ground);
  sky.addColorStop(0, theme.sky);
  sky.addColorStop(1, theme.hill);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);

  if (image.complete && image.naturalWidth > 0) {
    const scale = Math.max(width / image.naturalWidth, ground / image.naturalHeight);
    const panoramaWidth = image.naturalWidth * scale;
    const panoramaHeight = image.naturalHeight * scale;
    ctx.drawImage(image, (width - panoramaWidth) / 2, ground - panoramaHeight, panoramaWidth, panoramaHeight);
  }

  if (sun !== null) {
    const y = ground * .24;
    const radius = Math.min(width * .1, ground * .23);
    const glow = ctx.createRadialGradient(sun, y, 0, sun, y, radius);
    glow.addColorStop(0, '#ffdf9e65');
    glow.addColorStop(.3, '#ffcc7550');
    glow.addColorStop(1, '#ffbc5b00');
    ellipse(ctx, sun, y, radius, radius, glow);
    const light = ctx.createRadialGradient(sun, y, 0, sun, y, radius * .2);
    light.addColorStop(0, '#fff7d9');
    light.addColorStop(.78, '#ffe9b7e5');
    light.addColorStop(1, '#ffe1a069');
    ellipse(ctx, sun, y, radius * .2, radius * .2, light);
  }

  const shade = ctx.createLinearGradient(0, 0, 0, ground);
  shade.addColorStop(0, '#0d171938');
  shade.addColorStop(.45, '#0d171900');
  shade.addColorStop(1, '#14252160');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, width, ground);

  const earth = ctx.createLinearGradient(0, ground, 0, height);
  earth.addColorStop(0, '#34443a');
  earth.addColorStop(.32, '#192923');
  earth.addColorStop(1, '#101b18');
  ctx.fillStyle = earth;
  ctx.fillRect(0, ground, width, height - ground);
  ctx.fillStyle = '#14231eed';
  ctx.fillRect(0, ground - 1, width, 2);

  const edge = ctx.createLinearGradient(0, ground - 3, 0, ground + 8);
  edge.addColorStop(0, theme.grass + '00');
  edge.addColorStop(.42, theme.grass + 'a8');
  edge.addColorStop(1, '#25372b00');
  ctx.fillStyle = edge;
  ctx.fillRect(0, ground - 3, width, 11);

  const grain = random(chapter + 147);
  for (let i = 0; i < 210; i++) {
    const x = grain() * width;
    const y = ground + 4 + grain() * Math.max(0, height - ground - 4);
    ellipse(ctx, x, y, 1 + grain() * 5, .3 + grain() * 1.3, i % 3 ? '#b6be942e' : '#0d161585');
  }
  for (let i = 0; i < 95; i++) {
    const x = grain() * width;
    const lean = grain() * 7 - 3.5;
    line(ctx, [{ x, y: ground + 1 }, { x: x + lean, y: ground - 1 - grain() * 6 }], i % 3 ? '#91a46b72' : '#c9d9959c', 1);
  }
}

export function drawMotes(ctx: Ink, seconds: number, width: number, height: number, ground: number) {
  ctx.fillStyle = '#ffe2a7';
  for (let i = 0; i < 24; i++) {
    const x = ((i * .618034 + seconds * (.009 + i % 3 * .005)) % 1) * width;
    const y = ground * (.33 + (i * .379 % 1) * .66) + Math.sin(seconds + i) * height * .015;
    ctx.globalAlpha = .09 + (1 + Math.cos(seconds * 1.1 + i * 2)) * .19;
    const size = i % 5 === 0 ? 2 : 1;
    ctx.fillRect(x, y, size, size);
  }
  ctx.globalAlpha = 1;
}

function paintAmmo(ctx: Ink, ammo: Ammo) {
  const colors = { seed: ['#fdd15b', '#ee9839'], wing: ['#87efe3', '#36aeb5'], stone: ['#c7b8f9', '#806abe'], burst: ['#ffbd72', '#de4e40'] }[ammo];
  const scale = ammo === 'stone' ? 1.13 : ammo === 'wing' ? .94 : 1;
  ctx.scale(scale, scale);
  const skin = ctx.createRadialGradient(-7, -9, 1, 1, 1, 19);
  skin.addColorStop(0, '#fff3c8');
  skin.addColorStop(.34, colors[0]);
  skin.addColorStop(.72, colors[1]);
  skin.addColorStop(1, '#422c22');
  ellipse(ctx, 0, 1, 19, 19, '#1a2220');
  ellipse(ctx, 0, 0, 17.5, 17.5, skin);
  ellipse(ctx, -7, -8, 4, 2.3, '#ffffff66');
  ellipse(ctx, -10, 6, 1, 1, '#fff9c5a0');
  ellipse(ctx, -6, 11, 1, 1, '#fff9c5a0');
  shape(ctx, colors[0], p => {
    p.moveTo(-7, -13);
    p.quadraticCurveTo(-18, -25, -9, -23);
    p.quadraticCurveTo(0, -24, 2, -15);
    p.quadraticCurveTo(7, -26, 17, -25);
    p.quadraticCurveTo(17, -15, 5, -11);
  });
  ellipse(ctx, 5, -2, 4.5, 5.5, '#fff6dc');
  ellipse(ctx, 6, -1, 2.5, 3.2, '#2e3038');
  ellipse(ctx, -7, 1, 3, 1.8, '#fff6dc81');
  line(ctx, [{ x: 3, y: 8 }, { x: 8, y: 7 }], '#773f36', 2);
}

function paintDrone(ctx: Ink, type: TargetType, health: number, hit: boolean) {
  const paint = targetTypes[type].paint;
  const alloy = ctx.createLinearGradient(-6, -19, 7, 18);
  alloy.addColorStop(0, '#f9edd2');
  alloy.addColorStop(.22, hit ? '#ffdf9e' : paint);
  alloy.addColorStop(.57, hit ? '#9c5645' : '#2a4248');
  alloy.addColorStop(.82, '#101c22');
  alloy.addColorStop(1, paint);
  ellipse(ctx, 0, 0, 22, 20, '#10171f');
  ellipse(ctx, 0, -1, 21, 18, alloy);
  const glass = ctx.createLinearGradient(0, -12, 0, 11);
  glass.addColorStop(0, '#233946');
  glass.addColorStop(.48, '#0e1c25');
  glass.addColorStop(1, '#2c5460');
  ellipse(ctx, 0, 0, 16, 11, '#131b21');
  ellipse(ctx, 0, 0, 14.5, 9.5, glass);
  ellipse(ctx, 0, -6, 10, 1.2, '#a4bfd039');
  for (const screw of [-17, 17]) ellipse(ctx, screw, 5, 1.3, 1.3, '#d1ba8a');

  if (type === 'armor') {
    line(ctx, [{ x: -18, y: -4 }, { x: -10, y: -15 }, { x: 10, y: -15 }, { x: 18, y: -4 }], '#bfb4eb', 5);
    ellipse(ctx, -15, 10, 3, 3, '#e2dbff');
    ellipse(ctx, 15, 10, 3, 3, '#e2dbff');
  } else if (type === 'guard') {
    shape(ctx, '#e9c77d', p => {
      p.moveTo(-21, -15); p.lineTo(-8, -12); p.lineTo(-8, 8); p.lineTo(-16, 15);
      p.lineTo(-23, 10); p.lineTo(-23, -9);
    });
    line(ctx, [{ x: -18, y: -9 }, { x: -18, y: 7 }], '#795746', 2.8);
    line(ctx, [{ x: -15, y: -8 }, { x: -15, y: 5 }], '#fff0b7', 1.8);
  } else if (type === 'commander') {
    shape(ctx, '#ffcc7b', p => {
      p.moveTo(-15, -12); p.lineTo(-15, -21); p.lineTo(-8, -17);
      p.lineTo(-3, -24); p.lineTo(3, -17); p.lineTo(10, -21); p.lineTo(13, -11);
    });
    ellipse(ctx, -13, 7, 4, 4, '#eab787');
    ellipse(ctx, 13, 7, 4, 4, '#eab787');
  } else if (type === 'spring') {
    for (const x of [-14, 14]) {
      line(ctx, [{ x, y: 10 }, { x: x + 4, y: 14 }, { x: x - 4, y: 17 }, { x, y: 20 }], '#c1ee9c', 3.2);
      line(ctx, [{ x: x - 4, y: 20 }, { x: x + 4, y: 20 }], '#37614d', 3);
    }
  } else if (type === 'heavy') {
    line(ctx, [{ x: -16, y: 12 }, { x: 16, y: 12 }], '#593e35', 10);
    for (const x of [-16, 16]) ellipse(ctx, x, 1, 5, 10, '#f0b56d');
    line(ctx, [{ x: -8, y: -14 }, { x: 8, y: -14 }], '#edbd86', 3);
  }
  const eye = hit || health < .45 ? '#ffb474' : '#b6fff2';
  ellipse(ctx, -5, -1, 4.4, 5.5, eye + '42');
  ellipse(ctx, -5, -1, 2.4, 3.7, eye);
  if (health >= .45) {
    ellipse(ctx, 5, -1, 4.4, 5.5, eye + '42');
    ellipse(ctx, 5, -1, 2.4, 3.7, eye);
  } else {
    line(ctx, [{ x: 3, y: -3 }, { x: 8, y: 2 }], eye, 1.6);
    line(ctx, [{ x: 8, y: -3 }, { x: 3, y: 2 }], eye, 1.6);
  }
  line(ctx, [{ x: 4, y: -17 }, { x: health < .45 ? 14 : 9, y: -23 }], '#273b42', 3);
  ellipse(ctx, health < .45 ? 14 : 9, -23, 3, 3, health < 1 ? '#ffac74' : '#f4df87');

  if (health < 1) {
    line(ctx, [{ x: -18, y: 4 }, { x: -13, y: 7 }, { x: -15, y: 10 }, { x: -10, y: 14 }], '#273b42', 2);
    if (health < .45) line(ctx, [{ x: 17, y: 4 }, { x: 12, y: 7 }, { x: 14, y: 13 }], '#273b42', 2);
  }
}

const sprites = new Map<string, HTMLCanvasElement>();
const SPRITE_RADIUS = 30;

function sprite(key: string, paint: (ctx: Ink) => void) {
  let canvas = sprites.get(key);
  if (!canvas) {
    canvas = document.createElement('canvas');
    canvas.width = canvas.height = SPRITE_RADIUS * 6;
    const ctx = canvas.getContext('2d')!;
    ctx.setTransform(3, 0, 0, 3, canvas.width / 2, canvas.height / 2);
    paint(ctx);
    sprites.set(key, canvas);
  }
  return canvas;
}

function drawAmmo(ctx: Ink, x: number, y: number, ammo: Ammo, size: number) {
  const radius = SPRITE_RADIUS * size;
  ctx.drawImage(sprite(ammo, ink => paintAmmo(ink, ammo)), x - radius, y - radius, radius * 2, radius * 2);
}

function drawDrone(ctx: Ink, type: TargetType, health: number, hit: boolean) {
  const wear = health < .45 ? .4 : health < 1 ? .7 : 1;
  ctx.drawImage(sprite(`${type}:${wear}:${hit}`, ink => paintDrone(ink, type, wear, hit)),
    -SPRITE_RADIUS, -SPRITE_RADIUS, SPRITE_RADIUS * 2, SPRITE_RADIUS * 2);
}

function effectRing(ctx: Ink, x: number, y: number, radius: number, opacity: number, width: number, color = '#a8fff4') {
  ctx.save();
  ctx.globalAlpha = opacity;
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

export function drawWorld(ctx: Ink, world: GameWorld, pull: Point | null, shotPosition: Point | null,
    swap: { outgoing: Ammo; progress: number } | null, standalone: boolean, reducedMotion: boolean) {
  const { round } = world;

  const wingTrail = standalone && world.activeAmmo === 'wing';
  const trailColor = wingTrail ? '#96fff2dd' : '#fffbdf75';
  const trailRadius = wingTrail ? 3.5 : 3;
  for (let i = 0; i < world.trail.length; i++) {
    const { x, y } = world.trail[i];
    const age = (i + 1) / world.trail.length;
    ctx.globalAlpha = age * .8;
    ellipse(ctx, x, y, trailRadius * age, trailRadius * age, trailColor);
  }
  ctx.globalAlpha = 1;
  if (pull) {
    const velocity = launchVelocity(pull);
    let { x, y } = pull;
    for (let tick = 1; tick <= 80; tick++) {
      velocity.x *= .999;
      velocity.y = velocity.y * .999 + 1000 / 3600;
      x += velocity.x;
      y += velocity.y;
      if (x > WIDTH || y > GROUND - 10) break;
      if (tick % 4 === 0) {
        ellipse(ctx, x, y, 4.6, 4.6, '#172826a0');
        ellipse(ctx, x, y, 2.8, 2.8, tick < 30 ? '#fff2c5' : '#e5f4e0b0');
      }
    }
  }

  for (const piece of world.pieces.values()) {
    const { body, kind, hp, max } = piece;
    const { position: { x, y }, angle } = body;
    const droneScale = (body.circleRadius ?? DRONE_RADIUS) / DRONE_RADIUS;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    if (kind === 'drone') {
      ctx.scale(droneScale, droneScale);
      drawDrone(ctx, piece.targetType, hp / max, world.engine.timing.timestamp - piece.hitAt < 100);
    } else {
      const { w, h } = piece.size;
      const palette = blockPalette[kind];
      ctx.fillStyle = palette[0];
      ctx.fillRect(-w / 2, -h / 2, w, h);
      ctx.fillStyle = palette[1];
      ctx.fillRect(-w / 2 + 2, -h / 2 + 2, w - 4, h - 4);
      ctx.fillStyle = palette[0] + '90';
      ctx.fillRect(-w / 2 + 2, h / 2 - 5, w - 4, 3);
      ctx.fillRect(w / 2 - 5, -h / 2 + 3, 3, h - 7);
      ctx.fillStyle = palette[2] + 'e0';
      ctx.fillRect(-w / 2 + 3, -h / 2 + 3, w - 6, 2);
      ctx.fillRect(-w / 2 + 3, -h / 2 + 5, 1.5, h - 9);
      if (kind === 'pod') {
        ellipse(ctx, 0, 1, w * .35, h * .35, '#ffe188');
        shape(ctx, '#c85f43', p => {
          p.moveTo(0, -10); p.lineTo(3, -3); p.lineTo(10, 0); p.lineTo(3, 3);
          p.lineTo(0, 10); p.lineTo(-3, 3); p.lineTo(-10, 0); p.lineTo(-3, -3);
        });
      } else if (kind === 'bumper') {
        for (const stripe of [-17, 0, 17]) {
          line(ctx, [{ x: stripe - 4, y: 1 }, { x: stripe, y: -3 }, { x: stripe + 4, y: 1 }], '#e4fff4', 2.2);
        }
      } else if (w > h) {
        line(ctx, [{ x: -w * .37, y: 2 }, { x: w * .18, y: 1 }, { x: w * .34, y: 3 }], palette[0] + '65', 1.8);
      } else {
        line(ctx, [{ x: 1, y: -h * .36 }, { x: 0, y: h * .24 }], palette[0] + '65', 1.8);
      }
      if (hp < max * .7) {
        line(ctx, [{ x: -w / 2, y: -h * .11 }, { x: 0, y: -3 }, { x: -2, y: 3 }, { x: w / 2, y: h * .14 }], palette[0], 2);
      }
    }
    ctx.restore();
    if (kind === 'drone' && hp < max) {
      ctx.fillStyle = '#263b40';
      ctx.fillRect(x - 17 * droneScale, y - 34 * droneScale, 34 * droneScale, 5);
      ctx.fillStyle = hp / max < .45 ? '#ff956f' : '#ffe18b';
      ctx.fillRect(x - 16 * droneScale, y - 33 * droneScale, 32 * droneScale * hp / max, 3);
    }
  }

  const pouch = pull ?? SLING;
  const back = standalone ? { x: 184, y: 341 } : { x: 173, y: 357 };
  const front = standalone ? { x: 131, y: 348 } : { x: 142, y: 361 };
  const bend = standalone ? { x: 139, y: 385 } : { x: 148, y: 390 };
  const base = { x: 154, y: 461 };
  const joint = { x: 156, y: 406 };
  const wood = standalone ? 1.50 : 1;
  const seedSize = standalone ? 1.42 : 1;
  ellipse(ctx, 152, 471, standalone ? 59 : 43, 6, '#253a37a0');
  line(ctx, [base, joint, back], '#271d1b', 20 * wood);
  line(ctx, [base, joint, back], '#71482e', 16 * wood);
  line(ctx, [{ x: 151, y: 457 }, { x: 153, y: 406 }, { x: back.x - 4 * wood, y: back.y + 5 }], '#b97744', 6 * wood);
  if (round.phase === 'ready') {
    line(ctx, [back, pouch], '#744334', 7 * wood);
    const ammo = world.level.ammo[round.selected];
    if (swap) {
      const t = swap.progress;
      ctx.save();
      ctx.globalAlpha = (1 - t) ** 2;
      drawAmmo(ctx, pouch.x - 55 * t, pouch.y - 45 * Math.sin(t * Math.PI * .8), swap.outgoing, seedSize);
      const distance = (1 - t) ** 2;
      ctx.globalAlpha = Math.min(1, t * 4);
      drawAmmo(ctx, pouch.x + 32 * distance, pouch.y - 50 * distance, ammo, seedSize);
      ctx.restore();
    } else {
      drawAmmo(ctx, pouch.x, pouch.y, ammo, seedSize);
    }
  }
  line(ctx, [joint, bend, front], '#30231e', 18 * wood);
  line(ctx, [joint, bend, front], '#865334', 14 * wood);
  line(ctx, [{ x: 152, y: 403 }, { x: bend.x - 4, y: bend.y - 1 }, { x: front.x - 3 * wood, y: front.y + 3 }], '#c1884c', 5 * wood);
  for (const fork of [front, back]) {
    const band = [{ x: fork.x - 6 * wood, y: fork.y + 5 }, { x: fork.x + 6 * wood, y: fork.y + 3 }];
    line(ctx, band, '#4b3422', 8 * wood);
    line(ctx, band, '#d4a55f', 5.5 * wood);
    line(ctx, band.map(({ x, y }) => ({ x, y: y - 2 })), '#ffe6af', 1.35 * wood);
  }
  for (let i = 0; i < 5; i++) {
    const y = 428 + i * 4;
    line(ctx, [{ x: 146, y: y + 2 }, { x: 161, y }], i % 2 === 0 ? '#d0a479' : '#392520', 3 * wood);
  }
  if (round.phase === 'ready') {
    line(ctx, [front, pouch], '#442a21', 6 * wood);
    line(ctx, [front, pouch], '#e1a452', 3 * wood);
  }
  if (standalone && world.boostWave && !reducedMotion) {
    const { x, y, life } = world.boostWave;
    const remaining = life / BOOST_WAVE_TICKS;
    effectRing(ctx, x, y, 28 + (1 - remaining) * 49, remaining, 5);
  }
  if (shotPosition) {
    const { x, y } = shotPosition;
    if (standalone && round.boost) {
      const radius = 30 * seedSize;
      effectRing(ctx, x, y, radius, .95, 4);
      if (!reducedMotion) {
        const pulse = (world.ticks % 26) / 26;
        effectRing(ctx, x, y, radius + 5 + pulse * 18, .7 * (1 - pulse), 3);
      }
    }
    drawAmmo(ctx, x, y, world.activeAmmo, seedSize);
  }
  for (const { x, y, radius, life } of world.blastWaves) {
    const remaining = life / BLAST_WAVE_TICKS;
    const spread = reducedMotion ? radius * .36 : radius * (1 - remaining ** 2);
    effectRing(ctx, x, y, Math.max(14, spread), remaining, 3.5, '#ffce78');
    if (!reducedMotion) {
      const glowRadius = Math.max(12, radius * (.32 + (1 - remaining) * .62));
      const flash = ctx.createRadialGradient(x, y, 0, x, y, glowRadius);
      const light = Math.round(64 * remaining ** 2).toString(16).padStart(2, '0');
      flash.addColorStop(0, '#fff4c4' + light);
      flash.addColorStop(.36, '#ff962e' + light);
      flash.addColorStop(1, '#ff872800');
      ellipse(ctx, x, y, glowRadius, glowRadius, flash);
      effectRing(ctx, x, y, Math.max(8, spread * .65), remaining * .6, 2, '#fff2b4');
    }
  }
  for (const p of world.particles) {
    ctx.globalAlpha = p.life / p.max;
    ctx.fillStyle = p.color;
    if (!reducedMotion && Math.abs(p.vx) + Math.abs(p.vy) > 4) {
      line(ctx, [p, { x: p.x - p.vx * 1.5, y: p.y - p.vy * 1.5 }], p.color, p.size * .48);
    } else {
      ctx.fillRect(p.x, p.y, p.size, p.size);
    }
  }
  ctx.globalAlpha = 1;
}
