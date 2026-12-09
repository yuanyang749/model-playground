import { initAllRangeInputs } from "./gl_utils.js";
import { initLightingMode } from "./mode1_lighting.js";
import { initParallaxMode } from "./mode2_parallax.js";
import { initCardsMode } from "./mode3_cards.js";
import { initFusionMode } from "./mode4_fusion.js";

const tabs = Array.from(document.querySelectorAll('[role="tab"]'));
const panels = Array.from(document.querySelectorAll('[role="tabpanel"]'));
const tablist = document.querySelector(".tablist");

const controllers = {
  lighting: null,
  parallax: null,
  cards: null,
  fusion: null,
};

let activeMode = "lighting";

function activateTab(mode, { focus = false, updateHash = true } = {}) {
  const targetTab = tabs.find((t) => t.dataset.mode === mode) || tabs[0];
  const targetMode = targetTab.dataset.mode;

  for (const tab of tabs) {
    const isSel = tab === targetTab;
    tab.setAttribute("aria-selected", String(isSel));
    tab.toggleAttribute("focusgroupstart", isSel);
  }

  for (const panel of panels) {
    const isMatch = panel.getAttribute("aria-labelledby") === targetTab.id;
    if (isMatch) {
      panel.removeAttribute("hidden");
      panel.setAttribute("tabindex", "0");
    } else {
      panel.setAttribute("hidden", "until-found");
      panel.removeAttribute("tabindex");
    }
  }

  if (focus) targetTab.focus();
  targetTab.scrollIntoView({ block: "nearest", inline: "nearest" });

  if (updateHash) {
    history.replaceState(null, "", `#${targetMode}`);
  }

  if (controllers[activeMode]?.setActive) {
    controllers[activeMode].setActive(false);
  }
  activeMode = targetMode;
  if (controllers[activeMode]?.setActive) {
    controllers[activeMode].setActive(true);
  }
}

for (const tab of tabs) {
  tab.addEventListener("click", () => activateTab(tab.dataset.mode));
}

// Keyboard fallback when native focusgroup is unsupported (Firefox / Safari)
if (tablist) {
  tablist.addEventListener("keydown", (e) => {
    const idx = tabs.indexOf(document.activeElement);
    if (idx < 0) return;
    let nextIdx = idx;
    if (e.key === "ArrowRight") nextIdx = (idx + 1) % tabs.length;
    else if (e.key === "ArrowLeft") nextIdx = (idx - 1 + tabs.length) % tabs.length;
    else if (e.key === "Home") nextIdx = 0;
    else if (e.key === "End") nextIdx = tabs.length - 1;
    else return;
    e.preventDefault();
    activateTab(tabs[nextIdx].dataset.mode, { focus: true });
  });
}

for (const panel of panels) {
  panel.addEventListener("beforematch", () => {
    const tab = tabs.find((t) => t.id === panel.getAttribute("aria-labelledby"));
    if (tab) activateTab(tab.dataset.mode);
  });
}

async function boot() {
  try {
    const resp = await fetch("./assets/manifest.json", { cache: "no-cache" });
    if (resp.ok) {
      const m = await resp.json();
      const summary = document.getElementById("asset-summary");
      const imgCount = Object.keys(m.images || {}).length;
      const svgCount = Object.keys(m.svgs || {}).length;
      summary.textContent = `${m.model} · ${imgCount} 图像 / ${svgCount} SVG`;
    }
  } catch {
    // Manifest display is informational
  }

  initAllRangeInputs();

  controllers.lighting = await initLightingMode();
  controllers.parallax = await initParallaxMode();
  controllers.cards = await initCardsMode();
  controllers.fusion = await initFusionMode();

  const initialHash = location.hash.replace("#", "");
  const initialMode = controllers[initialHash] ? initialHash : "lighting";
  activateTab(initialMode, { updateHash: false });
}

boot();
