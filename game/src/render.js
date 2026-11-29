// Ember Clash — everything drawn: sunset rooftop stage, fighters, HUD,
// particles, title / round / match screens. No game rules live here.
import { ARENA } from './fighters.js';

const TAU = Math.PI * 2;

export function drawStage(ctx, t) {
  // Sunset sky.
  const sky = ctx.createLinearGradient(0, 0, 0, ARENA.groundY);
  sky.addColorStop(0, '#1d1440');
  sky.addColorStop(0.45, '#7a2d63');
  sky.addColorStop(0.75, '#e2603f');
  sky.addColorStop(1, '#ffb347');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, ARENA.width, ARENA.groundY + 4);
  // Low sun with a soft halo.
  const sunX = 640;
  const sunY = 430;
  const halo = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 220);
  halo.addColorStop(0, 'rgba(255,214,120,0.85)');
  halo.addColorStop(1, 'rgba(255,214,120,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(sunX - 220, sunY - 220, 440, 440);
  ctx.fillStyle = '#ffe9a8';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 58, 0, TAU);
  ctx.fill();
  // Distant skyline, two depths so the stage never fights the sprites.
  ctx.fillStyle = '#3a2350';
  const far = [[0, 300, 90, 180], [110, 340, 70, 140], [200, 280, 110, 200], [330, 330, 80, 150], [430, 300, 60, 180], [900, 320, 90, 160], [1010, 290, 70, 190], [1100, 340, 90, 140], [1210, 310, 70, 170]];
  for (const [x, y, w, h] of far) ctx.fillRect(x, y, w, h);
  ctx.fillStyle = '#241636';
  const near = [[60, 380, 120, 130], [260, 400, 90, 110], [430, 370, 130, 140], [860, 390, 110, 120], [1010, 375, 140, 135], [1180, 400, 100, 110]];
  for (const [x, y, w, h] of near) ctx.fillRect(x, y, w, h);
  // Lit windows, a few blinking.
  ctx.fillStyle = 'rgba(255,214,120,0.85)';
  for (let i = 0; i < 46; i++) {
    const bx = (i * 173) % 1240 + 14;
    const by = 300 + ((i * 97) % 170);
    if ((i + Math.floor(t * 2)) % 5 === 0) continue;
    ctx.fillRect(bx, by, 7, 9);
  }
  // Rooftop floor.
  const floor = ctx.createLinearGradient(0, ARENA.groundY, 0, ARENA.height);
  floor.addColorStop(0, '#4a3550');
  floor.addColorStop(1, '#241a2e');
  ctx.fillStyle = floor;
  ctx.fillRect(0, ARENA.groundY, ARENA.width, ARENA.height - ARENA.groundY);
  ctx.fillStyle = '#ff5a7a';
  ctx.fillRect(0, ARENA.groundY - 4, ARENA.width, 4);
  // Floor seams and a centre emblem.
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.lineWidth = 2;
  for (let x = 160; x < ARENA.width; x += 160) {
    ctx.beginPath();
    ctx.moveTo(x, ARENA.groundY + 6);
    ctx.lineTo(x - 30, ARENA.height);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255,210,62,0.35)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(640, ARENA.groundY + 62, 44, 0, TAU);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,210,62,0.35)';
  ctx.font = 'bold 20px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('VS', 640, ARENA.groundY + 69);
  // String lights across the top, swaying gently.
  ctx.strokeStyle = 'rgba(0,0,0,0.4)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 40);
  ctx.quadraticCurveTo(640, 110, 1280, 40);
  ctx.stroke();
  const bulbColours = ['#ffd23e', '#ff5a7a', '#7ae0ff', '#9dff6e'];
  for (let i = 0; i < 24; i++) {
    const u = i / 23;
    const bx = u * 1280;
    const by = 40 + Math.sin(u * Math.PI) * 62 + Math.sin(t * 1.4 + i) * 2;
    ctx.fillStyle = bulbColours[i % 4];
    ctx.beginPath();
    ctx.arc(bx, by, 5, 0, TAU);
    ctx.fill();
  }
  // Arena edge posts.
  ctx.fillStyle = '#1c1226';
  ctx.fillRect(60, ARENA.groundY - 90, 14, 90);
  ctx.fillRect(1206, ARENA.groundY - 90, 14, 90);
}

