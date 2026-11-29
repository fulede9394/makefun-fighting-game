// Ember Clash — hit resolution, projectiles, and fight effects (sparks,
// damage numbers, dust). Pure rules: no drawing here, no input here.
import { ARENA, boxesOverlap, hurtboxOf, isBlocking, swingHitboxOf } from './fighters.js';

export function createFx() {
  return { sparks: [], numbers: [], dust: [], flash: 0 };
}

export function spawnSparks(fx, x, y, colour, count, power) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = (0.4 + Math.random() * 0.6) * power;
    fx.sparks.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 60,
      life: 0.28 + Math.random() * 0.22,
      maxLife: 0.5,
      colour,
      size: 2 + Math.random() * 3,
    });
  }
}

export function spawnDamageNumber(fx, x, y, text, colour) {
  fx.numbers.push({ x, y, text, colour, life: 0.9, maxLife: 0.9 });
}

export function spawnDust(fx, x, y, count) {
  for (let i = 0; i < count; i++) {
    fx.dust.push({
      x: x + (Math.random() - 0.5) * 40,
      y,
      vx: (Math.random() - 0.5) * 120,
      vy: -20 - Math.random() * 50,
      life: 0.4 + Math.random() * 0.3,
      maxLife: 0.7,
      size: 3 + Math.random() * 5,
    });
  }
}

export function updateFx(fx, dt) {
  for (const s of fx.sparks) {
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.vy += 500 * dt;
    s.life -= dt;
  }
  fx.sparks = fx.sparks.filter((s) => s.life > 0);
  for (const n of fx.numbers) {
    n.y -= 55 * dt;
    n.life -= dt;
  }
  fx.numbers = fx.numbers.filter((n) => n.life > 0);
  for (const d of fx.dust) {
    d.x += d.vx * dt;
    d.y += d.vy * dt;
    d.life -= dt;
  }
  fx.dust = fx.dust.filter((d) => d.life > 0);
  if (fx.flash > 0) fx.flash = Math.max(0, fx.flash - dt * 2.2);
}

// Apply one landed hit. Returns the damage actually dealt.
export function applyDamage(attacker, defender, damage, knockback, fx, sounds, heavy) {
  const blocked = isBlocking(defender) && defender.facing === -attacker.facing;
  if (blocked) {
    const chip = 1;
    defender.health = Math.max(0, defender.health - chip);
    defender.vx = attacker.facing * 60;
    spawnSparks(fx, defender.x - defender.facing * defender.def.width * 0.5, defender.y - defender.def.height * 0.6, '#9fd8ff', 8, 260);
    spawnDamageNumber(fx, defender.x, defender.y - defender.def.height - 14, 'BLOCK', '#9fd8ff');
    sounds.block();
    return chip;
  }
  defender.health = Math.max(0, defender.health - damage);
  defender.state = defender.health <= 0 ? 'ko' : 'hit';
  defender.stateT = 0;
  defender.vx = attacker.facing * knockback;
  defender.flashT = 0.14;
  const hitX = defender.x - defender.facing * defender.def.width * 0.4;
  const hitY = defender.y - defender.def.height * 0.6;
  spawnSparks(fx, hitX, hitY, heavy ? '#ffd23e' : '#ff5a2f', heavy ? 22 : 12, heavy ? 620 : 420);
  spawnDamageNumber(fx, defender.x, defender.y - defender.def.height - 14, String(damage), heavy ? '#ffd23e' : '#ffffff');
  if (heavy) fx.flash = 0.35;
  sounds.hit(heavy);
  return damage;
}

// Test a swing's active frames against the opponent. Returns hit info or null.
export function resolveSwing(attacker, defender, fx, sounds) {
  const box = swingHitboxOf(attacker);
  if (!box || attacker.swingHitDone) return null;
  if (!boxesOverlap(box, hurtboxOf(defender))) return null;
  attacker.swingHitDone = true;
  const move = attacker.def.moves[attacker.state];
  const heavy = attacker.state === 'heavy';
  applyDamage(attacker, defender, move.damage, move.knockback, fx, sounds, heavy);
  return { heavy, hitstop: move.hitstop, shake: heavy ? 0.22 : 0.06 };
}

// Fireballs and dash charges live here; the loop owns the array.
export function createProjectiles() {
  return [];
}

export function launchFireball(projectiles, owner, fx, sounds) {
  projectiles.push({
    owner,
    x: owner.x + owner.facing * (owner.def.width / 2 + 14),
    y: owner.y - owner.def.height * 0.55,
    vx: owner.facing * owner.def.moves.special.speed,
    radius: 13,
    damage: owner.def.moves.special.damage,
    life: 1.6,
  });
  spawnSparks(fx, owner.x + owner.facing * 40, owner.y - owner.def.height * 0.55, '#ff8c2f', 6, 200);
  sounds.special();
}

export function updateProjectiles(projectiles, fighters, fx, sounds) {
  const events = [];
  for (const p of projectiles) {
    p.x += p.vx * 0.016;
    p.life -= 0.016;
    if (Math.random() < 0.6) spawnSparks(fx, p.x, p.y, '#ff9a3d', 1, 60);
    for (const target of fighters) {
      if (target === p.owner || target.state === 'ko') continue;
      const hb = hurtboxOf(target);
      if (p.x > hb.x - p.radius && p.x < hb.x + hb.w + p.radius && p.y > hb.y && p.y < hb.y + hb.h) {
        applyDamage(p.owner, target, p.damage, 180, fx, sounds, false);
        events.push({ heavy: false, hitstop: 0.07, shake: 0.1 });
        p.life = 0;
        break;
      }
    }
    if (p.x < ARENA.leftWall - 60 || p.x > ARENA.rightWall + 60) p.life = 0;
  }
  const alive = projectiles.filter((p) => p.life > 0);
  projectiles.length = 0;
  projectiles.push(...alive);
  return events;
}
