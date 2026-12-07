// shots.js — what happens with the ball: passes that travel, shots
// that rise, tackles that win it back, and the goal line. Every kick
// is resolved here, for the human and for the AI.
import { CONFIG } from './config.js';
import { kickBall, distance, ballOutStatus } from './physics.js';
import { pushFeed, teamName } from './world.js';

function goalTarget(team, rng) {
  const gx = team === 0 ? CONFIG.PITCH_W + 10 : -10;
  const gy = CONFIG.PITCH_H / 2 + (rng() - 0.5) * (CONFIG.GOAL_W - 30);
  return { x: gx, y: gy };
}

// The best pass target: the teammate furthest up the pitch who is open
// (no opponent within 60 units of the passing lane's end).
export function bestPassTarget(world, passer) {
  const mates = world.players.filter((p) => p.team === passer.team && p !== passer && p.role !== 'keeper');
  let best = null;
  let bestScore = -Infinity;
  for (const m of mates) {
    const forward = passer.team === 0 ? m.x - passer.x : passer.x - m.x;
    const open = world.players.every(
      (o) => o.team !== passer.team || distance(o.x, o.y, m.x, m.y) > 70,
    );
    // Don't ping-pong straight back to whoever just passed to you.
    const returnPass = m === world.lastPasser ? -70 : 0;
    const score = forward * 1.4 + (open ? 120 : 0) - distance(passer.x, passer.y, m.x, m.y) * 0.25 + returnPass;
    if (score > bestScore) {
      bestScore = score;
      best = m;
    }
  }
  return best;
}

export function doPass(world, passer, targetX, targetY) {
  const { ball } = world;
  // Aim at a teammate when the click lands near one, else to the point.
  let tx = targetX;
  let ty = targetY;
  let receiver = null;
  for (const m of world.players) {
    if (m.team !== passer.team || m === passer) continue;
    if (distance(m.x, m.y, targetX, targetY) < 46) {
      receiver = m;
      tx = m.x;
      ty = m.y;
      break;
    }
  }
  // Lead the receiver slightly so the ball arrives where they run to.
  if (receiver) {
    tx += receiver.vx * 0.18;
    ty += receiver.vy * 0.18;
  }
  kickBall(ball, passer.x, passer.y, tx, ty, CONFIG.PASS_SPEED, 0);
  passer.hasBall = false;
  passer.kickCooldown = 0.35;
  world.stats.passes[passer.team]++;
  world.lastTouch = passer.team;
  world.lastPasser = passer;
  if (receiver) world.passTarget = receiver;
  pushFeed(world, `${passer.name} passes to ${receiver ? receiver.name : 'space'}`);
}

export function doShoot(world, shooter, targetX, targetY) {
  const { ball, rng } = world;
  let tx = targetX;
  let ty = targetY;
  // Space with no mouse aim shoots at the goal; a click aims the shot.
  if (targetX === null || targetX === undefined) {
    const g = goalTarget(shooter.team, rng);
    tx = g.x;
    ty = g.y;
  }
  // A shot lifts: the ball rises and the shadow stays on the turf.
  const lift = 150 + rng() * 90;
  kickBall(ball, shooter.x, shooter.y, tx, ty, CONFIG.SHOT_SPEED, lift);
  shooter.hasBall = false;
  shooter.kickCooldown = 0.5;
  world.stats.shots[shooter.team]++;
  world.lastTouch = shooter.team;
  world.lastShooter = shooter;
  world.passTarget = null;
  pushFeed(world, `${shooter.name} shoots!`);
}

// AI carriers decide here, once their decision timer runs out.
export function aiDecideKick(world, p) {
  if (!p.hasBall || p.aiDecision > 0) return;
  p.aiDecision = 0.45 + world.rng() * 0.5;
  const goalX = p.team === 0 ? CONFIG.PITCH_W : 0;
  const dGoal = distance(p.x, p.y, goalX, CONFIG.PITCH_H / 2);
  const inRange = dGoal < 330;
  const pressured = world.players.some(
    (o) => o.team !== p.team && distance(o.x, o.y, p.x, p.y) < 55,
  );
  // Defenders and midfielders build the move; only forwards and
  // midfielders in range take the shot.
  if (p.role === 'defender' && !inRange) {
    const target = bestPassTarget(world, p);
    if (target) {
      doPass(world, p, target.x, target.y);
      return;
    }
  }
  if (inRange && (pressured || world.rng() < 0.55)) {
    doShoot(world, p, null, null);
    return;
  }
  const target = bestPassTarget(world, p);
  if (target) doPass(world, p, target.x, target.y);
}

