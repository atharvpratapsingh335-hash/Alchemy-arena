/* Alchemy Arena — Phase 2.
 * All character tuning lives in CHARACTERS.
 * Includes Homunculus Boss every 3rd wave, Riza 3-shot burst,
 * refined Alphonse/Riza/Winry abilities, and full tablet touch controls.
 */
"use strict";

const CHARACTERS = {
  edward: {
    name: "Edward Elric", role: "BALANCED ALCHEMIST", color: "#e6b45a", initial: "E",
    hp: 110, speed: 205, damage: 22, attackRate: 0.34,
    abilityQ: "Stone Pillar", abilityE: "Transmutation Shockwave",
    qCost: 24, eCost: 34, qCooldown: 4.2, eCooldown: 6.5,
    style: "blade", q: "pillar", e: "shock"
  },
  mustang: {
    name: "Roy Mustang", role: "RANGED / HIGH DAMAGE", color: "#f18a57", initial: "R",
    hp: 82, speed: 190, damage: 18, attackRate: 0.42,
    abilityQ: "Flame Wave", abilityE: "Wide Explosion",
    qCost: 28, eCost: 42, qCooldown: 4.8, eCooldown: 7.2,
    style: "flame", q: "flame", e: "explosion"
  },
  scar: {
    name: "Scar", role: "MELEE / BURST", color: "#d77b91", initial: "S",
    hp: 125, speed: 185, damage: 27, attackRate: 0.52,
    abilityQ: "Deconstruction Dash", abilityE: "Ground Shatter",
    qCost: 25, eCost: 38, qCooldown: 4.5, eCooldown: 7.0,
    style: "burst", q: "dash", e: "shatter"
  },
  alphonse: {
    name: "Alphonse Elric", role: "TANK", color: "#9bb7c8", initial: "A",
    hp: 155, speed: 160, damage: 26, attackRate: 0.55,
    abilityQ: "Ground Spike", abilityE: "Guard Shield",
    qCost: 26, eCost: 24, qCooldown: 5.0, eCooldown: 6.0,
    style: "tank", q: "spike", e: "guard"
  },
  riza: {
    name: "Riza Hawkeye", role: "SNIPER / FAST", color: "#a9c77c", initial: "H",
    hp: 92, speed: 228, damage: 14, attackRate: 0.44,
    abilityQ: "Piercing Shot", abilityE: "Tactical Roll",
    qCost: 22, eCost: 18, qCooldown: 3.8, eCooldown: 4.0,
    style: "sniper", q: "pierce", e: "roll"
  },
  winry: {
    name: "Winry Rockbell", role: "SUPPORT / SPEED", color: "#e4a2bd", initial: "W",
    hp: 102, speed: 222, damage: 17, attackRate: 0.36,
    abilityQ: "Quick Repair", abilityE: "Automail Turret",
    qCost: 24, eCost: 34, qCooldown: 6.5, eCooldown: 7.5,
    style: "support", q: "heal", e: "turret"
  }
};

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const W = canvas.width, H = canvas.height;
const selectScreen = document.getElementById("selectScreen");
const gameScreen = document.getElementById("gameScreen");
const grid = document.getElementById("characterGrid");
const startButton = document.getElementById("startButton");

let chosen = null, game = null, lastTime = 0, animationId = 0, propHitTimer = 0;
const keys = new Set();
const mouse = { x: W / 2, y: H / 2, down: false };
const touchInput = { moveX: 0, moveY: 0, aimX: 1, aimY: 0, attacking: false };
const activeSticks = { move: null, aim: null };

/* ---------------- Touch Controls ---------------- */
function setupStick(zoneId, knobId, kind) {
  const zone = document.getElementById(zoneId);
  const knob = document.getElementById(knobId);
  if (!zone || !knob) return;

  const updateStick = (e) => {
    const rect = zone.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const max = rect.width * 0.31;
    let dx = e.clientX - cx;
    let dy = e.clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > max) { dx = dx / dist * max; dy = dy / dist * max; }
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
    const nx = dx / max, ny = dy / max;
    if (kind === "move") {
      touchInput.moveX = nx;
      touchInput.moveY = ny;
    } else if (Math.hypot(nx, ny) > 0.12) {
      touchInput.aimX = nx;
      touchInput.aimY = ny;
    }
  };

  zone.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    activeSticks[kind] = e.pointerId;
    if (zone.setPointerCapture) zone.setPointerCapture(e.pointerId);
    updateStick(e);
  });
  zone.addEventListener("pointermove", (e) => {
    if (activeSticks[kind] === e.pointerId) {
      e.preventDefault();
      updateStick(e);
    }
  });
  const release = (e) => {
    if (activeSticks[kind] === e.pointerId) {
      activeSticks[kind] = null;
      knob.style.transform = "translate(0, 0)";
      if (kind === "move") {
        touchInput.moveX = 0;
        touchInput.moveY = 0;
      }
    }
  };
  zone.addEventListener("pointerup", release);
  zone.addEventListener("pointercancel", release);
  zone.addEventListener("lostpointercapture", release);
}

