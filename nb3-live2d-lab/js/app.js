import { buildLayeredPsdBlob } from "./psd_exporter.js";

const state = {
  manifest: null,
  charId: "char_a",
  charData: null,
  characterRequest: 0,
  loadingCharacter: false,
  exportingPsd: false,
  viewMode: "live", // live | explode | matrix | compare
  explodeVal: 0,    // [0..1]
  explodeGroup: "all", // all | face | arms | base
  hoveredLayerIdx: -1,

  // Motion toggles
  lookEnabled: true,
  blinkEnabled: true,
  swayEnabled: true,
  motionAmp: 1.0,

  // Live animation physics
  targetMouseX: 0,
  targetMouseY: 0,
  lookX: 0,
  lookY: 0,
  prevLookX: 0,
  pendulumAngle: 0,
  pendulumVel: 0,

  // Blink & ear twitch
  blinkTimer: 2.2,
  blinkProgress: 0, // 0=open, 1=closed
  blinkActive: false,
  earTwitch: 0,

  // Compare split
  splitFrac: 0.5,
  draggingSplit: false,

  // Auto peel demo
  peeling: false,
  peelTimerId: 0,

  // Mounted planes & loaded HTMLImageElement cache per character
  planes: [], // bottom-to-top [{ meta, planeEl, imgEl, visible }]
  imageCache: new Map(), // url -> Promise<HTMLImageElement>
  lastTs: 0,
};

const dom = {
  charTablist: document.getElementById("char-tablist"),
  headerMetrics: document.getElementById("header-metrics"),
  vpCharBadge: document.getElementById("vp-char-badge"),
  vpCharTitle: document.getElementById("vp-char-title"),
  viewSwitcher: document.getElementById("view-switcher"),
  viewportBody: document.getElementById("viewport-body"),
  portraitWrap: document.getElementById("portrait-stage-wrap"),
  explodeToolbar: document.getElementById("explode-toolbar"),
  rigViewport: document.getElementById("rig-viewport"),
  rigWorld: document.getElementById("rig-world"),
  compareOverlay: document.getElementById("compare-overlay"),
  compareOrigClip: document.getElementById("compare-orig-clip"),
  compareOrigImg: document.getElementById("compare-orig-img"),
  compareSplitHandle: document.getElementById("compare-split-handle"),
  metricMatch: document.getElementById("metric-match"),
  metricMae: document.getElementById("metric-mae"),
  metricTime: document.getElementById("metric-time"),
  metricVisible: document.getElementById("metric-visible"),
  stageHint: document.getElementById("stage-hint"),
  matrixView: document.getElementById("matrix-view"),
  matrixTitle: document.getElementById("matrix-title"),
  matrixBadge: document.getElementById("matrix-badge"),
  matrixGrid: document.getElementById("matrix-grid"),
  btnOuterwear: document.getElementById("btn-outerwear"),
  btnPeel: document.getElementById("btn-peel"),
  btnBlink: document.getElementById("btn-blink"),
  btnExportPsd: document.getElementById("btn-export-psd"),
  toggleLook: document.getElementById("toggle-look"),
  toggleBlink: document.getElementById("toggle-blink"),
  toggleSway: document.getElementById("toggle-sway"),
  sliderMotion: document.getElementById("slider-motion"),
  sliderExplode: document.getElementById("slider-explode"),
  layersCount: document.getElementById("layers-count"),
  layersList: document.getElementById("layers-list"),
  btnAllOn: document.getElementById("btn-all-on"),
  btnOnlyBody: document.getElementById("btn-only-body"),
  btnOnlyBg: document.getElementById("btn-only-bg"),
};

const exportButtonLabel = dom.btnExportPsd.textContent;
const characterLoadError = "角色图层加载失败，请点击角色标签重试。";
let stageHintBeforeError = "";
let exportFeedbackTimer;

function syncExportButton() {
  dom.btnExportPsd.disabled = state.loadingCharacter || state.exportingPsd || !state.planes.length;
  if (!state.exportingPsd) {
    dom.btnExportPsd.textContent = state.loadingCharacter ? "正在加载角色图层..." : exportButtonLabel;
  }
}

