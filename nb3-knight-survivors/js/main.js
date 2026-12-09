// Main Game Loop, Inertial Distance-Driven Gait, Fantasy RPG HUD, Bag & 2D Rig Lab

import { AudioSFX } from "./audio_sfx.js";
import { CombatVFX } from "./combat_vfx.js";
import { LootSystem } from "./loot_system.js";
import { RigLibrary, RigPoseSolver } from "./rig_engine.js";
import { WorldRenderer } from "./world_renderer.js";

const canvas = document.getElementById("game-canvas");
const ctx = canvas.getContext("2d");

const loadingOverlay = document.getElementById("loading-overlay");
const loadingBar = document.getElementById("loading-bar-fill");
const loadingStatus = document.getElementById("loading-status");

const hudLayer = document.getElementById("hud-layer");
const btnRestoreHud = document.getElementById("btn-restore-hud");
const btnAuto = document.getElementById("btn-auto");
const lblAuto = document.getElementById("lbl-auto");
const btnBag = document.getElementById("btn-bag");
const bagBadge = document.getElementById("bag-badge");
const btnSfx = document.getElementById("btn-sfx");
const iconSfxOn = document.getElementById("icon-sfx-on");
const iconSfxOff = document.getElementById("icon-sfx-off");
const btnMenu = document.getElementById("btn-menu");
const gameMenuPop = document.getElementById("game-menu-pop");
const menuRigLab = document.getElementById("menu-riglab");
const menuBones = document.getElementById("menu-bones");
const menuHideHud = document.getElementById("menu-hide-hud");

const btnSkillSlash = document.getElementById("btn-skill-slash");
const btnSkillUlt = document.getElementById("btn-skill-ult");
const btnSkillDash = document.getElementById("btn-skill-dash");
const cdSlashEl = document.getElementById("cd-slash");
const cdUltEl = document.getElementById("cd-ult");
const cdDashEl = document.getElementById("cd-dash");
const cdMaskSlash = document.getElementById("cd-mask-slash");
const cdMaskUlt = document.getElementById("cd-mask-ult");
const cdMaskDash = document.getElementById("cd-mask-dash");

const lootToastStack = document.getElementById("loot-toast-stack");
const announceBanner = document.getElementById("announce-banner");
const announceSub = announceBanner.querySelector(".announce-sub");
const announceTitle = document.getElementById("announce-title");

const hudLevel = document.getElementById("hud-level");
const hudWave = document.getElementById("hud-wave");
const hudHpFill = document.getElementById("hud-hp-fill");
const hudExpFill = document.getElementById("hud-exp-fill");
const hudHp = document.getElementById("hud-hp");
const hudAtk = document.getElementById("hud-atk");
const hudKills = document.getElementById("hud-kills");
const hudLoot = document.getElementById("hud-loot");

const allyHpBars = {
  mage: document.getElementById("hp-ally-mage"),
  cleric: document.getElementById("hp-ally-cleric"),
  rogue: document.getElementById("hp-ally-rogue"),
};

const bossBarWrap = document.getElementById("boss-bar-wrap");
const bossHpText = document.getElementById("boss-hp-text");
const bossHpFill = document.getElementById("boss-hp-fill");
const bossHpTrail = document.getElementById("boss-hp-trail");

// Bag Drawer DOM
const bagDrawer = document.getElementById("bag-drawer");
const btnCloseBag = document.getElementById("btn-close-bag");
const bagBonusAtk = document.getElementById("bag-bonus-atk");
const bagBonusHp = document.getElementById("bag-bonus-hp");
const bagBonusCrit = document.getElementById("bag-bonus-crit");
const bagListEl = document.getElementById("bag-list");

// Rig Lab DOM
const rigDrawer = document.getElementById("rig-lab-drawer");
const btnCloseRigLab = document.getElementById("btn-close-riglab");
const rigCharTabs = document.getElementById("rig-char-tabs");
const rigBaseImg = document.getElementById("rig-base-img");
const rigPreviewCanvas = document.getElementById("rig-preview-canvas");
const rigPreviewCtx = rigPreviewCanvas.getContext("2d");
const rigChkBones = document.getElementById("rig-chk-bones");
const rigSpeedSlider = document.getElementById("rig-speed-slider");
const rigSpeedVal = document.getElementById("rig-speed-val");
const rigPartsGrid = document.getElementById("rig-parts-grid");
const btnResetParts = document.getElementById("btn-reset-parts");
const poseBtns = Array.from(document.querySelectorAll(".pose-btn"));

let lib = null;
let world = null;
const vfx = new CombatVFX();
const loot = new LootSystem();
const sfx = new AudioSFX();

const state = {
  autoPlay: true,
  showBones: false,
  hudHidden: false,
  rigLabOpen: false,
  bagOpen: false,
  menuOpen: false,
  rigCharId: "knight",
  rigPoseOverride: "auto",
  animSpeed: 1.0,
  elapsed: 0,
  wave: 1,
  level: 1,
  exp: 0,
  expToNext: 100,
  kills: 0,
  bonusAtk: 0,
  bonusMaxHp: 0,
  bonusCrit: 0,
  collectedItems: [],
  slashCd: 0,
  slashMaxCd: 3.5,
  ultCd: 0,
  ultMaxCd: 8.0,
  dashCd: 0,
  dashMaxCd: 2.8,
  shake: 0,
  camX: 0,
  camY: 0,
  spawnTimer: 0,
  eliteTimer: 16,
  uidCounter: 1,
  partVisibility: {},
  announceTimer: 0,
};

const keys = new Set();
const pointer = { down: false, startX: 0, startY: 0, x: 0, y: 0 };

const HERO_ROLES = [
  {
    id: "knight",
    aura: "#38e8ff",
    displaySize: 112,
    maxHp: 460,
    atk: 48,
    speed: 185,
    strideLen: 56,
    attackInterval: 0.72,
    range: 114,
    offsetX: 0,
    offsetY: 0,
  },
  {
    id: "mage",
    aura: "#b67cff",
    displaySize: 96,
    maxHp: 280,
    atk: 42,
    speed: 178,
    strideLen: 46,
    attackInterval: 1.15,
    range: 310,
    offsetX: -66,
    offsetY: -36,
  },
  {
    id: "cleric",
    aura: "#44e596",
    displaySize: 96,
    maxHp: 320,
    atk: 34,
    speed: 178,
    strideLen: 46,
    attackInterval: 1.52,
    range: 270,
    offsetX: -68,
    offsetY: 32,
  },
  {
    id: "rogue",
    aura: "#ff5d73",
    displaySize: 96,
    maxHp: 300,
    atk: 45,
    speed: 215,
    strideLen: 48,
    attackInterval: 0.60,
    range: 138,
    offsetX: 60,
    offsetY: -38,
  },
];

