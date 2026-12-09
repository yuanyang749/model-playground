import { createProgram, createQuadVAO, createTextureFromImage, loadImage } from "./gl_utils.js";
import { createHeroController } from "./hero_controller.js";

const VS_SRC = `#version 300 es
in vec2 a_pos;
in vec2 a_uv;
out vec2 v_uv;
out vec2 v_ndc;

uniform vec2 u_offset;
uniform vec2 u_scale;
uniform float u_tilt;
uniform float u_pivotY;
uniform float u_aspect;

void main() {
  v_uv = a_uv;
  vec2 local = vec2(a_pos.x, a_pos.y - u_pivotY) * u_scale;
  if (abs(u_tilt) > 0.0001) {
    // Rotate in aspect-corrected isotropic space around foot pivot (clockwise for positive tilt)
    vec2 iso = vec2(local.x * u_aspect, local.y);
    float c = cos(-u_tilt);
    float s = sin(-u_tilt);
    iso = vec2(iso.x * c - iso.y * s, iso.x * s + iso.y * c);
    local = vec2(iso.x / u_aspect, iso.y);
  }
  vec2 p = local + u_offset + vec2(0.0, u_pivotY * u_scale.y);
  v_ndc = p;
  gl_Position = vec4(p, 0.0, 1.0);
}`;

const FS_SRC = `#version 300 es
precision highp float;

in vec2 v_uv;
in vec2 v_ndc;
out vec4 fragColor;

uniform sampler2D u_albedo;
uniform sampler2D u_normal;

uniform vec2 u_resolution;
uniform vec4 u_uvRect;
uniform float u_flipX;
uniform float u_tilt;
uniform float u_isBackground;

uniform vec2 u_lanternXY;
uniform vec2 u_cursorXY;
uniform float u_lanternPower;
uniform float u_cursorPower;
uniform float u_flicker;
uniform int u_darkMode;
uniform int u_clayMode;

vec3 pointLight(vec2 screenUV, vec3 N, vec3 V, vec2 lightUV, float lightZ, vec3 col, float power) {
  float aspect = u_resolution.x / max(u_resolution.y, 1.0);
  vec3 pos = vec3(screenUV.x * aspect, screenUV.y, 0.0);
  vec3 lpos = vec3(lightUV.x * aspect, lightUV.y, lightZ);
  vec3 Lvec = lpos - pos;
  float dist = length(Lvec);
  vec3 L = Lvec / max(dist, 0.0001);
  float atten = power / (1.0 + 5.8 * dist * dist);
  float diff = max(dot(N, L), 0.0);
  vec3 H = normalize(L + V);
  float spec = pow(max(dot(N, H), 0.0), 26.0) * 0.48;
  return col * (diff + spec) * atten;
}

void main() {
  vec2 localUV = v_uv;
  if (u_flipX < 0.0) {
    localUV.x = 1.0 - localUV.x;
  }
  vec2 texUV = u_uvRect.xy + localUV * u_uvRect.zw;

  vec4 alb = texture(u_albedo, texUV);
  if (alb.a < 0.02) discard;

  vec3 rawN = texture(u_normal, texUV).rgb;
  vec3 N = vec3(1.0 - 2.0 * rawN.r, 2.0 * rawN.g - 1.0, max(0.06, 2.0 * rawN.b - 1.0));
  if (u_flipX < 0.0) {
    N.x = -N.x;
  }
  if (abs(u_tilt) > 0.0001) {
    float c = cos(-u_tilt);
    float s = sin(-u_tilt);
    N.xy = vec2(N.x * c - N.y * s, N.x * s + N.y * c);
  }
  N = normalize(N);

  vec2 screenUV = v_ndc * 0.5 + 0.5;
  float aspect = u_resolution.x / max(u_resolution.y, 1.0);
  vec3 V = normalize(vec3(0.5 * aspect, 0.5, 1.1) - vec3(screenUV.x * aspect, screenUV.y, 0.0));

  vec3 lLantern = pointLight(
    screenUV, N, V,
    u_lanternXY,
    0.16,
    vec3(1.0, 0.62, 0.24) * u_flicker,
    u_lanternPower
  );
  vec3 lCursor = pointLight(
    screenUV, N, V,
    u_cursorXY,
    0.20,
    vec3(0.24, 0.88, 1.0),
    u_cursorPower
  );

  vec3 ambient = (u_darkMode == 1)
    ? (u_isBackground > 0.5 ? vec3(0.16, 0.20, 0.30) : vec3(0.06, 0.07, 0.11))
    : (u_isBackground > 0.5 ? vec3(0.56, 0.58, 0.65) : vec3(0.32, 0.34, 0.40));

  vec3 baseCol = (u_clayMode == 1) ? vec3(0.76, 0.78, 0.82) : alb.rgb;
  vec3 lit = baseCol * (ambient + lLantern + lCursor);
  lit = lit / (1.0 + max(lit - 1.0, 0.0) * 0.32);

  fragColor = vec4(clamp(lit, 0.0, 1.0), alb.a);
}`;