setupStick("moveZone", "moveKnob", "move");
setupStick("aimZone", "aimKnob", "aim");

function bindHold(id, onDown, onUp) {
  const el = document.getElementById(id);
  if (!el) return;
  el.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    if (el.setPointerCapture) el.setPointerCapture(e.pointerId);
    onDown();
  });
  ["pointerup", "pointercancel", "lostpointercapture"].forEach((type) => {
    el.addEventListener(type, () => onUp());
  });
}

bindHold("touchAttack", () => { touchInput.attacking = true; }, () => { touchInput.attacking = false; });

function bindTap(id, action) {
  const el = document.getElementById(id);
  if (!el) return;
  el.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    action();
  });
}
bindTap("touchQ", () => useAbility("q"));
bindTap("touchE", () => useAbility("e"));
bindTap("touchDash", () => dash());

/* ---------------- UI & Setup ---------------- */
function buildSelect() {
  grid.innerHTML = "";
  Object.entries(CHARACTERS).forEach(([id, c]) => {
    const card = document.createElement("button");
    card.className = "character-card";
    const burstTag = id === "riza" ? " · 3-Shot Burst" : "";
    card.innerHTML = `<div class="card-top"><div class="sigil" style="--accent:${c.color}">${c.initial}</div><div><h3>${c.name}</h3><div class="role">${c.role}</div></div></div><p>HP ${c.hp} · Speed ${c.speed}${burstTag}<br>Q: ${c.abilityQ}<br>E: ${c.abilityE}</p>`;
    card.addEventListener("click", () => {
      chosen = id;
      document.querySelectorAll(".character-card").forEach((x) => x.classList.remove("selected"));
      card.classList.add("selected");
      startButton.disabled = false;
    });
    grid.appendChild(card);
  });
}
buildSelect();

function startGame() {
  if (!chosen) return;
  cancelAnimationFrame(animationId);
  selectScreen.classList.add("hidden");
  gameScreen.classList.remove("hidden");
  document.getElementById("gameOverOverlay").classList.add("hidden");
  document.getElementById("pauseOverlay").classList.add("hidden");
  document.getElementById("bossBar").classList.add("hidden");

  const c = CHARACTERS[chosen];
  game = {
    character: c,
    id: chosen,
    player: {
      x: W / 2, y: H / 2, r: 15,
      hp: c.hp, maxHp: c.hp,
      alchemy: 100, maxAlchemy: 100,
      angle: 0, invuln: 0, dash: 0, dashAngle: 0,
      attackCd: 0, qCd: 0, eCd: 0, guard: 0, speedBoost: 0
    },
    enemies: [],
    enemyProjectiles: [],
    props: [],
    particles: [],
    projectiles: [],
    turrets: [],
    pendingShots: [],
    rings: [],
    wave: 1,
    spawnLeft: 0,
    spawnTimer: 0,
    bossSpawned: false,
    between: 0,
    score: 0,
    shake: 0,
    flash: 0,
    paused: false,
    over: false,
    hitStop: 0
  };
  seedProps();
  beginWave();
  updateHud();
  lastTime = performance.now();
  animationId = requestAnimationFrame(loop);
}

function seedProps() {
  game.props = [];
  const spots = [
    [140, 130], [310, 100], [650, 115], [825, 150],
    [120, 420], [320, 490], [670, 470], [840, 430],
    [470, 95], [485, 510]
  ];
  spots.forEach((p, i) => {
    game.props.push({
      x: p[0], y: p[1], r: 18 + (i % 3) * 3,
      hp: 3, max: 3, type: i % 2 ? "pillar" : "crate", alive: true
    });
  });
}

function isBossWave(wave) {
  return wave % 3 === 0;
}

function beginWave() {
  game.bossSpawned = false;
  if (isBossWave(game.wave)) {
    game.spawnLeft = Math.min(6, 2 + Math.floor(game.wave / 3));
    game.spawnTimer = 1.2;
    spawnBoss();
    document.getElementById("waveLabel").textContent = `WAVE ${game.wave} • BOSS`;
  } else {
    game.spawnLeft = 3 + game.wave * 2;
    game.spawnTimer = 0.5;
    document.getElementById("waveLabel").textContent = `WAVE ${game.wave}`;
  }
  game.between = 0;
}

