// world.js — the match state: teams, players, possession, the clock,
// and the phase machine (kickoff -> play -> goal -> kickoff -> fulltime).
// The world is plain data; ai.js decides movement, physics.js moves the
// ball, shots.js resolves kicks. Nothing here touches the DOM.
import { CONFIG, FORMATION, PLAYER_NAMES, TEAMS } from './config.js';
import { createRng } from './rng.js';
import { makeBall } from './physics.js';

export function makePlayer(teamId, index, x, y) {
  return {
    team: teamId,
    index,
    name: PLAYER_NAMES[teamId][index],
    role: FORMATION[index].role,
    homeX: x,
    homeY: y,
    x,
    y,
    vx: 0,
    vy: 0,
    stamina: CONFIG.STAMINA_MAX,
    sprinting: false,
    hasBall: false,
    // Seconds during which tackles cannot take the ball from this player
    // (fresh possession after kickoff, a steal or a received pass).
    protect: 0,
    facing: teamId === 0 ? 0 : Math.PI,
    kickCooldown: 0,
  };
}

export function makeWorld() {
  const rng = createRng(CONFIG.SEED);
  const players = [];
  for (let t = 0; t < 2; t++) {
    for (let i = 0; i < 5; i++) {
      const f = FORMATION[i];
      const x = t === 0 ? f.x * CONFIG.PITCH_W : CONFIG.PITCH_W - f.x * CONFIG.PITCH_W;
      const y = f.y * CONFIG.PITCH_H;
      players.push(makePlayer(t, i, x, y));
    }
  }
  return {
    rng,
    players,
    ball: makeBall(),
    // 'kickoff' | 'play' | 'goal' | 'fulltime'
    phase: 'kickoff',
    phaseTime: 0,
    timeLeft: CONFIG.MATCH_SECONDS,
    score: [0, 0],
    // Which team kicks off next (0 = Harbor City, 1 = Ember Town).
    kickoffTeam: 0,
    // Last team to touch the ball, for throw-ins.
    lastTouch: 0,
    goalScorer: null,
    goalTeam: null,
    // Crowd excitement 0..1, decays over time, spikes on a goal.
    crowd: 0.35,
    // Counts of completed passes / shots, for the end screen.
    stats: { passes: [0, 0], shots: [0, 0], possession: [0, 0] },
    // One-line feed of match events, newest first.
    feed: ['Kickoff — Harbor City vs Ember Town'],
    message: '',
    messageTime: 0,
  };
}

export function resetPositions(world, kickoffTeam) {
  const { players } = world;
  for (const p of players) {
    const f = FORMATION[p.index];
    p.x = p.team === 0 ? f.x * CONFIG.PITCH_W : CONFIG.PITCH_W - f.x * CONFIG.PITCH_W;
    p.y = f.y * CONFIG.PITCH_H;
    p.vx = 0;
    p.vy = 0;
    p.hasBall = false;
  }
  // The kicking team's forward takes the ball at the centre spot.
  const forward = players.find((p) => p.team === kickoffTeam && p.role === 'forward');
  forward.x = CONFIG.PITCH_W / 2 - (kickoffTeam === 0 ? 18 : -18);
  forward.y = CONFIG.PITCH_H / 2;
  forward.hasBall = true;
  // Everyone else stays outside the centre circle, so kickoff is not a
  // scrum: no opponent starts inside tackling range of the taker.
  const cx = CONFIG.PITCH_W / 2;
  const cy = CONFIG.PITCH_H / 2;
  for (const p of players) {
    if (p === forward) continue;
    const dx = p.x - cx;
    const dy = p.y - cy;
    const d = Math.hypot(dx, dy);
    if (d < 120 && d > 0) {
      p.x = cx + (dx / d) * 120;
      p.y = cy + (dy / d) * 120;
    }
    p.protect = 0;
  }
  // The taker gets a long shield so the human can make the first move
  // instead of losing kickoff to the nearest presser.
  forward.protect = 2.5;
  world.ball.x = forward.x;
  world.ball.y = forward.y;
  world.ball.vx = 0;
  world.ball.vy = 0;
  world.ball.z = 0;
  world.ball.vz = 0;
}

export function startKickoff(world, team) {
  world.kickoffTeam = team;
  resetPositions(world, team);
  world.phase = 'kickoff';
  world.phaseTime = 0;
  world.message = team === 0 ? 'Harbor City kick off' : 'Ember Town kick off';
  world.messageTime = 1.6;
}

export function pushFeed(world, text) {
  world.feed.unshift(text);
  if (world.feed.length > 5) world.feed.length = 5;
}

export function teamName(teamId) {
  return TEAMS[teamId].name;
}

export function formatClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${r < 10 ? '0' : ''}${r}`;
}

// A deterministic wobble for the crowd, so the stands never look frozen.
// Pure function of time: the render loop must never consume the match RNG.
export function crowdWave(t) {
  return 0.5 + 0.5 * Math.sin(t * 1.7);
}
