import { playTone, syncRangeInput } from "./gl_utils.js";

const SVG_NS = "http://www.w3.org/2000/svg";

const CARD_DEFS = [
  {
    key: "strike",
    file: "./assets/card_strike.svg",
    cost: 1,
    baseVal: 12,
    type: "attack",
    labels: {
      EN: { title: "SOLAR STRIKE", statPrefix: "DMG" },
      ZH: { title: "烈阳斩击", statPrefix: "伤害" },
      JA: { title: "ソーラー斬撃", statPrefix: "攻撃" },
    },
  },
  {
    key: "shield",
    file: "./assets/card_shield.svg",
    cost: 1,
    baseVal: 10,
    type: "shield",
    labels: {
      EN: { title: "AEGIS PULSE", statPrefix: "SHIELD" },
      ZH: { title: "圣盾脉冲", statPrefix: "护盾" },
      JA: { title: "イージス盾", statPrefix: "防御" },
    },
  },
  {
    key: "nova",
    file: "./assets/card_nova.svg",
    cost: 2,
    baseVal: 22,
    type: "attack",
    labels: {
      EN: { title: "VOLT NOVA", statPrefix: "DMG" },
      ZH: { title: "雷霆新星", statPrefix: "伤害" },
      JA: { title: "ボルト新星", statPrefix: "攻撃" },
    },
  },
];

const ROLE_COLORS = {
  base: "#94a3b8",
  subject: "#df9c46",
  vector: "#38bdf8",
  text: "#46b978",
};

const HOVER_Z_BY_ROLE = {
  base: 0,
  vector: 18,
  subject: 30,
  text: 42,
};

function namespaceSvgIds(svgEl, prefix) {
  const idMap = new Map();
  svgEl.querySelectorAll("[id]").forEach((el) => {
    const oldId = el.getAttribute("id");
    const newId = `${prefix}-${oldId}`;
    idMap.set(oldId, newId);
    el.setAttribute("id", newId);
  });

  const rewriteRef = (val) => {
    if (!val) return val;
    let out = val.replace(/url\(#([^)]+)\)/g, (_, id) => `url(#${idMap.get(id) || id})`);
    if (out.startsWith("#")) {
      const target = out.slice(1);
      if (idMap.has(target)) out = `#${idMap.get(target)}`;
    }
    return out;
  };

  svgEl.querySelectorAll("*").forEach((el) => {
    for (const attr of Array.from(el.attributes)) {
      const next = rewriteRef(attr.value);
      if (next !== attr.value) el.setAttribute(attr.name, next);
    }
  });

  svgEl.querySelectorAll("style").forEach((st) => {
    let css = st.textContent || "";
    idMap.forEach((newId, oldId) => {
      css = css.replaceAll(`#${oldId}`, `#${newId}`);
    });
    st.textContent = css;
  });
}

function classifyTextNodes(rootEl) {
  const nodes = Array.from(rootEl.querySelectorAll("text"));
  let costNode = null;
  let titleNode = null;
  let statNode = null;

  for (const t of nodes) {
    const txt = (t.textContent || "").trim();
    if (/^\d+$/.test(txt)) {
      costNode = t;
    } else if (/DMG|SHIELD|伤害|护盾|攻撃|防御/i.test(txt)) {
      statNode = t;
    } else if (txt.length > 2) {
      titleNode = t;
    }
  }
  return { costNode, titleNode, statNode, allCount: nodes.length };
}

function classifyLayerRole(origId) {
  const s = origId.toLowerCase();
  if (s.includes("frame") || s.includes("base")) return "base";
  if (s.includes("sword") || s.includes("orb") || s.includes("hero") || s.includes("subject")) return "subject";
  if (s.includes("typo") || s.includes("title") || s.includes("cost") || s.includes("stat")) return "text";
  return "vector";
}

function safeBBox(el) {
  try {
    const b = el.getBBox();
    if (b && Number.isFinite(b.width) && b.width > 1 && b.height > 1) {
      return { x: b.x, y: b.y, width: b.width, height: b.height };
    }
  } catch {
    // Hidden or non-rendered element
  }
  return null;
}

function makeSvgEl(tag, attrs = {}) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    el.setAttribute(k, String(v));
  }
  return el;
}

