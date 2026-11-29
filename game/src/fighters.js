// Ember Clash — fighter definitions and move tables.
// Two original fighters. Ember is fast with short reach and a fireball;
// Boulder is slow with long reach, heavy hits and a charging shoulder dash.
export const ARENA = {
  width: 1280,
  height: 720,
  groundY: 600,
  leftWall: 90,
  rightWall: 1190,
  gravity: 2100,
  roundTime: 60,
};

export const FIGHTER_DEFS = {
  ember: {
    key: 'ember',
    name: 'EMBER',
    title: 'The Spark Dancer',
    body: '#ff7a2f',
    dark: '#c33d12',
    trim: '#ffd23e',
    skin: '#f2b28a',
    hair: '#ff4d00',
    height: 168,
    width: 62,
    walkSpeed: 340,
    jumpSpeed: 880,
    health: 100,
    moves: {
      light: { startup: 0.08, active: 0.12, recover: 0.16, reach: 78, damage: 6, knockback: 90, hitstop: 0.05, height: 26 },
      heavy: { startup: 0.22, active: 0.14, recover: 0.34, reach: 104, damage: 14, knockback: 260, hitstop: 0.09, height: 30 },
      special: { kind: 'fireball', cooldown: 3.0, damage: 10, speed: 560, startup: 0.18, active: 0.1, recover: 0.3 },
    },
  },
  boulder: {
    key: 'boulder',
    name: 'BOULDER',
    title: 'The Mountain That Walks',
    body: '#5b7fa6',
    dark: '#33475e',
    trim: '#9fb6cc',
    skin: '#c9a184',
    hair: '#2e2a26',
    height: 196,
    width: 92,
    walkSpeed: 235,
    jumpSpeed: 780,
    health: 100,
    moves: {
      light: { startup: 0.1, active: 0.13, recover: 0.2, reach: 88, damage: 7, knockback: 110, hitstop: 0.05, height: 30 },
      heavy: { startup: 0.3, active: 0.16, recover: 0.42, reach: 122, damage: 17, knockback: 330, hitstop: 0.11, height: 34 },
      special: { kind: 'dash', cooldown: 3.0, damage: 12, speed: 760, startup: 0.16, active: 0.3, recover: 0.34 },
    },
  },
};

// One live fighter: position, velocity, facing, state machine, health.
export function makeFighter(defKey, x, facing) {
  const def = FIGHTER_DEFS[defKey];
  return {
    def,
    x,
    y: ARENA.groundY,
    vx: 0,
    vy: 0,
    facing,
    health: def.health,
    shownHealth: def.health,
    state: 'idle',
    stateT: 0,
    swingHitDone: false,
    specialReadyAt: 0,
    wins: 0,
    onGround: true,
    flashT: 0,
    dashVx: 0,
  };
}

export function resetFighterForRound(fighter, x, facing) {
  fighter.x = x;
  fighter.y = ARENA.groundY;
  fighter.vx = 0;
  fighter.vy = 0;
  fighter.facing = facing;
  fighter.health = fighter.def.health;
  fighter.shownHealth = fighter.def.health;
  fighter.state = 'idle';
  fighter.stateT = 0;
  fighter.swingHitDone = false;
  fighter.specialReadyAt = 0;
  fighter.onGround = true;
  fighter.flashT = 0;
  fighter.dashVx = 0;
}

export function isBusy(fighter) {
  return fighter.state === 'light' || fighter.state === 'heavy' || fighter.state === 'special' || fighter.state === 'hit' || fighter.state === 'ko' || fighter.state === 'win';
}

export function isBlocking(fighter) {
  return fighter.state === 'block';
}

// Hurtbox: the rectangle an attack must overlap to land.
export function hurtboxOf(fighter) {
  const half = fighter.def.width / 2;
  const top = fighter.y - fighter.def.height;
  return { x: fighter.x - half, y: top, w: fighter.def.width, h: fighter.def.height };
}

// Attack hitbox while a swing is in its active window; null otherwise.
export function swingHitboxOf(fighter) {
  const move = fighter.def.moves[fighter.state];
  if (!move || fighter.state === 'special' || fighter.stateT < move.startup || fighter.stateT > move.startup + move.active) return null;
  const front = fighter.x + fighter.facing * (fighter.def.width / 2);
  const x = fighter.facing > 0 ? front : front - move.reach;
  const midY = fighter.y - fighter.def.height * 0.55;
  return { x, y: midY - move.height / 2, w: move.reach, h: move.height };
}

export function boxesOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}
