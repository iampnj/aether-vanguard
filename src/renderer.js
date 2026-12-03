export class GameRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.width = 1280;
    this.height = 720;
    this.dpr = 1;
    this.stars = [];
    this.nebulae = [];
    this.planet = null;
    this.initBackdrop(1280, 720);
  }

  resize(cssWidth, cssHeight) {
    const w = Math.max(320, Math.floor(cssWidth));
    const h = Math.max(320, Math.floor(cssHeight));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = w;
    this.height = h;
    this.dpr = dpr;
    this.canvas.width = Math.floor(w * dpr);
    this.canvas.height = Math.floor(h * dpr);
    this.initBackdrop(w, h);
  }

  initBackdrop(w, h) {
    const count = Math.min(180, Math.max(70, Math.floor((w * h) / 9000)));
    this.stars = Array.from({ length: count }, (_, i) => {
      const layer = (i % 3) + 1;
      return {
        x: Math.random() * w,
        y: Math.random() * h,
        layer,
        size: layer === 3 ? 2.1 : layer === 2 ? 1.4 : 0.9,
        speed: layer === 3 ? 85 : layer === 2 ? 42 : 18,
        alpha: 0.35 + layer * 0.2,
        phase: Math.random() * Math.PI * 2,
      };
    });

    this.nebulae = [
      { x: w * 0.22, y: h * 0.28, r: Math.max(w, h) * 0.34, color: 'rgba(56, 189, 248, 0.08)' },
      { x: w * 0.78, y: h * 0.65, r: Math.max(w, h) * 0.38, color: 'rgba(99, 102, 241, 0.09)' },
      { x: w * 0.52, y: h * 0.14, r: Math.max(w, h) * 0.28, color: 'rgba(244, 63, 94, 0.05)' },
    ];

    this.planet = {
      x: w * 0.82,
      y: h * 0.24,
      r: Math.min(w, h) * 0.085,
    };
  }

  updateBackdrop(dt, warpFactor = 1, reducedMotion = false) {
    const speedMult = reducedMotion ? 0.35 : warpFactor;
    for (const s of this.stars) {
      s.y += s.speed * speedMult * dt;
      s.phase += dt * 1.8;
      if (s.y > this.height + 12) {
        s.y = -12;
        s.x = Math.random() * this.width;
      }
    }
    if (this.planet && !reducedMotion) {
      this.planet.y += 4 * dt;
      if (this.planet.y - this.planet.r * 1.8 > this.height) {
        this.planet.y = -this.planet.r * 2;
        this.planet.x = this.width * (0.18 + Math.random() * 0.68);
      }
    }
  }

  render(state) {
    const { ctx, width, height, dpr } = this;
    ctx.save();
    ctx.scale(dpr, dpr);

    // Space void background
    const bgGrad = ctx.createRadialGradient(width * 0.5, height * 0.35, 30, width * 0.5, height * 0.5, Math.max(width, height) * 0.85);
    bgGrad.addColorStop(0, '#0b1330');
    bgGrad.addColorStop(0.55, '#060a1d');
    bgGrad.addColorStop(1, '#03050f');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    // Nebulae clouds
    for (const n of this.nebulae) {
      const grad = ctx.createRadialGradient(n.x, n.y, 10, n.x, n.y, n.r);
      grad.addColorStop(0, n.color);
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Distant ringed planet
    if (this.planet) {
      this.drawPlanet(ctx, this.planet);
    }

    // Camera shake
    if (state.shakeTime > 0 && !state.reducedMotion) {
      const mag = state.shakeIntensity * (state.shakeTime / 0.25);
      const sx = (Math.random() - 0.5) * mag;
      const sy = (Math.random() - 0.5) * mag;
      ctx.translate(sx, sy);
    }

    // Parallax stars
    const warp = state.warpFactor ?? 1;
    for (const s of this.stars) {
      const twinkle = state.reducedMotion ? 1 : 0.78 + 0.22 * Math.sin(s.phase);
      ctx.fillStyle = `rgba(226, 232, 240, ${(s.alpha * twinkle).toFixed(3)})`;
      if (warp > 1.8 && !state.reducedMotion) {
        const streakLen = Math.min(28, s.layer * warp * 3.5);
        ctx.fillRect(s.x, s.y - streakLen, s.size, streakLen + s.size);
      } else {
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Shockwaves (EMP / Dash)
    for (const wave of state.shockwaves) {
      const progress = wave.age / wave.duration;
      const alpha = Math.max(0, 1 - progress);
      ctx.save();
      ctx.strokeStyle = wave.color;
      ctx.globalAlpha = alpha * 0.85;
      ctx.lineWidth = Math.max(1.5, (1 - progress) * wave.lineWidth);
      ctx.beginPath();
      ctx.arc(wave.x, wave.y, wave.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Pickups
    for (const p of state.pickups) {
      this.drawPickup(ctx, p);
    }

    // Enemy telegraphs (beams & charges)
    for (const e of state.enemies) {
      if (e.telegraphTimer > 0 && e.telegraphTarget) {
        ctx.save();
        ctx.strokeStyle = 'rgba(251, 113, 133, 0.45)';
        ctx.setLineDash([8, 8]);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(e.x, e.y);
        ctx.lineTo(e.telegraphTarget.x, e.telegraphTarget.y);
        ctx.stroke();
        ctx.restore();
      }
    }

    if (state.boss && state.boss.laserState !== 'idle') {
      this.drawBossLaser(ctx, state.boss, height);
    }

    // Player bullets
    for (const b of state.playerBullets) {
      this.drawPlayerBullet(ctx, b);
    }

    // Enemy bullets
    for (const b of state.enemyBullets) {
      this.drawEnemyBullet(ctx, b);
    }

    // Enemies
    for (const e of state.enemies) {
      this.drawEnemy(ctx, e);
    }

    // Boss
    if (state.boss) {
      this.drawBoss(ctx, state.boss);
    }

    // Player & Sentinels
    if (state.player && state.mode !== 'title') {
      this.drawSentinels(ctx, state.player, state.time);
      this.drawPlayer(ctx, state.player, state.time);
    }

    // Particles
    for (const pt of state.particles) {
      const alpha = Math.max(0, 1 - pt.age / pt.life);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size * (0.4 + 0.6 * alpha), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Floating score / damage callouts
    ctx.save();
    ctx.font = '700 13px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    for (const ft of state.floatingTexts) {
      const alpha = Math.max(0, 1 - ft.age / ft.life);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.restore();

    ctx.restore();
  }

  drawPlanet(ctx, planet) {
    ctx.save();
    const { x, y, r } = planet;
    const grad = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r);
    grad.addColorStop(0, 'rgba(129, 140, 248, 0.35)');
    grad.addColorStop(0.65, 'rgba(49, 46, 129, 0.28)');
    grad.addColorStop(1, 'rgba(15, 23, 42, 0.08)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(165, 180, 252, 0.16)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(x, y, r * 1.7, r * 0.42, -0.24, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  drawPlayer(ctx, player, time) {
    ctx.save();
    ctx.translate(player.x, player.y);

    // Banking tilt visual based on horizontal velocity
    const bank = Math.max(-0.28, Math.min(0.28, player.vx / 1400));
    ctx.rotate(bank);

    // Invulnerability soft pulse (non-strobing)
    if (player.invulnTimer > 0) {
      ctx.globalAlpha = 0.58 + 0.32 * Math.sin(time * 12);
    }

    // Engine thruster glow
    const thrustLen = 14 + Math.sin(time * 36) * 4 + (player.dashTimer > 0 ? 18 : 0);
    const flameGrad = ctx.createLinearGradient(0, 14, 0, 14 + thrustLen);
    flameGrad.addColorStop(0, '#fde047');
    flameGrad.addColorStop(0.5, player.color);
    flameGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = flameGrad;
    ctx.beginPath();
    ctx.moveTo(-7, 16);
    ctx.lineTo(0, 16 + thrustLen);
    ctx.lineTo(7, 16);
    ctx.closePath();
    ctx.fill();

    // Ship hull silhouette
    ctx.fillStyle = player.color;
    ctx.strokeStyle = '#e0f2fe';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    if (player.shipId === 'spectre') {
      ctx.moveTo(0, -24);
      ctx.lineTo(18, 12);
      ctx.lineTo(7, 8);
      ctx.lineTo(5, 18);
      ctx.lineTo(-5, 18);
      ctx.lineTo(-7, 8);
      ctx.lineTo(-18, 12);
    } else if (player.shipId === 'titan') {
      ctx.moveTo(0, -22);
      ctx.lineTo(11, -6);
      ctx.lineTo(22, 6);
      ctx.lineTo(19, 18);
      ctx.lineTo(7, 14);
      ctx.lineTo(0, 20);
      ctx.lineTo(-7, 14);
      ctx.lineTo(-19, 18);
      ctx.lineTo(-22, 6);
      ctx.lineTo(-11, -6);
    } else {
      ctx.moveTo(0, -24);
      ctx.lineTo(14, 4);
      ctx.lineTo(21, 15);
      ctx.lineTo(8, 12);
      ctx.lineTo(0, 20);
      ctx.lineTo(-8, 12);
      ctx.lineTo(-21, 15);
      ctx.lineTo(-14, 4);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Wing trim
    ctx.fillStyle = player.wingColor;
    ctx.beginPath();
    ctx.moveTo(-12, 6);
    ctx.lineTo(-5, 0);
    ctx.lineTo(-5, 11);
    ctx.closePath();
    ctx.moveTo(12, 6);
    ctx.lineTo(5, 0);
    ctx.lineTo(5, 11);
    ctx.closePath();
    ctx.fill();

    // Cockpit canopy
    ctx.fillStyle = '#e0f2fe';
    ctx.beginPath();
    ctx.ellipse(0, -5, 4.2, 8.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Active energy shield ring
    if (player.shield > 1 || player.shieldFlash > 0) {
      const flashBoost = Math.min(0.45, player.shieldFlash * 0.45);
      ctx.strokeStyle = `rgba(56, 189, 248, ${(0.24 + flashBoost).toFixed(2)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, player.radius + 9, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }

  drawSentinels(ctx, player, time) {
    if (!player.droneCount) return;
    for (let i = 0; i < player.droneCount; i += 1) {
      const angle = time * 2.4 + (i * Math.PI * 2) / player.droneCount;
      const dx = player.x + Math.cos(angle) * 44;
      const dy = player.y + Math.sin(angle) * 44;
      ctx.save();
      ctx.translate(dx, dy);
      ctx.fillStyle = '#a5f3fc';
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, -7);
      ctx.lineTo(6, 4);
      ctx.lineTo(0, 7);
      ctx.lineTo(-6, 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  drawPlayerBullet(ctx, b) {
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(Math.atan2(b.vy, b.vx) + Math.PI / 2);

    if (b.kind === 'missile') {
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.moveTo(0, -9);
      ctx.lineTo(4, 5);
      ctx.lineTo(0, 2);
      ctx.lineTo(-4, 5);
      ctx.closePath();
      ctx.fill();
    } else if (b.kind === 'lance') {
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(-3, -14, 6, 26);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(-1.2, -12, 2.4, 22);
    } else {
      ctx.fillStyle = b.color || '#38bdf8';
      ctx.beginPath();
      ctx.roundRect(-2.5, -10, 5, 18, 2.5);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.roundRect(-1, -8, 2, 12, 1);
      ctx.fill();
    }
    ctx.restore();
  }

  drawEnemyBullet(ctx, b) {
    ctx.save();
    ctx.fillStyle = b.color || '#fb7185';
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff1f2';
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.radius * 0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawEnemy(ctx, e) {
    ctx.save();
    ctx.translate(e.x, e.y);

    if (e.kind === 'asteroid') {
      ctx.rotate(e.rot);
      ctx.fillStyle = e.hitFlash > 0 ? '#cbd5e1' : '#475569';
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      e.vertices.forEach((v, idx) => {
        const px = Math.cos(v.a) * v.r;
        const py = Math.sin(v.a) * v.r;
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      return;
    }

    ctx.rotate(e.angle || 0);
    const fill = e.hitFlash > 0 ? '#ffffff' : e.color;

    if (e.kind === 'scout') {
      ctx.fillStyle = fill;
      ctx.strokeStyle = '#fecdd3';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(0, 15);
      ctx.lineTo(13, -10);
      ctx.lineTo(0, -4);
      ctx.lineTo(-13, -10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (e.kind === 'orbiter') {
      ctx.fillStyle = fill;
      ctx.strokeStyle = '#fde68a';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, e.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(0, 0, e.radius * 0.45, 0, Math.PI * 2);
      ctx.fill();
    } else if (e.kind === 'kamikaze') {
      ctx.fillStyle = fill;
      ctx.strokeStyle = '#fda4af';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, 18);
      ctx.lineTo(10, -14);
      ctx.lineTo(0, -8);
      ctx.lineTo(-10, -14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (e.kind === 'corvette') {
      ctx.fillStyle = fill;
      ctx.strokeStyle = '#e9d5ff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, 26);
      ctx.lineTo(24, 6);
      ctx.lineTo(18, -22);
      ctx.lineTo(0, -14);
      ctx.lineTo(-18, -22);
      ctx.lineTo(-24, 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(0, 2, 6, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();

    // Small health bar for damaged multi-hit foes
    if (e.hp < e.maxHp && e.kind !== 'scout') {
      const bw = e.radius * 1.8;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.fillRect(e.x - bw / 2, e.y - e.radius - 10, bw, 4);
      ctx.fillStyle = '#fb7185';
      ctx.fillRect(e.x - bw / 2, e.y - e.radius - 10, bw * Math.max(0, e.hp / e.maxHp), 4);
    }
  }

  drawBoss(ctx, boss) {
    ctx.save();
    ctx.translate(boss.x, boss.y);

    // Outer Dreadnought Hull
    ctx.fillStyle = boss.hitFlash > 0 ? '#ffffff' : boss.color;
    ctx.strokeStyle = boss.accent;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(0, boss.radius);
    ctx.lineTo(boss.radius * 0.95, boss.radius * 0.2);
    ctx.lineTo(boss.radius * 1.15, -boss.radius * 0.35);
    ctx.lineTo(boss.radius * 0.45, -boss.radius * 0.8);
    ctx.lineTo(-boss.radius * 0.45, -boss.radius * 0.8);
    ctx.lineTo(-boss.radius * 1.15, -boss.radius * 0.35);
    ctx.lineTo(-boss.radius * 0.95, boss.radius * 0.2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Armor plates & reactor core
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(0, 0, boss.radius * 0.42, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = boss.accent;
    ctx.beginPath();
    ctx.arc(0, 0, boss.radius * 0.24, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  drawBossLaser(ctx, boss, height) {
    ctx.save();
    if (boss.laserState === 'charge') {
      ctx.strokeStyle = 'rgba(251, 113, 133, 0.55)';
      ctx.lineWidth = 3;
      ctx.setLineDash([10, 8]);
      ctx.beginPath();
      ctx.moveTo(boss.x, boss.y + boss.radius * 0.5);
      ctx.lineTo(boss.x, height);
      ctx.stroke();
    } else if (boss.laserState === 'fire') {
      const grad = ctx.createLinearGradient(boss.x - 18, 0, boss.x + 18, 0);
      grad.addColorStop(0, 'rgba(251, 113, 133, 0)');
      grad.addColorStop(0.5, 'rgba(255, 241, 242, 0.95)');
      grad.addColorStop(1, 'rgba(251, 113, 133, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(boss.x - 18, boss.y + boss.radius * 0.4, 36, height - boss.y);
    }
    ctx.restore();
  }

  drawPickup(ctx, p) {
    ctx.save();
    ctx.translate(p.x, p.y);
    const colors = {
      energy: '#38bdf8',
      shield: '#60a5fa',
      hull: '#34d399',
      overcharge: '#fbbf24',
    };
    ctx.fillStyle = colors[p.kind] || '#38bdf8';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    if (p.kind === 'overcharge') {
      ctx.moveTo(0, -9);
      ctx.lineTo(8, 0);
      ctx.lineTo(0, 9);
      ctx.lineTo(-8, 0);
      ctx.closePath();
    } else {
      ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
    }
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}
