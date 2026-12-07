// ai.js — movement brains for everyone except the human-controlled
// player: pressing, marking, holding formation, goalkeeping, and the
// pass/shoot choices of the AI teams. Stamina lives here too: sprinting
// drains it, jogging restores it, and an empty tank cannot sprint.
import { CONFIG } from './config.js';
import { distance } from './physics.js';

function moveToward(p, tx, ty, speed, dt) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 2) {
    p.vx = 0;
    p.vy = 0;
    return;
  }
  p.vx = (dx / d) * speed;
  p.vy = (dy / d) * speed;
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  p.facing = Math.atan2(dy, dx);
}

function attackGoalX(team) {
  return team === 0 ? CONFIG.PITCH_W : 0;
}

function defendGoalX(team) {
  return team === 0 ? 0 : CONFIG.PITCH_W;
}

// Where a player should stand when their team does NOT have the ball:
// between their home slot and the ball, biased toward their own goal.
function defensiveAnchor(p, ball) {
  const gx = defendGoalX(p.team);
  const homeBias = 0.55;
  const x = p.homeX * homeBias + (gx + (ball.x - gx) * 0.45) * (1 - homeBias);
  const y = p.homeY * 0.6 + ball.y * 0.4;
  return { x, y };
}

// Where a player should stand when their team HAS the ball: spread out
// up the pitch so a pass has somewhere to go.
function attackingAnchor(p, ball) {
  const push = p.team === 0 ? 90 : -90;
  const x = p.homeX + push * (p.index / 4);
  const y = p.homeY * 0.7 + ball.y * 0.3;
  return { x, y };
}

export function stepAi(world, dt, controlled) {
  const { ball, players, rng } = world;
  const ballCarrier = players.find((p) => p.hasBall);
  const carrierTeam = ballCarrier ? ballCarrier.team : -1;

  for (const p of players) {
    if (p === controlled) continue;
    if (p.kickCooldown > 0) p.kickCooldown -= dt;

    if (p.role === 'keeper') {
      stepKeeper(world, p, dt);
      continue;
    }

    if (ballCarrier === p) {
      stepCarrier(world, p, dt);
      continue;
    }

    if (carrierTeam === p.team) {
      const a = attackingAnchor(p, ball);
      moveToward(p, a.x, a.y, CONFIG.WALK_SPEED * 0.55, dt);
    } else if (carrierTeam >= 0) {
      // Press: the two nearest outfielders chase, the rest hold shape.
      const d = distance(p.x, p.y, ball.x, ball.y);
      const mates = players.filter((q) => q.team === p.team && q.role !== 'keeper' && q !== controlled);
      mates.sort((a, b) => distance(a.x, a.y, ball.x, ball.y) - distance(b.x, b.y, ball.x, ball.y));
      if (mates[0] === p || mates[1] === p) {
        // The nearest presser sprints; the second closes at a jog, so the
        // press is one hunter plus support, not a two-man swarm.
        // Each presser runs at its own stop point short of the ball — the
        // second takes an angled position — so two pressers never stack
        // on the same spot and shove the carrier along by separation.
        const rank = mates[0] === p ? 0 : 1;
        const dx = ball.x - p.x;
        const dy = ball.y - p.y;
        const dl = Math.hypot(dx, dy) || 1;
        const nx = dx / dl;
        const ny = dy / dl;
        let tx = ball.x - nx * 28;
        let ty = ball.y - ny * 28;
        if (rank === 1) {
          tx += -ny * 55;
          ty += nx * 55;
        }
        const dt2 = distance(p.x, p.y, tx, ty);
        if (dt2 < 8) {
          p.vx = 0;
          p.vy = 0;
          p.facing = Math.atan2(ball.y - p.y, ball.x - p.x);
          continue;
        }
        const speed = rank === 0
          ? (d < 120 ? CONFIG.SPRINT_SPEED * 0.82 : CONFIG.WALK_SPEED)
          : CONFIG.WALK_SPEED * 0.72;
        moveToward(p, tx, ty, speed, dt);
      } else {
        const a = defensiveAnchor(p, ball);
        moveToward(p, a.x, a.y, CONFIG.WALK_SPEED * 0.55, dt);
      }
    } else {
      // Loose ball: nearest player of each team runs for it.
      const mates = players.filter((q) => q.team === p.team && q.role !== 'keeper' && q !== controlled);
      mates.sort((a, b) => distance(a.x, a.y, ball.x, ball.y) - distance(b.x, b.y, ball.x, ball.y));
      if (mates[0] === p) {
        moveToward(p, ball.x, ball.y, CONFIG.SPRINT_SPEED * 0.8, dt);
      } else {
        const a = defensiveAnchor(p, ball);
        moveToward(p, a.x, a.y, CONFIG.WALK_SPEED * 0.5, dt);
      }
    }
  }
}

