import { createProgram, createQuadVAO, createTextureFromImage, loadImage, syncRangeInput } from "./gl_utils.js";

const VS_SRC = `#version 300 es
in vec2 a_pos;
in vec2 a_uv;
out vec2 v_uv;
void main() {
  v_uv = a_uv;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}`;

const FS_SRC = `#version 300 es
precision highp float;

in vec2 v_uv;
out vec4 fragColor;

uniform sampler2D u_albedo;
uniform sampler2D u_normal;
uniform sampler2D u_depth;

uniform vec2 u_resolution;
uniform vec2 u_lightXY;
uniform float u_lightZ;
uniform vec3 u_lightColor;
uniform float u_intensity;
uniform float u_parallaxAmt;
uniform float u_splitX;
uniform int u_viewMode;
uniform int u_autoOrbit;
uniform float u_time;

float decodeDepth(vec3 c) {
  float mx = max(c.r, max(c.g, c.b));
  float mn = min(c.r, min(c.g, c.b));
  float d = mx - mn;
  if (mx < 0.08) return 0.0;
  if (mn > 0.85) return 1.0;
  float h = 0.0;
  if (d > 0.001) {
    if (mx == c.r) h = mod((c.g - c.b) / d, 6.0);
    else if (mx == c.g) h = (c.b - c.r) / d + 2.0;
    else h = (c.r - c.g) / d + 4.0;
    h /= 6.0;
    if (h < 0.0) h += 1.0;
  }
  // Map rainbow hue (0=near red -> 0.82=far magenta/pink) cleanly into [0,1]
  return clamp(h / 0.84, 0.0, 1.0);
}

vec3 computePointLight(vec3 pos, vec3 N, vec3 V, vec3 lightPos, vec3 lightCol, float intensity, float specPow) {
  vec3 Lvec = lightPos - pos;
  float dist = length(Lvec);
  vec3 L = Lvec / max(dist, 0.0001);
  float atten = intensity / (1.0 + 3.2 * dist * dist);
  float diff = max(dot(N, L), 0.0);
  vec3 H = normalize(L + V);
  float spec = pow(max(dot(N, H), 0.0), specPow) * 0.42;
  return lightCol * (diff + spec) * atten;
}

void main() {
  float depthSample = decodeDepth(texture(u_depth, v_uv).rgb);
  vec2 mouseOffset = (u_lightXY - 0.5) * 2.0;
  vec2 uv = clamp(v_uv + mouseOffset * (0.42 - depthSample) * (u_parallaxAmt * 0.032), 0.002, 0.998);

  vec3 albedo = texture(u_albedo, uv).rgb;
  vec3 rawN = texture(u_normal, uv).rgb;
  float depth = decodeDepth(texture(u_depth, uv).rgb);

  // Official Nano Banana 3 normal encoding: R=(1-nx)/2, G=(1+ny)/2, B=(1+nz)/2
  vec3 N = normalize(vec3(1.0 - 2.0 * rawN.r, 2.0 * rawN.g - 1.0, max(0.06, 2.0 * rawN.b - 1.0)));

  float aspect = u_resolution.x / max(u_resolution.y, 1.0);
  vec3 fragPos = vec3(uv.x * aspect, uv.y, (1.0 - depth) * 0.14);
  vec3 V = normalize(vec3(0.5 * aspect, 0.5, 1.1) - fragPos);

  vec3 primaryLightPos = vec3(u_lightXY.x * aspect, u_lightXY.y, u_lightZ);
  vec3 litAccum = computePointLight(fragPos, N, V, primaryLightPos, u_lightColor, u_intensity, 28.0);

  if (u_autoOrbit == 1) {
    vec2 orbitXY = vec2(0.5 + 0.34 * cos(u_time * 1.1), 0.48 + 0.22 * sin(u_time * 1.6));
    vec3 secPos = vec3(orbitXY.x * aspect, orbitXY.y, u_lightZ * 0.9);
    litAccum += computePointLight(fragPos, N, V, secPos, vec3(0.22, 0.86, 1.0), u_intensity * 0.78, 32.0);
  }

  // Subtle rim + ambient fill + distance fog
  vec3 ambient = vec3(0.11, 0.13, 0.18);
  vec3 litColor = albedo * (ambient + litAccum);
  litColor = mix(litColor, vec3(0.08, 0.13, 0.24), smoothstep(0.55, 1.0, depth) * 0.22);

  vec3 clayColor = vec3(0.76, 0.78, 0.82) * (vec3(0.16) + litAccum * 0.95);

  vec3 rightOut = litColor;
  if (u_viewMode == 1) rightOut = clayColor;
  else if (u_viewMode == 2) rightOut = rawN;
  else if (u_viewMode == 3) rightOut = texture(u_depth, uv).rgb;
  else if (u_viewMode == 4) rightOut = albedo;

  // Split compare: left of u_splitX shows original albedo
  vec3 finalCol = (v_uv.x < u_splitX) ? albedo : rightOut;
  // Tone-map gentle highlights
  finalCol = finalCol / (1.0 + max(finalCol - 1.0, 0.0) * 0.35);
  fragColor = vec4(clamp(finalCol, 0.0, 1.0), 1.0);
}`;

const LIGHT_COLORS = {
  torch: [1.0, 0.62, 0.24],
  cyan: [0.22, 0.88, 1.0],
  violet: [0.78, 0.42, 1.0],
};