export async function initFusionMode() {
  const canvas = document.getElementById("m4-canvas");
  const stage = document.getElementById("m4-stage");
  const hud = document.getElementById("m4-hud");
  const darkBtn = document.getElementById("m4-dark-btn");
  const clayBtn = document.getElementById("m4-clay-btn");
  const patrolBtn = document.getElementById("m4-patrol-btn");
  const lanternSlider = document.getElementById("m4-lantern");
  const cursorSlider = document.getElementById("m4-cursor-light");
  const parallaxSlider = document.getElementById("m4-parallax");

  const gl = canvas.getContext("webgl2", { antialias: true, alpha: false });
  if (!gl) {
    hud.textContent = "当前浏览器不支持 WebGL2";
    return { setActive() {} };
  }

  const prog = createProgram(gl, VS_SRC, FS_SRC);
  const vao = createQuadVAO(gl, prog);

  const [l0, l1, l2, l3, sceneNorm, heroSheet, heroSheetNorm] = await Promise.all([
    loadImage("./assets/scene_layer_0.png"),
    loadImage("./assets/scene_layer_1.png"),
    loadImage("./assets/scene_layer_2.png"),
    loadImage("./assets/scene_layer_3.png"),
    loadImage("./assets/scene_normals.png"),
    loadImage("./assets/hero_sheet.png"),
    loadImage("./assets/hero_sheet_normals.png"),
  ]);

  const texLayers = [l0, l1, l2, l3].map((im) => createTextureFromImage(gl, im));
  const texSceneNorm = createTextureFromImage(gl, sceneNorm);
  const texHeroSheet = createTextureFromImage(gl, heroSheet);
  const texHeroSheetNorm = createTextureFromImage(gl, heroSheetNorm);

  const hero = createHeroController({
    xMin: -0.88,
    xMax: 0.88,
    maxSpeed: 0.58,
    patrolSpeedRatio: 0.74,
    soundGain: 0.075,
  });

  const view = {
    active: false,
    rafId: 0,
    lastTs: 0,
    darkMode: true,
    clayMode: false,
    cursorX: 0.65,
    cursorY: 0.56,
  };

  stage.addEventListener("pointermove", (e) => {
    const r = stage.getBoundingClientRect();
    view.cursorX = Math.max(0.02, Math.min(0.98, (e.clientX - r.left) / r.width));
    view.cursorY = Math.max(0.02, Math.min(0.98, 1.0 - (e.clientY - r.top) / r.height));
  });

  darkBtn.addEventListener("click", () => {
    view.darkMode = !view.darkMode;
    darkBtn.classList.toggle("active", view.darkMode);
  });

  clayBtn.addEventListener("click", () => {
    view.clayMode = !view.clayMode;
    clayBtn.classList.toggle("active", view.clayMode);
  });

  patrolBtn.addEventListener("click", () => {
    hero.setPatrol(!hero.state.patrol);
    patrolBtn.classList.toggle("active", hero.state.patrol);
  });

  function disablePatrolUI() {
    if (hero.state.patrol) hero.setPatrol(false);
    patrolBtn.classList.remove("active");
  }

  function bindHoldBtn(id, key) {
    const el = document.getElementById(id);
    el.addEventListener("pointerdown", () => {
      disablePatrolUI();
      hero.setKey(key, true);
    });
    const rel = () => hero.setKey(key, false);
    el.addEventListener("pointerup", rel);
    el.addEventListener("pointerleave", rel);
    el.addEventListener("pointercancel", rel);
  }
  bindHoldBtn("m4-left", "left");
  bindHoldBtn("m4-right", "right");
  document.getElementById("m4-jump").addEventListener("click", () => hero.jump());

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

  const u = {
    albedo: gl.getUniformLocation(prog, "u_albedo"),
    normal: gl.getUniformLocation(prog, "u_normal"),
    res: gl.getUniformLocation(prog, "u_resolution"),
    offset: gl.getUniformLocation(prog, "u_offset"),
    scale: gl.getUniformLocation(prog, "u_scale"),
    tilt: gl.getUniformLocation(prog, "u_tilt"),
    pivotY: gl.getUniformLocation(prog, "u_pivotY"),
    aspect: gl.getUniformLocation(prog, "u_aspect"),
    uvRect: gl.getUniformLocation(prog, "u_uvRect"),
    flipX: gl.getUniformLocation(prog, "u_flipX"),
    isBg: gl.getUniformLocation(prog, "u_isBackground"),
    lanternXY: gl.getUniformLocation(prog, "u_lanternXY"),
    cursorXY: gl.getUniformLocation(prog, "u_cursorXY"),
    lanternPower: gl.getUniformLocation(prog, "u_lanternPower"),
    cursorPower: gl.getUniformLocation(prog, "u_cursorPower"),
    flicker: gl.getUniformLocation(prog, "u_flicker"),
    darkMode: gl.getUniformLocation(prog, "u_darkMode"),
    clayMode: gl.getUniformLocation(prog, "u_clayMode"),
  };

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(2, Math.floor(stage.clientWidth * dpr));
    const h = Math.max(2, Math.floor(stage.clientHeight * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
  }

  function drawPass({
    texAlb,
    texNorm,
    offX,
    offY,
    scX,
    scY,
    flipX = 1.0,
    tilt = 0.0,
    pivotY = 0.0,
    uvRect = [0.0, 0.0, 1.0, 1.0],
    isBg = false,
  }) {
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texAlb);
    gl.uniform1i(u.albedo, 0);

    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, texNorm);
    gl.uniform1i(u.normal, 1);

    gl.uniform2f(u.offset, offX, offY);
    gl.uniform2f(u.scale, scX, scY);
    gl.uniform1f(u.tilt, tilt);
    gl.uniform1f(u.pivotY, pivotY);
    gl.uniform4f(u.uvRect, uvRect[0], uvRect[1], uvRect[2], uvRect[3]);
    gl.uniform1f(u.flipX, flipX);
    gl.uniform1f(u.isBg, isBg ? 1.0 : 0.0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  // Foot baseline in 512x512 cell is at y=468 (from top) -> local quad y = -1 + 2*(1 - 468/512) = -0.828
  const HERO_FOOT_PIVOT_Y = -0.828;

  function frame(ts) {
    if (!view.active) return;
    if (!view.lastTs) view.lastTs = ts;
    const dt = Math.min(0.05, (ts - view.lastTs) / 1000);
    view.lastTs = ts;

    const s = hero.update(dt);

    resize();
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0.02, 0.03, 0.06, 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    gl.useProgram(prog);
    gl.bindVertexArray(vao);

    const pMult = Number(parallaxSlider.value) / 100;
    const camShift = -s.x * 0.085 * pMult;
    const microBobNDC = s.grounded && s.animState === "run" ? Math.abs(Math.sin(s.runPhase)) * 0.010 : 0;

    // Hero quad anchored strictly by foot baseline onto the center of the carved stone walkway (y=87.5% at 1.10x -> NDC -0.825)
    const aspect = canvas.width / Math.max(1, canvas.height);
    const baseScaleY = 0.35;
    const heroScaleY = baseScaleY * s.squashY;
    const heroScaleX = (baseScaleY / aspect) * s.squashX;
    const heroNdcX = s.x * 0.72;
    const footBaseNdcY = -0.825 + s.y * 0.56 + microBobNDC;
    const heroNdcY = footBaseNdcY - HERO_FOOT_PIVOT_Y * heroScaleY;

    // Lantern light follows pose sway + facing direction
    const lanternUVX = (heroNdcX * 0.5 + 0.5) + s.facing * 0.054 + s.lanternDx;
    const lanternUVY = (heroNdcY * 0.5 + 0.5) + 0.032 + s.lanternDy;

    const tSec = ts * 0.001;
    const flicker = 0.92 + 0.08 * Math.sin(tSec * 14.0) * Math.cos(tSec * 7.3);

    gl.uniform2f(u.res, canvas.width, canvas.height);
    gl.uniform1f(u.aspect, aspect);
    gl.uniform2f(u.lanternXY, lanternUVX, lanternUVY);
    gl.uniform2f(u.cursorXY, view.cursorX, view.cursorY);
    gl.uniform1f(u.lanternPower, Number(lanternSlider.value) / 100);
    gl.uniform1f(u.cursorPower, Number(cursorSlider.value) / 100);
    gl.uniform1f(u.flicker, flicker);
    gl.uniform1i(u.darkMode, view.darkMode ? 1 : 0);
    gl.uniform1i(u.clayMode, view.clayMode ? 1 : 0);

    // True depth Z-order:
    // L0 (far chasm 0.15x) -> L1 (mid bridge 0.45x) -> L2 (stone floor 1.0x)
    // -> L3 (pillars rooted at back edge of stone floor 1.0x) -> Hero (walking on center of stone walkway)
    const layerScale = 1.10;
    drawPass({ texAlb: texLayers[0], texNorm: texSceneNorm, offX: camShift * 0.15, offY: 0, scX: layerScale, scY: layerScale, isBg: true });
    drawPass({ texAlb: texLayers[1], texNorm: texSceneNorm, offX: camShift * 0.45, offY: 0, scX: layerScale, scY: layerScale });
    drawPass({ texAlb: texLayers[2], texNorm: texSceneNorm, offX: camShift * 1.00, offY: 0, scX: layerScale, scY: layerScale });
    drawPass({ texAlb: texLayers[3], texNorm: texSceneNorm, offX: camShift * 1.00, offY: 0, scX: layerScale, scY: layerScale });

    // Pass 4: Current sprite frame from 4x2 sheet (UNPACK_FLIP_Y_WEBGL=true -> row 0 is top v=[0.5..1.0], row 1 is bottom v=[0..0.5])
    const padU = 0.0015;
    const padV = 0.0025;
    const u0 = s.col * 0.25 + padU;
    const v0 = (1 - s.row) * 0.5 + padV;
    const heroUvRect = [u0, v0, 0.25 - padU * 2, 0.5 - padV * 2];

    drawPass({
      texAlb: texHeroSheet,
      texNorm: texHeroSheetNorm,
      offX: heroNdcX,
      offY: heroNdcY,
      scX: heroScaleX,
      scY: heroScaleY,
      flipX: s.facing,
      tilt: s.tiltRad,
      pivotY: HERO_FOOT_PIVOT_Y,
      uvRect: heroUvRect,
      isBg: false,
    });

    const nearPillar = Math.abs(s.x) > 0.62;
    hud.textContent =
      `5-Pass WebGL2 · ${hero.getActionLabel()} · ${s.facing > 0 ? "朝右" : "朝左 (N.x 镜像)"}` +
      (nearPillar ? " · 廊柱浮雕受光中" : "");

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