function stepKeeper(world, p, dt) {
  const { ball } = world;
  const gx = defendGoalX(p.team);
  const inX = p.team === 0 ? gx + 34 : gx - 34;
  // Track the ball along the goal line, but stay near the mouth.
  const gy = CONFIG.PITCH_H / 2 + (ball.y - CONFIG.PITCH_H / 2) * 0.55;
  const cy = Math.max(CONFIG.PITCH_H / 2 - 70, Math.min(CONFIG.PITCH_H / 2 + 70, gy));
  // Rush out when the ball comes close and slow — but stop outside
  // tackling range, so the keeper jockeys instead of shoving the carrier.
  const d = distance(p.x, p.y, ball.x, ball.y);
  if (d < 150 && Math.abs(ball.vx) < 260) {
    if (d < 26) {
      p.vx = 0;
      p.vy = 0;
      p.facing = Math.atan2(ball.y - p.y, ball.x - p.x);
    } else {
      moveToward(p, ball.x, ball.y, CONFIG.WALK_SPEED * 0.9, dt);
    }
  } else {
    moveToward(p, inX, cy, CONFIG.WALK_SPEED * 0.8, dt);
  }
}

function stepCarrier(world, p, dt) {
  const { ball, rng } = world;
  const goalX = attackGoalX(p.team);
  const goalY = CONFIG.PITCH_H / 2;
  const dGoal = distance(p.x, p.y, goalX, goalY);
  // Dribble up the pitch, veering toward the goal as it gets close.
  const dirX = p.team === 0 ? 1 : -1;
  const tx = p.x + dirX * 60 + (goalX - p.x) * 0.25;
  const ty = p.y + (goalY - p.y) * 0.35;
  const speed = dGoal < 260 ? CONFIG.WALK_SPEED * 0.85 : CONFIG.WALK_SPEED * 0.7;
  moveToward(p, tx, ty, speed, dt);
  // The AI decides to shoot or pass from here; shots.js executes it.
  // A pressured carrier decides fast, so it passes out of trouble
  // instead of dribbling into a tackle.
  const pressured = world.players.some(
    (o) => o.team !== p.team && distance(o.x, o.y, p.x, p.y) < 60,
  );
  if (pressured && (p.aiDecision === undefined || p.aiDecision > 0.2)) {
    p.aiDecision = 0.15;
  }
  if (p.aiDecision === undefined || p.aiDecision <= 0) {
    p.aiDecision = 0.45 + rng() * 0.5;
  }
  p.aiDecision -= dt;
}

// Pick the controlled player: the outfield teammate nearest the ball.
// Called when possession changes and after every pass.
export function pickControlled(world, team) {
  const { ball, players } = world;
  let best = null;
  let bestD = Infinity;
  for (const p of players) {
    if (p.team !== team || p.role === 'keeper') continue;
    const d = distance(p.x, p.y, ball.x, ball.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best ?? players.find((p) => p.team === team && p.role === 'forward');
}

// Sprint costs stamina; jogging restores it. Returns the speed the player
// actually gets this step.
export function applyStamina(p, wantSprint, dt) {
  const canSprint = wantSprint && p.stamina > CONFIG.SPRINT_MIN;
  p.sprinting = canSprint;
  if (canSprint) {
    p.stamina = Math.max(0, p.stamina - CONFIG.STAMINA_DRAIN * dt);
    return CONFIG.SPRINT_SPEED;
  }
  p.stamina = Math.min(CONFIG.STAMINA_MAX, p.stamina + CONFIG.STAMINA_RECOVER * dt);
  return CONFIG.WALK_SPEED;
}
