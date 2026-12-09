// Main Game Loop, 4-Hero Party AI / Manual Control, Wave Spawner & 2D Rig Lab UI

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
const btnBones = document.getElementById("btn-bones");
const btnRigLab = document.getElementById("btn-riglab");
const btnSfx = document.getElementById("btn-sfx");
const lblSfx = document.getElementById("lbl-sfx");
const btnHideHud = document.getElementById("btn-hide-hud");
const btnSkillSlash = document.getElementById("btn-skill-slash");
const btnSkillUlt = document.getElementById("btn-skill-ult");
const cdSlashEl = document.getElementById("cd-slash");
const cdUltEl = document.getElementById("cd-ult");
const lootToastStack = document.getElementById("loot-toast-stack");

const hudLevel = document.getElementById("hud-level");
const hudWave = document.getElementById("hud-wave");
const hudExpFill = document.getElementById("hud-exp-fill");
const hudHp = document.getElementById("hud-hp");
const hudAtk = document.getElementById("hud-atk");
const hudKills = document.getElementById("hud-kills");
const hudLoot = document.getElementById("hud-loot");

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
  slashCd: 0,
  ultCd: 0,
  shake: 0,
  camX: 0,
  camY: 0,
  spawnTimer: 0,
  eliteTimer: 16,
  uidCounter: 1,
  partVisibility: {}, // charId -> { partId: boolean }
};

const keys = new Set();
const pointer = { down: false, x: 0, y: 0 };

const HERO_ROLES = [
  {
    id: "knight",
    aura: "#38e8ff",
    displaySize: 108,
    maxHp: 460,
    atk: 48,
    speed: 175,
    attackInterval: 0.72,
    range: 112,
    offsetX: 0,
    offsetY: 0,
  },
  {
    id: "mage",
    aura: "#b67cff",
    displaySize: 94,
    maxHp: 280,
    atk: 42,
    speed: 170,
    attackInterval: 1.18,
    range: 310,
    offsetX: -62,
    offsetY: -36,
  },
  {
    id: "cleric",
    aura: "#44e596",
    displaySize: 94,
    maxHp: 320,
    atk: 34,
    speed: 170,
    attackInterval: 1.55,
    range: 270,
    offsetX: -64,
    offsetY: 32,
  },
  {
    id: "rogue",
    aura: "#ff5d73",
    displaySize: 94,
    maxHp: 300,
    atk: 45,
    speed: 205,
    attackInterval: 0.62,
    range: 135,
    offsetX: 58,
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
      facing: 1,
      hp: cfg.maxHp,
      maxHp: cfg.maxHp,
      anim: "idle",
      animTime: Math.random() * 5,
      animDuration: 0.45,
      animElapsed: 0,
      hitFlash: 0,
      atkTimer: Math.random() * 0.4,
      skillTimer: 2.5 + Math.random() * 2.5,
      dead: false,
    });
  }
}

function getLeader() {
  return party[0];
}

function getPartyDamage(baseAtk) {
  const dmg = (baseAtk + state.bonusAtk) * (1 + (state.level - 1) * 0.14);
  const critChance = 0.24 + state.bonusCrit;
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
  enemy.x += knockX;
  enemy.y += knockY;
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
      h.anim = "levelup";
      h.animElapsed = 0;
      h.animDuration = 0.75;
      vfx.spawnLevelUpBanner(h.x, h.y, state.level);
    }
  }
}

function triggerKnightHeavySlash() {
  if (state.slashCd > 0) return;
  const knight = getLeader();
  if (!knight) return;
  state.slashCd = 3.5;

  const target = findNearestEnemy(knight.x, knight.y, 450);
  const angle = target ? Math.atan2(target.y - knight.y, target.x - knight.x) : knight.facing >= 0 ? 0 : Math.PI;
  knight.facing = Math.cos(angle) >= 0 ? 1 : -1;
  knight.anim = "skill";
  knight.animElapsed = 0;
  knight.animDuration = 0.52;

  sfx.playSlash();
  sfx.playHolySmite();
  state.shake = Math.max(state.shake, 8);

  vfx.spawnSlashArc(knight.x + Math.cos(angle) * 28, knight.y - 18, angle, 128, "#38e8ff");
  vfx.spawnHolyPillar(knight.x + Math.cos(angle) * 76, knight.y + Math.sin(angle) * 52, 52, "#ffe66b", 0.65);

  for (const e of enemies) {
    if (e.dead) continue;
    const d = Math.hypot(e.x - knight.x, e.y - knight.y);
    if (d <= 195) {
      const { amount } = getPartyDamage(knight.cfg.atk * 2.4);
      const ang = Math.atan2(e.y - knight.y, e.x - knight.x);
      damageEnemy(e, amount, "crit", Math.cos(ang) * 24, Math.sin(ang) * 24);
    }
  }
}