const party = [];
const enemies = [];
const expGems = [];

function initParty() {
  party.length = 0;
  for (const cfg of HERO_ROLES) {
    party.push({
      uid: state.uidCounter++,
      charId: cfg.id,
      cfg,
      x: cfg.offsetX,
      y: cfg.offsetY,
      vx: 0,
      vy: 0,
      dashVx: 0,
      dashVy: 0,
      dashTimer: 0,
      facing: 1,
      hp: cfg.maxHp,
      maxHp: cfg.maxHp,
      moveRatio: 0,
      gaitPhase: Math.random() * Math.PI * 2,
      strideLen: cfg.strideLen,
      upperAnim: "none",
      upperElapsed: 0,
      upperDuration: 0.45,
      animTime: Math.random() * 5,
      hitFlash: 0,
      atkTimer: Math.random() * 0.35,
      skillTimer: 2.4 + Math.random() * 2.2,
      dead: false,
    });
  }
}

function getLeader() {
  return party[0];
}

function showAnnouncement(sub, title, duration = 2.0) {
  announceSub.textContent = sub;
  announceTitle.textContent = title;
  announceBanner.classList.remove("hidden");
  state.announceTimer = duration;
}

function getPartyDamage(baseAtk) {
  const dmg = (baseAtk + state.bonusAtk) * (1 + (state.level - 1) * 0.14);
  const critChance = 0.25 + state.bonusCrit;
  const isCrit = Math.random() < critChance;
  return {
    amount: Math.round(dmg * (isCrit ? 1.85 : 0.92 + Math.random() * 0.18)),
    isCrit,
  };
}

function damageEnemy(enemy, amount, kind = "normal", knockX = 0, knockY = 0) {
  if (enemy.dead) return;
  enemy.hp -= amount;
  enemy.hitFlash = 1.0;
  enemy.vx += knockX * 7;
  enemy.vy += knockY * 7;
  vfx.spawnDamageNumber(enemy.x, enemy.y, amount, kind);
  vfx.spawnHitSparks(enemy.x, enemy.y - 22, kind === "crit" ? "#ffd447" : "#ffffff", 4);

  if (enemy.hp <= 0) {
    enemy.dead = true;
    state.kills += 1;
    const isElite = enemy.charId === "dark_knight";
    expGems.push({
      x: enemy.x,
      y: enemy.y,
      val: isElite ? 55 : enemy.charId === "skeleton" ? 16 : 11,
      age: 0,
    });
    loot.maybeSpawnDrop(enemy.x, enemy.y, isElite);
    if (isElite) state.shake = Math.max(state.shake, 7);
  }
}

function addExp(val) {
  state.exp += val;
  while (state.exp >= state.expToNext) {
    state.exp -= state.expToNext;
    state.level += 1;
    state.expToNext = Math.round(state.expToNext * 1.28 + 25);
    sfx.playLevelUp();
    state.shake = Math.max(state.shake, 6);
    for (const h of party) {
      h.maxHp = Math.round(h.cfg.maxHp + state.bonusMaxHp + (state.level - 1) * 28);
      h.hp = h.maxHp;
      h.upperAnim = "levelup";
      h.upperElapsed = 0;
      h.upperDuration = 0.78;
      vfx.spawnLevelUpBanner(h.x, h.y, state.level);
    }
  }
}

function triggerKnightHeavySlash() {
  if (state.slashCd > 0) return;
  const knight = getLeader();
  if (!knight) return;
  state.slashCd = state.slashMaxCd;

  const target = findNearestEnemy(knight.x, knight.y, 450);
  const angle = target ? Math.atan2(target.y - knight.y, target.x - knight.x) : knight.facing >= 0 ? 0 : Math.PI;
  knight.facing = Math.cos(angle) >= 0 ? 1 : -1;
  knight.upperAnim = "skill";
  knight.upperElapsed = 0;
  knight.upperDuration = 0.52;

  sfx.playSlash();
  sfx.playHolySmite();
  state.shake = Math.max(state.shake, 8);

  vfx.spawnSlashArc(knight.x + Math.cos(angle) * 28, knight.y - 18, angle, 128, "#38e8ff");
  vfx.spawnHolyPillar(knight.x + Math.cos(angle) * 76, knight.y + Math.sin(angle) * 52, 52, "#ffe66b", 0.65);

  for (const e of enemies) {
    if (e.dead) continue;
    const d = Math.hypot(e.x - knight.x, e.y - knight.y);
    if (d <= 198) {
      const { amount } = getPartyDamage(knight.cfg.atk * 2.4);
      const ang = Math.atan2(e.y - knight.y, e.x - knight.x);
      damageEnemy(e, amount, "crit", Math.cos(ang) * 22, Math.sin(ang) * 22);
    }
  }
}

function triggerPartyUlt() {
  if (state.ultCd > 0) return;
  state.ultCd = state.ultMaxCd;
  const leader = getLeader();
  sfx.playHolySmite();
  sfx.playMeteor();
  state.shake = Math.max(state.shake, 11);

  for (const h of party) {
    h.upperAnim = "skill";
    h.upperElapsed = 0;
    h.upperDuration = 0.65;
    vfx.spawnMagicCircle(h, 96, h.cfg.aura, "buff", 3.6);
  }

  const targets = enemies.filter((e) => !e.dead).slice(0, 7);
  for (let i = 0; i < 6; i++) {
    const t = targets[i % Math.max(1, targets.length)];
    const tx = t ? t.x + (Math.random() - 0.5) * 45 : leader.x + (Math.random() - 0.5) * 280;
    const ty = t ? t.y + (Math.random() - 0.5) * 35 : leader.y + (Math.random() - 0.5) * 200;
    setTimeout(() => {
      sfx.playMeteor();
      vfx.spawnMeteor(tx, ty, 92, (ix, iy, rad) => {
        for (const e of enemies) {
          if (!e.dead && Math.hypot(e.x - ix, e.y - iy) <= rad) {
            const { amount } = getPartyDamage(68);
            damageEnemy(e, amount, "crit");
          }
        }
      });
    }, i * 85);
  }
}

