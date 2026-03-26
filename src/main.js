const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const audioCtx = typeof window !== 'undefined' ? new (window.AudioContext || window.webkitAudioContext)() : null;

const hpValue = document.getElementById('hpValue');
const killValue = document.getElementById('killValue');
const timeValue = document.getElementById('timeValue');
const enemyValue = document.getElementById('enemyValue');
const levelValue = document.getElementById('levelValue');
const xpValue = document.getElementById('xpValue');
const dashValue = document.getElementById('dashValue');
const weaponValue = document.getElementById('weaponValue');
const bestValue = document.getElementById('bestValue');
const bossValue = document.getElementById('bossValue');
const stageValue = document.getElementById('stageValue');
const statDamage = document.getElementById('statDamage');
const statFireRate = document.getElementById('statFireRate');
const statBulletCount = document.getElementById('statBulletCount');
const statPierce = document.getElementById('statPierce');
const statMoveSpeed = document.getElementById('statMoveSpeed');
const upgradeLog = document.getElementById('upgradeLog');
const settingsButton = document.getElementById('settingsButton');
const settingsOverlay = document.getElementById('settingsOverlay');
const closeSettingsButton = document.getElementById('closeSettingsButton');
const volumeSlider = document.getElementById('volumeSlider');
const muteToggle = document.getElementById('muteToggle');
const restartButton = document.getElementById('restartButton');
const overlay = document.getElementById('overlay');
const overlayTitle = document.getElementById('overlayTitle');
const overlayText = document.getElementById('overlayText');
const overlayButton = document.getElementById('overlayButton');
const upgradeOverlay = document.getElementById('upgradeOverlay');
const upgradeOptions = document.getElementById('upgradeOptions');

const WIDTH = canvas.width;
const HEIGHT = canvas.height;
const BEST_TIME_KEY = 'arena-survivor-best-time';
const SETTINGS_KEY = 'arena-survivor-settings';
const WIN_TIME = 180;

const STAGES = [
  { name: '阶段一：建立火力', start: 0, end: 60 },
  { name: '阶段二：小 Boss 节点', start: 60, end: 120 },
  { name: '阶段三：重装与 Boss', start: 120, end: WIN_TIME },
];

const keys = new Set();
const mouse = { x: WIDTH / 2, y: HEIGHT / 2, inside: false };
let settings = loadSettings();

const baseConfig = {
  playerSpeed: 270,
  bulletSpeed: 540,
  fireCooldown: 0.17,
  bulletDamage: 20,
  bulletRadius: 5,
  bulletLife: 1.15,
  bulletPierce: 0,
  bulletCount: 1,
  spread: 0,
  enemySpawnBase: 1.45,
  enemySpawnMin: 0.48,
  dashCooldown: 3.4,
  dashDuration: 0.2,
  dashSpeed: 720,
};

const upgrades = [
  { id: 'rapid-fire', title: '快速射击', description: '射击间隔缩短，持续输出更强。', preview: (g) => `射速 ${fmtFire(g.stats.fireCooldown)} → ${fmtFire(g.stats.fireCooldown * 0.84)}`, apply(game) { game.stats.fireCooldown *= 0.84; } },
  { id: 'power-rounds', title: '重型弹药', description: '每发子弹伤害提高，处理厚怪更轻松。', preview: (g) => `伤害 ${g.stats.bulletDamage} → ${g.stats.bulletDamage + 8}`, apply(game) { game.stats.bulletDamage += 8; } },
  { id: 'agility', title: '机动强化', description: '移动速度提升，更容易拉扯和躲技能。', preview: (g) => `移速 ${g.stats.playerSpeed} → ${g.stats.playerSpeed + 24}`, apply(game) { game.stats.playerSpeed += 24; } },
  { id: 'overheal', title: '战地修复', description: '立即回血，并小幅提高生命上限。', preview: (g) => `生命上限 ${g.player.maxHp} → ${g.player.maxHp + 10}`, apply(game) { game.player.maxHp += 10; game.player.hp = Math.min(game.player.maxHp, game.player.hp + 22); } },
  { id: 'pierce', title: '穿透弹', description: '子弹可穿透更多敌人，适合处理怪群。', preview: (g) => `穿透 ${g.stats.bulletPierce} → ${g.stats.bulletPierce + 1}`, apply(game) { game.stats.bulletPierce += 1; game.weaponTags.add('穿透'); } },
  { id: 'big-shots', title: '大口径', description: '子弹体积变大，命中更稳定。', preview: (g) => `弹体 ${g.stats.bulletRadius.toFixed(1)} → ${(g.stats.bulletRadius + 1.4).toFixed(1)}`, apply(game) { game.stats.bulletRadius += 1.4; } },
  { id: 'scatter-shot', title: '散射枪管', description: '额外发射散射子弹，清场更强。', preview: (g) => `子弹数 ${g.stats.bulletCount} → ${Math.min(5, g.stats.bulletCount + 2)}`, apply(game) { game.stats.bulletCount = Math.min(5, game.stats.bulletCount + 2); game.stats.spread = Math.min(0.46, game.stats.spread + 0.1); game.weaponTags.add('散射'); } },
  { id: 'focused-barrel', title: '聚焦枪管', description: '弹速更快、弹道更集中，更适合点杀。', preview: (g) => `弹速 ${g.stats.bulletSpeed} → ${g.stats.bulletSpeed + 85}`, apply(game) { game.stats.bulletSpeed += 85; game.stats.spread = Math.max(0, game.stats.spread - 0.04); game.weaponTags.add('聚焦'); } },
  { id: 'dash-drive', title: '冲刺驱动', description: '冲刺冷却缩短，让主动操作更频繁。', preview: (g) => `冷却 ${g.stats.dashCooldown.toFixed(1)}秒 → ${Math.max(1.8, g.stats.dashCooldown - 0.4).toFixed(1)}秒`, apply(game) { game.stats.dashCooldown = Math.max(1.8, game.stats.dashCooldown - 0.4); game.weaponTags.add('机动'); } },
];