export async function initLightingMode() {
  const canvas = document.getElementById("m1-canvas");
  const stage = document.getElementById("m1-stage");
  const splitHandle = document.getElementById("m1-split-handle");
  const splitSlider = document.getElementById("m1-split");
  const zSlider = document.getElementById("m1-lightz");
  const intensitySlider = document.getElementById("m1-intensity");
  const parallaxSlider = document.getElementById("m1-parallax");
  const orbitBtn = document.getElementById("m1-auto-orbit");
  const hud = document.getElementById("m1-hud-stats");

  const gl = canvas.getContext("webgl2", { antialias: true, alpha: false });
  if (!gl) {
    hud.textContent = "当前浏览器不支持 WebGL2";
    return { setActive() {} };
  }

  const prog = createProgram(gl, VS_SRC, FS_SRC);
  const vao = createQuadVAO(gl, prog);

  const [imgAlbedo, imgNorm, imgDepth] = await Promise.all([
    loadImage("./assets/scene_base.png"),
    loadImage("./assets/scene_normals.png"),
    loadImage("./assets/scene_depth.png"),
  ]);

  const texAlbedo = createTextureFromImage(gl, imgAlbedo);
  const texNorm = createTextureFromImage(gl, imgNorm);
  const texDepth = createTextureFromImage(gl, imgDepth);

  const state = {
    active: false,
    rafId: 0,
    lightX: 0.52,
    lightY: 0.46,
    lightColorKey: "torch",
    viewMode: 0,
    autoOrbit: false,
    draggingSplit: false,
    splitX: 0.1,
  };

  function setSplit(frac) {
    state.splitX = Math.max(0, Math.min(1, frac));
    splitHandle.style.left = `${(state.splitX * 100).toFixed(1)}%`;
    splitSlider.value = String(Math.round(state.splitX * 100));
    syncRangeInput(splitSlider);
  }

  stage.addEventListener("pointermove", (e) => {
    const rect = stage.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = 1.0 - (e.clientY - rect.top) / rect.height;
    if (state.draggingSplit) {
      setSplit(nx);
      return;
    }
    state.lightX = Math.max(0.02, Math.min(0.98, nx));
    state.lightY = Math.max(0.02, Math.min(0.98, ny));
  });

  splitHandle.addEventListener("pointerdown", (e) => {
    e.stopPropagation();
    state.draggingSplit = true;
    splitHandle.setPointerCapture(e.pointerId);
  });
  window.addEventListener("pointerup", () => {
    state.draggingSplit = false;
  });

  splitSlider.addEventListener("input", () => setSplit(Number(splitSlider.value) / 100));

  document.querySelectorAll("#m1-view-modes .chip").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("#m1-view-modes .chip").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      state.viewMode = Number(btn.dataset.view);
    });
  });

  document.querySelectorAll("[data-m1-color]").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("[data-m1-color]").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      state.lightColorKey = btn.dataset.m1Color;
    });
  });

  orbitBtn.addEventListener("click", () => {
    state.autoOrbit = !state.autoOrbit;
    orbitBtn.classList.toggle("active", state.autoOrbit);
  });

  const uLoc = {
    albedo: gl.getUniformLocation(prog, "u_albedo"),
    normal: gl.getUniformLocation(prog, "u_normal"),
    depth: gl.getUniformLocation(prog, "u_depth"),
    res: gl.getUniformLocation(prog, "u_resolution"),
    lightXY: gl.getUniformLocation(prog, "u_lightXY"),
    lightZ: gl.getUniformLocation(prog, "u_lightZ"),
    lightColor: gl.getUniformLocation(prog, "u_lightColor"),
    intensity: gl.getUniformLocation(prog, "u_intensity"),
    parallax: gl.getUniformLocation(prog, "u_parallaxAmt"),
    splitX: gl.getUniformLocation(prog, "u_splitX"),
    viewMode: gl.getUniformLocation(prog, "u_viewMode"),
    autoOrbit: gl.getUniformLocation(prog, "u_autoOrbit"),
    time: gl.getUniformLocation(prog, "u_time"),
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

  function frame(nowMs) {
    if (!state.active) return;
    resize();
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.useProgram(prog);
    gl.bindVertexArray(vao);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texAlbedo);
    gl.uniform1i(uLoc.albedo, 0);

    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, texNorm);
    gl.uniform1i(uLoc.normal, 1);

    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, texDepth);
    gl.uniform1i(uLoc.depth, 2);

    const col = LIGHT_COLORS[state.lightColorKey];
    gl.uniform2f(uLoc.res, canvas.width, canvas.height);
    gl.uniform2f(uLoc.lightXY, state.lightX, state.lightY);
    gl.uniform1f(uLoc.lightZ, Number(zSlider.value) / 100);
    gl.uniform3f(uLoc.lightColor, col[0], col[1], col[2]);
    gl.uniform1f(uLoc.intensity, Number(intensitySlider.value) / 100);
    gl.uniform1f(uLoc.parallax, Number(parallaxSlider.value) / 100);
    gl.uniform1f(uLoc.splitX, state.splitX);
    gl.uniform1i(uLoc.viewMode, state.viewMode);
    gl.uniform1i(uLoc.autoOrbit, state.autoOrbit ? 1 : 0);
    gl.uniform1f(uLoc.time, nowMs * 0.001);

    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    state.rafId = requestAnimationFrame(frame);
  }

  return {
    setActive(on) {
      state.active = on;
      cancelAnimationFrame(state.rafId);
      if (on) state.rafId = requestAnimationFrame(frame);
    },
  };
}
