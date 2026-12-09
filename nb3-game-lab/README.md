# NB3 GAME LAB · Nano Banana 3 游戏资产实时检视台

基于 Vertex AI `gemini-nano-banana-3` 原生生成的 **12 组图像/拆层/法线/深度资产 + 3 张可编程分层 SVG** 构建的 4 合 1 零依赖浏览器游戏引擎工作台。

- **在线演示**：<https://yuanyang749.github.io/model-playground/nb3-game-lab/>
- **直达各视图**：
  - `01 法线光照`：<https://yuanyang749.github.io/model-playground/nb3-game-lab/#lighting>
  - `02 拆层视差`：<https://yuanyang749.github.io/model-playground/nb3-game-lab/#parallax>
  - `03 SVG 卡牌`：<https://yuanyang749.github.io/model-playground/nb3-game-lab/#cards>
  - `04 提灯地牢`：<https://yuanyang749.github.io/model-playground/nb3-game-lab/#fusion>

## 四大实测模式

1. **01 法线光照（WebGL2 Normal + Metric Depth）**：单张原画衍生相机空间 3D 表面法线与连续公制深度，支持鼠标实时点光源、拖动分屏对比、深度视差及纯白模（Clay）验真。
2. **02 拆层视差（Layer Decomposition + 8 帧动作图集）**：单次 API 像素对齐拆出 4 层透明场景，结合 4×2 透明底骑士动作精灵图集（奔跑/待机/跃起/下落）与 3D Z-轴 5 层爆炸视图。
3. **03 SVG 卡牌（可编程 3D 分层 SVG 肉鸽战斗）**：直接内联 3 张 `svg_layering` 肉鸽卡牌与透明底 Boss「深渊守卫」，支持悬停裸眼 3D 全息视差、一键 3D Z-轴拆层展开、三语热切换、狂暴数值实时注入、出牌滤镜脉冲与 SVG DOM X-Ray 实时节点透视（支持单层显隐）。
4. **04 提灯地牢（5-Pass WebGL2 终极合体）**：融合多景深拆层与 1:1 像素对齐的 8 帧角色 3D 法线图集，实现随身摇曳暖橙提灯、鼠标青色探照灯、左转自动 `N.x` 法线镜像与实时白模法线贴合透视。

## 本地运行

```bash
python3 -m http.server 8766 --directory .
# 打开 http://localhost:8766
```
