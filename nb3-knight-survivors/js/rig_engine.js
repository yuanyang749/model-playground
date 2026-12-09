// 2D Hierarchical Skeletal Rigging Engine for Nano Banana 3 multi-layer character parts.

export class RigLibrary {
  constructor(manifest) {
    this.manifest = manifest;
    this.images = new Map(); // src -> HTMLImageElement
    this.tintCanvas = document.createElement("canvas");
    this.tintCanvas.width = 256;
    this.tintCanvas.height = 256;
    this.tintCtx = this.tintCanvas.getContext("2d");
  }

  static async load(manifestUrl = "assets/rig_manifest.json", onProgress = null) {
    const res = await fetch(manifestUrl);
    if (!res.ok) throw new Error(`Failed to load ${manifestUrl}: HTTP ${res.status}`);
    const manifest = await res.json();
    const lib = new RigLibrary(manifest);

    const urls = new Set();
    for (const charMeta of Object.values(manifest.characters || {})) {
      urls.add(charMeta.baseSrc);
      for (const p of charMeta.parts || []) {
        urls.add(p.src);
      }
    }
    for (const wMeta of Object.values(manifest.world || {})) {
      urls.add(wMeta.src);
    }

    const total = urls.size || 1;
    let loaded = 0;
    await Promise.all(
      Array.from(urls).map(
        (src) =>
          new Promise((resolve) => {
            const img = new Image();
            img.onload = () => {
              lib.images.set(src, img);
              loaded += 1;
              if (onProgress) onProgress(loaded / total, src);
              resolve();
            };
            img.onerror = () => {
              console.warn("Failed to load image:", src);
              loaded += 1;
              if (onProgress) onProgress(loaded / total, src);
              resolve();
            };
            img.src = src;
          })
      )
    );
    return lib;
  }

  getCharMeta(charId) {
    return this.manifest.characters[charId];
  }

  getWorldMeta(worldId) {
    return this.manifest.world[worldId];
  }

  getImage(src) {
    return this.images.get(src);
  }
}

function classifyPart(partId) {
  if (partId.includes("cape") || partId.includes("scarf") || partId.includes("hair_back") || partId.includes("halo")) {
    return "cape";
  }
  if (partId.includes("leg_back")) return "leg_back";
  if (partId.includes("leg_front")) return "leg_front";
  if (partId.includes("legs")) return "legs";
  if (partId.includes("arm_shield")) return "shield";
  if (partId.includes("torso")) return "torso";
  if (partId.includes("head")) return "head";
  if (
    partId.includes("sword") ||
    partId.includes("staff") ||
    partId.includes("wand") ||
    partId.includes("daggers") ||
    partId.includes("weapon")
  ) {
    return "weapon";
  }
  return "other";
}

