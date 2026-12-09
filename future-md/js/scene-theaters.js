/* ==========================================================================
   FUTURE.md V3 — Living Scene Theaters Engine
   全 11 幕主题场景活体剧场：光学三棱镜色散 / 流体光瀑水龙头 / 反重力问号海 /
   同步 CRT 示波器 vs 1% 异常频谱 / 实时心跳 ECG & 落瓣 / Boids 折纸鸟群指挥台 /
   无框倒走怀表与金缮扫光 / 3D 铰链开门流动星海 / 啮合齿轮放大器 / 书写笔尖与星尘
   ========================================================================== */

const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const lerp = (a, b, t) => a + (b - a) * t;

function syncCanvas(canvas) {
  if (!canvas) return null;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = canvas.clientWidth || canvas.parentElement?.clientWidth || window.innerWidth;
  const h = canvas.clientHeight || canvas.parentElement?.clientHeight || window.innerHeight;
  const pw = Math.max(1, Math.round(w * dpr));
  const ph = Math.max(1, Math.round(h * dpr));
  if (canvas.width !== pw || canvas.height !== ph) {
    canvas.width = pw;
    canvas.height = ph;
  }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, w, h };
}

/** 通用角色眨眼状态机（支持双眨眼与零位移切换） */
class BlinkController {
  constructor(blinkEl) {
    this.el = blinkEl;
    this.nextAt = performance.now() + 2600 + Math.random() * 2400;
    this.endAt = 0;
    this.doubleQueued = false;
    this.isBlinking = false;
  }

  update(now) {
    if (!this.el) return;
    if (!this.isBlinking && now >= this.nextAt) {
      this.isBlinking = true;
      this.endAt = now + 135;
      this.el.classList.add('is-blinking');
    } else if (this.isBlinking && now >= this.endAt) {
      this.isBlinking = false;
      this.el.classList.remove('is-blinking');
      if (!this.doubleQueued && Math.random() < 0.22) {
        this.doubleQueued = true;
        this.nextAt = now + 155;
      } else {
        this.doubleQueued = false;
        this.nextAt = now + 2900 + Math.random() * 3400;
      }
    }
  }
}

/* ==========================================================================
   Scene 0: Hero — 三棱镜光学色散体积光 + 落地灯暖晕 + 建筑师眨眼
   ========================================================================== */

class HeroOpticsTheater {
  constructor() {
    this.canvas = document.getElementById('hero-optics-canvas');
    this.prismPin = document.getElementById('hero-prism-pin');
    this.lampEl = document.getElementById('hero-lamp');
    this.plantEl = document.getElementById('hero-plant');
    this.blink = new BlinkController(document.getElementById('hero-architect-blink'));
    this.motes = Array.from({ length: 34 }, () => ({
      u: Math.random(),
      spread: (Math.random() - 0.5) * 1.15,
      size: 1.1 + Math.random() * 2.1,
      speed: 0.045 + Math.random() * 0.085,
      phase: Math.random() * Math.PI * 2,
    }));
  }