// One fighter, drawn from its state: idle sway, walk cycle, jump tuck,
// block guard, punch / heavy swing, special pose, hit recoil, KO fall.
export function drawFighter(ctx, f, t) {
  const def = f.def;
  const h = def.height;
  const w = def.width;
  const dir = f.facing;
  const bob = f.state === 'idle' ? Math.sin(t * 3 + f.x) * 2 : 0;
  const flash = f.flashT > 0;
  ctx.save();
  ctx.translate(f.x, f.y);
  if (f.state === 'ko') {
    ctx.rotate(dir * -Math.PI / 2 * 0.9);
    ctx.translate(0, -6);
  } else if (f.state === 'hit') {
    ctx.translate(-dir * 8, 0);
  }
  ctx.scale(dir, 1);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(0, 4, w * 0.62, 8, 0, 0, TAU);
  ctx.fill();
  const hipY = -h * 0.52 + bob;
  const shoulderY = -h * 0.82 + bob;
  const headY = -h * 0.94 + bob;
  const skin = flash ? '#ffffff' : def.skin;
  const body = flash ? '#ffffff' : def.body;
  const dark = flash ? '#dddddd' : def.dark;
  const trim = flash ? '#ffffff' : def.trim;
  // Legs.
  ctx.strokeStyle = dark;
  ctx.lineWidth = def.key === 'boulder' ? 13 : 9;
  ctx.lineCap = 'round';
  let legSwing = 0;
  if (f.state === 'walk') legSwing = Math.sin(t * 11) * 14;
  if (f.state === 'jump') legSwing = -10;
  if (f.state === 'block') legSwing = 6;
  ctx.beginPath();
  ctx.moveTo(0, hipY);
  ctx.lineTo(-8 - legSwing * 0.4, -4);
  ctx.moveTo(0, hipY);
  ctx.lineTo(10 + legSwing * 0.4, -4);
  ctx.stroke();
  // Torso.
  ctx.fillStyle = body;
  const torsoW = def.key === 'boulder' ? 62 : 42;
  roundRect(ctx, -torsoW / 2, shoulderY, torsoW, hipY - shoulderY + 6, 10);
  ctx.fill();
  // Belt / trim.
  ctx.fillStyle = trim;
  ctx.fillRect(-torsoW / 2, hipY - 8, torsoW, 7);
  // Boulder's rocky shoulder pads; Ember's flame scarf.
  if (def.key === 'boulder') {
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.arc(-torsoW / 2 + 2, shoulderY + 8, 13, 0, TAU);
    ctx.arc(torsoW / 2 - 2, shoulderY + 8, 13, 0, TAU);
    ctx.fill();
  } else {
    ctx.fillStyle = '#ff4d00';
    ctx.beginPath();
    ctx.moveTo(-6, shoulderY + 4);
    ctx.quadraticCurveTo(-26, shoulderY + 16 + Math.sin(t * 5) * 4, -34, shoulderY + 30);
    ctx.quadraticCurveTo(-18, shoulderY + 22, -4, shoulderY + 14);
    ctx.fill();
  }
  // Head.
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.arc(6, headY, 15, 0, TAU);
  ctx.fill();
  // Hair / headband.
  if (def.key === 'ember') {
    ctx.fillStyle = def.hair;
    ctx.beginPath();
    ctx.moveTo(-8, headY - 6);
    ctx.quadraticCurveTo(2, headY - 30, 18, headY - 12);
    ctx.quadraticCurveTo(22, headY - 2, 12, headY - 4);
    ctx.quadraticCurveTo(4, headY - 12, -8, headY - 6);
    ctx.fill();
  } else {
    ctx.fillStyle = '#ffd23e';
    ctx.fillRect(-8, headY - 12, 30, 6);
    ctx.fillRect(20, headY - 12, 6, 20);
  }
  // Eye.
  ctx.fillStyle = '#1a1a1a';
  ctx.beginPath();
  ctx.arc(12, headY - 2, 2.4, 0, TAU);
  ctx.fill();
  // Arms, posed by state.
  ctx.strokeStyle = skin;
  ctx.lineWidth = def.key === 'boulder' ? 11 : 8;
  const elbow = shoulderY + 16;
  const hand = (x, y) => { ctx.beginPath(); ctx.moveTo(4, shoulderY + 6); ctx.lineTo(x, y); ctx.stroke(); };
  if (f.state === 'light' || f.state === 'heavy') {
    const move = def.moves[f.state];
    const ext = Math.min(1, Math.max(0, (f.stateT - move.startup) / 0.06));
    const reach = 26 + ext * (f.state === 'heavy' ? 62 : 42);
    ctx.strokeStyle = body;
    ctx.lineWidth = def.key === 'boulder' ? 13 : 10;
    ctx.beginPath();
    ctx.moveTo(4, shoulderY + 6);
    ctx.lineTo(reach, shoulderY + 2);
    ctx.stroke();
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.arc(reach + 6, shoulderY + 2, 7, 0, TAU);
    ctx.fill();
    hand(-14, elbow + 12);
  } else if (f.state === 'block') {
    ctx.beginPath();
    ctx.moveTo(4, shoulderY + 6);
    ctx.lineTo(26, shoulderY - 2);
    ctx.moveTo(4, shoulderY + 6);
    ctx.lineTo(24, elbow + 8);
    ctx.stroke();
    ctx.strokeStyle = trim;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(26, shoulderY - 4);
    ctx.lineTo(24, elbow + 10);
    ctx.stroke();
  } else if (f.state === 'special') {
    if (def.moves.special.kind === 'fireball') {
      const glow = 10 + Math.sin(t * 20) * 3;
      ctx.fillStyle = 'rgba(255,140,47,0.9)';
      ctx.beginPath();
      ctx.arc(34, shoulderY + 2, glow, 0, TAU);
      ctx.fill();
      hand(22, shoulderY + 2);
    } else {
      ctx.beginPath();
      ctx.moveTo(4, shoulderY + 6);
      ctx.lineTo(30, shoulderY + 2);
      ctx.moveTo(4, shoulderY + 6);
      ctx.lineTo(-12, elbow + 10);
      ctx.stroke();
    }
  } else {
    const swing = f.state === 'walk' ? Math.sin(t * 11) * 8 : Math.sin(t * 3) * 3;
    hand(16 + swing * 0.4, elbow + 10);
    hand(-12 - swing * 0.4, elbow + 14);
  }
  ctx.restore();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawFx(ctx, fx) {
  for (const d of fx.dust) {
    ctx.fillStyle = `rgba(200,180,160,${(d.life / d.maxLife) * 0.5})`;
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.size, 0, TAU);
    ctx.fill();
  }
  for (const s of fx.sparks) {
    const a = Math.max(0, s.life / s.maxLife);
    ctx.strokeStyle = s.colour;
    ctx.globalAlpha = a;
    ctx.lineWidth = s.size;
    ctx.beginPath();
    ctx.moveTo(s.x, s.y);
    ctx.lineTo(s.x - s.vx * 0.03, s.y - s.vy * 0.03);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'center';
  ctx.font = 'bold 22px sans-serif';
  for (const n of fx.numbers) {
    ctx.globalAlpha = Math.max(0, n.life / n.maxLife);
    ctx.fillStyle = n.colour;
    ctx.fillText(n.text, n.x, n.y);
  }
  ctx.globalAlpha = 1;
  if (fx.flash > 0) {
    ctx.fillStyle = `rgba(255,255,255,${fx.flash * 0.55})`;
    ctx.fillRect(0, 0, ARENA.width, ARENA.height);
  }
}

export function drawFireball(ctx, p, t) {
  const flick = 1 + Math.sin(t * 30) * 0.12;
  const glow = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, p.radius * 2.2 * flick);
  glow.addColorStop(0, 'rgba(255,240,160,0.95)');
  glow.addColorStop(0.4, 'rgba(255,140,47,0.85)');
  glow.addColorStop(1, 'rgba(255,60,0,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.radius * 2.2 * flick, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.radius * 0.7, 0, TAU);
  ctx.fill();
}

function healthBar(ctx, x, y, w, fighter, alignRight) {
  const ratio = Math.max(0, fighter.health / fighter.def.health);
  const shown = Math.max(0, fighter.shownHealth / fighter.def.health);
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  roundRect(ctx, x - 3, y - 3, w + 6, 26, 6);
  ctx.fill();
  // Ghost bar (damage caught up slowly) then live bar.
  ctx.fillStyle = '#e8e8e8';
  const ghostW = w * shown;
  if (alignRight) ctx.fillRect(x + w - ghostW, y, ghostW, 20);
  else ctx.fillRect(x, y, ghostW, 20);
  const grad = ctx.createLinearGradient(x, 0, x + w, 0);
  if (alignRight) { grad.addColorStop(0, '#ff5a2f'); grad.addColorStop(1, '#ffd23e'); }
  else { grad.addColorStop(0, '#ffd23e'); grad.addColorStop(1, '#ff5a2f'); }
  ctx.fillStyle = ratio < 0.25 ? '#ff2f2f' : grad;
  const liveW = w * ratio;
  if (alignRight) ctx.fillRect(x + w - liveW, y, liveW, 20);
  else ctx.fillRect(x, y, liveW, 20);
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, 20, 4);
  ctx.stroke();
}