function triggerKnightDash() {
  if (state.dashCd > 0) return;
  const knight = getLeader();
  if (!knight) return;
  state.dashCd = state.dashMaxCd;

  const target = findNearestEnemy(knight.x, knight.y, 420);
  let ang = knight.facing >= 0 ? 0 : Math.PI;
  if (Math.hypot(knight.vx, knight.vy) > 25) {
    ang = Math.atan2(knight.vy, knight.vx);
  } else if (target) {
    ang = Math.atan2(target.y - knight.y, target.x - knight.x);
  }
  knight.facing = Math.cos(ang) >= 0 ? 1 : -1;
  knight.dashVx = Math.cos(ang) * 640;
  knight.dashVy = Math.sin(ang) * 640;
  knight.dashTimer = 0.22;
  knight.upperAnim = "attack";
  knight.upperElapsed = 0;
  knight.upperDuration = 0.34;
  sfx.playSlash();
  vfx.spawnFootDust(knight.x, knight.y, true);
  vfx.spawnSlashArc(knight.x + Math.cos(ang) * 30, knight.y - 14, ang, 76, "#78f0ff");
}

function findNearestEnemy(x, y, maxDist = Infinity) {
  let best = null;
  let bestD = maxDist;
  for (const e of enemies) {
    if (e.dead) continue;
    const d = Math.hypot(e.x - x, e.y - y);
    if (d < bestD) {
      bestD = d;
      best = e;
    }
  }
  return best;
}

function spawnEnemyWave(count, includeElite = false) {
  const leader = getLeader();
  const baseR = Math.max(canvas.width, canvas.height) * 0.56 + 60;
  for (let i = 0; i < count; i++) {
    const ang = Math.random() * Math.PI * 2;
    const dist = baseR + Math.random() * 140;
    const isElite = includeElite && i === 0;
    const charId = isElite ? "dark_knight" : Math.random() < 0.62 ? "goblin" : "skeleton";
    const meta = lib.getCharMeta(charId);
    const hpScale = 1 + (state.wave - 1) * 0.25 + state.elapsed * 0.008;
    const maxHp = Math.round((isElite ? 620 : charId === "skeleton" ? 135 : 85) * hpScale);
    enemies.push({
      uid: state.uidCounter++,
      charId,
      x: leader.x + Math.cos(ang) * dist,
      y: leader.y + Math.sin(ang) * dist * 0.72,
      vx: 0,
      vy: 0,
      facing: Math.cos(ang) > 0 ? -1 : 1,
      hp: maxHp,
      maxHp,
      atk: isElite ? 24 : charId === "skeleton" ? 13 : 9,
      speed: isElite ? 82 : charId === "skeleton" ? 90 : 108,
      strideLen: isElite ? 66 : 42,
      displaySize: Math.round(94 * (meta?.sizeScale || 1)),
      moveRatio: 0,
      gaitPhase: Math.random() * Math.PI * 2,
      upperAnim: "none",
      upperElapsed: 0,
      upperDuration: 0.45,
      animTime: Math.random() * 6,
      hitFlash: 0,
      atkCd: 0,
      dead: false,
    });
  }
  if (includeElite) {
    showAnnouncement("ELITE APPROACHING", "深渊符文战将 · 降临战场", 2.2);
  }
}

function showLootToast(item) {
  const div = document.createElement("div");
  div.className = "loot-toast";
  div.style.borderLeftColor = item.rarity.color;
  div.innerHTML = `<span style="color:${item.rarity.color}">${item.name}</span> <span style="opacity:.75;font-size:11px">+${item.rarity.atk} ATK · +${item.rarity.hp} HP</span>`;
  lootToastStack.appendChild(div);
  while (lootToastStack.children.length > 4) {
    lootToastStack.removeChild(lootToastStack.firstChild);
  }
  setTimeout(() => div.remove(), 3400);
}

function renderBagUI() {
  bagBonusAtk.textContent = `+${state.bonusAtk}`;
  bagBonusHp.textContent = `+${state.bonusMaxHp}`;
  bagBonusCrit.textContent = `+${Math.round(state.bonusCrit * 100)}%`;

  if (!state.collectedItems.length) {
    bagListEl.innerHTML = `<div class="bag-empty">击杀魔物后会自动拾取稀有装备提升小队战力。</div>`;
    return;
  }
  bagListEl.innerHTML = "";
  for (let i = state.collectedItems.length - 1; i >= 0; i--) {
    const it = state.collectedItems[i];
    const row = document.createElement("div");
    row.className = "bag-item";
    row.style.borderLeftColor = it.rarity.color;
    row.innerHTML = `
      <div>
        <div class="bag-item-name" style="color:${it.rarity.color}">${it.name}</div>
        <div class="bag-item-stat">ATK +${it.rarity.atk} · HP +${it.rarity.hp} · CRIT +${Math.round(it.rarity.crit * 100)}%</div>
      </div>
      <span style="font-size:11px;color:#bba98c;text-transform:uppercase">${it.rarity.id}</span>
    `;
    bagListEl.appendChild(row);
  }
}

function advanceLocomotion(entity, targetVx, targetVy, maxSpeed, dt, isHeavy = false) {
  const accel = Math.min(1, dt * 11.5);
  entity.vx += (targetVx - entity.vx) * accel;
  entity.vy += (targetVy - entity.vy) * accel;

  let totalVx = entity.vx;
  let totalVy = entity.vy;
  if (entity.dashTimer > 0) {
    entity.dashTimer = Math.max(0, entity.dashTimer - dt);
    totalVx += entity.dashVx;
    totalVy += entity.dashVy;
  }

  const prevX = entity.x;
  const prevY = entity.y;
  entity.x += totalVx * dt;
  entity.y += totalVy * dt;
  world.resolveCollision(entity, isHeavy ? 20 : 15);

  const stepDist = Math.hypot(entity.x - prevX, entity.y - prevY);
  const realSpeed = stepDist / Math.max(0.001, dt);
  const targetRatio = Math.min(1, realSpeed / Math.max(1, maxSpeed * 0.78));
  entity.moveRatio += (targetRatio - entity.moveRatio) * Math.min(1, dt * 14);

  if (stepDist > 0.08) {
    const prevStep = Math.floor(entity.gaitPhase / Math.PI);
    entity.gaitPhase += (stepDist / entity.strideLen) * Math.PI * 2;
    const newStep = Math.floor(entity.gaitPhase / Math.PI);
    if (entity.moveRatio > 0.24 && newStep > prevStep) {
      vfx.spawnFootDust(entity.x, entity.y + 2, isHeavy);
    }
  }

  // Smooth debounced facing flip
  if (Math.abs(totalVx) > 26) {
    entity.facing = totalVx > 0 ? 1 : -1;
  }
}

