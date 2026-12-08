import { DRONE_RADIUS, targetTypes, type TargetType } from './targets';
import { blastTypes, type PodBlast } from './explosions';
import { chapters, GROUND, SLING, WIDTH, type Ammo } from './levels';
import { BLAST_WAVE_TICKS, BOOST_WAVE_TICKS, MAX_PULL_DISTANCE, TRAIL_TICKS, launchVelocity, type GameWorld, type Point } from './physics';

type Ink = CanvasRenderingContext2D;
const blockPalette = {
  wood: ['#75452d', '#cd853d', '#edb463'],
  glass: ['#3c737e', '#78c4d2', '#c0f6f5'],
  rock: ['#465160', '#89959e', '#b8c3c9'],
  bumper: ['#285057', '#55b4bc', '#b2fcf0'],
};
const podPalette = {
  fire: ['#75342e', '#ef8449', '#ffe188'],
  shatter: ['#47326d', '#9775d4', '#ebd3ff'],
  gust: ['#215654', '#4db4a0', '#c4fff1'],
};
const ammoLight = { seed: '#ffdb8b', wing: '#9af8ed', stone: '#d8c8ff', burst: '#ff9c67' };
const TAU = Math.PI * 2;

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
  chapter: number; width: number; height: number; ground: number; image: HTMLImageElement;
}) {
  const { chapter, width, height, ground, image } = layout;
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

function drawDrone(ctx: Ink, type: TargetType, health: number, pose: {
  time: number; offset: number; target: Point | null; hit: number; shield: number; speed: number; reducedMotion: boolean;
}) {
  const { offset, target, hit, shield, speed, reducedMotion } = pose;
  const time = pose.time + offset;
  const wear = health < .45 ? .4 : health < 1 ? .7 : 1;
  const color = targetTypes[type].sparks;
  const pulse = (1 + Math.sin(time * (type === 'commander' ? 7 : 4))) / 2;
  const recovering = Math.max(0, 1 - hit / 245);
  const squash = type === 'spring' ? .065 : type === 'heavy' ? .016 : .035;
  const alert = target !== null;
  if (!reducedMotion) {
    ctx.translate(0, -pulse * (type === 'spring' ? 2.4 : 1.15));
    const jolt = recovering > 0 ? Math.sin(hit / 19) * recovering * .13 : 0;
    ctx.rotate(Math.sin(time * 3) * .042 + jolt);
    ctx.scale(1 + recovering * .10 - pulse * squash, 1 - recovering * .14 + pulse * squash);
  }
  const flashing = hit < 95;
  ctx.drawImage(sprite(`${type}:${wear}:${flashing}`, ink => paintDrone(ink, type, wear, flashing)),
    -SPRITE_RADIUS, -SPRITE_RADIUS, SPRITE_RADIUS * 2, SPRITE_RADIUS * 2);

  const eye = flashing || health < .45 ? '#ffb474' : alert ? '#fff2ab' : '#b6fff2';
  const glance = reducedMotion ? 0 : target ? Math.max(-3.8, Math.min(3.8, target.x / 24)) : Math.sin(time * 2.2) * 2.3;
  const glanceY = target && !reducedMotion ? Math.max(-2.2, Math.min(2.2, target.y / 29)) : 0;
  const blinking = !reducedMotion && !alert && time % 3.7 < .14;
  for (const x of health < .45 ? [-5] : [-5, 5]) {
    ellipse(ctx, x + glance, -1 + glanceY, 4.3, blinking ? 1.3 : 5, eye + '52');
    ellipse(ctx, x + glance, -1 + glanceY, 2.35, blinking ? .65 : alert ? 3.05 : 3.65, eye);
  }
  if (health < .45) {
    line(ctx, [{ x: 3, y: -3 }, { x: 8, y: 2 }], eye, 1.6);
    line(ctx, [{ x: 8, y: -3 }, { x: 3, y: 2 }], eye, 1.6);
  }
  const antennaX = (health < .45 ? 14 : 9) + (reducedMotion ? 0 : Math.sin(time * 5) * (1.4 + Math.min(3, speed * .25)));
  line(ctx, [{ x: 4, y: -17 }, { x: antennaX, y: -23 }], '#273b42', 3);
  ellipse(ctx, antennaX, -23, 2.8, 2.8, health < 1 ? '#ffac74' : color);
  if (!reducedMotion) {
    ellipse(ctx, antennaX, -23, 4.2 + pulse * 2.1, 4.2 + pulse * 2.1, color + '4c');
    if (type === 'commander') effectRing(ctx, antennaX, -23, 5 + pulse * 7, .48 * (1 - pulse), 1.5, color);
    if (type === 'armor' || type === 'heavy') {
      ellipse(ctx, -15, 8, 2.6, 1.35, color + (pulse > .48 ? 'ee' : '70'));
      ellipse(ctx, 15, 8, 2.6, 1.35, color + (pulse > .48 ? 'ee' : '70'));
    }
  }
  if (shield < 220) {
    ctx.save();
    ctx.globalAlpha = (1 - shield / 220) * .9;
    ctx.strokeStyle = '#fff2af';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 24, Math.PI * .71, Math.PI * 1.31);
    ctx.stroke();
    ctx.restore();
  }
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

function drawCloud(ctx: Ink, x: number, y: number, radius: number, color: string) {
  const puff = sprite(color, ink => {
    for (const [dx, dy, size] of [[-9, 4, 17], [0, -6, 21], [10, 3, 16], [1, 8, 18]]) {
      const gradient = ink.createRadialGradient(dx, dy, 0, dx, dy, size);
      gradient.addColorStop(0, color === 'soot' ? '#3b3946a8' : '#d2a77c8a');
      gradient.addColorStop(.60, color === 'soot' ? '#55535a69' : '#ad815a57');
      gradient.addColorStop(1, color === 'soot' ? '#55535a00' : '#ad815a00');
      ellipse(ink, dx, dy, size, size, gradient);
    }
  });
  ctx.drawImage(puff, x - radius, y - radius, radius * 2, radius * 2);
}

function drawPodMark(ctx: Ink, blast: PodBlast, w: number, h: number) {
  const [ink, , light] = podPalette[blast];
  ellipse(ctx, 0, 1, w * .35, h * .35, light);
  if (blast === 'shatter') {
    line(ctx, [{ x: 1, y: -9 }, { x: -4, y: -2 }, { x: 3, y: 1 }, { x: -2, y: 10 }], ink, 2.8);
  } else if (blast === 'gust') {
    for (const y of [-3, 4]) {
      line(ctx, [{ x: -6, y: y + 2 }, { x: 0, y: y - 3 }, { x: 6, y: y + 2 }], ink, 2.3);
    }
  } else {
    shape(ctx, '#c85f43', p => {
      p.moveTo(0, -10); p.lineTo(3, -3); p.lineTo(10, 0); p.lineTo(3, 3);
      p.lineTo(0, 10); p.lineTo(-3, 3); p.lineTo(-10, 0); p.lineTo(-3, -3);
    });
  }
}

function drawCombatEffects(ctx: Ink, world: GameWorld, reducedMotion: boolean) {
  ctx.save();
  if (!reducedMotion) {
    for (const p of world.particles) {
      if (p.kind !== 'smoke' && p.kind !== 'dust') continue;
      const age = 1 - p.life / p.max;
      ctx.globalAlpha = Math.min(1, age * 6, (1 - age) * 1.8) * (p.kind === 'smoke' ? .68 : .62);
      drawCloud(ctx, p.x, Math.min(GROUND - 2, p.y), p.size * (.44 + 1.85 * age), p.color);
    }
    ctx.globalAlpha = 1;
  }

  for (const { x, y, radius, life, kind } of world.blastWaves) {
    const { ring, core, sparks } = blastTypes[kind];
    const remaining = life / BLAST_WAVE_TICKS;
    const age = 1 - remaining;
    const spread = Math.max(12, radius * (1 - remaining ** 2.6));
    if (reducedMotion) {
      effectRing(ctx, x, y, radius * .42, remaining * .78, 3.5, ring);
      continue;
    }
    const heat = Math.max(0, 1 - age * 2.5);
    if (heat > 0) {
      const glowRadius = radius * (.27 + age * .99);
      const flash = ctx.createRadialGradient(x, y, 0, x, y, glowRadius);
      flash.addColorStop(0, '#fffdf4');
      flash.addColorStop(.25, core);
      flash.addColorStop(.58, sparks + 'dd');
      flash.addColorStop(1, sparks + '00');
      ctx.globalAlpha = heat * .92;
      ellipse(ctx, x, y, glowRadius, glowRadius, flash);
      ctx.globalAlpha = 1;
    }
    if (kind === 'shatter') {
      ctx.globalAlpha = remaining ** 1.4 * .85;
      const corners = Array.from({ length: 7 }, (_, i) => {
        const angle = i * TAU / 6 + .25;
        const reach = spread * (i % 2 ? .83 : 1);
        return { x: x + Math.cos(angle) * reach, y: y + Math.sin(angle) * reach };
      });
      line(ctx, corners, ring, 2 + remaining * 3);
    } else if (kind === 'gust') {
      ctx.strokeStyle = ring;
      ctx.lineWidth = 2 + remaining * 3;
      for (let i = 0; i < 2; i++) {
        ctx.globalAlpha = remaining ** 1.4 * (.83 - i * .32);
        ctx.beginPath();
        ctx.ellipse(x, y - age * radius * .37 - i * 11, spread * (.95 - i * .29), spread * .35, 0, 0, TAU);
        ctx.stroke();
      }
    } else {
      effectRing(ctx, x, y, spread, remaining ** 1.5 * .78, 2 + remaining * 4, ring);
      if (kind === 'aurora') effectRing(ctx, x, y, spread * 1.12, remaining ** 2 * .55, 2.5, sparks);
    }
    effectRing(ctx, x, y, Math.max(8, spread * .58), remaining ** 2 * .76, 1.6 + remaining, core);
    ctx.globalAlpha = remaining ** 1.9 * .77;
    const phase = (x + y) * .1;
    for (let i = 0; i < 9; i++) {
      const angle = i * TAU / 9 + phase;
      const start = spread * (.59 + (i % 3) * .11);
      const end = start + radius * (.10 + i % 3 * .065) * remaining;
      line(ctx, [
        { x: x + Math.cos(angle) * start, y: y + Math.sin(angle) * start },
        { x: x + Math.cos(angle) * end, y: y + Math.sin(angle) * end },
      ], i % 2 ? sparks : core, 2.25 * remaining);
    }
    ctx.globalAlpha = 1;
  }

  for (const { x, y, color, life, radius } of world.impactRings) {
    const remaining = life / 15;
    const spread = reducedMotion ? radius * .65 : radius * (1 - remaining ** 2);
    effectRing(ctx, x, y, Math.max(14, spread), remaining, 3, color);
  }
  for (const [i, p] of world.particles.entries()) {
    if (p.kind === 'smoke' || p.kind === 'dust' || (reducedMotion && i % 4 !== 0)) continue;
    const remaining = p.life / p.max;
    ctx.globalAlpha = remaining;
    if (p.kind === 'shard' && !reducedMotion) {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle);
      shape(ctx, p.color, path => {
        path.moveTo(-p.size * .7, -p.size * .35);
        path.lineTo(p.size * .8, -p.size * .21);
        path.lineTo(p.size * .33, p.size * .52);
        path.lineTo(-p.size * .38, p.size * .41);
      });
      ctx.restore();
    } else if (!reducedMotion && (p.kind === 'ember' || Math.abs(p.vx) + Math.abs(p.vy) > 4)) {
      const streak = p.kind === 'ember' ? 2.7 : 1.8;
      line(ctx, [p, { x: p.x - p.vx * streak, y: p.y - p.vy * streak }], p.color, p.size * (.27 + remaining * .28));
      if (p.kind === 'ember') ellipse(ctx, p.x, p.y, p.size * .48, p.size * .48, '#ffce7e');
    } else {
      ellipse(ctx, p.x, p.y, p.size * .55, p.size * .55, p.color);
    }
  }
  ctx.restore();
}

