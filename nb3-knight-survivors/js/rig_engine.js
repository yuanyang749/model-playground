// 2D Hierarchical Skeletal Rigging Engine
// - Auto-splits single-layer `legs` sprites into independent left/right legs at load time
// - Decouples lower-body distance-driven gait locomotion from upper-body attack/skill layering
// - Adds grounded foot contact squash/stretch, heavy boss sway, and dynamic ground shadow scaling

function splitSingleLegsTexture(img, size) {
  const work = document.createElement("canvas");
  work.width = size;
  work.height = size;
  const wctx = work.getContext("2d", { willReadFrequently: true });
  wctx.drawImage(img, 0, 0, size, size);
  const data = wctx.getImageData(0, 0, size, size);
  const px = data.data;

  // Find overall opaque bounding box
  let x0 = size, y0 = size, x1 = -1, y1 = -1;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (px[(y * size + x) * 4 + 3] > 18) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  }
  if (x1 <= x0) return null;

  const bw = x1 - x0 + 1;
  const searchL = Math.floor(x0 + bw * 0.34);
  const searchR = Math.ceil(x0 + bw * 0.66);
  const midX = (x0 + x1) * 0.5;

  // Pick vertical split column with minimum column alpha sum (gap between legs)
  let bestX = Math.round(midX);
  let bestScore = Infinity;
  for (let x = searchL; x <= searchR; x++) {
    let colAlpha = 0;
    // Focus slightly more on lower 70% where legs separate cleanly
    const scanTop = Math.floor(y0 + (y1 - y0) * 0.2);
    for (let y = scanTop; y <= y1; y++) {
      colAlpha += px[(y * size + x) * 4 + 3];
    }
    const centerBias = Math.abs(x - midX) * 18;
    const score = colAlpha + centerBias;
    if (score < bestScore) {
      bestScore = score;
      bestX = x;
    }
  }

  function makeHalf(keepLeft) {
    const c = document.createElement("canvas");
    c.width = size;
    c.height = size;
    const cctx = c.getContext("2d");
    const out = cctx.createImageData(size, size);
    const opx = out.data;

    let hx0 = size, hy0 = size, hx1 = -1, hy1 = -1;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const keep = keepLeft ? x < bestX : x >= bestX;
        if (!keep) continue;
        const idx = (y * size + x) * 4;
        const a = px[idx + 3];
        if (a === 0) continue;
        opx[idx] = px[idx];
        opx[idx + 1] = px[idx + 1];
        opx[idx + 2] = px[idx + 2];
        // Slight feather if right on the split seam
        const onSeam = keepLeft ? x === bestX - 1 : x === bestX;
        opx[idx + 3] = onSeam ? Math.round(a * 0.72) : a;
        if (a > 24) {
          if (x < hx0) hx0 = x;
          if (x > hx1) hx1 = x;
          if (y < hy0) hy0 = y;
          if (y > hy1) hy1 = y;
        }
      }
    }
    cctx.putImageData(out, 0, 0);
    if (hx1 <= hx0) {
      return { canvas: c, pivot: [0.5, 0.65], bbox: [0.4, 0.6, 0.6, 0.9] };
    }
    const hw = hx1 - hx0 + 1;
    const hh = hy1 - hy0 + 1;
    // Hip pivot near top-inner corner of each leg
    const pivX = keepLeft ? hx0 + hw * 0.56 : hx0 + hw * 0.44;
    const pivY = hy0 + hh * 0.14;
    return {
      canvas: c,
      pivot: [pivX / size, pivY / size],
      bbox: [hx0 / size, hy0 / size, hx1 / size, hy1 / size],
    };
  }

  return {
    left: makeHalf(true),
    right: makeHalf(false),
  };
}

export class RigLibrary {
  constructor(manifest) {
    this.manifest = manifest;
    this.images = new Map(); // src -> HTMLImageElement | HTMLCanvasElement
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

    lib._prepareRuntimeParts();
    return lib;
  }

