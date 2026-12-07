// config.js — every tunable number of Harbor Cup, in one place.
// Nothing here is read from the network or the clock; the match is seeded.
export const CONFIG = {
  // Logical pitch size in world units; the canvas scales to fit the window.
  PITCH_W: 1050,
  PITCH_H: 680,
  GOAL_W: 120,
  GOAL_DEPTH: 26,
  // Match length in seconds of game time.
  MATCH_SECONDS: 120,
  // Fixed simulation step (seconds). The loop accumulates real time and
  // always steps the world by exactly this amount, so a match replays
  // identically from the same seed.
  STEP: 1 / 60,
  // Seeded RNG seed for every match. Same seed, same bounces, same AI picks.
  SEED: 20261207,
  PLAYER_RADIUS: 13,
  BALL_RADIUS: 8,
  WALK_SPEED: 235,
  SPRINT_SPEED: 330,
  STAMINA_MAX: 100,
  STAMINA_DRAIN: 34,
  STAMINA_RECOVER: 17,
  SPRINT_MIN: 8,
  PASS_SPEED: 520,
  SHOT_SPEED: 760,
  BALL_FRICTION: 0.62,
  KICK_RANGE: 34,
  POSSESSION_RANGE: 26,
};

export const TEAMS = [
  {
    id: 0,
    name: 'Harbor City',
    short: 'HAR',
    kit: '#0e7490',
    kitTrim: '#f8fafc',
    shorts: '#164e63',
    skin: ['#f1c27d', '#c68642', '#8d5524', '#ffdbac'],
  },
  {
    id: 1,
    name: 'Ember Town',
    short: 'EMB',
    kit: '#c2410c',
    kitTrim: '#fef3c7',
    shorts: '#7c2d12',
    skin: ['#f1c27d', '#c68642', '#8d5524', '#ffdbac'],
  },
];

// Home-team formation slots, as fractions of the pitch (x from own goal).
// Index 0 is the goalkeeper, then defenders, midfielders, forward.
export const FORMATION = [
  { x: 0.05, y: 0.5, role: 'keeper' },
  { x: 0.28, y: 0.22, role: 'defender' },
  { x: 0.28, y: 0.78, role: 'defender' },
  { x: 0.52, y: 0.5, role: 'midfield' },
  { x: 0.72, y: 0.5, role: 'forward' },
];

export const PLAYER_NAMES = [
  ['M. Okafor', 'L. Strand', 'T. Bekker', 'R. Ansel', 'J. Vidal'],
  ['K. Duarte', 'P. Novak', 'S. Ibarra', 'D. Fontaine', 'A. Kessler'],
];