let game;
let lastTime = 0;
let bestTime = loadBestTime();

function loadSettings() {
  try {
    const raw = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}');
    return { volume: typeof raw.volume === 'number' ? raw.volume : 0.35, muted: !!raw.muted };
  } catch {
    return { volume: 0.35, muted: false };
  }
}
function saveSettings() { try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch {} }
function beep(freq = 440, duration = 0.05, type = 'sine', volume = 0.02) {
  if (!audioCtx || settings.muted) return;
  const t = audioCtx.currentTime;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = type; osc.frequency.setValueAtTime(freq, t); gain.gain.setValueAtTime(volume * settings.volume, t); gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  osc.connect(gain).connect(audioCtx.destination); osc.start(t); osc.stop(t + duration);
}
function loadBestTime() { try { return Number(localStorage.getItem(BEST_TIME_KEY) || 0); } catch { return 0; } }
function saveBestTime(value) { bestTime = Math.max(bestTime, value); try { localStorage.setItem(BEST_TIME_KEY, String(bestTime)); } catch {} }
function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }
function length(x, y) { return Math.hypot(x, y); }
function normalize(x, y) { const len = length(x, y) || 1; return { x: x / len, y: y / len }; }
function fmtFire(cd) { return (1 / cd).toFixed(1) + '/秒'; }
function getStage(elapsed) { return STAGES.find((s) => elapsed >= s.start && elapsed < s.end) || STAGES[STAGES.length - 1]; }

function createGame() {
  return {
    state: 'menu', elapsed: 0, kills: 0, spawnTimer: 0, flashTimer: 0, shakeTimer: 0, paused: false,
    xp: 0, level: 1, xpToNext: 6, eliteWaveAt: 38, miniBossAt: 82, bossAt: 130, bossActive: false, miniBossDone: false,
    player: { x: WIDTH / 2, y: HEIGHT / 2, radius: 16, hp: 100, maxHp: 100, angle: 0, fireTimer: 0, invuln: 0, dashTimer: 0, dashCooldownTimer: 0, dashDirX: 0, dashDirY: 0 },
    stats: { ...baseConfig }, bullets: [], enemies: [], particles: [], pickups: [], weaponTags: new Set(['基础']), upgradeHistory: [],
  };
}

function renderUpgradeLog() {
  upgradeLog.innerHTML = '';
  const history = game?.upgradeHistory || [];
  if (!history.length) {
    upgradeLog.innerHTML = '<div class="log-entry">还没有升级记录。</div>';
    return;
  }
  for (const item of history.slice().reverse()) {
    const el = document.createElement('div');
    el.className = 'log-entry';
    el.innerHTML = `<strong>${item.title}</strong><br>${item.preview}`;
    upgradeLog.appendChild(el);
  }
}

function resetGame(start = true) { game = createGame(); renderUpgradeLog(); if (start) startGame(); updateHUD(); }
function startGame() { game.state = 'playing'; game.paused = false; overlay.classList.add('hidden'); upgradeOverlay.classList.add('hidden'); settingsOverlay.classList.add('hidden'); audioCtx?.resume?.(); }

function finishRun(win = false) {
  saveBestTime(game.elapsed); game.state = win ? 'win' : 'gameover'; overlay.classList.remove('hidden'); upgradeOverlay.classList.add('hidden');
  overlayTitle.textContent = win ? '通关成功' : '游戏结束';
  overlayText.textContent = win
    ? `你撑到了 ${WIN_TIME} 秒并完成通关。击杀 ${game.kills} 个敌人，等级 ${game.level}。当前最佳 ${bestTime.toFixed(1)} 秒。`
    : `你存活了 ${game.elapsed.toFixed(1)} 秒，击杀 ${game.kills} 个敌人，等级 ${game.level}。当前最佳 ${bestTime.toFixed(1)} 秒。`;
  overlayButton.textContent = win ? '再来一局' : '重新开始';
  if (win) { beep(880, 0.18, 'triangle', 0.04); beep(1175, 0.22, 'triangle', 0.03); } else beep(180, 0.2, 'sawtooth', 0.03);
  updateHUD();
}

