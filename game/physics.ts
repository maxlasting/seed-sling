import Matter from 'matter-js';
import type { GameCue } from './audio';
import { blastTypes, type BlastKind } from './explosions';
import { GROUND, SLING, WIDTH, type Ammo, type Block, type Level, type Material } from './levels';

import { DRONE_RADIUS, targetTypes, type TargetType } from './targets';

const { Bodies, Body, Composite, Engine, Events, Sleeping } = Matter;
export const MAX_PULL_DISTANCE = 112;
const LAUNCH_SCALE = 0.255;
const SHOT_RADIUS = { seed: 20, wing: 18, stone: 23, burst: 20 };
export const BOOST_WAVE_TICKS = 20;
export const BLAST_WAVE_TICKS = 32;
export const TRAIL_TICKS = 22;
const materialHealth: Record<Material, number> = { wood: 27, glass: 12, rock: 51, pod: 10, bumper: Infinity };

export type Point = { x: number; y: number };
type Piece = { body: Matter.Body; hp: number; max: number } &
  ({ kind: 'drone'; targetType: TargetType; idleOffset: number; hitAt: number; shieldAt: number } |
    { kind: Material; size: Pick<Block, 'w' | 'h'>; blast?: Block['blast'] });
type ParticleKind = 'spark' | 'ember' | 'shard' | 'smoke' | 'dust';
type Particle = Point & { kind: ParticleKind; vx: number; vy: number; life: number; max: number; color: string; size: number; angle: number; spin: number };
type Blast = Point & { kind: BlastKind; radius: number; power: number };
export type BlastWave = Point & { kind: BlastKind; radius: number; life: number };
type Phase = 'ready' | 'flying' | 'won' | 'lost';
export type Round = { phase: Phase; spent: readonly number[]; selected: number; remaining: number; score: number; stars: number; boost: boolean; combo: number; bestCombo: number };

export function clampPull(point: Point): Point {
  const dx = Math.min(0, point.x - SLING.x);
  const dy = point.y - SLING.y;
  const scale = Math.min(1, MAX_PULL_DISTANCE / (Math.hypot(dx, dy) || 1));
  return { x: SLING.x + dx * scale, y: SLING.y + dy * scale };
}

export function launchVelocity(point: Point): Point {
  return { x: (SLING.x - point.x) * LAUNCH_SCALE, y: (SLING.y - point.y) * LAUNCH_SCALE };
}

function contactNormal({ bodyA, bodyB, collision }: Matter.Pair): Point {
  const dx = bodyB.position.x - bodyA.position.x;
  const dy = bodyB.position.y - bodyA.position.y;
  const orientation = Math.sign(dx * collision.normal.x + dy * collision.normal.y) || 1;
  return { x: collision.normal.x * orientation, y: collision.normal.y * orientation };
}

function hitsShield(guard: Matter.Body, projectile: Matter.Body) {
  const dx = projectile.position.x - guard.position.x;
  const dy = projectile.position.y - guard.position.y;
  return -Math.cos(guard.angle) * dx - Math.sin(guard.angle) * dy > Math.hypot(dx, dy) * .7;
}

export class GameWorld {
  readonly engine = Engine.create({ enableSleeping: true, positionIterations: 8 });
  readonly pieces = new Map<number, Piece>();
  readonly particles: Particle[] = [];
  readonly trail: Point[] = [];
  readonly blastWaves: BlastWave[] = [];
  readonly impactRings: (Point & { color: string; life: number; radius: number })[] = [];
  shake = 0;
  projectile: Matter.Body | null = null;
  boostWave: (Point & { life: number }) | null = null;
  activeAmmo: Ammo = 'seed';
  trailLife = 0;
  round: Round;
  ticks = 0;
  effectTime = 0;
  private quiet = 0;
  private crushing = false;
  private wakeAfterCollision = false;
  private shotDeadline = 260;
  private readonly pendingBlasts: (Blast & { triggerAt: number })[] = [];
  private burstImpact: Point | null = null;
  private projectileBounce = false;
  private boosted = false;