export class RigPoseSolver {
  /**
   * Compute per-part local transforms { dx, dy, rot, sx, sy, px, py } in sprite-normalized [0..1] units.
   */
  static solve(charMeta, state) {
    const {
      anim = "idle",
      time = 0,
      animProgress = 0, // 0..1 for attack/skill
      speedRatio = 0, // 0..1
      hitFlash = 0,
    } = state;

    const s = charMeta.canvasSize || 512;
    let torsoDx = 0;
    let torsoDy = 0;
    let torsoRot = 0;
    let headRot = 0;
    let headDy = 0;
    let capeRot = Math.sin(time * 3.1) * 0.04;
    let capeSx = 1;
    let legBackRot = 0;
    let legFrontRot = 0;
    let legHopY = 0;
    let legsShear = 0;
    let shieldRot = 0;
    let shieldDx = 0;
    let shieldDy = 0;
    let weaponRot = 0;
    let weaponDx = 0;
    let weaponDy = 0;

    if (anim === "idle") {
      const breath = Math.sin(time * 3.4);
      torsoDy = breath * 0.008;
      headRot = Math.sin(time * 2.1) * 0.025;
      capeRot = Math.sin(time * 2.8 - 0.6) * 0.055;
      shieldDy = breath * 0.006;
      weaponRot = Math.sin(time * 3.4 - 0.5) * 0.04;
    } else if (anim === "run") {
      const stride = time * 13.5;
      const bounce = Math.abs(Math.sin(stride));
      const swing = Math.sin(stride);
      torsoDy = -bounce * 0.022;
      torsoRot = 0.075 * Math.max(0.4, speedRatio);
      headRot = -0.03 + Math.sin(stride * 2) * 0.02;
      capeRot = 0.14 + Math.sin(stride - 0.8) * 0.11;
      capeSx = 1.04 + bounce * 0.04;

      legBackRot = swing * 0.36;
      legFrontRot = -swing * 0.36;
      legHopY = -bounce * 0.015;
      legsShear = swing * 0.08;

      shieldRot = -swing * 0.12;
      shieldDx = 0.008;
      weaponRot = -0.18 + swing * 0.16;
    } else if (anim === "attack") {
      // 3-phase attack: windup (0..0.28) -> fast cleave (0.28..0.58) -> follow-through recover (0.58..1)
      const p = Math.max(0, Math.min(1, animProgress));
      let swingCurve = 0;
      if (p < 0.28) {
        const k = p / 0.28;
        swingCurve = -0.85 * k;
        torsoRot = -0.1 * k;
        shieldRot = 0.14 * k;
      } else if (p < 0.58) {
        const k = (p - 0.28) / 0.3;
        const ease = 1 - Math.pow(1 - k, 3);
        swingCurve = -0.85 + 2.05 * ease; // sweeps forward fast
        torsoRot = -0.1 + 0.28 * ease;
        torsoDx = 0.022 * ease;
        shieldRot = 0.14 - 0.3 * ease;
      } else {
        const k = (p - 0.58) / 0.42;
        swingCurve = 1.2 * (1 - k);
        torsoRot = 0.18 * (1 - k);
        torsoDx = 0.022 * (1 - k);
      }
      weaponRot = swingCurve * 0.72;
      weaponDx = Math.max(0, swingCurve) * 0.015;
      capeRot = 0.12 + Math.abs(swingCurve) * 0.1;
      headRot = torsoRot * 0.4;
    } else if (anim === "skill") {
      const p = Math.max(0, Math.min(1, animProgress));
      const jump = Math.sin(p * Math.PI);
      torsoDy = -jump * 0.055;
      torsoRot = p < 0.45 ? -0.14 * (p / 0.45) : 0.22 * Math.sin(((p - 0.45) / 0.55) * Math.PI);
      weaponRot = p < 0.45 ? -0.95 * (p / 0.45) : -0.95 + 2.1 * Math.min(1, (p - 0.45) / 0.28);
      shieldRot = -0.25 * jump;
      capeRot = 0.24 * jump + Math.sin(time * 9) * 0.06;
      legBackRot = 0.22 * jump;
      legFrontRot = -0.22 * jump;
    } else if (anim === "levelup") {
      const hop = Math.abs(Math.sin(time * 8));
      torsoDy = -hop * 0.04;
      weaponRot = -0.65 - hop * 0.25;
      shieldRot = 0.25;
      capeRot = 0.18;
    }

    if (hitFlash > 0) {
      torsoRot -= 0.12 * hitFlash;
      torsoDx -= 0.016 * hitFlash;
    }

    const transforms = [];
    for (const part of charMeta.parts) {
      const role = classifyPart(part.id);
      const px = part.pivot[0] * s;
      const py = part.pivot[1] * s;
      let dx = 0;
      let dy = 0;
      let rot = 0;
      let sx = 1;
      let sy = 1;
      let shearX = 0;

      if (role === "cape") {
        dx = torsoDx * s;
        dy = torsoDy * s;
        rot = torsoRot * 0.7 + capeRot;
        sx = capeSx;
      } else if (role === "leg_back") {
        dy = legHopY * s;
        rot = legBackRot;
      } else if (role === "leg_front") {
        dy = legHopY * s;
        rot = legFrontRot;
      } else if (role === "legs") {
        dy = legHopY * s;
        shearX = legsShear;
      } else if (role === "torso") {
        dx = torsoDx * s;
        dy = torsoDy * s;
        rot = torsoRot;
      } else if (role === "shield") {
        dx = (torsoDx + shieldDx) * s;
        dy = (torsoDy + shieldDy) * s;
        rot = torsoRot + shieldRot;
      } else if (role === "head") {
        dx = torsoDx * s;
        dy = (torsoDy + headDy) * s;
        rot = torsoRot * 0.65 + headRot;
      } else if (role === "weapon") {
        dx = (torsoDx + weaponDx) * s;
        dy = (torsoDy + weaponDy) * s;
        rot = torsoRot * 0.8 + weaponRot;
      }

      transforms.push({
        part,
        role,
        px,
        py,
        dx,
        dy,
        rot,
        sx,
        sy,
        shearX,
      });
    }

    return transforms;
  }

