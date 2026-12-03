export const SHIP_CLASSES = [
  {
    id: 'vanguard',
    name: 'Vanguard Mk.IV',
    role: 'BALANCED',
    description: 'Precision twin pulse cannons with balanced hull, shields, and agile thrusters.',
    color: '#38bdf8',
    wingColor: '#6366f1',
    maxHull: 100,
    maxShield: 65,
    speed: 420,
    fireRate: 0.14,
    damage: 18,
    dashCooldown: 2.2,
    weaponMode: 'twin',
    statsLabel: ['HP 100', 'SHD 65', 'SPD A'],
  },
  {
    id: 'spectre',
    name: 'Spectre-9',
    role: 'INTERCEPTOR',
    description: 'Ultra-fast stealth frame firing wide tri-scatter bolts with rapid Nova Dash.',
    color: '#34d399',
    wingColor: '#0ea5e9',
    maxHull: 80,
    maxShield: 55,
    speed: 505,
    fireRate: 0.16,
    damage: 14,
    dashCooldown: 1.5,
    weaponMode: 'spread',
    statsLabel: ['HP 80', 'SHD 55', 'SPD S+'],
  },
  {
    id: 'titan',
    name: 'Titan Aegis',
    role: 'GUNSHIP',
    description: 'Heavy armored cruiser armed with high-impact plasma lances and reinforced plating.',
    color: '#fbbf24',
    wingColor: '#f97316',
    maxHull: 140,
    maxShield: 90,
    speed: 350,
    fireRate: 0.21,
    damage: 30,
    dashCooldown: 2.7,
    weaponMode: 'lance',
    statsLabel: ['HP 140', 'SHD 90', 'DMG S'],
  },
];

export const UPGRADES = [
  {
    id: 'weapon-overclock',
    tag: 'OFFENSE',
    name: 'Plasma Overclock',
    description: '+22% primary weapon damage and +14% fire rate.',
    apply(player) {
      player.damageMultiplier += 0.22;
      player.fireRateMultiplier *= 0.86;
    },
  },
  {
    id: 'multishot',
    tag: 'OFFENSE',
    name: 'Split-Barrel Array',
    description: 'Adds +1 extra projectile stream to every primary salvo.',
    apply(player) {
      player.extraBarrels = Math.min(4, player.extraBarrels + 1);
    },
  },
  {
    id: 'homing-missiles',
    tag: 'ORDNANCE',
    name: 'Homing Micro-Pods',
    description: 'Periodically launches twin heat-seeking micro-missiles at nearby foes.',
    apply(player) {
      player.missileLevel = Math.min(4, player.missileLevel + 1);
    },
  },
  {
    id: 'sentinel-drone',
    tag: 'SUPPORT',
    name: 'Orbital Sentinel',
    description: 'Deploys an autonomous orbiting turret that tracks and fires at enemies.',
    apply(player) {
      player.droneCount = Math.min(3, player.droneCount + 1);
    },
  },
  {
    id: 'shield-capacitor',
    tag: 'DEFENSE',
    name: 'Aegis Capacitor',
    description: '+30 Max Shield, faster shield recharge, and restores shield to full.',
    apply(player) {
      player.maxShield += 30;
      player.shield = player.maxShield;
      player.shieldRegenRate += 4;
    },
  },
  {
    id: 'hull-nanites',
    tag: 'DEFENSE',
    name: 'Hull Nanite Plating',
    description: '+25 Max Hull and immediately repairs 45 Hull integrity.',
    apply(player) {
      player.maxHull += 25;
      player.hull = Math.min(player.maxHull, player.hull + 45);
    },
  },
  {
    id: 'ion-thrusters',
    tag: 'MOBILITY',
    name: 'Ion Afterburners',
    description: '+15% flight speed and 20% faster Nova Dash cooldown.',
    apply(player) {
      player.speedMultiplier += 0.15;
      player.dashCooldownMultiplier *= 0.8;
    },
  },
  {
    id: 'piercing-rounds',
    tag: 'OFFENSE',
    name: 'Hyper-Velocity Bolts',
    description: 'Projectiles travel faster and pierce through 1 additional target.',
    apply(player) {
      player.pierceCount = Math.min(3, player.pierceCount + 1);
      player.bulletSpeedMultiplier += 0.18;
    },
  },
  {
    id: 'emp-core',
    tag: 'SPECIAL',
    name: 'Singularity Core',
    description: '+35% faster EMP Overdrive charging and wider EMP blast radius.',
    apply(player) {
      player.empChargeMultiplier += 0.35;
      player.empDamageMultiplier += 0.3;
    },
  },
];

export const BOSS_ROSTER = [
  {
    name: 'CHRONOS DREADNOUGHT',
    color: '#fb7185',
    accent: '#fda4af',
    baseHp: 900,
    radius: 54,
  },
  {
    name: 'CRIMSON VALKYRIE',
    color: '#f97316',
    accent: '#fde047',
    baseHp: 1350,
    radius: 58,
  },
  {
    name: 'OBSIDIAN SINGULARITY',
    color: '#c084fc',
    accent: '#38bdf8',
    baseHp: 1850,
    radius: 62,
  },
];