function updateHeroes(dt) {
  const leader = getLeader();

  // Manual keyboard / pointer joystick input
  let mx = 0;
  let my = 0;
  if (keys.has("KeyW") || keys.has("ArrowUp")) my -= 1;
  if (keys.has("KeyS") || keys.has("ArrowDown")) my += 1;
  if (keys.has("KeyA") || keys.has("ArrowLeft")) mx -= 1;
  if (keys.has("KeyD") || keys.has("ArrowRight")) mx += 1;

  if (pointer.down && !state.rigLabOpen && !state.bagOpen) {
    const dx = pointer.x - pointer.startX;
    const dy = pointer.y - pointer.startY;
    const d = Math.hypot(dx, dy);
    if (d > 10) {
      mx = dx / d;
      my = dy / d;
    } else {
      // Fallback: steer toward cursor relative to screen center
      const cx = pointer.x - canvas.width * 0.5;
      const cy = pointer.y - canvas.height * 0.5;
      const cd = Math.hypot(cx, cy);
      if (cd > 28) {
        mx = cx / cd;
        my = cy / cd;
      }
    }
  }

  const hasManualMove = Math.hypot(mx, my) > 0.05;
  if (hasManualMove && state.autoPlay) {
    setAutoMode(false);
  }

  // Leader desired velocity
  let leaderTargetVx = 0;
  let leaderTargetVy = 0;

  if (hasManualMove) {
    const len = Math.hypot(mx, my);
    leaderTargetVx = (mx / len) * leader.cfg.speed;
    leaderTargetVy = (my / len) * leader.cfg.speed;
  } else if (state.autoPlay) {
    const nearest = findNearestEnemy(leader.x, leader.y, 480);
    const drop = loot.items[0];
    if (drop && Math.hypot(drop.x - leader.x, drop.y - leader.y) < 260) {
      const d = Math.hypot(drop.x - leader.x, drop.y - leader.y) || 1;
      leaderTargetVx = ((drop.x - leader.x) / d) * leader.cfg.speed * 0.96;
      leaderTargetVy = ((drop.y - leader.y) / d) * leader.cfg.speed * 0.96;
    } else if (nearest) {
      const dx = nearest.x - leader.x;
      const dy = nearest.y - leader.y;
      const d = Math.hypot(dx, dy) || 1;
      // Grounded combat cadence: march in -> plant feet to swing -> tactical step-back only if swarmed
      if (d > 112) {
        leaderTargetVx = (dx / d) * leader.cfg.speed * 0.92;
        leaderTargetVy = (dy / d) * leader.cfg.speed * 0.92;
      } else if (d < 60) {
        leaderTargetVx = (-dx / d) * leader.cfg.speed * 0.78;
        leaderTargetVy = (-dy / d) * leader.cfg.speed * 0.78;
      } else {
        leaderTargetVx = 0;
        leaderTargetVy = 0;
      }
    } else {
      // Gentle patrol stride
      leaderTargetVx = Math.cos(state.elapsed * 0.55) * leader.cfg.speed * 0.65;
      leaderTargetVy = Math.sin(state.elapsed * 0.55) * leader.cfg.speed * 0.45;
    }

    if (state.slashCd <= 0 && enemies.filter((e) => !e.dead && Math.hypot(e.x - leader.x, e.y - leader.y) < 185).length >= 3) {
      triggerKnightHeavySlash();
    }
    if (state.ultCd <= 0 && enemies.filter((e) => !e.dead).length >= 9) {
      triggerPartyUlt();
    }
  }

  advanceLocomotion(leader, leaderTargetVx, leaderTargetVy, leader.cfg.speed, dt, false);

  // Dash impact check
  if (leader.dashTimer > 0) {
    for (const e of enemies) {
      if (!e.dead && Math.hypot(e.x - leader.x, e.y - leader.y) < 58 && e.hitFlash < 0.2) {
        const ang = Math.atan2(e.y - leader.y, e.x - leader.x);
        const { amount } = getPartyDamage(leader.cfg.atk * 1.35);
        damageEnemy(e, amount, "crit", Math.cos(ang) * 24, Math.sin(ang) * 24);
      }
    }
  }

  for (let idx = 0; idx < party.length; idx++) {
    const h = party[idx];
    h.animTime += dt * state.animSpeed;
    if (h.hitFlash > 0) h.hitFlash = Math.max(0, h.hitFlash - dt * 5);

    if (h.upperAnim !== "none") {
      h.upperElapsed += dt * state.animSpeed;
      if (h.upperElapsed >= h.upperDuration) {
        h.upperAnim = "none";
        h.upperElapsed = 0;
      }
    }

    if (idx > 0) {
      let targetX = leader.x + h.cfg.offsetX;
      let targetY = leader.y + h.cfg.offsetY;
      if (h.charId === "rogue") {
        const prey = findNearestEnemy(leader.x, leader.y, 240);
        if (prey) {
          targetX = prey.x - Math.sign(prey.x - h.x || 1) * 44;
          targetY = prey.y;
        }
      }
      const dx = targetX - h.x;
      const dy = targetY - h.y;
      const d = Math.hypot(dx, dy);
      let tvx = 0;
      let tvy = 0;
      if (d > 24) {
        const spd = Math.min(h.cfg.speed * 1.15, d * 4.0);
        tvx = (dx / d) * spd;
        tvy = (dy / d) * spd;
      }
      advanceLocomotion(h, tvx, tvy, h.cfg.speed, dt, false);
    }

    // Upper-body attacks & skills (decoupled from leg locomotion!)
    h.atkTimer -= dt;
    h.skillTimer -= dt;
    const foe = findNearestEnemy(h.x, h.y, h.cfg.range);
    if (foe && h.atkTimer <= 0) {
      h.atkTimer = h.cfg.attackInterval;
      if (Math.abs(foe.x - h.x) > 10) h.facing = foe.x >= h.x ? 1 : -1;
      if (h.upperAnim !== "skill" && h.upperAnim !== "levelup") {
        h.upperAnim = "attack";
        h.upperElapsed = 0;
        h.upperDuration = h.charId === "rogue" ? 0.32 : 0.42;
      }

      if (h.charId === "knight") {
        sfx.playSlash();
        const ang = Math.atan2(foe.y - h.y, foe.x - h.x);
        vfx.spawnSlashArc(h.x + Math.cos(ang) * 24, h.y - 18, ang, 82, "#4ef2ff");
        for (const e of enemies) {
          if (!e.dead && Math.hypot(e.x - (h.x + Math.cos(ang) * 44), e.y - (h.y + Math.sin(ang) * 32)) < 84) {
            const { amount, isCrit } = getPartyDamage(h.cfg.atk);
            damageEnemy(e, amount, isCrit ? "crit" : "normal", Math.cos(ang) * 14, Math.sin(ang) * 14);
          }
        }
      } else if (h.charId === "mage") {
        sfx.playLightning();
        const chain = [{ x: h.x + h.facing * 20, y: h.y - 26 }];
        const hitSet = new Set();
        let cur = foe;
        for (let b = 0; b < 5 && cur; b++) {
          hitSet.add(cur.uid);
          chain.push({ x: cur.x, y: cur.y - 20 });
          const { amount, isCrit } = getPartyDamage(h.cfg.atk * (b === 0 ? 1.15 : 0.9));
          damageEnemy(cur, amount, isCrit ? "crit" : "arcane");
          let next = null;
          let bestD = 185;
          for (const e of enemies) {
            if (e.dead || hitSet.has(e.uid)) continue;
            const d = Math.hypot(e.x - cur.x, e.y - cur.y);
            if (d < bestD) {
              bestD = d;
              next = e;
            }
          }
          cur = next;
        }
        vfx.spawnChainLightning(chain, "#52ebff");
      } else if (h.charId === "cleric") {
        sfx.playHolySmite();
        vfx.spawnHolyPillar(foe.x, foe.y, 40, "#ffe46b", 0.56);
        for (const e of enemies) {
          if (!e.dead && Math.hypot(e.x - foe.x, e.y - foe.y) < 76) {
            const { amount, isCrit } = getPartyDamage(h.cfg.atk * 1.3);
            damageEnemy(e, amount, isCrit ? "crit" : "normal");
          }
        }
      } else if (h.charId === "rogue") {
        sfx.playSlash();
        vfx.spawnCrossSlash(foe.x, foe.y - 18, "#d46eff");
        const { amount, isCrit } = getPartyDamage(h.cfg.atk * 1.15);
        damageEnemy(foe, amount, isCrit ? "crit" : "normal");
        if (Math.random() < 0.42) {
          const ang = Math.atan2(foe.y - h.y, foe.x - h.x);
          vfx.spawnBoomerangBlade(h.x, h.y - 16, Math.cos(ang) * 340, Math.sin(ang) * 340, "#ffdc4d", (target) => {
            const hit = getPartyDamage(h.cfg.atk * 0.85);
            damageEnemy(target, hit.amount, hit.isCrit ? "crit" : "normal");
          });
        }
      }
    }

    if (h.skillTimer <= 0) {
      if (h.charId === "cleric") {
        h.skillTimer = 5.4;
        vfx.spawnMagicCircle(h, 118, "#3be898", "heal", 3.4);
        for (const ally of party) {
          const healAmt = Math.round(45 + state.level * 12);
          ally.hp = Math.min(ally.maxHp, ally.hp + healAmt);
          vfx.spawnDamageNumber(ally.x, ally.y - 10, healAmt, "heal");
        }
      } else if (h.charId === "mage" && foe) {
        h.skillTimer = 4.6;
        vfx.spawnMagicCircle(h, 90, "#4ce8ff", "buff", 2.8);
        for (let m = 0; m < 3; m++) {
          const mx2 = foe.x + (Math.random() - 0.5) * 95;
          const my2 = foe.y + (Math.random() - 0.5) * 75;
          setTimeout(() => {
            sfx.playMeteor();
            vfx.spawnMeteor(mx2, my2, 74, (ix, iy, rad) => {
              for (const e of enemies) {
                if (!e.dead && Math.hypot(e.x - ix, e.y - iy) <= rad) {
                  const { amount } = getPartyDamage(56);
                  damageEnemy(e, amount, "crit");
                }
              }
            });
          }, m * 120);
        }
      } else {
        h.skillTimer = 4.0;
      }
    }
  }
}

