import { RAW_MARKDOWN, SCENES, FILE_CARD, BEATS } from './manifesto-data.js?v=3.7';
import { SceneTheaters } from './scene-theaters.js?v=3.7';

/* ==========================================================================
   工具函数与统一合成器缓动曲线
   ========================================================================== */

const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const lerp = (a, b, t) => a + (b - a) * t;

const EASE = {
  expoInOut: (t) =>
    t === 0 ? 0 : t === 1 ? 1 : t < 0.5 ? Math.pow(2, 20 * t - 10) / 2 : (2 - Math.pow(2, -20 * t + 10)) / 2,
  expoIn: (t) => (t === 0 ? 0 : Math.pow(2, 10 * t - 10)),
  expoOut: (t) => (t === 1 ? 1 : 1 - Math.pow(2, -10 * t)),
};

function animateValue(duration, onUpdate, onDone) {
  const start = performance.now();
  let rafId = 0;
  let cancelled = false;
  function step(now) {
    if (cancelled) return;
    const p = clamp((now - start) / duration, 0, 1);
    onUpdate(p);
    if (p < 1) {
      rafId = requestAnimationFrame(step);
    } else if (onDone) {
      onDone();
    }
  }
  rafId = requestAnimationFrame(step);
  return () => {
    cancelled = true;
    cancelAnimationFrame(rafId);
  };
}

/** 平滑字符解码 (ScrambleText) */
function scrambleText(el, targetText, duration = 620) {
  const glyphs = 'abcdefghijklmnopqrstuvwxyz0123456789#>_./:+-';
  const start = performance.now();
  if (el._scrambleRaf) cancelAnimationFrame(el._scrambleRaf);

  function frame(now) {
    const p = clamp((now - start) / duration, 0, 1);
    const eased = EASE.expoOut(p);
    const revealed = Math.floor(eased * targetText.length);
    let out = '';
    for (let i = 0; i < targetText.length; i++) {
      const ch = targetText[i];
      if (ch === ' ') {
        out += ' ';
      } else if (i < revealed || p >= 1) {
        out += ch;
      } else {
        out += glyphs[(i * 7 + Math.floor(now / 38)) % glyphs.length];
      }
    }
    el.textContent = out;
    if (p < 1) {
      el._scrambleRaf = requestAnimationFrame(frame);
    }
  }
  el._scrambleRaf = requestAnimationFrame(frame);
}

/* ==========================================================================
   文本拆分与 WAAPI 合成器级弹性揭示
   ========================================================================== */

function splitChars(el) {
  const text = el.textContent;
  el.textContent = '';
  const chars = [];
  for (const ch of text) {
    const span = document.createElement('span');
    span.className = 'ch';
    span.textContent = ch;
    el.appendChild(span);
    chars.push(span);
  }
  return chars;
}

