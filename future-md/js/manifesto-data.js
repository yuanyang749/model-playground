/**
 * FUTURE.md V2 — 纯正英文字体杂志主视觉 + 可选双语微注脚 + 100% 原创 Codex 资产配置
 */

export const RAW_MARKDOWN = `# FUTURE.md

A WORKING MANIFESTO FOR THE POST-INFERENCE ERA · NOV 2026

> a working manifesto for the post-inference era.
> not a forecast. not a hype deck. notes to stay human.
> last compiled at 02:14 am, while agents shipped overnight.

## what happens next

Intelligence is becoming tap water.

Everyone says "taste." Taste is just the surface.
Underneath it is an engine no model can own:
intent, skin in the game, and unreasonable care.

## the human protocol

### 01. hoard questions, not answers

Answers are deflating. Questions are compounding.
The average is the floor, not the ceiling.

Collect the questions that make an algorithm hesitate.

### 02. escape the regression to the mean

Models average the entire internet.
Smooth. Polite. Utterly forgettable.

Real craft lives beyond the velvet rope —
in the 1% that refuses to average out.

### 03. keep skin in the physical world

Agents can simulate ten thousand futures,
yet never lose sleep at 3 a.m. over a single wrong call.

Stakes require a pulse.

### 04. conduct swarms, don't race calculators

Stop competing with silicon on velocity.

Treat AI as a verb, never an altar.
Step onto the podium — define the tension, edit the silence, own the tempo.

### 05. guard the glitch and the unspoken

Machines chase symmetry. Humans recognize each other in the cracks.

Keep the kintsugi seams, the folded drafts, the half-finished sentences,
and the pauses no tokenizer can compress.

### 06. architect meaning in post-scarcity

When building anything costs zero,
"why should this exist?" becomes the only hard problem left.

### 07. own the horizon. fully.

AI is not the equalizer. It is the amplifier.

When the output feels hollow, don't blame the model.
Sharpen the human signing it.

## protocols for the human loop

### things to deprecate

- ~~treating "AI" as a noun instead of a verb~~
- ~~prompting once and spectating the result~~
- ~~sanding down edges just to please a benchmark~~
- ~~waiting for the next model release before shipping~~

### things to compile daily

- ==ship the ugly first draft, then iterate to version 100==
- ==walk somewhere no recommendation feed can index==
- ==ask the dumber, more foundational question out loud==
- ==put your real name on everything you release==

---

Every model name in your config will expire in six months. That is fine.
I'd rather be specifically wrong than vaguely correct.

— stay specifically human.
`;

