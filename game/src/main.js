// Ember Clash — game loop, screens, rounds, and the demo sparring AI.
// Wires fighters.js (fighters), combat.js (hits), render.js (drawing),
// input.js (keyboard) and audio.js (synth sounds) together.
import { ARENA, FIGHTER_DEFS, boxesOverlap, hurtboxOf, isBusy, makeFighter, resetFighterForRound } from './fighters.js';
import { applyDamage, createFx, createProjectiles, launchFireball, resolveSwing, spawnDust, updateFx, updateProjectiles } from './combat.js';
import { drawBanner, drawFighter, drawFireball, drawFx, drawHud, drawMatchEnd, drawStage, drawTitle } from './render.js';
import { P1_KEYS, P2_KEYS, createInput, drainPressed, moveAxis, wasPressed } from './input.js';
import { createSoundBank } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusLine = document.getElementById('status');

const params = new URLSearchParams(window.location.search);
const DEMO_MODE = params.get('demo') === '1';
const SHOT = params.get('shot') || '';
const SEED = Number(params.get('seed') || '7') >>> 0;

// Tiny seeded RNG so demo fights (and screenshots) play out the same way.
function mulberry32(seed) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rng = mulberry32(SEED);

const input = createInput();
const sounds = createSoundBank();
const fx = createFx();
const projectiles = createProjectiles();

const playerOne = makeFighter('ember', 420, 1);
const playerTwo = makeFighter('boulder', 860, -1);
const fighters = [playerOne, playerTwo];

const match = {
  phase: 'title', // title | intro | fight | roundEnd | matchEnd
  phaseT: 0,
  round: 1,
  timeLeft: ARENA.roundTime,
  hitstop: 0,
  shakeT: 0,
  shakeMag: 0,
  koSlowmo: 0,
  winner: null,
  roundWinner: null,
  roundEndKind: '',
};

function setStatus(text) {
  if (statusLine) statusLine.textContent = text;
}

function startMatch() {
  playerOne.wins = 0;
  playerTwo.wins = 0;
  match.round = 1;
  match.winner = null;
  beginRound();
  setStatus('Round 1. Fight!');
}

function beginRound() {
  resetFighterForRound(playerOne, 420, 1);
  resetFighterForRound(playerTwo, 860, -1);
  projectiles.length = 0;
  match.phase = 'intro';
  match.phaseT = 0;
  match.timeLeft = ARENA.roundTime;
  match.roundWinner = null;
  match.roundEndKind = '';
  sounds.roundStart();
}

function endRound(winner, kind) {
  match.phase = 'roundEnd';
  match.phaseT = 0;
  match.roundWinner = winner;
  match.roundEndKind = kind;
  match.koSlowmo = kind === 'KO' ? 0.9 : 0;
  if (winner) winner.wins += 1;
  if (winner) winner.state = 'win';
  sounds.ko();
  setStatus(winner ? `${winner.def.name} wins round ${match.round} by ${kind}.` : `Round ${match.round} drawn.`);
}

function endMatch(winner) {
  match.phase = 'matchEnd';
  match.phaseT = 0;
  match.winner = winner;
  sounds.win();
  setStatus(`${winner.def.name} wins the match ${winner.wins} to ${(winner === playerOne ? playerTwo : playerOne).wins}. Press R to fight again.`);
}

