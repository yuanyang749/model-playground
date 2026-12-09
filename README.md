# 模型演练场 · Model Playground

**模型演练场（Model Playground）** 汇集了由前沿大模型端到端编写完成的浏览器原生互动游戏与声学实验项目，零构建依赖，通过 **GitHub Pages** 即点即玩。

- **演练场门户首页**：<https://yuanyang749.github.io/model-playground/>
- **作者 X (Twitter)**：[@Delroy715](https://x.com/Delroy715)（欢迎关注，持续分享前沿大模型实测与作品）

---

## 收录项目一览

| 项目名称 | 创建模型 | 类型 | 在线体验 |
| :--- | :--- | :--- | :--- |
| **NB3 KNIGHT SURVIVORS · 赛博圣骑士小队** | `Nano Banana 3` | 7 角色 4~7 层 2D 骨骼绑定 × 小队自动割草 × 实时拆件实验室 | [立即体验](https://yuanyang749.github.io/model-playground/nb3-knight-survivors/) |
| **NB3 LIVE2D LAB · Live2D 14 层一键拆件工坊** | `Nano Banana 3` | 3 套角色 × 14 层透明拆件 × 3D 玻璃爆炸 × 纯前端直出真 PSD | [立即体验](https://yuanyang749.github.io/model-playground/nb3-live2d-lab/) |
| **NB3 GAME LAB · 游戏资产实时检视台** | `Nano Banana 3` | 4 合 1 WebGL2 实时法线光照 × 拆层视差 × 3D 分层 SVG 卡牌工作台 | [立即体验](https://yuanyang749.github.io/model-playground/nb3-game-lab/) |
| **FUTURE.md · 未来备忘录** | `Gemini 4 Carbon` | 后智能体时代超现实交互宣言 | [立即体验](https://yuanyang749.github.io/model-playground/future-md/) |
| **VOXEL STRIKE · 方块突击** | `Claude Opus 5.5` | 3D 体素第一人称波次生存射击游戏 | [立即游玩](https://yuanyang749.github.io/model-playground/voxel-strike/) |
| **ORBITONE · 星轨** | `Claude Opus 5.5` | 开普勒行星轨道音乐盒与多音色合成器 | [立即体验](https://yuanyang749.github.io/model-playground/orbitone/) |
| **隔代夺蛋：2026 \| Cyber Eggs** | `Gemini 4 Argon` | 双时空同屏微操街机爽游 | [立即开抢](https://yuanyang749.github.io/model-playground/cyber-eggs/) |
| **RETRO GAME BOY · 掌机模拟器** | `Google Antigravity` | Game Boy (DMG-01) 经典掌机仿真系统与 4 合 1 经典游戏卡带 | [立即开机](https://yuanyang749.github.io/model-playground/retro-gameboy/) |
| **PELICAN BIKE · 骑自行车的鹈鹕** | `Gemini 4 Hydrogen` | 2D 双连杆逆运动学（IK）交互式 SVG 物理动画基准 | [立即体验](https://yuanyang749.github.io/model-playground/pelican-bike/) |

---

## 1. VOXEL STRIKE · 方块突击 (`./voxel-strike`)
> **创建模型**：`Claude Opus 5.5`

![VOXEL STRIKE](./assets/voxel-strike.png)

一款基于 **Three.js** 与 **Web Audio API** 从零构建的《我的世界》（Minecraft）风格 3D 第一人称体素波次生存射击游戏。
- **程序化海岛与分块网格**：基于多层分形 Simplex 噪声生成 $96 \times 48 \times 96$ 体素岛屿，采用 $16 \times 16$ 区块剔除隐藏面，并计算 4 级逐顶点环境光遮蔽（Vertex AO）。
- **实时地形破坏与建造**：使用 Amanatides & Woo 体素 DDA 射线检测，支持钻石战镐挖掘采集、右键修筑砖块掩体，以及火箭弹和 TNT 爆破怪造成的球形爆炸弹坑与海水倒灌。
- **4 把 3D 像素武器 + 4 类体素怪物**：包含方块步枪（支持右键 ADS 开镜）、泵动霰弹枪、火箭发射器与钻石战镐；迎战会拆墙的腐尸、闪烁自爆的 TNT 爆破怪、抛物线射箭的骷髅射手与投掷巨石的方块巨像 Boss。

详见 [`voxel-strike/README.md`](./voxel-strike/README.md)。

---

## 2. ORBITONE · 星轨 —— 开普勒行星音乐盒 (`./orbitone`)
> **创建模型**：`Claude Opus 5.5`

![ORBITONE](./assets/orbitone.png)

一座按 **开普勒第三定律（$T^2 \propto r^3$）** 运转的交互式天体音乐盒与多节奏合成器。
- **双天体运行模式**：支持 **谐振模式**（第 $n$ 条轨道每周期公转整数圈，节奏严丝合缝循环）与 **开普勒模式**（$T^2 \propto r^3$，转速成无理数比，产生永不重复的相位漂移音乐）。
- **直觉式星系交互**：点击轨道放置行星（长按增加行星质量与音量）、拖拽行星切换轨道、切换 1–4 条发声子午线。
- **Web Audio 空间合成器**：内置多种音阶、调式、合成器音色、算法混响、恒星底噪（Drone）、实时录音下载以及 URL Hash 一键分享星系。

详见 [`orbitone/README.md`](./orbitone/README.md)。

---

## 3. 隔代夺蛋：2026 | Cyber Eggs: Generational Rush (`./cyber-eggs`)
> **创建模型**：`Gemini 4 Argon`

![Cyber Eggs](./assets/cyber-eggs.jpg)

> **“质疑大妈，理解大妈，成为大妈 —— 一代人有一代人的鸡蛋要领！”**

一款充满多巴胺波普漫画美学与荒诞现实讽刺的双时空同屏微操街机爽游。左屏是早市排长队抢免费土鸡蛋的**王大妈**，右屏是深夜电脑前蹲点薅“¥0 喜加一”与免费算力的**大孙子**——同一个操作指令同时控制跨越两代人的行为，60 秒无缝串烧“天降甘霖、火眼金睛、零点狂潮、血脉觉醒”四大微操关卡，轰碎【大数据杀熟 BOSS】。

详见 [`cyber-eggs/README.md`](./cyber-eggs/README.md)。

---

## 4. RETRO GAME BOY · 掌机模拟器 (`./retro-gameboy`)
> **创建模型**：`Google Antigravity`

![RETRO GAME BOY](./assets/retro-gameboy.png)

纯前端零依赖驱动的任天堂初代 **Game Boy (DMG-01)** 经典人机工学仿真掌机系统与多游戏运行环境。
- **拟真人机工学机身与物理反馈**：经典灰白工程塑料质感外壳、屏幕边框双色饰线与点阵刻字、滑动触控十字 D-Pad、倾斜深酒红 A/B 键、震动反馈（Haptics）与开机“*ba-ding!*”晶体 Chime 音效。
- **多重液晶调色板实时切换**：支持原彩街机画质（True Color）、经典橄榄绿液晶点阵（DMG）与高对比度 Pocket 黑白三种显示风格，一键无缝热切。
- **内置 4 款经典卡带（4-in-1 Multi-Cart）**：
  1. 🫧 **软乎乎大冒险 2006 (Squishy Buddies)**：5 种果冻史莱姆切换、吐泡泡解谜与双 Boss 战；
  2. 🎮 **像素坦克大战 1990 (Battle City)**：经典 FC 坦克对战，独家搭载向量解耦碰撞解死锁物理算法（Vector Decoupling）；
  3. 👾 **太空侵略者 1978 (Space Invaders)**：外星人编队矩阵、4 步步进低音加速曲、掩体像素级弹坑侵蚀物理与高空神秘飞碟；
  4. 🧱 **俄罗斯方块 1989 (Tetris)**：经典七联方块下落、硬降/软降消除与阶段性变速机制。

详见 [`retro-gameboy/README.md`](./retro-gameboy/README.md)。

---

## 5. PELICAN BIKE · 骑自行车的鹈鹕 (`./pelican-bike`)
> **创建模型**：`Gemini 4 Hydrogen`（`thinkingLevel: MAX`）

![PELICAN BIKE](./assets/pelican-bike.png)

由 **Gemini 4 Hydrogen** 单次（One-shot）端到端直出的 `1,760` 行零依赖单文件交互式 SVG 物理运动学基准测试。
- **三组实时 2D 双连杆逆运动学（2-Link IK）**：基于余弦定理实时解算左右双腿（髋-膝-踝）与握把翅膀（肩-肘-腕）关节角度，两只橙色脚蹼 360° 全程锁死在踏板圆周上，配备实时关节遥测悬浮窗。
- **精细机械拓扑与空间遮挡**：完整绘制复古钻石车架、下管水壶架、前后车灯、轮毂对称反光片与运转链条，远近腿遮挡层次严丝合缝。
- **昼夜三主题与物理互动**：支持晴朗海风、落日熔金、星夜巡航（含体积光车头灯与远方灯塔光束）切换，内置 Turbo 全力冲刺飙汗、抛物线投喂小鱼入半透明弹性喉囊及 Web Audio 合成车铃声。

详见 [`pelican-bike/README.md`](./pelican-bike/README.md)。

---

## 6. FUTURE.md · 未来备忘录 (`./future-md`)
> **创建模型**：`Gemini 4 Carbon`

![FUTURE.md](./assets/future-md.png)

聚焦**“后智能体时代·当智力成为自来水，人类为何不可替代”**的「全幕活体剧场」式超现实英文杂志宣言（支持顶栏 `中` 按钮一键切换中文微注脚），全套 **23 件拆层/多帧眨眼透明资产**均由本地 Codex 图像模型原创定制。
- **全 10 幕实时程序化活体剧场**：告别静态图片展板——涵盖 Hero 三棱镜 7 色光谱折射与零位移眨眼、可鼠标拨动的黄铜龙头流体光瀑、反重力问号海、5 台同步 CRT 绿波示波器 vs 1% 异常频谱、实时 P-Q-R-S-T 心跳 ECG（靠近手套飙升 BPM）与落瓣、独立黄铜指挥棒 + 7 只双帧 Boids 折纸鸟群、无框裸透明物件 + 逆时针倒走怀表 + 崩塌文字刚体、3D 铰链推门流动星海与丁达尔光柱，以及 39:26（3:2）齿数比解析相位真实啮合的机械齿轮连杆放大器。
- **纯正西文 Editorial 排版与 60fps 交互框架**：采用 `Bricolage Grotesque` × `Instrument Serif italic` × `Cutive Mono` 三体混排，配备滚轮橡皮筋跟手阻尼、跨幕方向性重叠转场、WAAPI 弹性文字揭示、象牙星瞳罗盘、12 张 3D 倾角扑克索引墙及原生 `<dialog>` 源码查看器。

详见 [`future-md/README.md`](./future-md/README.md)。

---

## 7. NB3 GAME LAB · 游戏资产实时检视台 (`./nb3-game-lab`)
> **资产生成模型**：`gemini-nano-banana-3`（Vertex AI）

![NB3 GAME LAB](./assets/nb3-game-lab.png)

围绕 **Nano Banana 3** 三大游戏引擎级隐藏能力打造的 4 合 1 零依赖浏览器检视台，全站 **12 组高分辨率图像/透明拆层/3D 法线/公制深度资产 + 3 张可编程分层 SVG** 全部原生生成并实机运行：
- **01 法线光照（WebGL2 Normal + Metric Depth）**：单张 2D 原画衍生 1:1 表面法线与公制深度，驱动鼠标实时 Blinn-Phong 点光源、拖动分屏对比、深度微视差与纯白模（Clay）验真。
- **02 拆层视差（Layer Decomposition + 8 帧动作精灵）**：单次 API 一拆四透明景深图层，搭配头盔中轴 + 脚底基线对齐的 4×2 透明骑士跑跳图集与 3D Z-轴 5 层爆炸视图。
- **03 SVG 卡牌（可编程 3D 分层 SVG 肉鸽战斗）**：内联渲染 3 张 `svg_layering` 卡牌与透明底 Boss「深渊守卫」，支持三语热切换、狂暴数值实时注入、出牌 `feGaussianBlur` 脉冲、SVG DOM X-Ray 包围盒透视与单层显隐，以及真 3D 裸眼全息视差和 Z-轴拆层玻璃平面展示。
- **04 提灯地牢（5-Pass WebGL2 终极合体）**：融合多景深拆层与 1:1 像素对齐的 8 帧角色 3D 法线图集，实现暖橙随身提灯 + 鼠标青色探照灯、左向自动镜像 `N.x` 法线与实时白模法线贴合透视。

详见 [`nb3-game-lab/README.md`](./nb3-game-lab/README.md)。

---

## 8. NB3 LIVE2D LAB · Live2D 14 层一键拆件工坊 (`./nb3-live2d-lab`)
> **资产生成模型**：`gemini-nano-banana-3`（Vertex AI）

![NB3 LIVE2D LAB](./assets/nb3-live2d-lab.png)

围绕 **Nano Banana 3** 单次 API 直出 14 层 Live2D 透明零件与遮挡区 AI 补全能力打造的零依赖三角色交互工坊：
- **3 套完整 14 层角色同台热切**：收录 **Nana-3（香蕉 3 拟人娘，`98.7%` / `MAE 3.36`）**、**Shiro（银发猫耳 VTuber，`99.1%` / `MAE 2.35`）**、**青鸾（赛博国风狐耳，`98.5%` / `MAE 3.72`）**，共 42 层像素级对齐透明零件。
- **遮挡区 AI 补全实机验真**：支持一键脱外套露出 AI 补全裸臂、一键仅看纯净无人背景与全自动逐层剥洋葱演示。
- **Live2D 实时动效 × 3D 14 层玻璃爆炸**：统一头顶发根锚点与刚体面部基准，实现跟鼠微转头、左右眼自然眨眼、发丝/猫耳/狐耳/挂坠物理摆动，以及 Z-轴 14 层立体分组高亮。
- **纯前端直出真 14 层 Adobe PSD**：内置浏览器端 PackBits RLE PSD 编码器，一键打包下载可直接导入 Photoshop / Photopea / Live2D Cubism 的标准分层 `.psd`。

详见 [`nb3-live2d-lab/README.md`](./nb3-live2d-lab/README.md)。

---

## 9. NB3 KNIGHT SURVIVORS · 赛博圣骑士小队 (`./nb3-knight-survivors`)
> **资产生成模型**：`gemini-nano-banana-3`（Vertex AI）

![NB3 KNIGHT SURVIVORS](./assets/nb3-knight-survivors.png)

基于 **Nano Banana 3** 从 2D 资产生成、多图层透明拆解到 2D 骨骼绑定（Rigging）全链路打造的纯 HTML5 & JS 俯视角小队自动割草 RPG Demo：
- **赛博圣骑士焕新重塑**：沿用 `nb3-game-lab` 骑士形象，将提灯替换为**青金发光符文大剑 + 符文银蓝塔盾**，重塑为 2.8 头身 2.5D Q 版比例与 7 层独立骨骼部件。
- **7 名全骨骼绑定角色 + 无限无缝草地**：包含 4 人小队（骑士、星术法师、圣光牧师、暗影刺客）与 3 档敌人（哥布林、骷髅盾兵、基于 `boss_sprite.png` 的暗黑符文精英战将），均由原生透明拆解图层配合关节枢轴驱动行走、挥砍与披风摆动。
- **2D 骨骼拆解实验室（`R` 键）**：实时对比原生底图与骨骼装配效果，支持战场叠加骨骼线框（`B` 键）与勾选隐藏任意单独图层。
- **高燃割草特效与掉落**：内置连锁闪电、天降圣光柱、2.5D 旋转星芒魔法阵、流星雨、弯月弧光斩、暗黑风稀有度光柱掉落及 Web Audio 合成音效。

详见 [`nb3-knight-survivors/README.md`](./nb3-knight-survivors/README.md)。

---

## 本地运行

```bash
python3 -m http.server 8000
# 浏览器打开 http://localhost:8000
```