function spawnBoss() {
  const tier = Math.floor(game.wave / 3);
  const maxHp = 260 + tier * 120;
  const side = Math.floor(Math.random() * 4);
  const x = side === 0 ? 60 : side === 1 ? W - 60 : W / 2;
  const y = side === 2 ? 60 : side === 3 ? H - 60 : 80;

  game.enemies.push({
    x, y, r: 28,
    hp: maxHp, maxHp,
    speed: 62 + tier * 5,
    damage: 20 + tier * 3,
    attackCd: 0.6,
    radialCd: 2.2,
    radialCount: 10 + tier * 2,
    stun: 0, knock: 0, knockPower: 0,
    isBoss: true, heavy: true,
    name: tier === 1 ? "LUST • HOMUNCULUS" : tier === 2 ? "GLUTTONY • HOMUNCULUS" : `HOMUNCULUS MK-${tier}`,
    color: "#c93b5a",
    pulse: 0
  });
  game.bossSpawned = true;
  game.shake = 10;
  burst(x, y, "#ff5c7c", 30);
  addRing(x, y, 75, "#ff5c7c");
}

function updateHud() {
  const c = game.character, p = game.player;
  document.getElementById("playerName").textContent = c.name;
  document.getElementById("playerPortrait").textContent = c.initial;
  document.getElementById("playerPortrait").style.background = c.color;
  document.getElementById("abilityQ").textContent = c.abilityQ;
  document.getElementById("abilityE").textContent = c.abilityE;
  document.getElementById("hpText").textContent = `${Math.ceil(Math.max(0, p.hp))} / ${p.maxHp}`;
  document.getElementById("alchemyText").textContent = `${Math.floor(p.alchemy)} / 100`;
  document.getElementById("hpFill").style.width = `${clamp(p.hp / p.maxHp * 100, 0, 100)}%`;
  document.getElementById("alchemyFill").style.width = `${clamp(p.alchemy, 0, 100)}%`;
  document.getElementById("scoreCount").textContent = `KO ${game.score}`;
  document.getElementById("enemyCount").textContent = `ENEMIES ${game.enemies.length}`;

  const boss = game.enemies.find((e) => e.isBoss);
  const bossBar = document.getElementById("bossBar");
  if (boss) {
    bossBar.classList.remove("hidden");
    document.getElementById("bossName").textContent = boss.name;
    document.getElementById("bossHpText").textContent = `${Math.max(0, Math.ceil(boss.hp))} / ${boss.maxHp}`;
    document.getElementById("bossHpFill").style.width = `${clamp(boss.hp / boss.maxHp * 100, 0, 100)}%`;
  } else {
    bossBar.classList.add("hidden");
  }
}

/* ---------------- Input Listeners ---------------- */
function pointerPos(e) {
  const rect = canvas.getBoundingClientRect();
  mouse.x = (e.clientX - rect.left) * W / rect.width;
  mouse.y = (e.clientY - rect.top) * H / rect.height;
}
canvas.addEventListener("mousemove", pointerPos);
canvas.addEventListener("mousedown", (e) => {
  pointerPos(e);
  if (e.button === 0) mouse.down = true;
});
window.addEventListener("mouseup", () => { mouse.down = false; });

function togglePause() {
  if (!game || game.over) return;
  game.paused = !game.paused;
  document.getElementById("pauseOverlay").classList.toggle("hidden", !game.paused);
}