// One fighter's per-frame update: movement, jumps, blocks, attacks.
function updateFighter(fighter, foe, dt, mapping, ai) {
  fighter.stateT += dt;
  if (fighter.flashT > 0) fighter.flashT -= dt;
  if (fighter.specialReadyAt > 0) fighter.specialReadyAt -= dt;
  // Ghost health bar catches up to real health.
  if (fighter.shownHealth > fighter.health) {
    fighter.shownHealth = Math.max(fighter.health, fighter.shownHealth - 45 * dt);
  } else {
    fighter.shownHealth = fighter.health;
  }
  if (fighter.state === 'ko' || fighter.state === 'win') {
    fighter.vx *= 0.9;
    fighter.x += fighter.vx * dt;
    return;
  }
  // Attack states run their timers, then return to idle.
  if (fighter.state === 'light' || fighter.state === 'heavy' || fighter.state === 'special') {
    const move = fighter.def.moves[fighter.state];
    const total = move.startup + move.active + move.recover;
    if (fighter.state === 'special' && fighter.def.moves.special.kind === 'dash') {
      fighter.x += fighter.dashVx * dt;
      fighter.dashVx *= 0.94;
    }
    if (fighter.stateT >= total) {
      fighter.state = 'idle';
      fighter.stateT = 0;
    }
    applyGroundPhysics(fighter, dt, 0, false);
    return;
  }
  if (fighter.state === 'hit') {
    if (fighter.stateT >= 0.28) {
      fighter.state = 'idle';
      fighter.stateT = 0;
    }
    applyGroundPhysics(fighter, dt, 0, false);
    return;
  }
  // Neutral: read movement / block / jump / attacks.
  let axis = 0;
  let wantsBlock = false;
  let wantsJump = false;
  let attack = null;
  if (ai) {
    const plan = ai.decide(fighter, foe, dt);
    axis = plan.axis;
    wantsBlock = plan.block;
    wantsJump = plan.jump;
    attack = plan.attack;
  } else {
    axis = moveAxis(input, mapping);
    wantsBlock = input.held.has(mapping.block);
    wantsJump = wasPressed(input, mapping.jump);
    if (wasPressed(input, mapping.light)) attack = 'light';
    else if (wasPressed(input, mapping.heavy)) attack = 'heavy';
    else if (wasPressed(input, mapping.special)) attack = 'special';
  }
  if (wantsBlock && fighter.onGround) {
    fighter.state = 'block';
    fighter.vx = 0;
  } else {
    if (fighter.state === 'block') fighter.state = 'idle';
    if (wantsJump && fighter.onGround) {
      fighter.vy = -fighter.def.jumpSpeed;
      fighter.onGround = false;
      fighter.state = 'jump';
      spawnDust(fx, fighter.x, fighter.y, 4);
      sounds.jump();
    }
    if (attack) {
      tryAttack(fighter, attack);
    } else if (fighter.onGround) {
      fighter.state = axis !== 0 ? 'walk' : 'idle';
    }
  }
  applyGroundPhysics(fighter, dt, axis, true);
  // Face the foe while neutral.
  if (fighter.state !== 'ko') fighter.facing = foe.x >= fighter.x ? 1 : -1;
}

function applyGroundPhysics(fighter, dt, axis, controlled) {
  if (fighter.onGround) {
    if (controlled) fighter.vx = axis * fighter.def.walkSpeed;
    else fighter.vx *= Math.max(0, 1 - 6 * dt); // knockback slides and decays
  }
  fighter.vy += ARENA.gravity * dt;
  fighter.x += fighter.vx * dt;
  fighter.y += fighter.vy * dt;
  if (fighter.y >= ARENA.groundY) {
    if (!fighter.onGround && fighter.vy > 300) spawnDust(fx, fighter.x, ARENA.groundY, 5);
    fighter.y = ARENA.groundY;
    fighter.vy = 0;
    fighter.onGround = true;
    if (fighter.state === 'jump') {
      fighter.state = 'idle';
      fighter.stateT = 0;
    }
  }
  const half = fighter.def.width / 2;
  fighter.x = Math.max(ARENA.leftWall + half, Math.min(ARENA.rightWall - half, fighter.x));
}

function tryAttack(fighter, moveKey) {
  const move = fighter.def.moves[moveKey];
  if (moveKey === 'special' && fighter.specialReadyAt > 0) return;
  fighter.state = moveKey;
  fighter.stateT = 0;
  fighter.swingHitDone = false;
  fighter.vx = 0;
  if (moveKey === 'special') {
    fighter.specialReadyAt = move.cooldown;
    if (move.kind === 'fireball') {
      launchFireball(projectiles, fighter, fx, sounds);
    } else {
      fighter.dashVx = fighter.facing * move.speed;
      spawnDust(fx, fighter.x, fighter.y, 6);
      sounds.special();
    }
  }
}

// Keep the fighters from walking through each other.
function separateFighters(a, b) {
  const minGap = (a.def.width + b.def.width) / 2 - 6;
  const gap = b.x - a.x;
  if (Math.abs(gap) >= minGap) return;
  const push = (minGap - Math.abs(gap)) / 2;
  const dir = gap >= 0 ? 1 : -1;
  a.x -= dir * push;
  b.x += dir * push;
  a.x = Math.max(ARENA.leftWall + a.def.width / 2, Math.min(ARENA.rightWall - a.def.width / 2, a.x));
  b.x = Math.max(ARENA.leftWall + b.def.width / 2, Math.min(ARENA.rightWall - b.def.width / 2, b.x));
}