  constructor(readonly level: Level, private readonly changed: (round: Round) => void, private readonly sound: (event: GameCue, blast?: BlastKind) => void) {
    this.round = { phase: 'ready', spent: [], selected: 0, remaining: level.targets.length, score: 0, stars: 0, boost: false, combo: 0, bestCombo: 0 };
    Composite.add(this.engine.world, Bodies.rectangle(560, GROUND + 50, 1420, 100, { isStatic: true, friction: .85 }));

    for (const { x, y, w, h, material, blast } of level.blocks) {
      const body = Bodies.rectangle(x, y, w, h, {
        friction: .65, restitution: material === 'bumper' ? .9 : .11, density: material === 'rock' ? .0026 : .0013,
        isStatic: material === 'bumper',
      });
      const hp = materialHealth[material];
      this.add({ body, kind: material, size: { w, h }, hp, max: hp, blast });
    }
    for (const { x, y, type, radius } of level.targets) {
      const { hp: baseHp, density, bounce } = targetTypes[type];
      const hp = baseHp * level.armorScale;
      const body = Bodies.circle(x, y, radius, { friction: .7, restitution: bounce, density: density * (DRONE_RADIUS / radius) ** 2 });
      this.add({ body, kind: 'drone', targetType: type, hp, max: hp, idleOffset: (x * .047 + y * .023) % 19, hitAt: -Infinity, shieldAt: -Infinity });
    }

    for (let i = 0; i < 90; i++) Engine.update(this.engine, 1000 / 60);
    Events.on(this.engine, 'collisionStart', this.onCollision);
    Events.on(this.engine, 'collisionActive', this.applyPressure);
  }

  private add(piece: Piece) {
    this.pieces.set(piece.body.id, piece);
    Composite.add(this.engine.world, piece.body);
  }

  private queueBlast(point: Point, kind: BlastKind) {
    const { radius, power } = blastTypes[kind];
    this.pendingBlasts.push({ ...point, kind, radius, power, triggerAt: this.ticks + 8 });
  }

  private damage(piece: Piece, amount: number) {
    if (piece.kind === 'bumper' || !this.pieces.has(piece.body.id)) return false;
    piece.hp -= amount;
    const drone = piece.kind === 'drone';
    if (piece.hp > 0) {
      if (drone && this.effectTime - piece.hitAt >= 180) {
        piece.hitAt = this.effectTime;
        this.scatter(piece.body.position, targetTypes[piece.targetType].sparks, 6);
      }
      return false;
    }

    this.pieces.delete(piece.body.id);
    Composite.remove(this.engine.world, piece.body);
    const position = piece.body.position;
    this.round.score += drone ? 500 : piece.kind === 'pod' ? 150 : 85;
    if (drone) this.round.remaining--;
    if (drone || piece.kind === 'pod') {
      this.round.combo++;
      this.round.bestCombo = Math.max(this.round.bestCombo, this.round.combo);
      if (this.round.combo > 1) {
        this.round.score += 90 * (this.round.combo - 1);
        this.sound(this.round.combo >= 4 ? 'rampage' : 'combo');
      }
    }
    if (piece.kind === 'pod') {
      this.queueBlast(position, piece.blast ?? 'fire');
    } else {
      if (drone) {
        const { sparks, paint } = targetTypes[piece.targetType];
        this.scatter(position, sparks, 14, 1.35);
        this.scatter(position, paint, 8, .95, 'shard');
        this.scatter(position, 'soot', 4, .7, 'smoke');
      } else {
        this.scatter(position, piece.kind === 'wood' ? '#e4a158' : '#bcd9ef', 9, .9, 'shard');
        this.scatter(position, 'dust', 4, .65, 'dust');
      }
      this.sound(drone ? 'down' : piece.kind === 'glass' ? 'glass' : 'break');
      this.shake = Math.max(this.shake, drone ? 4 : 1.75);
      if (drone && piece.targetType === 'commander') {
        this.queueBlast(position, 'aurora');
      }
    }
    this.wakeAfterCollision = true;
    return true;
  }