window.addEventListener("keydown", (e) => {
  const k = e.key.toLowerCase();
  keys.add(k);
  if ([" ", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(k)) e.preventDefault();
  if (k === "escape" && game && !game.over) togglePause();
  if (k === "r" && game && game.over) { goToCharacterSelect(); return; }
  if (k === "q") useAbility("q");
  if (k === "e") useAbility("e");
  if (k === " ") dash();
});
window.addEventListener("keyup", (e) => keys.delete(e.key.toLowerCase()));

document.getElementById("pauseButton").onclick = togglePause;
document.getElementById("resumeButton").onclick = togglePause;
startButton.onclick = startGame;
document.getElementById("restartButton").onclick = startGame;
document.getElementById("changeCharacterButton").onclick = goToCharacterSelect;

function goToCharacterSelect() {
  cancelAnimationFrame(animationId);
  game = null;
  gameScreen.classList.add("hidden");
  selectScreen.classList.remove("hidden");
}

/* ---------------- Combat & Abilities ---------------- */
function getAimAngle() {
  return game ? game.player.angle : 0;
}

function addRing(x, y, maxR, color) {
  game.rings.push({ x, y, r: 8, maxR, color, life: 0.35, maxLife: 0.35 });
}

function useAbility(which) {
  if (!game || game.paused || game.over) return;
  const p = game.player, c = game.character;
  const cd = which === "q" ? "qCd" : "eCd";
  const cost = which === "q" ? c.qCost : c.eCost;
  if (p[cd] > 0 || p.alchemy < cost) return;

  p.alchemy -= cost;
  p[cd] = which === "q" ? c.qCooldown : c.eCooldown;
  const type = which === "q" ? c.q : c.e;
  const aim = getAimAngle();

  if (type === "pillar") {
    const px = clamp(p.x + Math.cos(aim) * 75, 45, W - 45);
    const py = clamp(p.y + Math.sin(aim) * 75, 45, H - 45);
    game.props.push({ x: px, y: py, r: 22, hp: 5, max: 5, type: "magic", alive: true, life: 8 });
    burst(px, py, "#58c9f0", 18);
    addRing(px, py, 50, "#58c9f0");
  }
  else if (type === "shock" || type === "explosion" || type === "shatter") {
    const radius = type === "explosion" ? 145 : 108;
    const dmg = type === "explosion" ? 50 : 38;
    areaAttack(p.x, p.y, radius, dmg, type === "explosion" ? "#ff884d" : "#65d7ee");
    game.shake = type === "explosion" ? 12 : 8;
    game.hitStop = 0.04;
  }
  else if (type === "spike") {
    // Refined Alphonse Q: directional Ground Spike line + radial stomp
    areaAttack(p.x, p.y, 75, 22, "#9edcf0");
    for (let i = 1; i <= 3; i++) {
      const sx = clamp(p.x + Math.cos(aim) * (i * 58), 35, W - 35);
      const sy = clamp(p.y + Math.sin(aim) * (i * 58), 35, H - 35);
      areaAttack(sx, sy, 48, 34, "#b8d7e6");
    }
    game.shake = 10;
    game.hitStop = 0.045;
  }
  else if (type === "flame") {
    for (let i = -2; i <= 2; i++) {
      const a = aim + i * 0.18;
      game.projectiles.push({
        x: p.x + Math.cos(a) * 16, y: p.y + Math.sin(a) * 16,
        vx: Math.cos(a) * 410, vy: Math.sin(a) * 410,
        r: 8, damage: 24, life: 0.78, color: "#ff884d", pierce: 1
      });
    }
    burst(p.x + Math.cos(aim) * 20, p.y + Math.sin(aim) * 20, "#ffaa66", 12);
  }
  else if (type === "dash") {
    p.dash = 0.25;
    p.dashAngle = aim;
    p.invuln = 0.36;
    areaAttack(p.x, p.y, 68, 26, "#d77b91");
  }
  else if (type === "roll") {
    // Refined Riza E: Tactical Roll + brief speed boost + rear cover shot
    p.dash = 0.22;
    p.dashAngle = aim;
    p.invuln = 0.42;
    p.speedBoost = 1.6;
    const back = aim + Math.PI;
    game.projectiles.push({
      x: p.x, y: p.y,
      vx: Math.cos(back) * 580, vy: Math.sin(back) * 580,
      r: 5, damage: 22, life: 0.7, color: "#d6ed9c", pierce: 1
    });
    burst(p.x, p.y, "#c2e088", 14);
  }
  else if (type === "guard") {
    // Refined Alphonse E: stronger Guard Shield + knockback pulse
    p.guard = 3.2;
    addRing(p.x, p.y, 85, "#9edcf0");
    burst(p.x, p.y, "#9edcf0", 24);
    game.enemies.forEach((e) => {
      if (Math.hypot(e.x - p.x, e.y - p.y) < 95 + e.r) {
        e.knock = Math.atan2(e.y - p.y, e.x - p.x);
        e.knockPower = e.isBoss ? 80 : 180;
        e.stun = Math.max(e.stun, e.isBoss ? 0.1 : 0.25);
      }
    });
  }
  else if (type === "pierce") {
    // Refined Riza Q: high-velocity Piercing Rifle Shot with long trail
    game.projectiles.push({
      x: p.x + Math.cos(aim) * 18, y: p.y + Math.sin(aim) * 18,
      vx: Math.cos(aim) * 760, vy: Math.sin(aim) * 760,
      r: 6, damage: 72, life: 1.2, color: "#e8ff9c", pierce: 6
    });
    game.shake = 5;
    burst(p.x + Math.cos(aim) * 20, p.y + Math.sin(aim) * 20, "#e8ff9c", 12);
  }
  else if (type === "heal") {
    // Refined Winry Q: Quick Repair (heals + speed boost + small alchemy refund on nearby prop)
    p.hp = Math.min(p.maxHp, p.hp + 45);
    p.speedBoost = 1.8;
    p.invuln = Math.max(p.invuln, 0.25);
    addRing(p.x, p.y, 58, "#8ce6b2");
    burst(p.x, p.y, "#8ce6b2", 26);
  }
  else if (type === "turret") {
    // Refined Winry E: Automail Turret (max 2 active, longer life, fires faster)
    if (game.turrets.length >= 2) game.turrets.shift();
    const tx = clamp(p.x - Math.cos(aim) * 32, 36, W - 36);
    const ty = clamp(p.y - Math.sin(aim) * 32, 36, H - 36);
    game.turrets.push({ x: tx, y: ty, life: 11, cd: 0.15 });
    addRing(tx, ty, 40, "#e9a9c5");
    burst(tx, ty, "#e9a9c5", 16);
  }
}

function dash() {
  if (!game || game.paused || game.over || game.player.dash > 0) return;
  const p = game.player;
  p.dash = 0.19;
  p.dashAngle = getAimAngle();
  p.invuln = 0.28;
  burst(p.x, p.y, game.character.color, 8);
}

function areaAttack(x, y, r, damage, color = "#65d7ee") {
  burst(x, y, color, 24);
  addRing(x, y, r, color);
  game.enemies.forEach((e) => {
    if (Math.hypot(e.x - x, e.y - y) < r + e.r) {
      e.hp -= damage;
      e.stun = Math.max(e.stun, e.isBoss ? 0.05 : 0.18);
      e.knock = Math.atan2(e.y - y, e.x - x);
      e.knockPower = e.isBoss ? 35 : 100;
    }
  });
}

function burst(x, y, color, n) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const s = 35 + Math.random() * 220;
    game.particles.push({
      x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
      life: 0.25 + Math.random() * 0.45, max: 0.7,
      color, r: 2 + Math.random() * 3
    });
  }
}