  _prepareRuntimeParts() {
    for (const charMeta of Object.values(this.manifest.characters || {})) {
      const s = charMeta.canvasSize || 512;
      const hasSplitLegs = charMeta.parts.some((p) => p.id.includes("leg_back")) &&
        charMeta.parts.some((p) => p.id.includes("leg_front"));

      const runtimeParts = [];
      for (const part of charMeta.parts) {
        if (!hasSplitLegs && part.id.includes("legs")) {
          const img = this.images.get(part.src);
          const split = img ? splitSingleLegsTexture(img, s) : null;
          if (split) {
            const backKey = `${part.src}::right`;
            const frontKey = `${part.src}::left`;
            this.images.set(backKey, split.right.canvas);
            this.images.set(frontKey, split.left.canvas);
            runtimeParts.push({
              id: `${part.id}_back`,
              visKey: part.id,
              label: part.label,
              src: backKey,
              pivot: split.right.pivot,
              role: "leg_back",
            });
            runtimeParts.push({
              id: `${part.id}_front`,
              visKey: part.id,
              label: part.label,
              src: frontKey,
              pivot: split.left.pivot,
              role: "leg_front",
            });
            continue;
          }
        }
        runtimeParts.push({
          ...part,
          visKey: part.id,
          role: classifyPart(part.id),
        });
      }
      charMeta.runtimeParts = runtimeParts;
    }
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
   * Decoupled lower-body locomotion + upper-body action solver.
   */
  static solve(charMeta, state) {
    const {
      time = 0,
      moveRatio = 0, // 0 = idle, 0..1 = moving
      gaitPhase = 0, // distance-accumulated radians
      upperAnim = "none", // "none" | "attack" | "skill" | "levelup"
      upperProgress = 0, // 0..1
      hitFlash = 0,
      isHeavy = false,
    } = state;

    const s = charMeta.canvasSize || 512;
    const parts = charMeta.runtimeParts || charMeta.parts;

    // 1. Lower-body locomotion (active whenever moveRatio > 0.02, even during attacks!)
    const mr = Math.max(0, Math.min(1, moveRatio));
    const idleMix = 1 - mr;
    const stride = gaitPhase;
    const sinS = Math.sin(stride);
    const cosS = Math.cos(stride);
    const stepBounce = Math.abs(sinS); // 0 at foot plant, 1 at mid-stride peak

    // One leg lifts and swings forward when its phase > 0; supporting leg plants firmly and pushes back
    function legKinematics(phaseSin) {
      const lift = Math.max(0, phaseSin);
      const plant = Math.min(0, phaseSin);
      const maxSwing = isHeavy ? 0.54 : 0.68;
      const rot = (lift * maxSwing + plant * maxSwing * 0.84) * mr;
      const dy = -lift * (isHeavy ? 0.052 : 0.062) * mr;
      const dx = phaseSin * (isHeavy ? 0.015 : 0.018) * mr;
      return { rot, dy, dx };
    }

    const legFront = legKinematics(sinS);
    const legBack = legKinematics(-sinS);

    // Ground contact squash/stretch & heavy weight sway
    const contactAmount = (1 - stepBounce) * mr;
    const bodySx = 1 + contactAmount * (isHeavy ? 0.065 : 0.038) - stepBounce * mr * 0.02;
    const bodySy = 1 - contactAmount * (isHeavy ? 0.056 : 0.034) + stepBounce * mr * 0.025;
    const hopHeight = stepBounce * mr * (isHeavy ? 0.044 : 0.036);
    const breath = Math.sin(time * 3.2) * idleMix;

    let torsoDx = (isHeavy ? cosS * 0.014 * mr : 0);
    let torsoDy = breath * 0.009 - hopHeight + contactAmount * (isHeavy ? 0.014 : 0.008);
    let torsoRot =
      (isHeavy ? 0.065 : 0.095) * mr +
      cosS * (isHeavy ? 0.06 : 0.028) * mr;

    let headRot = Math.sin(time * 2.0) * 0.025 * idleMix - 0.035 * mr + Math.sin(stride * 2) * 0.018 * mr;
    let capeRot = Math.sin(time * 2.7 - 0.5) * 0.055 * idleMix + (0.16 + Math.sin(stride - 0.7) * 0.12) * mr;
    let capeSx = 1 + (0.05 + stepBounce * 0.05) * mr;

    let shieldRot = -sinS * 0.16 * mr + breath * 0.02;
    let shieldDx = 0.008 * mr;
    let shieldDy = breath * 0.006 - hopHeight * 0.85;

    let weaponRot = (-0.18 + sinS * 0.22) * mr + Math.sin(time * 3.2 - 0.4) * 0.045 * idleMix;
    let weaponDx = 0;
    let weaponDy = -hopHeight * 0.85;

    // 2. Upper-body action overlay (does NOT freeze or cancel leg stride!)
    if (upperAnim === "attack") {
      const p = Math.max(0, Math.min(1, upperProgress));
      let swingCurve = 0;
      if (p < 0.26) {
        const k = p / 0.26;
        swingCurve = -0.9 * k;
        torsoRot -= 0.11 * k;
        shieldRot += 0.15 * k;
      } else if (p < 0.56) {
        const k = (p - 0.26) / 0.3;
        const ease = 1 - Math.pow(1 - k, 3);
        swingCurve = -0.9 + 2.15 * ease;
        torsoRot += -0.11 + 0.30 * ease;
        torsoDx += 0.026 * ease;
        shieldRot -= 0.24 * ease;
      } else {
        const k = (p - 0.56) / 0.44;
        swingCurve = 1.25 * (1 - k);
        torsoRot += 0.19 * (1 - k);
        torsoDx += 0.026 * (1 - k);
      }
      weaponRot = swingCurve * 0.76;
      weaponDx = Math.max(0, swingCurve) * 0.018;
      capeRot += Math.abs(swingCurve) * 0.09;
      headRot += torsoRot * 0.35;
    } else if (upperAnim === "skill") {
      const p = Math.max(0, Math.min(1, upperProgress));
      const jump = Math.sin(p * Math.PI);
      torsoDy -= jump * 0.055;
      torsoRot += p < 0.42 ? -0.15 * (p / 0.42) : 0.24 * Math.sin(((p - 0.42) / 0.58) * Math.PI);
      weaponRot = p < 0.42 ? -1.0 * (p / 0.42) : -1.0 + 2.2 * Math.min(1, (p - 0.42) / 0.28);
      shieldRot -= 0.26 * jump;
      capeRot += 0.22 * jump;
    } else if (upperAnim === "levelup") {
      const hop = Math.abs(Math.sin(time * 8.5));
      torsoDy -= hop * 0.045;
      weaponRot = -0.68 - hop * 0.26;
      shieldRot = 0.24;
      capeRot += 0.18;
    }

    if (hitFlash > 0) {
      torsoRot -= 0.11 * hitFlash;
      torsoDx -= 0.016 * hitFlash;
    }

    const transforms = [];
    for (const part of parts) {
      const role = part.role || classifyPart(part.id);
      const px = part.pivot[0] * s;
      const py = part.pivot[1] * s;
      let dx = 0;
      let dy = 0;
      let rot = 0;
      let sx = 1;
      let sy = 1;

      if (role === "cape") {
        dx = torsoDx * s;
        dy = torsoDy * s;
        rot = torsoRot * 0.7 + capeRot;
        sx = capeSx;
        sy = bodySy;
      } else if (role === "leg_back") {
        dx = legBack.dx * s;
        dy = legBack.dy * s;
        rot = legBack.rot;
      } else if (role === "leg_front") {
        dx = legFront.dx * s;
        dy = legFront.dy * s;
        rot = legFront.rot;
      } else if (role === "legs") {
        dy = -hopHeight * 0.5 * s;
        rot = sinS * 0.14 * mr;
      } else if (role === "torso") {
        dx = torsoDx * s;
        dy = torsoDy * s;
        rot = torsoRot;
        sx = bodySx;
        sy = bodySy;
      } else if (role === "shield") {
        dx = (torsoDx + shieldDx) * s;
        dy = (torsoDy + shieldDy) * s;
        rot = torsoRot + shieldRot;
      } else if (role === "head") {
        dx = torsoDx * s;
        dy = torsoDy * s;
        rot = torsoRot * 0.6 + headRot;
      } else if (role === "weapon") {
        dx = (torsoDx + weaponDx) * s;
        dy = (torsoDy + weaponDy) * s;
        rot = torsoRot * 0.78 + weaponRot;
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
      });
    }

    return { transforms, hopNorm: hopHeight + (upperAnim === "skill" ? Math.sin(upperProgress * Math.PI) * 0.05 : 0) };
  }

