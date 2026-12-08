import { useEffect, useImperativeHandle, useRef, type PointerEvent, type Ref } from 'react';
import { drawScenery, drawWorld } from './art';
import { createAtmosphere } from './atmosphere';
import { chapterLandscape } from './scenery';
import styles from './seed-sling.module.css';
import type { GameAudio } from './audio';
import { GROUND, HEIGHT, SLING, WIDTH, type Ammo, type Level } from './levels';
import { GameWorld, clampPull, type Point, type Round } from './physics';

const STEP = 1000 / 60;
const IDLE_FRAME = 1000 / 30;
const SWAP_DURATION = 240;

export type BoardControls = { selectAmmo: (index: number) => void };

export function Board({ ref, level, audio, onRound, boostSignal, paused, standalone, goldTrail, label }: {
  ref: Ref<BoardControls>;
  level: Level;
  audio: GameAudio;
  onRound: (round: Round) => void;
  boostSignal: number;
  paused: boolean;
  standalone: boolean;
  goldTrail: boolean;
  label: string;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const scenery = useRef<HTMLCanvasElement>(null);
  const world = useRef<GameWorld | null>(null);
  const pull = useRef<Point | null>(null);
  const view = useRef({ x: 0, y: 0, scale: 1 });
  const pointer = useRef<number | null>(null);
  const grabOffset = useRef<Point>({ x: 0, y: 0 });
  const pause = useRef(paused);
  const golden = useRef(goldTrail);
  useEffect(() => { golden.current = goldTrail; }, [goldTrail]);
  const swap = useRef<{ outgoing: Ammo; startedAt: number } | null>(null);

  useImperativeHandle(ref, () => ({
    selectAmmo(index) {
      const game = world.current;
      if (!game || pause.current || pointer.current !== null) return;
      const previous = game.round.selected;
      game.selectAmmo(index);
      if (game.round.selected !== previous && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        swap.current = { outgoing: game.level.ammo[previous], startedAt: performance.now() };
      }
    },
  }), []);

  useEffect(() => {
    pause.current = paused;
    if (paused) {
      pull.current = null;
      pointer.current = null;
    }
  }, [paused]);

  useEffect(() => {
    world.current?.boost();
  }, [boostSignal]);

  useEffect(() => {
    const element = canvas.current!;
    const background = scenery.current!;
    const context = element.getContext('2d');
    const sceneryContext = background.getContext('2d', { alpha: false });
    if (!context || !sceneryContext) return;
    const ctx = context;
    const game = new GameWorld(level, onRound, audio.play);
    world.current = game;
    onRound({ ...game.round });

    const rightmostObject = Math.max(
      WIDTH - 20,
      ...level.blocks.map(block => block.x + block.w / 2),
      ...level.targets.map(target => target.x + target.radius),
    );
    const image = chapterLandscape(level.chapter);
    const drawAtmosphere = createAtmosphere(level.chapter);
    const sceneryInk = sceneryContext;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let ready = false;
    let needsPaint = true;
    let lastWidth = 0;
    let lastHeight = 0;
    let lastRatio = 0;
    let lastRightInset = 0;
    let lastVerticalPosition = .62;
    function paintScenery() {
      if (!ready) return;
      const { y, scale } = view.current;
      drawScenery(sceneryInk, {
        chapter: level.chapter, width: lastWidth, height: lastHeight, image,
        ground: y + GROUND * scale,
      });
    }

    function resize() {
      const { width, height } = element.getBoundingClientRect();
      if (width < 1 || height < 1) return;
      const ratio = Math.min(2, window.devicePixelRatio || 1, 4096 / Math.max(width, height), Math.sqrt(4_000_000 / (width * height)));
      const layout = standalone ? getComputedStyle(element) : null;
      const rightInset = layout ? Number.parseFloat(layout.getPropertyValue('--safe-right')) || 0 : 0;
      const verticalPosition = layout ? Number.parseFloat(layout.getPropertyValue('--stage-vertical-position')) || .62 : .62;
      if (width === lastWidth && height === lastHeight && ratio === lastRatio &&
        rightInset === lastRightInset && verticalPosition === lastVerticalPosition) return;
      lastWidth = width;
      lastHeight = height;
      lastRatio = ratio;
      lastRightInset = rightInset;
      lastVerticalPosition = verticalPosition;
      if (standalone && pointer.current !== null) {
        const id = pointer.current;
        pointer.current = null;
        pull.current = null;
        if (element.hasPointerCapture(id)) element.releasePointerCapture(id);
      }
      const baseScale = Math.min(width / WIDTH, height / HEIGHT);
      const centeredX = (width - WIDTH * baseScale) / 2;
      let scale = baseScale;
      let x = centeredX;
      if (standalone) {
        const slingX = centeredX + SLING.x * baseScale + width * .02;
        const rightMargin = Math.max(12, rightInset + 8) + width * .03;
        const roomToRight = width - rightMargin - slingX;
        if (roomToRight > 0) scale = Math.min(baseScale, roomToRight / (rightmostObject + 8 - SLING.x));
        x = slingX - SLING.x * scale;
      }
      const y = (height - HEIGHT * scale) * verticalPosition;
      view.current = { x, y, scale };
      element.width = Math.round(width * ratio);
      element.height = Math.round(height * ratio);
      element.parentElement?.style.setProperty('--sling-x', `${x + SLING.x * scale}px`);
      element.parentElement?.style.setProperty('--sling-y', `${y + SLING.y * scale}px`);

      background.width = Math.max(1, Math.round(width));
      background.height = Math.max(1, Math.round(height));
      ctx.setTransform(scale * ratio, 0, 0, scale * ratio, x * ratio, y * ratio);
      ready = true;
      paintScenery();
      needsPaint = true;
    }
    resize();
    image.addEventListener('load', paintScenery);
    const markMotionChange = () => { needsPaint = true; };
    reducedMotion.addEventListener('change', markMotionChange);
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(element);

    let lastTime = performance.now();
    let elapsed = 0;
    let frame = 0;
    let sceneTime = 0;
    let previousIdleFrame = -1;
    let previousPull: Point | null = null;
    let previousAmmo = -1;
    let previousShot: Point | null = null;
    function render(now: number) {
      const delta = Math.max(0, Math.min(STEP * 4, now - lastTime));
      elapsed += delta;
      lastTime = now;
      const paused = pause.current || document.hidden;
      const reduce = reducedMotion.matches;
      if (!paused && !reduce) sceneTime += delta;
      const idleFrame = Math.floor(sceneTime / IDLE_FRAME);
      const active = game.round.phase === 'flying' || game.particles.length > 0 || game.boostWave !== null ||
        game.blastWaves.length > 0 || game.impactRings.length > 0 || game.trailLife > 0 || game.shake > 0;
      while (elapsed >= STEP) {
        if (!paused && active) {
          previousShot = game.projectile ? { ...game.projectile.position } : null;
          game.step();
        }
        elapsed -= STEP;
      }
      const transition = swap.current;
      const progress = transition ? Math.max(0, (now - transition.startedAt) / SWAP_DURATION) : 1;
      const animating = transition && progress < 1 && !paused && !reduce && !pull.current && game.round.phase === 'ready';
      if (transition && !animating) swap.current = null;
      if (ready && (needsPaint || (!paused && active) || transition || idleFrame !== previousIdleFrame ||
        previousPull !== pull.current || previousAmmo !== game.round.selected)) {
        const { x, y, scale } = view.current;
        ctx.save();
        ctx.setTransform(lastRatio, 0, 0, lastRatio, 0, 0);
        ctx.clearRect(0, 0, element.width / lastRatio, element.height / lastRatio);
        drawAtmosphere(ctx, { width: lastWidth, ground: y + GROUND * scale, originX: x, scale }, sceneTime / 1000, reduce, game.blastWaves);
        ctx.restore();
        ctx.save();
        if (!reduce && game.round.phase !== 'ready' && game.shake > 0) {
          ctx.translate(Math.sin(sceneTime * .085) * game.shake, Math.cos(sceneTime * .11) * game.shake * .55);
        }
        const shot = game.projectile?.position ?? null;
        const blend = elapsed / STEP;
        const shotPosition = shot && previousShot && game.ticks > 0 && !paused ? {
          x: previousShot.x + (shot.x - previousShot.x) * blend,
          y: previousShot.y + (shot.y - previousShot.y) * blend,
        } : shot;
        drawWorld(ctx, game, pull.current, shotPosition, {
          swap: animating ? { outgoing: transition.outgoing, progress } : null,
          standalone, reducedMotion: reduce, goldTrail: golden.current, seconds: sceneTime / 1000,
        });
        ctx.restore();
        previousPull = pull.current;
        previousAmmo = game.round.selected;
        previousIdleFrame = idleFrame;
        needsPaint = false;
      }
      frame = requestAnimationFrame(render);
    }
    frame = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      image.removeEventListener('load', paintScenery);
      reducedMotion.removeEventListener('change', markMotionChange);
      background.width = background.height = 1;
      element.width = element.height = 1;
      game.dispose();
      world.current = null;
      pointer.current = null;
      pull.current = null;
      swap.current = null;
    };
  }, [level, audio, onRound, standalone]);

  function position(event: PointerEvent<HTMLCanvasElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    const { x, y, scale } = view.current;
    return { x: (event.clientX - box.left - x) / scale, y: (event.clientY - box.top - y) / scale };
  }

  function pullPosition(event: PointerEvent<HTMLCanvasElement>) {
    const point = position(event);
    return clampPull({ x: point.x - grabOffset.current.x, y: point.y - grabOffset.current.y });
  }

  function start(event: PointerEvent<HTMLCanvasElement>) {
    if (event.button !== 0 || pause.current || pointer.current !== null) return;
    const game = world.current;
    if (!game) return;
    if (game.round.phase === 'flying') {
      if (event.isPrimary || event.pointerType === 'touch') {
        audio.resume();
        game.boost();
      }
      return;
    }
    if (!event.isPrimary || game.round.phase !== 'ready') return;
    const point = position(event);
    if (Math.hypot(point.x - SLING.x, point.y - SLING.y) < Math.max(57, 24 / view.current.scale)) {
      audio.resume();
      event.currentTarget.focus({ preventScroll: true });
      event.currentTarget.setPointerCapture(event.pointerId);
      pointer.current = event.pointerId;
      if (standalone) grabOffset.current = { x: point.x - SLING.x, y: point.y - SLING.y };
      pull.current = SLING;
    }
  }

  function release(event: PointerEvent<HTMLCanvasElement>, launch: boolean) {
    if (pointer.current !== event.pointerId) return;
    const point = pull.current;
    pointer.current = null;
    pull.current = null;
    if (launch && point) world.current?.launch(pullPosition(event));
  }

  return <>
    <canvas ref={scenery} className={styles.scenery} aria-hidden="true" />
    <canvas
      ref={canvas}
      className={styles.board}
      tabIndex={0}
      aria-label={label}
      onPointerDown={start}
      onPointerMove={event => {
        if (pointer.current === event.pointerId) pull.current = pullPosition(event);
      }}
      onPointerUp={event => release(event, true)}
      onPointerCancel={event => release(event, false)}
      onLostPointerCapture={event => release(event, false)}
      onKeyDown={event => {
        const game = world.current;
        if (!game || pause.current || pointer.current !== null) return;
        if (event.code === 'Space') {
          event.preventDefault();
          if (event.repeat) return;
          audio.resume();
          if (game.round.phase === 'flying') game.boost();
          else if (game.round.phase === 'ready') {
            game.launch(pull.current ?? { x: SLING.x - 109, y: SLING.y + 8 });
            pull.current = null;
          }
        }
        if (event.key === 'Escape') pull.current = null;
        const direction = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
        if (!direction || game.round.phase !== 'ready') return;
        event.preventDefault();
        const point = pull.current ?? { x: SLING.x - 82, y: SLING.y + 10 };
        pull.current = clampPull({ x: point.x + direction[0] * 5, y: point.y + direction[1] * 5 });
      }}
    />
  </>;
}