  private onCollision = ({ pairs }: Matter.IEventCollision<Matter.Engine>) => {
    if (this.round.phase !== 'flying') return;
    let impactCue = false;
    let enemyHit = false;
    let critical = false;
    for (const pair of pairs) {
      const { bodyA, bodyB } = pair;
      if (this.projectile && (bodyA === this.projectile || bodyB === this.projectile)) {
        const obstacle = this.pieces.get(bodyA === this.projectile ? bodyB.id : bodyA.id);
        if (obstacle?.kind === 'bumper') {
          this.projectileBounce = true;
          continue;
        }
        if (this.activeAmmo === 'burst') {
          this.burstImpact ??= { ...this.projectile.position };
          enemyHit ||= obstacle?.kind === 'drone';
          continue;
        }
      }
      const normal = contactNormal(pair);
      const impact = (bodyA.velocity.x - bodyB.velocity.x) * normal.x + (bodyA.velocity.y - bodyB.velocity.y) * normal.y;
      if (impact < 2.5) continue;
      const first = this.pieces.get(bodyA.id);
      const second = this.pieces.get(bodyB.id);
      for (const [piece, other, downward] of [
        [first, second, normal.y],
        [second, first, -normal.y],
      ] as const) {
        if (!piece) continue;
        const otherBody = piece.body === bodyA ? bodyB : bodyA;
        const projectile = otherBody === this.projectile;
        let damage = impact * 1.05;
        if (projectile) {
          damage = impact * (this.activeAmmo === 'stone' ? 2.65 : this.boosted ? 2.3 : 1.95);
          if (piece.kind === 'drone' && this.activeAmmo !== 'stone') {
            if (piece.targetType === 'armor' || piece.targetType === 'commander') damage *= .78;
            if (piece.targetType === 'guard' && hitsShield(piece.body, otherBody)) {
              damage *= .38;
              piece.shieldAt = this.effectTime;
              this.scatter(piece.body.position, '#ffe7a8', 9, 1.2);
            }
          }
        } else if (piece.kind === 'drone') {
          const landing = downward > .55 && piece.body.velocity.y > 3;
          const fallingBlock = downward < -.55 && other && other.kind !== 'drone' && otherBody.velocity.y > 2;
          damage = impact * (fallingBlock ? 2.15 + Math.min(2, otherBody.mass) : landing ? targetTypes[piece.targetType].fallDamage : 1.95);
        } else if (other?.kind === 'drone' && other.targetType === 'heavy' && downward < -.55) {
          damage *= 2.25;
        }

        const destroyed = this.damage(piece, damage);
        if (projectile && piece.kind === 'drone' && damage >= piece.max * .65) {
          critical = true;
          const color = targetTypes[piece.targetType].sparks;
          this.impactRings.push({ ...piece.body.position, radius: destroyed ? 65 : 46, color, life: 15 });
          this.scatter(piece.body.position, color, 12, 1.5);
          this.shake = Math.max(this.shake, destroyed ? 6 : 4);
        }
        impactCue ||= destroyed || piece.kind === 'drone';
        enemyHit ||= projectile && piece.kind === 'drone';
      }
    }
    if (critical) this.sound('critical');
    else if (enemyHit) this.sound('hit');
    else if (impactCue) this.sound('impact');
  };

  private applyPressure = ({ pairs }: Matter.IEventCollision<Matter.Engine>) => {
    if (this.round.phase !== 'flying') return;
    let destroyed = false;
    for (const pair of pairs) {
      const normal = contactNormal(pair);
      if (Math.abs(normal.y) < .65) continue;
      const [upper, lower] = normal.y > 0 ? [pair.bodyA, pair.bodyB] : [pair.bodyB, pair.bodyA];
      const block = this.pieces.get(upper.id);
      const target = this.pieces.get(lower.id);
      if (!block || block.kind === 'drone' || target?.kind !== 'drone' || upper.mass < .85) continue;

      // A beam that continues to bear on a drone applies damage even at rest.
      const pressure = Math.min(.95, upper.mass * .22) * Math.abs(normal.y);
      destroyed = this.damage(target, pressure) || destroyed;
      this.crushing = true;
    }
    if (destroyed) this.shake = Math.max(this.shake, 3);
  };

  private emit() {
    this.changed({ ...this.round });
  }

  selectAmmo(index: number) {
    if (this.round.phase !== 'ready' || !this.level.ammo[index] ||
        this.round.spent.includes(index) || this.round.selected === index) return;
    this.round.selected = index;
    this.emit();
  }

  launch(point: Point) {
    if (this.round.phase !== 'ready' || Math.hypot(point.x - SLING.x, point.y - SLING.y) < 12) return;
    this.activeAmmo = this.level.ammo[this.round.selected];
    this.projectile = Bodies.circle(point.x, point.y, SHOT_RADIUS[this.activeAmmo], {
      density: this.activeAmmo === 'stone' ? .0048 : .0025, frictionAir: .001, restitution: .35,
    });
    Body.setVelocity(this.projectile, launchVelocity(point));
    Composite.add(this.engine.world, this.projectile);
    this.boostWave = null;
    this.boosted = false;
    this.trail.length = 0;
    this.trailLife = 0;
    this.round.spent = [...this.round.spent, this.round.selected];
    this.round.phase = 'flying';
    this.round.boost = this.activeAmmo === 'wing';
    this.round.combo = 0;
    this.ticks = 0;
    this.quiet = 0;
    this.shotDeadline = 260;
    this.sound('launch');
    this.emit();
  }

