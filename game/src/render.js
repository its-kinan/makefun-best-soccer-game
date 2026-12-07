// render.js — everything the eye sees: the stands and crowd, the
// striped pitch with its marked areas, both goals, the two kits, the
// ball (with its shadow, so a rising shot reads), and the scoreboard
// with the clock. Pure drawing from the world state; no game logic.
import { CONFIG, TEAMS } from './config.js';
import { formatClock, crowdWave } from './world.js';

const VIEW_W = 1280;
const VIEW_H = 720;
const HUD_H = 62;
const MARGIN = 46;

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function view() {
    const scale = Math.min(
      (VIEW_W - MARGIN * 2) / CONFIG.PITCH_W,
      (VIEW_H - HUD_H - MARGIN * 2) / CONFIG.PITCH_H,
    );
    const ox = (VIEW_W - CONFIG.PITCH_W * scale) / 2;
    const oy = HUD_H + (VIEW_H - HUD_H - CONFIG.PITCH_H * scale) / 2;
    return { scale, ox, oy };
  }

  function toScreen(v, x, y) {
    return { x: v.ox + x * v.scale, y: v.oy + y * v.scale };
  }

  function drawCrowd(v, world, t) {
    // Stands: a dark band around the pitch filled with seated dots.
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, HUD_H, VIEW_W, VIEW_H - HUD_H);
    const wave = crowdWave(t);
    const excitement = 0.35 + world.crowd * 0.65;
    const step = 13;
    for (let y = HUD_H + 8; y < VIEW_H - 8; y += step) {
      for (let x = 8; x < VIEW_W - 8; x += step) {
        // Keep the pitch itself clear.
        const wx = (x - v.ox) / v.scale;
        const wy = (y - v.oy) / v.scale;
        if (wx > -14 && wx < CONFIG.PITCH_W + 14 && wy > -14 && wy < CONFIG.PITCH_H + 14) continue;
        const n = Math.sin(x * 0.37 + y * 0.53) * 0.5 + 0.5;
        const bounce = Math.sin(t * 6 + x * 0.11 + y * 0.07) * excitement * 2.2;
        const r = 3.1 + n * 1.4;
        // Muted, shirt-like colours: a crowd, not confetti.
        const hue = Math.floor(n * 360);
        ctx.fillStyle = `hsl(${hue} 32% ${26 + n * 16}%)`;
        ctx.beginPath();
        ctx.arc(x, y - Math.abs(bounce) * (0.4 + wave * 0.6), r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // Advertising boards between the stands and the pitch.
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(v.ox - 16, v.oy - 16, CONFIG.PITCH_W * v.scale + 32, 10);
    ctx.fillRect(v.ox - 16, v.oy + CONFIG.PITCH_H * v.scale + 6, CONFIG.PITCH_W * v.scale + 32, 10);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('HARBOR CUP  ·  MAKE.FUN  ·  HARBOR CUP  ·  MAKE.FUN', VIEW_W / 2, v.oy - 5);
  }

  function drawPitch(v) {
    const x0 = v.ox;
    const y0 = v.oy;
    const w = CONFIG.PITCH_W * v.scale;
    const h = CONFIG.PITCH_H * v.scale;
    // Mow stripes.
    const stripes = 12;
    for (let i = 0; i < stripes; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#3f9e4d' : '#378f45';
      ctx.fillRect(x0 + (w / stripes) * i, y0, w / stripes + 1, h);
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 2;
    ctx.strokeRect(x0, y0, w, h);
    // Halfway line and centre circle.
    ctx.beginPath();
    ctx.moveTo(x0 + w / 2, y0);
    ctx.lineTo(x0 + w / 2, y0 + h);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x0 + w / 2, y0 + h / 2, 62 * v.scale, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x0 + w / 2, y0 + h / 2, 3, 0, Math.PI * 2);
    ctx.fill();
    // Penalty boxes, six-yard boxes, penalty spots, corner arcs.
    for (const side of [0, 1]) {
      const gx = side === 0 ? x0 : x0 + w;
      const dir = side === 0 ? 1 : -1;
      const boxW = 130 * v.scale;
      const boxH = 300 * v.scale;
      const sixW = 52 * v.scale;
      const sixH = 170 * v.scale;
      ctx.strokeRect(side === 0 ? gx : gx - boxW, y0 + (h - boxH) / 2, boxW, boxH);
      ctx.strokeRect(side === 0 ? gx : gx - sixW, y0 + (h - sixH) / 2, sixW, sixH);
      ctx.beginPath();
      ctx.arc(gx + dir * 92 * v.scale, y0 + h / 2, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(gx + dir * 130 * v.scale, y0 + h / 2, 58 * v.scale, side === 0 ? -0.9 : Math.PI - 0.9, side === 0 ? 0.9 : Math.PI + 0.9);
      ctx.stroke();
      // Corner arcs.
      const cy = side === 0 ? y0 : y0;
      ctx.beginPath();
      ctx.arc(gx, y0, 12 * v.scale, side === 0 ? 0 : Math.PI / 2, side === 0 ? Math.PI / 2 : Math.PI);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(gx, y0 + h, 12 * v.scale, side === 0 ? -Math.PI / 2 : Math.PI, side === 0 ? 0 : Math.PI * 1.5);
      ctx.stroke();
    }
  }

  function drawGoal(v, side) {
    const y0 = v.oy + (CONFIG.PITCH_H / 2 - CONFIG.GOAL_W / 2) * v.scale;
    const gh = CONFIG.GOAL_W * v.scale;
    const gd = CONFIG.GOAL_DEPTH * v.scale;
    const gx = side === 0 ? v.ox : v.ox + CONFIG.PITCH_W * v.scale;
    // Net.
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    if (side === 0) ctx.fillRect(gx - gd, y0, gd, gh);
    else ctx.fillRect(gx, y0, gd, gh);
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 5; i++) {
      const yy = y0 + (gh / 5) * i;
      ctx.beginPath();
      ctx.moveTo(side === 0 ? gx - gd : gx, yy);
      ctx.lineTo(side === 0 ? gx : gx + gd, yy);
      ctx.stroke();
    }
    // Posts and crossbar.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(gx, y0);
    ctx.lineTo(gx - (side === 0 ? gd : -gd), y0);
    ctx.lineTo(gx - (side === 0 ? gd : -gd), y0 + gh);
    ctx.lineTo(gx, y0 + gh);
    ctx.stroke();
  }

  function drawPlayer(v, p, controlled, t) {
    const s = toScreen(v, p.x, p.y);
    const r = CONFIG.PLAYER_RADIUS * v.scale;
    const team = TEAMS[p.team];
    // Controlled-player ring + arrow.
    if (p === controlled) {
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(s.x, s.y, r + 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#facc15';
      const ay = s.y - r - 16 + Math.sin(t * 5) * 3;
      ctx.beginPath();
      ctx.moveTo(s.x, ay + 8);
      ctx.lineTo(s.x - 6, ay - 2);
      ctx.lineTo(s.x + 6, ay - 2);
      ctx.closePath();
      ctx.fill();
    }
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(s.x + 2, s.y + r * 0.7, r * 0.9, r * 0.35, 0, 0, Math.PI * 2);
    ctx.fill();
    // Body: kit circle with trim ring and number.
    ctx.fillStyle = team.kit;
    ctx.beginPath();
    ctx.arc(s.x, s.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = team.kitTrim;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(s.x, s.y, r - 1, 0, Math.PI * 2);
    ctx.stroke();
    // Facing tick.
    ctx.strokeStyle = team.kitTrim;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(s.x, s.y);
    ctx.lineTo(s.x + Math.cos(p.facing) * r, s.y + Math.sin(p.facing) * r);
    ctx.stroke();
    // Shirt number.
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold ${Math.max(9, r * 0.95)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(p.index + 1), s.x, s.y + 0.5);
    // Stamina bar under the controlled player.
    if (p === controlled) {
      const bw = 44;
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(s.x - bw / 2, s.y + r + 7, bw, 5);
      ctx.fillStyle = p.stamina > 30 ? '#4ade80' : '#f87171';
      ctx.fillRect(s.x - bw / 2, s.y + r + 7, bw * (p.stamina / 100), 5);
    }
    // Name tag for the controlled player.
    if (p === controlled) {
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      const label = `${p.name}  ·  ${team.short}`;
      ctx.font = '11px system-ui, sans-serif';
      const tw = ctx.measureText(label).width;
      ctx.fillRect(s.x - tw / 2 - 5, s.y - r - 30, tw + 10, 15);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(label, s.x, s.y - r - 22);
    }
  }

  function drawBall(v, ball) {
    const s = toScreen(v, ball.x, ball.y);
    const r = CONFIG.BALL_RADIUS * v.scale;
    const speed = Math.hypot(ball.vx, ball.vy);
    // Motion trail when the ball is travelling fast.
    if (speed > 260) {
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = r * 0.7;
      ctx.beginPath();
      ctx.moveTo(s.x - (ball.vx / speed) * 26, s.y - (ball.vy / speed) * 26);
      ctx.lineTo(s.x, s.y);
      ctx.stroke();
    }
    // Shadow stays on the turf; the ball lifts above it when shot.
    const lift = ball.z * v.scale * 0.55;
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(s.x, s.y + r * 0.5, r * (1 - Math.min(0.4, ball.z / 300)), r * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();
    const by = s.y - lift;
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(s.x, by, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(s.x, by, r, 0, Math.PI * 2);
    ctx.stroke();
    // Pentagon patch, spinning with the ball.
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    const a0 = ball.spin;
    for (let i = 0; i < 5; i++) {
      const a = a0 + (i / 5) * Math.PI * 2;
      const px = s.x + Math.cos(a) * r * 0.45;
      const py = by + Math.sin(a) * r * 0.45;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  }

  function drawAim(v, world, controlled, input) {
    if (!controlled || !controlled.hasBall || !input.mouseInside) return;
    const s = toScreen(v, input.aimX, input.aimY);
    ctx.strokeStyle = 'rgba(250,204,21,0.85)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.moveTo(v.ox + controlled.x * v.scale, v.oy + controlled.y * v.scale);
    ctx.lineTo(s.x, s.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(250,204,21,0.9)';
    ctx.beginPath();
    ctx.arc(s.x, s.y, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawHud(world, controlled) {
    // Top bar.
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, VIEW_W, HUD_H);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(0, HUD_H - 3, VIEW_W, 3);
    // Scoreboard, centred.
    const cx = VIEW_W / 2;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    const score = `${TEAMS[0].short}  ${world.score[0]}  –  ${world.score[1]}  ${TEAMS[1].short}`;
    ctx.fillText(score, cx, 24);
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillStyle = '#facc15';
    const clock = world.phase === 'fulltime' ? 'FULL TIME' : formatClock(world.timeLeft);
    ctx.fillText(clock, cx, 48);
    // Team chips on the sides.
    for (const side of [0, 1]) {
      const team = TEAMS[side];
      const x = side === 0 ? 24 : VIEW_W - 24;
      ctx.textAlign = side === 0 ? 'left' : 'right';
      ctx.fillStyle = team.kit;
      ctx.beginPath();
      ctx.arc(side === 0 ? x + 10 : x - 10, 24, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 15px system-ui, sans-serif';
      ctx.fillText(team.name, side === 0 ? x + 30 : x - 30, 24);
      ctx.font = '12px system-ui, sans-serif';
      ctx.fillStyle = '#94a3b8';
      ctx.fillText(
        `Shots ${world.stats.shots[side]}   Passes ${world.stats.passes[side]}`,
        side === 0 ? x + 30 : x - 30,
        46,
      );
    }
    // Stamina + controls, bottom left, on a dark strip so the text
    // stays readable over the crowd.
    ctx.fillStyle = 'rgba(2,6,23,0.78)';
    ctx.fillRect(0, VIEW_H - 30, VIEW_W, 30);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '13px system-ui, sans-serif';
    const ctrl = controlled ? controlled.name : '';
    ctx.fillText(`You: ${ctrl}   •   WASD move   •   Shift sprint   •   Click pass   •   Space shoot   •   R restart`, 14, VIEW_H - 14);
    if (controlled) {
      ctx.fillStyle = '#94a3b8';
      ctx.fillText('Stamina', VIEW_W - 210, VIEW_H - 14);
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.fillRect(VIEW_W - 150, VIEW_H - 22, 130, 8);
      ctx.fillStyle = controlled.stamina > 30 ? '#4ade80' : '#f87171';
      ctx.fillRect(VIEW_W - 150, VIEW_H - 22, 130 * (controlled.stamina / 100), 8);
    }
  }

  function drawBanner(world) {
    if (world.phase === 'goal') {
      const a = Math.min(1, world.phaseTime * 4);
      ctx.fillStyle = `rgba(15,23,42,${0.55 * a})`;
      ctx.fillRect(0, HUD_H, VIEW_W, VIEW_H - HUD_H);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#facc15';
      ctx.font = 'bold 84px system-ui, sans-serif';
      ctx.fillText('GOAL!', VIEW_W / 2, VIEW_H / 2 - 30);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 26px system-ui, sans-serif';
      ctx.fillText(`${world.goalScorer}  •  ${TEAMS[0].short} ${world.score[0]} – ${world.score[1]} ${TEAMS[1].short}`, VIEW_W / 2, VIEW_H / 2 + 40);
    } else if (world.phase === 'kickoff' && world.messageTime > 0) {
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(15,23,42,0.72)';
      const label = world.message;
      ctx.font = 'bold 24px system-ui, sans-serif';
      const tw = ctx.measureText(label).width;
      ctx.fillRect(VIEW_W / 2 - tw / 2 - 18, VIEW_H / 2 - 62, tw + 36, 44);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(label, VIEW_W / 2, VIEW_H / 2 - 40);
    }
  }

  function drawFullTime(world) {
    ctx.fillStyle = 'rgba(2,6,23,0.82)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    const [a, b] = world.score;
    const result = a > b ? `${TEAMS[0].name} win the Harbor Cup!` : b > a ? `${TEAMS[1].name} win the Harbor Cup!` : 'A Harbor Cup draw — honours shared!';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 54px system-ui, sans-serif';
    ctx.fillText('FULL TIME', VIEW_W / 2, 190);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillText(`${TEAMS[0].short}  ${a}  –  ${b}  ${TEAMS[1].short}`, VIEW_W / 2, 270);
    ctx.font = '24px system-ui, sans-serif';
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText(result, VIEW_W / 2, 320);
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(
      `Shots  ${world.stats.shots[0]} – ${world.stats.shots[1]}      Passes  ${world.stats.passes[0]} – ${world.stats.passes[1]}`,
      VIEW_W / 2,
      380,
    );
    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText('Press R or click to play again', VIEW_W / 2, 450);
  }

  function drawFeed(world) {
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.font = '12px system-ui, sans-serif';
    world.feed.forEach((line, i) => {
      ctx.fillStyle = `rgba(2,6,23,${0.62 - i * 0.1})`;
      const w = ctx.measureText(line).width;
      ctx.fillRect(12, VIEW_H - 96 - i * 20, w + 14, 17);
      ctx.fillStyle = i === 0 ? '#ffffff' : '#cbd5e1';
      ctx.fillText(line, 19, VIEW_H - 83 - i * 20);
    });
  }

  function draw(world, controlled, input, t) {
    canvas.width = VIEW_W;
    canvas.height = VIEW_H;
    const v = view();
    drawCrowd(v, world, t);
    drawPitch(v);
    drawGoal(v, 0);
    drawGoal(v, 1);
    drawAim(v, world, controlled, input);
    for (const p of world.players) drawPlayer(v, p, controlled, t);
    drawBall(v, world.ball);
    drawHud(world, controlled);
    drawFeed(world);
    if (world.phase === 'fulltime') drawFullTime(world);
    else drawBanner(world);
  }

  return { draw, view, toScreen, VIEW_W, VIEW_H };
}