function syncRange(input) {
  const min = input.min || "0";
  const max = input.max || "100";
  input.style.setProperty("--attr-min", min);
  input.style.setProperty("--attr-max", max);
  input.style.setProperty("--control-value", input.value);
  const out = document.querySelector(`output.slider-val[for="${input.id}"]`);
  if (out) {
    out.textContent = `${input.value}${out.dataset.unit || ""}`;
  }
}

function loadImgCached(url) {
  if (!state.imageCache.has(url)) {
    state.imageCache.set(
      url,
      new Promise((resolve, reject) => {
        const im = new Image();
        im.onload = () => resolve(im);
        im.onerror = () => {
          state.imageCache.delete(url);
          reject(new Error(`Failed to load ${url}`));
        };
        im.src = url;
      })
    );
  }
  return state.imageCache.get(url);
}

function stopPeel() {
  state.peeling = false;
  clearTimeout(state.peelTimerId);
  dom.btnPeel.classList.remove("active");
  dom.btnPeel.textContent = "自动剥洋葱拆解";
  dom.layersList.querySelectorAll(".layer-row.is-peeling").forEach((el) => el.classList.remove("is-peeling"));
}

function updateVisibilityCounters() {
  const total = state.planes.length;
  const visible = state.planes.filter((p) => p.visible).length;
  dom.layersCount.textContent = `${visible} / ${total}`;
  dom.metricVisible.textContent = `${visible} / ${total}`;

  // Sync outerwear quick toggle button state
  if (state.charData && state.planes[state.charData.outerwearIndex]) {
    const outOn = state.planes[state.charData.outerwearIndex].visible;
    dom.btnOuterwear.classList.toggle("active", !outOn);
    dom.btnOuterwear.textContent = outOn ? state.charData.outerwearLabel : "穿回外套";
  }
}

function setLayerVisible(idx, on) {
  const p = state.planes[idx];
  if (!p) return;
  p.visible = Boolean(on);
  p.planeEl.classList.toggle("is-hidden", !p.visible);
  if (p.rowEl) {
    p.rowEl.classList.toggle("is-off", !p.visible);
    const pill = p.rowEl.querySelector(".lr-pill");
    if (pill) pill.textContent = p.visible ? "ON" : "OFF";
  }
  if (p.matrixEl) {
    p.matrixEl.classList.toggle("is-hidden", !p.visible);
  }
  updateVisibilityCounters();
}

function layerInGroup(idx, group) {
  if (group === "all") return true;
  if (group === "face") return idx >= 8;       // L09..L14 eyes, brows, mouth, bangs, accessories
  if (group === "arms") return idx >= 4 && idx <= 6; // L05..L07 arms + jacket
  if (group === "base") return idx <= 2;       // L01..L03 bg, back hair, base body
  return true;
}

function refreshHighlightClasses() {
  const hasHover = state.hoveredLayerIdx >= 0;
  const hasGroup = state.viewMode === "explode" && state.explodeGroup !== "all";
  state.planes.forEach((p, idx) => {
    let highlight = false;
    let dim = false;
    if (hasHover) {
      highlight = idx === state.hoveredLayerIdx;
      dim = !highlight;
    } else if (hasGroup) {
      highlight = layerInGroup(idx, state.explodeGroup);
      dim = !highlight;
    }
    p.planeEl.classList.toggle("is-highlight", highlight);
    p.planeEl.classList.toggle("is-dim", dim);
  });
}