function fireSingleBullet(angle, speed, damage, color, r, life, pierce = 0) {
  const p = game.player;
  game.projectiles.push({
    x: p.x + Math.cos(angle) * 18,
    y: p.y + Math.sin(angle) * 18,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    r, damage, life, color, pierce
  });
}

function shoot() {
  const p = game.player, c = game.character;
  if (p.attackCd > 0) return;
  p.attackCd = c.attackRate;
  const a = p.angle;

  if (c.style === "blade" || c.style === "burst" || c.style === "tank") {
    areaAttack(p.x + Math.cos(a) * 34, p.y + Math.sin(a) * 34, c.style === "tank" ? 48 : 42, c.damage, c.color);
    return;
  }

  // Riza Hawkeye 3-shot burst basic attack
  if (c.style === "sniper") {
    const spread = [-0.045, 0, 0.045];
    fireSingleBullet(a + spread[0], 640, c.damage, "#d6ed9c", 4.5, 0.85, 0);
    game.pendingShots.push({ delay: 0.065, angleOffset: spread[1], speed: 640, damage: c.damage, color: "#d6ed9c", r: 4.5, life: 0.85 });
    game.pendingShots.push({ delay: 0.13, angleOffset: spread[2], speed: 640, damage: c.damage, color: "#d6ed9c", r: 4.5, life: 0.85 });
    return;
  }

  let speed = 560, damage = c.damage, color = c.color, r = 5, life = 0.8;
  if (c.style === "flame") { speed = 470; color = "#ff8a4f"; r = 7; damage += 4; }
  if (c.style === "support") { speed = 520; color = "#f0b1cf"; }
  fireSingleBullet(a, speed, damage, color, r, life, 0);
}

function spawnEnemy() {
  const side = Math.floor(Math.random() * 4);
  const x = side === 0 ? 30 : side === 1 ? W - 30 : Math.random() * W;
  const y = side === 2 ? 30 : side === 3 ? H - 30 : Math.random() * H;
  const heavy = !isBossWave(game.wave) && game.wave > 1 && Math.random() < 0.18;
  game.enemies.push({
    x, y, r: heavy ? 19 : 13,
    hp: heavy ? 90 + game.wave * 8 : 34 + game.wave * 5,
    maxHp: heavy ? 90 + game.wave * 8 : 34 + game.wave * 5,
    speed: heavy ? 58 : 75 + Math.random() * 18,
    damage: heavy ? 16 : 9 + game.wave * 0.8,
    attackCd: 0, stun: 0, knock: 0, knockPower: 0,
    heavy, isBoss: false,
    color: heavy ? "#c67bce" : "#6f9a9b"
  });
}