function drawXrayBox(parent, box, label, color, { dashed = true, highlight = false, tagInside = false, placedTags = [] } = {}) {
  const pad = 6;
  const x = Math.max(8, box.x - pad);
  const y = Math.max(8, box.y - pad);
  const w = Math.min(900 - x - 8, box.width + pad * 2);
  const h = Math.min(1200 - y - 8, box.height + pad * 2);

  const g = makeSvgEl("g", { class: "xray-box-item" });

  g.appendChild(
    makeSvgEl("rect", {
      x: x.toFixed(1),
      y: y.toFixed(1),
      width: Math.max(12, w).toFixed(1),
      height: Math.max(12, h).toFixed(1),
      rx: "8",
      fill: color,
      "fill-opacity": highlight ? "0.22" : "0.06",
      stroke: color,
      "stroke-width": highlight ? "5" : "2.8",
      "stroke-dasharray": dashed && !highlight ? "12 7" : "none",
    })
  );

  const tick = Math.min(16, w * 0.25, h * 0.25);
  const corners = [
    `M ${x} ${y + tick} L ${x} ${y} L ${x + tick} ${y}`,
    `M ${x + w - tick} ${y} L ${x + w} ${y} L ${x + w} ${y + tick}`,
    `M ${x} ${y + h - tick} L ${x} ${y + h} L ${x + tick} ${y + h}`,
    `M ${x + w - tick} ${y + h} L ${x + w} ${y + h} L ${x + w} ${y + h - tick}`,
  ];
  g.appendChild(
    makeSvgEl("path", {
      d: corners.join(" "),
      fill: "none",
      stroke: color,
      "stroke-width": highlight ? "6" : "4",
      "stroke-linecap": "round",
    })
  );

  const tagH = 34;
  const tagW = Math.min(860, Math.max(150, label.length * 14.2 + 24));
  const candidates = [
    { tx: Math.max(12, Math.min(900 - tagW - 12, x)), ty: tagInside || y < tagH + 14 ? y + 8 : y - tagH - 4 },
    { tx: Math.max(12, Math.min(900 - tagW - 12, x + w - tagW)), ty: tagInside || y < tagH + 14 ? y + 8 : y - tagH - 4 },
    { tx: Math.max(12, Math.min(900 - tagW - 12, x)), ty: Math.min(1190 - tagH, y + h + 6) },
    { tx: Math.max(12, Math.min(900 - tagW - 12, x)), ty: Math.max(12, y - tagH * 2 - 10) },
  ];
  const overlaps = (a, b) => a.tx < b.tx + b.tw + 4 && a.tx + a.tw + 4 > b.tx && a.ty < b.ty + b.th + 4 && a.ty + a.th + 4 > b.ty;
  let chosen = candidates[0];
  for (const c of candidates) {
    const rectCand = { tx: c.tx, ty: c.ty, tw: tagW, th: tagH };
    if (!placedTags.some((p) => overlaps(rectCand, p))) {
      chosen = c;
      break;
    }
  }
  placedTags.push({ tx: chosen.tx, ty: chosen.ty, tw: tagW, th: tagH });
  const tagX = chosen.tx;
  const tagY = chosen.ty;

  g.appendChild(
    makeSvgEl("rect", {
      x: tagX.toFixed(1),
      y: tagY.toFixed(1),
      width: tagW.toFixed(1),
      height: tagH,
      rx: "6",
      fill: "#0d0f14",
      "fill-opacity": "0.92",
      stroke: color,
      "stroke-width": "2",
    })
  );

  const txt = makeSvgEl("text", {
    x: (tagX + 12).toFixed(1),
    y: (tagY + 23).toFixed(1),
    fill: color,
    "font-family": "ui-monospace, SFMono-Regular, Menlo, monospace",
    "font-size": "20",
    "font-weight": "700",
  });
  txt.textContent = label;
  g.appendChild(txt);

  parent.appendChild(g);
  return g;
}