  /**
   * Render a rigged character onto ctx, anchored at bottom-center ground position (worldX, worldY).
   */
  static drawRiggedCharacter(ctx, lib, charMeta, options) {
    const {
      x,
      y,
      displaySize = 96,
      facing = 1, // 1 = right, -1 = left
      anim = "idle",
      time = 0,
      animProgress = 0,
      speedRatio = 0,
      hitFlash = 0,
      visibleParts = null, // optional Set or Map<partId, boolean>
      showBones = false,
      auraColor = null,
    } = options;

    const s = charMeta.canvasSize || 512;
    const scale = displaySize / s;
    const footPx = (charMeta.footY || 0.88) * s;
    const transforms = RigPoseSolver.solve(charMeta, {
      anim,
      time,
      animProgress,
      speedRatio,
      hitFlash,
    });

    ctx.save();
    ctx.translate(x, y);

    // Optional soft hero aura on ground
    if (auraColor) {
      ctx.save();
      ctx.scale(1, 0.45);
      const rg = ctx.createRadialGradient(0, 0, displaySize * 0.08, 0, 0, displaySize * 0.42);
      rg.addColorStop(0, auraColor + "44");
      rg.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(0, 0, displaySize * 0.42, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Ground contact shadow
    ctx.save();
    ctx.fillStyle = "rgba(12, 18, 10, 0.36)";
    ctx.beginPath();
    ctx.ellipse(0, 2, displaySize * 0.24, displaySize * 0.095, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.scale(facing * scale, scale);
    ctx.translate(-s * 0.5, -footPx);

    for (const tr of transforms) {
      if (visibleParts && visibleParts[tr.part.id] === false) continue;
      const img = lib.getImage(tr.part.src);
      if (!img) continue;

      ctx.save();
      ctx.translate(tr.px + tr.dx, tr.py + tr.dy);
      if (tr.shearX) ctx.transform(1, 0, tr.shearX, 1, 0, 0);
      ctx.rotate(tr.rot);
      ctx.scale(tr.sx, tr.sy);
      ctx.translate(-tr.px, -tr.py);
      ctx.drawImage(img, 0, 0, s, s);
      ctx.restore();
    }

    // Brief white hit flash
    if (hitFlash > 0.05) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = Math.min(0.65, hitFlash * 0.65);
      for (const tr of transforms) {
        if (visibleParts && visibleParts[tr.part.id] === false) continue;
        const img = lib.getImage(tr.part.src);
        if (!img) continue;
        ctx.save();
        ctx.translate(tr.px + tr.dx, tr.py + tr.dy);
        ctx.rotate(tr.rot);
        ctx.translate(-tr.px, -tr.py);
        ctx.drawImage(img, 0, 0, s, s);
        ctx.restore();
      }
      ctx.restore();
    }

    // Optional 2D skeleton joint overlay
    if (showBones) {
      RigPoseSolver.drawSkeletonOverlay(ctx, transforms);
    }

    ctx.restore();
  }

  static drawSkeletonOverlay(ctx, transforms) {
    const torso = transforms.find((t) => t.role === "torso") || transforms[0];
    if (!torso) return;
    const rootX = torso.px + torso.dx;
    const rootY = torso.py + torso.dy;

    ctx.save();
    // Bone lines from torso hub to each limb pivot
    ctx.strokeStyle = "#38e8ff";
    ctx.lineWidth = 4.5;
    ctx.shadowColor = "#38e8ff";
    ctx.shadowBlur = 10;

    for (const tr of transforms) {
      if (tr === torso) continue;
      const jx = tr.px + tr.dx;
      const jy = tr.py + tr.dy;
      ctx.beginPath();
      ctx.moveTo(rootX, rootY);
      ctx.lineTo(jx, jy);
      ctx.stroke();
    }

    // Joint dots
    for (const tr of transforms) {
      const jx = tr.px + tr.dx;
      const jy = tr.py + tr.dy;
      ctx.fillStyle = tr === torso ? "#ffd447" : "#38e8ff";
      ctx.strokeStyle = "#081018";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(jx, jy, tr === torso ? 9 : 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }
}