export function drawHud(ctx, fighters, roundNumber, timeLeft, phase) {
  const [p1, p2] = fighters;
  ctx.textAlign = 'left';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(p1.def.name, 40, 34);
  ctx.textAlign = 'right';
  ctx.fillText(p2.def.name, 1240, 34);
  healthBar(ctx, 40, 44, 460, p1, false);
  healthBar(ctx, 780, 44, 460, p2, true);
  // Round pips.
  for (let i = 0; i < 2; i++) {
    ctx.fillStyle = i < p1.wins ? '#ffd23e' : 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.arc(52 + i * 26, 84, 9, 0, TAU);
    ctx.fill();
    ctx.fillStyle = i < p2.wins ? '#ffd23e' : 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.arc(1228 - i * 26, 84, 9, 0, TAU);
    ctx.fill();
  }
  // Timer.
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.beginPath();
  ctx.arc(640, 58, 34, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#ffd23e';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(640, 58, 34, 0, TAU);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(Math.ceil(Math.max(0, timeLeft))), 640, 69);
  ctx.font = 'bold 15px sans-serif';
  ctx.fillStyle = '#ffd23e';
  ctx.fillText(`ROUND ${roundNumber}`, 640, 118);
  // Special cooldown dots under each bar.
  drawCooldown(ctx, 40, 76, p1, false);
  drawCooldown(ctx, 1240, 76, p2, true);
  // Controls reminder.
  ctx.font = '13px sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.textAlign = 'left';
  ctx.fillText('P1: A/D move · W jump · S block · F light · G heavy · H special', 40, 706);
  ctx.textAlign = 'right';
  ctx.fillText('P2: ←/→ move · ↑ jump · ↓ block · , light · . heavy · / special', 1240, 706);
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.fillText('M mute', 640, 706);
  void phase;
}

function drawCooldown(ctx, x, y, fighter, alignRight) {
  const ready = fighter.specialReadyAt <= 0;
  const label = fighter.def.moves.special.kind === 'fireball' ? 'FIREBALL' : 'CHARGE';
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = alignRight ? 'right' : 'left';
  ctx.fillStyle = ready ? '#ffd23e' : 'rgba(255,255,255,0.5)';
  ctx.fillText(ready ? `${label} READY` : `${label} ${fighter.specialReadyAt.toFixed(1)}s`, x, y);
}

export function drawBanner(ctx, text, sub, colour) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(0, 250, ARENA.width, 150);
  ctx.fillStyle = colour || '#ffd23e';
  ctx.font = 'bold 84px sans-serif';
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 18;
  ctx.fillText(text, 640, 330);
  ctx.shadowBlur = 0;
  if (sub) {
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText(sub, 640, 372);
  }
  ctx.restore();
}

