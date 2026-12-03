import { BOSS_ROSTER, SHIP_CLASSES, UPGRADES } from './constants.js';

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

function distSq(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

function pickRandomUpgrades(count = 3) {
  const pool = [...UPGRADES];
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, count);
}

export class SpaceGame {
  constructor(renderer, sound, callbacks) {
    this.renderer = renderer;
    this.sound = sound;
    this.cb = callbacks;

    this.mode = 'title'; // 'title' | 'playing' | 'paused' | 'upgrade' | 'gameover'
    this.time = 0;
    this.reducedMotion = false;
    this.autoFire = true;
    this.mouseSteer = false;

    this.input = {
      up: false,
      down: false,
      left: false,
      right: false,
      fire: false,
      stickX: 0,
      stickY: 0,
      pointerActive: false,
      pointerX: 640,
      pointerY: 500,
    };

    this.resetWorldState('vanguard');
  }

  resetWorldState(shipId) {
    const ship = SHIP_CLASSES.find((s) => s.id === shipId) ?? SHIP_CLASSES[0];
    const w = this.renderer.width;
    const h = this.renderer.height;

    this.shipClass = ship;
    this.player = {
      shipId: ship.id,
      shipName: ship.name,
      color: ship.color,
      wingColor: ship.wingColor,
      x: w * 0.5,
      y: h * 0.78,
      vx: 0,
      vy: 0,
      radius: 15,
      hull: ship.maxHull,
      maxHull: ship.maxHull,
      shield: ship.maxShield,
      maxShield: ship.maxShield,
      shieldRegenDelay: 0,
      shieldRegenRate: 7,
      shieldFlash: 0,
      baseSpeed: ship.speed,
      speedMultiplier: 1,
      baseFireRate: ship.fireRate,
      fireRateMultiplier: 1,
      fireCooldown: 0,
      baseDamage: ship.damage,
      damageMultiplier: 1,
      weaponMode: ship.weaponMode,
      extraBarrels: 0,
      pierceCount: 0,
      bulletSpeedMultiplier: 1,
      missileLevel: 0,
      missileCooldown: 0,
      droneCount: 0,
      droneCooldown: 0,
      dashCooldownBase: ship.dashCooldown,
      dashCooldownMultiplier: 1,
      dashCooldownLeft: 0,
      dashTimer: 0,
      invulnTimer: 1.0,
      empCharge: 35,
      empChargeMultiplier: 1,
      empDamageMultiplier: 1,
      overchargeTimer: 0,
    };

    this.score = 0;
    this.wave = 1;
    this.kills = 0;
    this.combo = 1;
    this.comboTimer = 0;
    this.maxCombo = 1;

    this.enemies = [];
    this.boss = null;
    this.playerBullets = [];
    this.enemyBullets = [];
    this.pickups = [];
    this.particles = [];
    this.shockwaves = [];
    this.floatingTexts = [];

    this.spawnQueue = [];
    this.spawnTimer = 0;
    this.waveCooldown = 0;
    this.warpFactor = 1;
    this.shakeTime = 0;
    this.shakeIntensity = 0;
  }

  startNewRun(shipId) {
    this.resetWorldState(shipId);
    this.mode = 'playing';
    this.startWave(1);
    this.syncHud();
  }

  setPaused(paused) {
    if (paused && this.mode === 'playing') {
      this.mode = 'paused';
    } else if (!paused && this.mode === 'paused') {
      this.mode = 'playing';
    }
  }

  startWave(waveNum) {
    this.wave = waveNum;
    this.warpFactor = 1.25;
    this.spawnQueue = [];
    this.spawnTimer = 0.6;

    const isBossWave = waveNum % 5 === 0;
    if (isBossWave) {
      this.cb.onWaveBanner?.(`SECTOR ${String(waveNum).padStart(2, '0')} // BOSS`, `WAVE ${waveNum}`);
      this.cb.onAnnounce?.(`Warning: Sector Dreadnought incoming on Wave ${waveNum}`);
      this.sound.playBossAlert();
      this.spawnBoss(waveNum);
      return;
    }

    this.cb.onWaveBanner?.(`SECTOR ${String(waveNum).padStart(2, '0')}`, `WAVE ${waveNum}`);
    this.cb.onAnnounce?.(`Wave ${waveNum} started`);

    const count = 6 + waveNum * 3;
    for (let i = 0; i < count; i += 1) {
      const roll = Math.random();
      let kind = 'scout';
      if (waveNum >= 2 && roll > 0.72) kind = 'orbiter';
      if (waveNum >= 3 && roll > 0.85) kind = 'kamikaze';
      if (waveNum >= 4 && roll > 0.92) kind = 'corvette';
      if (roll < 0.2) kind = 'asteroid';
      this.spawnQueue.push(kind);
    }
  }

