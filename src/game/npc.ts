import { NPCS, type NpcDef, type NpcId } from '../content/npcs.js';
import { TILE } from './constants.js';
import { buildPlayerFrames, type PlayerFrames } from './player-art.js';
import { disc, makeCanvas, oval, rect, sprite } from './sprites.js';
import type { Direction, Point, Sprite } from './types.js';

const WALK_SPEED = 26; // px per second, slower than the player
const PAUSE_MIN = 1.5;
const PAUSE_MAX = 3.5;
/** Villagers stop and look at the player when this close. */
const NOTICE_RADIUS = 30;

export type Alert = 'new' | 'ready' | null;

export interface Npc extends Point {
  def: NpcDef;
  direction: Direction;
  frame: number;
  alert: Alert;
  /** Index of the route point they are walking to. */
  target: number;
  pause: number;
  time: number;
}

export interface NpcArt {
  people: Map<NpcId, PlayerFrames>;
  owl: [open: Sprite, blink: Sprite];
  bubbles: { new: Sprite; ready: Sprite };
}

const tileCenter = ([c, r]: readonly [number, number]): Point => ({
  x: c * TILE + TILE / 2,
  y: r * TILE + TILE - 2,
});

export function createNpcs(): Npc[] {
  return Object.values(NPCS).map((def) => {
    const start = tileCenter(def.route[0] ?? [0, 0]);
    return {
      def,
      x: start.x + (def.offset?.[0] ?? 0),
      y: start.y,
      direction: 'down',
      frame: 0,
      alert: null,
      target: def.route.length > 1 ? 1 : 0,
      pause: PAUSE_MIN,
      time: Math.random() * 10,
    };
  });
}

/** Walks villagers along their routes; they stop to face a player who comes close. */
export function updateNpcs(
  npcs: readonly Npc[],
  dt: number,
  player: Point,
  reducedMotion: boolean,
): void {
  for (const npc of npcs) {
    npc.time += dt;
    const near = Math.hypot(player.x - npc.x, player.y - npc.y) < NOTICE_RADIUS;
    if (near) {
      npc.frame = 0;
      const dx = player.x - npc.x;
      const dy = player.y - npc.y;
      npc.direction =
        Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
      continue;
    }
    if (npc.def.route.length < 2 || reducedMotion) continue;
    if (npc.pause > 0) {
      npc.pause -= dt;
      npc.frame = 0;
      continue;
    }
    const goal = tileCenter(npc.def.route[npc.target] ?? [0, 0]);
    const dx = goal.x - npc.x;
    const dy = goal.y - npc.y;
    const distance = Math.hypot(dx, dy);
    const step = WALK_SPEED * dt;
    if (distance <= step) {
      npc.x = goal.x;
      npc.y = goal.y;
      npc.target = (npc.target + 1) % npc.def.route.length;
      npc.pause = PAUSE_MIN + Math.random() * (PAUSE_MAX - PAUSE_MIN);
      continue;
    }
    npc.x += (dx / distance) * step;
    npc.y += (dy / distance) * step;
    npc.direction =
      Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
    npc.frame = Math.floor(npc.time * 6) % 4;
  }
}

export function buildNpcArt(): NpcArt {
  const people = new Map<NpcId, PlayerFrames>();
  for (const def of Object.values(NPCS)) {
    if (def.appearance) people.set(def.id, buildPlayerFrames(def.appearance));
  }
  return {
    people,
    owl: [buildOwl(false), buildOwl(true)],
    bubbles: { new: buildBubble('#FFC933'), ready: buildBubble('#3DDC97') },
  };
}

/** Draws one villager, plus their "!" bubble. */
export function drawNpc(
  ctx: CanvasRenderingContext2D,
  npc: Npc,
  art: NpcArt,
  reducedMotion: boolean,
): void {
  const offsetY = npc.def.offset?.[1] ?? 0;
  let image: Sprite | undefined;
  if (npc.def.kind === 'owl') {
    const blinking = npc.time % 4 > 3.85;
    image = art.owl[blinking ? 1 : 0];
  } else {
    image = art.people.get(npc.def.id)?.[npc.direction][npc.frame];
  }
  if (!image) return;
  const left = Math.round(npc.x - image.anchorX);
  const top = Math.round(npc.y + offsetY - image.anchorY);
  ctx.drawImage(image.canvas, left, top);

  if (npc.def.id === 'wren') {
    // Wren always has a book open
    ctx.fillStyle = '#E84A8A';
    ctx.fillRect(left + 4, top + 15, 8, 4);
    ctx.fillStyle = '#FFF8EC';
    ctx.fillRect(left + 5, top + 15, 6, 2);
  }

  if (npc.alert) {
    const bubble = art.bubbles[npc.alert];
    const bob = reducedMotion ? 0 : Math.round(Math.sin(npc.time * 4) * 1.5);
    ctx.drawImage(bubble.canvas, Math.round(npc.x - bubble.anchorX), top - bubble.height - 1 + bob);
  }
}

/** Olive: a round owl in reading glasses. */
function buildOwl(blink: boolean): Sprite {
  const { canvas, ctx } = makeCanvas(18, 20);
  const body = '#A0693F';
  const belly = '#F2D9A8';
  oval(ctx, 'rgba(29, 43, 79, 0.25)', 9, 18, 5, 1);
  disc(ctx, body, 9, 11, 7);
  rect(ctx, body, 3, 2, 3, 4); // ear tufts
  rect(ctx, body, 12, 2, 3, 4);
  oval(ctx, belly, 9, 13, 4, 4);
  for (const x of [7, 9, 11]) rect(ctx, '#D7B98A', x, 13, 1, 1);
  // eyes behind round glasses
  for (const cx of [6, 12]) {
    disc(ctx, '#FFFFFF', cx, 8, 2);
    if (blink) rect(ctx, '#5A3528', cx - 2, 8, 5, 1);
    else rect(ctx, '#1D2B4F', cx, 8, 1, 1);
    rect(ctx, '#FFC933', cx - 3, 6, 6, 1);
    rect(ctx, '#FFC933', cx - 3, 10, 6, 1);
  }
  rect(ctx, '#FFC933', 8, 8, 2, 1); // bridge of the glasses
  rect(ctx, '#FF8A3D', 8, 10, 2, 2); // beak
  rect(ctx, '#FF8A3D', 6, 18, 2, 1); // feet
  rect(ctx, '#FF8A3D', 10, 18, 2, 1);
  return sprite(canvas, 9, 18);
}

/** A speech bubble with "!" (yellow: news, green: a reward to collect). */
function buildBubble(color: string): Sprite {
  const { canvas, ctx } = makeCanvas(11, 13);
  rect(ctx, '#1D2B4F', 1, 0, 9, 10);
  rect(ctx, '#1D2B4F', 0, 1, 11, 8);
  rect(ctx, color, 1, 1, 9, 8);
  rect(ctx, '#1D2B4F', 4, 10, 3, 1); // tail
  rect(ctx, '#1D2B4F', 5, 11, 1, 1);
  rect(ctx, '#1D2B4F', 5, 2, 1, 4); // "!"
  rect(ctx, '#1D2B4F', 5, 7, 1, 1);
  return sprite(canvas, 5, 12);
}