function splitElementLines(el) {
  if (el.dataset.linesSplit === '1') return;

  const tokens = [];
  const trailingAnchors = [];

  function walk(node, wrapperClass, tagName) {
    if (node.nodeType === Node.TEXT_NODE) {
      const val = node.nodeValue;
      const parts = val.match(/[A-Za-z0-9._'’“”"\-—]+\s*|[\u4e00-\u9fff\u3000-\u303f\uff00-\uffef]|\s+|./g) || [];
      for (const part of parts) {
        tokens.push({ type: 'text', text: part, wrapperClass, tagName });
      }
    } else if (node.nodeType === Node.ELEMENT_NODE) {
      if (node.tagName === 'BR') {
        tokens.push({ type: 'br' });
        return;
      }
      if (!node.textContent.trim() && node.children.length === 0) {
        trailingAnchors.push(node.cloneNode(true));
        return;
      }
      const nextClass = [wrapperClass, node.className].filter(Boolean).join(' ').trim();
      const nextTag = node.tagName === 'STRONG' ? 'STRONG' : tagName;
      for (const child of node.childNodes) {
        walk(child, nextClass, nextTag);
      }
    }
  }

  for (const child of el.childNodes) {
    walk(child, '', '');
  }

  el.innerHTML = '';
  const probes = [];
  for (const tok of tokens) {
    if (tok.type === 'br') {
      probes.push({ type: 'br' });
      el.appendChild(document.createElement('br'));
      continue;
    }
    const span = document.createElement('span');
    span.textContent = tok.text;
    span.style.display = 'inline';
    if (tok.wrapperClass) span.className = tok.wrapperClass;
    if (tok.tagName === 'STRONG') span.style.fontWeight = '700';
    el.appendChild(span);
    probes.push({ type: 'node', span, tok });
  }

  const lines = [];
  let currentLine = [];
  let lastTop = null;

  for (const item of probes) {
    if (item.type === 'br') {
      if (currentLine.length) {
        lines.push(currentLine);
        currentLine = [];
      }
      lastTop = null;
      continue;
    }
    const rect = item.span.getBoundingClientRect();
    const isWhitespaceOnly = !item.tok.text.trim();
    const top = rect.height > 0 ? rect.top : lastTop;

    if (lastTop !== null && top !== null && Math.abs(top - lastTop) > 10 && !isWhitespaceOnly) {
      lines.push(currentLine);
      currentLine = [item.tok];
      lastTop = top;
    } else {
      currentLine.push(item.tok);
      if (top !== null && !isWhitespaceOnly) lastTop = top;
    }
  }
  if (currentLine.length) lines.push(currentLine);

  el.innerHTML = '';
  const lineEls = [];
  lines.forEach((lineTokens, idx) => {
    const mask = document.createElement('span');
    mask.className = 'ln-mask';
    const ln = document.createElement('span');
    ln.className = 'ln';

    let prev = null;
    for (const tok of lineTokens) {
      if (prev && prev.wrapperClass === tok.wrapperClass && prev.tagName === tok.tagName) {
        prev.el.textContent += tok.text;
      } else {
        const chunk = document.createElement(tok.tagName === 'STRONG' ? 'strong' : 'span');
        if (tok.wrapperClass) chunk.className = tok.wrapperClass;
        chunk.textContent = tok.text;
        ln.appendChild(chunk);
        prev = { wrapperClass: tok.wrapperClass, tagName: tok.tagName, el: chunk };
      }
    }

    if (idx === lines.length - 1 && trailingAnchors.length) {
      for (const anchor of trailingAnchors) {
        ln.appendChild(anchor);
      }
    }

    mask.appendChild(ln);
    el.appendChild(mask);
    lineEls.push(ln);
  });

  el._lineEls = lineEls;
  el.dataset.linesSplit = '1';
}

/** 使用 WAAPI 硬件合成器运行顺滑斜切弹性揭示 */
function revealLines(container, immediate = false) {
  const targets = container.querySelectorAll('[data-reveal="lines"]');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let lineIdx = 0;

  targets.forEach((target) => {
    splitElementLines(target);
    const lns = target._lineEls || [];
    lns.forEach((ln) => {
      if (ln._waapi) ln._waapi.cancel();
      if (immediate || reduced) {
        ln.style.opacity = '1';
        ln.style.transform = 'translate3d(0, 0, 0) rotate(0deg)';
        return;
      }

      const delay = lineIdx * 72;
      lineIdx++;
      ln._waapi = ln.animate(
        [
          { opacity: 0, transform: 'translate3d(0, 118%, 0) rotate(2deg)' },
          { opacity: 1, offset: 0.35 },
          { opacity: 1, transform: 'translate3d(0, -3%, 0) rotate(-0.2deg)', offset: 0.72 },
          { opacity: 1, transform: 'translate3d(0, 0, 0) rotate(0deg)' },
        ],
        {
          duration: 860,
          delay,
          easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
          fill: 'both',
        }
      );
    });
  });

  // 同步温和淡入当前区域的双语微注脚
  container.querySelectorAll('.zh-note').forEach((note) => {
    if (note._waapi) note._waapi.cancel();
    if (immediate || reduced) {
      note.style.opacity = '';
      note.style.transform = '';
      return;
    }
    note._waapi = note.animate(
      [
        { opacity: 0, transform: 'translate3d(0, 10px, 0)' },
        { opacity: 0.62, transform: 'translate3d(0, 0, 0)' },
      ],
      {
        duration: 640,
        delay: Math.min(360, lineIdx * 65 + 80),
        easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
        fill: 'both',
      }
    );
  });
}

function resetLines(container) {
  container.querySelectorAll('.ln').forEach((ln) => {
    if (ln._waapi) ln._waapi.cancel();
    ln.style.opacity = '0';
    ln.style.transform = 'translate3d(0, 118%, 0) rotate(2deg)';
  });
  container.querySelectorAll('.zh-note').forEach((note) => {
    if (note._waapi) note._waapi.cancel();
    note.style.opacity = '0';
  });
}

/* ==========================================================================
   物理主角：橙色圆点 (.dot) — 蓄力下蹲 + 抛物线 + 二次落地弹跳 + 指针轻闪躲
   ========================================================================== */

class DotActor {
  constructor(el) {
    this.el = el;
    this.x = window.innerWidth * 0.5;
    this.y = window.innerHeight * 0.5;
    this.vx = 0;
    this.vy = 0;
    this.targetX = this.x;
    this.targetY = this.y;
    this.radiusMul = 1;
    this.targetRadiusMul = 1;
    this.impactSquash = 0;
    this.impactVel = 0;
    this.jump = null; // { phase: 'crouch' | 'flight' | 'hop', ... }
    this.visible = false;
    this.anchorSelector = '.h-slot';
    this.ropeHopTimer = 0;
    this.ropeHopY = 0;
    this.pointerX = -9999;
    this.pointerY = -9999;

    window.addEventListener(
      'pointermove',
      (e) => {
        this.pointerX = e.clientX;
        this.pointerY = e.clientY;
      },
      { passive: true }
    );
  }

  getBaseDiameter() {
    return clamp(Math.min(window.innerWidth, window.innerHeight) * 0.0175, 13, 20);
  }

  snapToSelector(sel, radiusMul = 1) {
    this.anchorSelector = sel;
    this.radiusMul = radiusMul;
    this.targetRadiusMul = radiusMul;
    this.jump = null;
    const pt = this.measureAnchor(sel);
    if (pt) {
      this.x = this.targetX = pt.x;
      this.y = this.targetY = pt.y;
      this.vx = 0;
      this.vy = 0;
    }
  }

  measureAnchor(sel) {
    const node = document.querySelector(sel);
    if (!node) return null;
    const r = node.getBoundingClientRect();
    if (r.width === 0 && r.height === 0 && r.left === 0 && r.top === 0) return null;
    return { x: r.left + r.width * 0.5, y: r.top + r.height * 0.5 };
  }

  show() {
    this.visible = true;
    this.el.classList.add('is-visible');
  }

  hide() {
    this.visible = false;
    this.el.classList.remove('is-visible');
  }

  triggerImpact(strength = 0.42) {
    this.impactVel -= strength * 13;
  }

  jumpToSelector(sel, { arc = 110, duration = 560, radiusMul = 1, crouch = true, onLand } = {}) {
    this.anchorSelector = sel;
    this.targetRadiusMul = radiusMul;
    const pt = this.measureAnchor(sel);
    if (!pt) return;
    this.targetX = pt.x;
    this.targetY = pt.y;

    this.jump = {
      phase: crouch ? 'crouch' : 'flight',
      crouchDur: 72,
      flightDur: duration,
      hopDur: 230,
      hopH: Math.max(14, arc * 0.16),
      sx: this.x,
      sy: this.y,
      tx: pt.x,
      ty: pt.y,
      arc,
      start: performance.now(),
      onLand,
    };
  }

  moveToSelector(sel, { arc = 76, duration = 520, radiusMul = 1, useArc = false, onLand } = {}) {
    this.anchorSelector = sel;
    this.targetRadiusMul = radiusMul;
    if (useArc) {
      this.jumpToSelector(sel, { arc, duration, radiusMul, crouch: true, onLand });
      return;
    }
    this.jump = null;
    const pt = this.measureAnchor(sel);
    if (pt) {
      this.targetX = pt.x;
      this.targetY = pt.y;
    }
  }

  update(dt, now, activeSceneId, activeSub) {
    if (!this.visible) return;

    const latest = this.measureAnchor(this.anchorSelector);
    if (latest) {
      this.targetX = latest.x;
      this.targetY = latest.y;
      if (this.jump) {
        this.jump.tx = latest.x;
        this.jump.ty = latest.y;
      }
    }

    let stretch = 1;
    let angle = 0;
    let crouchScaleX = 1;
    let crouchScaleY = 1;
    let extraY = 0;

    if (this.jump) {
      if (this.jump.phase === 'crouch') {
        const p = clamp((now - this.jump.start) / this.jump.crouchDur, 0, 1);
        const s = Math.sin(p * Math.PI);
        crouchScaleX = 1 + 0.34 * s;
        crouchScaleY = 1 - 0.32 * s;
        extraY = 3.5 * s;
        if (p >= 1) {
          this.jump.phase = 'flight';
          this.jump.start = now;
          this.jump.sx = this.x;
          this.jump.sy = this.y;
        }
      } else if (this.jump.phase === 'flight') {
        const p = clamp((now - this.jump.start) / this.jump.flightDur, 0, 1);
        const e = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
        const nx = lerp(this.jump.sx, this.jump.tx, e);
        const ny = lerp(this.jump.sy, this.jump.ty, e) - 4 * this.jump.arc * p * (1 - p);
        this.vx = (nx - this.x) / Math.max(dt, 0.008);
        this.vy = (ny - this.y) / Math.max(dt, 0.008);
        this.x = nx;
        this.y = ny;

        const speed = Math.hypot(this.vx, this.vy);
        stretch = 1 + Math.min(0.4, speed * 0.00038);
        angle = Math.atan2(this.vy, this.vx);

        if (p >= 1) {
          const cb = this.jump.onLand;
          this.vx = 0;
          this.vy = 0;
          this.triggerImpact(0.48);
          if (cb) cb();
          this.jump.phase = 'hop';
          this.jump.start = now;
        }
      } else if (this.jump.phase === 'hop') {
        const p = clamp((now - this.jump.start) / this.jump.hopDur, 0, 1);
        this.x = lerp(this.x, this.targetX, 0.35);
        this.y = lerp(this.y, this.targetY, 0.35);
        extraY = -4 * this.jump.hopH * p * (1 - p);
        if (p >= 1) {
          this.jump = null;
          this.triggerImpact(0.2);
        }
      }
    } else {
      // 柔和的鼠标靠近微磁力闪躲
      let goalX = this.targetX;
      let goalY = this.targetY;
      const mdx = this.targetX - this.pointerX;
      const mdy = this.targetY - this.pointerY;
      const mDist = Math.hypot(mdx, mdy);
      if (mDist > 1 && mDist < 72) {
        const push = (1 - mDist / 72) * 14;
        goalX += (mdx / mDist) * push;
        goalY += (mdy / mDist) * push;
      }

      // 2D 欠阻尼弹簧 (丝滑 Q 弹)
      const k = 520;
      const d = 22;
      const ax = (goalX - this.x) * k - this.vx * d;
      const ay = (goalY - this.y) * k - this.vy * d;
      this.vx += ax * dt;
      this.vy += ay * dt;
      this.x += this.vx * dt;
      this.y += this.vy * dt;

      const speed = Math.hypot(this.vx, this.vy);
      if (speed > 10) {
        stretch = 1 + Math.min(0.32, speed * 0.00034);
        angle = Math.atan2(this.vy, this.vx);
      }
    }

    // 第 2 幕隔离绳外轻快跃动
    if (activeSceneId === 'c2' && activeSub === 1 && !this.jump) {
      this.ropeHopTimer += dt;
      const cycle = this.ropeHopTimer % 2.4;
      if (cycle < 0.5) {
        const hp = cycle / 0.5;
        this.ropeHopY = -4 * 36 * hp * (1 - hp);
      } else {
        this.ropeHopY = 0;
      }
    } else {
      this.ropeHopY = 0;
      this.ropeHopTimer = 0;
    }

    // 柔和生命呼吸脉动
    const pulse = 1 + 0.025 * Math.sin(now * 0.0032);

    this.radiusMul = lerp(this.radiusMul, this.targetRadiusMul, clamp(dt * 9, 0, 1));
    const sqAcc = -540 * this.impactSquash - 14 * this.impactVel;
    this.impactVel += sqAcc * dt;
    this.impactSquash += this.impactVel * dt;

    const base = this.getBaseDiameter() * this.radiusMul * pulse;
    const scaleBase = base / 16;
    const sx = scaleBase * stretch * crouchScaleX * (1 - this.impactSquash * 0.48);
    const sy = scaleBase * (1 / Math.sqrt(stretch)) * crouchScaleY * (1 + this.impactSquash * 0.56);

    this.el.style.transform = `translate3d(${this.x.toFixed(2)}px, ${(this.y + extraY + this.ropeHopY).toFixed(2)}px, 0) rotate(${angle.toFixed(4)}rad) scale(${sx.toFixed(3)}, ${sy.toFixed(3)})`;
  }
}

/* ==========================================================================
   原创左上角星瞳罗盘：60fps 视线追踪 + 眨眼 + 点击旋转重置
   ========================================================================== */

class CompassEye {
  constructor(buttonEl, pupilGroup, eyelidEl, dotActor) {
    this.btn = buttonEl;
    this.pupilGroup = pupilGroup;
    this.eyelid = eyelidEl;
    this.dot = dotActor;
    this.px = 0;
    this.py = 0;
    this.pointerX = window.innerWidth * 0.5;
    this.pointerY = window.innerHeight * 0.5;
    this.lastPointerAt = 0;
    this.spinAngle = 0;
    this.spinning = false;

    window.addEventListener(
      'pointermove',
      (e) => {
        this.pointerX = e.clientX;
        this.pointerY = e.clientY;
        this.lastPointerAt = performance.now();
      },
      { passive: true }
    );

    this.scheduleBlink();
  }

  scheduleBlink() {
    const wait = 3200 + Math.random() * 3800;
    setTimeout(() => {
      this.blink();
      this.scheduleBlink();
    }, wait);
  }

  blink() {
    if (!this.eyelid) return;
    this.eyelid.setAttribute('opacity', '1');
    setTimeout(() => {
      this.eyelid.setAttribute('opacity', '0');
    }, 125);
  }

  spinOnce() {
    this.spinning = true;
    animateValue(
      680,
      (p) => {
        this.spinAngle = EASE.expoInOut(p) * 540;
        this.btn.style.transform = `rotate(${Math.sin(p * Math.PI) * -20}deg) scale(${1 + Math.sin(p * Math.PI) * 0.12})`;
      },
      () => {
        this.spinning = false;
        this.spinAngle = 0;
        this.btn.style.transform = '';
      }
    );
  }

  update(dt, now) {
    if (!this.pupilGroup) return;
    const rect = this.btn.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;

    const usePointer = now - this.lastPointerAt < 2000;
    const tx = usePointer ? this.pointerX : this.dot.x;
    const ty = usePointer ? this.pointerY : this.dot.y;

    const dx = tx - cx;
    const dy = ty - cy;
    const dist = Math.hypot(dx, dy) || 1;
    const reach = Math.min(1, dist / 240);
    const goalX = (dx / dist) * 5.2 * reach;
    const goalY = (dy / dist) * 3.0 * reach;

    const alpha = 1 - Math.exp(-(dt * 1000) / 115);
    this.px = lerp(this.px, goalX, alpha);
    this.py = lerp(this.py, goalY, alpha);

    if (this.spinning) {
      this.pupilGroup.setAttribute(
        'transform',
        `translate(${this.px.toFixed(2)}, ${this.py.toFixed(2)}) rotate(${this.spinAngle.toFixed(1)}, 40, 40)`
      );
    } else {
      this.pupilGroup.setAttribute('transform', `translate(${this.px.toFixed(2)}, ${this.py.toFixed(2)})`);
    }
  }
}

/* ==========================================================================
   60fps 丝滑有机环境微动与三层鼠标视差（彻底消除生硬跳帧感）
   ========================================================================== */

class AmbientMotion {
  constructor() {
    this.reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.mx = 0;
    this.my = 0;
    this.targetMx = 0;
    this.targetMy = 0;

    this.plant = document.getElementById('hero-plant');
    this.heroArchFig = document.getElementById('hero-architect-figure');

    window.addEventListener(
      'pointermove',
      (e) => {
        this.targetMx = (e.clientX / window.innerWidth - 0.5) * 2;
        this.targetMy = (e.clientY / window.innerHeight - 0.5) * 2;
      },
      { passive: true }
    );
  }

  update(dt, now, activeSceneId) {
    if (this.reduced) return;

    // 丝滑低通滤波更新三层视差 CSS 变量
    const alpha = 1 - Math.exp(-(dt * 1000) / 180);
    this.mx = lerp(this.mx, this.targetMx, alpha);
    this.my = lerp(this.my, this.targetMy, alpha);
    document.documentElement.style.setProperty('--mx', this.mx.toFixed(4));
    document.documentElement.style.setProperty('--my', this.my.toFixed(4));

    const t = now * 0.001;

    if (activeSceneId === 'hero') {
      if (this.plant) {
        const skew = 1.05 * Math.sin(t * 1.15) + 0.35 * Math.sin(t * 2.4 + 1.2);
        this.plant.querySelector('img').style.transform = `skewX(${skew.toFixed(3)}deg)`;
      }
      if (this.heroArchFig) {
        const breath = 1 + 0.004 * Math.sin(t * 1.45);
        this.heroArchFig.style.transform = `scale(${breath.toFixed(4)})`;
      }
    }
  }
}

/* ==========================================================================
   第 5 幕：交互式 2D 刚体碰撞与抛掷拼贴台（4 件无框透明物件 + 4 枚崩塌文字刚体）
   ========================================================================== */

class CollagePhysics {
  constructor(arenaEl, dotActor) {
    this.arena = arenaEl;
    this.dot = dotActor;
    this.active = false;
    this.dropped = false;
    this.dragBody = null;
    const nodes = Array.from(arenaEl.querySelectorAll('.c5-prop, .c5-chip'));
    this.bodies = nodes.map((el, idx) => ({
      el,
      idx,
      isChip: el.classList.contains('c5-chip'),
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      angle: (idx - 3.5) * 6,
      va: 0,
      r: el.classList.contains('c5-chip') ? 46 : 64,
      halfW: 64,
      halfH: 64,
      dragging: false,
      lastMoveTime: 0,
    }));

    this.bindEvents();
  }

  bindEvents() {
    this.bodies.forEach((b) => {
      b.el.addEventListener('pointerdown', (e) => {
        if (!this.active) return;
        e.preventDefault();
        e.stopPropagation();
        b.dragging = true;
        b.el.classList.add('is-dragging');
        b.el.setPointerCapture(e.pointerId);
        b.vx = 0;
        b.vy = 0;
        b.va = 0;
        b.grabDx = b.x - e.clientX;
        b.grabDy = b.y - e.clientY;
        b.lastMoveTime = performance.now();
        this.dragBody = b;
      });

      b.el.addEventListener('pointermove', (e) => {
        if (!b.dragging) return;
        const now = performance.now();
        const dt = Math.max(0.008, (now - b.lastMoveTime) / 1000);
        const nx = e.clientX + b.grabDx;
        const ny = e.clientY + b.grabDy;
        b.vx = clamp((nx - b.x) / dt, -2200, 2200);
        b.vy = clamp((ny - b.y) / dt, -2200, 2200);
        b.x = nx;
        b.y = ny;
        b.lastMoveTime = now;
      });

      const release = () => {
        if (!b.dragging) return;
        b.dragging = false;
        b.el.classList.remove('is-dragging');
        b.va = clamp(b.vx * 0.13, -210, 210);
        if (this.dragBody === b) this.dragBody = null;
      };
      b.el.addEventListener('pointerup', release);
      b.el.addEventListener('pointercancel', release);
    });
  }

  measureBody(b) {
    const bw = b.el.offsetWidth || (b.isChip ? 132 : 146);
    const bh = b.el.offsetHeight || (b.isChip ? 38 : 146);
    b.halfW = bw * 0.5;
    b.halfH = bh * 0.5;
    b.r = b.isChip ? Math.max(26, Math.min(bw * 0.34, 54)) : Math.max(bw, bh) * 0.42;
  }

  activate(dropNow) {
    this.active = true;
    const w = this.arena.clientWidth || window.innerWidth;

    if (!this.dropped || dropNow) {
      this.dropped = true;
      const props = this.bodies.filter((b) => !b.isChip);
      const chips = this.bodies.filter((b) => b.isChip);

      const spread = Math.min(w * 0.68, 760);
      const startX = (w - spread) * 0.5;
      const pCount = Math.max(1, props.length - 1);
      props.forEach((b, i) => {
        this.measureBody(b);
        b.x = startX + (spread / pCount) * i;
        b.y = -95 - i * 85;
        b.vx = (Math.random() - 0.5) * 140;
        b.vy = 190 + Math.random() * 140;
        b.angle = (Math.random() - 0.5) * 20;
        b.va = (Math.random() - 0.5) * 65;
      });

      const cSpread = Math.min(w * 0.62, 680);
      const cStartX = (w - cSpread) * 0.5;
      const cCount = Math.max(1, chips.length - 1);
      chips.forEach((b, i) => {
        this.measureBody(b);
        b.x = cStartX + (cSpread / cCount) * i + (Math.random() - 0.5) * 32;
        b.y = -210 - i * 70;
        b.vx = (Math.random() - 0.5) * 180;
        b.vy = 140 + Math.random() * 130;
        b.angle = (Math.random() - 0.5) * 26;
        b.va = (Math.random() - 0.5) * 95;
      });
    }
  }

  deactivate() {
    this.active = false;
    this.dropped = false;
    this.dragBody = null;
    this.bodies.forEach((b) => {
      b.dragging = false;
      b.el.classList.remove('is-dragging');
    });
  }

  update(dt) {
    if (!this.active) return;
    const w = this.arena.clientWidth || window.innerWidth;
    const h = this.arena.clientHeight || window.innerHeight;
    const floorY = h - Math.max(128, Math.min(156, h * 0.18));
    const topWall = 96;
    const gravity = 1420;

    for (const b of this.bodies) {
      this.measureBody(b);
      if (!b.dragging) {
        b.vy += gravity * dt;
        b.vx *= 0.994;
        b.vy *= 0.996;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.angle += b.va * dt;
        b.va *= 0.976;

        const sidePad = b.halfW + 14;
        if (b.x < sidePad) {
          b.x = sidePad;
          b.vx = Math.abs(b.vx) * 0.54;
        } else if (b.x > w - sidePad) {
          b.x = w - sidePad;
          b.vx = -Math.abs(b.vx) * 0.54;
        }

        const botPad = b.isChip ? b.halfH + 4 : b.r;
        if (b.y > floorY - botPad) {
          b.y = floorY - botPad;
          if (Math.abs(b.vy) > 90) {
            b.vy = -b.vy * 0.38;
          } else {
            b.vy = 0;
          }
          b.vx *= 0.87;
          b.va *= 0.78;
        } else if (b.y < topWall + b.halfH) {
          b.y = topWall + b.halfH;
          b.vy = Math.abs(b.vy) * 0.45;
        }
      }

      if (this.dot.visible) {
        const dx = b.x - this.dot.x;
        const dy = b.y - this.dot.y;
        const dist = Math.hypot(dx, dy);
        const minD = b.r + 12;
        if (dist > 0.1 && dist < minD && Math.hypot(b.vx, b.vy) > 120) {
          this.dot.triggerImpact(0.5);
          this.dot.vx -= (dx / dist) * 190;
          this.dot.vy -= (dy / dist) * 190;
        }
      }
    }

    for (let i = 0; i < this.bodies.length; i++) {
      for (let j = i + 1; j < this.bodies.length; j++) {
        const a = this.bodies[i];
        const b = this.bodies[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy);
        const minD = a.r + b.r;
        if (dist > 0.01 && dist < minD) {
          const nx = dx / dist;
          const ny = dy / dist;
          const overlap = minD - dist;
          if (!a.dragging && !b.dragging) {
            a.x -= nx * overlap * 0.5;
            a.y -= ny * overlap * 0.5;
            b.x += nx * overlap * 0.5;
            b.y += ny * overlap * 0.5;
          } else if (a.dragging) {
            b.x += nx * overlap;
            b.y += ny * overlap;
          } else {
            a.x -= nx * overlap;
            a.y -= ny * overlap;
          }
          const rvx = b.vx - a.vx;
          const rvy = b.vy - a.vy;
          const velAlongNormal = rvx * nx + rvy * ny;
          if (velAlongNormal < 0) {
            const jImpulse = -(1 + 0.44) * velAlongNormal * 0.5;
            if (!a.dragging) {
              a.vx -= jImpulse * nx;
              a.vy -= jImpulse * ny;
            }
            if (!b.dragging) {
              b.vx += jImpulse * nx;
              b.vy += jImpulse * ny;
            }
          }
        }
      }
    }

    for (const b of this.bodies) {
      b.el.style.transform = `translate3d(${(b.x - b.halfW).toFixed(1)}px, ${(b.y - b.halfH).toFixed(1)}px, 0) rotate(${b.angle.toFixed(1)}deg)`;
    }
  }
}

/* ==========================================================================
   主体验指挥器（丝滑跨幕转场 + 滚轮橡皮筋反馈 + WAAPI 编排）
   ========================================================================== */

class FutureExperience {
  constructor() {
    this.isReading = document.documentElement.classList.contains('reading');
    if (this.isReading) {
      this.initReadMode();
      return;
    }

    this.sceneEls = new Map();
    document.querySelectorAll('.scene').forEach((s) => this.sceneEls.set(s.dataset.scene, s));

    this.hudCrumb = document.getElementById('hud-crumb');
    this.hudWatch = document.getElementById('hud-watch');
    this.hudWatchLabel = document.getElementById('hud-watch-label') || this.hudWatch;
    this.hudIndex = document.getElementById('hud-index');
    this.hudIndexLabel = document.getElementById('hud-index-label');
    this.hudZhToggle = document.getElementById('hud-zh-toggle');
    this.progressBar = document.getElementById('beat-progress-bar');
    this.indexOverlay = document.getElementById('index-overlay');
    this.indexGrid = document.getElementById('index-grid');
    this.irisWash = document.getElementById('iris-wash');

    this.dot = new DotActor(document.getElementById('dot'));
    this.compassEye = new CompassEye(
      document.getElementById('hud-compass'),
      document.getElementById('compass-pupil-group'),
      document.getElementById('compass-eyelid'),
      this.dot
    );
    this.ambient = new AmbientMotion();
    this.theaters = new SceneTheaters();
    this.collage = new CollagePhysics(document.getElementById('c5-arena'), this.dot);

    this.rawDialog = document.getElementById('raw-md-dialog');
    this.rawBody = document.getElementById('raw-body');
    this.rawBody.textContent = RAW_MARKDOWN;

    this.currentBeatIdx = 0;
    this.isPlayingIntro = true;
    this.isTransitioning = false;
    this.isWatching = false;
    this.watchTimer = 0;
    this.watchKickTimer = 0;
    this.idleTimer = 0;

    // macOS 鼠标/触控板惯性尾迹吸收与静默间隙手势隔离状态机（彻底根治连跳两幕）
    this.wheelAcc = 0;
    this.wheelPhase = 'idle'; // 'idle' | 'absorbing'
    this.wheelLastDir = 0;
    this.wheelLockUntil = 0;
    this.wheelRevUnlockAt = 0;
    this.wheelMinAbs = Infinity;
    this.wheelIdleTimer = 0;
    this.touchStartY = null;
    this.leaveTimers = new WeakMap();

    this.idleHintEl = this.createIdleHint();
    this.buildIndexDeck();
    this.bindControls();
    this.setupDialogFallback();
    this.boot();
  }

  initReadMode() {
    document.body.classList.remove('is-loading');
    const pre = document.getElementById('read-pre');
    if (pre) pre.textContent = RAW_MARKDOWN;
  }

  createIdleHint() {
    const div = document.createElement('div');
    div.className = 'hud-hint';
    div.setAttribute('aria-hidden', 'true');
    div.innerHTML = '<span>scroll</span><span class="hud-hint-bar"></span>';
    document.body.appendChild(div);
    return div;
  }

  async boot() {
    this.futureChars = splitChars(document.getElementById('h-future'));
    this.mdChars = splitChars(document.getElementById('h-md'));

    const fontsWait = document.fonts ? document.fonts.ready : Promise.resolve();
    const heroImgs = Array.from(document.querySelectorAll('.scene-hero img')).map((img) =>
      img.decode ? img.decode().catch(() => {}) : Promise.resolve()
    );
    await Promise.race([Promise.all([fontsWait, ...heroImgs]), new Promise((r) => setTimeout(r, 2000))]);

    document.body.classList.remove('is-loading');
    this.startLoop();
    this.playHeroIntro();
  }

  playHeroIntro() {
    this.isPlayingIntro = true;
    this.goToBeat(0, { skipReveal: true, instant: true });

    const hero = this.sceneEls.get('hero');
    const quoteLines = Array.from(document.querySelectorAll('#hero-quote p'));
    const metaEls = [
      document.getElementById('hero-meta-left'),
      document.getElementById('hero-meta-right'),
    ];
    const hint = document.getElementById('hero-scroll-hint');

    [...this.futureChars, ...this.mdChars].forEach((ch) => {
      if (ch._waapi) ch._waapi.cancel();
      ch.style.opacity = '0';
      ch.style.transform = 'scaleY(0) scaleX(1.25)';
    });
    quoteLines.forEach((p) => {
      if (p._waapi) p._waapi.cancel();
      p.style.opacity = '0';
    });
    metaEls.forEach((m) => {
      if (m._waapi) m._waapi.cancel();
      m.style.opacity = '0';
    });
    if (hint) hint.style.opacity = '0';

    // 从主角手捧玻璃棱镜中心位置起跳！
    this.dot.hide();
    this.dot.snapToSelector('#hero-prism-pin', 0.92);
    const startPt = this.dot.measureAnchor('#hero-prism-pin') || {
      x: window.innerWidth * 0.6,
      y: window.innerHeight * 0.62,
    };

    const maxR = Math.hypot(
      Math.max(startPt.x, window.innerWidth - startPt.x),
      Math.max(startPt.y, window.innerHeight - startPt.y)
    );
    hero.style.clipPath = `circle(0px at ${startPt.x}px ${startPt.y}px)`;

    // t = 160ms: 棱镜中央橙点点亮微震
    setTimeout(() => {
      this.dot.show();
      this.dot.triggerImpact(0.55);
    }, 160);

    // t = 380ms: Radial Iris 从棱镜中心展开整面皇家蓝画布
    setTimeout(() => {
      animateValue(
        820,
        (p) => {
          const r = EASE.expoIn(p) * (maxR + 10);
          hero.style.clipPath = `circle(${r.toFixed(1)}px at ${startPt.x}px ${startPt.y}px)`;
        },
        () => {
          hero.style.clipPath = '';
        }
      );
    }, 380);

    // t = 980ms: FUTURE 逐字 WAAPI 真实弹性过冲跃出
    setTimeout(() => {
      this.futureChars.forEach((ch, i) => {
        ch._waapi = ch.animate(
          [
            { opacity: 0, transform: 'scaleY(0) scaleX(1.26)' },
            { opacity: 1, offset: 0.15 },
            { opacity: 1, transform: 'scaleY(1.1) scaleX(0.95)', offset: 0.56 },
            { opacity: 1, transform: 'scaleY(0.97) scaleX(1.02)', offset: 0.78 },
            { opacity: 1, transform: 'scaleY(1) scaleX(1)' },
          ],
          {
            duration: 840,
            delay: i * 58,
            easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
            fill: 'both',
          }
        );
      });
    }, 980);

    // t = 1400ms: md 斜体衬线弹性弹出
    setTimeout(() => {
      this.mdChars.forEach((ch, i) => {
        ch._waapi = ch.animate(
          [
            { opacity: 0, transform: 'scaleY(0) scaleX(1.24)' },
            { opacity: 1, offset: 0.15 },
            { opacity: 1, transform: 'scaleY(1.08) scaleX(0.96)', offset: 0.58 },
            { opacity: 1, transform: 'scaleY(1) scaleX(1)' },
          ],
          {
            duration: 780,
            delay: i * 58,
            easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
            fill: 'both',
          }
        );
      });
    }, 1400);

    // t = 1920ms: 棱镜中的橙点蓄力下蹲 -> 高抛跃入 FUTURE.md 句号槽位 + 二次弹跳 + 字母下沉微震
    setTimeout(() => {
      this.dot.jumpToSelector('#h-slot', {
        arc: Math.min(window.innerHeight * 0.24, 210),
        duration: 580,
        radiusMul: 1,
        crouch: true,
        onLand: () => {
          const title = document.querySelector('.h-title');
          if (title) {
            title.animate(
              [
                { transform: 'translate3d(0, 0, 0)' },
                { transform: 'translate3d(0, 9px, 0)', offset: 0.18 },
                { transform: 'translate3d(0, -3px, 0)', offset: 0.55 },
                { transform: 'translate3d(0, 0, 0)' },
              ],
              { duration: 540, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
            );
          }
        },
      });
    }, 1920);

    // t = 2520ms: 底部题记行与元数据丝滑浮现
    setTimeout(() => {
      quoteLines.forEach((pEl, i) => {
        pEl._waapi = pEl.animate(
          [
            { opacity: 0, transform: 'translate3d(0, 14px, 0)' },
            { opacity: 1, transform: 'translate3d(0, 0, 0)' },
          ],
          { duration: 720, delay: i * 105, easing: 'cubic-bezier(0.16, 1, 0.3, 1)', fill: 'both' }
        );
      });
      metaEls.forEach((m, i) => {
        m._waapi = m.animate(
          [
            { opacity: 0, transform: 'translate3d(0, 10px, 0)' },
            { opacity: 1, transform: 'translate3d(0, 0, 0)' },
          ],
          { duration: 640, delay: 110 + i * 90, easing: 'cubic-bezier(0.16, 1, 0.3, 1)', fill: 'both' }
        );
      });
    }, 2520);

    // t = 3000ms: 解锁交互
    setTimeout(() => {
      if (hint) {
        hint.animate([{ opacity: 0 }, { opacity: 0.78 }], { duration: 650, fill: 'both' });
      }
      this.isPlayingIntro = false;
    }, 3000);
  }

  goToBeat(idx, { skipReveal = false, useArc = false, instant = false } = {}) {
    const clampedIdx = clamp(idx, 0, BEATS.length - 1);
    const prevBeat = BEATS[this.currentBeatIdx];
    const nextBeat = BEATS[clampedIdx];
    const dir = clampedIdx >= this.currentBeatIdx ? 'forward' : 'backward';
    this.currentBeatIdx = clampedIdx;
    this.idleTimer = 0;
    this.hideIdleHint();
    this.resetDragOffset();

    const sceneChanged = !prevBeat || prevBeat.sceneId !== nextBeat.sceneId || skipReveal;

    if (sceneChanged) {
      const prevEl = prevBeat ? this.sceneEls.get(prevBeat.sceneId) : null;
      const nextEl = this.sceneEls.get(nextBeat.sceneId);

      // 清理所有既非 prev 也非 next 的场景
      this.sceneEls.forEach((el, id) => {
        if (id !== nextBeat.sceneId && el !== prevEl) {
          this.cleanupScene(el);
        }
      });

      // 旧场景执行方向性丝滑离场过渡（而非瞬间消失）
      if (prevEl && prevEl !== nextEl) {
        if (instant) {
          this.cleanupScene(prevEl);
        } else {
          prevEl.dataset.dir = dir;
          prevEl.classList.remove('is-active');
          prevEl.classList.add('is-leaving');
          const oldTimer = this.leaveTimers.get(prevEl);
          if (oldTimer) clearTimeout(oldTimer);
          this.leaveTimers.set(
            prevEl,
            setTimeout(() => this.cleanupScene(prevEl), 680)
          );
        }
      }

      // 新场景带方向与景深/分屏转场优雅进入
      if (nextEl) {
        const oldTimer = this.leaveTimers.get(nextEl);
        if (oldTimer) {
          clearTimeout(oldTimer);
          this.leaveTimers.delete(nextEl);
        }
        nextEl.classList.remove('is-leaving');

        if (!instant && prevEl && prevEl !== nextEl) {
          nextEl.dataset.dir = dir;
          nextEl.dataset.transition = nextBeat.transition || 'lift';
          nextEl.classList.add('is-pre-enter');
          nextEl.getBoundingClientRect(); // 强制一次样式同步提交起始帧
          requestAnimationFrame(() => {
            nextEl.classList.remove('is-pre-enter');
            nextEl.classList.add('is-active');
          });
        } else {
          nextEl.classList.remove('is-pre-enter');
          nextEl.classList.add('is-active');
        }
      }

      if (nextBeat.sceneId === 'c5') {
        this.collage.activate(nextBeat.sub >= 1);
      } else {
        this.collage.deactivate();
      }

      if (nextBeat.sceneId === 'notes') {
        this.updateNotepad(nextBeat.sub);
      }

      document.body.dataset.hud = nextBeat.hud;
      document.body.classList.toggle('on-pink', nextBeat.room === '#ffabc8');

      if (nextBeat.crumb) {
        this.hudCrumb.classList.add('is-shown');
        scrambleText(this.hudCrumb, nextBeat.crumb, 600);
      } else {
        this.hudCrumb.classList.remove('is-shown');
        this.hudCrumb.textContent = '';
      }

      this.updateIndexCurrent(nextBeat.sceneId);
      this.theaters.onSceneChange(nextBeat.sceneId);
    }

    const activeEl = this.sceneEls.get(nextBeat.sceneId);
    if (activeEl) {
      const beatGroups = activeEl.querySelectorAll('[data-beat-group]');
      beatGroups.forEach((grp) => {
        const minSub = Number(grp.dataset.beatGroup);
        const visible = nextBeat.sub >= minSub;
        const wasHidden = grp.dataset.shown !== '1';
        grp.style.opacity = visible ? '1' : '0';
        grp.style.pointerEvents = visible ? 'auto' : 'none';

        if (visible && wasHidden) {
          grp.dataset.shown = '1';
          if (!skipReveal) revealLines(grp);
          const props = grp.classList.contains('stage-prop')
            ? [grp]
            : Array.from(grp.querySelectorAll('.stage-prop'));
          requestAnimationFrame(() => props.forEach((p) => p.classList.add('is-prop-shown')));
        } else if (!visible) {
          grp.dataset.shown = '0';
          resetLines(grp);
          const props = grp.classList.contains('stage-prop')
            ? [grp]
            : Array.from(grp.querySelectorAll('.stage-prop'));
          props.forEach((p) => p.classList.remove('is-prop-shown'));
        }
      });

      // 非 beat-group 直属的舞台道具（如幕 ? 水龙头、幕 07 桌台与主角）
      activeEl.querySelectorAll('.stage-prop').forEach((prop) => {
        if (!prop.closest('[data-beat-group]')) {
          requestAnimationFrame(() => prop.classList.add('is-prop-shown'));
        }
      });

      if (beatGroups.length === 0 && !skipReveal) {
        revealLines(activeEl);
      }

      if (nextBeat.sceneId === 'c5' && nextBeat.sub === 1) {
        this.collage.activate(true);
      }
      if (nextBeat.sceneId === 'notes') {
        this.updateNotepad(nextBeat.sub);
      }
    }

    this.updateProgressBar(0);

    if (!skipReveal) {
      requestAnimationFrame(() => {
        this.dot.show();
        const hitPlate = nextBeat.sceneId === 'c7' && nextBeat.sub === 1;
        this.dot.moveToSelector(nextBeat.anchor, {
          radiusMul: nextBeat.dotRadius,
          useArc: useArc || hitPlate || nextBeat.arc >= 100 || sceneChanged,
          arc: nextBeat.arc || 82,
          duration: 540,
          onLand: hitPlate
            ? () => {
                const plate = document.getElementById('c7-plate');
                if (plate) {
                  plate.classList.add('is-struck');
                  setTimeout(() => plate.classList.remove('is-struck'), 220);
                }
                this.theaters.onPlateStrike();
              }
            : undefined,
        });
      });
    }
  }

  cleanupScene(el) {
    el.classList.remove('is-active', 'is-leaving', 'is-pre-enter');
    resetLines(el);
    el.querySelectorAll('[data-beat-group]').forEach((g) => {
      g.dataset.shown = '0';
    });
    el.querySelectorAll('.stage-prop').forEach((p) => {
      p.classList.remove('is-prop-shown');
    });
  }

  updateNotepad(sub) {
    const stopPane = document.getElementById('notes-stop');
    const startPane = document.getElementById('notes-start');
    if (sub === 0) {
      stopPane.classList.add('is-visible');
      startPane.classList.remove('is-visible', 'is-animated');
      setTimeout(() => stopPane.classList.add('is-animated'), 180);
    } else {
      stopPane.classList.remove('is-visible', 'is-animated');
      startPane.classList.add('is-visible');
      setTimeout(() => startPane.classList.add('is-animated'), 180);
    }
  }

  step(delta) {
    if (this.isPlayingIntro || this.isTransitioning || this.isIndexOpen() || this.rawDialog.open) return;
    const next = this.currentBeatIdx + delta;
    if (next < 0 || next >= BEATS.length) {
      this.resetDragOffset();
      return;
    }
    this.goToBeat(next);
  }

  setDragOffset(px) {
    document.body.classList.add('is-dragging-scroll');
    document.documentElement.style.setProperty('--drag-y', `${px.toFixed(1)}px`);
  }

  resetDragOffset() {
    document.body.classList.remove('is-dragging-scroll');
    document.documentElement.style.setProperty('--drag-y', '0px');
  }

  /* ========================================================================
     Index 12 张 3D 互动扑克墙 & Iris 洗屏跳转
     ======================================================================== */

  buildIndexDeck() {
    this.indexGrid.innerHTML = '';
    const allCards = [...SCENES, FILE_CARD];

    allCards.forEach((item, i) => {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'index-card';
      card.dataset.sceneId = item.id;
      const tilt = ((i % 5) - 2) * 0.9;
      card.style.setProperty('--tilt', `${tilt}deg`);
      card.style.transitionDelay = `${i * 26}ms`;

      const artWrap = document.createElement('div');
      artWrap.className = 'index-card__art';
      if (item.cardBg) artWrap.style.backgroundColor = item.cardBg;
      if (item.cardInvert) artWrap.classList.add('is-invert');

      if (item.cardImg) {
        const img = document.createElement('img');
        img.src = item.cardImg;
        img.alt = item.cardTitle;
        img.loading = 'lazy';
        artWrap.appendChild(img);
      } else if (item.cardType === 'notepad') {
        const np = document.createElement('div');
        np.className = 'index-card__notepad';
        np.innerHTML =
          '<div style="text-decoration:line-through;opacity:.5">AI as a noun</div>' +
          '<div style="background:#ffabc8;display:inline-block;margin-top:8px;padding:2px 5px">ship the mess</div>';
        artWrap.appendChild(np);
      } else if (item.cardType === 'quote') {
        const qt = document.createElement('div');
        qt.className = 'index-card__quote';
        qt.textContent = 'specifically wrong.';
        artWrap.appendChild(qt);
      } else if (item.cardType === 'raw') {
        const rw = document.createElement('pre');
        rw.className = 'index-card__raw';
        rw.textContent = RAW_MARKDOWN.slice(0, 210);
        artWrap.appendChild(rw);
      }

      const num = document.createElement('div');
      num.className = 'index-card__n';
      num.textContent = item.num;

      const title = document.createElement('div');
      title.className = 'index-card__t';
      title.textContent = item.cardTitle;

      const sub = document.createElement('div');
      sub.className = 'index-card__sub';
      sub.textContent = item.cardSub;

      card.append(artWrap, num, title, sub);

      // 3D 扑克牌悬停指针跟手倾角
      card.addEventListener('pointermove', (e) => {
        const rect = card.getBoundingClientRect();
        const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
        const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
        card.style.setProperty('--ry', `${(nx * 7).toFixed(2)}deg`);
        card.style.setProperty('--rx', `${(-ny * 7).toFixed(2)}deg`);
      });
      card.addEventListener('pointerleave', () => {
        card.style.setProperty('--rx', '0deg');
        card.style.setProperty('--ry', '0deg');
      });

      card.addEventListener('click', () => this.handleCardClick(item, card));
      this.indexGrid.appendChild(card);
    });
  }

  updateIndexCurrent(sceneId) {
    this.indexGrid.querySelectorAll('.index-card').forEach((card) => {
      card.classList.toggle('is-current', card.dataset.sceneId === sceneId);
    });
  }

  isIndexOpen() {
    return this.indexOverlay.classList.contains('is-open');
  }

  toggleIndex(force) {
    const open = typeof force === 'boolean' ? force : !this.isIndexOpen();
    this.indexOverlay.classList.toggle('is-open', open);
    document.body.classList.toggle('index-open', open);
    this.hudIndex.setAttribute('aria-expanded', String(open));
    this.hudIndexLabel.textContent = open ? 'close' : 'index';
    if (open && this.isWatching) this.setWatch(false);
  }

  handleCardClick(item, cardEl) {
    if (item.id === 'file') {
      this.toggleIndex(false);
      this.openRawDialog();
      return;
    }

    const targetBeatIdx = BEATS.findIndex((b) => b.sceneId === item.id);
    if (targetBeatIdx < 0) return;

    this.isTransitioning = true;
    cardEl.classList.add('is-flipping');

    const r = cardEl.getBoundingClientRect();
    const cx = r.left + r.width * 0.5;
    const cy = r.top + r.height * 0.5;
    const maxR = Math.hypot(
      Math.max(cx, window.innerWidth - cx),
      Math.max(cy, window.innerHeight - cy)
    );

    this.irisWash.style.background = item.room;
    this.irisWash.style.opacity = '1';
    this.irisWash.style.clipPath = `circle(0px at ${cx}px ${cy}px)`;

    animateValue(
      520,
      (p) => {
        const rad = EASE.expoIn(p) * (maxR + 12);
        this.irisWash.style.clipPath = `circle(${rad.toFixed(1)}px at ${cx}px ${cy}px)`;
      },
      () => {
        cardEl.classList.remove('is-flipping');
        this.toggleIndex(false);

        const sceneBeats = BEATS.filter((b) => b.sceneId === item.id);
        const destIdx = sceneBeats[sceneBeats.length - 1]?.index ?? targetBeatIdx;
        this.goToBeat(destIdx, { instant: true });

        animateValue(
          640,
          (p) => {
            const rad = (1 - EASE.expoInOut(p)) * (maxR + 12);
            this.irisWash.style.clipPath = `circle(${rad.toFixed(1)}px at ${cx}px ${cy}px)`;
          },
          () => {
            this.irisWash.style.opacity = '0';
            this.isTransitioning = false;
          }
        );
      }
    );
  }

  replayFromTop() {
    if (this.isTransitioning || this.isPlayingIntro) return;
    this.setWatch(false);
    this.toggleIndex(false);
    this.compassEye.spinOnce();

    const btnRect = document.getElementById('hud-compass').getBoundingClientRect();
    const mx = btnRect.left + btnRect.width * 0.5;
    const my = btnRect.top + btnRect.height * 0.5;
    const maxR = Math.hypot(
      Math.max(mx, window.innerWidth - mx),
      Math.max(my, window.innerHeight - my)
    );

    this.isTransitioning = true;
    this.irisWash.style.background = '#1d1b1c';
    this.irisWash.style.opacity = '1';

    animateValue(
      540,
      (p) => {
        const rad = (1 - EASE.expoInOut(p)) * (maxR + 10);
        this.irisWash.style.clipPath = `circle(${rad.toFixed(1)}px at ${mx}px ${my}px)`;
      },
      () => {
        this.irisWash.style.opacity = '0';
        this.isTransitioning = false;
        this.playHeroIntro();
      }
    );
  }

  /* ========================================================================
     原生 <dialog> 源码弹窗
     ======================================================================== */

  openRawDialog() {
    if (this.isWatching) this.setWatch(false);
    if (!this.rawDialog.open) {
      this.rawDialog.showModal();
    }
  }

  setupDialogFallback() {
    const dialog = this.rawDialog;
    if (!('closedBy' in HTMLDialogElement.prototype)) {
      const outside = (e) => {
        const r = dialog.getBoundingClientRect();
        return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
      };
      let pressedOutside = false;
      dialog.addEventListener('pointerdown', (e) => {
        pressedOutside = outside(e);
      });
      dialog.addEventListener('pointerup', (e) => {
        if (pressedOutside && outside(e)) dialog.close();
      });
    }

    document.getElementById('raw-close').addEventListener('click', () => dialog.close());

    const copyBtn = document.getElementById('raw-copy');
    copyBtn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(RAW_MARKDOWN);
        copyBtn.textContent = 'copied ✓';
        setTimeout(() => (copyBtn.textContent = 'copy'), 1600);
      } catch {
        copyBtn.textContent = 'select manually';
      }
    });

    document.getElementById('raw-download').addEventListener('click', () => {
      const blob = new Blob([RAW_MARKDOWN], { type: 'text/markdown;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'FUTURE.md';
      a.click();
      URL.revokeObjectURL(url);
    });
  }

  updateProgressBar(subFraction = 0) {
    if (BEATS.length <= 1) {
      this.progressBar.style.width = '0%';
      return;
    }
    const maxIdx = BEATS.length - 1;
    const pos = clamp(this.currentBeatIdx + clamp(subFraction, 0, 1), 0, maxIdx);
    this.progressBar.style.width = `${((pos / maxIdx) * 100).toFixed(2)}%`;
  }

  setWatch(on) {
    clearTimeout(this.watchKickTimer);
    this.watchKickTimer = 0;
    if (on && (this.isIndexOpen() || this.rawDialog.open)) return;

    this.isWatching = on;
    this.watchTimer = 0;
    document.body.classList.toggle('is-watching', on);
    this.hudWatch.setAttribute('aria-pressed', String(on));
    scrambleText(this.hudWatchLabel, on ? 'pause' : 'watch', 300);

    if (on) {
      this.hideIdleHint();
      if (this.currentBeatIdx >= BEATS.length - 1) {
        this.goToBeat(0, { useArc: true });
      } else if (this.isPlayingIntro) {
        this.watchTimer = Math.max(0, (BEATS[0]?.holdMs || 3800) - 900);
      } else if (!this.isTransitioning) {
        this.watchKickTimer = setTimeout(() => {
          this.watchKickTimer = 0;
          if (
            this.isWatching &&
            !this.isTransitioning &&
            !this.isPlayingIntro &&
            !this.isIndexOpen() &&
            !this.rawDialog.open &&
            this.currentBeatIdx < BEATS.length - 1
          ) {
            this.watchTimer = 0;
            this.step(1);
          }
        }, 320);
      }
    } else {
      this.updateProgressBar(0);
    }
  }

  showIdleHint() {
    this.idleHintEl.classList.add('is-shown');
  }

  hideIdleHint() {
    this.idleHintEl.classList.remove('is-shown');
  }

  bindControls() {
    document.getElementById('hud-compass').addEventListener('click', () => this.replayFromTop());
    document.getElementById('hud-file').addEventListener('click', () => this.openRawDialog());
    document.getElementById('outro-open-raw').addEventListener('click', () => this.openRawDialog());
    document.getElementById('outro-replay').addEventListener('click', () => this.replayFromTop());
    this.hudWatch.addEventListener('mousedown', (e) => e.preventDefault());
    this.hudWatch.addEventListener('click', () => {
      this.hudWatch.blur();
      this.setWatch(!this.isWatching);
    });
    this.hudIndex.addEventListener('click', () => this.toggleIndex());
    this.hudZhToggle.addEventListener('click', () => {
      document.body.classList.toggle('hide-zh');
    });

    // macOS 鼠标/触控板防连跳状态机：硬冷却门 + 惯性尾迹吸收 + 静默间隙重武装
    window.addEventListener(
      'wheel',
      (e) => {
        if (this.isIndexOpen() || this.rawDialog.open || this.isPlayingIntro) return;
        e.preventDefault();
        if (this.isWatching) this.setWatch(false);
        this.idleTimer = 0;
        this.hideIdleHint();

        // 归一化行滚动与像素滚动，过滤水平误触微抖
        let dy = e.deltaY;
        if (e.deltaMode === 1) dy *= 32;
        else if (e.deltaMode === 2) dy *= 320;
        if (Math.abs(dy) < 0.8 || Math.abs(e.deltaX) > Math.abs(dy) * 1.5) return;

        const now = performance.now();
        const absD = Math.abs(dy);
        const dir = dy > 0 ? 1 : -1;

        // 只要持续有滚轮/惯性事件到达就延后静默重置；停稳 160ms 后自动回到 idle 态
        clearTimeout(this.wheelIdleTimer);
        this.wheelIdleTimer = setTimeout(() => {
          this.wheelAcc = 0;
          this.wheelPhase = 'idle';
          this.wheelMinAbs = Infinity;
          this.resetDragOffset();
        }, 160);

        if (this.wheelPhase === 'absorbing') {
          // 反向滚动在 320ms 后即可快速撤回
          if (dir !== this.wheelLastDir && now >= this.wheelRevUnlockAt) {
            this.wheelPhase = 'idle';
            this.wheelAcc = 0;
            this.wheelMinAbs = Infinity;
          } else {
            // 同向硬冷却门（720ms）内无条件吞掉所有 macOS 加速曲线与惯性余震
            if (now < this.wheelLockUntil) {
              this.wheelMinAbs = Math.min(this.wheelMinAbs, absD);
              return;
            }
            // 硬冷却已过但惯性尾迹仍在衰减流中：仅当先衰减至低谷后爆发明显新发力脉冲才解锁
            const isIntentionalRePush =
              this.wheelMinAbs <= 12 && absD >= 36 && absD >= this.wheelMinAbs * 3.2;
            if (!isIntentionalRePush) {
              this.wheelMinAbs = Math.min(this.wheelMinAbs, absD);
              return;
            }
            this.wheelPhase = 'idle';
            this.wheelAcc = 0;
            this.wheelMinAbs = Infinity;
          }
        }

        // 若改变滚动方向，重置累计避免拖泥带水
        if (this.wheelAcc !== 0 && Math.sign(this.wheelAcc) !== dir) {
          this.wheelAcc = 0;
        }

        this.wheelAcc += dy;
        const rubber = clamp(-this.wheelAcc * 0.28, -22, 22);
        this.setDragOffset(rubber);

        if (Math.abs(this.wheelAcc) >= 46) {
          const stepDir = this.wheelAcc > 0 ? 1 : -1;
          this.wheelAcc = 0;
          this.wheelPhase = 'absorbing';
          this.wheelLastDir = stepDir;
          this.wheelLockUntil = now + 720;
          this.wheelRevUnlockAt = now + 320;
          this.wheelMinAbs = absD;
          this.resetDragOffset();
          this.step(stepDir);
        }
      },
      { passive: false }
    );

    window.addEventListener(
      'touchstart',
      (e) => {
        if (this.isIndexOpen() || this.rawDialog.open) return;
        this.touchStartY = e.touches[0]?.clientY ?? null;
      },
      { passive: true }
    );

    window.addEventListener(
      'touchmove',
      (e) => {
        if (this.touchStartY === null || this.isIndexOpen() || this.rawDialog.open) return;
        const curY = e.touches[0]?.clientY ?? this.touchStartY;
        const drag = clamp((curY - this.touchStartY) * 0.28, -28, 28);
        this.setDragOffset(drag);
      },
      { passive: true }
    );

    window.addEventListener(
      'touchend',
      (e) => {
        if (this.touchStartY === null || this.isIndexOpen() || this.rawDialog.open) return;
        const endY = e.changedTouches[0]?.clientY ?? this.touchStartY;
        const dy = this.touchStartY - endY;
        this.touchStartY = null;
        this.resetDragOffset();
        if (Math.abs(dy) > 28) {
          if (this.isWatching) this.setWatch(false);
          this.step(dy > 0 ? 1 : -1);
        }
      },
      { passive: true }
    );

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (this.isIndexOpen()) this.toggleIndex(false);
        return;
      }
      if (this.rawDialog.open || this.isIndexOpen()) return;
      if (e.repeat) return;

      if (e.key === 'ArrowDown' || e.key === 'PageDown' || (e.key === ' ' && !e.shiftKey)) {
        e.preventDefault();
        if (this.isWatching) this.setWatch(false);
        this.step(1);
      } else if (e.key === 'ArrowUp' || e.key === 'PageUp' || (e.key === ' ' && e.shiftKey)) {
        e.preventDefault();
        if (this.isWatching) this.setWatch(false);
        this.step(-1);
      }
    });

    window.addEventListener('resize', () => {
      const beat = BEATS[this.currentBeatIdx];
      if (beat) {
        this.dot.snapToSelector(beat.anchor, beat.dotRadius);
      }
    });
  }

  startLoop() {
    let last = performance.now();
    const tick = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      const beat = BEATS[this.currentBeatIdx] || BEATS[0];
      this.dot.update(dt, now, beat.sceneId, beat.sub);
      this.compassEye.update(dt, now);
      this.ambient.update(dt, now, beat.sceneId);
      this.theaters.update(dt, now, beat.sceneId, this.ambient.mx, this.ambient.my);
      this.collage.update(dt);

      if (
        this.isWatching &&
        !this.isTransitioning &&
        !this.isPlayingIntro &&
        !this.isIndexOpen() &&
        !this.rawDialog.open &&
        !this.collage.dragBody
      ) {
        if (this.watchKickTimer === 0) {
          this.watchTimer += dt * 1000;
          if (this.currentBeatIdx < BEATS.length - 1) {
            this.updateProgressBar(this.watchTimer / beat.holdMs);
          }
          if (this.watchTimer >= beat.holdMs) {
            this.watchTimer = 0;
            if (this.currentBeatIdx < BEATS.length - 1) {
              this.step(1);
            } else {
              this.setWatch(false);
            }
          }
        }
      }

      if (
        !this.isPlayingIntro &&
        !this.isWatching &&
        !this.isIndexOpen() &&
        !this.rawDialog.open &&
        this.currentBeatIdx > 0 &&
        this.currentBeatIdx < BEATS.length - 1
      ) {
        this.idleTimer += dt;
        if (this.idleTimer >= 10) {
          this.showIdleHint();
        }
      }

      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
}

window.addEventListener('DOMContentLoaded', () => {
  window.__FUTURE_MD__ = new FutureExperience();
});