// --- Demo sparring AI: walks in, attacks in range, blocks, jumps, specials.
function makeDemoBrain() {
  let thinkT = 0;
  let plan = { axis: 0, block: false, jump: false, attack: null };
  return {
    decide(me, foe, dt) {
      thinkT -= dt;
      if (thinkT > 0) return plan;
      thinkT = 0.22 + rng() * 0.2;
      const dist = Math.abs(foe.x - me.x);
      const dirToFoe = foe.x > me.x ? 1 : -1;
      plan = { axis: 0, block: false, jump: false, attack: null };
      const foeAttacking = foe.state === 'light' || foe.state === 'heavy' || foe.state === 'special';
      if (foeAttacking && dist < 190 && rng() < 0.45) {
        plan.block = true;
        return plan;
      }
      if (dist > 130) {
        plan.axis = dirToFoe;
        if (rng() < 0.12) plan.jump = true;
        return plan;
      }
      const roll = rng();
      if (roll < 0.42) plan.attack = 'light';
      else if (roll < 0.62) plan.attack = 'heavy';
      else if (roll < 0.78 && me.specialReadyAt <= 0) plan.attack = 'special';
      else if (roll < 0.86) plan.block = true;
      else if (roll < 0.93) plan.jump = true;
      return plan;
    },
  };
}
const brainOne = makeDemoBrain();
const brainTwo = makeDemoBrain();

function updateFight(dt) {
  match.timeLeft -= dt;
  const aiOne = DEMO_MODE ? brainOne : null;
  const aiTwo = DEMO_MODE ? brainTwo : null;
  updateFighter(playerOne, playerTwo, dt, P1_KEYS, aiOne);
  updateFighter(playerTwo, playerOne, dt, P2_KEYS, aiTwo);
  separateFighters(playerOne, playerTwo);
  // Swings land.
  for (const [attacker, defender] of [[playerOne, playerTwo], [playerTwo, playerOne]]) {
    if (attacker.state === 'light' || attacker.state === 'heavy') {
      const hit = resolveSwing(attacker, defender, fx, sounds);
      if (hit) {
        match.hitstop = Math.max(match.hitstop, hit.hitstop);
        match.shakeT = Math.max(match.shakeT, hit.shake);
        match.shakeMag = hit.heavy ? 9 : 4;
      }
    }
  }
  // Dash charge contact.
  for (const [attacker, defender] of [[playerOne, playerTwo], [playerTwo, playerOne]]) {
    if (attacker.state === 'special' && attacker.def.moves.special.kind === 'dash' && !attacker.swingHitDone) {
      const reach = 60;
      const front = attacker.x + attacker.facing * (attacker.def.width / 2);
      const hitX = attacker.facing > 0 ? front : front - reach;
      if (boxesOverlap({ x: hitX, y: attacker.y - attacker.def.height, w: reach, h: attacker.def.height }, hurtboxOf(defender))) {
        attacker.swingHitDone = true;
        applyDamage(attacker, defender, attacker.def.moves.special.damage, 300, fx, sounds, true);
        match.hitstop = Math.max(match.hitstop, 0.09);
        match.shakeT = 0.22;
        match.shakeMag = 9;
      }
    }
  }
  // Fireballs.
  const events = updateProjectiles(projectiles, fighters, fx, sounds);
  for (const event of events) {
    match.hitstop = Math.max(match.hitstop, event.hitstop);
    match.shakeT = Math.max(match.shakeT, event.shake);
    match.shakeMag = 5;
  }
  updateFx(fx, dt);
  // Round end checks.
  if (playerOne.health <= 0 && playerTwo.health <= 0) {
    endRound(null, 'DRAW');
  } else if (playerOne.health <= 0) {
    endRound(playerTwo, 'KO');
  } else if (playerTwo.health <= 0) {
    endRound(playerOne, 'KO');
  } else if (match.timeLeft <= 0) {
    const winner = playerOne.health === playerTwo.health ? null : playerOne.health > playerTwo.health ? playerOne : playerTwo;
    endRound(winner, 'TIME');
  }
}

function update(dt) {
  match.phaseT += dt;
  if (match.shakeT > 0) match.shakeT -= dt;
  if (match.koSlowmo > 0) match.koSlowmo -= dt;
  if (match.hitstop > 0) {
    match.hitstop -= dt;
    updateFx(fx, 0);
    return;
  }
  if (match.phase === 'title') {
    updateFx(fx, dt);
    return;
  }
  if (match.phase === 'intro') {
    updateFx(fx, dt);
    if (match.phaseT >= 1.25) {
      match.phase = 'fight';
      match.phaseT = 0;
      setStatus('Fight!');
    }
    return;
  }
  if (match.phase === 'fight') {
    updateFight(dt);
    return;
  }
  if (match.phase === 'roundEnd') {
    updateFx(fx, dt);
    for (const f of fighters) {
      if (f.state !== 'ko' && f.state !== 'win') { f.state = 'idle'; f.stateT = 0; }
      if (f.flashT > 0) f.flashT -= dt; // let the KO flash fade so the fallen fighter regains colour
      f.vx *= 0.92;
      f.x += f.vx * dt;
    }
    if (match.phaseT >= 2.2) {
      if (match.roundWinner && match.roundWinner.wins >= 2) {
        endMatch(match.roundWinner);
      } else {
        match.round += 1;
        beginRound();
      }
    }
    return;
  }
  if (match.phase === 'matchEnd') {
    updateFx(fx, dt);
  }
}