/* ---------------- Update Loop ---------------- */
function update(dt) {
  if (game.hitStop > 0) {
    game.hitStop -= dt;
    return;
  }
  const p = game.player, c = game.character;

  // Dual-stick / mouse aiming
  if (Math.hypot(touchInput.aimX, touchInput.aimY) > 0.12 && (activeSticks.aim !== null || touchInput.attacking)) {
    p.angle = Math.atan2(touchInput.aimY, touchInput.aimX);
  } else {
    p.angle = Math.atan2(mouse.y - p.y, mouse.x - p.x);
  }

  p.invuln = Math.max(0, p.invuln - dt);
  p.dash = Math.max(0, p.dash - dt);
  p.attackCd = Math.max(0, p.attackCd - dt);
  p.qCd = Math.max(0, p.qCd - dt);
  p.eCd = Math.max(0, p.eCd - dt);
  p.guard = Math.max(0, p.guard - dt);
  p.speedBoost = Math.max(0, p.speedBoost - dt);
  p.alchemy = Math.min(100, p.alchemy + 5.5 * dt);

  if (mouse.down || touchInput.attacking) shoot();

  // Delayed shots (Riza 3-shot burst follow-ups)
  game.pendingShots.forEach((s) => {
    s.delay -= dt;
    if (s.delay <= 0) {
      fireSingleBullet(p.angle + s.angleOffset, s.speed, s.damage, s.color, s.r, s.life, 0);
    }
  });
  game.pendingShots = game.pendingShots.filter((s) => s.delay > 0);

  // Movement
  let dx = (keys.has("d") ? 1 : 0) - (keys.has("a") ? 1 : 0) + touchInput.moveX;
  let dy = (keys.has("s") ? 1 : 0) - (keys.has("w") ? 1 : 0) + touchInput.moveY;
  const moveLen = Math.hypot(dx, dy);
  const speedMult = p.speedBoost > 0 ? 1.28 : 1;
  if (p.dash > 0) {
    p.x += Math.cos(p.dashAngle) * c.speed * 2.8 * dt;
    p.y += Math.sin(p.dashAngle) * c.speed * 2.8 * dt;
  } else if (moveLen > 0.01) {
    const scale = Math.min(1, moveLen) / moveLen;
    p.x += dx * scale * c.speed * speedMult * dt;
    p.y += dy * scale * c.speed * speedMult * dt;
  }
  p.x = clamp(p.x, 22, W - 22);
  p.y = clamp(p.y, 22, H - 22);

  // Wave spawning
  if (game.spawnLeft > 0) {
    game.spawnTimer -= dt;
    if (game.spawnTimer <= 0) {
      spawnEnemy();
      game.spawnLeft--;
      game.spawnTimer = Math.max(0.32, (isBossWave(game.wave) ? 2.2 : 0.95) - game.wave * 0.02);
    }
  } else if (game.enemies.length === 0) {
    game.between += dt;
    if (game.between > 2.2) {
      game.wave++;
      beginWave();
      p.alchemy = Math.min(100, p.alchemy + 20);
      p.hp = Math.min(p.maxHp, p.hp + 15);
    }
  }

  // Enemies & Homunculus Boss AI
  game.enemies.forEach((e) => {
    if (e.isBoss) {
      e.pulse += dt * 4;
      e.radialCd -= dt;
      if (e.radialCd <= 0) {
        // Radial energy projectile burst
        const count = e.radialCount;
        const offset = Math.atan2(p.y - e.y, p.x - e.x);
        for (let i = 0; i < count; i++) {
          const ang = offset + (i / count) * Math.PI * 2;
          game.enemyProjectiles.push({
            x: e.x + Math.cos(ang) * (e.r + 4),
            y: e.y + Math.sin(ang) * (e.r + 4),
            vx: Math.cos(ang) * 210,
            vy: Math.sin(ang) * 210,
            r: 6, damage: 12, life: 3.4, color: "#ff4f7a"
          });
        }
        addRing(e.x, e.y, 68, "#ff4f7a");
        burst(e.x, e.y, "#ff4f7a", 16);
        e.radialCd = Math.max(2.0, 3.2 - game.wave * 0.08);
      }
    }

    if (e.stun > 0) { e.stun -= dt; return; }
    if (e.knockPower > 0) {
      e.x += Math.cos(e.knock) * e.knockPower * dt;
      e.y += Math.sin(e.knock) * e.knockPower * dt;
      e.knockPower = Math.max(0, e.knockPower - 260 * dt);
    }

    const a = Math.atan2(p.y - e.y, p.x - e.x);
    const d = Math.hypot(p.x - e.x, p.y - e.y);
    if (d > p.r + e.r + 3) {
      e.x += Math.cos(a) * e.speed * dt;
      e.y += Math.sin(a) * e.speed * dt;
    } else {
      e.attackCd -= dt;
      if (e.attackCd <= 0) {
        if (p.invuln <= 0) {
          p.hp -= e.damage * (p.guard > 0 ? 0.3 : 1);
          game.flash = 0.14;
          game.shake = Math.max(game.shake, e.isBoss ? 8 : 4);
        }
        e.attackCd = e.isBoss ? 0.9 : 0.8;
      }
    }
    e.x = clamp(e.x, e.r + 18, W - e.r - 18);
    e.y = clamp(e.y, e.r + 18, H - e.r - 18);
  });

  game.enemies = game.enemies.filter((e) => {
    if (e.hp <= 0) {
      game.score += e.isBoss ? 5 : 1;
      p.alchemy = Math.min(100, p.alchemy + (e.isBoss ? 40 : 7));
      if (e.isBoss) {
        p.hp = Math.min(p.maxHp, p.hp + 25);
        game.shake = 14;
        addRing(e.x, e.y, 130, "#ff4f7a");
        burst(e.x, e.y, "#ff829c", 42);
      } else {
        burst(e.x, e.y, e.color, 10);
      }
      return false;
    }
    return true;
  });

  // Player projectiles
  game.projectiles.forEach((b) => {
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.life -= dt;
    for (const e of game.enemies) {
      if (!b.dead && Math.hypot(e.x - b.x, e.y - b.y) < e.r + b.r) {
        e.hp -= b.damage;
        e.stun = Math.max(e.stun, e.isBoss ? 0.02 : 0.08);
        e.knock = Math.atan2(e.y - b.y, e.x - b.x);
        e.knockPower = e.isBoss ? 18 : 55;
        burst(b.x, b.y, b.color, 5);
        if (b.pierce > 0) b.pierce--;
        else b.dead = true;
      }
    }
  });
  game.projectiles = game.projectiles.filter((b) => b.life > 0 && !b.dead && b.x > -20 && b.x < W + 20 && b.y > -20 && b.y < H + 20);

  // Enemy / Boss radial projectiles
  game.enemyProjectiles.forEach((b) => {
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.life -= dt;
    if (!b.dead && Math.hypot(p.x - b.x, p.y - b.y) < p.r + b.r) {
      if (p.invuln <= 0) {
        p.hp -= b.damage * (p.guard > 0 ? 0.3 : 1);
        game.flash = 0.12;
        game.shake = Math.max(game.shake, 4);
      }
      burst(b.x, b.y, b.color, 6);
      b.dead = true;
    }
  });
  game.enemyProjectiles = game.enemyProjectiles.filter((b) => b.life > 0 && !b.dead && b.x > -20 && b.x < W + 20 && b.y > -20 && b.y < H + 20);

  // Turrets (Winry)
  game.turrets.forEach((t) => {
    t.life -= dt;
    t.cd -= dt;
    if (t.cd <= 0 && game.enemies.length) {
      const target = game.enemies.reduce((a, b) =>
        Math.hypot(b.x - t.x, b.y - t.y) < Math.hypot(a.x - t.x, a.y - t.y) ? b : a
      );
      const a = Math.atan2(target.y - t.y, target.x - t.x);
      game.projectiles.push({
        x: t.x, y: t.y,
        vx: Math.cos(a) * 520, vy: Math.sin(a) * 520,
        r: 4, damage: 15, life: 0.85, color: "#f1b4d0", pierce: 0
      });
      t.cd = 0.5;
    }
  });
  game.turrets = game.turrets.filter((t) => t.life > 0);

  // Props & effects
  game.props.forEach((o) => {
    if (!o.alive) return;
    if (o.life !== undefined) {
      o.life -= dt;
      if (o.life <= 0) o.alive = false;
    }
  });
  game.rings.forEach((ring) => {
    ring.life -= dt;
    ring.r += (ring.maxR - ring.r) * Math.min(1, dt * 11);
  });
  game.rings = game.rings.filter((ring) => ring.life > 0);

  game.particles.forEach((b) => {
    b.x += b.vx * dt; b.y += b.vy * dt;
    b.vx *= 0.97; b.vy *= 0.97; b.life -= dt;
  });
  game.particles = game.particles.filter((b) => b.life > 0);

  game.shake = Math.max(0, game.shake - 30 * dt);
  game.flash = Math.max(0, game.flash - dt);
  if (p.hp <= 0) endGame();
  updateHud();
}