  boost() {
    if (!this.round.boost || !this.projectile) return;
    const { x, y } = this.projectile.velocity;
    Body.setVelocity(this.projectile, { x: Math.max(13, x * 1.6), y: y * .55 });
    const position = this.projectile.position;
    this.boostWave = { ...position, life: BOOST_WAVE_TICKS };
    this.scatter(position, '#baf6f1', 17, 1.3);
    this.round.boost = false;
    this.boosted = true;
    this.sound('boost');
    this.emit();
  }

  private detonate({ x, y, kind, radius, power }: Blast) {
    const center = { x, y };
    const { push, lift, rockDamage, ring, core, sparks } = blastTypes[kind];
    this.blastWaves.push({ ...center, kind, radius, life: BLAST_WAVE_TICKS });
    this.shake = Math.min(12, this.shake + 8);
    this.scatter(center, 'soot', kind === 'gust' ? 4 : 9, 1.1, 'smoke');
    this.scatter(center, 'dust', 8, 1.4, 'dust');
    this.scatter(center, sparks, 24, 1.45, kind === 'fire' ? 'ember' : 'spark');
    this.scatter(center, core, 19, 2.3);
    this.scatter(center, ring, kind === 'shatter' ? 19 : 10, 1.6, 'shard');
    this.sound('blast', kind);

    for (const piece of this.pieces.values()) {
      if (piece.kind === 'bumper') continue;
      const { body } = piece;
      const dx = body.position.x - x;
      const dy = body.position.y - y;
      const distance = Math.max(1, Math.hypot(dx, dy));
      const bounds = body.bounds;
      const edge = Math.hypot(Math.max(bounds.min.x - x, 0, x - bounds.max.x), Math.max(bounds.min.y - y, 0, y - bounds.max.y));
      if (edge >= radius) continue;
      const strength = 1 - edge / radius;
      // Armored enemies can ride out the edge of a blast. Direct hits and
      // collapsing structures still deal full damage.
      const blastArmor = piece.kind === 'drone' && (piece.targetType === 'guard' || piece.targetType === 'commander') ? .72 : 1;
      const materialDamage = piece.kind === 'rock' ? rockDamage : blastArmor;
      if (this.damage(piece, power * (.28 + .72 * strength) * materialDamage)) continue;
      Sleeping.set(body, false);
      Body.setVelocity(body, {
        x: body.velocity.x + dx / distance * strength * push,
        y: body.velocity.y + (dy / distance * 9 - lift) * strength,
      });
    }
  }