export function drawWorld(ctx: Ink, world: GameWorld, pull: Point | null, shotPosition: Point | null, options: {
  swap: { outgoing: Ammo; progress: number } | null; standalone: boolean; reducedMotion: boolean; goldTrail: boolean; seconds: number;
}) {
  const { swap, standalone, reducedMotion, goldTrail, seconds } = options;
  const { round } = world;

  const trailColor = goldTrail ? '#ffd474' : ammoLight[world.activeAmmo];
  const trailRadius = goldTrail ? 5 : world.activeAmmo === 'stone' ? 4.5 : 3.5;
  for (let i = 0; i < world.trail.length; i++) {
    const { x, y } = world.trail[i];
    const age = (i + 1) / world.trail.length;
    ctx.globalAlpha = age * age * .8 * world.trailLife / TRAIL_TICKS;
    ellipse(ctx, x, y, trailRadius * age, trailRadius * age, trailColor);
    if (goldTrail && !reducedMotion && i % 3 === 0 && age > .35) {
      line(ctx, [{ x: x - 6 * age, y }, { x: x + 6 * age, y }], '#fff3c2', 1.5);
      line(ctx, [{ x, y: y - 6 * age }, { x, y: y + 6 * age }], '#fff3c2', 1.5);
    }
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
      const threat = shotPosition ?? (pull && SLING);
      const dx = threat ? threat.x - x : Infinity;
      const dy = threat ? threat.y - y : Infinity;
      const watching = Math.hypot(dx, dy) < (pull ? WIDTH : 490);
      const target = watching ? { x: dx * Math.cos(angle) + dy * Math.sin(angle), y: dy * Math.cos(angle) - dx * Math.sin(angle) } : null;
      drawDrone(ctx, piece.targetType, hp / max, {
        time: seconds, offset: piece.idleOffset, target, hit: world.effectTime - piece.hitAt,
        shield: world.effectTime - piece.shieldAt, speed: body.speed, reducedMotion,
      });
    } else {
      const { w, h } = piece.size;
      const blast = piece.blast ?? 'fire';
      const palette = kind === 'pod' ? podPalette[blast] : blockPalette[kind];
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
        drawPodMark(ctx, blast, w, h);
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
      if (hp / max < .45 && !reducedMotion) {
        for (let i = 0; i < 3; i++) {
          const age = (seconds * 1.85 + piece.idleOffset + i / 3) % 1;
          ctx.globalAlpha = Math.sin(age * Math.PI) * .46;
          drawCloud(ctx, x + Math.sin(age * 5 + i) * age * 8 * droneScale,
            y - (19 + age * 25) * droneScale, (4 + age * 11) * droneScale, 'soot');
        }
        ctx.globalAlpha = 1;
      }
      ctx.fillStyle = '#263b40';
      ctx.fillRect(x - 17 * droneScale, y - 34 * droneScale, 34 * droneScale, 5);
      ctx.fillStyle = hp / max < .45 ? '#ff956f' : '#ffe18b';
      ctx.fillRect(x - 16 * droneScale, y - 33 * droneScale, 32 * droneScale * hp / max, 3);
    }
  }

  const pouch = pull ?? SLING;
  const tension = pull ? Math.min(1, Math.hypot(pull.x - SLING.x, pull.y - SLING.y) / MAX_PULL_DISTANCE) : 0;
  const recoil = !reducedMotion && round.phase === 'flying' && world.ticks < 16
    ? Math.sin(world.ticks * .72) * (1 - world.ticks / 16) * 11 : 0;
  const flex = recoil - tension * 4;
  const back = standalone ? { x: 184 + flex, y: 341 } : { x: 173 + flex, y: 357 };
  const front = standalone ? { x: 131 + flex, y: 348 } : { x: 142 + flex, y: 361 };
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
    line(ctx, [back, pouch], '#744334', (7 - tension * 2) * wood);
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
    line(ctx, [front, pouch], tension > .8 ? '#ffe3a1' : '#e1a452', (3 - tension * .85) * wood);
  } else if (recoil) {
    line(ctx, [front, { x: SLING.x + recoil * 2, y: SLING.y + recoil }, back], '#f2be71', 3 * wood);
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
  drawCombatEffects(ctx, world, reducedMotion);
}
