import { loadImage, syncRangeInput } from "./gl_utils.js";
import { CELL_SIZE, createHeroController } from "./hero_controller.js";

export async function initParallaxMode() {
  const stage = document.getElementById("m2-stage");
  const world = document.getElementById("m2-world");
  const heroEl = document.getElementById("m2-hero");
  const heroCanvas = document.getElementById("m2-hero-canvas");
  const heroCtx = heroCanvas.getContext("2d");
  const shadowEl = document.getElementById("m2-hero-shadow");
  const dustCanvas = document.getElementById("m2-dust-canvas");
  const dustCtx = dustCanvas.getContext("2d");
  const hud = document.getElementById("m2-hud");
  const explodeBtn = document.getElementById("m2-explode-btn");
  const explodeRange = document.getElementById("m2-explode-range");
  const patrolBtn = document.getElementById("m2-patrol-btn");

  const sheetImg = await loadImage("./assets/hero_sheet.png");

  const layers = Array.from(world.querySelectorAll(".p-layer"));
  const parallaxFactors = { "0": 0.15, "1": 0.45, "2": 1.0, "3": 1.0, "hero": 1.0 };
  const baseZ = { "0": -220, "1": -90, "2": 0, "3": 36, "hero": 120 };

  const hero = createHeroController({
    xMin: -0.88,
    xMax: 0.88,
    maxSpeed: 0.62,
    patrolSpeedRatio: 0.78,
    soundGain: 0.085,
  });

  const view = {
    active: false,
    rafId: 0,
    lastTs: 0,
    explode: 0,
    targetExplode: 0,
    lastDrawnFrame: -1,
  };

  function setExplodeTarget(val) {
    view.targetExplode = Math.max(0, Math.min(1, val));
    const isExp = view.targetExplode > 0.05;
    stage.classList.toggle("exploded", isExp);
    explodeBtn.classList.toggle("active", isExp);
    explodeRange.value = String(Math.round(view.targetExplode * 100));
    syncRangeInput(explodeRange);
  }

  explodeBtn.addEventListener("click", () => {
    setExplodeTarget(view.targetExplode > 0.5 ? 0 : 1);
  });

  explodeRange.addEventListener("input", () => {
    setExplodeTarget(Number(explodeRange.value) / 100);
  });

  patrolBtn.addEventListener("click", () => {
    hero.setPatrol(!hero.state.patrol);
    patrolBtn.classList.toggle("active", hero.state.patrol);
  });

  function disablePatrolUI() {
    if (hero.state.patrol) {
      hero.setPatrol(false);
    }
    patrolBtn.classList.remove("active");
  }

  function bindHoldBtn(id, key) {
    const el = document.getElementById(id);
    el.addEventListener("pointerdown", () => {
      disablePatrolUI();
      hero.setKey(key, true);
    });
    const release = () => hero.setKey(key, false);
    el.addEventListener("pointerup", release);
    el.addEventListener("pointerleave", release);
    el.addEventListener("pointercancel", release);
  }
  bindHoldBtn("m2-left", "left");
  bindHoldBtn("m2-right", "right");
  document.getElementById("m2-jump").addEventListener("click", () => hero.jump());

  window.addEventListener("keydown", (e) => {
    if (!view.active) return;
    if (e.code === "KeyA" || e.code === "ArrowLeft") {
      disablePatrolUI();
      hero.setKey("left", true);
    } else if (e.code === "KeyD" || e.code === "ArrowRight") {
      disablePatrolUI();
      hero.setKey("right", true);
    } else if (e.code === "KeyW" || e.code === "Space" || e.code === "ArrowUp") {
      e.preventDefault();
      hero.jump();
    }
  });

  window.addEventListener("keyup", (e) => {
    if (e.code === "KeyA" || e.code === "ArrowLeft") hero.setKey("left", false);
    if (e.code === "KeyD" || e.code === "ArrowRight") hero.setKey("right", false);
  });

  function drawHeroFrame(col, row, frameIndex) {
    if (view.lastDrawnFrame === frameIndex) return;
    view.lastDrawnFrame = frameIndex;
    heroCtx.clearRect(0, 0, CELL_SIZE, CELL_SIZE);
    heroCtx.drawImage(
      sheetImg,
      col * CELL_SIZE,
      row * CELL_SIZE,
      CELL_SIZE,
      CELL_SIZE,
      0,
      0,
      CELL_SIZE,
      CELL_SIZE
    );
  }

  function renderDust(particles) {
    const w = Math.max(2, stage.clientWidth);
    const h = Math.max(2, stage.clientHeight);
    if (dustCanvas.width !== w || dustCanvas.height !== h) {
      dustCanvas.width = w;
      dustCanvas.height = h;
    }
    dustCtx.clearRect(0, 0, w, h);
    if (!particles.length) return;

    for (const p of particles) {
      const t = p.life / p.maxLife;
      const alpha = (1 - t) * 0.55;
      if (alpha <= 0.01) continue;
      const px = (0.5 + p.x * 0.36) * w;
      const py = (1 - 0.125 - p.y * 0.12) * h;
      const rad = (3.5 + t * 9.0) * p.size;
      const grad = dustCtx.createRadialGradient(px, py, 0, px, py, rad);
      grad.addColorStop(0, `rgba(215, 232, 248, ${alpha.toFixed(3)})`);
      grad.addColorStop(0.55, `rgba(140, 175, 210, ${(alpha * 0.45).toFixed(3)})`);
      grad.addColorStop(1, "rgba(140, 175, 210, 0)");
      dustCtx.fillStyle = grad;
      dustCtx.beginPath();
      dustCtx.arc(px, py, rad, 0, Math.PI * 2);
      dustCtx.fill();
    }
  }

  // Paint initial idle frame immediately
  drawHeroFrame(hero.state.col, hero.state.row, hero.state.frameIndex);

  function frame(ts) {
    if (!view.active) return;
    if (!view.lastTs) view.lastTs = ts;
    const dt = Math.min(0.05, (ts - view.lastTs) / 1000);
    view.lastTs = ts;

    const s = hero.update(dt);

    // Smooth 3D explode interpolation
    view.explode += (view.targetExplode - view.explode) * Math.min(1, dt * 8);
    const ex = view.explode;

    world.style.transform =
      `rotateY(${(-28 * ex).toFixed(2)}deg) rotateX(${(8 * ex).toFixed(2)}deg) scale(${(1 - 0.18 * ex).toFixed(3)})`;

    const camShiftPct = -s.x * 4.2;
    for (const layerEl of layers) {
      const key = layerEl.dataset.layer;
      const pFactor = parallaxFactors[key] ?? 1.0;
      const zPx = (baseZ[key] ?? 0) * ex;
      const shiftPct = camShiftPct * pFactor;
      const baseScale = 1.10 - 0.08 * ex;
      layerEl.style.transform = `translate3d(${shiftPct.toFixed(2)}%, 0, ${zPx.toFixed(1)}px) scale(${baseScale.toFixed(3)})`;
    }

    // Draw current sprite frame & apply foot-anchored squash/stretch + run tilt + facing
    drawHeroFrame(s.col, s.row, s.frameIndex);

    const microBobPx = s.grounded && s.animState === "run" ? -Math.abs(Math.sin(s.runPhase)) * 3.0 : 0;
    const jumpPct = -s.y * 44;
    const leftPct = (50 + s.x * 36).toFixed(2);

    heroEl.style.left = `${leftPct}%`;
    heroEl.style.transform = `translate(-50%, calc(${jumpPct.toFixed(2)}% + ${microBobPx.toFixed(1)}px))`;

    const tiltDeg = (s.tiltRad * 57.2958).toFixed(2);
    heroCanvas.style.transform =
      `rotate(${tiltDeg}deg) scale(${(s.facing * s.squashX).toFixed(3)}, ${s.squashY.toFixed(3)})`;

    // Grounded dynamic shadow shrinks & softens with jump height
    const shScaleX = Math.max(0.36, 1 - s.y * 0.68) * s.squashX;
    const shScaleY = Math.max(0.45, 1 - s.y * 0.50);
    const shOpacity = Math.max(0.18, 0.85 - s.y * 0.72);
    shadowEl.style.left = `${leftPct}%`;
    shadowEl.style.transform = `translateX(-50%) scale(${shScaleX.toFixed(3)}, ${shScaleY.toFixed(3)})`;
    shadowEl.style.opacity = shOpacity.toFixed(2);

    renderDust(s.particles);

    const nearPillar = Math.abs(s.x) > 0.64;
    hud.textContent =
      `X ${s.x.toFixed(2)} · ${hero.getActionLabel()} · ${s.patrol ? "自动巡逻" : "手动操控"}` +
      (nearPillar ? " · 经过廊柱前方" : "") +
      (ex > 0.05 ? ` · 3D 展开 ${Math.round(ex * 100)}%` : "");

    view.rafId = requestAnimationFrame(frame);
  }

  return {
    setActive(on) {
      view.active = on;
      cancelAnimationFrame(view.rafId);
      if (on) {
        view.lastTs = 0;
        view.rafId = requestAnimationFrame(frame);
      }
    },
  };
}