function interactProps() {
  if (!game || game.over) return;
  game.props.forEach((o) => {
    if (!o.alive) return;
    if (Math.hypot(o.x - game.player.x, o.y - game.player.y) < o.r + 30) {
      o.hp -= 1;
      o.alive = o.hp > 0;
      if (!o.alive) {
        game.player.alchemy = Math.min(100, game.player.alchemy + 24);
        burst(o.x, o.y, "#d4bd83", 14);
      }
    }
  });
}

/* ---------------- Rendering ---------------- */
function draw() {
  ctx.save();
  if (game.shake > 0) {
    ctx.translate((Math.random() - 0.5) * game.shake, (Math.random() - 0.5) * game.shake);
  }
  ctx.clearRect(-20, -20, W + 40, H + 40);
  ctx.fillStyle = "#26352f";
  ctx.fillRect(0, 0, W, H);

  // Stone floor tiles
  for (let y = 0; y < H; y += 48) {
    for (let x = 0; x < W; x += 48) {
      ctx.fillStyle = ((x / 48 + y / 48) % 2) ? "#293a34" : "#2c3d36";
      ctx.fillRect(x, y, 47, 47);
      ctx.strokeStyle = "#34483e";
      ctx.strokeRect(x + 0.5, y + 0.5, 46, 46);
    }
  }

  // Courtyard walls
  ctx.fillStyle = "#58645c";
  ctx.fillRect(0, 0, W, 17); ctx.fillRect(0, H - 17, W, 17);
  ctx.fillRect(0, 0, 17, H); ctx.fillRect(W - 17, 0, 17, H);
  ctx.strokeStyle = "#9d9b7b"; ctx.lineWidth = 2;
  ctx.strokeRect(19, 19, W - 38, H - 38);

  // Transmutation circles
  [[W / 2, H / 2, 85, "#3d8fa3"], [190, 300, 48, "#a17c4a"], [760, 300, 55, "#8c5b83"]].forEach(([x, y, r, col]) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = col;
    ctx.globalAlpha = 0.45;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2); ctx.stroke();
    ctx.rotate(Math.PI / 4);
    ctx.strokeRect(-r * 0.72, -r * 0.72, r * 1.44, r * 1.44);
    ctx.beginPath(); ctx.moveTo(-r, 0); ctx.lineTo(r, 0); ctx.moveTo(0, -r); ctx.lineTo(0, r); ctx.stroke();
    ctx.restore();
  });

  // Expanding shockwave / alchemy rings
  game.rings.forEach((ring) => {
    ctx.save();
    ctx.globalAlpha = Math.max(0, ring.life / ring.maxLife);
    ctx.strokeStyle = ring.color;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(ring.x, ring.y, ring.r, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  });

  // Arena props
  game.props.forEach((o) => {
    if (!o.alive) return;
    ctx.fillStyle = o.type === "magic" ? "#5a9ca9" : o.type === "pillar" ? "#78847d" : "#8a7358";
    ctx.fillRect(o.x - o.r, o.y - o.r, o.r * 2, o.r * 2);
    ctx.strokeStyle = "#c0b89a"; ctx.lineWidth = 2;
    ctx.strokeRect(o.x - o.r, o.y - o.r, o.r * 2, o.r * 2);
  });

  // Winry turrets
  game.turrets.forEach((t) => {
    ctx.fillStyle = "#d9a5bd";
    ctx.fillRect(t.x - 10, t.y - 10, 20, 20);
    ctx.strokeStyle = "#ffe0ec"; ctx.lineWidth = 2;
    ctx.strokeRect(t.x - 10, t.y - 10, 20, 20);
  });

  // Player projectiles
  game.projectiles.forEach((b) => {
    ctx.fillStyle = b.color;
    ctx.shadowBlur = 12; ctx.shadowColor = b.color;
    ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
  });

  // Enemy / Boss projectiles
  game.enemyProjectiles.forEach((b) => {
    ctx.fillStyle = b.color;
    ctx.shadowBlur = 14; ctx.shadowColor = "#ff2f63";
    ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#ffd6e0"; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.shadowBlur = 0;
  });

  // Enemies & Boss
  game.enemies.forEach((e) => {
    if (e.isBoss) {
      const aura = e.r + 6 + Math.sin(e.pulse) * 3;
      ctx.strokeStyle = "#ff4f7a";
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(e.x, e.y, aura, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.fillStyle = e.color;
    ctx.beginPath(); ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = e.isBoss ? "#ffd0dc" : "#d5e2dc";
    ctx.lineWidth = e.isBoss ? 3 : 2;
    ctx.stroke();

    if (e.isBoss) {
      ctx.fillStyle = "#fff0f4";
      ctx.font = "bold 12px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("✦", e.x, e.y + 4);
    } else {
      ctx.fillStyle = "#1a2225";
      ctx.fillRect(e.x - e.r, e.y - e.r - 8, e.r * 2, 3);
      ctx.fillStyle = "#e86b6b";
      ctx.fillRect(e.x - e.r, e.y - e.r - 8, e.r * 2 * Math.max(0, e.hp / e.maxHp), 3);
    }
  });

  // Player
  const p = game.player, c = game.character;
  ctx.strokeStyle = c.color; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(p.x, p.y);
  ctx.lineTo(p.x + Math.cos(p.angle) * 27, p.y + Math.sin(p.angle) * 27);
  ctx.stroke();

  ctx.fillStyle = c.color;
  ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#f3eee0"; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = "#172027";
  ctx.font = "bold 11px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(c.initial, p.x, p.y + 4);

  if (p.guard > 0) {
    ctx.strokeStyle = "#9edcf0"; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(p.x, p.y, 25, 0, Math.PI * 2); ctx.stroke();
  }

  // Particles
  game.particles.forEach((b) => {
    ctx.globalAlpha = Math.max(0, b.life / 0.7);
    ctx.fillStyle = b.color;
    ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
  });

  if (game.flash > 0) {
    ctx.fillStyle = `rgba(255, 70, 70, ${game.flash * 1.4})`;
    ctx.fillRect(0, 0, W, H);
  }
  ctx.restore();
}

function loop(now) {
  if (!game) return;
  const dt = Math.min(0.033, (now - lastTime) / 1000 || 0);
  lastTime = now;
  if (!game.paused && !game.over) {
    update(dt);
    propHitTimer -= dt;
    if (propHitTimer <= 0) { interactProps(); propHitTimer = 0.16; }
  }
  draw();
  animationId = requestAnimationFrame(loop);
}

function endGame() {
  if (game.over) return;
  game.over = true;
  document.getElementById("finalStats").textContent =
    `${game.character.name} reached wave ${game.wave} and defeated ${game.score} foes.`;
  document.getElementById("gameOverOverlay").classList.remove("hidden");
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}