function setViewMode(mode) {
  state.viewMode = mode;
  dom.viewSwitcher.querySelectorAll(".v-tab").forEach((b) => {
    b.classList.toggle("active", b.dataset.view === mode);
  });

  const isMatrix = mode === "matrix";
  const isExplode = mode === "explode";
  const isCompare = mode === "compare";

  dom.portraitWrap.hidden = isMatrix;
  dom.matrixView.hidden = !isMatrix;
  dom.explodeToolbar.hidden = !isExplode;
  dom.compareOverlay.hidden = !isCompare;

  if (isExplode) {
    if (state.explodeVal < 0.2) {
      state.explodeVal = 1;
      dom.sliderExplode.value = "100";
      syncRange(dom.sliderExplode);
    }
    dom.stageHint.textContent = "3D 14 层玻璃展开态：移动鼠标环绕视角 · 上方快捷分组高亮 · 悬停右侧图层可抽屉前探";
  } else {
    state.explodeVal = 0;
    dom.sliderExplode.value = "0";
    syncRange(dom.sliderExplode);
    state.explodeGroup = "all";
    dom.explodeToolbar.querySelectorAll(".grp-btn").forEach((b) => b.classList.toggle("active", b.dataset.group === "all"));

    if (isCompare) {
      // Ensure all 14 layers are ON for accurate original vs composite split comparison
      stopPeel();
      state.planes.forEach((_, i) => setLayerVisible(i, true));
      dom.stageHint.textContent = "左右拖动中线对比：左侧原画 1 张图 vs 右侧 14 张透明 PNG 实时叠加";
    } else if (mode === "live") {
      dom.stageHint.textContent = "移动鼠标驱动 2.5D 转头凝视与挂件物理摇曳 · 右侧可逐层关灯验真或一键脱外套";
    }
  }

  dom.rigViewport.classList.toggle("is-exploded", state.explodeVal > 0.04);
  refreshHighlightClasses();
}

function setSplit(frac) {
  state.splitFrac = Math.max(0.02, Math.min(0.98, frac));
  const pct = (state.splitFrac * 100).toFixed(1);
  dom.compareSplitHandle.style.left = `${pct}%`;
  dom.compareOrigClip.style.clipPath = `inset(0 ${(100 - state.splitFrac * 100).toFixed(1)}% 0 0)`;
}

function startPeelDemo() {
  if (state.peeling) {
    stopPeel();
    return;
  }
  if (state.viewMode === "matrix" || state.viewMode === "compare") {
    setViewMode("live");
  }
  state.peeling = true;
  dom.btnPeel.classList.add("active");
  dom.btnPeel.textContent = "停止剥洋葱演示";

  // Reset all layers visible first
  state.planes.forEach((_, i) => setLayerVisible(i, true));

  const n = state.planes.length;
  // Sequence: peel off from top (n-1) down to 1 (leaving background L01 visible), pause, then rebuild back up!
  const steps = [];
  for (let i = n - 1; i >= 1; i--) steps.push({ idx: i, on: false, delay: 290 });
  steps.push({ idx: -1, on: true, delay: 750 }); // pause on clean empty background!
  for (let i = 1; i < n; i++) steps.push({ idx: i, on: true, delay: 170 });

  let cursor = 0;
  function nextStep() {
    if (!state.peeling) return;
    dom.layersList.querySelectorAll(".layer-row.is-peeling").forEach((el) => el.classList.remove("is-peeling"));
    if (cursor >= steps.length) {
      stopPeel();
      return;
    }
    const st = steps[cursor++];
    if (st.idx >= 0) {
      setLayerVisible(st.idx, st.on);
      const row = state.planes[st.idx]?.rowEl;
      if (row) {
        row.classList.add("is-peeling");
        row.scrollIntoView({ block: "nearest", behavior: "smooth" });
      }
    }
    state.peelTimerId = setTimeout(nextStep, st.delay);
  }
  nextStep();
}

