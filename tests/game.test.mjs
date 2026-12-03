import test from 'node:test';
import assert from 'node:assert/strict';
import { SpaceGame } from '../src/game.js';
import { SHIP_CLASSES, UPGRADES } from '../src/constants.js';

function createHarness() {
  const mockRenderer = {
    width: 1280,
    height: 720,
    updateBackdrop() {},
    render() {},
  };
  const noop = () => {};
  const mockSound = {
    playShot: noop,
    playMissile: noop,
    playHit: noop,
    playExplosion: noop,
    playDash: noop,
    playEmp: noop,
    playPickup: noop,
    playDamage: noop,
    playBossAlert: noop,
  };

  const events = {
    hud: null,
    boss: null,
    upgrades: null,
    gameOver: null,
    announcements: [],
  };

  const game = new SpaceGame(mockRenderer, mockSound, {
    onHudUpdate(stats) { events.hud = stats; },
    onBossUpdate(boss) { events.boss = boss; },
    onWaveBanner: noop,
    onUpgradePrompt(choices) { events.upgrades = choices; },
    onGameOver(summary) { events.gameOver = summary; },
    onAnnounce(msg) { events.announcements.push(msg); },
  });

  return { game, events };
}

test('all starfighter classes initialize with valid vitals', () => {
  for (const ship of SHIP_CLASSES) {
    const { game } = createHarness();
    game.startNewRun(ship.id);
    assert.equal(game.mode, 'playing');
    assert.equal(game.player.shipId, ship.id);
    assert.equal(game.player.hull, ship.maxHull);
    assert.equal(game.player.shield, ship.maxShield);
  }
});

test('primary fire spawns bolts and wave spawner spawns hostiles', () => {
  const { game, events } = createHarness();
  game.startNewRun('vanguard');
  game.input.fire = true;

  for (let i = 0; i < 120; i += 1) {
    game.step(1 / 60);
  }

  assert.ok(game.playerBullets.length > 0 || game.kills > 0);
  assert.ok(game.enemies.length > 0);
  assert.ok(events.hud !== null);
});

test('Nova Dash grants invulnerability and triggers cooldown', () => {
  const { game } = createHarness();
  game.startNewRun('spectre');
  game.triggerDash();

  assert.ok(game.player.dashTimer > 0);
  assert.ok(game.player.dashCooldownLeft > 0);
  assert.ok(game.player.invulnTimer > 0);
});

test('EMP Overdrive clears enemy bullets when fully charged', () => {
  const { game } = createHarness();
  game.startNewRun('titan');
  game.enemyBullets.push({ x: 640, y: 300, vx: 0, vy: 100, radius: 5, damage: 10 });
  game.player.empCharge = 100;

  game.triggerEmp();

  assert.equal(game.player.empCharge, 0);
  assert.equal(game.enemyBullets.length, 0);
});

test('Wave 5 spawns a Dreadnought boss and notifies boss HUD', () => {
  const { game, events } = createHarness();
  game.startNewRun('vanguard');
  game.startWave(5);

  assert.ok(game.boss !== null);
  assert.equal(events.boss?.name, 'CHRONOS DREADNOUGHT');
});

test('Starforge upgrades boost player stats and advance wave', () => {
  const { game } = createHarness();
  game.startNewRun('vanguard');
  const initialDamageMult = game.player.damageMultiplier;
  const overclock = UPGRADES.find((u) => u.id === 'weapon-overclock');

  game.applyUpgrade(overclock);

  assert.ok(game.player.damageMultiplier > initialDamageMult);
  assert.equal(game.wave, 2);
});

test('lethal damage transitions game to gameover with summary', () => {
  const { game, events } = createHarness();
  game.startNewRun('spectre');
  game.player.invulnTimer = 0;
  game.player.shield = 0;

  game.damagePlayer(999);

  assert.equal(game.mode, 'gameover');
  assert.equal(game.player.hull, 0);
  assert.ok(events.gameOver !== null);
});