function updateEnemies(dt) {
  const leader = getLeader();
  for (let i = enemies.length - 1; i >= 0; i--) {
    const e = enemies[i];
    if (e.dead) {
      enemies.splice(i, 1);
      continue;
    }
    e.animTime += dt * state.animSpeed;
    if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt * 5.5);
    if (e.atkCd > 0) e.atkCd -= dt;

    if (e.upperAnim !== "none") {
      e.upperElapsed += dt * state.animSpeed;
      if (e.upperElapsed >= e.upperDuration) {
        e.upperAnim = "none";
        e.upperElapsed = 0;
      }
    }

    let target = leader;
    let minD = Infinity;
    for (const h of party) {
      const d = Math.hypot(h.x - e.x, h.y - e.y);
      if (d < minD) {
        minD = d;
        target = h;
      }
    }

    const dx = target.x - e.x;
    const dy = target.y - e.y;
    const dist = Math.hypot(dx, dy) || 1;
    const isHeavy = e.charId === "dark_knight";

    let tvx = 0;
    let tvy = 0;
    if (dist > (isHeavy ? 44 : 34)) {
      tvx = (dx / dist) * e.speed;
      tvy = (dy / dist) * e.speed;
    } else if (e.atkCd <= 0) {
      e.atkCd = isHeavy ? 1.35 : 1.15;
      e.upperAnim = "attack";
      e.upperElapsed = 0;
      e.upperDuration = 0.45;
      if (Math.abs(dx) > 6) e.facing = dx >= 0 ? 1 : -1;
      target.hp = Math.max(18, target.hp - e.atk);
      target.hitFlash = 0.8;
    }

    // Soft enemy separation force
    for (let j = i - 1; j >= Math.max(0, i - 12); j--) {
      const o = enemies[j];
      const ox = e.x - o.x;
      const oy = e.y - o.y;
      const od = Math.hypot(ox, oy);
      if (od > 0.1 && od < 32) {
        const push = (32 - od) * 2.2;
        tvx += (ox / od) * push;
        tvy += (oy / od) * push;
      }
    }

    advanceLocomotion(e, tvx, tvy, e.speed, dt, isHeavy);

    if (Math.hypot(e.x - leader.x, e.y - leader.y) > 1350) {
      enemies.splice(i, 1);
    }
  }
}

function updateExpGems(dt) {
  const leader = getLeader();
  for (let i = expGems.length - 1; i >= 0; i--) {
    const g = expGems[i];
    g.age += dt;
    const dx = leader.x - g.x;
    const dy = leader.y - g.y;
    const d = Math.hypot(dx, dy);
    if (d < 175) {
      const spd = 420 * dt;
      g.x += (dx / (d || 1)) * spd;
      g.y += (dy / (d || 1)) * spd;
    }
    if (d < 26) {
      addExp(g.val);
      expGems.splice(i, 1);
    }
  }
}