async function selectCharacter(charId) {
  if (!state.manifest) return;
  const charData = state.manifest.characters.find((c) => c.id === charId) || state.manifest.characters[0];
  const request = ++state.characterRequest;
  state.loadingCharacter = true;
  syncExportButton();

  let loadedImgs;
  try {
    loadedImgs = await Promise.all(charData.layers.map((l) => loadImgCached(l.file)));
  } catch (err) {
    if (request !== state.characterRequest) return;
    console.error(err);
    if (dom.stageHint.textContent !== characterLoadError) {
      stageHintBeforeError = dom.stageHint.textContent;
      dom.stageHint.textContent = characterLoadError;
    }
    state.loadingCharacter = false;
    syncExportButton();
    return;
  }
  if (request !== state.characterRequest) return;
  if (dom.stageHint.textContent === characterLoadError) {
    dom.stageHint.textContent = stageHintBeforeError;
  }

  // Only the latest loaded request can replace the selected character and its planes.
  stopPeel();
  state.charId = charData.id;
  state.charData = charData;
  state.hoveredLayerIdx = -1;

  // Update header tabs & metadata
  dom.charTablist.querySelectorAll('[role="tab"]').forEach((t) => {
    t.setAttribute("aria-selected", String(t.dataset.char === charData.id));
  });
  dom.headerMetrics.textContent = `${charData.layers.length} 层 · ${charData.matchPct.toFixed(1)}% 一致 (MAE ${charData.mae.toFixed(2)})`;
  dom.vpCharBadge.textContent = `1-Shot ${charData.layers.length} Layers`;
  dom.vpCharTitle.textContent = `${charData.name} · ${charData.title}`;
  dom.metricMatch.textContent = `${charData.matchPct.toFixed(1)}%`;
  dom.metricMae.textContent = `${charData.mae.toFixed(2)} / 255`;
  dom.metricTime.textContent = `${charData.decomposeSec.toFixed(1)}s`;
  dom.matrixTitle.textContent = `${charData.name} · 全部 ${charData.layers.length} 层独立透明 PNG（RGBA ${charData.width}×${charData.height}）`;
  dom.matrixBadge.textContent = `${charData.layers.length} / ${charData.layers.length} LAYERS`;
  dom.compareOrigImg.src = charData.baseFile;

  // Rebuild 14 stacked planes (bottom to top), right layer rows (top to bottom), and 7x2 matrix cards
  dom.rigWorld.replaceChildren();
  dom.layersList.replaceChildren();
  dom.matrixGrid.replaceChildren();
  state.planes = [];

  const backHairLayer = charData.layers.find((l) => l.role === "hair_back");
  const crownPivotY = backHairLayer ? backHairLayer.anchor[1] : 17.5;

  charData.layers.forEach((meta, idx) => {
    const planeEl = document.createElement("div");
    planeEl.className = "l2d-plane";
    planeEl.dataset.index = String(idx);

    const imgEl = document.createElement("img");
    imgEl.src = meta.file;
    imgEl.alt = meta.label;
    imgEl.draggable = false;
    // Lock crown-root pivot dynamically to this character's back-hair crown so hair & ears stay seamlessly seated
    const pivot = (meta.role === "hair_front" || meta.role === "acc_head")
      ? [meta.anchor[0], crownPivotY]
      : meta.anchor;
    imgEl.style.transformOrigin = `${pivot[0]}% ${pivot[1]}%`;

    const tagEl = document.createElement("span");
    tagEl.className = "l2d-plane-tag";
    tagEl.textContent = `L${String(idx + 1).padStart(2, "0")} · ${meta.label}`;

    planeEl.append(imgEl, tagEl);
    dom.rigWorld.appendChild(planeEl);

    // Matrix card (bottom-to-top or top-to-bottom? Top-to-bottom matches artist convention L14->L01 or L01->L14; let's keep L01..L14 crisp!)
    const mCard = document.createElement("button");
    mCard.type = "button";
    mCard.className = "matrix-card";
    mCard.title = `点击在实时视口中单独聚焦 ${meta.label}`;
    const thumb = document.createElement("div");
    thumb.className = `matrix-thumb${(meta.lightPreview || meta.role === "neck") ? " light-checker" : ""}`;
    const mImg = document.createElement("img");
    mImg.src = meta.file;
    mImg.alt = meta.label;
    mImg.loading = "lazy";
    thumb.appendChild(mImg);
    const mMeta = document.createElement("div");
    mMeta.className = "matrix-meta";
    mMeta.innerHTML = `<div class="matrix-code"><span>L${String(idx + 1).padStart(2, "0")}</span><span>${meta.transparentPct}% α</span></div><div class="matrix-name">${meta.label}</div>`;
    mCard.append(thumb, mMeta);
    mCard.addEventListener("click", () => {
      setViewMode("explode");
      state.hoveredLayerIdx = idx;
      refreshHighlightClasses();
      setTimeout(() => {
        if (state.hoveredLayerIdx === idx) {
          state.hoveredLayerIdx = -1;
          refreshHighlightClasses();
        }
      }, 2200);
    });
    dom.matrixGrid.appendChild(mCard);

    state.planes.push({
      meta,
      planeEl,
      imgEl,
      imgObj: loadedImgs[idx],
      matrixEl: mCard,
      rowEl: null,
      visible: true,
    });
  });

  // Build right inspector layer list from TOP (L14) down to BOTTOM (L01), just like Photoshop / Live2D!
  for (let idx = state.planes.length - 1; idx >= 0; idx--) {
    const p = state.planes[idx];
    const row = document.createElement("button");
    row.type = "button";
    row.className = "layer-row";
    row.innerHTML =
      `<span class="lr-left"><span class="lr-idx">${String(idx + 1).padStart(2, "0")}</span><span class="lr-name">${p.meta.label}</span></span>` +
      `<span class="lr-pill">ON</span>`;

    row.addEventListener("click", () => {
      stopPeel();
      setLayerVisible(idx, !p.visible);
    });
    row.addEventListener("pointerenter", () => {
      state.hoveredLayerIdx = idx;
      refreshHighlightClasses();
    });
    row.addEventListener("pointerleave", () => {
      state.hoveredLayerIdx = -1;
      refreshHighlightClasses();
    });
    p.rowEl = row;
    dom.layersList.appendChild(row);
  }

  updateVisibilityCounters();
  refreshHighlightClasses();
  history.replaceState(null, "", `#${charData.id}`);
  state.loadingCharacter = false;
  syncExportButton();
}

