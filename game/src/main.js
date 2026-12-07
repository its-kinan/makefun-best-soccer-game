// main.js — the match loop: fixed-step simulation, input wiring, phase
// machine, and the debug handle the play-tests use (window.__soccer).
// The loop never reads the wall clock for game state: it accumulates
// real elapsed time and steps the world by CONFIG.STEP, so the match
// itself is deterministic from its seed.
import { CONFIG } from './config.js';
import { createInput } from './input.js';
import { makeWorld, startKickoff, pushFeed, teamName } from './world.js';
import { stepBall, clampPlayerToPitch, separatePlayers } from './physics.js';
import { stepAi, pickControlled, applyStamina } from './ai.js';
import { doPass, doShoot, aiDecideKick, tryTackles, tryPickup, handleOutOfBounds } from './shots.js';
import { createRenderer } from './render.js';
import { createAudio } from './audio.js';

const canvas = document.getElementById('pitch');
const input = createInput(canvas);
const renderer = createRenderer(canvas);
const audio = createAudio();

let world = makeWorld();
let controlled = pickControlled(world, 0);
let elapsed = 0;
let lastNow = 0;
let accumulator = 0;
let goalWhistled = false;

startKickoff(world, 0);
audio.whistle(1);

function step(dt) {
  elapsed += dt;
  world.phaseTime += dt;
  if (world.messageTime > 0) world.messageTime -= dt;
  world.crowd = Math.max(0.3, world.crowd - dt * 0.12);

  if (world.phase === 'fulltime') {
    if (input.consumeRestart()) restartMatch();
    return;
  }

  if (world.phase === 'goal') {
    if (world.phaseTime > 2.6) {
      startKickoff(world, world.goalTeam === 0 ? 1 : 0);
      goalWhistled = false;
    }
    return;
  }

  // The clock runs only while the ball is in play.
  if (world.phase === 'play' || world.phase === 'kickoff') {
    world.timeLeft -= dt;
    if (world.timeLeft <= 0) {
      world.timeLeft = 0;
      world.phase = 'fulltime';
      world.phaseTime = 0;
      audio.whistle(3);
      pushFeed(world, `Full time — ${teamName(0)} ${world.score[0]}–${world.score[1]} ${teamName(1)}`);
      return;
    }
  }

  if (world.phase === 'kickoff' && world.phaseTime > 0.9) {
    world.phase = 'play';
  }

  // --- human control -------------------------------------------------
  const carrier = world.players.find((p) => p.hasBall);
  if (carrier && carrier.team === 0 && carrier !== controlled && carrier.role !== 'keeper') {
    controlled = carrier;
  }
  if (!controlled || controlled.team !== 0) controlled = pickControlled(world, 0);

  let mx = 0;
  let my = 0;
  if (input.up) my -= 1;
  if (input.down) my += 1;
  if (input.left) mx -= 1;
  if (input.right) mx += 1;
  const moving = mx !== 0 || my !== 0;
  if (moving) {
    const len = Math.hypot(mx, my);
    mx /= len;
    my /= len;
    const speed = applyStamina(controlled, input.sprint, dt);
    controlled.x += mx * speed * dt;
    controlled.y += my * speed * dt;
    controlled.facing = Math.atan2(my, mx);
    controlled.vx = mx * speed;
    controlled.vy = my * speed;
  } else {
    applyStamina(controlled, false, dt);
    controlled.vx = 0;
    controlled.vy = 0;
  }
  clampPlayerToPitch(controlled, CONFIG.PLAYER_RADIUS);

  // Aim follows the mouse, in world coordinates.
  const v = renderer.view();
  input.aimX = (input.mouseX - v.ox) / v.scale;
  input.aimY = (input.mouseY - v.oy) / v.scale;

  // Pass on click, shoot on Space — only when the controlled player
  // actually has the ball.
  if (controlled.hasBall) {
    if (input.consumePass()) {
      audio.kick(0.5);
      doPass(world, controlled, input.aimX, input.aimY);
    } else if (input.consumeShoot()) {
      audio.kick(1);
      const aimed = input.mouseInside;
      doShoot(world, controlled, aimed ? input.aimX : null, aimed ? input.aimY : null);
    }
  } else {
    input.consumePass();
    input.consumeShoot();
  }

  // --- AI ------------------------------------------------------------
  stepAi(world, dt, controlled);
  for (const p of world.players) {
    if (p !== controlled && p.hasBall) aiDecideKick(world, p);
    if (p.kickCooldown > 0) p.kickCooldown -= dt;
    if (p.protect > 0) p.protect -= dt;
  }

  // --- ball ----------------------------------------------------------
  const ballCarrier = world.players.find((p) => p.hasBall);
  if (ballCarrier) {
    world.ball.x = ballCarrier.x;
    world.ball.y = ballCarrier.y;
    world.ball.vx = 0;
    world.ball.vy = 0;
    world.ball.z = 0;
    world.ball.vz = 0;
    if (ballCarrier.team === 0) world.stats.possession[0] += dt;
    else world.stats.possession[1] += dt;
  } else {
    stepBall(world.ball, dt);
    tryPickup(world);
  }
  tryTackles(world);
  separatePlayers(world.players);
  for (const p of world.players) clampPlayerToPitch(p, CONFIG.PLAYER_RADIUS);

  // Goal or out of bounds.
  const before = world.phase;
  if (handleOutOfBounds(world) && world.phase === 'goal' && !goalWhistled) {
    audio.goalCheer();
    audio.whistle(1);
    goalWhistled = true;
  }
  if (before === 'goal') return;

  if (input.consumeRestart()) restartMatch();
}

function restartMatch() {
  world = makeWorld();
  controlled = pickControlled(world, 0);
  elapsed = 0;
  goalWhistled = false;
  startKickoff(world, 0);
  audio.whistle(1);
  pushFeed(world, 'A new match kicks off');
}

function frame(now) {
  if (!lastNow) lastNow = now;
  let delta = (now - lastNow) / 1000;
  lastNow = now;
  if (delta > 0.25) delta = 0.25;
  accumulator += delta;
  let steps = 0;
  while (accumulator >= CONFIG.STEP && steps < 5) {
    step(CONFIG.STEP);
    accumulator -= CONFIG.STEP;
    steps++;
  }
  if (steps === 5) accumulator = 0;
  renderer.draw(world, controlled, input, elapsed);
  requestAnimationFrame(frame);
}

// Click anywhere on the full-time screen to play again.
canvas.addEventListener('mousedown', () => {
  audio.unlock();
  if (world.phase === 'fulltime') restartMatch();
});
window.addEventListener('keydown', () => audio.unlock(), { once: true });

requestAnimationFrame(frame);

// Debug handle for automated play-tests: read-only state plus two
// harmless test helpers. It never changes how the match plays.
window.__soccer = {
  get world() {
    return world;
  },
  get controlled() {
    return controlled;
  },
  get phase() {
    return world.phase;
  },
  get score() {
    return world.score.slice();
  },
  get timeLeft() {
    return world.timeLeft;
  },
  setTimeLeft(s) {
    world.timeLeft = s;
  },
  restart: restartMatch,
};