function drawVirtualJoystick(ctx) {
  if (!pointer.down || state.rigLabOpen || state.bagOpen) return;
  const dx = pointer.x - pointer.startX;
  const dy = pointer.y - pointer.startY;
  const dist = Math.hypot(dx, dy);
  if (dist < 8) return;

  const maxR = 46;
  const clamped = Math.min(maxR, dist);
  const kx = pointer.startX + (dx / dist) * clamped;
  const ky = pointer.startY + (dy / dist) * clamped;

  ctx.save();
  ctx.strokeStyle = "rgba(230, 184, 92, 0.55)";
  ctx.fillStyle = "rgba(20, 17, 14, 0.35)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(pointer.startX, pointer.startY, maxR, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "rgba(255, 225, 133, 0.85)";
  ctx.beginPath();
  ctx.arc(kx, ky, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function renderScene() {
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  const shakeX = state.shake > 0.1 ? (Math.random() - 0.5) * state.shake * 2 : 0;
  const shakeY = state.shake > 0.1 ? (Math.random() - 0.5) * state.shake * 2 : 0;

  ctx.save();
  ctx.translate(w * 0.5 - state.camX + shakeX, h * 0.5 - state.camY + shakeY);

  world.drawGround(ctx, state.camX, state.camY, w, h);
  vfx.drawGroundCircles(ctx);

  for (const g of expGems) {
    ctx.save();
    ctx.fillStyle = "#38e8ff";
    ctx.shadowColor = "#38e8ff";
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.arc(g.x, g.y - 4 + Math.sin(g.age * 5) * 2, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  loot.draw(ctx);

  const renderables = [];
  for (const p of world.getVisibleProps(state.camX, state.camY, w, h)) {
    renderables.push({ sortY: p.y, draw: () => world.drawProp(ctx, p) });
  }
  for (const e of enemies) {
    const meta = lib.getCharMeta(e.charId);
    if (!meta) continue;
    renderables.push({
      sortY: e.y,
      draw: () => {
        RigPoseSolver.drawRiggedCharacter(ctx, lib, meta, {
          x: e.x,
          y: e.y,
          displaySize: e.displaySize,
          facing: e.facing,
          time: e.animTime,
          moveRatio: e.moveRatio,
          gaitPhase: e.gaitPhase,
          upperAnim: e.upperAnim,
          upperProgress: e.upperDuration > 0 ? e.upperElapsed / e.upperDuration : 0,
          hitFlash: e.hitFlash,
          isHeavy: e.charId === "dark_knight",
          visibleParts: state.partVisibility[e.charId],
          showBones: state.showBones,
        });
        if (e.charId === "dark_knight" || e.hp < e.maxHp) {
          const bw = e.charId === "dark_knight" ? 56 : 32;
          const bh = e.charId === "dark_knight" ? 6 : 4;
          const by = e.y - e.displaySize * 0.8;
          ctx.fillStyle = "rgba(12,10,9,0.82)";
          ctx.fillRect(e.x - bw * 0.5 - 1, by - 1, bw + 2, bh + 2);
          ctx.fillStyle = e.charId === "dark_knight" ? "#ff4d6d" : "#ff7a3d";
          ctx.fillRect(e.x - bw * 0.5, by, bw * Math.max(0, e.hp / e.maxHp), bh);
        }
      },
    });
  }
  for (const hero of party) {
    const meta = lib.getCharMeta(hero.charId);
    if (!meta) continue;
    renderables.push({
      sortY: hero.y,
      draw: () => {
        RigPoseSolver.drawRiggedCharacter(ctx, lib, meta, {
          x: hero.x,
          y: hero.y,
          displaySize: hero.cfg.displaySize,
          facing: hero.facing,
          time: hero.animTime,
          moveRatio: hero.moveRatio,
          gaitPhase: hero.gaitPhase,
          upperAnim: hero.upperAnim,
          upperProgress: hero.upperDuration > 0 ? hero.upperElapsed / hero.upperDuration : 0,
          hitFlash: hero.hitFlash,
          isHeavy: false,
          visibleParts: state.partVisibility[hero.charId],
          showBones: state.showBones,
          auraColor: hero.cfg.aura,
        });
      },
    });
  }

  renderables.sort((a, b) => a.sortY - b.sortY);
  for (const item of renderables) item.draw();

  vfx.drawOverlayVFX(ctx, state.camY - h * 0.5);

  ctx.restore();

  drawVirtualJoystick(ctx);
}

function updateSkillButton(cd, maxCd, numEl, maskEl) {
  if (cd > 0) {
    const pct = Math.round((cd / maxCd) * 100);
    numEl.textContent = cd.toFixed(1);
    maskEl.style.background = `conic-gradient(rgba(10, 8, 7, 0.78) ${pct}%, transparent ${pct}%)`;
  } else {
    numEl.textContent = "";
    maskEl.style.background = "none";
  }
}

function updateHUD() {
  const leader = getLeader();
  hudLevel.textContent = String(state.level);
  const mins = String(Math.floor(state.elapsed / 60)).padStart(2, "0");
  const secs = String(Math.floor(state.elapsed % 60)).padStart(2, "0");
  hudWave.textContent = `WAVE ${state.wave} · ${mins}:${secs}`;
  hudHpFill.style.width = `${Math.max(0, Math.min(100, (leader.hp / leader.maxHp) * 100))}%`;
  hudExpFill.style.width = `${Math.min(100, (state.exp / state.expToNext) * 100)}%`;
  hudHp.textContent = `${Math.round(leader.hp)} / ${leader.maxHp}`;
  hudAtk.textContent = String(Math.round((leader.cfg.atk + state.bonusAtk) * (1 + (state.level - 1) * 0.14)));
  hudKills.textContent = String(state.kills);
  hudLoot.textContent = String(loot.collectedCount);

  for (const h of party) {
    if (allyHpBars[h.charId]) {
      allyHpBars[h.charId].style.width = `${Math.max(0, Math.min(100, (h.hp / h.maxHp) * 100))}%`;
    }
  }

  // Boss HP Bar sync
  const activeBoss = enemies.find((e) => !e.dead && e.charId === "dark_knight");
  if (activeBoss) {
    bossBarWrap.classList.remove("hidden");
    const pct = Math.max(0, Math.min(100, (activeBoss.hp / activeBoss.maxHp) * 100));
    bossHpFill.style.width = `${pct}%`;
    bossHpTrail.style.width = `${pct}%`;
    bossHpText.textContent = `${Math.max(0, Math.round(activeBoss.hp))} / ${activeBoss.maxHp}`;
  } else {
    bossBarWrap.classList.add("hidden");
  }

  updateSkillButton(state.slashCd, state.slashMaxCd, cdSlashEl, cdMaskSlash);
  updateSkillButton(state.ultCd, state.ultMaxCd, cdUltEl, cdMaskUlt);
  updateSkillButton(state.dashCd, state.dashMaxCd, cdDashEl, cdMaskDash);
}

function renderRigLabPreview() {
  if (!state.rigLabOpen || !lib) return;
  const meta = lib.getCharMeta(state.rigCharId);
  if (!meta) return;

  const pw = rigPreviewCanvas.width;
  const ph = rigPreviewCanvas.height;
  rigPreviewCtx.clearRect(0, 0, pw, ph);

  const entity =
    party.find((p) => p.charId === state.rigCharId) ||
    enemies.find((e) => e.charId === state.rigCharId);
  const pose = state.rigPoseOverride;
  const t = performance.now() * 0.001 * state.animSpeed;

  let moveRatio = 0;
  let gaitPhase = 0;
  let upperAnim = "none";
  let upperProgress = 0;

  if (pose === "auto" && entity) {
    moveRatio = entity.moveRatio;
    gaitPhase = entity.gaitPhase;
    upperAnim = entity.upperAnim;
    upperProgress = entity.upperDuration > 0 ? entity.upperElapsed / entity.upperDuration : 0;
  } else if (pose === "run") {
    moveRatio = 1;
    gaitPhase = t * 9.5;
  } else if (pose === "attack") {
    upperAnim = "attack";
    upperProgress = (t * 1.45) % 1;
  } else if (pose === "skill") {
    upperAnim = "skill";
    upperProgress = (t * 1.15) % 1;
  }

  RigPoseSolver.drawRiggedCharacter(rigPreviewCtx, lib, meta, {
    x: pw * 0.5,
    y: ph * 0.86,
    displaySize: pw * 0.78,
    facing: 1,
    time: t,
    moveRatio,
    gaitPhase,
    upperAnim,
    upperProgress,
    isHeavy: state.rigCharId === "dark_knight",
    visibleParts: state.partVisibility[state.rigCharId],
    showBones: true,
  });
}

function populatePartyPortraits() {
  const mappings = [
    { charId: "knight", selector: ".leader-portrait img" },
    { charId: "mage", selector: ".ally-mini[data-hero='mage'] img" },
    { charId: "cleric", selector: ".ally-mini[data-hero='cleric'] img" },
    { charId: "rogue", selector: ".ally-mini[data-hero='rogue'] img" },
  ];
  for (const { charId, selector } of mappings) {
    const el = document.querySelector(selector);
    const meta = lib.getCharMeta(charId);
    if (!el || !meta) continue;
    const headPart = meta.parts.find((p) => p.id.includes("head"));
    const src = headPart ? headPart.src : meta.baseSrc;
    const img = lib.getImage(src);
    if (!img) continue;
    const s = meta.canvasSize || 512;
    const bb = (headPart && headPart.bbox) || [0.3, 0.12, 0.7, 0.5];
    const bw = Math.max(0.1, bb[2] - bb[0]) * s;
    const bh = Math.max(0.1, bb[3] - bb[1]) * s;
    const side = Math.max(bw, bh) * 1.18;
    const cx = (bb[0] + bb[2]) * 0.5 * s;
    const cy = (bb[1] + bb[3]) * 0.5 * s;

    const c = document.createElement("canvas");
    c.width = 96;
    c.height = 96;
    const cctx = c.getContext("2d");
    cctx.drawImage(img, cx - side * 0.5, cy - side * 0.5, side, side, 0, 0, 96, 96);
    el.src = c.toDataURL("image/png");
  }
}

function buildRigLabUI() {
  const charOrder = ["knight", "mage", "cleric", "rogue", "dark_knight", "skeleton", "goblin"];
  rigCharTabs.innerHTML = "";
  for (const cid of charOrder) {
    const meta = lib.getCharMeta(cid);
    if (!meta) continue;
    if (!state.partVisibility[cid]) {
      state.partVisibility[cid] = {};
      for (const p of meta.parts) state.partVisibility[cid][p.id] = true;
    }
    const btn = document.createElement("button");
    btn.className = `rig-tab ${cid === state.rigCharId ? "active" : ""}`;
    btn.textContent = meta.name;
    btn.onclick = () => {
      state.rigCharId = cid;
      refreshRigLabInspector();
    };
    rigCharTabs.appendChild(btn);
  }
  refreshRigLabInspector();
}

function refreshRigLabInspector() {
  const meta = lib.getCharMeta(state.rigCharId);
  if (!meta) return;
  const order = ["knight", "mage", "cleric", "rogue", "dark_knight", "skeleton", "goblin"];
  Array.from(rigCharTabs.children).forEach((btn, idx) => {
    btn.classList.toggle("active", order[idx] === state.rigCharId);
  });

  rigBaseImg.src = meta.baseSrc;
  rigChkBones.checked = state.showBones;

  rigPartsGrid.innerHTML = "";
  const visMap = state.partVisibility[state.rigCharId] || {};
  for (const part of meta.parts) {
    const isOn = visMap[part.id] !== false;
    const tile = document.createElement("div");
    tile.className = `part-tile ${isOn ? "" : "off"}`;
    tile.innerHTML = `
      <img src="${part.src}" alt="${part.label}" />
      <div class="part-tile-meta">
        <span>${part.label}</span>
        <input type="checkbox" ${isOn ? "checked" : ""} />
      </div>
    `;
    const chk = tile.querySelector("input");
    tile.onclick = (ev) => {
      if (ev.target !== chk) chk.checked = !chk.checked;
      visMap[part.id] = chk.checked;
      tile.classList.toggle("off", !chk.checked);
    };
    rigPartsGrid.appendChild(tile);
  }
}

function setAutoMode(val) {
  state.autoPlay = val;
  btnAuto.classList.toggle("active", val);
  lblAuto.textContent = val ? "AUTO" : "手动";
}

function setBonesMode(val) {
  state.showBones = val;
  menuBones.classList.toggle("active", val);
  rigChkBones.checked = val;
}

function setMenuOpen(val) {
  state.menuOpen = val;
  gameMenuPop.classList.toggle("hidden", !val);
}

function setBagOpen(val) {
  state.bagOpen = val;
  bagDrawer.classList.toggle("hidden", !val);
  if (val) {
    setRigLabOpen(false);
    setMenuOpen(false);
    renderBagUI();
  }
}

function setRigLabOpen(val) {
  state.rigLabOpen = val;
  rigDrawer.classList.toggle("hidden", !val);
  menuRigLab.classList.toggle("active", val);
  if (val) {
    setBagOpen(false);
    setMenuOpen(false);
  }
}

function setHudHidden(val) {
  state.hudHidden = val;
  hudLayer.classList.toggle("hidden", val);
  btnRestoreHud.classList.toggle("hidden", !val);
  if (val) {
    setRigLabOpen(false);
    setBagOpen(false);
    setMenuOpen(false);
  }
}

function toggleSfx() {
  sfx.setEnabled(!sfx.enabled);
  btnSfx.classList.toggle("active", sfx.enabled);
  iconSfxOn.classList.toggle("hidden", !sfx.enabled);
  iconSfxOff.classList.toggle("hidden", sfx.enabled);
}

function bindEvents() {
  const resize = () => {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  };
  window.addEventListener("resize", resize);
  resize();

  const unlockAudio = () => sfx.unlock();
  window.addEventListener("pointerdown", unlockAudio, { once: true });
  window.addEventListener("keydown", unlockAudio, { once: true });

  window.addEventListener("keydown", (e) => {
    keys.add(e.code);
    if (e.code === "Space") {
      e.preventDefault();
      triggerKnightHeavySlash();
    } else if (e.code === "KeyE") {
      triggerPartyUlt();
    } else if (e.code === "ShiftLeft" || e.code === "ShiftRight") {
      triggerKnightDash();
    } else if (e.code === "KeyT") {
      setAutoMode(!state.autoPlay);
    } else if (e.code === "KeyB") {
      setBonesMode(!state.showBones);
    } else if (e.code === "KeyR") {
      setRigLabOpen(!state.rigLabOpen);
    } else if (e.code === "KeyI") {
      setBagOpen(!state.bagOpen);
    } else if (e.code === "KeyH") {
      setHudHidden(!state.hudHidden);
    } else if (e.code === "KeyM") {
      toggleSfx();
    }
  });
  window.addEventListener("keyup", (e) => keys.delete(e.code));

  canvas.addEventListener("pointerdown", (e) => {
    setMenuOpen(false);
    pointer.down = true;
    pointer.startX = e.clientX;
    pointer.startY = e.clientY;
    pointer.x = e.clientX;
    pointer.y = e.clientY;
  });
  window.addEventListener("pointermove", (e) => {
    if (pointer.down) {
      pointer.x = e.clientX;
      pointer.y = e.clientY;
    }
  });
  window.addEventListener("pointerup", () => {
    pointer.down = false;
  });

  btnAuto.onclick = () => setAutoMode(!state.autoPlay);
  btnBag.onclick = () => setBagOpen(!state.bagOpen);
  btnCloseBag.onclick = () => setBagOpen(false);
  btnSfx.onclick = () => toggleSfx();
  btnMenu.onclick = (e) => {
    e.stopPropagation();
    setMenuOpen(!state.menuOpen);
  };
  menuRigLab.onclick = () => setRigLabOpen(!state.rigLabOpen);
  menuBones.onclick = () => {
    setBonesMode(!state.showBones);
    setMenuOpen(false);
  };
  menuHideHud.onclick = () => setHudHidden(true);

  btnCloseRigLab.onclick = () => setRigLabOpen(false);
  btnRestoreHud.onclick = () => setHudHidden(false);
  btnSkillSlash.onclick = () => triggerKnightHeavySlash();
  btnSkillUlt.onclick = () => triggerPartyUlt();
  btnSkillDash.onclick = () => triggerKnightDash();

  rigChkBones.onchange = () => setBonesMode(rigChkBones.checked);
  rigSpeedSlider.oninput = () => {
    state.animSpeed = parseFloat(rigSpeedSlider.value);
    rigSpeedVal.textContent = `${state.animSpeed.toFixed(1)}x`;
  };
  btnResetParts.onclick = () => {
    const visMap = state.partVisibility[state.rigCharId] || {};
    for (const k of Object.keys(visMap)) visMap[k] = true;
    refreshRigLabInspector();
  };
  poseBtns.forEach((btn) => {
    btn.onclick = () => {
      state.rigPoseOverride = btn.dataset.pose;
      poseBtns.forEach((b) => b.classList.toggle("active", b === btn));
    };
  });
}

async function boot() {
  bindEvents();
  lib = await RigLibrary.load("assets/rig_manifest.json", (progress) => {
    loadingBar.style.width = `${Math.round(progress * 100)}%`;
  });
  world = new WorldRenderer(lib);
  initParty();
  populatePartyPortraits();
  buildRigLabUI();

  spawnEnemyWave(18, false);
  spawnEnemyWave(1, true);
  vfx.spawnMagicCircle(party[2], 112, "#3be898", "heal", 3.5);
  showAnnouncement("EXPEDITION START", "第 1 波 · 秘境魔潮来袭", 2.0);

  loadingStatus.textContent = "圣光小队集结完毕！";
  loadingOverlay.classList.add("fade-out");
  setTimeout(() => loadingOverlay.remove(), 400);

  let last = performance.now();
  const loop = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;

    state.elapsed += dt;
    const nextWave = 1 + Math.floor(state.elapsed / 25);
    if (nextWave > state.wave) {
      state.wave = nextWave;
      showAnnouncement(`WAVE ${state.wave}`, `第 ${state.wave} 波 · 魔物攻势增强`, 2.0);
    }
    if (state.announceTimer > 0) {
      state.announceTimer -= dt;
      if (state.announceTimer <= 0) announceBanner.classList.add("hidden");
    }

    if (state.slashCd > 0) state.slashCd = Math.max(0, state.slashCd - dt);
    if (state.ultCd > 0) state.ultCd = Math.max(0, state.ultCd - dt);
    if (state.dashCd > 0) state.dashCd = Math.max(0, state.dashCd - dt);
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 24);

    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0 && enemies.length < 48) {
      state.spawnTimer = Math.max(1.3, 2.8 - state.wave * 0.16);
      spawnEnemyWave(3 + Math.min(4, state.wave), false);
    }
    state.eliteTimer -= dt;
    if (state.eliteTimer <= 0) {
      state.eliteTimer = 19;
      spawnEnemyWave(1, true);
    }

    updateHeroes(dt);
    updateEnemies(dt);
    updateExpGems(dt);
    loot.update(dt, getLeader(), (item) => {
      sfx.playLoot();
      state.bonusAtk += item.rarity.atk;
      state.bonusMaxHp += item.rarity.hp;
      state.bonusCrit += item.rarity.crit;
      state.collectedItems.push(item);
      bagBadge.textContent = String(state.collectedItems.length);
      bagBadge.classList.remove("hidden");
      for (const h of party) {
        h.maxHp += item.rarity.hp;
        h.hp = Math.min(h.maxHp, h.hp + item.rarity.hp);
      }
      if (state.bagOpen) renderBagUI();
      showLootToast(item);
    });
    vfx.update(dt, enemies);

    const leader = getLeader();
    state.camX += (leader.x - state.camX) * Math.min(1, dt * 6.5);
    state.camY += (leader.y - state.camY) * Math.min(1, dt * 6.5);

    renderScene();
    updateHUD();
    renderRigLabPreview();

    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

boot().catch((err) => {
  console.error(err);
  loadingStatus.textContent = `加载失败：${err.message}`;
});