function render(now) {
  const t = now / 1000;
  ctx.clearRect(0, 0, ARENA.width, ARENA.height);
  ctx.save();
  if (match.shakeT > 0) {
    const mag = match.shakeMag * (match.shakeT / 0.22);
    ctx.translate((rng() - 0.5) * mag * 2, (rng() - 0.5) * mag * 2);
  }
  drawStage(ctx, t);
  if (match.phase === 'title') {
    // Idle fighters pose beside the title cards, not hidden behind them.
    const savedX1 = playerOne.x;
    const savedX2 = playerTwo.x;
    playerOne.x = 165;
    playerTwo.x = 1115;
    drawFighter(ctx, playerOne, t);
    drawFighter(ctx, playerTwo, t);
    playerOne.x = savedX1;
    playerTwo.x = savedX2;
    drawTitle(ctx, t);
    ctx.restore();
    return;
  }
  // Fighters: the one further back draws first (lower y first is fine here).
  drawFighter(ctx, playerOne, t);
  drawFighter(ctx, playerTwo, t);
  for (const p of projectiles) drawFireball(ctx, p, t);
  drawFx(ctx, fx);
  drawHud(ctx, fighters, match.round, match.timeLeft, match.phase);
  if (match.phase === 'intro') {
    drawBanner(ctx, `ROUND ${match.round}`, match.round === 1 ? 'Ember vs Boulder — first to 2 rounds' : 'Fight!', '#ffd23e');
  } else if (match.phase === 'roundEnd') {
    const label = match.roundEndKind === 'KO' ? 'K.O.!' : match.roundEndKind === 'TIME' ? 'TIME UP!' : 'DRAW';
    const sub = match.roundWinner ? `${match.roundWinner.def.name} takes round ${match.round}` : 'No one takes the round';
    drawBanner(ctx, label, sub, '#ff5a2f');
  } else if (match.phase === 'matchEnd' && match.winner) {
    const loser = match.winner === playerOne ? playerTwo : playerOne;
    drawMatchEnd(ctx, match.winner, loser, t);
  }
  ctx.restore();
}

let lastNow = 0;
function loop(now) {
  const rawDt = Math.min(0.05, (now - lastNow) / 1000 || 0.016);
  lastNow = now;
  const dt = match.koSlowmo > 0 ? rawDt * 0.3 : rawDt;
  update(dt);
  render(now);
  requestAnimationFrame(loop);
}

function handleKey(code) {
  sounds.unlock();
  if (code === 'KeyM') {
    const muted = sounds.toggleMute();
    setStatus(muted ? 'Sound muted.' : 'Sound on.');
    return;
  }
  if (match.phase === 'title' && (code === 'Enter' || code === 'Space')) {
    startMatch();
    drainPressed(input);
    return;
  }
  if (match.phase === 'matchEnd' && (code === 'KeyR' || code === 'Enter' || code === 'Space')) {
    startMatch();
    drainPressed(input);
  }
}

function handleClick() {
  sounds.unlock();
  if (match.phase === 'title') startMatch();
  else if (match.phase === 'matchEnd') startMatch();
}

input.onKey = handleKey;
input.onClick = handleClick;
input.attach();

// Screenshot hooks: ?shot=title|fight|ko starts the game in that state.
// ?demo=1 lets the demo AI spar both fighters. ?seed=N fixes the AI's rolls.
if (SHOT === 'fight' || SHOT === 'ko') {
  startMatch();
  match.phase = 'fight';
  match.phaseT = 0;
  if (SHOT === 'ko') {
    playerTwo.health = 6;
    playerTwo.shownHealth = 6;
    playerOne.x = 560;
    playerTwo.x = 700;
  } else {
    playerOne.health = 78;
    playerOne.shownHealth = 78;
    playerTwo.health = 71;
    playerTwo.shownHealth = 71;
    playerOne.x = 520;
    playerTwo.x = 700;
  }
} else if (DEMO_MODE) {
  startMatch();
}
if (SHOT === 'title') {
  match.phase = 'title';
}

requestAnimationFrame(loop);
void FIGHTER_DEFS;
void isBusy;