function showMenu() {
  game.state = 'menu'; overlay.classList.remove('hidden'); upgradeOverlay.classList.add('hidden');
  overlayTitle.textContent = '竞技场幸存者';
  overlayText.textContent = `目标：活到 ${WIN_TIME} 秒并击败途中 Boss。阶段二会出现小 Boss 奖励节点。当前最佳 ${bestTime.toFixed(1)} 秒。`;
  overlayButton.textContent = '开始游戏';
}

function randomSpawnEdge() {
  const side = Math.floor(Math.random() * 4);
  if (side === 0) return { x: Math.random() * WIDTH, y: -30 };
  if (side === 1) return { x: WIDTH + 30, y: Math.random() * HEIGHT };
  if (side === 2) return { x: Math.random() * WIDTH, y: HEIGHT + 30 };
  return { x: -30, y: Math.random() * HEIGHT };
}

function createEnemy(type, x, y, difficulty, elite = false) {
  if (type === 'runner') return { type, x, y, radius: elite ? 16 : 11, speed: (165 + difficulty * 28) * (elite ? 1.1 : 1), hp: (16 + difficulty * 6) * (elite ? 2.2 : 1), maxHp: (16 + difficulty * 6) * (elite ? 2.2 : 1), damage: elite ? 13 : 8, hue: 24, hitFlash: 0, value: elite ? 5 : 2, elite };
  if (type === 'tank') return { type, x, y, radius: elite ? 28 : 22, speed: (56 + difficulty * 14) * (elite ? 1.05 : 1), hp: (62 + difficulty * 18) * (elite ? 2 : 1), maxHp: (62 + difficulty * 18) * (elite ? 2 : 1), damage: elite ? 20 : 13, hue: 285, hitFlash: 0, value: elite ? 8 : 4, elite };
  if (type === 'miniBoss') return { type, x, y, radius: 30, speed: 96 + difficulty * 10, hp: 220 + difficulty * 60, maxHp: 220 + difficulty * 60, damage: 16, hue: 160, hitFlash: 0, value: 14, elite: true, miniBoss: true, pulseTimer: 4.5 };
  if (type === 'boss') return { type, x, y, radius: 38, speed: 84 + difficulty * 16, hp: 440 + difficulty * 120, maxHp: 440 + difficulty * 120, damage: 20, hue: 210, hitFlash: 0, value: 20, elite: true, boss: true, chargeTimer: 3.4, novaTimer: 6 };
  const hp = (18 + Math.random() * 14 + difficulty * 8) * (elite ? 2.8 : 1);
  return { type: elite ? 'elite' : 'grunt', x, y, radius: elite ? 24 : 12 + Math.random() * 8, speed: (68 + Math.random() * 42 + difficulty * 18) * (elite ? 1.12 : 1), hp, maxHp: hp, damage: elite ? 16 : 7 + Math.random() * 3, hue: elite ? 200 : 350 + Math.random() * 20, hitFlash: 0, value: elite ? 10 : 1, elite };
}

function spawnEnemy() {
  const stage = getStage(game.elapsed); const { x, y } = randomSpawnEdge(); const difficulty = Math.min(1.25, game.elapsed / 70); const roll = Math.random();
  let type = 'grunt'; if (stage.start >= 60 && roll > 0.7) type = 'runner'; if (stage.start >= 120 && roll > 0.86) type = 'tank'; game.enemies.push(createEnemy(type, x, y, difficulty));
}
function spawnEliteWave() { const difficulty = Math.min(1.45, game.elapsed / 65); const { x, y } = randomSpawnEdge(); game.enemies.push(createEnemy('grunt', x, y, difficulty, true)); const stage = getStage(game.elapsed); const extra = stage.start >= 120 ? 5 : stage.start >= 60 ? 4 : 3; for (let i = 0; i < extra; i++) spawnEnemy(); emitParticles(WIDTH / 2, HEIGHT / 2, 'rgba(59,130,246,0.95)', 20, 1.6); game.shakeTimer = 0.18; game.eliteWaveAt += stage.start >= 120 ? 28 : 34; beep(320, 0.08, 'square', 0.02); }
function spawnMiniBoss() { if (game.miniBossDone) return; const { x, y } = randomSpawnEdge(); const difficulty = Math.min(1.4, game.elapsed / 80); game.enemies.push(createEnemy('miniBoss', x, y, difficulty)); game.miniBossDone = true; emitParticles(WIDTH / 2, HEIGHT / 2, 'rgba(34,197,94,0.95)', 28, 1.7); game.shakeTimer = 0.22; beep(360, 0.12, 'triangle', 0.025); }
function spawnBoss() { if (game.bossActive) return; const { x, y } = randomSpawnEdge(); const difficulty = Math.min(1.6, game.elapsed / 80); game.enemies.push(createEnemy('boss', x, y, difficulty)); game.bossActive = true; game.bossAt += 999; emitParticles(WIDTH / 2, HEIGHT / 2, 'rgba(96,165,250,0.98)', 36, 1.8); game.shakeTimer = 0.3; beep(220, 0.18, 'sawtooth', 0.03); }