  step() {
    this.effectTime += 1000 / 60;
    if (this.round.phase === 'flying') {
      this.crushing = false;
      Engine.update(this.engine, 1000 / 60);
      for (const piece of this.pieces.values()) {
        if (piece.kind !== 'drone') continue;
        const { body } = piece;
        const right = WIDTH - 20 - (body.circleRadius ?? DRONE_RADIUS);
        if (body.position.x <= right) continue;
        Body.setPosition(body, { x: right, y: body.position.y });
        Body.setVelocity(body, { x: Math.min(0, body.velocity.x), y: body.velocity.y });
      }
      this.ticks++;
      if (this.burstImpact && this.projectile) {
        this.detonate({ ...this.burstImpact, kind: 'fire', radius: 130, power: 52 });
        Composite.remove(this.engine.world, this.projectile);
        this.projectile = null;
        this.burstImpact = null;
      }
      if (this.projectileBounce && this.projectile) {
        const { x, y } = this.projectile.velocity;
        Body.setVelocity(this.projectile, { x: Math.max(12, x), y: -Math.max(12, Math.abs(y)) });
        this.scatter(this.projectile.position, '#a2f7ea', 9);
        this.sound('bounce');
      }
      this.projectileBounce = false;
      // Stagger adjacent explosions so their sound and shockwaves read as a chain.
      while (this.pendingBlasts[0]?.triggerAt <= this.ticks) this.detonate(this.pendingBlasts.shift()!);
      if (this.wakeAfterCollision) {
        // Removing a support does not wake the bodies that were resting on it.
        for (const { body } of this.pieces.values()) {
          if (body.isSleeping) Sleeping.set(body, false);
        }
        this.quiet = 0;
        this.shotDeadline = Math.max(this.shotDeadline, this.ticks + 75);
        this.wakeAfterCollision = false;
        this.emit();
      }
      const shot = this.projectile;
      const trailStep = this.activeAmmo === 'wing' ? 2 : 4;
      if (shot && this.ticks % trailStep === 0 && shot.speed > 2) {
        this.trail.push({ ...shot.position });
        if (this.trail.length > 22) this.trail.shift();
        this.trailLife = TRAIL_TICKS;
      }
      const moving = this.crushing || [...this.pieces.values()].some(({ body }) => body.speed > .65 || Math.abs(body.angularSpeed) > .045);
      this.quiet = moving ? 0 : this.quiet + 1;
      const shotDone = !shot || shot.speed < 1.5 || shot.position.x > 1170 || shot.position.y > 540;
      if (this.pendingBlasts.length > 0) {
        this.quiet = 0;
      } else if (this.round.remaining === 0 && (this.quiet >= 18 || this.ticks >= 105)) {
        this.finish(true);
      } else if ((shotDone && this.quiet >= 28) || this.ticks >= this.shotDeadline) {
        if (this.round.remaining === 0) this.finish(true);
        else if (this.round.spent.length >= this.level.ammo.length) this.finish(false);
        else {
          if (shot) Composite.remove(this.engine.world, shot);
          this.projectile = null;
          this.round.selected = this.level.ammo.findIndex((_, index) => !this.round.spent.includes(index));
          this.round.phase = 'ready';
          this.round.boost = false;
          this.emit();
        }
      }
    }

    if (this.boostWave && --this.boostWave.life <= 0) this.boostWave = null;
    if (this.trailLife > 0 && --this.trailLife === 0) this.trail.length = 0;
    this.shake = Math.max(0, this.shake - .65);
    for (let i = this.blastWaves.length - 1; i >= 0; i--) {
      if (--this.blastWaves[i].life <= 0) this.blastWaves.splice(i, 1);
    }
    for (let i = this.impactRings.length - 1; i >= 0; i--) {
      if (--this.impactRings[i].life <= 0) this.impactRings.splice(i, 1);
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const particle = this.particles[i];
      particle.x += particle.vx;
      particle.y += particle.vy;
      particle.angle += particle.spin;
      if (particle.kind === 'smoke' || particle.kind === 'dust') {
        particle.vx *= .94;
        particle.vy += particle.kind === 'smoke' ? -.012 : .006;
      } else {
        particle.vx *= particle.kind === 'ember' ? .965 : .986;
        particle.vy += particle.kind === 'shard' ? .27 : .15;
      }
      if (--particle.life <= 0) this.particles.splice(i, 1);
    }
  }

  private finish(won: boolean) {
    this.round.phase = won ? 'won' : 'lost';
    this.round.boost = false;
    if (won) {
      const spare = this.level.ammo.length - this.round.spent.length;
      this.round.score += spare * 250;
      this.round.stars = this.round.spent.length <= this.level.par ? 3 : this.round.spent.length <= this.level.par + 1 ? 2 : 1;
      this.sound('win');
    }
    this.emit();
  }

  private scatter(point: Point, color: string, count = 12, force = 1, kind: ParticleKind = 'spark') {
    const available = Math.min(count, 220 - this.particles.length);
    const cloud = kind === 'smoke' || kind === 'dust';
    const phase = Math.random() * Math.PI * 2;
    for (let i = 0; i < available; i++) {
      const angle = phase + (i + Math.random() * .65) / available * Math.PI * 2;
      const speed = (1.5 + Math.random() * (cloud ? 3 : 6)) * force;
      const life = (cloud ? 40 : 19) + Math.random() * (cloud ? 28 : 22);
      this.particles.push({
        ...point, kind, color, life, max: life, angle, spin: (Math.random() - .5) * .5,
        vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed * (cloud ? .45 : 1) - (cloud ? 1.1 : 2),
        size: cloud ? 10 + Math.random() * 16 : 1.8 + Math.random() * (kind === 'shard' ? 6.5 : 3.5),
      });
    }
  }

  dispose() {
    Events.off(this.engine, 'collisionStart', this.onCollision);
    Events.off(this.engine, 'collisionActive', this.applyPressure);
    Composite.clear(this.engine.world, false);
    Engine.clear(this.engine);
  }
}