export const SCENES = [
  {
    id: 'hero',
    num: 'F',
    crumb: '',
    cardTitle: 'FUTURE.md',
    cardSub: 'post-inference manifesto',
    room: '#1133b8',
    hud: 'light',
    cardBg: '#1133b8',
    cardImg: './assets/hero-architect.webp',
    cardTransparent: true,
    transition: 'iris',
    beats: [
      {
        sub: 0,
        anchor: '.h-slot',
        dotRadius: 1,
        holdMs: 3800,
      },
    ],
  },
  {
    id: 'what',
    num: '?',
    crumb: '## what happens next',
    cardTitle: 'what happens next',
    cardSub: 'intelligence as tap water',
    room: '#f4efe8',
    hud: 'dark',
    cardBg: '#d8402c',
    cardImg: './assets/prop-faucet.webp',
    cardTransparent: true,
    transition: 'lift',
    beats: [
      { sub: 0, anchor: '.what-anchor-1', dotRadius: 1, holdMs: 3600 },
      { sub: 1, anchor: '.what-anchor-2', dotRadius: 1.08, holdMs: 4200 },
    ],
  },
  {
    id: 'c1',
    num: '01',
    crumb: '### 01. hoard questions, not answers',
    cardTitle: 'hoard questions',
    cardSub: 'the average is the floor',
    room: '#ffabc8',
    hud: 'dark',
    cardBg: '#f6d663',
    cardImg: './assets/hero-architect.webp',
    cardTransparent: true,
    cardInvert: true,
    transition: 'split',
    beats: [
      { sub: 0, anchor: '.c1-anchor-1', dotRadius: 1, holdMs: 3600 },
      { sub: 1, anchor: '.c1-anchor-2', dotRadius: 1.15, holdMs: 4000 },
    ],
  },
  {
    id: 'c2',
    num: '02',
    crumb: '### 02. escape the regression to the mean',
    cardTitle: 'escape the mean',
    cardSub: 'beyond the velvet rope',
    room: '#5d9dc5',
    hud: 'dark',
    cardBg: '#5d9dc5',
    cardImg: './assets/prop-crt-clone.webp',
    cardTransparent: true,
    transition: 'lift',
    beats: [
      { sub: 0, anchor: '.c2-anchor-1', dotRadius: 1, holdMs: 3600 },
      { sub: 1, anchor: '.c2-anchor-2', dotRadius: 1.22, arc: 120, holdMs: 4400 },
    ],
  },
  {
    id: 'c3',
    num: '03',
    crumb: '### 03. keep skin in the physical world',
    cardTitle: 'skin in the game',
    cardSub: 'stakes require a pulse',
    room: '#1a3a24',
    hud: 'light',
    cardBg: '#a6ba72',
    cardImg: './assets/prop-glove-daisy.webp',
    cardTransparent: true,
    transition: 'depth',
    beats: [
      { sub: 0, anchor: '.c3-anchor-1', dotRadius: 1, holdMs: 3500 },
      { sub: 1, anchor: '.c3-anchor-2', dotRadius: 1.12, holdMs: 4300 },
    ],
  },
  {
    id: 'c4',
    num: '04',
    crumb: "### 04. conduct swarms, don't race calculators",
    cardTitle: 'conduct swarms',
    cardSub: 'AI as a verb',
    room: '#f6d663',
    hud: 'dark',
    cardBg: '#1133b8',
    cardImg: './assets/prop-conductor.webp',
    cardTransparent: true,
    transition: 'lift',
    beats: [
      { sub: 0, anchor: '.c4-anchor-1', dotRadius: 1, holdMs: 3400 },
      { sub: 1, anchor: '.c4-anchor-2', dotRadius: 1.15, holdMs: 4400 },
    ],
  },
  {
    id: 'c5',
    num: '05',
    crumb: '### 05. guard the glitch and the unspoken',
    cardTitle: 'guard the glitch',
    cardSub: 'drag & toss the cracks',
    room: '#cbb0f8',
    hud: 'dark',
    cardBg: '#e7cfff',
    cardImg: './assets/glitch-kintsugi.webp',
    cardTransparent: true,
    transition: 'lift',
    beats: [
      { sub: 0, anchor: '.c5-anchor-1', dotRadius: 1, holdMs: 3300 },
      { sub: 1, anchor: '.c5-anchor-2', dotRadius: 1.28, holdMs: 5200 },
    ],
  },
  {
    id: 'c6',
    num: '06',
    crumb: '### 06. architect meaning in post-scarcity',
    cardTitle: 'architect meaning',
    cardSub: 'why should this exist?',
    room: '#68b288',
    hud: 'dark',
    cardBg: '#ffabc8',
    cardImg: './assets/prop-portal.webp',
    cardTransparent: true,
    transition: 'depth',
    beats: [
      { sub: 0, anchor: '.c6-anchor-1', dotRadius: 1, holdMs: 3400 },
      { sub: 1, anchor: '.c6-anchor-2', dotRadius: 1.15, holdMs: 4200 },
    ],
  },
  {
    id: 'c7',
    num: '07',
    crumb: '### 07. own the horizon. fully.',
    cardTitle: 'own the horizon',
    cardSub: 'AI is the amplifier',
    room: '#a67325',
    hud: 'light',
    cardBg: '#a67325',
    cardImg: './assets/table-architect.webp',
    cardTransparent: true,
    transition: 'lift',
    beats: [
      { sub: 0, anchor: '.c7-anchor-1', dotRadius: 1, holdMs: 3600 },
      { sub: 1, anchor: '.c7-plate-slot', dotRadius: 1.28, arc: 165, holdMs: 4500 },
    ],
  },
  {
    id: 'notes',
    num: '±',
    crumb: '## protocols for the human loop',
    cardTitle: 'human loop notes',
    cardSub: 'deprecate & compile',
    room: '#f4efe8',
    hud: 'dark',
    cardBg: '#f4efe8',
    cardType: 'notepad',
    transition: 'page',
    beats: [
      { sub: 0, anchor: '.notes-anchor-1', dotRadius: 0.92, holdMs: 4200 },
      { sub: 1, anchor: '.notes-anchor-2', dotRadius: 0.92, holdMs: 4600 },
    ],
  },
  {
    id: 'outro',
    num: '—',
    crumb: '— stay specifically human.',
    cardTitle: 'stay human',
    cardSub: 'specifically wrong',
    room: '#1d1b1c',
    hud: 'light',
    cardBg: '#1d1b1c',
    cardType: 'quote',
    transition: 'depth',
    beats: [
      { sub: 0, anchor: '.outro-anchor', dotRadius: 1.12, holdMs: 6000 },
    ],
  },
];

export const FILE_CARD = {
  id: 'file',
  num: '#',
  cardTitle: 'read FUTURE.md',
  cardSub: 'plain text & download',
  cardType: 'raw',
};

export const BEATS = SCENES.flatMap((scene, sceneIdx) =>
  scene.beats.map((b, subIdx) => ({
    index: 0,
    sceneIdx,
    sceneId: scene.id,
    sub: b.sub,
    subIdx,
    crumb: scene.crumb,
    room: scene.room,
    hud: scene.hud,
    transition: scene.transition,
    anchor: b.anchor,
    dotRadius: b.dotRadius ?? 1,
    arc: b.arc ?? 78,
    holdMs: b.holdMs ?? 3800,
  }))
).map((beat, i) => ({ ...beat, index: i }));