function fireBullet() {
  const p = game.player; const dir = normalize((mouse.inside ? mouse.x : WIDTH / 2) - p.x, (mouse.inside ? mouse.y : 0) - p.y); p.angle = Math.atan2(dir.y, dir.x);
  const count = game.stats.bulletCount; const spread = game.stats.spread;
  for (let i = 0; i < count; i++) {
    const offset = count === 1 ? 0 : ((i / (count - 1)) - 0.5) * spread; const angle = p.angle + offset;
    game.bullets.push({ x: p.x + Math.cos(angle) * 20, y: p.y + Math.sin(angle) * 20, vx: Math.cos(angle) * game.stats.bulletSpeed, vy: Math.sin(angle) * game.stats.bulletSpeed, radius: game.stats.bulletRadius, life: game.stats.bulletLife, damage: game.stats.bulletDamage, pierceLeft: game.stats.bulletPierce, hostile: false });
  }
  beep(760, 0.03, 'square', 0.01);
}
function emitParticles(x, y, color, count = 8, speedBias = 1) { for (let i = 0; i < count; i++) { const angle = Math.random() * Math.PI * 2; const speed = (40 + Math.random() * 120) * speedBias; game.particles.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life: 0.25 + Math.random() * 0.35, maxLife: 0.6, color, size: 2 + Math.random() * 4 }); } }
function spawnPickup(x, y, type, value = 1) { game.pickups.push({ x, y, type, radius: type === 'medkit' ? 10 : 7 + value * 0.45, value, pulse: Math.random() * Math.PI * 2, dead: false }); }
function maybeDropRiskReward(enemy) { spawnPickup(enemy.x, enemy.y, 'xp', enemy.value); if (enemy.elite && Math.random() < 0.55) spawnPickup(enemy.x + 12, enemy.y - 8, 'medkit', 20); if (enemy.boss || enemy.miniBoss) { spawnPickup(enemy.x - 12, enemy.y + 12, 'medkit', enemy.boss ? 34 : 24); spawnPickup(enemy.x + 18, enemy.y + 4, 'xp', enemy.boss ? 14 : 8); } }

function gainXp(value) { game.xp += value; while (game.xp >= game.xpToNext) { game.xp -= game.xpToNext; game.level += 1; game.xpToNext = Math.round(game.xpToNext * 1.32 + 2); presentUpgradeChoices(); beep(980, 0.06, 'triangle', 0.02); } }
function presentUpgradeChoices() { game.state = 'upgrade'; upgradeOptions.innerHTML = ''; const pool = [...upgrades]; for (let i = 0; i < 3; i++) { const upgrade = pool.splice(Math.floor(Math.random() * pool.length), 1)[0]; const btn = document.createElement('button'); btn.className = 'upgrade-option'; btn.innerHTML = `<h3>${upgrade.title}</h3><p>${upgrade.description}</p><div class="upgrade-preview">${upgrade.preview(game)}</div>`; btn.addEventListener('click', () => { upgrade.apply(game); game.upgradeHistory.push({ title: upgrade.title, preview: upgrade.preview(game) }); renderUpgradeLog(); game.state = 'playing'; upgradeOverlay.classList.add('hidden'); emitParticles(game.player.x, game.player.y, 'rgba(79,209,197,0.95)', 18, 1.4); updateHUD(); }); upgradeOptions.appendChild(btn); } upgradeOverlay.classList.remove('hidden'); }
function tryDash(moveX, moveY) { const p = game.player; if (game.state !== 'playing' || p.dashCooldownTimer > 0 || p.dashTimer > 0) return; let dirX = moveX, dirY = moveY; if (!dirX && !dirY) { dirX = Math.cos(p.angle); dirY = Math.sin(p.angle); } const dir = normalize(dirX, dirY); p.dashDirX = dir.x; p.dashDirY = dir.y; p.dashTimer = game.stats.dashDuration; p.dashCooldownTimer = game.stats.dashCooldown; p.invuln = Math.max(p.invuln, game.stats.dashDuration * 0.9); game.shakeTimer = 0.1; emitParticles(p.x, p.y, 'rgba(79,209,197,0.95)', 12, 1.5); beep(520, 0.05, 'triangle', 0.02); }
function bossNova(enemy) { const shots = enemy.miniBoss ? 8 : 12; for (let i = 0; i < shots; i++) { const angle = (Math.PI * 2 * i) / shots; game.bullets.push({ x: enemy.x, y: enemy.y, vx: Math.cos(angle) * (enemy.miniBoss ? 180 : 220), vy: Math.sin(angle) * (enemy.miniBoss ? 180 : 220), radius: enemy.miniBoss ? 5 : 6, life: 2.2, damage: enemy.miniBoss ? 10 : 14, pierceLeft: 0, hostile: true }); } emitParticles(enemy.x, enemy.y, enemy.miniBoss ? 'rgba(34,197,94,0.95)' : 'rgba(96,165,250,0.95)', 24, 1.7); game.shakeTimer = 0.18; beep(enemy.miniBoss ? 320 : 260, 0.12, 'square', 0.025); }