  static drawRiggedCharacter(ctx, lib, charMeta, options) {
    const {
      x,
      y,
      displaySize = 96,
      facing = 1,
      time = 0,
      moveRatio = 0,
      gaitPhase = 0,
      upperAnim = "none",
      upperProgress = 0,
      hitFlash = 0,
      isHeavy = false,
      visibleParts = null,
      showBones = false,
      auraColor = null,
    } = options;

    const s = charMeta.canvasSize || 512;
    const scale = displaySize / s;
    const footPx = (charMeta.footY || 0.88) * s;
    const { transforms, hopNorm } = RigPoseSolver.solve(charMeta, {
      time,
      moveRatio,
      gaitPhase,
      upperAnim,
      upperProgress,
      hitFlash,
      isHeavy,
    });

    ctx.save();
    ctx.translate(x, y);

    if (auraColor) {
      ctx.save();
      ctx.scale(1, 0.45);
      const rg = ctx.createRadialGradient(0, 0, displaySize * 0.08, 0, 0, displaySize * 0.4);
      rg.addColorStop(0, auraColor + "40");
      rg.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(0, 0, displaySize * 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Dynamic grounded contact shadow (shrinks & softens slightly when mid-stride / airborne)
    const shadowScale = Math.max(0.74, 1 - hopNorm * 3.8);
    ctx.save();
    ctx.fillStyle = `rgba(14, 20, 10, ${(0.38 - hopNorm * 1.8).toFixed(2)})`;
    ctx.beginPath();
    ctx.ellipse(0, 2, displaySize * 0.25 * shadowScale, displaySize * 0.092 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.scale(facing * scale, scale);
    ctx.translate(-s * 0.5, -footPx);

    for (const tr of transforms) {
      const vk = tr.part.visKey || tr.part.id;
      if (visibleParts && visibleParts[vk] === false) continue;
      const img = lib.getImage(tr.part.src);
      if (!img) continue;

      ctx.save();
      ctx.translate(tr.px + tr.dx, tr.py + tr.dy);
      ctx.rotate(tr.rot);
      ctx.scale(tr.sx, tr.sy);
      ctx.translate(-tr.px, -tr.py);
      ctx.drawImage(img, 0, 0, s, s);
      ctx.restore();
    }

    if (hitFlash > 0.05) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = Math.min(0.6, hitFlash * 0.6);
      for (const tr of transforms) {
        const vk = tr.part.visKey || tr.part.id;
        if (visibleParts && visibleParts[vk] === false) continue;
        const img = lib.getImage(tr.part.src);
        if (!img) continue;
        ctx.save();
        ctx.translate(tr.px + tr.dx, tr.py + tr.dy);
        ctx.rotate(tr.rot);
        ctx.scale(tr.sx, tr.sy);
        ctx.translate(-tr.px, -tr.py);
        ctx.drawImage(img, 0, 0, s, s);
        ctx.restore();
      }
      ctx.restore();
    }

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
