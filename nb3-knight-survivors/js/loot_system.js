// Diablo-style vertical loot beams, crisp item nameplates, and auto/magnet pickup stats.

const RARITIES = [
  { id: "common", color: "#eef2f8", beam: "rgba(238,242,248,0.65)", weight: 40, atk: 2, hp: 10, crit: 0.01 },
  { id: "magic", color: "#58b6ff", beam: "rgba(88,182,255,0.8)", weight: 34, atk: 4, hp: 20, crit: 0.02 },
  { id: "rare", color: "#ffd84d", beam: "rgba(255,216,77,0.9)", weight: 20, atk: 7, hp: 35, crit: 0.035 },
  { id: "mythic", color: "#c47bff", beam: "rgba(196,123,255,0.95)", weight: 6, atk: 12, hp: 60, crit: 0.05 },
];

const ITEM_NAMES = [
  "Aegis Astral Greatsword",
  "Abyssal Ancient Rune Ring",
  "Obsidian Twin Daggers",
  "Arcane Crystal Rod",
  "Stormborn Sanctified Cloak",
  "Gale Feather Charm",
  "Lethal Prontera Holy Blade",
  "Solaris Guardian Sigil",
  "Seraphic Dawn Amulet",
  "Valkyrie Rune Greaves",
];

export class LootSystem {
  constructor() {
    this.items = [];
    this.collectedCount = 0;
  }

  _rollRarity(isElite) {
    if (isElite) return Math.random() < 0.45 ? RARITIES[3] : RARITIES[2];
    const total = RARITIES.reduce((s, r) => s + r.weight, 0);
    let r = Math.random() * total;
    for (const tier of RARITIES) {
      r -= tier.weight;
      if (r <= 0) return tier;
    }
    return RARITIES[0];
  }

  maybeSpawnDrop(x, y, isElite = false) {
    const chance = isElite ? 1.0 : 0.14;
    if (Math.random() > chance) return null;
    if (this.items.length >= 16) return null;

    const rarity = this._rollRarity(isElite);
    const name = ITEM_NAMES[Math.floor(Math.random() * ITEM_NAMES.length)];
    const item = {
      x: x + (Math.random() - 0.5) * 26,
      y: y + (Math.random() - 0.5) * 18,
      rarity,
      name,
      age: 0,
      ttl: 28,
      magnet: false,
    };
    this.items.push(item);
    return item;
  }

  update(dt, leader, onCollect) {
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      it.age += dt;
      it.ttl -= dt;
      if (it.ttl <= 0) {
        this.items.splice(i, 1);
        continue;
      }
      const dx = leader.x - it.x;
      const dy = leader.y - it.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 140 && it.age > 0.65) it.magnet = true;
      if (it.magnet && dist > 1) {
        const pull = 360 * dt;
        it.x += (dx / dist) * pull;
        it.y += (dy / dist) * pull;
      }
      if (dist < 28 && it.age > 0.35) {
        this.collectedCount += 1;
        this.items.splice(i, 1);
        if (onCollect) onCollect(it);
      }
    }
  }

  draw(ctx) {
    // Draw beam + ground glow + floating nameplate
    const placedLabels = [];
    for (const it of this.items) {
      const bob = Math.sin(it.age * 4) * 3;
      const beamH = it.rarity.id === "mythic" ? 115 : it.rarity.id === "rare" ? 95 : 75;

      ctx.save();
      // Ground circle glow
      ctx.save();
      ctx.translate(it.x, it.y);
      ctx.scale(1, 0.5);
      const rg = ctx.createRadialGradient(0, 0, 2, 0, 0, 22);
      rg.addColorStop(0, it.rarity.color);
      rg.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = rg;
      ctx.globalAlpha = 0.72;
      ctx.beginPath();
      ctx.arc(0, 0, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Vertical loot beam
      const lg = ctx.createLinearGradient(it.x, it.y, it.x, it.y - beamH);
      lg.addColorStop(0, it.rarity.beam);
      lg.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = lg;
      ctx.fillRect(it.x - 3.5, it.y - beamH, 7, beamH);

      ctx.fillStyle = "#ffffff";
      ctx.globalAlpha = 0.85;
      ctx.fillRect(it.x - 1, it.y - beamH * 0.72, 2, beamH * 0.72);

      // Nameplate pill with gentle vertical de-overlap
      ctx.globalAlpha = 1;
      ctx.font = `700 11px "SF Pro Display", "PingFang SC", sans-serif`;
      const tw = ctx.measureText(it.name).width;
      const pw = tw + 14;
      const ph = 18;
      let lx = it.x;
      let ly = it.y - 26 + bob;
      for (const prev of placedLabels) {
        if (Math.abs(lx - prev.x) < (pw + prev.w) * 0.5 && Math.abs(ly - prev.y) < 20) {
          ly = prev.y - 21;
        }
      }
      placedLabels.push({ x: lx, y: ly, w: pw });

      ctx.fillStyle = "rgba(10, 14, 20, 0.82)";
      ctx.strokeStyle = it.rarity.color;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(lx - pw * 0.5, ly - ph * 0.5, pw, ph, 5);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = it.rarity.color;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(it.name, lx, ly + 0.5);
      ctx.restore();
    }
  }
}