function update(dt) {
  if (game.state !== 'playing' || game.paused) return;
  const p = game.player; game.elapsed += dt; if (game.elapsed >= WIN_TIME && !game.bossActive) return finishRun(true);
  p.fireTimer -= dt; p.invuln -= dt; p.dashCooldownTimer -= dt; game.flashTimer -= dt; game.shakeTimer -= dt;
  let moveX = 0, moveY = 0; if (keys.has('w')) moveY -= 1; if (keys.has('s')) moveY += 1; if (keys.has('a')) moveX -= 1; if (keys.has('d')) moveX += 1;
  if (p.dashTimer > 0) { p.dashTimer -= dt; p.x = clamp(p.x + p.dashDirX * game.stats.dashSpeed * dt, p.radius, WIDTH - p.radius); p.y = clamp(p.y + p.dashDirY * game.stats.dashSpeed * dt, p.radius, HEIGHT - p.radius); }
  else if (moveX || moveY) { const dir = normalize(moveX, moveY); p.x = clamp(p.x + dir.x * game.stats.playerSpeed * dt, p.radius, WIDTH - p.radius); p.y = clamp(p.y + dir.y * game.stats.playerSpeed * dt, p.radius, HEIGHT - p.radius); }

  const aimDx = (mouse.inside ? mouse.x : WIDTH / 2) - p.x; const aimDy = (mouse.inside ? mouse.y : 0) - p.y; p.angle = Math.atan2(aimDy, aimDx);
  if (p.fireTimer <= 0) { fireBullet(); p.fireTimer = game.stats.fireCooldown; }
  if (game.elapsed >= game.eliteWaveAt) spawnEliteWave(); if (game.elapsed >= game.miniBossAt) spawnMiniBoss(); if (game.elapsed >= game.bossAt) spawnBoss();

  const stage = getStage(game.elapsed); let spawnInterval = Math.max(game.stats.enemySpawnMin, game.stats.enemySpawnBase - game.elapsed * 0.008); if (stage.start >= 60) spawnInterval *= 0.92; if (stage.start >= 120) spawnInterval *= 0.88;
  game.spawnTimer -= dt;
  if (game.spawnTimer <= 0) { spawnEnemy(); if (stage.start >= 60 && Math.random() < 0.16) spawnEnemy(); if (stage.start >= 120 && Math.random() < 0.08) spawnEnemy(); game.spawnTimer = spawnInterval; }

  game.bullets = game.bullets.filter((b) => { b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt; return b.life > 0 && b.x > -30 && b.x < WIDTH + 30 && b.y > -30 && b.y < HEIGHT + 30; });

  for (const enemy of game.enemies) {
    if (enemy.boss || enemy.miniBoss) {
      enemy.chargeTimer = (enemy.chargeTimer ?? 3.4) - dt; enemy.novaTimer = (enemy.novaTimer ?? 6) - dt; const dir = normalize(p.x - enemy.x, p.y - enemy.y); const speed = enemy.chargeTimer < 0.45 ? enemy.speed * (enemy.miniBoss ? 1.8 : 2.4) : enemy.speed; enemy.x += dir.x * speed * dt; enemy.y += dir.y * speed * dt; if (enemy.chargeTimer <= 0) enemy.chargeTimer = enemy.miniBoss ? 4.2 : 3.6; if (enemy.novaTimer <= 0) { bossNova(enemy); enemy.novaTimer = enemy.miniBoss ? 8.5 : 7.2; }
    } else { const dir = normalize(p.x - enemy.x, p.y - enemy.y); enemy.x += dir.x * enemy.speed * dt; enemy.y += dir.y * enemy.speed * dt; }
    enemy.hitFlash = Math.max(0, enemy.hitFlash - dt * 5);
  }

  for (const bullet of game.bullets) {
    if (bullet.hostile) continue;
    for (const enemy of game.enemies) {
      if (length(bullet.x - enemy.x, bullet.y - enemy.y) <= bullet.radius + enemy.radius) {
        enemy.hp -= bullet.damage; enemy.hitFlash = 1; emitParticles(bullet.x, bullet.y, 'rgba(79,209,197,0.9)', 5);
        if (bullet.pierceLeft > 0) { bullet.pierceLeft -= 1; bullet.damage *= 0.88; } else bullet.life = 0;
        if (enemy.hp <= 0) {
          enemy.dead = true; game.kills += 1; game.shakeTimer = enemy.boss ? 0.25 : enemy.elite ? 0.14 : 0.08; maybeDropRiskReward(enemy); emitParticles(enemy.x, enemy.y, enemy.boss ? 'rgba(96,165,250,0.98)' : enemy.miniBoss ? 'rgba(34,197,94,0.98)' : enemy.elite ? 'rgba(59,130,246,0.95)' : 'rgba(255,107,107,0.95)', enemy.boss ? 40 : enemy.elite ? 26 : 16, enemy.type === 'tank' ? 1.4 : 1); if (enemy.boss) { game.bossActive = false; beep(640, 0.18, 'triangle', 0.03); } if (enemy.miniBoss) { presentRewardChoice(); }
        }
        break;
      }
    }
  }

  for (const bullet of game.bullets) {
    if (!bullet.hostile) continue;
    if (length(bullet.x - p.x, bullet.y - p.y) <= bullet.radius + p.radius && p.invuln <= 0) { bullet.life = 0; p.hp = Math.max(0, p.hp - bullet.damage); p.invuln = 0.45; game.flashTimer = 0.14; game.shakeTimer = 0.14; beep(160, 0.09, 'sawtooth', 0.025); if (p.hp <= 0) return finishRun(false); }
  }

  for (const pickup of game.pickups) {
    pickup.pulse += dt * 6; const dir = normalize(p.x - pickup.x, p.y - pickup.y); const dist = length(p.x - pickup.x, p.y - pickup.y);
    if (pickup.type === 'xp' && dist < 120) { const pull = clamp((120 - dist) / 120, 0, 1); pickup.x += dir.x * (90 + pull * 230) * dt; pickup.y += dir.y * (90 + pull * 230) * dt; }
    if (dist <= p.radius + pickup.radius + 4) { pickup.dead = true; if (pickup.type === 'xp') { gainXp(pickup.value); emitParticles(pickup.x, pickup.y, 'rgba(255,209,102,0.95)', 8); } if (pickup.type === 'medkit') { p.hp = Math.min(p.maxHp, p.hp + pickup.value); emitParticles(pickup.x, pickup.y, 'rgba(34,197,94,0.95)', 12); beep(540, 0.05, 'triangle', 0.02); } }
  }

  for (const enemy of game.enemies) {
    if (length(p.x - enemy.x, p.y - enemy.y) <= p.radius + enemy.radius && p.invuln <= 0) { p.hp = Math.max(0, p.hp - enemy.damage); p.invuln = 0.5; game.flashTimer = 0.15; game.shakeTimer = 0.16; emitParticles(p.x, p.y, 'rgba(255,209,102,0.95)', 10, 1.1); beep(160, 0.09, 'sawtooth', 0.025); if (p.hp <= 0) return finishRun(false); }
  }

  game.enemies = game.enemies.filter((e) => !e.dead); game.bullets = game.bullets.filter((b) => b.life > 0); game.pickups = game.pickups.filter((p) => !p.dead); game.particles = game.particles.filter((p) => { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; return p.life > 0; });
  updateHUD();
}