export async function initCardsMode() {
  const handEl = document.getElementById("m3-hand");
  const explodeBtn = document.getElementById("m3-explode-btn");
  const explodeRange = document.getElementById("m3-explode-range");
  const buffBtn = document.getElementById("m3-buff-btn");
  const langBtn = document.getElementById("m3-lang-btn");
  const inspectBtn = document.getElementById("m3-inspect-btn");
  const endTurnBtn = document.getElementById("m3-end-turn");
  const resetBtn = document.getElementById("m3-reset");
  const treeSection = document.getElementById("m3-dom-tree-section");
  const treeTabs = document.getElementById("m3-tree-tabs");
  const treeList = document.getElementById("m3-dom-tree-list");

  const ui = {
    energy: document.getElementById("m3-energy"),
    pHpBar: document.getElementById("m3-p-hp-bar"),
    pHp: document.getElementById("m3-p-hp"),
    pShieldBar: document.getElementById("m3-p-shield-bar"),
    pShield: document.getElementById("m3-p-shield"),
    bHpBar: document.getElementById("m3-b-hp-bar"),
    bHp: document.getElementById("m3-b-hp"),
    bossIntent: document.getElementById("m3-boss-intent"),
    bossBox: document.getElementById("m3-boss-box"),
    turn: document.getElementById("m3-turn"),
    log: document.getElementById("m3-log"),
  };

  const state = {
    playerHp: 60,
    playerMaxHp: 60,
    playerShield: 0,
    energy: 3,
    maxEnergy: 3,
    bossHp: 100,
    bossMaxHp: 100,
    bossDmg: 12,
    turn: 1,
    buffed: false,
    langIdx: 0,
    langs: ["EN", "ZH", "JA"],
    inspecting: false,
    explode: 0, // [0..1]
    inspectedCardIdx: 0,
    hoveredLayerId: null,
    cards: [],
  };

  function spawnFloatText(container, text, color = "#ffdf6b") {
    const el = document.createElement("div");
    el.className = "float-dmg";
    el.style.color = color;
    el.textContent = text;
    container.appendChild(el);
    setTimeout(() => el.remove(), 820);
  }

  /** Apply 3D camera angle & per-layer Z-axis separation for a single card */
  function updateCard3DTransform(entry) {
    const ex = state.explode;
    const isHov = entry.hovering;
    const baseRotY = -26 * ex + (isHov ? entry.hoverRy : 0);
    const baseRotX = 11 * ex + (isHov ? entry.hoverRx : 0);
    const scale = 1 - 0.08 * ex;
    const liftY = isHov && ex < 0.05 ? -5 : 0;

    entry.stackEl.style.transform =
      `translateY(${liftY}px) rotateY(${baseRotY.toFixed(1)}deg) rotateX(${baseRotX.toFixed(1)}deg) scale(${scale.toFixed(3)})`;

    const count = entry.layers.length;
    const maxSpanZ = 128; // Total 3D Z thickness when fully exploded
    const stepZ = count > 1 ? maxSpanZ / (count - 1) : 0;

    entry.layers.forEach((layer, i) => {
      let zPx = 0;
      if (ex > 0.01) {
        // Exploded Z-axis spacing centered around mid-plane so card stays framed nicely
        zPx = (i * stepZ - maxSpanZ * 0.32) * ex;
      } else if (isHov) {
        // Strictly monotonic Z separation while hovering for clean naked-eye holographic parallax
        const hoverStep = count > 1 ? 36 / (count - 1) : 0;
        zPx = i * hoverStep;
      }

      // Drawer pull-out pop when hovering this specific layer in the Inspector tree
      const isTreeFocused =
        state.inspecting &&
        state.cards[state.inspectedCardIdx] === entry &&
        state.hoveredLayerId === layer.origId;
      if (isTreeFocused) {
        zPx += 18;
      }

      layer.planeEl.style.transform = `translateZ(${zPx.toFixed(1)}px)`;
    });
  }

  function updateAllCards3D() {
    for (const c of state.cards) {
      updateCard3DTransform(c);
    }
  }

  function setExplode(val) {
    state.explode = Math.max(0, Math.min(1, val));
    const isExp = state.explode > 0.05;
    handEl.classList.toggle("exploded", isExp);
    explodeBtn.classList.toggle("active", isExp);
    explodeBtn.textContent = isExp ? "收起 3D 拆层视图" : "3D Z-轴拆层视差展开";
    explodeRange.value = String(Math.round(state.explode * 100));
    syncRangeInput(explodeRange);
    updateAllCards3D();
  }

  function rebuildXrayOverlay(entry, highlightOrigId = null) {
    const placedTags = [];
    for (const layer of entry.layers) {
      layer.xrayOverlay.replaceChildren();
      if (!state.inspecting || layer.hidden) continue;

      const isHi = highlightOrigId === layer.origId;

      if (layer.role === "base") {
        if (isHi) {
          drawXrayBox(
            layer.xrayOverlay,
            { x: 16, y: 16, width: 868, height: 1168 },
            `#${layer.origId} · 900×1200`,
            ROLE_COLORS.base,
            { dashed: true, highlight: true, tagInside: true, placedTags }
          );
        }
        continue;
      }

      if (layer.role === "text" && layer.subTextTargets.length > 0) {
        for (const sub of layer.subTextTargets) {
          const b = safeBBox(sub.el);
          if (!b) continue;
          drawXrayBox(
            layer.xrayOverlay,
            b,
            `${sub.label} · ${Math.round(b.width)}×${Math.round(b.height)}`,
            ROLE_COLORS.text,
            { dashed: false, highlight: isHi, placedTags }
          );
        }
        continue;
      }

      const b = safeBBox(layer.el);
      if (!b) continue;
      const color = ROLE_COLORS[layer.role] || ROLE_COLORS.vector;
      drawXrayBox(
        layer.xrayOverlay,
        b,
        `#${layer.origId} · ${Math.round(b.width)}×${Math.round(b.height)}`,
        color,
        { dashed: layer.role !== "text", highlight: isHi, placedTags }
      );
    }
  }

  function rebuildAllXrays() {
    if (!state.inspecting) return;
    requestAnimationFrame(() => {
      state.cards.forEach((entry, idx) => {
        const hi = idx === state.inspectedCardIdx ? state.hoveredLayerId : null;
        rebuildXrayOverlay(entry, hi);
      });
    });
  }

  function renderDomTree() {
    if (!treeList || !state.cards.length) return;
    const entry = state.cards[state.inspectedCardIdx] || state.cards[0];

    state.cards.forEach((c, i) => {
      c.slot.classList.toggle("inspected-focus", state.inspecting && i === state.inspectedCardIdx);
    });

    treeTabs.querySelectorAll("button[data-card-idx]").forEach((btn) => {
      btn.classList.toggle("active", Number(btn.dataset.cardIdx) === state.inspectedCardIdx);
    });

    treeList.replaceChildren();
    for (let i = 0; i < entry.layers.length; i++) {
      const layer = entry.layers[i];
      const row = document.createElement("button");
      row.type = "button";
      row.className = `dom-node-row${layer.hidden ? " is-hidden" : ""}`;
      row.title = `点击切换 Z${i} #${layer.origId} 显示/隐藏`;

      const left = document.createElement("span");
      left.className = "dom-node-left";
      const dot = document.createElement("i");
      dot.className = `lg-dot lg-${layer.role}`;
      const idSpan = document.createElement("span");
      idSpan.className = "dom-node-id";
      idSpan.textContent = `Z${i} #${layer.origId}`;
      left.append(dot, idSpan);

      const eye = document.createElement("span");
      eye.className = "dom-node-eye";
      eye.textContent = layer.hidden ? "隐藏" : "显示";

      row.append(left, eye);

      row.addEventListener("pointerenter", () => {
        state.hoveredLayerId = layer.origId;
        entry.layers.forEach((l) => {
          l.planeEl.dataset.xrayDim = l.origId !== layer.origId ? "true" : "false";
        });
        rebuildXrayOverlay(entry, layer.origId);
        updateCard3DTransform(entry);
      });

      row.addEventListener("pointerleave", () => {
        state.hoveredLayerId = null;
        entry.layers.forEach((l) => {
          l.planeEl.dataset.xrayDim = "false";
        });
        rebuildXrayOverlay(entry, null);
        updateCard3DTransform(entry);
      });

      row.addEventListener("click", () => {
        layer.hidden = !layer.hidden;
        layer.planeEl.dataset.xrayHidden = layer.hidden ? "true" : "false";
        row.classList.toggle("is-hidden", layer.hidden);
        eye.textContent = layer.hidden ? "隐藏" : "显示";
        rebuildXrayOverlay(entry, state.hoveredLayerId);
        playTone({ freq: layer.hidden ? 280 : 480, duration: 0.06, type: "sine", gain: 0.05 });
      });

      treeList.appendChild(row);
    }
  }

  function refreshSvgTexts() {
    const lang = state.langs[state.langIdx];
    for (const c of state.cards) {
      const val = state.buffed ? Math.round(c.def.baseVal * 1.5) : c.def.baseVal;
      const lbl = c.def.labels[lang];
      if (c.nodes.titleNode) {
        c.nodes.titleNode.textContent = lbl.title;
        if (lang === "EN") {
          c.nodes.titleNode.setAttribute("font-size", c.origTitleSize);
          c.nodes.titleNode.setAttribute("font-family", c.origTitleFont);
        } else {
          const baseSz = parseFloat(c.origTitleSize) || 44;
          c.nodes.titleNode.setAttribute("font-size", String(Math.round(baseSz * 0.88)));
          c.nodes.titleNode.setAttribute("font-family", "'PingFang SC', 'Hiragino Sans', sans-serif");
        }
      }
      if (c.nodes.statNode) {
        c.nodes.statNode.textContent = `${lbl.statPrefix} ${val}`;
        if (state.buffed) {
          c.nodes.statNode.setAttribute("fill", "#4ade80");
        } else if (c.origStatFill) {
          c.nodes.statNode.setAttribute("fill", c.origStatFill);
        } else {
          c.nodes.statNode.removeAttribute("fill");
        }
      }
      if (c.nodes.costNode) {
        c.nodes.costNode.textContent = String(c.def.cost);
      }
      if (c.badge) {
        c.badge.innerHTML =
          `<span>3D 层×${c.layers.length} · &lt;text&gt;×${c.nodes.allCount} · &lt;filter&gt;×${c.filterCount}</span>` +
          `<span>${lbl.statPrefix} ${val}</span>`;
      }
    }
    rebuildAllXrays();
  }

  function updateBattleUI() {
    ui.energy.textContent = `能量 ${state.energy} / ${state.maxEnergy}`;
    ui.pHp.textContent = `${state.playerHp} / ${state.playerMaxHp}`;
    ui.pHpBar.style.width = `${(state.playerHp / state.playerMaxHp) * 100}%`;
    ui.pShield.textContent = String(state.playerShield);
    ui.pShieldBar.style.width = `${Math.min(100, (state.playerShield / 30) * 100)}%`;
    ui.bHp.textContent = `${state.bossHp} / ${state.bossMaxHp}`;
    ui.bHpBar.style.width = `${(state.bossHp / state.bossMaxHp) * 100}%`;
    ui.bossIntent.textContent = state.bossHp > 0 ? `意图 · 攻击 ${state.bossDmg}` : "已击败";
    ui.turn.textContent = `第 ${state.turn} 回合`;

    for (const c of state.cards) {
      const canPlay = state.energy >= c.def.cost && state.bossHp > 0 && state.playerHp > 0;
      c.slot.classList.toggle("disabled", !canPlay);
    }
  }

  function playCard(cardEntry) {
    if (state.bossHp <= 0 || state.playerHp <= 0) return;
    if (state.energy < cardEntry.def.cost) {
      ui.log.textContent = "能量不足，请点击「结束回合」回复能量。";
      playTone({ freq: 180, duration: 0.1, type: "sawtooth", gain: 0.07 });
      return;
    }
    state.energy -= cardEntry.def.cost;
    const val = state.buffed ? Math.round(cardEntry.def.baseVal * 1.5) : cardEntry.def.baseVal;
    const langTitle = cardEntry.def.labels[state.langs[state.langIdx]].title;

    // Pulse SVG filter stdDeviation dynamically across the shared <defs>
    cardEntry.slot.classList.add("card-flash");
    for (const blurEl of cardEntry.blurs) {
      const origStd = parseFloat(blurEl.dataset.origStd || blurEl.getAttribute("stdDeviation") || "4");
      blurEl.dataset.origStd = String(origStd);
      blurEl.setAttribute("stdDeviation", String(origStd * 2.2));
      setTimeout(() => blurEl.setAttribute("stdDeviation", String(origStd)), 280);
    }
    setTimeout(() => cardEntry.slot.classList.remove("card-flash"), 320);

    if (cardEntry.def.type === "attack") {
      state.bossHp = Math.max(0, state.bossHp - val);
      ui.bossBox.classList.remove("hit-shake");
      void ui.bossBox.offsetWidth;
      ui.bossBox.classList.add("hit-shake");
      spawnFloatText(ui.bossBox, `-${val}`, cardEntry.def.key === "nova" ? "#c084fc" : "#fbbf24");
      playTone({ freq: cardEntry.def.key === "nova" ? 560 : 380, endFreq: 110, duration: 0.18, type: "sawtooth", gain: 0.11 });
      ui.log.textContent =
        state.bossHp === 0
          ? `打出【${langTitle}】造成 ${val} 伤害，深渊守卫已被击败。`
          : `打出【${langTitle}】，对深渊守卫造成 ${val} 点伤害。`;
    } else {
      state.playerShield += val;
      spawnFloatText(document.querySelector(".player-box"), `+${val} 盾`, "#739ff5");
      playTone({ freq: 420, endFreq: 760, duration: 0.16, type: "triangle", gain: 0.1 });
      ui.log.textContent = `打出【${langTitle}】，获得 ${val} 点全息护盾。`;
    }

    updateBattleUI();
  }

  function endTurn() {
    if (state.bossHp <= 0 || state.playerHp <= 0) return;
    const blocked = Math.min(state.playerShield, state.bossDmg);
    const dmgTaken = Math.max(0, state.bossDmg - state.playerShield);
    state.playerShield = Math.max(0, state.playerShield - state.bossDmg);
    state.playerHp = Math.max(0, state.playerHp - dmgTaken);
    state.turn += 1;
    state.energy = state.maxEnergy;
    state.bossDmg = 10 + ((state.turn * 3) % 9);

    const pBox = document.querySelector(".player-box");
    if (dmgTaken > 0) {
      pBox.classList.remove("hit-shake");
      void pBox.offsetWidth;
      pBox.classList.add("hit-shake");
      spawnFloatText(pBox, `-${dmgTaken}`, "#fb7185");
      playTone({ freq: 160, endFreq: 80, duration: 0.2, type: "square", gain: 0.1 });
    } else {
      spawnFloatText(pBox, `格挡 ${blocked}!`, "#67e8f9");
      playTone({ freq: 520, endFreq: 680, duration: 0.12, type: "sine", gain: 0.08 });
    }

    ui.log.textContent =
      state.playerHp === 0
        ? "骑士倒下，点击「重开战斗」重置对局。"
        : `Boss 攻击造成 ${dmgTaken} 伤害（护盾格挡 ${blocked}），第 ${state.turn} 回合能量已回满。`;
    updateBattleUI();
  }

  function resetBattle() {
    state.playerHp = 60;
    state.playerShield = 0;
    state.energy = 3;
    state.bossHp = 100;
    state.bossDmg = 12;
    state.turn = 1;
    ui.log.textContent = "战斗已重置！点击任意 SVG 卡牌出牌。";
    updateBattleUI();
  }

  // Load and decompose each genuine svg_layering card into real 3D Z-axis SVG planes
  const parser = new DOMParser();
  for (let cardIdx = 0; cardIdx < CARD_DEFS.length; cardIdx++) {
    const def = CARD_DEFS[cardIdx];
    const prefix = `nb3-${def.key}`;
    const resp = await fetch(def.file);
    const svgText = await resp.text();
    const doc = parser.parseFromString(svgText, "image/svg+xml");
    const svgRoot = doc.documentElement;
    namespaceSvgIds(svgRoot, prefix);

    const viewBox = svgRoot.getAttribute("viewBox") || "0 0 900 1200";

    const slot = document.createElement("div");
    slot.className = "svg-card-slot";
    slot.setAttribute("role", "button");
    slot.setAttribute("tabindex", "0");
    slot.setAttribute("aria-label", `${def.labels.EN.title} 卡牌`);

    const mount = document.createElement("div");
    mount.className = "svg-card-mount";

    // Host shared <defs> and <style> once per card (never display:none so cross-SVG <use> & filter url(#id) resolve cleanly)
    const defsHost = makeSvgEl("svg", {
      class: "svg-defs-host",
      "aria-hidden": "true",
      viewBox,
    });
    Array.from(svgRoot.children).forEach((child) => {
      const t = child.tagName.toLowerCase();
      if (t === "defs" || t === "style") {
        defsHost.appendChild(document.importNode(child, true));
      }
    });
    mount.appendChild(defsHost);

    const stackEl = document.createElement("div");
    stackEl.className = "svg-3d-stack";
    mount.appendChild(stackEl);

    // Mount every top-level <g> into its own real 3D plane
    const layers = [];
    const topGroups = Array.from(svgRoot.children).filter((ch) => ch.tagName.toLowerCase() === "g");

    topGroups.forEach((origGroup, layerIdx) => {
      const fullId = origGroup.getAttribute("id") || "";
      const origId = fullId.startsWith(`${prefix}-`) ? fullId.slice(prefix.length + 1) : (fullId || `layer-${layerIdx}`);
      const role = classifyLayerRole(origId);

      const planeEl = document.createElement("div");
      planeEl.className = "svg-z-plane";
      planeEl.dataset.layerIdx = String(layerIdx);
      planeEl.dataset.xrayRole = role;

      const planeSvg = makeSvgEl("svg", { viewBox, preserveAspectRatio: "xMidYMid meet" });
      const importedGroup = document.importNode(origGroup, true);
      planeSvg.appendChild(importedGroup);

      // Per-layer X-Ray overlay rides on the exact same Z-plane!
      const xrayOverlay = makeSvgEl("g", { class: "svg-xray-overlay", "pointer-events": "none" });
      planeSvg.appendChild(xrayOverlay);

      const zTag = document.createElement("span");
      zTag.className = "svg-z-tag";
      zTag.textContent = `Z${layerIdx} · ${origId.replace(/^layer-/, "")}`;

      planeEl.append(planeSvg, zTag);
      stackEl.appendChild(planeEl);

      // Identify individual text sub-targets inside composite typography groups
      const subTextTargets = [];
      if (role === "text") {
        const subGroups = Array.from(importedGroup.children).filter((ch) => ch.tagName.toLowerCase() === "g");
        if (subGroups.length > 0) {
          subGroups.forEach((sg) => {
            const sgFull = sg.getAttribute("id") || "";
            const sgOrig = sgFull.startsWith(`${prefix}-`) ? sgFull.slice(prefix.length + 1) : sgFull;
            subTextTargets.push({ el: sg, label: `<text> #${sgOrig.replace(/^group-/, "")}` });
          });
        } else {
          const uses = Array.from(importedGroup.children).filter((ch) => ch.tagName.toLowerCase() === "use");
          const seenHref = new Set();
          uses.forEach((u) => {
            const href = u.getAttribute("href") || u.getAttribute("xlink:href") || "";
            if (!href || seenHref.has(href)) return;
            seenHref.add(href);
            const cleanRef = href.replace(`#${prefix}-`, "").replace(/^#/, "");
            subTextTargets.push({ el: u, label: `<text> #${cleanRef}` });
          });
        }
      }

      layers.push({
        el: importedGroup,
        planeEl,
        planeSvg,
        xrayOverlay,
        origId,
        role,
        hidden: false,
        subTextTargets,
      });
    });

    const badge = document.createElement("div");
    badge.className = "svg-dom-badge";

    slot.append(mount, badge);
    handEl.appendChild(slot);

    const mountedNodes = classifyTextNodes(mount);
    const entry = {
      def,
      slot,
      mount,
      stackEl,
      nodes: mountedNodes,
      layers,
      badge,
      blurs: Array.from(mount.querySelectorAll("feGaussianBlur")),
      filterCount: mount.querySelectorAll("filter").length,
      origTitleSize: mountedNodes.titleNode?.getAttribute("font-size") || "44",
      origTitleFont: mountedNodes.titleNode?.getAttribute("font-family") || "Cinzel, serif",
      origStatFill: mountedNodes.statNode?.getAttribute("fill") || "",
      hovering: false,
      hoverRx: 0,
      hoverRy: 0,
    };

    // Interactive naked-eye 3D holographic tilt & multi-plane parallax
    slot.addEventListener("pointermove", (e) => {
      if (slot.classList.contains("disabled")) return;
      const r = slot.getBoundingClientRect();
      const nx = (e.clientX - r.left) / r.width - 0.5;
      const ny = (e.clientY - r.top) / r.height - 0.5;
      entry.hovering = true;
      const amp = state.explode > 0.05 ? 16 : 26;
      entry.hoverRx = ny * -amp;
      entry.hoverRy = nx * amp;
      updateCard3DTransform(entry);
    });
    slot.addEventListener("pointerleave", () => {
      entry.hovering = false;
      entry.hoverRx = 0;
      entry.hoverRy = 0;
      updateCard3DTransform(entry);
    });
    slot.addEventListener("click", () => {
      if (state.inspecting) {
        state.inspectedCardIdx = cardIdx;
        renderDomTree();
        rebuildAllXrays();
      }
      playCard(entry);
    });
    slot.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        playCard(entry);
      }
    });

    state.cards.push(entry);
  }

  explodeBtn.addEventListener("click", () => {
    const next = state.explode > 0.5 ? 0 : 1;
    setExplode(next);
    if (next > 0.5) {
      ui.log.textContent = "已展开 3D Z-轴分层视差视图：可移动鼠标环绕观察各 SVG 图层景深，亦可叠加三语切换或节点透视。";
    }
    playTone({ freq: next > 0.5 ? 500 : 320, duration: 0.1, type: "triangle", gain: 0.07 });
  });

  explodeRange.addEventListener("input", () => {
    setExplode(Number(explodeRange.value) / 100);
  });

  treeTabs.querySelectorAll("button[data-card-idx]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.inspectedCardIdx = Number(btn.dataset.cardIdx);
      state.hoveredLayerId = null;
      renderDomTree();
      rebuildAllXrays();
      updateAllCards3D();
    });
  });

  buffBtn.addEventListener("click", () => {
    state.buffed = !state.buffed;
    buffBtn.classList.toggle("active", state.buffed);
    refreshSvgTexts();
    playTone({ freq: state.buffed ? 660 : 330, endFreq: state.buffed ? 990 : 260, duration: 0.15, type: "triangle", gain: 0.09 });
  });

  langBtn.addEventListener("click", () => {
    state.langIdx = (state.langIdx + 1) % state.langs.length;
    const code = state.langs[state.langIdx];
    const names = { EN: "EN", ZH: "中文", JA: "日本語" };
    langBtn.textContent = `语言切换: ${names[code]}`;
    refreshSvgTexts();
    playTone({ freq: 520, duration: 0.08, type: "sine", gain: 0.07 });
  });

  inspectBtn.addEventListener("click", () => {
    state.inspecting = !state.inspecting;
    inspectBtn.classList.toggle("active", state.inspecting);
    inspectBtn.textContent = state.inspecting ? "退出 SVG DOM 节点透视" : "开启 SVG DOM 节点透视";
    handEl.classList.toggle("inspecting", state.inspecting);
    treeSection.hidden = !state.inspecting;

    if (!state.inspecting) {
      state.hoveredLayerId = null;
      for (const c of state.cards) {
        c.slot.classList.remove("inspected-focus");
        for (const l of c.layers) {
          l.hidden = false;
          l.planeEl.dataset.xrayHidden = "false";
          l.planeEl.dataset.xrayDim = "false";
          l.xrayOverlay.replaceChildren();
        }
      }
      updateAllCards3D();
    } else {
      renderDomTree();
      rebuildAllXrays();
      ui.log.textContent = "已开启 SVG DOM 透视：卡面已标出实时矢量包围盒，悬停右侧图层树可将其单独前探高亮。";
    }
    playTone({ freq: state.inspecting ? 580 : 360, duration: 0.09, type: "sine", gain: 0.07 });
  });

  endTurnBtn.addEventListener("click", endTurn);
  resetBtn.addEventListener("click", resetBattle);

  refreshSvgTexts();
  updateBattleUI();
  updateAllCards3D();

  return {
    setActive(on) {
      if (on && state.inspecting) {
        rebuildAllXrays();
      }
    },
  };
}