function triggerPartyUlt() {
  if (state.ultCd > 0) return;
  state.ultCd = 8.0;
  const leader = getLeader();
  sfx.playHolySmite();
  sfx.playMeteor();
  state.shake = Math.max(state.shake, 11);

  for (const h of party) {
    h.anim = "skill";
    h.animElapsed = 0;
    h.animDuration = 0.65;
    vfx.spawnMagicCircle(h, 96, h.cfg.aura, "buff", 3.6);
  }

  // Meteor storm around leader + enemies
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
    const maxHp = Math.round((isElite ? 520 : charId === "skeleton" ? 135 : 85) * hpScale);
    enemies.push({
      uid: state.uidCounter++,
      charId,
      x: leader.x + Math.cos(ang) * dist,
      y: leader.y + Math.sin(ang) * dist * 0.72,
      facing: Math.cos(ang) > 0 ? -1 : 1,
      hp: maxHp,
      maxHp,
      atk: isElite ? 24 : charId === "skeleton" ? 13 : 9,
      speed: isElite ? 82 : charId === "skeleton" ? 90 : 108,
      displaySize: Math.round(92 * (meta?.sizeScale || 1)),
      anim: "run",
      animTime: Math.random() * 6,
      animElapsed: 0,
      animDuration: 0.45,
      hitFlash: 0,
      atkCd: 0,
      dead: false,
    });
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

function updateHeroes(dt) {
  const leader = getLeader();

  // Manual input check
  let mx = 0;
  let my = 0;
  if (keys.has("KeyW") || keys.has("ArrowUp")) my -= 1;
  if (keys.has("KeyS") || keys.has("ArrowDown")) my += 1;
  if (keys.has("KeyA") || keys.has("ArrowLeft")) mx -= 1;
  if (keys.has("KeyD") || keys.has("ArrowRight")) mx += 1;

  if (pointer.down && !state.rigLabOpen) {
    const dx = pointer.x - canvas.width * 0.5;
    const dy = pointer.y - canvas.height * 0.5;
    const d = Math.hypot(dx, dy);
    if (d > 24) {
      mx = dx / d;
      my = dy / d;
    }
  }

  const hasManualMove = Math.hypot(mx, my) > 0.05;
  if (hasManualMove && state.autoPlay) {
    setAutoMode(false);
  }

  // Leader steering
  if (hasManualMove) {
    const len = Math.hypot(mx, my);
    mx /= len;
    my /= len;
    leader.x += mx * leader.cfg.speed * dt;
    leader.y += my * leader.cfg.speed * dt;
    if (Math.abs(mx) > 0.1) leader.facing = mx > 0 ? 1 : -1;
    if (leader.anim === "idle" || leader.anim === "run") leader.anim = "run";
  } else if (state.autoPlay) {
    // Smart kiting + loot seeking AI
    const nearest = findNearestEnemy(leader.x, leader.y, 480);
    let vx = 0;
    let vy = 0;

    // Prioritize nearby drops
    const drop = loot.items[0];
    if (drop && Math.hypot(drop.x - leader.x, drop.y - leader.y) < 260) {
      const d = Math.hypot(drop.x - leader.x, drop.y - leader.y) || 1;
      vx = (drop.x - leader.x) / d;
      vy = (drop.y - leader.y) / d;
    } else if (nearest) {
      const dx = nearest.x - leader.x;
      const dy = nearest.y - leader.y;
      const d = Math.hypot(dx, dy) || 1;
      // Sweet spot ~ 95..140px; circle-strafe if surrounded
      if (d > 125) {
        vx = dx / d;
        vy = dy / d;
      } else if (d < 72) {
        vx = -dx / d + Math.cos(state.elapsed * 1.4) * 0.55;
        vy = -dy / d + Math.sin(state.elapsed * 1.4) * 0.55;
      } else {
        vx = (-dy / d) * 0.7;
        vy = (dx / d) * 0.7;
      }
    } else {
      // Patrol gently
      vx = Math.cos(state.elapsed * 0.65);
      vy = Math.sin(state.elapsed * 0.65) * 0.6;
    }

    const vlen = Math.hypot(vx, vy);
    if (vlen > 0.05) {
      leader.x += (vx / vlen) * leader.cfg.speed * 0.85 * dt;
      leader.y += (vy / vlen) * leader.cfg.speed * 0.85 * dt;
      if (Math.abs(vx) > 0.08) leader.facing = vx > 0 ? 1 : -1;
      if (leader.anim === "idle" || leader.anim === "run") leader.anim = "run";
    } else if (leader.anim === "run") {
      leader.anim = "idle";
    }

    // Auto cast specials when surrounded
    if (state.slashCd <= 0 && enemies.filter((e) => !e.dead && Math.hypot(e.x - leader.x, e.y - leader.y) < 185).length >= 3) {
      triggerKnightHeavySlash();
    }
    if (state.ultCd <= 0 && enemies.filter((e) => !e.dead).length >= 9) {
      triggerPartyUlt();
    }
  } else if (leader.anim === "run") {
    leader.anim = "idle";
  }

  world.resolveCollision(leader, 18);

  // Follow & combat loop for all party heroes
  for (let idx = 0; idx < party.length; idx++) {
    const h = party[idx];
    h.animTime += dt * state.animSpeed;
    if (h.hitFlash > 0) h.hitFlash = Math.max(0, h.hitFlash - dt * 5);

    // Handle timed animations (attack/skill/levelup)
    if (h.anim === "attack" || h.anim === "skill" || h.anim === "levelup") {
      h.animElapsed += dt * state.animSpeed;
      if (h.animElapsed >= h.animDuration) {
        h.anim = "idle";
        h.animElapsed = 0;
      }
    }

    // Companion formation following
    if (idx > 0) {
      let targetX = leader.x + h.cfg.offsetX;
      let targetY = leader.y + h.cfg.offsetY;
      // Rogue darts toward nearby enemy
      if (h.charId === "rogue") {
        const prey = findNearestEnemy(leader.x, leader.y, 240);
        if (prey) {
          targetX = prey.x - Math.sign(prey.x - h.x || 1) * 42;
          targetY = prey.y;
        }
      }
      const dx = targetX - h.x;
      const dy = targetY - h.y;
      const d = Math.hypot(dx, dy);
      if (d > 20) {
        const spd = Math.min(h.cfg.speed * 1.18, d * 4.2);
        h.x += (dx / d) * spd * dt;
        h.y += (dy / d) * spd * dt;
        if (Math.abs(dx) > 5) h.facing = dx > 0 ? 1 : -1;
        if (h.anim === "idle") h.anim = "run";
      } else if (h.anim === "run") {
        h.anim = "idle";
      }
      world.resolveCollision(h, 14);
    }

    // Hero attacks & signature skills
    h.atkTimer -= dt;
    h.skillTimer -= dt;
    const foe = findNearestEnemy(h.x, h.y, h.cfg.range);
    if (foe && h.atkTimer <= 0) {
      h.atkTimer = h.cfg.attackInterval;
      h.facing = foe.x >= h.x ? 1 : -1;
      if (h.anim !== "skill" && h.anim !== "levelup") {
        h.anim = "attack";
        h.animElapsed = 0;
        h.animDuration = h.charId === "rogue" ? 0.32 : 0.42;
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
        // Chain lightning bouncing up to 5 enemies
        sfx.playLightning();
        const chain = [{ x: h.x + h.facing * 20, y: h.y - 26 }];
        const hitSet = new Set();
        let cur = foe;
        for (let b = 0; b < 5 && cur; b++) {
          hitSet.add(cur.uid);
          chain.push({ x: cur.x, y: cur.y - 20 });
          const { amount, isCrit } = getPartyDamage(h.cfg.atk * (b === 0 ? 1.15 : 0.9));
          damageEnemy(cur, amount, isCrit ? "crit" : "arcane");
          // Next nearest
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
        // Sky Holy Smite Pillar on cluster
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
        // Occasional boomerang crescent blade
        if (Math.random() < 0.42) {
          const ang = Math.atan2(foe.y - h.y, foe.x - h.x);
          vfx.spawnBoomerangBlade(h.x, h.y - 16, Math.cos(ang) * 340, Math.sin(ang) * 340, "#ffdc4d", (target) => {
            const hit = getPartyDamage(h.cfg.atk * 0.85);
            damageEnemy(target, hit.amount, hit.isCrit ? "crit" : "normal");
          });
        }
      }
    }

    // Periodic Cleric Healing Circle & Mage Meteor Rain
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

    if (e.anim === "attack") {
      e.animElapsed += dt * state.animSpeed;
      if (e.animElapsed >= e.animDuration) {
        e.anim = "run";
        e.animElapsed = 0;
      }
    }

    // Target nearest hero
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
    e.facing = dx >= 0 ? 1 : -1;

    if (dist > 34) {
      e.x += (dx / dist) * e.speed * dt;
      e.y += (dy / dist) * e.speed * dt;
      if (e.anim !== "attack") e.anim = "run";
    } else if (e.atkCd <= 0) {
      e.atkCd = 1.15;
      e.anim = "attack";
      e.animElapsed = 0;
      target.hp = Math.max(18, target.hp - e.atk); // keep demo brisk & never game-over frustating
      target.hitFlash = 0.8;
    }

    // Soft separation between enemies
    for (let j = i - 1; j >= Math.max(0, i - 14); j--) {
      const o = enemies[j];
      const ox = e.x - o.x;
      const oy = e.y - o.y;
      const od = Math.hypot(ox, oy);
      if (od > 0.1 && od < 30) {
        const push = (30 - od) * 0.45;
        e.x += (ox / od) * push;
        e.y += (oy / od) * push;
      }
    }

    world.resolveCollision(e, 14);

    // Despawn far behind enemies
    if (Math.hypot(e.x - leader.x, e.y - leader.y) > 1300) {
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
    if (d < 170) {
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

function renderScene() {
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  const shakeX = state.shake > 0.1 ? (Math.random() - 0.5) * state.shake * 2 : 0;
  const shakeY = state.shake > 0.1 ? (Math.random() - 0.5) * state.shake * 2 : 0;

  ctx.save();
  ctx.translate(w * 0.5 - state.camX + shakeX, h * 0.5 - state.camY + shakeY);

  // 1. Infinite seamless ground
  world.drawGround(ctx, state.camX, state.camY, w, h);

  // 2. Ground magic circles & meteor telegraphs
  vfx.drawGroundCircles(ctx);

  // 3. EXP gems on ground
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

  // 4. Loot beams & nameplates
  loot.draw(ctx);

  // 5. Global Y-Sorted Draw Queue (trees, bushes, rocks, enemies, party heroes)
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
          anim: e.anim,
          time: e.animTime,
          animProgress: e.animDuration > 0 ? e.animElapsed / e.animDuration : 0,
          speedRatio: 1,
          hitFlash: e.hitFlash,
          visibleParts: state.partVisibility[e.charId],
          showBones: state.showBones,
        });
        // Small HP bar for elite or damaged enemies
        if (e.charId === "dark_knight" || e.hp < e.maxHp) {
          const bw = e.charId === "dark_knight" ? 56 : 32;
          const bh = e.charId === "dark_knight" ? 6 : 4;
          const by = e.y - e.displaySize * 0.78;
          ctx.fillStyle = "rgba(10,12,16,0.75)";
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
          anim: hero.anim,
          time: hero.animTime,
          animProgress: hero.animDuration > 0 ? hero.animElapsed / hero.animDuration : 0,
          speedRatio: 1,
          hitFlash: hero.hitFlash,
          visibleParts: state.partVisibility[hero.charId],
          showBones: state.showBones,
          auraColor: hero.cfg.aura,
        });
      },
    });
  }

  renderables.sort((a, b) => a.sortY - b.sortY);
  for (const item of renderables) item.draw();

  // 6. Overlay Combat VFX & Floating Numbers
  vfx.drawOverlayVFX(ctx, state.camY - h * 0.5);

  ctx.restore();
}