function presentRewardChoice() {
  game.state = 'upgrade';
  upgradeOptions.innerHTML = '';
  const rewards = [
    { title: '战地急救', description: '立即回复 35 点生命。', preview: () => `生命 ${game.player.hp.toFixed(0)} → ${Math.min(game.player.maxHp, game.player.hp + 35).toFixed(0)}`, apply: () => { game.player.hp = Math.min(game.player.maxHp, game.player.hp + 35); } },
    { title: '额外强化', description: '立刻获得一次正常升级选择。', preview: () => '再拿一层构筑强化', apply: () => { presentUpgradeChoices(); } },
    { title: '经验奖励', description: '直接获得大量经验，冲击下一次升级。', preview: () => `经验 ${game.xp} → ${game.xp + 8}`, apply: () => { gainXp(8); } },
  ];
  for (const reward of rewards) {
    const btn = document.createElement('button'); btn.className = 'upgrade-option'; btn.innerHTML = `<h3>${reward.title}</h3><p>${reward.description}</p><div class="upgrade-preview">${reward.preview()}</div>`;
    btn.addEventListener('click', () => { reward.apply(); if (game.state !== 'upgrade') return; game.state = 'playing'; upgradeOverlay.classList.add('hidden'); updateHUD(); }); upgradeOptions.appendChild(btn);
  }
  document.querySelector('.upgrade-card h2').textContent = '小 Boss 奖励';
  document.querySelector('.upgrade-subtitle').textContent = '你通过了中段压力节点。现在选一个奖励，补血、补成长，或者直接冲下一级。';
  upgradeOverlay.classList.remove('hidden');
}