// A defender close to the carrier can win the ball; the carrier keeps
// it when the tackle is mistimed (seeded chance). Fresh possession is
// protected, so the ball does not ping-pong in a scrum.
export function tryTackles(world) {
  const carrier = world.players.find((p) => p.hasBall);
  if (!carrier || carrier.protect > 0) return;
  for (const o of world.players) {
    if (o.team === carrier.team || o.kickCooldown > 0) continue;
    // Tackle range (30) sits just outside the separation distance (24),
    // so a tackle is decided by timing, never by shoving the carrier.
    if (distance(o.x, o.y, carrier.x, carrier.y) < 30) {
      if (world.rng() < 0.3) {
        carrier.hasBall = false;
        o.hasBall = true;
        o.kickCooldown = 0.3;
        o.protect = 1.2;
        world.ball.x = o.x;
        world.ball.y = o.y;
        world.ball.vx = 0;
        world.ball.vy = 0;
        world.lastTouch = o.team;
        world.passTarget = null;
        pushFeed(world, `${o.name} wins it back!`);
      } else {
        o.kickCooldown = 0.6;
      }
      return;
    }
  }
}

// A loose ball is picked up by the first player who reaches it.
export function tryPickup(world) {
  if (world.players.some((p) => p.hasBall)) return;
  const { ball } = world;
  if (ball.z > 14) return;
  for (const p of world.players) {
    // A player who has just kicked cannot catch their own kick: their
    // cooldown keeps the ball travelling instead of bouncing straight
    // back to their feet on the next step.
    if (p.kickCooldown > 0) continue;
    if (distance(p.x, p.y, ball.x, ball.y) < CONFIG.POSSESSION_RANGE) {
      p.hasBall = true;
      p.protect = 1.0;
      ball.vx = 0;
      ball.vy = 0;
      ball.x = p.x;
      ball.y = p.y;
      world.lastTouch = p.team;
      world.passTarget = null;
      return;
    }
  }
}

// Resolve the ball leaving the pitch. Returns true when play restarts.
export function handleOutOfBounds(world) {
  const status = ballOutStatus(world.ball);
  if (!status) return false;
  const { ball } = world;
  if (status === 'goal-left') {
    registerGoal(world, 1);
    return true;
  }
  if (status === 'goal-right') {
    registerGoal(world, 0);
    return true;
  }
  // Throw-in / goal kick: the other team restarts from the touchline.
  const team = world.lastTouch === 0 ? 1 : 0;
  const x = Math.max(40, Math.min(CONFIG.PITCH_W - 40, ball.x));
  const y = ball.y < 0 ? 30 : ball.y > CONFIG.PITCH_H ? CONFIG.PITCH_H - 30 : ball.y;
  ball.x = x;
  ball.y = y;
  ball.vx = 0;
  ball.vy = 0;
  ball.z = 0;
  ball.vz = 0;
  const taker = world.players.find((p) => p.team === team && p.role === 'midfield');
  taker.x = x + (team === 0 ? -24 : 24);
  taker.y = y;
  taker.hasBall = true;
  taker.protect = 1.2;
  world.message = status.startsWith('out-left') || status.startsWith('out-right') ? 'Goal kick' : 'Throw-in';
  world.messageTime = 1.4;
  pushFeed(world, `${world.message} — ${teamName(team)}`);
  return true;
}

function registerGoal(world, scoringTeam) {
  world.score[scoringTeam]++;
  const scorer = world.lastShooter && world.lastShooter.team === scoringTeam
    ? world.lastShooter
    : world.players.find((p) => p.team === scoringTeam && p.role === 'forward');
  world.goalScorer = scorer ? scorer.name : teamName(scoringTeam);
  world.goalTeam = scoringTeam;
  world.phase = 'goal';
  world.phaseTime = 0;
  world.crowd = 1;
  world.message = `GOAL! ${teamName(scoringTeam)} ${world.score[0]}–${world.score[1]}`;
  world.messageTime = 2.6;
  pushFeed(world, `GOAL — ${world.goalScorer} scores for ${teamName(scoringTeam)}!`);
}