function triggerManualBlink() {
  state.blinkActive = true;
  state.blinkProgress = 0;
  state.earTwitch = 1.0;
}

async function exportCurrentPsd() {
  if (state.loadingCharacter || state.exportingPsd || !state.charData || !state.planes.length) return;
  // Capture metadata and layers together before yielding to paint the busy state.
  const { id, width, height } = state.charData;
  const psdLayers = state.planes.map((p) => ({
    name: p.meta.code,
    img: p.imgObj,
    visible: p.visible,
  }));
  clearTimeout(exportFeedbackTimer);
  state.exportingPsd = true;
  syncExportButton();
  dom.btnExportPsd.textContent = "正在封装 PSD...";
  let feedback;
  try {
    await new Promise((r) => setTimeout(r, 30));
    const blob = buildLayeredPsdBlob(psdLayers, width, height);
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${id}_${psdLayers.length}layers_live2d.psd`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    feedback = `已导出 (${(blob.size / (1024 * 1024)).toFixed(1)} MB)`;
  } catch (err) {
    console.error(err);
    feedback = "导出失败";
  } finally {
    state.exportingPsd = false;
    syncExportButton();
    if (!state.loadingCharacter) {
      dom.btnExportPsd.textContent = feedback;
      exportFeedbackTimer = setTimeout(syncExportButton, 2200);
    }
  }
}

function animate(ts) {
  if (!state.lastTs) state.lastTs = ts;
  const dt = Math.min(0.05, (ts - state.lastTs) / 1000);
  state.lastTs = ts;
  const t = ts * 0.001;

  // Smooth look interpolation
  const tgtX = state.lookEnabled ? state.targetMouseX : 0;
  const tgtY = state.lookEnabled ? state.targetMouseY : 0;
  state.prevLookX = state.lookX;
  state.lookX += (tgtX - state.lookX) * Math.min(1, dt * 6.5);
  state.lookY += (tgtY - state.lookY) * Math.min(1, dt * 6.5);
  const lookVx = (state.lookX - state.prevLookX) / Math.max(0.008, dt);

  // Damped pendulum physics for waist charm (banana / cat / jade tassel)
  const swayOn = state.swayEnabled && state.viewMode !== "compare";
  const amp = state.viewMode === "compare" ? 0 : state.motionAmp;
  const breath = Math.sin(t * 2.1);
  const hairWave = Math.sin(t * 1.85);
  const hairWave2 = Math.sin(t * 2.35 - 0.8);

  const pendForce = -18.0 * state.pendulumAngle - 3.6 * state.pendulumVel - lookVx * 3.8 + Math.sin(t * 1.9 - 0.6) * 14.0;
  state.pendulumVel += pendForce * dt;
  state.pendulumAngle = Math.max(-14, Math.min(14, state.pendulumAngle + state.pendulumVel * dt));

  // Blink state machine
  if (state.blinkEnabled && state.viewMode !== "compare") {
    if (!state.blinkActive) {
      state.blinkTimer -= dt;
      if (state.blinkTimer <= 0) {
        state.blinkActive = true;
        state.blinkProgress = 0;
        state.blinkTimer = 2.6 + Math.random() * 2.4;
      }
    }
  }
  let blinkClose = 0;
  if (state.blinkActive) {
    state.blinkProgress += dt * 7.2; // crisp ~0.27s natural blink
    if (state.blinkProgress >= 2.0) {
      state.blinkActive = false;
      state.blinkProgress = 0;
    } else {
      blinkClose = state.blinkProgress <= 1.0 ? state.blinkProgress : 2.0 - state.blinkProgress;
      blinkClose = blinkClose * blinkClose * (3 - 2 * blinkClose); // smoothstep
    }
  }

  // Ear / hair accessory twitch decay
  state.earTwitch = Math.max(0, state.earTwitch - dt * 2.8);
  const twitchOsc = state.earTwitch > 0 ? Math.sin(state.earTwitch * Math.PI * 3) * state.earTwitch * 4.5 : 0;

  // Rig 3D world rotation
  const ex = state.explodeVal;
  if (ex > 0.01) {
    const rotY = -30 * ex + state.lookX * 22;
    const rotX = 9 * ex - state.lookY * 14;
    const sc = 1 - 0.14 * ex;
    dom.rigWorld.style.transform = `rotateY(${rotY.toFixed(2)}deg) rotateX(${rotX.toFixed(2)}deg) scale(${sc.toFixed(3)})`;
  } else {
    dom.rigWorld.style.transform = "none";
  }

  // Update each of the 14 transparent PNG planes
  const count = state.planes.length;
  const maxSpanZ = 300;
  const stepZ = count > 1 ? maxSpanZ / (count - 1) : 0;

  for (let i = 0; i < count; i++) {
    const p = state.planes[i];
    const role = p.meta.role;

    // Z-plane offset in 3D exploded mode (+ drawer pull-out on hover)
    let zPx = 0;
    if (ex > 0.01) {
      zPx = (i * stepZ - maxSpanZ * 0.45) * ex;
      if (state.hoveredLayerIdx === i) zPx += 22;
    }
    p.planeEl.style.transform = zPx !== 0 ? `translateZ(${zPx.toFixed(1)}px)` : "";

    // Procedural Live2D-like bone transform per semantic role
    if (amp <= 0.001) {
      p.imgEl.style.transform = "";
      continue;
    }

    const lx = state.lookX * amp;
    const ly = state.lookY * amp;
    const sw = swayOn ? amp : 0;

    // Shared rigid body & head baselines so facial proportions never stretch and hair stays seated
    const bodyTx = lx * 1.2;
    const bodyTy = -breath * 1.4 * sw;
    const faceTx = bodyTx + lx * 2.0;
    const faceTy = bodyTy + ly * 1.1;

    let tx = 0, ty = 0, rot = 0, sx = 1, sy = 1;

    switch (role) {
      case "bg":
        tx = -lx * 3.0;
        ty = -ly * 1.5;
        sx = 1.025;
        sy = 1.025;
        break;
      case "hair_back":
        tx = bodyTx - lx * 0.55;
        ty = bodyTy - ly * 0.3;
        rot = (-lx * 0.45) + hairWave * 1.25 * sw;
        break;
      case "body":
        tx = bodyTx;
        ty = bodyTy;
        break;
      case "neck":
        tx = bodyTx + lx * 0.3;
        ty = bodyTy;
        break;
      case "arm_l":
        tx = bodyTx;
        ty = bodyTy;
        rot = breath * 0.55 * sw;
        break;
      case "arm_r":
        tx = bodyTx;
        ty = bodyTy;
        rot = -breath * 0.55 * sw;
        break;
      case "outerwear":
        tx = bodyTx + lx * 0.4;
        ty = bodyTy - breath * 0.2 * sw;
        break;
      case "charm":
        tx = bodyTx + lx * 0.35;
        ty = bodyTy;
        rot = swayOn ? state.pendulumAngle * 0.72 * amp : 0;
        break;
      case "eye_l":
      case "eye_r":
        tx = faceTx;
        ty = faceTy;
        sy = 1 - blinkClose * 0.92;
        break;
      case "brow":
        tx = faceTx;
        ty = faceTy + blinkClose * 1.1;
        break;
      case "mouth":
        tx = faceTx;
        ty = faceTy;
        break;
      case "hair_front":
        tx = bodyTx + lx * 1.35;
        ty = bodyTy + ly * 0.75;
        rot = lx * 0.35 + hairWave2 * 0.75 * sw;
        break;
      case "acc_head":
        tx = bodyTx + lx * 0.55;
        ty = bodyTy + ly * 0.35;
        rot = lx * 0.2 + hairWave * 0.85 * sw + twitchOsc * 0.55;
        break;
      default:
        tx = bodyTx;
        ty = bodyTy;
    }

    p.imgEl.style.transform =
      `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0) rotate(${rot.toFixed(2)}deg) scale(${sx.toFixed(4)}, ${sy.toFixed(4)})`;
  }

  requestAnimationFrame(animate);
}

function bindEvents() {
  // Character switcher tabs
  dom.charTablist.querySelectorAll('[role="tab"]').forEach((tab) => {
    tab.addEventListener("click", () => selectCharacter(tab.dataset.char));
  });

  // View mode switcher
  dom.viewSwitcher.querySelectorAll(".v-tab").forEach((btn) => {
    btn.addEventListener("click", () => setViewMode(btn.dataset.view));
  });

  // 3D explode group highlight buttons
  dom.explodeToolbar.querySelectorAll(".grp-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.explodeGroup = btn.dataset.group;
      dom.explodeToolbar.querySelectorAll(".grp-btn").forEach((b) => b.classList.toggle("active", b === btn));
      refreshHighlightClasses();
    });
  });

  // Pointer look tracking across viewport
  dom.viewportBody.addEventListener("pointermove", (e) => {
    const r = dom.viewportBody.getBoundingClientRect();
    if (state.draggingSplit && state.viewMode === "compare") {
      const cr = dom.compareOverlay.getBoundingClientRect();
      setSplit((e.clientX - cr.left) / cr.width);
      return;
    }
    const nx = ((e.clientX - r.left) / r.width) * 2 - 1;
    const ny = ((e.clientY - r.top) / r.height) * 2 - 1;
    state.targetMouseX = Math.max(-1, Math.min(1, nx));
    state.targetMouseY = Math.max(-1, Math.min(1, ny));
  });

  dom.viewportBody.addEventListener("pointerleave", () => {
    state.targetMouseX = 0;
    state.targetMouseY = 0;
  });

  // Compare split drag
  dom.compareOverlay.addEventListener("pointerdown", (e) => {
    state.draggingSplit = true;
    const cr = dom.compareOverlay.getBoundingClientRect();
    setSplit((e.clientX - cr.left) / cr.width);
    dom.compareOverlay.setPointerCapture(e.pointerId);
  });
  window.addEventListener("pointerup", () => {
    state.draggingSplit = false;
  });

  // Inspector quick actions
  dom.btnOuterwear.addEventListener("click", () => {
    stopPeel();
    if (state.viewMode === "compare") setViewMode("live");
    const idx = state.charData.outerwearIndex;
    const cur = state.planes[idx]?.visible ?? true;
    setLayerVisible(idx, !cur);
  });

  dom.btnPeel.addEventListener("click", startPeelDemo);
  dom.btnBlink.addEventListener("click", triggerManualBlink);
  dom.btnExportPsd.addEventListener("click", exportCurrentPsd);

  // Motion toggles
  dom.toggleLook.addEventListener("click", () => {
    state.lookEnabled = !state.lookEnabled;
    dom.toggleLook.classList.toggle("active", state.lookEnabled);
  });
  dom.toggleBlink.addEventListener("click", () => {
    state.blinkEnabled = !state.blinkEnabled;
    dom.toggleBlink.classList.toggle("active", state.blinkEnabled);
  });
  dom.toggleSway.addEventListener("click", () => {
    state.swayEnabled = !state.swayEnabled;
    dom.toggleSway.classList.toggle("active", state.swayEnabled);
  });

  // Sliders
  [dom.sliderMotion, dom.sliderExplode].forEach((sl) => syncRange(sl));

  dom.sliderMotion.addEventListener("input", () => {
    syncRange(dom.sliderMotion);
    state.motionAmp = Number(dom.sliderMotion.value) / 100;
  });

  dom.sliderExplode.addEventListener("input", () => {
    syncRange(dom.sliderExplode);
    const val = Number(dom.sliderExplode.value) / 100;
    state.explodeVal = val;
    const isExp = val > 0.04;
    if (isExp && state.viewMode !== "explode") {
      state.viewMode = "explode";
      dom.viewSwitcher.querySelectorAll(".v-tab").forEach((b) => b.classList.toggle("active", b.dataset.view === "explode"));
      dom.portraitWrap.hidden = false;
      dom.matrixView.hidden = true;
      dom.explodeToolbar.hidden = false;
      dom.compareOverlay.hidden = true;
    } else if (!isExp && state.viewMode === "explode") {
      setViewMode("live");
    }
    dom.rigViewport.classList.toggle("is-exploded", isExp);
    refreshHighlightClasses();
  });

  // Quick layer visibility presets
  dom.btnAllOn.addEventListener("click", () => {
    stopPeel();
    state.planes.forEach((_, i) => setLayerVisible(i, true));
  });
  dom.btnOnlyBody.addEventListener("click", () => {
    stopPeel();
    if (state.viewMode === "compare") setViewMode("live");
    // Show background (0) + base blank body (2) + inpainted arms (4, 5) to highlight AI occlusion inpainting!
    state.planes.forEach((_, i) => setLayerVisible(i, i === 0 || i === 2 || i === 4 || i === 5));
  });
  dom.btnOnlyBg.addEventListener("click", () => {
    stopPeel();
    if (state.viewMode === "compare") setViewMode("live");
    state.planes.forEach((_, i) => setLayerVisible(i, i === 0));
  });
}

async function boot() {
  syncExportButton();
  bindEvents();
  const resp = await fetch("./assets/manifest.json", { cache: "no-cache" });
  state.manifest = await resp.json();

  const readyIds = new Set(state.manifest.characters.map((c) => c.id));
  dom.charTablist.querySelectorAll('[role="tab"]').forEach((tab) => {
    const ok = readyIds.has(tab.dataset.char);
    tab.disabled = !ok;
    tab.style.opacity = ok ? "" : "0.42";
    tab.style.cursor = ok ? "" : "not-allowed";
    tab.title = ok ? "" : "该角色 14 层拆件正在生成中，完成后刷新即可切换";
  });

  const hashId = location.hash.replace("#", "");
  const initialId = state.manifest.characters.some((c) => c.id === hashId) ? hashId : state.manifest.characters[0].id;
  setViewMode("live");
  setSplit(0.5);
  await selectCharacter(initialId);
  requestAnimationFrame(animate);
}

boot();