function restoreUpgradeTitle() {
  document.querySelector('.upgrade-card h2').textContent = '升级：选择一个强化';
  document.querySelector('.upgrade-subtitle').textContent = '每次升级都会改变这一局的打法。下面会直接显示升级后的关键属性变化，别再靠猜了。';
}

function updateHUD() {
  hpValue.textContent = Math.ceil(game.player.hp); killValue.textContent = String(game.kills); timeValue.textContent = `${game.elapsed.toFixed(1)}秒`; enemyValue.textContent = String(game.enemies.length); levelValue.textContent = String(game.level); xpValue.textContent = `${game.xp} / ${game.xpToNext}`;
  dashValue.textContent = game.player.dashCooldownTimer <= 0 ? '就绪' : `${game.player.dashCooldownTimer.toFixed(1)}秒`; weaponValue.textContent = [...game.weaponTags].join(' / '); bestValue.textContent = `${bestTime.toFixed(1)}秒`; const boss = game.enemies.find((e) => e.boss || e.miniBoss); bossValue.textContent = boss ? `${Math.max(0, boss.hp).toFixed(0)}` : '--'; stageValue.textContent = getStage(game.elapsed).name;
  statDamage.textContent = String(game.stats.bulletDamage); statFireRate.textContent = fmtFire(game.stats.fireCooldown); statBulletCount.textContent = String(game.stats.bulletCount); statPierce.textContent = String(game.stats.bulletPierce); statMoveSpeed.textContent = String(game.stats.playerSpeed);
}