  spawnBoss(waveNum) {
    const tier = Math.floor(waveNum / 5) - 1;
    const blueprint = BOSS_ROSTER[tier % BOSS_ROSTER.length];
    const scale = 1 + tier * 0.45;
    const hp = Math.round(blueprint.baseHp * scale);

    this.boss = {
      name: blueprint.name,
      color: blueprint.color,
      accent: blueprint.accent,
      x: this.renderer.width * 0.5,
      y: -90,
      targetY: Math.max(195, Math.min(235, this.renderer.height * 0.3)),
      vx: 110,
      radius: blueprint.radius,
      hp,
      maxHp: hp,
      hitFlash: 0,
      patternTimer: 1.4,
      spiralAngle: 0,
      laserState: 'idle', // 'idle' | 'charge' | 'fire'
      laserTimer: 5.5,
    };
    this.cb.onBossUpdate?.(this.boss);
  }

  spawnEnemy(kind) {
    const w = this.renderer.width;
    const x = 48 + Math.random() * (w - 96);
    const waveScale = 1 + (this.wave - 1) * 0.14;

    if (kind === 'asteroid') {
      this.createAsteroid(x, -36, 26, waveScale);
      return;
    }

    if (kind === 'scout') {
      const hp = Math.round(28 * waveScale);
      this.enemies.push({
        kind,
        x,
        y: -24,
        vx: (Math.random() - 0.5) * 90,
        vy: 145 + Math.random() * 50,
        radius: 14,
        hp,
        maxHp: hp,
        color: '#f43f5e',
        score: 75,
        fireTimer: 1.3 + Math.random() * 1.4,
        hitFlash: 0,
        angle: 0,
        telegraphTimer: 0,
      });
    } else if (kind === 'orbiter') {
      const hp = Math.round(52 * waveScale);
      this.enemies.push({
        kind,
        x,
        y: -26,
        vx: (Math.random() < 0.5 ? -1 : 1) * 115,
        vy: 75,
        targetY: 110 + Math.random() * (this.renderer.height * 0.28),
        radius: 17,
        hp,
        maxHp: hp,
        color: '#f59e0b',
        score: 130,
        fireTimer: 0.9 + Math.random() * 0.9,
        hitFlash: 0,
        angle: 0,
        telegraphTimer: 0,
      });
    } else if (kind === 'kamikaze') {
      const hp = Math.round(36 * waveScale);
      this.enemies.push({
        kind,
        x,
        y: -24,
        vx: 0,
        vy: 115,
        radius: 14,
        hp,
        maxHp: hp,
        color: '#fb7185',
        score: 140,
        fireTimer: 99,
        hitFlash: 0,
        angle: 0,
        telegraphTimer: 0.9 + Math.random() * 0.6,
        telegraphTarget: null,
        charging: false,
      });
    } else if (kind === 'corvette') {
      const hp = Math.round(135 * waveScale);
      this.enemies.push({
        kind,
        x,
        y: -36,
        vx: (Math.random() < 0.5 ? -1 : 1) * 65,
        vy: 52,
        targetY: 95 + Math.random() * 90,
        radius: 26,
        hp,
        maxHp: hp,
        color: '#a855f7',
        score: 260,
        fireTimer: 1.2,
        hitFlash: 0,
        angle: 0,
        telegraphTimer: 0,
      });
    }
  }

  createAsteroid(x, y, radius, waveScale = 1) {
    const verts = [];
    const sides = 8;
    for (let i = 0; i < sides; i += 1) {
      verts.push({
        a: (i / sides) * Math.PI * 2,
        r: radius * (0.76 + Math.random() * 0.36),
      });
    }
    const hp = Math.round(radius * 1.9 * waveScale);
    this.enemies.push({
      kind: 'asteroid',
      x,
      y,
      vx: (Math.random() - 0.5) * 60,
      vy: 85 + Math.random() * 55,
      radius,
      hp,
      maxHp: hp,
      rot: Math.random() * Math.PI * 2,
      rotSpeed: (Math.random() - 0.5) * 2.2,
      vertices: verts,
      score: radius > 18 ? 90 : 45,
      hitFlash: 0,
      telegraphTimer: 0,
    });
  }