export function drawTitle(ctx, t) {
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 96px sans-serif';
  ctx.shadowColor = '#ff4d00';
  ctx.shadowBlur = 30;
  ctx.fillText('EMBER CLASH', 640, 190);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 28px sans-serif';
  ctx.fillText('A two-player fighting game — one keyboard, two fighters', 640, 238);
  // Fighter cards.
  drawTitleCard(ctx, 330, 300, '#ff7a2f', 'EMBER', 'The Spark Dancer', 'Fast · short reach · fireball', 'P1 — A/D · W · S · F · G · H');
  drawTitleCard(ctx, 950, 300, '#5b7fa6', 'BOULDER', 'The Mountain That Walks', 'Slow · long reach · shoulder charge', 'P2 — ←/→ · ↑ · ↓ · , · . · /');
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 30px sans-serif';
  const pulse = 0.82 + Math.sin(t * 4) * 0.18;
  ctx.globalAlpha = pulse;
  ctx.fillText('PRESS ENTER OR CLICK TO FIGHT', 640, 600);
  ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '16px sans-serif';
  ctx.fillText('Best of 3 rounds · 60 seconds a round · First to 2 round wins takes the match', 640, 640);
  ctx.fillText('?demo=1 watches the fighters spar on their own', 640, 668);
}

function drawTitleCard(ctx, cx, y, colour, name, title, style, controls) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  roundRect(ctx, cx - 210, y, 420, 170, 12);
  ctx.fill();
  ctx.strokeStyle = colour;
  ctx.lineWidth = 3;
  roundRect(ctx, cx - 210, y, 420, 170, 12);
  ctx.stroke();
  ctx.fillStyle = colour;
  ctx.font = 'bold 40px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(name, cx, y + 52);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'italic 18px sans-serif';
  ctx.fillText(title, cx, y + 82);
  ctx.font = '16px sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillText(style, cx, y + 112);
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText(controls, cx, y + 142);
}

export function drawMatchEnd(ctx, winner, loser, t) {
  ctx.fillStyle = 'rgba(10,6,20,0.55)';
  ctx.fillRect(0, 0, ARENA.width, ARENA.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = winner.def.trim;
  ctx.font = 'bold 72px sans-serif';
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 20;
  ctx.fillText(`${winner.def.name} WINS!`, 640, 300);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText(`${winner.def.name} takes the match ${winner.wins} – ${loser.wins}`, 640, 350);
  ctx.font = '18px sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillText('Light beats heavy on speed · Heavy beats light on reach · Block the special, then punish', 640, 392);
  const pulse = 0.82 + Math.sin(t * 4) * 0.18;
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 28px sans-serif';
  ctx.fillText('PRESS R OR CLICK TO FIGHT AGAIN', 640, 460);
  ctx.globalAlpha = 1;
}