function drawGrid() { ctx.save(); ctx.strokeStyle = 'rgba(148,163,184,0.08)'; ctx.lineWidth = 1; for (let x = 0; x <= WIDTH; x += 40) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, HEIGHT); ctx.stroke(); } for (let y = 0; y <= HEIGHT; y += 40) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(WIDTH, y); ctx.stroke(); } ctx.restore(); }
function drawPlayer(p) { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.angle); ctx.fillStyle = p.invuln > 0 ? '#ffd166' : '#4fd1c5'; ctx.beginPath(); ctx.arc(0, 0, p.radius, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#0b1220'; ctx.fillRect(0, -4, 22, 8); if (p.dashTimer > 0) { ctx.globalAlpha = 0.35; ctx.fillStyle = '#4fd1c5'; ctx.beginPath(); ctx.arc(-12, 0, p.radius * 0.8, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1; } ctx.restore(); ctx.fillStyle = 'rgba(15,23,42,0.9)'; ctx.fillRect(p.x - 21, p.y - 30, 42, 6); ctx.fillStyle = '#4fd1c5'; ctx.fillRect(p.x - 21, p.y - 30, 42 * (p.hp / p.maxHp), 6); }
function drawEnemies() { for (const e of game.enemies) { const color = e.hitFlash > 0 ? '#ffffff' : `hsl(${e.hue} 85% 62%)`; ctx.fillStyle = color; ctx.beginPath(); ctx.arc(e.x, e.y, e.radius, 0, Math.PI * 2); ctx.fill(); if (e.type === 'tank' || e.elite || e.boss || e.miniBoss) { ctx.strokeStyle = e.boss ? 'rgba(147,197,253,0.95)' : e.miniBoss ? 'rgba(74,222,128,0.95)' : e.elite ? 'rgba(96,165,250,0.85)' : 'rgba(255,255,255,0.35)'; ctx.lineWidth = e.boss ? 5 : 4; ctx.stroke(); } if (e.boss || e.miniBoss) { ctx.fillStyle = 'rgba(15,23,42,0.9)'; ctx.fillRect(e.x - 36, e.y - 54, 72, 7); ctx.fillStyle = e.boss ? '#60a5fa' : '#22c55e'; ctx.fillRect(e.x - 36, e.y - 54, 72 * (e.hp / e.maxHp), 7); } } }
function drawBullets() { for (const b of game.bullets) { ctx.fillStyle = b.hostile ? '#93c5fd' : '#f8fafc'; ctx.beginPath(); ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2); ctx.fill(); } }
function drawParticles() { for (const p of game.particles) { ctx.globalAlpha = Math.max(0, p.life / p.maxLife); ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill(); } ctx.globalAlpha = 1; }
function drawPickups() { for (const p of game.pickups) { const pulse = Math.sin(p.pulse) * 1.5; ctx.fillStyle = p.type === 'medkit' ? '#22c55e' : '#ffd166'; ctx.beginPath(); ctx.arc(p.x, p.y, p.radius + pulse, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,0.92)'; if (p.type === 'medkit') { ctx.fillRect(p.x - 2, p.y - 6, 4, 12); ctx.fillRect(p.x - 6, p.y - 2, 12, 4); } else { ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(2.5, p.radius * 0.4), 0, Math.PI * 2); ctx.fill(); } } }
function drawCrosshair() { if (!mouse.inside || game.state === 'gameover') return; ctx.save(); ctx.strokeStyle = 'rgba(248,250,252,0.7)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(mouse.x, mouse.y, 10, 0, Math.PI * 2); ctx.stroke(); ctx.beginPath(); ctx.moveTo(mouse.x - 14, mouse.y); ctx.lineTo(mouse.x + 14, mouse.y); ctx.moveTo(mouse.x, mouse.y - 14); ctx.lineTo(mouse.x, mouse.y + 14); ctx.stroke(); ctx.restore(); }

function render() {
  ctx.clearRect(0, 0, WIDTH, HEIGHT); ctx.save(); if (game.shakeTimer > 0) { const mag = game.shakeTimer > 0.12 ? 6 : 3; ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag); }
  const gradient = ctx.createLinearGradient(0, 0, 0, HEIGHT); gradient.addColorStop(0, '#0b1422'); gradient.addColorStop(1, '#09111b'); ctx.fillStyle = gradient; ctx.fillRect(0, 0, WIDTH, HEIGHT);
  drawGrid(); drawPickups(); drawBullets(); drawEnemies(); drawParticles(); drawPlayer(game.player); drawCrosshair();
  if (game.flashTimer > 0) { ctx.fillStyle = 'rgba(255,107,107,0.14)'; ctx.fillRect(0, 0, WIDTH, HEIGHT); }
  if (game.player.hp < game.player.maxHp * 0.35) { ctx.fillStyle = 'rgba(255,0,64,0.08)'; ctx.fillRect(0, 0, WIDTH, HEIGHT); }
  ctx.fillStyle = 'rgba(191,208,230,0.9)'; ctx.font = '14px sans-serif'; ctx.fillText(`${getStage(game.elapsed).name} · 左键冲刺 · P 暂停 · 阶段二有小 Boss 奖励节点`, 16, HEIGHT - 18); ctx.restore();
}

function loop(timestamp) { const dt = Math.min(0.033, (timestamp - lastTime) / 1000 || 0); lastTime = timestamp; update(dt); render(); requestAnimationFrame(loop); }

function togglePause() {
  if (game.state !== 'playing') return;
  game.paused = !game.paused;
  overlay.classList.toggle('hidden', !game.paused);
  if (game.paused) {
    overlayTitle.textContent = '已暂停';
    overlayText.textContent = '按 P 继续，或打开设置调整音量。';
    overlayButton.textContent = '继续游戏';
  }
}

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (['w', 'a', 's', 'd'].includes(key)) keys.add(key);
  if (key === 'r') resetGame(true);
  if (key === 'p') togglePause();
  if (key === 'enter' && game.state !== 'playing' && game.state !== 'upgrade') startGame();
});
window.addEventListener('keyup', (event) => keys.delete(event.key.toLowerCase()));
canvas.addEventListener('mousemove', (event) => { const rect = canvas.getBoundingClientRect(); mouse.x = ((event.clientX - rect.left) / rect.width) * WIDTH; mouse.y = ((event.clientY - rect.top) / rect.height) * HEIGHT; mouse.inside = true; });
canvas.addEventListener('mouseleave', () => { mouse.inside = false; });
canvas.addEventListener('mouseenter', () => { mouse.inside = true; });
canvas.addEventListener('click', (event) => { event.preventDefault(); if (game.state === 'playing') { const moveX = (keys.has('d') ? 1 : 0) - (keys.has('a') ? 1 : 0); const moveY = (keys.has('s') ? 1 : 0) - (keys.has('w') ? 1 : 0); tryDash(moveX, moveY); } else if (game.state !== 'upgrade') startGame(); });
canvas.addEventListener('contextmenu', (event) => event.preventDefault());
restartButton.addEventListener('click', () => resetGame(true));
overlayButton.addEventListener('click', () => { if (game.paused) { togglePause(); return; } if (game.state !== 'playing') resetGame(true); });
settingsButton.addEventListener('click', () => { settingsOverlay.classList.remove('hidden'); });
closeSettingsButton.addEventListener('click', () => { settingsOverlay.classList.add('hidden'); });
volumeSlider.value = String(Math.round(settings.volume * 100));
muteToggle.checked = settings.muted;
volumeSlider.addEventListener('input', () => { settings.volume = Number(volumeSlider.value) / 100; saveSettings(); });
muteToggle.addEventListener('change', () => { settings.muted = muteToggle.checked; saveSettings(); });

resetGame(false); showMenu(); requestAnimationFrame(loop);