  update(dt, now, mx, my) {
    this.blink.update(now);
    const frame = syncCanvas(this.canvas);
    if (!frame) return;
    const { ctx, w, h } = frame;
    ctx.clearRect(0, 0, w, h);

    const t = now * 0.001;
    const stageRect = this.canvas.getBoundingClientRect();

    // 1. 计算玻璃三棱镜在画布上的精确中心
    let px = w * 0.625;
    let py = h * 0.62;
    if (this.prismPin) {
      const r = this.prismPin.getBoundingClientRect();
      if (r.width > 0 || r.left > 0) {
        px = r.left - stageRect.left + r.width * 0.5;
        py = r.top - stageRect.top + r.height * 0.5;
      }
    }

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    // 2. 来自左上方的纯净入射白光（随鼠标产生微妙偏转）
    const inAngle = -2.42 + mx * 0.14 + my * 0.09 + Math.sin(t * 0.6) * 0.03;
    const inLen = Math.hypot(w, h) * 0.68;
    const ix = px + Math.cos(inAngle) * inLen;
    const iy = py + Math.sin(inAngle) * inLen;

    const beamGrad = ctx.createLinearGradient(ix, iy, px, py);
    beamGrad.addColorStop(0, 'rgba(255, 250, 240, 0)');
    beamGrad.addColorStop(0.65, 'rgba(255, 250, 240, 0.075)');
    beamGrad.addColorStop(1, 'rgba(255, 252, 244, 0.34)');

    const nx = -Math.sin(inAngle);
    const ny = Math.cos(inAngle);
    ctx.beginPath();
    ctx.moveTo(ix + nx * 18, iy + ny * 18);
    ctx.lineTo(ix - nx * 18, iy - ny * 18);
    ctx.lineTo(px - nx * 4, py - ny * 4);
    ctx.lineTo(px + nx * 4, py + ny * 4);
    ctx.closePath();
    ctx.fillStyle = beamGrad;
    ctx.fill();

    // 3. 棱镜向右下方折射的 7 色光谱色散扇面
    const baseOutAngle = 0.24 - mx * 0.16 + my * 0.14 + Math.sin(t * 0.72) * 0.035;
    const spectrum = [
      '255, 76, 48',
      '255, 148, 42',
      '255, 224, 92',
      '106, 232, 162',
      '84, 212, 255',
      '128, 152, 255',
      '214, 134, 255',
    ];
    const fanLen = Math.min(w * 0.44, 540);

    spectrum.forEach((rgb, i) => {
      const a0 = baseOutAngle + (i - 3.2) * 0.052;
      const a1 = a0 + 0.064;
      const x1 = px + Math.cos(a0) * fanLen;
      const y1 = py + Math.sin(a0) * fanLen;
      const x2 = px + Math.cos(a1) * fanLen;
      const y2 = py + Math.sin(a1) * fanLen;

      const midX = (x1 + x2) * 0.5;
      const midY = (y1 + y2) * 0.5;
      const g = ctx.createLinearGradient(px, py, midX, midY);
      const pulse = 0.125 + 0.03 * Math.sin(t * 1.9 + i * 0.7);
      g.addColorStop(0, `rgba(${rgb}, ${(pulse * 1.9).toFixed(3)})`);
      g.addColorStop(0.45, `rgba(${rgb}, ${pulse.toFixed(3)})`);
      g.addColorStop(1, `rgba(${rgb}, 0)`);

      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.closePath();
      ctx.fillStyle = g;
      ctx.fill();
    });

    // 4. 棱镜中心折射星芒核
    const coreR = 46 + Math.sin(t * 2.1) * 6;
    const coreGrad = ctx.createRadialGradient(px, py, 2, px, py, coreR);
    coreGrad.addColorStop(0, 'rgba(255, 255, 255, 0.78)');
    coreGrad.addColorStop(0.32, 'rgba(255, 226, 170, 0.34)');
    coreGrad.addColorStop(0.68, 'rgba(130, 210, 255, 0.12)');
    coreGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = coreGrad;
    ctx.beginPath();
    ctx.arc(px, py, coreR, 0, Math.PI * 2);
    ctx.fill();

    // 5. 光束中闪烁飘散的丁达尔尘埃微粒
    for (const m of this.motes) {
      m.u = (m.u + m.speed * dt) % 1;
      const dist = 24 + m.u * fanLen * 0.85;
      const ang = baseOutAngle + m.spread * 0.19;
      const x = px + Math.cos(ang) * dist + Math.sin(t * 1.3 + m.phase) * 5;
      const y = py + Math.sin(ang) * dist + Math.cos(t * 1.1 + m.phase) * 4;
      const alpha = Math.sin(m.u * Math.PI) * (0.45 + 0.35 * Math.sin(t * 3.1 + m.phase));
      ctx.fillStyle = `rgba(255, 248, 225, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(x, y, m.size, 0, Math.PI * 2);
      ctx.fill();
    }

    // 6. 右侧黄铜球落地灯的暖金呼吸光晕
    if (this.lampEl) {
      const lr = this.lampEl.getBoundingClientRect();
      if (lr.width > 0) {
        const lx = lr.left - stageRect.left + lr.width * 0.72;
        const ly = lr.top - stageRect.top + lr.height * 0.31;
        const rad = lr.width * (0.9 + 0.08 * Math.sin(t * 1.7));
        const lg = ctx.createRadialGradient(lx, ly, 4, lx, ly, rad);
        lg.addColorStop(0, 'rgba(255, 242, 198, 0.42)');
        lg.addColorStop(0.35, 'rgba(255, 206, 128, 0.18)');
        lg.addColorStop(1, 'rgba(255, 190, 100, 0)');
        ctx.fillStyle = lg;
        ctx.beginPath();
        ctx.arc(lx, ly, rad, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 7. 左侧植物金色二十面体花蕾星光呼吸
    if (this.plantEl) {
      const pr = this.plantEl.getBoundingClientRect();
      if (pr.width > 0) {
        const buds = [
          [pr.left - stageRect.left + pr.width * 0.67, pr.top - stageRect.top + pr.height * 0.21, 0],
          [pr.left - stageRect.left + pr.width * 0.65, pr.top - stageRect.top + pr.height * 0.36, 1.9],
        ];
        buds.forEach(([bx, by, ph]) => {
          const glow = 0.22 + 0.18 * Math.sin(t * 2.2 + ph);
          const br = 24 + 8 * Math.sin(t * 2.2 + ph);
          const bg = ctx.createRadialGradient(bx, by, 1, bx, by, br);
          bg.addColorStop(0, `rgba(255, 232, 146, ${(glow * 1.6).toFixed(3)})`);
          bg.addColorStop(1, 'rgba(255, 214, 102, 0)');
          ctx.fillStyle = bg;
          ctx.beginPath();
          ctx.arc(bx, by, br, 0, Math.PI * 2);
          ctx.fill();
        });
      }
    }

    ctx.restore();
  }
}

/* ==========================================================================
   Scene 1: ? what happens next — 交互式流体光瀑与水滴涟漪水龙头
   ========================================================================== */

class FaucetFluidTheater {
  constructor() {
    this.canvas = document.getElementById('what-fluid-canvas');
    this.spoutPin = document.getElementById('faucet-spout-pin');
    this.faucetBody = document.getElementById('faucet-body');
    this.drops = [];
    this.ripples = [];
    this.splashes = [];
    this.spawnAcc = 0;
  }

  update(dt, now, mx, my, px, py) {
    const frame = syncCanvas(this.canvas);
    if (!frame) return;
    const { ctx, w, h } = frame;
    ctx.clearRect(0, 0, w, h);

    const t = now * 0.001;
    // 先更新龙头整体微震，再读取绑定在其中的出水口精确中心坐标，确保 0 像素滞后与偏移
    if (this.faucetBody) {
      const vibY = Math.sin(t * 2.0) * 4.5 + Math.sin(t * 17) * 0.4;
      const vibR = Math.sin(t * 1.1) * 1.1;
      this.faucetBody.style.transform = `translate3d(0, ${vibY.toFixed(2)}px, 0) rotate(${vibR.toFixed(2)}deg)`;
    }

    const rect = this.canvas.getBoundingClientRect();
    let sx = w * 0.65;
    let sy = h * 0.43;
    if (this.spoutPin) {
      const sr = this.spoutPin.getBoundingClientRect();
      if (sr.width > 0 || sr.left > 0) {
        sx = sr.left - rect.left + sr.width * 0.5;
        sy = sr.top - rect.top + sr.height * 0.5;
      }
    }
    const poolY = h * 0.87;
    const localPx = px - rect.left;
    const localPy = py - rect.top;

    // 1. 绘制 5 条蔚蓝玻璃丝绸光带（在管口 u=0 处摆幅严格为 0，笔直从黄铜内孔流出再向下荡漾）
    const streamH = Math.max(120, poolY - sy);
    const ribbons = [
      { width: 22, color: 'rgba(62, 152, 232, 0.22)', freq: 2.1, amp: 13, phase: 0 },
      { width: 15, color: 'rgba(84, 178, 255, 0.34)', freq: 2.8, amp: 16, phase: 1.1 },
      { width: 10, color: 'rgba(136, 214, 255, 0.46)', freq: 3.4, amp: 14, phase: 2.3 },
      { width: 5, color: 'rgba(232, 248, 255, 0.72)', freq: 4.1, amp: 10, phase: 3.7 },
      { width: 3.5, color: 'rgba(252, 92, 34, 0.52)', freq: 3.1, amp: 18, phase: 4.8 },
    ];

    ribbons.forEach((rb) => {
      ctx.beginPath();
      const segs = 28;
      for (let i = 0; i <= segs; i++) {
        const u = i / segs;
        const y = sy + u * streamH;
        const swayEnv = Math.pow(u, 1.38);
        let x =
          sx +
          Math.sin(u * 5.2 - t * rb.freq + rb.phase) * rb.amp * swayEnv +
          Math.cos(u * 2.4 - t * 1.6 + rb.phase) * 5.5 * swayEnv;

        // 鼠标伸进水流时真实拨开光带（紧贴管口保持锚定不脱离管嘴）
        const dx = x - localPx;
        const dy = y - localPy;
        const dist = Math.hypot(dx, dy);
        if (dist < 110 && dist > 1) {
          const push = Math.pow(1 - dist / 110, 2) * 58 * Math.min(1, u * 3.2);
          x += (dx / dist) * push;
        }
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = rb.color;
      ctx.lineWidth = rb.width;
      ctx.lineCap = 'round';
      ctx.stroke();
    });

    // 2. 持续生成“算力水滴”与珊瑚橙 Token 星粒（收紧在管口内径正中发射）
    this.spawnAcc += dt * 42;
    while (this.spawnAcc >= 1) {
      this.spawnAcc -= 1;
      const isToken = Math.random() < 0.24;
      this.drops.push({
        x: sx + (Math.random() - 0.5) * 12,
        y: sy + Math.random() * 6,
        vx: (Math.random() - 0.5) * 26,
        vy: 165 + Math.random() * 130,
        r: isToken ? 3.1 + Math.random() * 2.2 : 2.1 + Math.random() * 3.0,
        isToken,
        alpha: 0.78 + Math.random() * 0.22,
      });
    }

    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      d.vy += 680 * dt;
      d.vx += Math.sin(t * 4 + d.y * 0.03) * 18 * dt;

      // 鼠标拨动液滴飞溅
      const dx = d.x - localPx;
      const dy = d.y - localPy;
      const dist = Math.hypot(dx, dy);
      if (dist < 85 && dist > 1) {
        const f = (1 - dist / 85) * 520 * dt;
        d.vx += (dx / dist) * f;
        d.vy += (dy / dist) * f * 0.4;
      }

      d.x += d.vx * dt;
      d.y += d.vy * dt;

      if (d.y >= poolY) {
        this.ripples.push({
          x: d.x,
          y: poolY + (Math.random() - 0.5) * 8,
          r: 4,
          maxR: d.isToken ? 46 : 30 + Math.random() * 26,
          alpha: d.isToken ? 0.65 : 0.42,
          isToken: d.isToken,
        });
        for (let k = 0; k < 2; k++) {
          this.splashes.push({
            x: d.x,
            y: poolY,
            vx: (Math.random() - 0.5) * 140,
            vy: -70 - Math.random() * 110,
            life: 1,
            isToken: d.isToken,
          });
        }
        this.drops.splice(i, 1);
        continue;
      }

      if (d.isToken) {
        // 四角星 Token 粒子
        ctx.save();
        ctx.translate(d.x, d.y);
        ctx.rotate(t * 2 + i);
        ctx.fillStyle = `rgba(252, 65, 9, ${d.alpha.toFixed(2)})`;
        ctx.beginPath();
        const s = d.r * 1.45;
        ctx.moveTo(0, -s);
        ctx.quadraticCurveTo(0, 0, s, 0);
        ctx.quadraticCurveTo(0, 0, 0, s);
        ctx.quadraticCurveTo(0, 0, -s, 0);
        ctx.quadraticCurveTo(0, 0, 0, -s);
        ctx.fill();
        ctx.restore();
      } else {
        ctx.fillStyle = `rgba(74, 168, 248, ${(d.alpha * 0.72).toFixed(2)})`;
        ctx.beginPath();
        ctx.ellipse(d.x, d.y, d.r * 0.75, d.r * 1.45, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 3. 底部水潭椭圆涟漪与飞溅水花
    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const rp = this.ripples[i];
      rp.r += 72 * dt;
      rp.alpha -= 0.92 * dt;
      if (rp.alpha <= 0 || rp.r > rp.maxR) {
        this.ripples.splice(i, 1);
        continue;
      }
      ctx.strokeStyle = rp.isToken
        ? `rgba(252, 65, 9, ${rp.alpha.toFixed(3)})`
        : `rgba(62, 152, 232, ${rp.alpha.toFixed(3)})`;
      ctx.lineWidth = rp.isToken ? 1.8 : 1.4;
      ctx.beginPath();
      ctx.ellipse(rp.x, rp.y, rp.r, rp.r * 0.24, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    for (let i = this.splashes.length - 1; i >= 0; i--) {
      const sp = this.splashes[i];
      sp.vy += 420 * dt;
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.life -= 2.4 * dt;
      if (sp.life <= 0) {
        this.splashes.splice(i, 1);
        continue;
      }
      ctx.fillStyle = sp.isToken
        ? `rgba(252, 65, 9, ${sp.life.toFixed(2)})`
        : `rgba(82, 174, 248, ${(sp.life * 0.75).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, 2.2 * sp.life, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

/* ==========================================================================
   Scene 2: 01. hoard questions — 地平线反重力问号流与波纹海 + 倒立眨眼钟摆
   ========================================================================== */

class HorizonAntigravityTheater {
  constructor() {
    this.canvas = document.getElementById('c1-horizon-canvas');
    this.invWrap = document.getElementById('c1-inverted-body');
    this.blink = new BlinkController(document.getElementById('c1-inverted-blink'));
    this.particles = Array.from({ length: 28 }, () => this.makeParticle(true));
  }

  makeParticle(randomY = false) {
    return {
      x: Math.random(),
      y: randomY ? Math.random() * 0.56 : 0.5 + Math.random() * 0.08,
      vy: 0.032 + Math.random() * 0.048,
      size: 13 + Math.random() * 19,
      rot: (Math.random() - 0.5) * 0.5,
      vrot: (Math.random() - 0.5) * 0.45,
      phase: Math.random() * Math.PI * 2,
      glyph: Math.random() < 0.72 ? '?' : '·',
    };
  }

  update(dt, now, mx) {
    this.blink.update(now);
    const t = now * 0.001;

    // 倒立人物优雅钟摆微摇
    if (this.invWrap) {
      const sway = Math.sin(t * 1.4) * 2.2 - mx * 3.8;
      const bob = Math.sin(t * 2.1) * 4.5;
      this.invWrap.style.transform = `rotate(${(180 + sway).toFixed(2)}deg) translate3d(0, ${bob.toFixed(2)}px, 0)`;
    }

    const frame = syncCanvas(this.canvas);
    if (!frame) return;
    const { ctx, w, h } = frame;
    ctx.clearRect(0, 0, w, h);

    const hy = h * 0.5;

    // 1. 蓝海面层叠镜面波光
    ctx.save();
    for (let i = 0; i < 8; i++) {
      const yy = hy + 16 + i * i * 5.2;
      if (yy > h) break;
      const waveLen = 90 + i * 28;
      const xOff = Math.sin(t * (0.9 + i * 0.12) + i) * 32;
      ctx.strokeStyle = `rgba(244, 239, 232, ${(0.28 - i * 0.028).toFixed(3)})`;
      ctx.lineWidth = Math.max(1, 2.2 - i * 0.18);
      ctx.beginPath();
      ctx.moveTo(w * 0.5 - waveLen + xOff, yy);
      ctx.lineTo(w * 0.5 + waveLen + xOff, yy);
      ctx.stroke();
    }
    ctx.restore();

    // 2. 反重力缓缓浮升的问号粒子（离开海面后越飘越清透）
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const p of this.particles) {
      p.y -= p.vy * dt;
      p.rot += p.vrot * dt;
      if (p.y < 0.05) Object.assign(p, this.makeParticle(false));

      const px = p.x * w + Math.sin(t * 1.4 + p.phase) * 18;
      const py = p.y * h;
      const fade = Math.sin(clamp((0.56 - p.y) / 0.51, 0, 1) * Math.PI);
      const isSky = py < hy;

      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(p.rot);
      ctx.font = `italic ${p.size.toFixed(0)}px "Instrument Serif", Georgia, serif`;
      ctx.fillStyle = isSky
        ? `rgba(29, 27, 28, ${(fade * 0.24).toFixed(3)})`
        : `rgba(244, 239, 232, ${(fade * 0.34).toFixed(3)})`;
      ctx.fillText(p.glyph, 0, 0);
      ctx.restore();
    }
  }
}

/* ==========================================================================
   Scene 3: 02. escape the mean — 5 台同步 CRT 绿色示波器 vs 右侧 1% 狂野频谱
   ========================================================================== */

class CrtOscilloscopeTheater {
  constructor() {
    this.canvas = document.getElementById('c2-scope-canvas');
    this.clones = Array.from(document.querySelectorAll('.crt-clone'));
    this.anchor2 = document.querySelector('.c2-anchor-2');
    this.sparks = Array.from({ length: 16 }, () => ({
      a: Math.random() * Math.PI * 2,
      r: 18 + Math.random() * 44,
      speed: 0.9 + Math.random() * 1.9,
      size: 1.5 + Math.random() * 2.2,
    }));
  }

  update(dt, now, mx, my, px, py) {
    const t = now * 0.001;

    // 5 台克隆机偶尔完全同步的机械“点头”脉冲
    const nodCycle = (t % 3.6);
    const nodDeg = nodCycle < 0.28 ? Math.sin((nodCycle / 0.28) * Math.PI) * 3.2 : 0;
    this.clones.forEach((el) => {
      const img = el.querySelector('img');
      if (img) {
        const s = 1 + 0.006 * Math.sin(t * 2.8);
        img.style.transform = `scaleY(${s.toFixed(4)}) rotate(${nodDeg.toFixed(2)}deg)`;
      }
    });

    const frame = syncCanvas(this.canvas);
    if (!frame) return;
    const { ctx, w, h } = frame;
    ctx.clearRect(0, 0, w, h);
    const canvasRect = this.canvas.getBoundingClientRect();

    // 1. 精准绘制 5 台完全一致、死板同步的 CRT 荧光绿示波器屏幕
    this.clones.forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.width < 20) return;
      // 对应 prop-crt-clone.webp 头部 CRT 显示器的精确相对窗口比例
      const sx = r.left - canvasRect.left + r.width * 0.31;
      const sy = r.top - canvasRect.top + r.height * 0.048;
      const sw = r.width * 0.38;
      const sh = r.height * 0.108;

      ctx.save();
      ctx.beginPath();
      ctx.roundRect(sx, sy, sw, sh, 3);
      ctx.clip();

      // CRT 发光荧光底晕 + 滚动扫描线
      ctx.fillStyle = 'rgba(18, 42, 26, 0.45)';
      ctx.fillRect(sx, sy, sw, sh);

      const scanY = sy + ((t * 22) % sh);
      ctx.fillStyle = 'rgba(164, 255, 178, 0.26)';
      ctx.fillRect(sx, scanY, sw, 2.2);

      // 完全一模一样的同步均值正弦波
      ctx.beginPath();
      for (let i = 0; i <= 24; i++) {
        const u = i / 24;
        const x = sx + u * sw;
        const y = sy + sh * 0.5 + Math.sin(u * Math.PI * 4 - t * 4.8) * (sh * 0.24);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = '#9cffad';
      ctx.lineWidth = 1.8;
      ctx.shadowColor = '#66ff88';
      ctx.shadowBlur = 5;
      ctx.stroke();
      ctx.restore();
    });

    // 2. 丝绒绳右侧：橙点周围狂野自由跳动的「1% 异常艺术频谱」
    if (this.anchor2) {
      const ar = this.anchor2.getBoundingClientRect();
      if (ar.width > 0) {
        const cx = ar.left - canvasRect.left + ar.width * 0.5;
        const cy = ar.top - canvasRect.top + ar.height * 0.5;
        const localPx = px - canvasRect.left;
        const localPy = py - canvasRect.top;
        const distMouse = Math.hypot(localPx - cx, localPy - cy);
        const excite = distMouse < 260 ? 1 + (1 - distMouse / 260) * 1.15 : 1;

        ctx.save();
        for (let ring = 0; ring < 2; ring++) {
          ctx.beginPath();
          const pts = 56;
          for (let i = 0; i <= pts; i++) {
            const ang = (i / pts) * Math.PI * 2;
            const noise =
              Math.sin(ang * 3 + t * 3.1 + ring * 2) * 8 +
              Math.cos(ang * 5 - t * 4.4) * 5.5 +
              Math.sin(ang * 7 + t * 2.2) * 3.5;
            const rad = (34 + ring * 16) + noise * excite;
            const x = cx + Math.cos(ang) * rad;
            const y = cy + Math.sin(ang) * rad;
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.closePath();
          ctx.strokeStyle = ring === 0 ? 'rgba(252, 65, 9, 0.55)' : 'rgba(29, 27, 28, 0.24)';
          ctx.lineWidth = ring === 0 ? 1.8 : 1.1;
          ctx.stroke();
        }

        // 自由逃逸的橙色微星花
        for (const sp of this.sparks) {
          sp.a += sp.speed * dt * (excite * 0.85);
          const rr = sp.r + Math.sin(t * 3 + sp.a * 2) * 12 * excite;
          const x = cx + Math.cos(sp.a) * rr;
          const y = cy + Math.sin(sp.a) * rr;
          ctx.fillStyle = 'rgba(252, 65, 9, 0.72)';
          ctx.beginPath();
          ctx.arc(x, y, sp.size, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }
  }
}

/* ==========================================================================
   Scene 4: 03. keep skin in the physical world — 生理心跳 ECG 波 + 飘落雏菊花瓣
   ========================================================================== */

class PulseDaisyTheater {
  constructor() {
    this.canvas = document.getElementById('c3-pulse-canvas');
    this.gloveEl = document.getElementById('c3-glove');
    this.copyEl = document.querySelector('.scene-c3 .c3-copy');
    this.numSlots = 240;
    this.sweepSec = 2.6;
    this.samples = new Float32Array(this.numSlots);
    this.hasData = new Uint8Array(this.numSlots);
    this.cursor = 0; // 浮点扫描头位置 [0, numSlots)
    this.lastSlot = 0;
    this.phase = 0;
    this.bpm = 66;
    this.beatKick = 0;
    this.headRings = []; // R波爆发时从扫描头荡开的脉冲圆环
    this.petals = Array.from({ length: 14 }, () => this.makePetal(true));
    this.seedInitialTrace();
  }

  /** 进入前预铺左侧约 62% 的初始余辉波形，让首帧即呈现正在行进的扫掠状态 */
  seedInitialTrace() {
    const startSlots = Math.floor(this.numSlots * 0.62);
    const dtPerSlot = this.sweepSec / this.numSlots;
    let ph = 0.08;
    for (let i = 0; i < startSlots; i++) {
      ph = (ph + dtPerSlot * (this.bpm / 60)) % 1;
      this.samples[i] = this.sampleECG(ph);
      this.hasData[i] = 1;
    }
    this.cursor = startSlots;
    this.lastSlot = startSlots;
    this.phase = ph;
  }

  makePetal(init = false) {
    return {
      x: 0.74 + (Math.random() - 0.5) * 0.2,
      y: init ? Math.random() : 0.26 + Math.random() * 0.12,
      vx: (Math.random() - 0.5) * 0.022,
      vy: 0.045 + Math.random() * 0.04,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 2.2,
      size: 5 + Math.random() * 6,
      isDew: Math.random() < 0.42,
      phase: Math.random() * Math.PI * 2,
    };
  }

  /** 真实 P-Q-R-S-T 生理心电波形采样 */
  sampleECG(u) {
    let v = 0;
    v += 0.14 * Math.exp(-Math.pow((u - 0.16) / 0.034, 2)); // P wave
    v -= 0.17 * Math.exp(-Math.pow((u - 0.255) / 0.011, 2)); // Q dip
    v += 1.04 * Math.exp(-Math.pow((u - 0.292) / 0.013, 2)); // R sharp peak
    v -= 0.36 * Math.exp(-Math.pow((u - 0.328) / 0.014, 2)); // S trough
    v += 0.28 * Math.exp(-Math.pow((u - 0.495) / 0.048, 2)); // T wave
    return v;
  }

  update(dt, now, mx, my, px, py) {
    const frame = syncCanvas(this.canvas);
    if (!frame) return;
    const { ctx, w, h } = frame;
    ctx.clearRect(0, 0, w, h);

    const t = now * 0.001;
    const rect = this.canvas.getBoundingClientRect();
    let gx = w * 0.75;
    let gy = h * 0.52;
    if (this.gloveEl) {
      const gr = this.gloveEl.getBoundingClientRect();
      if (gr.width > 0) {
        gx = gr.left - rect.left + gr.width * 0.5;
        gy = gr.top - rect.top + gr.height * 0.5;
      }
    }

    // 鼠标靠近雏菊手套时，心率实时加快（66 BPM → ~108 BPM）
    const dist = Math.hypot((px - rect.left) - gx, (py - rect.top) - gy);
    const targetBpm = dist < 300 ? 66 + (1 - dist / 300) * 44 : 66;
    this.bpm = lerp(this.bpm, targetBpm, Math.min(1, dt * 4));

    // 动态计算右侧专属生理脉搏示波带区间（彻底避让左栏文案）
    const copyRect = this.copyEl ? this.copyEl.getBoundingClientRect() : null;
    let ecgStartX;
    let ecgEndX;
    let baseLineY;
    let amp;

    if (w > 900) {
      const copyRight = copyRect && copyRect.width > 0 ? copyRect.right - rect.left : w * 0.48;
      ecgStartX = clamp(copyRight + 36, w * 0.5, w * 0.62);
      ecgEndX = w - Math.max(24, w * 0.03);
      baseLineY = h * 0.68;
      amp = Math.min(h * 0.115, 92);
    } else {
      ecgStartX = 24;
      ecgEndX = w - 24;
      const copyBottom = copyRect && copyRect.height > 0 ? copyRect.bottom - rect.top : h * 0.55;
      baseLineY = Math.min(h - 46, Math.max(copyBottom + 86, h * 0.79));
      amp = Math.min(h * 0.085, 64);
    }

    const ecgW = Math.max(120, ecgEndX - ecgStartX);
    const slotToX = (idx) => ecgStartX + (idx / (this.numSlots - 1)) * ecgW;
    const edgeFade = (u) => Math.min(clamp(u / 0.1, 0, 1), clamp((1 - u) / 0.1, 0, 1));

    // 按真实时间匀速从左向右推进扫描头（每 this.sweepSec 秒横跨示波带一次）
    const slotsPerSec = this.numSlots / this.sweepSec;
    const prevCursor = this.cursor;
    const nextCursor = prevCursor + slotsPerSec * dt;
    const steps = Math.max(1, Math.floor(nextCursor) - Math.floor(prevCursor));
    const subDt = dt / steps;

    for (let s = 0; s < steps; s++) {
      const prevPhase = this.phase;
      this.phase = (this.phase + subDt * (this.bpm / 60)) % 1;
      const slot = (Math.floor(prevCursor) + s + 1) % this.numSlots;
      const val = this.sampleECG(this.phase);
      this.samples[slot] = val;
      this.hasData[slot] = 1;
      this.lastSlot = slot;

      // R 波主尖峰爆发：触发光头脉冲环与手套心跳震动
      if (prevPhase < 0.292 && this.phase >= 0.292) {
        this.beatKick = 1;
        this.headRings.push({
          x: slotToX(slot),
          y: baseLineY - val * amp,
          r: 4,
          life: 1,
        });
      }
    }
    this.cursor = nextCursor % this.numSlots;
    this.beatKick = Math.max(0, this.beatKick - dt * 3.4);

    // 手套随真实心跳微脉冲 + 柔和漂浮
    if (this.gloveEl) {
      const img = this.gloveEl.querySelector('img');
      if (img) {
        const fy = Math.sin(t * 1.35) * 9 - this.beatKick * 5.5;
        const fr = Math.sin(t * 0.8) * 1.9;
        const sc = 1 + this.beatKick * 0.024;
        img.style.transform = `translate3d(0, ${fy.toFixed(2)}px, 0) rotate(${fr.toFixed(2)}deg) scale(${sc.toFixed(4)})`;
      }
    }

    // 1. 心跳 R 波爆发时的背景暖金呼吸光晕
    if (this.beatKick > 0.01) {
      const pulseGrad = ctx.createRadialGradient(gx, gy - 40, 12, gx, gy - 40, Math.max(w, h) * 0.48);
      pulseGrad.addColorStop(0, `rgba(246, 214, 99, ${(this.beatKick * 0.16).toFixed(3)})`);
      pulseGrad.addColorStop(1, 'rgba(246, 214, 99, 0)');
      ctx.fillStyle = pulseGrad;
      ctx.fillRect(0, 0, w, h);
    }

    // 2. 右侧专属水平监护基线导轨（两端柔焦渐隐）
    const railGrad = ctx.createLinearGradient(ecgStartX, baseLineY, ecgEndX, baseLineY);
    railGrad.addColorStop(0, 'rgba(246, 214, 99, 0)');
    railGrad.addColorStop(0.12, 'rgba(246, 214, 99, 0.14)');
    railGrad.addColorStop(0.88, 'rgba(246, 214, 99, 0.14)');
    railGrad.addColorStop(1, 'rgba(246, 214, 99, 0)');
    ctx.save();
    ctx.setLineDash([4, 6]);
    ctx.strokeStyle = railGrad;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(ecgStartX, baseLineY);
    ctx.lineTo(ecgEndX, baseLineY);
    ctx.stroke();
    ctx.restore();

    // 3. 医院监护仪「荧光扫描光头 + 前方实时擦除缺口 + 余辉拖尾」心电图
    const headIdx = this.lastSlot;
    const gapSlots = 20; // 扫描头前方实时抹除空隙宽度

    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let i = 1; i < this.numSlots; i++) {
      // 跳过扫描头前方擦除空隙
      const distAhead = (i - headIdx + this.numSlots) % this.numSlots;
      if (distAhead > 0 && distAhead <= gapSlots) continue;

      const prev = i - 1;
      const prevAhead = (prev - headIdx + this.numSlots) % this.numSlots;
      if (prevAhead > 0 && prevAhead <= gapSlots) continue;
      if (!this.hasData[i] || !this.hasData[prev]) continue;

      // 计算该点落后于扫描头的年龄 [0 = 最新在光头处, 1 = 最旧将要被擦除]
      const distBehind = (headIdx - i + this.numSlots) % this.numSlots;
      const freshness = 1 - clamp(distBehind / (this.numSlots - gapSlots), 0, 1);

      const fade = edgeFade((i - 0.5) / (this.numSlots - 1));
      if (fade <= 0.005) continue;

      const x0 = slotToX(prev);
      const x1 = slotToX(i);
      const y0 = baseLineY - this.samples[prev] * amp;
      const y1 = baseLineY - this.samples[i] * amp;

      const alpha = (0.1 + Math.pow(freshness, 1.85) * 0.85) * fade;
      ctx.strokeStyle = `rgba(246, 214, 99, ${alpha.toFixed(3)})`;
      ctx.lineWidth = 1.2 + Math.pow(freshness, 2.2) * 2.1;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
    }

    // 4. 实时移动的明亮荧光扫描探头圆点（两端自然淡出）
    const headFade = edgeFade(headIdx / (this.numSlots - 1));
    const headX = slotToX(headIdx);
    const headY = baseLineY - this.samples[headIdx] * amp;
    if (headFade > 0.01) {
      const haloR = 16 + this.beatKick * 18;
      const headGlow = ctx.createRadialGradient(headX, headY, 1, headX, headY, haloR);
      headGlow.addColorStop(0, `rgba(255, 253, 236, ${(0.98 * headFade).toFixed(3)})`);
      headGlow.addColorStop(0.32, `rgba(246, 214, 99, ${(0.65 * headFade).toFixed(3)})`);
      headGlow.addColorStop(1, 'rgba(246, 214, 99, 0)');
      ctx.fillStyle = headGlow;
      ctx.beginPath();
      ctx.arc(headX, headY, haloR, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = `rgba(255, 254, 242, ${headFade.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(headX, headY, 3.2 + this.beatKick * 1.6, 0, Math.PI * 2);
      ctx.fill();
    }

    // 每次 R 波心跳从扫描尖端荡开的扩散光环
    for (let i = this.headRings.length - 1; i >= 0; i--) {
      const hr = this.headRings[i];
      hr.r += 58 * dt;
      hr.life -= 1.6 * dt;
      if (hr.life <= 0) {
        this.headRings.splice(i, 1);
        continue;
      }
      ctx.strokeStyle = `rgba(246, 214, 99, ${(hr.life * 0.62).toFixed(3)})`;
      ctx.lineWidth = 1.6 * hr.life;
      ctx.beginPath();
      ctx.arc(hr.x, hr.y, hr.r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 5. 实时搏动的 ♥ BPM 医学监护标牌（右对齐置于示波带下方）
    const heartScale = 1 + this.beatKick * 0.38;
    ctx.save();
    ctx.translate(ecgEndX - 88, baseLineY + 30);
    ctx.scale(heartScale, heartScale);
    ctx.font = '13px "Cutive Mono", ui-monospace, monospace';
    ctx.fillStyle = this.beatKick > 0.25 ? '#fc4109' : 'rgba(246, 214, 99, 0.85)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('♥', 0, 0);
    ctx.restore();

    ctx.save();
    ctx.font = '12.5px "Cutive Mono", ui-monospace, monospace';
    ctx.fillStyle = 'rgba(246, 214, 99, 0.68)';
    ctx.textAlign = 'left';
    ctx.fillText(`${Math.round(this.bpm)} BPM`, ecgEndX - 74, baseLineY + 34);
    ctx.restore();

    // 6. 飘落的小雏菊花瓣与晶莹露珠（约束在右侧视觉区，绝不漂入左栏文字）
    for (const pt of this.petals) {
      pt.y += pt.vy * dt;
      pt.x += (pt.vx + Math.sin(t * 1.5 + pt.phase) * 0.012) * dt;
      pt.rot += pt.vrot * dt;
      if (pt.y > 0.96) Object.assign(pt, this.makePetal(false));
      if (w > 900 && pt.x * w < ecgStartX + 12) {
        pt.x = (ecgStartX + 14) / w;
        pt.vx = Math.abs(pt.vx);
      }

      const x = pt.x * w;
      const y = pt.y * h;
      const alpha = Math.sin(clamp((pt.y - 0.24) / 0.72, 0, 1) * Math.PI) * 0.82;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(pt.rot);
      if (pt.isDew) {
        ctx.fillStyle = `rgba(225, 252, 240, ${(alpha * 0.75).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(0, 0, pt.size * 0.36, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = `rgba(248, 244, 232, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.ellipse(0, 0, pt.size * 1.25, pt.size * 0.42, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }
}

/* ==========================================================================
   Scene 5: 04. conduct swarms — 真实 Boids 折纸鸟群 + 交互挥拍黄铜指挥棒
   ========================================================================== */

class SwarmConductorTheater {
  constructor() {
    this.canvas = document.getElementById('c4-swarm-canvas');
    this.stageEl = document.getElementById('c4-orb-photo');
    this.batonEl = document.getElementById('c4-baton');
    this.trail = [];
    this.birdImgs = [new Image(), new Image()];
    this.birdImgs[0].src = './assets/prop-origami-bird-up.webp';
    this.birdImgs[1].src = './assets/prop-origami-bird-down.webp';

    this.birds = Array.from({ length: 7 }, (_, i) => {
      const a = (i / 7) * Math.PI * 2;
      return {
        x: 0.5 + Math.cos(a) * 0.28,
        y: 0.5 + Math.sin(a) * 0.28,
        vx: -Math.sin(a) * 0.32,
        vy: Math.cos(a) * 0.32,
        flapPhase: Math.random() * Math.PI * 2,
        scale: 0.78 + (i % 3) * 0.14,
      };
    });
    this.tipX = 0.5;
    this.tipY = 0.35;
  }

  update(dt, now, mx, my, px, py) {
    const frame = syncCanvas(this.canvas);
    if (!frame) return;
    const { ctx, w, h } = frame;
    ctx.clearRect(0, 0, w, h);

    const t = now * 0.001;
    const rect = this.canvas.getBoundingClientRect();
    const cx = w * 0.5;
    const cy = h * 0.5;
    const rad = Math.min(w, h) * 0.44;

    // 1. 指挥棒目标点：默认按 4/4 拍优雅 ∞ 字弧线挥拍；鼠标移入舞台则直接由用户指挥！
    const localPx = px - rect.left;
    const localPy = py - rect.top;
    const mouseInOrb = Math.hypot(localPx - cx, localPy - cy) < rad * 1.25;

    let targetTipX;
    let targetTipY;
    if (mouseInOrb) {
      targetTipX = clamp(localPx / w, 0.14, 0.86);
      targetTipY = clamp(localPy / h, 0.14, 0.86);
    } else {
      // 利萨茹 ∞ 指挥曲线
      targetTipX = 0.5 + Math.sin(t * 2.15) * 0.24;
      targetTipY = 0.42 + Math.sin(t * 4.3) * 0.14;
    }

    this.tipX = lerp(this.tipX, targetTipX, Math.min(1, dt * 8));
    this.tipY = lerp(this.tipY, targetTipY, Math.min(1, dt * 8));

    const tipPx = this.tipX * w;
    const tipPy = this.tipY * h;

    // 旋转中心底部的黄铜指挥棒指向当前挥拍点
    if (this.batonEl) {
      const pivotX = cx;
      const pivotY = cy + rad * 0.42;
      const ang = Math.atan2(tipPy - pivotY, tipPx - pivotX) + Math.PI * 0.5;
      const clampedAng = clamp(ang, -0.95, 0.95);
      const lift = (0.42 - this.tipY) * 24;
      this.batonEl.style.transform = `translate3d(0, ${lift.toFixed(1)}px, 0) rotate(${((clampedAng * 180) / Math.PI).toFixed(2)}deg)`;
    }

    // 2. 绘制指挥棒尖端留下的流金指挥光轨
    this.trail.push({ x: tipPx, y: tipPy, life: 1 });
    if (this.trail.length > 34) this.trail.shift();

    for (let i = 1; i < this.trail.length; i++) {
      const a = this.trail[i - 1];
      const b = this.trail[i];
      b.life = Math.max(0, b.life - dt * 1.65);
      const ratio = i / this.trail.length;
      ctx.strokeStyle = `rgba(246, 214, 99, ${(ratio * 0.72).toFixed(3)})`;
      ctx.lineWidth = 1.2 + ratio * 3.8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }

    // 指挥尖点星芒
    const tg = ctx.createRadialGradient(tipPx, tipPy, 1, tipPx, tipPy, 18);
    tg.addColorStop(0, 'rgba(255, 245, 200, 0.92)');
    tg.addColorStop(1, 'rgba(246, 214, 99, 0)');
    ctx.fillStyle = tg;
    ctx.beginPath();
    ctx.arc(tipPx, tipPy, 18, 0, Math.PI * 2);
    ctx.fill();

    // 3. 7 只折纸飞鸟真实 Boids 群集算法（分离 + 对齐 + 凝聚 + 绕指挥尖盘旋）
    const birds = this.birds;
    for (let i = 0; i < birds.length; i++) {
      const b = birds[i];
      let sepX = 0, sepY = 0;
      let aliX = 0, aliY = 0;
      let cohX = 0, cohY = 0;
      let neighbors = 0;

      for (let j = 0; j < birds.length; j++) {
        if (i === j) continue;
        const o = birds[j];
        const dx = b.x - o.x;
        const dy = b.y - o.y;
        const d = Math.hypot(dx, dy);
        if (d < 0.24 && d > 0.001) {
          neighbors++;
          aliX += o.vx;
          aliY += o.vy;
          cohX += o.x;
          cohY += o.y;
          if (d < 0.13) {
            sepX += (dx / d) * (0.13 - d) * 14;
            sepY += (dy / d) * (0.13 - d) * 14;
          }
        }
      }

      if (neighbors > 0) {
        aliX = (aliX / neighbors - b.vx) * 1.4;
        aliY = (aliY / neighbors - b.vy) * 1.4;
        cohX = (cohX / neighbors - b.x) * 1.2;
        cohY = (cohY / neighbors - b.y) * 1.2;
      }

      // 绕指挥尖端做盘旋轨道引力（切向旋涡 + 向心力）
      const toX = this.tipX - b.x;
      const toY = this.tipY - b.y;
      const distTip = Math.hypot(toX, toY) + 0.001;
      const orbitR = 0.24;
      const radialForce = (distTip - orbitR) * 4.2;
      const swirlX = (-toY / distTip) * 0.95 + (toX / distTip) * radialForce;
      const swirlY = (toX / distTip) * 0.95 + (toY / distTip) * radialForce;

      b.vx += (sepX + aliX + cohX + swirlX) * dt;
      b.vy += (sepY + aliY + cohY + swirlY) * dt;

      const sp = Math.hypot(b.vx, b.vy);
      const minSp = 0.24;
      const maxSp = 0.56;
      if (sp > maxSp) {
        b.vx = (b.vx / sp) * maxSp;
        b.vy = (b.vy / sp) * maxSp;
      } else if (sp < minSp && sp > 0.001) {
        b.vx = (b.vx / sp) * minSp;
        b.vy = (b.vy / sp) * minSp;
      }

      b.x += b.vx * dt;
      b.y += b.vy * dt;

      // 柔和约束在蓝盘边界内回弹
      const dCenter = Math.hypot(b.x - 0.5, b.y - 0.5);
      if (dCenter > 0.44) {
        b.vx -= (b.x - 0.5) * 4.5 * dt;
        b.vy -= (b.y - 0.5) * 4.5 * dt;
      }

      // 按飞行速度切换展翅/收翅两帧
      b.flapPhase += dt * (8.5 + sp * 12);
      const wingIdx = Math.sin(b.flapPhase) > 0 ? 0 : 1;
      const img = this.birdImgs[wingIdx];
      const bx = b.x * w;
      const by = b.y * h;
      const heading = Math.atan2(b.vy, b.vx);

      ctx.save();
      ctx.translate(bx, by);
      // 鸟图原始朝向右侧；向左飞时垂直翻转保持优雅不肚皮朝上
      if (Math.cos(heading) < 0) {
        ctx.rotate(heading + Math.PI);
        ctx.scale(-1, 1);
      } else {
        ctx.rotate(heading);
      }
      const size = Math.min(w, h) * 0.175 * b.scale;
      if (img.complete && img.naturalWidth > 0) {
        ctx.shadowColor = 'rgba(8, 16, 56, 0.38)';
        ctx.shadowBlur = 10;
        ctx.shadowOffsetY = 6;
        ctx.drawImage(img, -size * 0.5, -size * 0.5, size, size);
      } else {
        // 图像未就绪前的极简矢量折纸兜底
        ctx.fillStyle = '#f4efe8';
        ctx.beginPath();
        ctx.moveTo(size * 0.4, 0);
        ctx.lineTo(-size * 0.35, -size * 0.25);
        ctx.lineTo(-size * 0.15, 0);
        ctx.lineTo(-size * 0.35, size * 0.25);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }
  }
}

/* ==========================================================================
   Scene 6: 05. guard the glitch — 融化怀表逆时针倒走秒针驱动
   ========================================================================== */

class GlitchDetailTheater {
  constructor() {
    this.secHand = document.getElementById('watch-hand-sec');
    this.minHand = document.getElementById('watch-hand-min');
    this.hourHand = document.getElementById('watch-hand-hour');
  }

  update(dt, now) {
    const t = now * 0.001;
    // 逆时针倒走（带机械跳秒质感！）
    const secSteps = Math.floor(t * 2) * 0.5;
    const secDeg = -(secSteps * 18) % 360;
    const minDeg = -(t * 2.2) % 360;
    const hourDeg = -(t * 0.35 + 42) % 360;
    if (this.secHand) this.secHand.setAttribute('transform', `rotate(${secDeg.toFixed(1)} 50 50)`);
    if (this.minHand) this.minHand.setAttribute('transform', `rotate(${minDeg.toFixed(1)} 50 50)`);
    if (this.hourHand) this.hourHand.setAttribute('transform', `rotate(${hourDeg.toFixed(1)} 50 50)`);
  }
}

/* ==========================================================================
   Scene 7: 06. architect meaning — 3D 铰链开门 + 流动星空日出 + 丁达尔光柱
   ========================================================================== */

class PortalDoorwayTheater {
  constructor() {
    this.cosmosCanvas = document.getElementById('c6-cosmos-canvas');
    this.lightCanvas = document.getElementById('c6-light-canvas');
    this.doorLeaf = document.getElementById('c6-door-leaf');
    this.openProgress = 0;
    this.targetOpen = 0;
    this.stars = Array.from({ length: 78 }, () => ({
      x: Math.random(),
      y: Math.random() * 0.64,
      r: 0.6 + Math.random() * 1.5,
      phase: Math.random() * Math.PI * 2,
      speed: 1.2 + Math.random() * 2.6,
    }));
    this.meteor = { active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, nextAt: 2000 };
  }

  onEnter() {
    this.openProgress = 0.08;
    this.targetOpen = 1;
  }

  onLeave() {
    this.targetOpen = 0;
  }

  update(dt, now, mx, my) {
    const t = now * 0.001;
    this.openProgress = lerp(this.openProgress, this.targetOpen, Math.min(1, dt * 2.6));

    // 1. 3D 铰链红木门页绕右侧门轴向门内优雅推开（且随鼠标轻度微调开合）
    const angle = 8 + this.openProgress * 62 + mx * 7;
    if (this.doorLeaf) {
      this.doorLeaf.style.transform = `rotateY(${(-angle).toFixed(2)}deg)`;
    }

    // 2. 门洞内部深邃视差星空 + 升起朝阳 + 海面波光
    const frame = syncCanvas(this.cosmosCanvas);
    if (frame) {
      const { ctx, w, h } = frame;
      const horizonY = h * 0.69 + my * 8;
      const parX = -mx * 18;

      // 深邃夜空到黄金破晓渐变
      const skyGrad = ctx.createLinearGradient(0, 0, 0, horizonY);
      skyGrad.addColorStop(0, '#071029');
      skyGrad.addColorStop(0.42, '#10255c');
      skyGrad.addColorStop(0.78, '#284a8e');
      skyGrad.addColorStop(0.93, '#e07a3d');
      skyGrad.addColorStop(1, '#ffd27a');
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, w, horizonY + 2);

      // 闪烁星辰
      for (const s of this.stars) {
        const tw = 0.35 + 0.65 * Math.sin(t * s.speed + s.phase);
        ctx.fillStyle = `rgba(255, 250, 232, ${tw.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(s.x * w + parX * 0.7, s.y * h, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // 周期性划过的流星
      if (!this.meteor.active && now > this.meteor.nextAt) {
        this.meteor = {
          active: true,
          x: w * (0.2 + Math.random() * 0.65),
          y: h * (0.08 + Math.random() * 0.25),
          vx: -190 - Math.random() * 90,
          vy: 110 + Math.random() * 60,
          life: 1,
          nextAt: now + 3800 + Math.random() * 3500,
        };
      }
      if (this.meteor.active) {
        this.meteor.x += this.meteor.vx * dt;
        this.meteor.y += this.meteor.vy * dt;
        this.meteor.life -= dt * 1.45;
        if (this.meteor.life <= 0) {
          this.meteor.active = false;
        } else {
          const mg = ctx.createLinearGradient(
            this.meteor.x,
            this.meteor.y,
            this.meteor.x - this.meteor.vx * 0.24,
            this.meteor.y - this.meteor.vy * 0.24
          );
          mg.addColorStop(0, `rgba(255, 252, 236, ${this.meteor.life.toFixed(2)})`);
          mg.addColorStop(1, 'rgba(255, 224, 150, 0)');
          ctx.strokeStyle = mg;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(this.meteor.x, this.meteor.y);
          ctx.lineTo(this.meteor.x - this.meteor.vx * 0.24, this.meteor.y - this.meteor.vy * 0.24);
          ctx.stroke();
        }
      }

      // 缓缓升起呼吸的金色太阳
      const sunX = w * 0.5 + parX * 1.1;
      const sunY = horizonY - 4 - Math.sin(t * 0.45) * 4;
      const halo = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, w * 0.46);
      halo.addColorStop(0, 'rgba(255, 250, 222, 0.96)');
      halo.addColorStop(0.25, 'rgba(255, 198, 96, 0.68)');
      halo.addColorStop(0.65, 'rgba(244, 128, 62, 0.22)');
      halo.addColorStop(1, 'rgba(244, 128, 62, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(sunX, sunY, w * 0.46, 0, Math.PI * 2);
      ctx.fill();

      // 深海与粼粼波光
      const seaGrad = ctx.createLinearGradient(0, horizonY, 0, h);
      seaGrad.addColorStop(0, '#2a4168');
      seaGrad.addColorStop(0.35, '#17294a');
      seaGrad.addColorStop(1, '#0c172c');
      ctx.fillStyle = seaGrad;
      ctx.fillRect(0, horizonY, w, h - horizonY);

      for (let i = 0; i < 16; i++) {
        const u = i / 15;
        const ry = horizonY + 4 + u * u * (h - horizonY - 8);
        const halfW = (14 + (1 - u) * 38) * (0.75 + 0.25 * Math.sin(t * 2.4 + i * 1.1));
        const shift = Math.sin(t * 1.7 + i * 0.9) * 8;
        ctx.fillStyle = `rgba(255, 222, 134, ${(0.72 - u * 0.48).toFixed(3)})`;
        ctx.fillRect(sunX - halfW + shift, ry, halfW * 2, 1.8 + u * 1.2);
      }
    }

    // 3. 从门缝泻出的柔和暖金丁达尔体积光柱（带边缘空气羽化）
    const lFrame = syncCanvas(this.lightCanvas);
    if (lFrame) {
      const { ctx, w, h } = lFrame;
      ctx.clearRect(0, 0, w, h);
      const strength = clamp(this.openProgress, 0, 1);
      if (strength > 0.05) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.filter = 'blur(22px)';
        const g = ctx.createLinearGradient(w * 0.7, h * 0.52, w * 0.14, h * 0.88);
        g.addColorStop(0, `rgba(255, 234, 168, ${(0.28 * strength).toFixed(3)})`);
        g.addColorStop(0.5, `rgba(255, 214, 122, ${(0.11 * strength).toFixed(3)})`);
        g.addColorStop(1, 'rgba(255, 214, 122, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(w * 0.67, h * 0.3);
        ctx.lineTo(w * 0.84, h * 0.82);
        ctx.lineTo(w * 0.14, h * 0.94);
        ctx.lineTo(w * 0.24, h * 0.54);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }
  }
}

/* ==========================================================================
   Scene 8: 07. own the horizon — 眨眼主角 + 真实齿数比啮合机械放大器 + 瓷盘涟漪
   ========================================================================== */

class AmplifierMachineTheater {
  constructor() {
    this.blink = new BlinkController(document.getElementById('c7-architect-blink'));
    this.gearBigL = document.getElementById('c7-gear-big-l');
    this.gearSmallL = document.getElementById('c7-gear-small-l');
    this.gearBigR = document.getElementById('c7-gear-big-r');
    this.gearSmallR = document.getElementById('c7-gear-small-r');
    this.rodOutline = document.getElementById('c7-crank-rod-outline');
    this.rodPath = document.getElementById('c7-crank-rod');
    this.pistonEl = document.getElementById('c7-piston-head');
    this.pistonPin = document.getElementById('c7-piston-pin');
    this.crankPin = document.getElementById('c7-crank-pin');
    this.gaugeNeedle = document.getElementById('c7-gauge-needle');
    this.steamPaths = [
      document.getElementById('c7-steam-1'),
      document.getElementById('c7-steam-2'),
    ];
    this.rippleEl = document.getElementById('c7-plate-ripple');
    this.angle = 0;
    this.boost = 0;
    this.lastMx = 0;
  }

  /**
   * 实测精密齿轮解析啮合公式：
   * 大黄铜轮 39 齿 (theta0 = 2.502°)，小红铜轮 26 齿 (theta0 = 7.626°)，传动比精确 39/26 = 1.5
   * 给定大轮顺时针旋转角 alphaDeg 与连心线角度 phiDeg，返回小轮精确咬合顺时针旋转角
   */
  meshSmallDeg(alphaDeg, phiDeg) {
    const N_BIG = 39;
    const N_SML = 26;
    const TH0_BIG = 2.502;
    const TH0_SML = 7.626;
    return phiDeg + 180 - TH0_SML + 180 / N_SML - (N_BIG / N_SML) * (alphaDeg + TH0_BIG - phiDeg);
  }

  triggerPlateRipple() {
    if (!this.rippleEl) return;
    this.rippleEl.classList.remove('is-pulsing');
    void this.rippleEl.offsetWidth;
    this.rippleEl.classList.add('is-pulsing');
  }

  update(dt, now, mx) {
    this.blink.update(now);
    const t = now * 0.001;

    // 鼠标移动速度为背后的放大器齿轮注入轻微动能加速
    const dm = Math.abs(mx - this.lastMx);
    this.lastMx = mx;
    this.boost = lerp(this.boost, clamp(dm * 34, 0, 2.0), Math.min(1, dt * 6));

    // 主轴旋转角（弧度）
    const speed = 0.58 + this.boost;
    this.angle += speed * dt;
    const degBigL = (this.angle * 180) / Math.PI;
    const degSmallL = this.meshSmallDeg(degBigL, -36);

    const degBigR = -degBigL * 0.82;
    const degSmallR = this.meshSmallDeg(degBigR, -146);

    if (this.gearBigL) this.gearBigL.style.transform = `rotate(${degBigL.toFixed(2)}deg)`;
    if (this.gearSmallL) this.gearSmallL.style.transform = `rotate(${degSmallL.toFixed(2)}deg)`;
    if (this.gearBigR) this.gearBigR.style.transform = `rotate(${degBigR.toFixed(2)}deg)`;
    if (this.gearSmallR) this.gearSmallR.style.transform = `rotate(${degSmallR.toFixed(2)}deg)`;

    // 真实曲柄滑块机构数学解算：曲柄销钉铆在大齿轮第 4 根实体黄铜辐条上（实测 268.2°，r = 41px）
    if (this.rodPath && this.pistonEl) {
      const cx = 108;
      const cy = 194;
      const r = 41;
      const L = 114;
      const spokeRad = this.angle + (268.2 * Math.PI) / 180;
      const pinX = cx + Math.cos(spokeRad) * r;
      const pinY = cy + Math.sin(spokeRad) * r;
      // 滑块沿 x = 108 竖直导轨严格上下往复
      const dx = pinX - cx;
      const pistonY = pinY - Math.sqrt(Math.max(100, L * L - dx * dx));
      const dStr = `M ${pinX.toFixed(2)} ${pinY.toFixed(2)} L ${cx} ${pistonY.toFixed(2)}`;
      this.rodPath.setAttribute('d', dStr);
      if (this.rodOutline) this.rodOutline.setAttribute('d', dStr);
      this.pistonEl.setAttribute('transform', `translate(${cx}, ${pistonY.toFixed(2)})`);
      if (this.pistonPin) this.pistonPin.setAttribute('transform', `translate(${cx}, ${pistonY.toFixed(2)})`);
      if (this.crankPin) this.crankPin.setAttribute('transform', `translate(${pinX.toFixed(2)}, ${pinY.toFixed(2)})`);
    }

    // 右侧精密指针表随放大器动能摆动
    if (this.gaugeNeedle) {
      const needleDeg = -32 + Math.sin(t * 2.1) * 18 + this.boost * 28;
      this.gaugeNeedle.setAttribute('transform', `rotate(${needleDeg.toFixed(1)} 60 64)`);
    }

    // 桌面热咖啡双股丝滑水汽
    this.steamPaths.forEach((p, idx) => {
      if (!p) return;
      const ph = idx * 2.1;
      const baseX = idx === 0 ? 15 : 24;
      const w1 = baseX - 5 + Math.sin(t * 2.4 + ph) * 5;
      const w2 = baseX + 5 + Math.cos(t * 2.0 + ph) * 5;
      p.setAttribute('d', `M ${baseX} 34 Q ${w1.toFixed(1)} 22 ${baseX} 14 Q ${w2.toFixed(1)} 6 ${baseX} 2`);
    });
  }
}

/* ==========================================================================
   Scene 10: — Outro — 极细腻暖金星尘与微聚光
   ========================================================================== */

class OutroStardustTheater {
  constructor() {
    this.canvas = document.getElementById('outro-stardust-canvas');
    this.motes = Array.from({ length: 40 }, () => ({
      x: Math.random(),
      y: Math.random(),
      vy: 0.008 + Math.random() * 0.018,
      r: 0.8 + Math.random() * 1.8,
      phase: Math.random() * Math.PI * 2,
      warm: Math.random() < 0.35,
    }));
  }

  update(dt, now, mx, my, px, py) {
    const frame = syncCanvas(this.canvas);
    if (!frame) return;
    const { ctx, w, h } = frame;
    ctx.clearRect(0, 0, w, h);

    const t = now * 0.001;
    // 跟随光标的极淡暖橙暗室聚光
    const g = ctx.createRadialGradient(px, py, 10, px, py, 280);
    g.addColorStop(0, 'rgba(252, 65, 9, 0.07)');
    g.addColorStop(1, 'rgba(252, 65, 9, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    for (const m of this.motes) {
      m.y -= m.vy * dt;
      if (m.y < -0.02) {
        m.y = 1.02;
        m.x = Math.random();
      }
      const x = m.x * w + Math.sin(t * 0.9 + m.phase) * 14;
      const y = m.y * h;
      const a = 0.16 + 0.24 * Math.sin(t * 2.1 + m.phase);
      ctx.fillStyle = m.warm
        ? `rgba(252, 92, 42, ${a.toFixed(3)})`
        : `rgba(244, 239, 232, ${a.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(x, y, m.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

/* ==========================================================================
   统一活体剧场总调度器（仅驱动当前激活幕，非激活幕零性能消耗）
   ========================================================================== */

export class SceneTheaters {
  constructor() {
    this.reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.px = window.innerWidth * 0.5;
    this.py = window.innerHeight * 0.5;

    window.addEventListener(
      'pointermove',
      (e) => {
        this.px = e.clientX;
        this.py = e.clientY;
      },
      { passive: true }
    );

    this.theaters = {
      hero: new HeroOpticsTheater(),
      what: new FaucetFluidTheater(),
      c1: new HorizonAntigravityTheater(),
      c2: new CrtOscilloscopeTheater(),
      c3: new PulseDaisyTheater(),
      c4: new SwarmConductorTheater(),
      c5: new GlitchDetailTheater(),
      c6: new PortalDoorwayTheater(),
      c7: new AmplifierMachineTheater(),
      outro: new OutroStardustTheater(),
    };
    this.lastSceneId = null;
  }

  onSceneChange(sceneId) {
    if (this.lastSceneId === 'c6' && sceneId !== 'c6') {
      this.theaters.c6.onLeave();
    }
    if (sceneId === 'c6') {
      this.theaters.c6.onEnter();
    }
    this.lastSceneId = sceneId;
  }

  onPlateStrike() {
    this.theaters.c7.triggerPlateRipple();
  }

  update(dt, now, activeSceneId, mx, my) {
    if (this.reduced) return;
    const theater = this.theaters[activeSceneId];
    if (theater && theater.update) {
      theater.update(dt, now, mx, my, this.px, this.py);
    }
  }
}