function updateHUD() {
  const leader = getLeader();
  hudLevel.textContent = String(state.level);
  const mins = String(Math.floor(state.elapsed / 60)).padStart(2, "0");
  const secs = String(Math.floor(state.elapsed % 60)).padStart(2, "0");
  hudWave.textContent = `Wave ${state.wave} · ${mins}:${secs}`;
  hudExpFill.style.width = `${Math.min(100, (state.exp / state.expToNext) * 100)}%`;
  hudHp.textContent = `${Math.round(leader.hp)}/${leader.maxHp}`;
  hudAtk.textContent = String(Math.round((leader.cfg.atk + state.bonusAtk) * (1 + (state.level - 1) * 0.14)));
  hudKills.textContent = String(state.kills);
  hudLoot.textContent = String(loot.collectedCount);

  if (state.slashCd > 0) {
    cdSlashEl.textContent = `${state.slashCd.toFixed(1)}s`;
    cdSlashEl.classList.add("cooling");
  } else {
    cdSlashEl.textContent = "READY";
    cdSlashEl.classList.remove("cooling");
  }
  if (state.ultCd > 0) {
    cdUltEl.textContent = `${state.ultCd.toFixed(1)}s`;
    cdUltEl.classList.add("cooling");
  } else {
    cdUltEl.textContent = "READY";
    cdUltEl.classList.remove("cooling");
  }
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
  const pose =
    state.rigPoseOverride !== "auto"
      ? state.rigPoseOverride
      : entity
      ? entity.anim
      : "idle";
  const t = performance.now() * 0.001 * state.animSpeed;
  const prog = pose === "attack" || pose === "skill" ? (t * 1.4) % 1 : 0;

  RigPoseSolver.drawRiggedCharacter(rigPreviewCtx, lib, meta, {
    x: pw * 0.5,
    y: ph * 0.86,
    displaySize: pw * 0.78,
    facing: 1,
    anim: pose,
    time: t,
    animProgress: prog,
    speedRatio: 1,
    visibleParts: state.partVisibility[state.rigCharId],
    showBones: true,
  });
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
  Array.from(rigCharTabs.children).forEach((btn, idx) => {
    const order = ["knight", "mage", "cleric", "rogue", "dark_knight", "skeleton", "goblin"];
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

// UI & Input Toggles
function setAutoMode(val) {
  state.autoPlay = val;
  btnAuto.classList.toggle("active", val);
  lblAuto.textContent = val ? "AUTO AI" : "MANUAL";
}

function setBonesMode(val) {
  state.showBones = val;
  btnBones.classList.toggle("active", val);
  rigChkBones.checked = val;
}

function setRigLabOpen(val) {
  state.rigLabOpen = val;
  rigDrawer.classList.toggle("hidden", !val);
  btnRigLab.classList.toggle("active", val);
}

function setHudHidden(val) {
  state.hudHidden = val;
  hudLayer.classList.toggle("hidden", val);
  btnRestoreHud.classList.toggle("hidden", !val);
  if (val) setRigLabOpen(false);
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
    } else if (e.code === "KeyT") {
      setAutoMode(!state.autoPlay);
    } else if (e.code === "KeyB") {
      setBonesMode(!state.showBones);
    } else if (e.code === "KeyR") {
      setRigLabOpen(!state.rigLabOpen);
    } else if (e.code === "KeyH") {
      setHudHidden(!state.hudHidden);
    } else if (e.code === "KeyM") {
      sfx.setEnabled(!sfx.enabled);
      btnSfx.classList.toggle("active", sfx.enabled);
      lblSfx.textContent = sfx.enabled ? "SFX ON" : "SFX OFF";
    }
  });
  window.addEventListener("keyup", (e) => keys.delete(e.code));

  canvas.addEventListener("pointerdown", (e) => {
    pointer.down = true;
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
  btnBones.onclick = () => setBonesMode(!state.showBones);
  btnRigLab.onclick = () => setRigLabOpen(!state.rigLabOpen);
  btnCloseRigLab.onclick = () => setRigLabOpen(false);
  btnHideHud.onclick = () => setHudHidden(true);
  btnRestoreHud.onclick = () => setHudHidden(false);
  btnSfx.onclick = () => {
    sfx.setEnabled(!sfx.enabled);
    btnSfx.classList.toggle("active", sfx.enabled);
    lblSfx.textContent = sfx.enabled ? "SFX ON" : "SFX OFF";
  };
  btnSkillSlash.onclick = () => triggerKnightHeavySlash();
  btnSkillUlt.onclick = () => triggerPartyUlt();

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
  buildRigLabUI();

  // Seed opening action immediately so demo looks thrilling from second 0
  spawnEnemyWave(20, false);
  spawnEnemyWave(1, true);
  vfx.spawnMagicCircle(party[2], 112, "#3be898", "heal", 3.5);

  loadingStatus.textContent = "资产与骨骼已就绪！";
  loadingOverlay.classList.add("fade-out");
  setTimeout(() => loadingOverlay.remove(), 400);

  let last = performance.now();
  const loop = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;

    state.elapsed += dt;
    state.wave = 1 + Math.floor(state.elapsed / 25);
    if (state.slashCd > 0) state.slashCd = Math.max(0, state.slashCd - dt);
    if (state.ultCd > 0) state.ultCd = Math.max(0, state.ultCd - dt);
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 24);

    // Wave spawner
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
      for (const h of party) {
        h.maxHp += item.rarity.hp;
        h.hp = Math.min(h.maxHp, h.hp + item.rarity.hp);
      }
      showLootToast(item);
    });
    vfx.update(dt, enemies);

    // Smooth camera follow leader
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