  triggerDash() {
    if (this.mode !== 'playing') return;
    const p = this.player;
    if (p.dashCooldownLeft > 0) return;

    p.dashCooldownLeft = p.dashCooldownBase * p.dashCooldownMultiplier;
    p.dashTimer = 0.22;
    p.invulnTimer = Math.max(p.invulnTimer, 0.36);

    let dx = (this.input.right ? 1 : 0) - (this.input.left ? 1 : 0) + this.input.stickX;
    let dy = (this.input.down ? 1 : 0) - (this.input.up ? 1 : 0) + this.input.stickY;
    const mag = Math.hypot(dx, dy);
    if (mag > 0.05) {
      dx /= mag;
      dy /= mag;
    } else {
      dx = 0;
      dy = -1;
    }
    p.vx = dx * 980;
    p.vy = dy * 980;

    // Clear nearby enemy projectiles with kinetic burst
    this.enemyBullets = this.enemyBullets.filter((b) => distSq(b.x, b.y, p.x, p.y) > 110 * 110);
    this.shockwaves.push({
      x: p.x,
      y: p.y,
      radius: 16,
      maxRadius: 115,
      duration: 0.28,
      age: 0,
      color: '#38bdf8',
      lineWidth: 5,
    });
    this.sound.playDash();
  }

  triggerEmp() {
    if (this.mode !== 'playing') return;
    const p = this.player;
    if (p.empCharge < 100) return;

    p.empCharge = 0;
    const empRadius = 290 * p.empDamageMultiplier;
    const empDmg = 135 * p.empDamageMultiplier;

    // Wipe enemy bullets on screen
    this.enemyBullets = [];
    this.shockwaves.push({
      x: p.x,
      y: p.y,
      radius: 20,
      maxRadius: empRadius,
      duration: 0.45,
      age: 0,
      color: '#fbbf24',
      lineWidth: 8,
    });
    this.addShake(0.22, 10);
    this.sound.playEmp();

    for (const e of this.enemies) {
      if (distSq(e.x, e.y, p.x, p.y) <= empRadius * empRadius) {
        this.damageEnemy(e, empDmg);
      }
    }
    if (this.boss) {
      this.damageBoss(empDmg * 1.15);
    }
  }

  applyUpgrade(upgrade) {
    upgrade.apply(this.player);
    this.mode = 'playing';
    this.startWave(this.wave + 1);
    this.syncHud();
  }

  step(rawDt) {
    const dt = Math.min(rawDt, 0.05);
    this.time += dt;

    if (this.mode === 'title') {
      this.renderer.updateBackdrop(dt, 1, this.reducedMotion);
      this.renderer.render(this);
      return;
    }

    if (this.mode !== 'playing') {
      this.renderer.render(this);
      return;
    }

    this.renderer.updateBackdrop(dt, this.warpFactor, this.reducedMotion);
    this.warpFactor = Math.max(1, this.warpFactor - dt * 1.8);

    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
    }

