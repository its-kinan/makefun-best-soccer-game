// physics.js — ball and player movement: friction, kicks, bounces,
// goal-line crossing and the out-of-bounds rules. Pure functions over
// the world state; no rendering, no input.
import { CONFIG } from './config.js';

export function makeBall() {
  return {
    x: CONFIG.PITCH_W / 2,
    y: CONFIG.PITCH_H / 2,
    vx: 0,
    vy: 0,
    // z is the ball's height above the turf; a shot lifts it and the
    // renderer draws the shadow on the ground, so a shot visibly rises.
    z: 0,
    vz: 0,
    spin: 0,
  };
}

export function kickBall(ball, fromX, fromY, targetX, targetY, speed, lift) {
  const dx = targetX - fromX;
  const dy = targetY - fromY;
  const len = Math.hypot(dx, dy) || 1;
  ball.vx = (dx / len) * speed;
  ball.vy = (dy / len) * speed;
  ball.vz = lift;
  ball.spin = (dx / len) * 6;
}

export function stepBall(ball, dt) {
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;
  if (ball.z > 0) ball.vz -= 520 * dt;
  if (ball.z <= 0) {
    ball.z = 0;
    ball.vz = 0;
  }
  const drag = Math.exp(-CONFIG.BALL_FRICTION * dt);
  ball.vx *= drag;
  ball.vy *= drag;
  if (Math.abs(ball.vx) < 2) ball.vx = 0;
  if (Math.abs(ball.vy) < 2) ball.vy = 0;
}

export function clampPlayerToPitch(p, margin) {
  const m = margin ?? CONFIG.PLAYER_RADIUS;
  if (p.x < m) p.x = m;
  if (p.x > CONFIG.PITCH_W - m) p.x = CONFIG.PITCH_W - m;
  if (p.y < m) p.y = m;
  if (p.y > CONFIG.PITCH_H - m) p.y = CONFIG.PITCH_H - m;
}

// Soft separation so players never stack on top of each other.
export function separatePlayers(players) {
  for (let i = 0; i < players.length; i++) {
    for (let j = i + 1; j < players.length; j++) {
      const a = players[i];
      const b = players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = CONFIG.PLAYER_RADIUS * 2 - 2;
      if (d > 0 && d < min) {
        const push = (min - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }
}

// Returns 'left' | 'right' when the ball fully crosses a goal line inside
// the goal mouth, 'out-left' | 'out-right' | 'out-top' | 'out-bottom'
// when it leaves the pitch elsewhere, else null.
export function ballOutStatus(ball) {
  const gy0 = CONFIG.PITCH_H / 2 - CONFIG.GOAL_W / 2;
  const gy1 = CONFIG.PITCH_H / 2 + CONFIG.GOAL_W / 2;
  const inMouth = ball.y > gy0 && ball.y < gy1;
  if (ball.x < -CONFIG.GOAL_DEPTH) return inMouth ? 'goal-left' : 'out-left';
  if (ball.x > CONFIG.PITCH_W + CONFIG.GOAL_DEPTH) return inMouth ? 'goal-right' : 'out-right';
  if (ball.y < -CONFIG.BALL_RADIUS) return 'out-top';
  if (ball.y > CONFIG.PITCH_H + CONFIG.BALL_RADIUS) return 'out-bottom';
  return null;
}

export function distance(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}