    this.updatePlayer(dt);
    this.updateWaveSpawner(dt);
    this.updateEnemies(dt);
    this.updateBoss(dt);
    this.updateBullets(dt);
    this.updatePickups(dt);
    this.updateParticles(dt);
    this.syncHud();
    this.renderer.render(this);
  }

  updatePlayer(dt) {
    const p = this.player;
    const w = this.renderer.width;
    const h = this.renderer.height;

    p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    p.dashCooldownLeft = Math.max(0, p.dashCooldownLeft - dt);
    p.dashTimer = Math.max(0, p.dashTimer - dt);
    p.shieldFlash = Math.max(0, p.shieldFlash - dt * 2.5);
    p.overchargeTimer = Math.max(0, p.overchargeTimer - dt);
    p.fireCooldown = Math.max(0, p.fireCooldown - dt);
    p.missileCooldown = Math.max(0, p.missileCooldown - dt);
    p.droneCooldown = Math.max(0, p.droneCooldown - dt);

    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) {
        this.combo = 1;
      }
    }

    // Passive shield regeneration
    if (p.shieldRegenDelay > 0) {
      p.shieldRegenDelay -= dt;
    } else if (p.shield < p.maxShield) {
      p.shield = Math.min(p.maxShield, p.shield + p.shieldRegenRate * dt);
    }

    // Movement
    if (p.dashTimer <= 0) {
      const speed = p.baseSpeed * p.speedMultiplier;
      let moveX = (this.input.right ? 1 : 0) - (this.input.left ? 1 : 0) + this.input.stickX;
      let moveY = (this.input.down ? 1 : 0) - (this.input.up ? 1 : 0) + this.input.stickY;

      if (this.mouseSteer && this.input.pointerActive && Math.hypot(moveX, moveY) < 0.05) {
        const dx = this.input.pointerX - p.x;
        const dy = this.input.pointerY - p.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 8) {
          moveX = clamp(dx / 90, -1, 1);
          moveY = clamp(dy / 90, -1, 1);
        }
      }

      const mag = Math.hypot(moveX, moveY);
      if (mag > 1) {
        moveX /= mag;
        moveY /= mag;
      }

      const targetVx = moveX * speed;
      const targetVy = moveY * speed;
      const accel = 14 * dt;
      p.vx += (targetVx - p.vx) * Math.min(1, accel);
      p.vy += (targetVy - p.vy) * Math.min(1, accel);
    }

    p.x = clamp(p.x + p.vx * dt, 22, w - 22);
    p.y = clamp(p.y + p.vy * dt, 58, h - 26);

    // Thruster exhaust particles
    if (!this.reducedMotion && Math.random() < 0.7) {
      this.particles.push({
        x: p.x + (Math.random() - 0.5) * 6,
        y: p.y + 19,
        vx: (Math.random() - 0.5) * 28,
        vy: 110 + Math.random() * 60,
        size: p.dashTimer > 0 ? 4.2 : 2.6,
        color: p.dashTimer > 0 ? '#fde047' : p.color,
        life: 0.24,
        age: 0,
      });
    }

    // Primary fire
    const wantsFire = this.autoFire || this.input.fire;
    if (wantsFire && p.fireCooldown <= 0) {
      const surgeMult = p.overchargeTimer > 0 ? 0.55 : 1;
      p.fireCooldown = p.baseFireRate * p.fireRateMultiplier * surgeMult;
      this.firePrimaryWeapons();
    }

    // Homing micro-missiles
    if (p.missileLevel > 0 && p.missileCooldown <= 0 && (this.enemies.length > 0 || this.boss)) {
      p.missileCooldown = Math.max(0.75, 2.2 - p.missileLevel * 0.32);
      const salvo = p.missileLevel >= 3 ? 2 : 1;
      for (let i = 0; i < salvo; i += 1) {
        const side = i === 0 ? -16 : 16;
        this.playerBullets.push({
          kind: 'missile',
          x: p.x + side,
          y: p.y - 8,
          vx: side * 8,
          vy: -340,
          damage: 34 * p.damageMultiplier,
          radius: 6,
          pierce: 0,
          life: 3.2,
          color: '#fde047',
        });
      }
      this.sound.playMissile();
    }

    // Orbital sentinel drones
    if (p.droneCount > 0 && p.droneCooldown <= 0 && (this.enemies.length > 0 || this.boss)) {
      p.droneCooldown = 0.42;
      for (let i = 0; i < p.droneCount; i += 1) {
        const angle = this.time * 2.4 + (i * Math.PI * 2) / p.droneCount;
        const dx = p.x + Math.cos(angle) * 44;
        const dy = p.y + Math.sin(angle) * 44;
        const target = this.findNearestTarget(dx, dy);
        if (target) {
          const ang = Math.atan2(target.y - dy, target.x - dx);
          this.playerBullets.push({
            kind: 'pulse',
            x: dx,
            y: dy,
            vx: Math.cos(ang) * 760,
            vy: Math.sin(ang) * 760,
            damage: 11 * p.damageMultiplier,
            radius: 4,
            pierce: 0,
            life: 1.5,
            color: '#a5f3fc',
          });
        }
      }
    }
  }

  firePrimaryWeapons() {
    const p = this.player;
    const speed = 820 * p.bulletSpeedMultiplier;
    const dmg = p.baseDamage * p.damageMultiplier;
    const extra = p.extraBarrels;

    if (p.weaponMode === 'twin') {
      const offsets = [-9, 9];
      for (const ox of offsets) {
        this.spawnPlayerBolt(p.x + ox, p.y - 16, 0, -speed, dmg, 'pulse', p.color);
      }
      for (let i = 1; i <= extra; i += 1) {
        const angle = -Math.PI / 2 + (i % 2 === 0 ? 1 : -1) * Math.ceil(i / 2) * 0.11;
        this.spawnPlayerBolt(p.x, p.y - 18, Math.cos(angle) * speed, Math.sin(angle) * speed, dmg * 0.85, 'pulse', p.color);
      }
      this.sound.playShot(0);
    } else if (p.weaponMode === 'spread') {
      const total = 3 + extra;
      const arc = 0.34 + extra * 0.05;
      for (let i = 0; i < total; i += 1) {
        const t = total === 1 ? 0 : i / (total - 1) - 0.5;
        const angle = -Math.PI / 2 + t * arc;
        this.spawnPlayerBolt(p.x, p.y - 18, Math.cos(angle) * speed, Math.sin(angle) * speed, dmg, 'pulse', p.color);
      }
      this.sound.playShot(120);
    } else {
      // Titan Lance
      this.spawnPlayerBolt(p.x, p.y - 22, 0, -speed * 1.12, dmg, 'lance', '#fbbf24', 1);
      for (let i = 1; i <= extra; i += 1) {
        const sign = i % 2 === 0 ? 1 : -1;
        const rank = Math.ceil(i / 2);
        this.spawnPlayerBolt(p.x + sign * rank * 14, p.y - 12, sign * 45 * rank, -speed, dmg * 0.72, 'pulse', '#fb923c');
      }
      this.sound.playShot(-140);
    }
  }

  spawnPlayerBolt(x, y, vx, vy, damage, kind, color, bonusPierce = 0) {
    this.playerBullets.push({
      kind,
      x,
      y,
      vx,
      vy,
      damage,
      radius: kind === 'lance' ? 6 : 4.5,
      pierce: this.player.pierceCount + bonusPierce,
      hitSet: new Set(),
      life: 1.8,
      color,
    });
  }

  updateWaveSpawner(dt) {
    if (this.spawnQueue.length > 0) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        const nextKind = this.spawnQueue.shift();
        this.spawnEnemy(nextKind);
        this.spawnTimer = Math.max(0.32, 0.92 - this.wave * 0.045);
      }
      return;
    }

    if (this.enemies.length === 0 && !this.boss) {
      this.waveCooldown += dt;
      if (this.waveCooldown >= 0.9) {
        this.waveCooldown = 0;
        this.mode = 'upgrade';
        this.warpFactor = 3.2;
        const options = pickRandomUpgrades(3);
        this.cb.onUpgradePrompt?.(options, this.wave);
      }
    }
  }

  updateEnemies(dt) {
    const w = this.renderer.width;
    const h = this.renderer.height;
    const p = this.player;

    for (const e of this.enemies) {
      e.hitFlash = Math.max(0, e.hitFlash - dt * 6);

      if (e.kind === 'asteroid') {
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        e.rot += e.rotSpeed * dt;
      } else if (e.kind === 'scout') {
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        if (e.x < 24 || e.x > w - 24) e.vx *= -1;
        e.fireTimer -= dt;
        if (e.fireTimer <= 0 && e.y > 40 && e.y < h * 0.65) {
          e.fireTimer = 2.0;
          this.fireEnemyAimed(e.x, e.y, 240, 1, 0);
        }
      } else if (e.kind === 'orbiter') {
        if (e.y < e.targetY) e.y += e.vy * dt;
        e.x += e.vx * dt;
        if (e.x < 34 || e.x > w - 34) e.vx *= -1;
        e.fireTimer -= dt;
        if (e.fireTimer <= 0) {
          e.fireTimer = 1.65;
          this.fireEnemyAimed(e.x, e.y, 255, 2, 0.22);
        }
      } else if (e.kind === 'kamikaze') {
        if (!e.charging) {
          e.y += e.vy * dt;
          e.telegraphTimer -= dt;
          e.telegraphTarget = { x: p.x, y: p.y };
          e.angle = Math.atan2(p.y - e.y, p.x - e.x) - Math.PI / 2;
          if (e.telegraphTimer <= 0) {
            e.charging = true;
            const ang = Math.atan2(p.y - e.y, p.x - e.x);
            e.vx = Math.cos(ang) * 430;
            e.vy = Math.sin(ang) * 430;
            e.telegraphTarget = null;
          }
        } else {
          e.x += e.vx * dt;
          e.y += e.vy * dt;
        }
      } else if (e.kind === 'corvette') {
        if (e.y < e.targetY) e.y += e.vy * dt;
        e.x += e.vx * dt;
        if (e.x < 48 || e.x > w - 48) e.vx *= -1;
        e.fireTimer -= dt;
        if (e.fireTimer <= 0) {
          e.fireTimer = 1.85;
          this.fireEnemyAimed(e.x, e.y, 235, 3, 0.24);
        }
      }

      // Contact collision with player
      const hitDist = e.radius + p.radius;
      if (distSq(e.x, e.y, p.x, p.y) < hitDist * hitDist) {
        this.damagePlayer(e.kind === 'asteroid' ? 22 : 26);
        this.damageEnemy(e, 999);
      }
    }

    // Remove off-screen or dead enemies
    this.enemies = this.enemies.filter((e) => e.hp > 0 && e.y < h + 90 && e.x > -90 && e.x < w + 90);
  }

  updateBoss(dt) {
    const boss = this.boss;
    if (!boss) return;

    const w = this.renderer.width;
    const p = this.player;
    boss.hitFlash = Math.max(0, boss.hitFlash - dt * 6);

    if (boss.y < boss.targetY) {
      boss.y += 95 * dt;
    } else {
      boss.x += boss.vx * dt;
      if (boss.x < boss.radius + 30 || boss.x > w - boss.radius - 30) {
        boss.vx *= -1;
      }
    }

    // Spiral & fan bullet patterns
    boss.patternTimer -= dt;
    if (boss.patternTimer <= 0) {
      const enraged = boss.hp < boss.maxHp * 0.5;
      boss.patternTimer = enraged ? 0.85 : 1.15;
      boss.spiralAngle += 0.45;
      const spokes = enraged ? 8 : 6;
      for (let i = 0; i < spokes; i += 1) {
        const ang = boss.spiralAngle + (i * Math.PI * 2) / spokes;
        this.enemyBullets.push({
          x: boss.x,
          y: boss.y + 10,
          vx: Math.cos(ang) * 215,
          vy: Math.sin(ang) * 215,
          radius: 5.5,
          damage: 18,
          color: boss.color,
        });
      }
      this.fireEnemyAimed(boss.x, boss.y + 20, 265, enraged ? 5 : 3, 0.18, '#fde047');
    }

    // Telegraphed vertical plasma beam
    boss.laserTimer -= dt;
    if (boss.laserState === 'idle' && boss.laserTimer <= 0) {
      boss.laserState = 'charge';
      boss.laserTimer = 1.15;
    } else if (boss.laserState === 'charge' && boss.laserTimer <= 0) {
      boss.laserState = 'fire';
      boss.laserTimer = 0.85;
      this.sound.playBossAlert();
    } else if (boss.laserState === 'fire') {
      if (Math.abs(p.x - boss.x) < 22 && p.y > boss.y) {
        this.damagePlayer(28);
      }
      if (boss.laserTimer <= 0) {
        boss.laserState = 'idle';
        boss.laserTimer = 5.0;
      }
    }

    if (distSq(boss.x, boss.y, p.x, p.y) < (boss.radius + p.radius) ** 2) {
      this.damagePlayer(30);
    }

    this.cb.onBossUpdate?.(boss);
  }

  fireEnemyAimed(x, y, speed, count, spread, color = '#fb7185') {
    const base = Math.atan2(this.player.y - y, this.player.x - x);
    for (let i = 0; i < count; i += 1) {
      const offset = count === 1 ? 0 : (i / (count - 1) - 0.5) * spread * count;
      const ang = base + offset;
      this.enemyBullets.push({
        x,
        y,
        vx: Math.cos(ang) * speed,
        vy: Math.sin(ang) * speed,
        radius: 4.8,
        damage: 14 + Math.floor(this.wave * 0.6),
        color,
      });
    }
  }

  updateBullets(dt) {
    const w = this.renderer.width;
    const h = this.renderer.height;
    const p = this.player;

    // Player bullets
    for (const b of this.playerBullets) {
      b.life -= dt;
      if (b.kind === 'missile') {
        const target = this.findNearestTarget(b.x, b.y);
        if (target) {
          const desired = Math.atan2(target.y - b.y, target.x - b.x);
          const cur = Math.atan2(b.vy, b.vx);
          let diff = desired - cur;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          const nextAng = cur + clamp(diff, -5.5 * dt, 5.5 * dt);
          const spd = 490;
          b.vx = Math.cos(nextAng) * spd;
          b.vy = Math.sin(nextAng) * spd;
        }
      }

      b.x += b.vx * dt;
      b.y += b.vy * dt;

      // Hit enemies
      for (const e of this.enemies) {
        if (e.hp <= 0 || b.hitSet?.has(e)) continue;
        const r = e.radius + b.radius;
        if (distSq(b.x, b.y, e.x, e.y) <= r * r) {
          this.damageEnemy(e, b.damage);
          b.hitSet?.add(e);
          if (b.pierce > 0) {
            b.pierce -= 1;
          } else {
            b.life = 0;
            break;
          }
        }
      }

      // Hit boss
      if (b.life > 0 && this.boss && !b.hitSet?.has(this.boss)) {
        const r = this.boss.radius + b.radius;
        if (distSq(b.x, b.y, this.boss.x, this.boss.y) <= r * r) {
          this.damageBoss(b.damage);
          b.life = 0;
        }
      }
    }

    this.playerBullets = this.playerBullets.filter(
      (b) => b.life > 0 && b.x > -40 && b.x < w + 40 && b.y > -40 && b.y < h + 40,
    );

    // Enemy bullets
    for (const b of this.enemyBullets) {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      const r = p.radius + b.radius - 2;
      if (distSq(b.x, b.y, p.x, p.y) <= r * r) {
        this.damagePlayer(b.damage);
        b.dead = true;
      }
    }

    this.enemyBullets = this.enemyBullets.filter(
      (b) => !b.dead && b.x > -40 && b.x < w + 40 && b.y > -40 && b.y < h + 40,
    );
  }

  damageEnemy(e, amount) {
    if (e.hp <= 0) return;
    e.hp -= amount;
    e.hitFlash = 1;
    this.sound.playHit();

    if (e.hp <= 0) {
      this.kills += 1;
      this.combo = Math.min(8, this.combo + 0.25);
      this.comboTimer = 3.2;
      this.maxCombo = Math.max(this.maxCombo, Math.floor(this.combo));

      const pts = Math.round(e.score * Math.floor(this.combo));
      this.score += pts;
      this.player.empCharge = Math.min(100, this.player.empCharge + 7 * this.player.empChargeMultiplier);

      this.spawnExplosion(e.x, e.y, e.color || '#cbd5e1', e.kind === 'corvette' ? 18 : 10);
      this.floatingTexts.push({
        x: e.x,
        y: e.y - 8,
        text: `+${pts}`,
        color: '#e0f2fe',
        life: 0.65,
        age: 0,
      });

      this.sound.playExplosion(e.kind === 'corvette');

      if (e.kind === 'asteroid' && e.radius > 18) {
        this.createAsteroid(e.x - 10, e.y, 13, 1);
        this.createAsteroid(e.x + 10, e.y, 13, 1);
      }

      this.maybeDropPickup(e.x, e.y);
    }
  }

  damageBoss(amount) {
    const boss = this.boss;
    if (!boss) return;
    boss.hp -= amount;
    boss.hitFlash = 1;
    this.sound.playHit();

    if (boss.hp <= 0) {
      const pts = 1800 * this.wave;
      this.score += pts;
      this.kills += 1;
      this.player.empCharge = 100;
      this.spawnExplosion(boss.x, boss.y, boss.accent, 34);
      this.shockwaves.push({
        x: boss.x,
        y: boss.y,
        radius: 20,
        maxRadius: 240,
        duration: 0.55,
        age: 0,
        color: boss.accent,
        lineWidth: 10,
      });
      this.addShake(0.32, 14);
      this.sound.playExplosion(true);
      this.floatingTexts.push({
        x: boss.x,
        y: boss.y,
        text: `BOSS SHATTERED +${pts}`,
        color: '#fde047',
        life: 1.2,
        age: 0,
      });
      for (let i = 0; i < 4; i += 1) {
        this.maybeDropPickup(boss.x + (Math.random() - 0.5) * 60, boss.y + (Math.random() - 0.5) * 40, true);
      }
      this.boss = null;
      this.cb.onBossUpdate?.(null);
    }
  }

  damagePlayer(amount) {
    const p = this.player;
    if (p.invulnTimer > 0 || this.mode !== 'playing') return;

    p.invulnTimer = 0.55;
    p.shieldRegenDelay = 3.2;
    this.combo = 1;
    this.comboTimer = 0;

    if (p.shield > 0) {
      const absorbed = Math.min(p.shield, amount);
      p.shield -= absorbed;
      const leftover = amount - absorbed;
      p.hull -= leftover;
      p.shieldFlash = 1;
    } else {
      p.hull -= amount;
    }

    this.addShake(0.2, 9);
    this.sound.playDamage();
    this.spawnExplosion(p.x, p.y, '#fb7185', 8);

    if (p.hull <= 0) {
      p.hull = 0;
      this.mode = 'gameover';
      this.spawnExplosion(p.x, p.y, '#fde047', 30);
      this.sound.playExplosion(true);
      this.syncHud();
      this.cb.onAnnounce?.(`Ship destroyed on Wave ${this.wave}. Final score ${this.score}.`);
      this.cb.onGameOver?.({
        score: this.score,
        wave: this.wave,
        kills: this.kills,
        maxCombo: this.maxCombo,
        shipName: p.shipName,
      });
    }
  }

  maybeDropPickup(x, y, force = false) {
    const roll = Math.random();
    if (!force && roll > 0.34) return;
    let kind = 'energy';
    if (roll < 0.06) kind = 'hull';
    else if (roll < 0.13) kind = 'shield';
    else if (roll < 0.17) kind = 'overcharge';

    this.pickups.push({
      x,
      y,
      vy: 65,
      radius: 7,
      kind,
      life: 10,
    });
  }

  updatePickups(dt) {
    const p = this.player;
    for (const item of this.pickups) {
      item.life -= dt;
      const d2 = distSq(item.x, item.y, p.x, p.y);
      if (d2 < 160 * 160) {
        const ang = Math.atan2(p.y - item.y, p.x - item.x);
        item.x += Math.cos(ang) * 320 * dt;
        item.y += Math.sin(ang) * 320 * dt;
      } else {
        item.y += item.vy * dt;
      }

      if (d2 < (p.radius + item.radius + 8) ** 2) {
        item.collected = true;
        if (item.kind === 'energy') {
          this.score += 50;
          p.empCharge = Math.min(100, p.empCharge + 10 * p.empChargeMultiplier);
          this.sound.playPickup(false);
        } else if (item.kind === 'shield') {
          p.shield = Math.min(p.maxShield, p.shield + 25);
          this.floatingTexts.push({ x: p.x, y: p.y - 16, text: '+25 SHIELD', color: '#60a5fa', life: 0.8, age: 0 });
          this.sound.playPickup(true);
        } else if (item.kind === 'hull') {
          p.hull = Math.min(p.maxHull, p.hull + 20);
          this.floatingTexts.push({ x: p.x, y: p.y - 16, text: '+20 HULL', color: '#34d399', life: 0.8, age: 0 });
          this.sound.playPickup(true);
        } else if (item.kind === 'overcharge') {
          p.overchargeTimer = 5.5;
          this.floatingTexts.push({ x: p.x, y: p.y - 16, text: 'OVERCHARGE!', color: '#fbbf24', life: 0.9, age: 0 });
          this.sound.playPickup(true);
        }
      }
    }

    this.pickups = this.pickups.filter((i) => !i.collected && i.life > 0 && i.y < this.renderer.height + 30);
  }

  updateParticles(dt) {
    for (const pt of this.particles) {
      pt.age += dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
    }
    this.particles = this.particles.filter((pt) => pt.age < pt.life);

    for (const sw of this.shockwaves) {
      sw.age += dt;
      sw.radius = (sw.age / sw.duration) * sw.maxRadius;
    }
    this.shockwaves = this.shockwaves.filter((sw) => sw.age < sw.duration);

    for (const ft of this.floatingTexts) {
      ft.age += dt;
      ft.y -= 28 * dt;
    }
    this.floatingTexts = this.floatingTexts.filter((ft) => ft.age < ft.life);
  }

  spawnExplosion(x, y, color, count) {
    const n = this.reducedMotion ? Math.ceil(count * 0.4) : count;
    for (let i = 0; i < n; i += 1) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 45 + Math.random() * 190;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: 2.2 + Math.random() * 3.4,
        color,
        life: 0.3 + Math.random() * 0.35,
        age: 0,
      });
    }
  }

  findNearestTarget(x, y) {
    let best = this.boss;
    let bestD2 = best ? distSq(x, y, best.x, best.y) : Infinity;
    for (const e of this.enemies) {
      if (e.y < 0) continue;
      const d2 = distSq(x, y, e.x, e.y);
      if (d2 < bestD2) {
        bestD2 = d2;
        best = e;
      }
    }
    return best;
  }

  addShake(duration, intensity) {
    if (this.reducedMotion) return;
    this.shakeTime = Math.max(this.shakeTime, duration);
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
  }

  syncHud() {
    this.cb.onHudUpdate?.({
      hull: Math.ceil(this.player.hull),
      maxHull: this.player.maxHull,
      shield: Math.ceil(this.player.shield),
      maxShield: this.player.maxShield,
      dashReadyPct:
        this.player.dashCooldownLeft <= 0
          ? 100
          : Math.round((1 - this.player.dashCooldownLeft / (this.player.dashCooldownBase * this.player.dashCooldownMultiplier)) * 100),
      empCharge: Math.floor(this.player.empCharge),
      wave: this.wave,
      score: this.score,
      combo: Math.floor(this.combo),
      kills: this.kills,
    });
  }
}
