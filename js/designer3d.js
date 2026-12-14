// ===== 3D 组装与仿真工作台 =====
// 独立于 2D 主游戏的子模块：自由组装火箭/航天器，实时 3D 预览，
// 支持静态点火测试、级分离测试，并与现有 2D 发射配置双向同步。
(function () {
  "use strict";

  if (typeof THREE === "undefined") {
    console.warn("[designer3d] Three.js 未加载，3D 组装面板不可用。");
    return;
  }

  // ===== 部件库 =====
  const PART_DEFS = {
    // --- 轴向主体 ---
    pod: {
      name: "控制舱", cat: "axial", icon: "🛰️", mass: POD.mass, fuel: 0,
      height: 1.0, radius: 0.62, color: 0xd8dee9, desc: "无人/通用控制核心",
      usage: "为火箭提供控制与遥测，是飞行器的大脑；没有它火箭无法受控。",
      combo: "通常安装在火箭最顶部，与燃料箱/发动机组成完整火箭；可搭配太阳能板、天线执行无人任务。",
      need: "必需（每枚火箭至少一个控制核心）"
    },
    crewPod: {
      name: "载人指令舱", cat: "axial", icon: "👨‍🚀", mass: POD.mass, fuel: 0,
      height: 1.0, radius: 0.62, color: 0xe8c8a0, desc: "载人任务控制舱", tech: "crew",
      usage: "载人任务的控制舱，携带宇航员并支持生命维持与返回。",
      combo: "搭配载人任务、着陆架/返回舱、对接端口使用。",
      need: "载人任务必需；无人任务可用控制舱替代"
    },
    tank: {
      name: "燃料箱", cat: "axial", icon: "🛢️", mass: TANK.dry, fuel: TANK.fuel,
      height: 1.1, radius: 0.72, color: 0x8ab4f8, desc: "标准燃料箱",
      usage: "储存燃料与氧化剂，为发动机提供推进剂。",
      combo: "必须与发动机同属一级；多节串联可增加燃料与 Δv。",
      need: "必需（有发动机就需要燃料箱）"
    },
    tankL: {
      name: "大型燃料箱", cat: "axial", icon: "🛢️", mass: 1.0, fuel: 9.0,
      height: 1.6, radius: 0.92, color: 0x6d9df2, desc: "大容量燃料箱",
      usage: "大容量燃料箱，提供更多燃料但结构更重。",
      combo: "适合第一级/重型运载，搭配大型发动机或固体助推器。",
      need: "可选（重型任务推荐）"
    },
    engineSmall: {
      name: "小型发动机", cat: "axial", icon: "🔥", mass: ENGINES.small.mass, fuel: 0,
      thrust: ENGINES.small.thrust, isp: ENGINES.small.isp, flow: ENGINES.small.flow,
      height: 0.6, radius: 0.45, color: 0xb0b8c8, desc: "上面级发动机",
      usage: "小型发动机，适合上面级/真空段使用。",
      combo: "搭配小型燃料箱、控制舱组成上面级。",
      need: "推荐（上面级常用）"
    },
    engineMedium: {
      name: "中型发动机", cat: "axial", icon: "🔥", mass: ENGINES.medium.mass, fuel: 0,
      thrust: ENGINES.medium.thrust, isp: ENGINES.medium.isp, flow: ENGINES.medium.flow,
      height: 0.75, radius: 0.65, color: 0x9aa7b8, desc: "通用发动机",
      usage: "中型发动机，推力和效率比较均衡。",
      combo: "适合单级入轨或第二级，搭配标准燃料箱。",
      need: "推荐（通用选择）"
    },
    engineLarge: {
      name: "大型发动机", cat: "axial", icon: "🚀", mass: ENGINES.large.mass, fuel: 0,
      thrust: ENGINES.large.thrust, isp: ENGINES.large.isp, flow: ENGINES.large.flow,
      height: 0.9, radius: 0.85, color: 0x8894a8, desc: "起飞级发动机", tech: "advRocketry",
      usage: "大型发动机，起飞级大推力。",
      combo: "搭配大型燃料箱/固体助推器，用于第一级。",
      need: "重型任务推荐；需研究「先进火箭技术」"
    },
    engineIon: {
      name: "离子推进器", cat: "axial", icon: "✨", mass: ENGINES.ion.mass, fuel: 0,
      thrust: ENGINES.ion.thrust, isp: ENGINES.ion.isp, flow: ENGINES.ion.flow,
      height: 0.45, radius: 0.35, color: 0x9ad0ff, desc: "高比冲低推力",
      usage: "离子推进器，比冲极高但推力很小，适合长期缓慢变轨。",
      combo: "适合深空/卫星长期变轨，搭配太阳能板供电。",
      need: "可选（深空任务推荐）"
    },
    decoupler: {
      name: "级间分离器", cat: "axial", icon: "✂️", mass: 0.1, fuel: 0,
      height: 0.22, radius: 0.7, color: 0x5a6a82, desc: "定义级间分离点",
      usage: "将火箭分成多级，分离后抛弃下级，减少死重。",
      combo: "放在两级之间；配合多级发动机实现分级入轨。",
      need: "多级火箭必需；单级火箭不需要"
    },
    fairing: {
      name: "整流罩", cat: "axial", icon: "🧊", mass: EXTRA_PARTS.fairing, fuel: 0,
      height: 1.3, radius: 0.75, color: 0xbfc8d8, desc: "气动外形", tech: "parts",
      usage: "保护载荷并改善气动外形，减少发射段阻力。",
      combo: "包裹卫星/载荷，通常位于控制舱上方。",
      need: "可选（发射载荷推荐）"
    },
    payload: {
      name: "卫星载荷", cat: "axial", icon: "🛰️", mass: 0.5, fuel: 0,
      height: 0.8, radius: 0.55, color: 0xd0a85c, desc: "可部署载荷（自带推进）", tech: "payload",
      usage: "卫星/科学载荷，入轨后可部署并执行任务。载荷默认自带卫星推进器、燃料和 RCS，可在轨道视图中接管控制并变轨。",
      combo: "搭配整流罩、太阳能板、天线、科学仪器；RCS 燃料箱可增加平移燃料。",
      need: "任务相关（卫星/探测任务必需）",
      payloadFuel: SATELLITE_FUEL,
      payloadRcsFuel: SATELLITE_RCS_FUEL,
      payloadEngine: SATELLITE_ENGINE.name,
      payloadThrust: SATELLITE_ENGINE.thrust,
      payloadIsp: SATELLITE_ENGINE.isp
    },
    // --- 径向侧挂 ---
    booster: {
      name: "固体助推器", cat: "side", icon: "🧨", mass: BOOSTER.dry, fuel: BOOSTER.fuel,
      thrust: BOOSTER.thrust, isp: BOOSTER.isp, flow: BOOSTER.flow,
      height: 2.0, radius: 0.42, color: 0xbb5544, desc: "捆绑式助推器", tech: "boosters",
      usage: "固体助推器，起飞时提供额外推力，燃料耗尽后随第一级抛弃。",
      combo: "捆绑在第一级周围，配合大型燃料箱/发动机。",
      need: "可选（重型起飞推荐）"
    },
    legs: {
      name: "着陆架", cat: "side", icon: "🦿", mass: EXTRA_PARTS.legs, fuel: 0,
      height: 0.5, radius: 0.12, color: 0x99aabb, desc: "着陆缓冲", tech: "parts",
      usage: "着陆架，用于星球表面着陆时缓冲。",
      combo: "搭配着陆器/载人舱，安装在底部。",
      need: "着陆任务必需；轨道任务不需要"
    },
    parachute: {
      name: "降落伞", cat: "side", icon: "🪂", mass: EXTRA_PARTS.parachute, fuel: 0,
      height: 0.5, radius: 0.45, color: 0xff8866, desc: "大气减速", tech: "parts",
      usage: "降落伞，在拥有大气层的星球着陆时提供减速，降低软着陆速度要求。",
      combo: "搭配着陆架、反推发动机，用于返回舱/着陆器。",
      need: "大气层星球软着陆推荐；无大气天体无效"
    },
    solar: {
      name: "太阳能板", cat: "side", icon: "☀️", mass: EXTRA_PARTS.solar, fuel: 0,
      height: 1.0, radius: 0.08, color: 0x4488ff, desc: "发电模块", tech: "parts",
      usage: "太阳能板，为卫星/飞船提供电力。",
      combo: "搭配电池、离子推进器、科学仪器、通讯设备。",
      need: "长期任务推荐；深空任务建议"
    },
    docking: {
      name: "对接端口", cat: "side", icon: "🔗", mass: EXTRA_PARTS.docking, fuel: 0,
      height: 0.35, radius: 0.28, color: 0xcccccc, desc: "空间对接", tech: "parts",
      usage: "对接端口，用于在轨对接、组装空间站或补给。",
      combo: "搭配空间站模块、RCS、交会控制系统。",
      need: "对接/空间站任务必需"
    },
    science: {
      name: "科学仪器", cat: "side", icon: "🔬", mass: EXTRA_PARTS.science, fuel: 0,
      height: 0.45, radius: 0.3, color: 0x77dd77, desc: "科学实验", tech: "parts",
      usage: "科学仪器，在轨自动产出科学点数。",
      combo: "搭配太阳能板、天线、空间站/卫星。",
      need: "可选（科研任务推荐）"
    },
    antenna: {
      name: "通讯天线", cat: "side", icon: "📡", mass: EXTRA_PARTS.antenna, fuel: 0,
      height: 0.9, radius: 0.08, color: 0xdddddd, desc: "深空通讯", tech: "parts",
      usage: "通讯天线，维持深空通信和中继网络。",
      combo: "搭配卫星/探测器/空间站，建立中继链路。",
      need: "远程/中继任务必需"
    },
    rcsTank: {
      name: "RCS 燃料箱", cat: "side", icon: "🧪", mass: EXTRA_PARTS.rcsTank, fuel: 0,
      height: 0.6, radius: 0.3, color: 0x8888cc, desc: "姿态控制燃料", tech: "parts",
      usage: "RCS 燃料箱，为姿态控制和平移提供推进剂。",
      combo: "搭配 RCS 喷口、对接端口、交会任务。",
      need: "对接/精细操控推荐"
    }
  };

  const AXIAL_GROUP = ["pod", "crewPod", "tank", "tankL", "engineSmall", "engineMedium", "engineLarge", "engineIon", "decoupler", "fairing", "payload"];
  const SIDE_GROUP = ["booster", "legs", "parachute", "solar", "docking", "science", "antenna", "rcsTank"];

  // ===== 涂装 / 皮肤 =====
  // 使用程序化 Canvas 纹理，避免本地图片在部分环境下加载失败导致黑色涂装
  const SKIN_DEFS = {
    default: { name: "原厂涂装", base: null, panel: null, accent: null, tint: 0xffffff },
    white:   { name: "航天白", base: "#e8edf2", panel: "#9aa7b5", accent: "#4d9fff", tint: 0xffffff },
    dark:    { name: "暗夜迷彩", base: "#1a2230", panel: "#3a4a60", accent: "#00e5ff", tint: 0xffffff },
    gray:    { name: "工程灰", base: "#8a9099", panel: "#5a6068", accent: "#333344", tint: 0xffffff },
    metal:   { name: "金属拉丝", base: "#c9b89a", panel: "#8a7a5e", accent: "#aa8c5a", tint: 0xffffff }
  };
  const SKIN_IDS = Object.keys(SKIN_DEFS);
  let currentSkin = "default";
  const skinTextures = {};

  // ===== 预制火箭参考 =====
  const PRESETS = [
    {
      id: "satellite",
      name: "卫星运载火箭",
      desc: "两级火箭 + 卫星载荷，适合近地轨道部署卫星。",
      stack: ["engineLarge", "tank", "tank", "tank", "decoupler", "engineSmall", "tank", "tank", "pod", "payload", "fairing"],
      side: [
        { partId: "solar", parentIndex: 8 },
        { partId: "antenna", parentIndex: 8 },
        { partId: "science", parentIndex: 8 }
      ]
    },
    {
      id: "crew",
      name: "载人飞船",
      desc: "载人指令舱 + 对接/太阳能/RCS，适合近地轨道载人任务与对接。",
      stack: ["engineLarge", "tank", "tank", "decoupler", "engineMedium", "tank", "tank", "tank", "crewPod"],
      side: [
        { partId: "docking", parentIndex: 8 },
        { partId: "solar", parentIndex: 8 },
        { partId: "rcsTank", parentIndex: 8 },
        { partId: "antenna", parentIndex: 8 }
      ]
    },
    {
      id: "lander",
      name: "月球着陆器",
      desc: "着陆架 + 科学仪器 + 太阳能/RCS，适合天体表面着陆与科研。",
      stack: ["engineLarge", "tank", "tank", "decoupler", "engineMedium", "tank", "tank", "pod"],
      side: [
        { partId: "legs", parentIndex: 4 },
        { partId: "solar", parentIndex: 7 },
        { partId: "antenna", parentIndex: 7 },
        { partId: "science", parentIndex: 7 },
        { partId: "rcsTank", parentIndex: 7 }
      ]
    },
    {
      id: "probe",
      name: "深空探测器/中继星",
      desc: "化学推进深空探测器，双太阳能板/天线/科学，适合中继与深空科研。",
      stack: ["engineLarge", "tank", "tank", "decoupler", "engineMedium", "tank", "tank", "tank", "pod"],
      side: [
        { partId: "solar", parentIndex: 8 },
        { partId: "solar", parentIndex: 8 },
        { partId: "antenna", parentIndex: 8 },
        { partId: "science", parentIndex: 8 },
        { partId: "rcsTank", parentIndex: 8 }
      ]
    },
    {
      id: "station",
      name: "空间站模块运输",
      desc: "将空间站核心模块送入轨道，带对接/科学/太阳能/中继。",
      stack: ["engineLarge", "tank", "tank", "decoupler", "engineMedium", "tank", "tank", "tank", "pod"],
      side: [
        { partId: "docking", parentIndex: 8 },
        { partId: "science", parentIndex: 8 },
        { partId: "solar", parentIndex: 8 },
        { partId: "solar", parentIndex: 8 },
        { partId: "antenna", parentIndex: 8 },
        { partId: "rcsTank", parentIndex: 8 }
      ]
    },
    {
      id: "heavy",
      name: "重型运载火箭",
      desc: "两级重型火箭 + 2 枚固体助推器，适合大型载荷/深空任务。",
      stack: ["engineLarge", "tank", "tank", "decoupler", "engineSmall", "tank", "pod", "payload", "fairing"],
      side: [
        { partId: "booster", parentIndex: 0 },
        { partId: "booster", parentIndex: 0 }
      ]
    }
  ];

  // ===== 状态 =====
  const state = {
    stack: [],          // 轴向堆叠，自下而上：[{id, partId}]
    side: [],           // 侧挂：[{id, partId, parentIndex}]
    selectedId: null,
    attachMode: "top",  // top / bottom / side
    panelOpen: false,
    testMode: false,
    firing: false,
    droppedGroups: 0,
    sandbox: false,
    flightMode: false
  };

  let renderer = null;
  let scene = null;
  let camera = null;
  let rocketGroup = null;
  let flameGroup = null;
  let debugGroup = null;
  let flightGroup = null;
  let flight = null;
  let gridHelper = null;
  let padMesh = null;
  const SCENE_KM = 50;        // 1 场景单位 = 50 km
  const PLANET_SCENE_R = 12;  // 600 km / 50
  let canvas = null;
  let raycaster = null;
  let pointer = null;
  let animId = null;
  let lastTime = 0;
  let partVolumes = [];
  let collisionIds = new Set();

  const orbit = {
    yaw: 0.6,
    pitch: 0.38,
    dist: 8.5,
    target: new THREE.Vector3(0, 2.2, 0)
  };
  let dragState = null;
  let lastMouse = { x: 0, y: 0 };

  // ===== 工具 =====
  function uid() {
    return "p" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }
  function getDef(partId) {
    return PART_DEFS[partId] || null;
  }
  function partTech(partId) {
    const def = getDef(partId);
    return def && def.tech ? def.tech : null;
  }
  function isPartUnlocked(partId) {
    if (state.sandbox) return true;
    return isPartUnlockedFor2D(partId);
  }
  function isPartUnlockedFor2D(partId) {
    const tech = partTech(partId);
    if (!tech) return true;
    return typeof hasTech === "function" && hasTech(tech);
  }
  function techName(techId) {
    if (typeof TECH_TREE !== "undefined") {
      const t = TECH_TREE.find(x => x.id === techId);
      if (t) return t.name;
    }
    return techId;
  }
  function createProceduralSkinTexture(skinId) {
    const def = SKIN_DEFS[skinId];
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext("2d");

    // 底色
    ctx.fillStyle = def.base;
    ctx.fillRect(0, 0, 512, 512);

    // 上下明暗渐变，增加立体感
    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0, "rgba(255,255,255,0.10)");
    grad.addColorStop(0.5, "rgba(0,0,0,0.04)");
    grad.addColorStop(1, "rgba(0,0,0,0.14)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);

    // 蒙皮拼接面板线
    ctx.strokeStyle = def.panel;
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = 2;
    for (let x = 0; x <= 512; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 512);
      ctx.stroke();
    }
    for (let y = 0; y <= 512; y += 64) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(512, y);
      ctx.stroke();
    }

    // 铆钉
    ctx.fillStyle = def.panel;
    ctx.globalAlpha = 0.5;
    for (let x = 32; x <= 512; x += 64) {
      for (let y = 32; y <= 512; y += 64) {
        ctx.beginPath();
        ctx.arc(x, y, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 装饰条带
    ctx.globalAlpha = 0.22;
    ctx.strokeStyle = def.accent;
    ctx.lineWidth = 8;
    for (let x = 32; x < 512; x += 128) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 512);
      ctx.stroke();
    }

    // 金属拉丝细节
    if (skinId === "metal") {
      ctx.globalAlpha = 0.08;
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 1;
      for (let y = 0; y < 512; y += 4) {
        ctx.beginPath();
        ctx.moveTo(0, y + Math.random() * 2);
        ctx.lineTo(512, y + Math.random() * 2);
        ctx.stroke();
      }
    }

    ctx.globalAlpha = 1;
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 1);
    tex.anisotropy = 4;
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function getSkinTexture(skinId) {
    const def = SKIN_DEFS[skinId];
    if (!def || !def.base) return null;
    if (!skinTextures[skinId]) {
      skinTextures[skinId] = createProceduralSkinTexture(skinId);
    }
    return skinTextures[skinId];
  }
  function setSkin(skinId) {
    if (!SKIN_DEFS[skinId]) return;
    currentSkin = skinId;
    rebuild();
    const sel = $("asmSkinSelect");
    if (sel) sel.value = skinId;
  }
  function randomSkin() {
    const ids = SKIN_IDS.filter(id => id !== "default");
    const id = ids[Math.floor(Math.random() * ids.length)];
    setSkin(id);
  }
  function renderSkinSelect() {
    const sel = $("asmSkinSelect");
    if (!sel) return;
    sel.innerHTML = "";
    for (const id of SKIN_IDS) {
      const opt = document.createElement("option");
      opt.value = id;
      opt.textContent = SKIN_DEFS[id].name;
      sel.appendChild(opt);
    }
    sel.value = currentSkin;
  }
  function renderPresetList() {
    const el = $("asmPresetList");
    if (!el) return;
    let html = "";
    for (const p of PRESETS) {
      html += "<button class='preset-btn' data-preset='" + p.id + "'>"
        + "<span class='preset-name'>" + p.name + "</span>"
        + "<div class='preset-desc'>" + p.desc + "</div>"
        + "</button>";
    }
    el.innerHTML = html;
    el.querySelectorAll(".preset-btn").forEach(btn => {
      btn.addEventListener("click", () => loadPreset(btn.dataset.preset));
    });
  }
  function loadPreset(id) {
    const p = PRESETS.find(x => x.id === id);
    if (!p) return;
    leaveFlightIfNeeded();
    // 预制火箭可能包含未解锁模块，载入时自动进入沙盒模式
    state.sandbox = true;
    state.stack = p.stack.map(pid => ({ id: uid(), partId: pid }));
    state.side = p.side.map(s => ({ id: uid(), partId: s.partId, parentIndex: s.parentIndex }));
    state.selectedId = null;
    resetTest();
    rebuild();
    renderPartList();
    renderSkinSelect();
    const sb = $("asmSandbox");
    if (sb) sb.textContent = "🔒 退出沙盒";
    showMsg("已载入预制火箭：" + p.name);
  }
  function $(id) {
    return document.getElementById(id);
  }
  function showMsg(text) {
    const el = $("msg");
    if (!el) return;
    el.textContent = text;
    el.style.display = "block";
    clearTimeout(showMsg._t);
    showMsg._t = setTimeout(() => { el.style.display = "none"; }, 2200);
  }

  // ===== 装配树操作 =====
  function selectedStackIndex() {
    for (let i = 0; i < state.stack.length; i++) {
      if (state.stack[i].id === state.selectedId) return i;
    }
    for (const s of state.side) {
      if (s.id === state.selectedId) return s.parentIndex;
    }
    return null;
  }

  function insertStackPart(pos, entry) {
    state.stack.splice(pos, 0, entry);
    for (const s of state.side) {
      if (s.parentIndex >= pos) s.parentIndex++;
    }
  }

  function removeStackPart(pos) {
    state.stack.splice(pos, 1);
    state.side = state.side.filter(s => s.parentIndex !== pos);
    for (const s of state.side) {
      if (s.parentIndex > pos) s.parentIndex--;
    }
  }

  function addPart(partId) {
    const def = getDef(partId);
    if (!def) return;
    leaveFlightIfNeeded();
    if (!isPartUnlocked(partId)) {
      showMsg("🔒 " + def.name + " 未解锁，需要先研究「" + techName(partTech(partId)) + "」。");
      return;
    }
    resetTest();
    if (def.cat === "side") {
      if (state.stack.length === 0) {
        showMsg("请先添加轴向主体，再捆绑侧挂部件。");
        return;
      }
      const parentIndex = selectedStackIndex();
      const idx = parentIndex === null ? state.stack.length - 1 : parentIndex;
      const entry = { id: uid(), partId };
      state.side.push({ id: entry.id, partId, parentIndex: idx });
      state.selectedId = entry.id;
    } else {
      const entry = { id: uid(), partId };
      if (state.stack.length === 0) {
        state.stack.push(entry);
      } else {
        const sel = selectedStackIndex();
        if (state.attachMode === "bottom") {
          const pos = sel === null ? 0 : sel;
          insertStackPart(pos, entry);
        } else {
          const pos = sel === null ? state.stack.length : sel + 1;
          insertStackPart(pos, entry);
        }
      }
      // 第三级及以上需要先进火箭技术（沙盒测试模式不受限制）
      const groups = computeStageGroups();
      if (!state.sandbox && (groups.length > 3 || (groups.length === 3 && !(typeof hasTech === "function" && hasTech("advRocketry"))))) {
        // 回滚本次添加
        const idx = state.stack.findIndex(e => e.id === entry.id);
        if (idx >= 0) removeStackPart(idx);
        showMsg("⚠️ 2D 发射配置最多支持 3 级，且第三级需要研究「先进火箭技术」。");
        return;
      }
      state.selectedId = entry.id;
    }
    rebuild();
    if (collisionIds.has(state.selectedId)) {
      removePartById(state.selectedId);
      state.selectedId = null;
      rebuild();
      showMsg("💥 该部件与现有结构冲突，已阻止添加。");
    }
  }

  function removePartById(id) {
    for (let i = 0; i < state.stack.length; i++) {
      if (state.stack[i].id === id) {
        removeStackPart(i);
        return true;
      }
    }
    for (let i = 0; i < state.side.length; i++) {
      if (state.side[i].id === id) {
        state.side.splice(i, 1);
        return true;
      }
    }
    return false;
  }

  function deleteSelected() {
    leaveFlightIfNeeded();
    resetTest();
    if (!state.selectedId) return;
    removePartById(state.selectedId);
    state.selectedId = null;
    rebuild();
  }

  function clearAssembly() {
    leaveFlightIfNeeded();
    resetTest();
    state.stack = [];
    state.side = [];
    state.selectedId = null;
    rebuild();
  }

  function moveSelected(dir) {
    if (state.selectedId && state.side.some(s => s.id === state.selectedId)) {
      showMsg("请先选中轴向部件，侧挂部件不能独立上移/下移。");
      return;
    }
    const i = selectedStackIndex();
    if (i === null) {
      showMsg("请先在装配树或 3D 视图中选中一个轴向部件。");
      return;
    }
    const j = i + dir;
    if (j < 0 || j >= state.stack.length) return;
    leaveFlightIfNeeded();
    resetTest();
    const tmp = state.stack[i];
    state.stack[i] = state.stack[j];
    state.stack[j] = tmp;
    for (const s of state.side) {
      if (s.parentIndex === i) s.parentIndex = j;
      else if (s.parentIndex === j) s.parentIndex = i;
    }
    rebuild();
  }

  function swapStackEntriesById(idA, idB) {
    if (!idA || !idB || idA === idB) return;
    let ia = -1, ib = -1;
    for (let i = 0; i < state.stack.length; i++) {
      if (state.stack[i].id === idA) ia = i;
      if (state.stack[i].id === idB) ib = i;
    }
    if (ia < 0 || ib < 0) return;
    leaveFlightIfNeeded();
    resetTest();
    const tmp = state.stack[ia];
    state.stack[ia] = state.stack[ib];
    state.stack[ib] = tmp;
    for (const s of state.side) {
      if (s.parentIndex === ia) s.parentIndex = ib;
      else if (s.parentIndex === ib) s.parentIndex = ia;
    }
    rebuild();
  }

  function resetTest() {
    state.testMode = false;
    state.firing = false;
    state.droppedGroups = 0;
  }

  // ===== 级/测试逻辑 =====
  function computeStageGroups() {
    const groups = [];
    let cur = [];
    for (let i = 0; i < state.stack.length; i++) {
      cur.push(i);
      if (state.stack[i].partId === "decoupler") {
        groups.push(cur);
        cur = [];
      }
    }
    if (cur.length) groups.push(cur);
    return groups;
  }

  function visibleStartIndex() {
    if (!state.testMode) return 0;
    const groups = computeStageGroups();
    let start = 0;
    const n = Math.min(state.droppedGroups, groups.length);
    for (let g = 0; g < n; g++) start += groups[g].length;
    return start;
  }

  // 检查 3D 装配体是否能无损/近似映射到当前 2D 发射配置
  function get2DCompatProblems() {
    const problems = [];
    const seen = new Set();
    for (const e of state.stack) {
      if (!isPartUnlockedFor2D(e.partId) && !seen.has(e.partId)) {
        const def = getDef(e.partId);
        problems.push("🔒 " + (def ? def.name : e.partId) + " 未解锁（需要科技：" + techName(partTech(e.partId)) + "）");
        seen.add(e.partId);
      }
    }
    for (const s of state.side) {
      if (!isPartUnlockedFor2D(s.partId) && !seen.has(s.partId)) {
        const def = getDef(s.partId);
        problems.push("🔒 " + (def ? def.name : s.partId) + " 未解锁（需要科技：" + techName(partTech(s.partId)) + "）");
        seen.add(s.partId);
      }
    }
    let hasCore = false;
    for (const e of state.stack) if (e.partId === "pod" || e.partId === "crewPod") hasCore = true;
    if (!hasCore) {
      problems.push("⚠️ 缺少控制舱/指令舱，2D 发射配置始终包含 1.2t 控制舱。");
    }
    for (const e of state.stack) {
      if (e.partId === "tankL") {
        problems.push("⚠️ 大型燃料箱无法无损映射到 2D 发射配置，请先移除或改用标准燃料箱。");
        break;
      }
    }
    const groups = computeStageGroups();
    if (groups.length > 3) {
      problems.push("⚠️ 当前有 " + groups.length + " 个级，2D 发射配置最多支持 3 级。");
    } else if (groups.length === 3 && !(typeof hasTech === "function" && hasTech("advRocketry"))) {
      // 第三级需要先进火箭技术（与 2D 的 enable3 解锁一致）
      problems.push("⚠️ 第三级需要先研究「先进火箭技术」。");
    }
    // 每级多台发动机/数量上限/发动机位置检查
    groups.forEach((group, gi) => {
      let engineCount = 0;
      let tankCount = 0;
      const engineIds = [];
      for (const idx of group) {
        const pid = state.stack[idx].partId;
        if (pid && pid.indexOf("engine") === 0) {
          engineCount++;
          const eid = partIdToEngineId(pid);
          if (eid) engineIds.push(eid);
        } else if (pid === "tank" || pid === "tankL") {
          tankCount++;
        }
      }
      if (engineCount > 1) {
        problems.push("⚠️ 第 " + (gi + 1) + " 级有 " + engineCount + " 台发动机，2D 配置每级仅支持 1 台。");
      }
      if (engineCount === 0) {
        problems.push("⚠️ 第 " + (gi + 1) + " 级缺少发动机，无法映射到 2D 发射配置。");
      }
      const maxTanks = gi === 0 ? 6 : (gi === 1 ? 5 : 4);
      if (tankCount > maxTanks) {
        problems.push("⚠️ 第 " + (gi + 1) + " 级有 " + tankCount + " 个燃料箱，2D 配置该级最多支持 " + maxTanks + " 个。");
      }
      if (engineIds.length > 0) {
        if (gi === 0 && engineIds.some(id => id !== "medium" && id !== "large")) {
          problems.push("⚠️ 第一级发动机在 2D 中仅支持中型/大型。");
        }
        if (gi > 0 && engineIds.some(id => id !== "small" && id !== "medium" && id !== "ion")) {
          problems.push("⚠️ 第 " + (gi + 1) + " 级发动机在 2D 中仅支持小型/中型/离子。");
        }
      }
    });
    return problems;
  }

  function has2DCompatProblems() {
    return get2DCompatProblems().length > 0;
  }

  // 非阻塞提示：可以映射，但会丢失部分细节
  function get2DCompatWarnings() {
    const warnings = [];
    for (const e of state.stack) {
      if (e.partId === "tankL") {
        warnings.push("ℹ大型燃料箱会按标准燃料箱映射到 2D 配置（质量/燃料以 2D 标准箱为准）。");
        break;
      }
    }
    const sideCounts = {};
    for (const s of state.side) {
      sideCounts[s.partId] = (sideCounts[s.partId] || 0) + 1;
    }
    for (const pid of Object.keys(sideCounts)) {
      if (pid !== "booster" && sideCounts[pid] > 1) {
        const def = getDef(pid);
        warnings.push("ℹ多个「" + (def ? def.name : pid) + "」在 2D 配置中仅保留开关状态，数量不精确。");
      }
    }
    return warnings;
  }

  function activeStageIndices() {
    if (!state.testMode) return [];
    const groups = computeStageGroups();
    if (!groups.length) return [];
    const gi = Math.min(state.droppedGroups, groups.length - 1);
    return groups[gi];
  }

  function isVisibleStackIndex(i) {
    return i >= visibleStartIndex();
  }

  function enterTestMode() {
    if (state.stack.length === 0) {
      showMsg("请先组装火箭。");
      return false;
    }
    state.testMode = true;
    state.firing = false;
    state.droppedGroups = 0;
    rebuild();
    return true;
  }

  function toggleFire() {
    if (state.flightMode) return;
    if (!state.testMode) {
      if (!enterTestMode()) return;
    }
    state.firing = !state.firing;
    rebuild();
  }

  function doStageSeparation() {
    if (state.flightMode) return;
    if (!state.testMode) {
      if (!enterTestMode()) return;
    }
    const groups = computeStageGroups();
    if (groups.length <= 1) {
      showMsg("当前设计没有级间分离器，无法进行级分离测试。");
      return;
    }
    if (state.droppedGroups >= groups.length - 1) {
      showMsg("所有可分离级都已分离。");
      return;
    }
    state.droppedGroups++;
    state.firing = false;
    rebuild();
    showMsg("级分离成功，剩余级已重新定位到测试台。");
  }

  function exitTestMode() {
    state.testMode = false;
    state.firing = false;
    state.droppedGroups = 0;
    rebuild();
  }

  function toggleSandbox() {
    leaveFlightIfNeeded();
    state.sandbox = !state.sandbox;
    if (state.sandbox) {
      exitTestMode();
      showMsg("沙盒测试已开启：全部模块可用，可自由测试 3D 内容。");
    } else {
      showMsg("沙盒测试已关闭，恢复科技树限制。");
    }
    renderPartList();
    rebuild();
    const btn = $("asmSandbox");
    if (btn) btn.textContent = state.sandbox ? "🔒 退出沙盒" : "沙盒测试";
  }

  // ===== 发射弹道仿真 =====
  function buildFlightStages() {
    const groups = computeStageGroups();
    const stages = [];
    for (const group of groups) {
      let dry = 0, fuel = 0, thrust = 0, flow = 0;
      const groupSet = new Set(group);
      for (const idx of group) {
        const def = getDef(state.stack[idx].partId);
        if (!def) continue;
        dry += def.mass + (def.payloadFuel || 0) + (def.payloadRcsFuel || 0);
        fuel += def.fuel || 0;
        if (def.thrust) {
          thrust += def.thrust;
          flow += def.flow || 0;
        }
      }
      for (const s of state.side) {
        if (!groupSet.has(s.parentIndex)) continue;
        const def = getDef(s.partId);
        if (!def) continue;
        dry += def.mass + (def.payloadFuel || 0) + (def.payloadRcsFuel || 0);
        fuel += def.fuel || 0;
        if (def.thrust) {
          thrust += def.thrust;
          flow += def.flow || 0;
        }
      }
      stages.push({
        dry: dry,
        fuel: fuel,
        thrust: thrust,
        flow: flow,
        isp: thrust > 0 && flow > 0 ? thrust / (flow * G0) : 0
      });
    }
    return stages;
  }

  function scenePosFromFlight(fx, fy) {
    return new THREE.Vector3(fx / SCENE_KM, fy / SCENE_KM, 0);
  }

  function buildFlightScene() {
    if (!flightGroup) return;
    while (flightGroup.children.length) flightGroup.remove(flightGroup.children[0]);

    // 星球
    const planet = new THREE.Mesh(
      new THREE.SphereGeometry(PLANET_SCENE_R, 32, 32),
      new THREE.MeshStandardMaterial({ color: 0x1a3a5a, roughness: 1, metalness: 0 })
    );
    planet.position.set(0, -PLANET_SCENE_R, 0);
    flightGroup.add(planet);

    // 大气圈
    const atmo = new THREE.Mesh(
      new THREE.SphereGeometry(PLANET_SCENE_R + ATM_HEIGHT / SCENE_KM, 32, 32),
      new THREE.MeshBasicMaterial({ color: 0x66aaff, transparent: true, opacity: 0.08, side: THREE.BackSide })
    );
    atmo.position.set(0, -PLANET_SCENE_R, 0);
    flightGroup.add(atmo);

    // 轨迹线
    const lineGeo = new THREE.BufferGeometry().setFromPoints([]);
    const line = new THREE.Line(lineGeo, new THREE.LineBasicMaterial({ color: 0x00e5ff }));
    flightGroup.add(line);
    flight.pathLine = line;

    // 火箭标记
    const rocket = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.3, 8), new THREE.MeshBasicMaterial({ color: 0xcccccc }));
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.12, 8), new THREE.MeshBasicMaterial({ color: 0xff9966 }));
    nose.position.y = 0.21;
    rocket.add(body);
    rocket.add(nose);
    flightGroup.add(rocket);
    flight.rocketMesh = rocket;

    // 火箭头方向箭头（青色）与速度方向箭头（黄色）
    const noseArrow = new THREE.ArrowHelper(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 0), 1.5, 0x00e5ff, 0.3, 0.15);
    flightGroup.add(noseArrow);
    flight.noseArrow = noseArrow;
    const velArrow = new THREE.ArrowHelper(new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, 0), 1.5, 0xffd27e, 0.3, 0.15);
    flightGroup.add(velArrow);
    flight.velArrow = velArrow;
  }

  function computePitch(alt, vy) {
    // 改进的重力转向：低空垂直，高空逐渐转向水平，并根据垂直速度闭环修正
    let p = Math.min(1.35, Math.max(0, (alt - 2) * 0.022));
    if (alt > 15) {
      if (vy > 0.8) p += Math.min(0.3, (vy - 0.8) * 0.08);
      if (vy < 0.2) p -= Math.min(0.3, (0.2 - vy) * 0.1);
    }
    return Math.max(0, Math.min(1.45, p));
  }

  function computeOrbitInfo() {
    if (!flight) return null;
    const x = flight.pos.x;
    const y = flight.pos.y + PLANET_R;
    const vx = flight.vel.x;
    const vy = flight.vel.y;
    const r = Math.hypot(x, y);
    if (r < 1e-6) return null;
    const v2 = vx * vx + vy * vy;
    const h = x * vy - y * vx;
    const energy = v2 / 2 - MU / r;
    if (energy >= -1e-9) return { e: 1, a: Infinity, periapsis: null };
    const a = -MU / (2 * energy);
    const e = Math.sqrt(Math.max(0, 1 + (2 * energy * h * h) / (MU * MU)));
    const periapsis = a * (1 - e);
    return { e, a, periapsis };
  }

  function enterFlightSim() {
    if (state.stack.length === 0) {
      showMsg("请先组装火箭。");
      return;
    }
    if (state.flightMode) return;
    exitTestMode();
    const stages = buildFlightStages();
    let totalMass = 0;
    for (const st of stages) totalMass += st.dry + st.fuel;
    if (totalMass <= 0) totalMass = 1;

    state.flightMode = true;
    flight = {
      pos: { x: 0, y: 0 },
      vel: { x: 0, y: 0 },
      mass: totalMass,
      stages: stages,
      activeStage: 0,
      time: 0,
      timeScale: 1,
      autoDemo: false,
      attitude: 0,
      path: [],
      pathLine: null,
      rocketMesh: null,
      ended: false,
      endReason: "",
      notified: false,
      orbitAchieved: false,
      thrust: 0,
      autoMode: "ascent"
    };

    buildFlightScene();

    // 隐藏组装工作台，进入飞行视角
    if (rocketGroup) rocketGroup.visible = false;
    if (debugGroup) debugGroup.visible = false;
    if (flameGroup) flameGroup.visible = false;
    if (gridHelper) gridHelper.visible = false;
    if (padMesh) padMesh.visible = false;
    if (flightGroup) flightGroup.visible = true;

    orbit.target.set(0, 2, 6);
    orbit.dist = 10;
    orbit.pitch = 0.25;
    orbit.yaw = 0;
    updateCamera();
    const launchBtn = $("asmLaunchSim");
    if (launchBtn) launchBtn.textContent = "⏹ 返回装配";
    showMsg("发射仿真开始：自动重力转向 + 多级分离。");
  }

  function enterAutoOrbitDemo() {
    if (state.stack.length === 0) {
      showMsg("请先组装火箭。");
      return;
    }
    if (state.flightMode) return;
    enterFlightSim();
    if (flight) {
      const speedSel = $("asmAutoSpeed");
      const speed = speedSel ? Math.min(64, Math.max(2, parseInt(speedSel.value, 10) || 8)) : 8;
      flight.timeScale = speed;
      flight.autoDemo = true;
      showMsg("自动入轨演示：时间加速 x" + speed + "，目标为稳定环绕轨道。");
    }
  }

  function exitFlightSim() {
    state.flightMode = false;
    flight = null;
    if (flightGroup) flightGroup.visible = false;
    if (rocketGroup) rocketGroup.visible = true;
    if (debugGroup) debugGroup.visible = true;
    if (flameGroup) flameGroup.visible = true;
    if (gridHelper) gridHelper.visible = true;
    if (padMesh) padMesh.visible = true;
    orbit.yaw = 0.6;
    orbit.pitch = 0.38;
    orbit.dist = 8.5;
    orbit.target.set(0, 2.2, 0);
    updateCamera();
    const launchBtn = $("asmLaunchSim");
    if (launchBtn) launchBtn.textContent = "发射仿真";
    rebuild();
  }

  function leaveFlightIfNeeded() {
    if (state.flightMode) exitFlightSim();
  }

  function updateFlightVisuals() {
    if (!flight) return;
    // 更新轨迹线
    if (flight.pathLine) {
      flight.pathLine.geometry.setFromPoints(flight.path);
    }
    // 更新火箭位置与姿态（火箭头朝向当前推力/姿态方向）
    const rocketPos = scenePosFromFlight(flight.pos.x, flight.pos.y);
    if (flight.rocketMesh) {
      flight.rocketMesh.position.copy(rocketPos);
      flight.rocketMesh.rotation.z = -flight.attitude;
    }
    // 火箭头方向箭头（青色）
    if (flight.noseArrow) {
      const noseDir = new THREE.Vector3(Math.sin(flight.attitude), Math.cos(flight.attitude), 0).normalize();
      flight.noseArrow.position.copy(rocketPos);
      flight.noseArrow.setDirection(noseDir);
    }
    // 速度方向箭头（黄色）
    if (flight.velArrow) {
      const speed = Math.hypot(flight.vel.x, flight.vel.y);
      if (speed > 0.001) {
        const velDir = new THREE.Vector3(flight.vel.x / speed, flight.vel.y / speed, 0);
        flight.velArrow.position.copy(rocketPos);
        flight.velArrow.setDirection(velDir);
      }
    }
    // 相机跟随
    if (flight.rocketMesh) {
      const p = flight.rocketMesh.position;
      orbit.target.lerp(p, 0.1);
      orbit.target.y = Math.max(orbit.target.y, p.y - 1);
      updateCamera();
    }
    renderStats();
  }

  function updateFlight(dt) {
    if (!flight || !state.flightMode) return;
    if (flight.ended || dt <= 0) return;

    // 入轨后进入稳定轨道巡航：不再积分复杂弹道，保持运行直到手动退出
    if (flight.orbitAchieved) {
      const rOrbit = Math.hypot(flight.pos.x, PLANET_R + flight.pos.y);
      if (flight.orbitAngle === undefined) flight.orbitAngle = Math.atan2(flight.pos.x, PLANET_R + flight.pos.y);
      const omega = Math.sqrt(MU / (rOrbit * rOrbit * rOrbit));
      flight.orbitAngle += omega * (flight.timeScale || 1) * dt;
      const ang = flight.orbitAngle;
      flight.pos.x = rOrbit * Math.sin(ang);
      flight.pos.y = rOrbit * Math.cos(ang) - PLANET_R;
      const vCirc = Math.sqrt(MU / rOrbit);
      flight.vel.x = vCirc * Math.cos(ang);
      flight.vel.y = -vCirc * Math.sin(ang);
      flight.attitude = Math.atan2(flight.vel.x, flight.vel.y);
      flight.time += dt * (flight.timeScale || 1);
      const p = scenePosFromFlight(flight.pos.x, flight.pos.y);
      flight.path.push(p);
      if (flight.path.length > 2000) flight.path.shift();
      updateFlightVisuals();
      return;
    }

    const simDt = dt * (flight.timeScale || 1);
    const steps = Math.max(1, Math.min(40, Math.ceil(simDt / 0.05)));
    const h = simDt / steps;
    for (let s = 0; s < steps; s++) {
      if (flight.ended) break;
      const st = flight.stages[flight.activeStage];
      if (!st || st.fuel <= 0) {
        if (flight.activeStage < flight.stages.length - 1) {
          // 分离时抛弃当前级干质量
          if (st) flight.mass = Math.max(0.1, flight.mass - st.dry);
          flight.activeStage++;
          showMsg("第 " + (flight.activeStage + 1) + " 级点火，级间分离。");
        } else {
          flight.thrust = 0;
          if (!flight.autoDemo) {
            flight.ended = true;
            flight.endReason = "燃料耗尽";
            break;
          }
        }
      }
      const stage = flight.stages[flight.activeStage];
      let thrust = 0;
      const radialY = PLANET_R + flight.pos.y;
      const alt = Math.hypot(flight.pos.x, radialY) - PLANET_R;
      const speed = Math.hypot(flight.vel.x, flight.vel.y);
      const orbitNow = computeOrbitInfo();

      // 以当地水平线为基准。飞离发射台后，世界坐标的 vy 不再是爬升速度。
      const radius = PLANET_R + alt;
      const radialSpeed = (flight.pos.x * flight.vel.x + radialY * flight.vel.y) / radius;
      const targetAlt = ATM_HEIGHT + 25;
      if (flight.autoDemo && flight.autoMode === "ascent" && orbitNow &&
          orbitNow.a * (1 + orbitNow.e) >= PLANET_R + targetAlt) {
        flight.autoMode = "circularize";
        showMsg("预计远地点已达到目标高度，开始转向圆化。");
      }

      let pitch;
      if (flight.autoDemo && flight.autoMode === "circularize") {
        const tangentSpeed = (radialY * flight.vel.x - flight.pos.x * flight.vel.y) / radius;
        const gravity = MU / (radius * radius);
        // 用部分推力控制爬升速度，剩余推力沿切线加速。
        const desiredClimb = (targetAlt - alt) / 45;
        const radialAcc = gravity - tangentSpeed * tangentSpeed / radius + (desiredClimb - radialSpeed) / 20;
        const maxAcc = stage && stage.fuel > 0 ? stage.thrust / flight.mass / 1000 : 0;
        const fraction = maxAcc > 0 ? Math.max(-1, Math.min(1, radialAcc / maxAcc)) : 0;
        pitch = Math.atan2(flight.pos.x, radialY) + Math.acos(fraction);
        flight.attitude = pitch;
      } else {
        const targetPitch = computePitch(alt, flight.vel.y);
        flight.attitude += (targetPitch - flight.attitude) * Math.min(1, h * 1.2);
        pitch = flight.attitude;
      }

      if (stage && stage.fuel > 0 && stage.thrust > 0 && stage.flow > 0) {
        const fuelUsed = Math.min(stage.fuel, stage.flow * h);
        stage.fuel -= fuelUsed;
        flight.mass -= fuelUsed;
        thrust = stage.thrust * fuelUsed / (stage.flow * h);
      }
      flight.thrust = stage && stage.fuel > 0 ? thrust : 0;
      const a = thrust > 0 ? thrust / flight.mass / 1000 : 0; // km/s^2
      let ax = a * Math.sin(pitch);
      let ay = a * Math.cos(pitch);

      const g = MU / (radius * radius);
      ax -= g * flight.pos.x / radius;
      ay -= g * radialY / radius;

      // 简易大气阻力
      const rho = 1.2 * Math.exp(-alt / ATM_SCALE);
      const dragK = 0.02;
      const drag = speed > 0 ? dragK * rho * speed * speed / flight.mass : 0;
      ax -= drag * flight.vel.x / (speed || 1);
      ay -= drag * flight.vel.y / (speed || 1);

      flight.vel.x += ax * h;
      flight.vel.y += ay * h;
      flight.pos.x += flight.vel.x * h;
      flight.pos.y += flight.vel.y * h;
      flight.time += h;

      // 记录轨迹
      if (flight.path.length === 0 || s % 2 === 0) {
        const p = scenePosFromFlight(flight.pos.x, flight.pos.y);
        flight.path.push(p);
        if (flight.path.length > 2000) flight.path.shift();
      }

      // 结束条件
      const radialAlt = Math.hypot(flight.pos.x, PLANET_R + flight.pos.y) - PLANET_R;
      if (radialAlt < 0) {
        flight.ended = true;
        flight.endReason = "坠毁";
        break;
      }
      const orbit = computeOrbitInfo();
      if (orbit && orbit.e < 1 && orbit.periapsis !== null && orbit.periapsis > PLANET_R + ATM_HEIGHT) {
        if (flight.autoDemo) {
          if (!flight.orbitAchieved) {
            flight.orbitAchieved = true;
            flight.endReason = "已入轨（继续运行，可手动退出）";
          }
          flight.thrust = 0;
          break;
        } else {
          flight.ended = true;
          flight.endReason = "入轨成功";
          break;
        }
      }
    }

    if (flight.ended) flight.thrust = 0;
    if (flight.autoDemo && flight.orbitAchieved && !flight.notified) {
      flight.notified = true;
      showMsg("已入轨，自动演示继续运行，可手动退出。");
    }
    if (flight.ended && flight.autoDemo && !flight.notified) {
      flight.notified = true;
      showMsg("自动入轨演示结束：" + flight.endReason);
    }

    updateFlightVisuals();
  }

  // ===== 统计 =====
  function computeStats() {
    let dry = 0, fuel = 0, payloadExtra = 0, thrust = 0, flow = 0, engineCount = 0, partCount = 0;
    const start = visibleStartIndex();
    for (let i = start; i < state.stack.length; i++) {
      const def = getDef(state.stack[i].partId);
      if (!def) continue;
      dry += def.mass;
      fuel += def.fuel || 0;
      payloadExtra += (def.payloadFuel || 0) + (def.payloadRcsFuel || 0);
      partCount++;
      if (def.thrust) {
        thrust += def.thrust;
        flow += def.flow || 0;
        engineCount++;
      }
    }
    const visibleParentSet = new Set();
    for (let i = start; i < state.stack.length; i++) visibleParentSet.add(i);
    for (const s of state.side) {
      if (!visibleParentSet.has(s.parentIndex)) continue;
      const def = getDef(s.partId);
      if (!def) continue;
      dry += def.mass;
      fuel += def.fuel || 0;
      payloadExtra += (def.payloadFuel || 0) + (def.payloadRcsFuel || 0);
      partCount++;
      if (def.thrust) {
        thrust += def.thrust;
        flow += def.flow || 0;
        engineCount++;
      }
    }

    // 起飞/当前级推力：只统计最底部可见级（或当前测试级）的发动机与助推器
    const groups = computeStageGroups();
    let activeIndices = [];
    if (groups.length) {
      if (state.testMode) {
        const gi = Math.min(state.droppedGroups, groups.length - 1);
        activeIndices = groups[gi];
      } else {
        activeIndices = groups[0];
      }
    }
    const activeSet = new Set(activeIndices);
    let liftoffThrust = 0, liftoffFlow = 0;
    for (const idx of activeSet) {
      const def = getDef(state.stack[idx] ? state.stack[idx].partId : null);
      if (def && def.thrust) {
        liftoffThrust += def.thrust;
        liftoffFlow += def.flow || 0;
      }
    }
    for (const s of state.side) {
      if (!activeSet.has(s.parentIndex)) continue;
      const def = getDef(s.partId);
      if (def && def.thrust) {
        liftoffThrust += def.thrust;
        liftoffFlow += def.flow || 0;
      }
    }

    const mass = dry + fuel + payloadExtra;
    const avgIsp = thrust > 0 && flow > 0 ? thrust / (flow * G0) : 0;
    const finalMass = dry + payloadExtra;
    const dv = dry > 0 && fuel > 0 && avgIsp > 0 && finalMass > 0 ? avgIsp * G0 * Math.log((dry + fuel + payloadExtra) / finalMass) : 0;
    const twr = mass > 0 ? liftoffThrust / (mass * G0) : 0;
    return { dry, fuel, mass, thrust, flow, avgIsp, dv, twr, liftoffThrust, engineCount, partCount };
  }

  // ===== UI 渲染 =====
  function renderPartList() {
    const el = $("assemblyPartList");
    if (!el) return;
    let html = "";
    html += "<div class='asm-attach-row'>";
    html += "<label>放置方式</label><select id='asmAttachMode'>";
    html += "<option value='top' " + (state.attachMode === "top" ? "selected" : "") + ">上方堆叠</option>";
    html += "<option value='bottom' " + (state.attachMode === "bottom" ? "selected" : "") + ">下方堆叠</option>";
    html += "<option value='side' " + (state.attachMode === "side" ? "selected" : "") + ">侧向捆绑</option>";
    html += "</select></div>";
    if (state.sandbox) {
      html += "<div class='asm-tech-status sandbox-on'>沙盒模式：全部模块可用，不受科技/2D 限制</div>";
    } else if (typeof TECH_TREE !== "undefined" && typeof hasTech === "function") {
      const unlockedNames = TECH_TREE.filter(t => hasTech(t.id)).map(t => t.name);
      html += "<div class='asm-tech-status'>🔬 已解锁：" + (unlockedNames.length ? unlockedNames.join("、") : "无") + "</div>";
    }

    html += "<div class='part-cat'>主体 / 轴向</div>";
    for (const id of AXIAL_GROUP) {
      const d = getDef(id);
      const locked = !isPartUnlocked(id);
      html += "<button class='part-btn" + (locked ? " locked" : "") + "' data-part='" + id + "' title='" + (d.desc || "") + (locked ? "（需要科技：" + techName(partTech(id)) + "）" : "") + "'" + (locked ? " disabled" : "") + " draggable='true'>";
      html += "<span class='part-icon'>" + (locked ? "🔒" : d.icon) + "</span>";
      html += "<span class='part-name'>" + d.name + "</span>";
      html += "<span class='part-mass'>" + (d.mass + (d.fuel || 0) + (d.payloadFuel || 0) + (d.payloadRcsFuel || 0)).toFixed(1) + "t</span>";
      html += "</button>";
    }
    html += "<div class='part-cat'>侧挂 / 径向</div>";
    for (const id of SIDE_GROUP) {
      const d = getDef(id);
      const locked = !isPartUnlocked(id);
      html += "<button class='part-btn" + (locked ? " locked" : "") + "' data-part='" + id + "' title='" + (d.desc || "") + (locked ? "（需要科技：" + techName(partTech(id)) + "）" : "") + "'" + (locked ? " disabled" : "") + " draggable='true'>";
      html += "<span class='part-icon'>" + (locked ? "🔒" : d.icon) + "</span>";
      html += "<span class='part-name'>" + d.name + "</span>";
      html += "<span class='part-mass'>" + (d.mass + (d.fuel || 0) + (d.payloadFuel || 0) + (d.payloadRcsFuel || 0)).toFixed(1) + "t</span>";
      html += "</button>";
    }
    el.innerHTML = html;

    const modeSel = $("asmAttachMode");
    if (modeSel) {
      modeSel.addEventListener("change", () => {
        state.attachMode = modeSel.value;
        renderPartList();
      });
    }
    el.querySelectorAll(".part-btn").forEach(btn => {
      btn.addEventListener("click", () => addPart(btn.dataset.part));
      btn.addEventListener("mouseenter", () => showPartDetail(btn.dataset.part));
      btn.addEventListener("focus", () => showPartDetail(btn.dataset.part));
      btn.addEventListener("dragstart", (e) => {
        e.dataTransfer.setData("text/plain", btn.dataset.part);
        e.dataTransfer.effectAllowed = "copy";
      });
    });
  }

  function renderTree() {
    const el = $("assemblyTree");
    if (!el) return;
    if (state.stack.length === 0) {
      el.innerHTML = "<div style='color:#6d7f9e; font-size:13px; padding:8px'>空装配体 — 从左侧模块库添加部件</div>";
      return;
    }
    let html = "";
    const start = visibleStartIndex();
    for (let i = 0; i < state.stack.length; i++) {
      const entry = state.stack[i];
      const def = getDef(entry.partId);
      const hidden = i < start;
      const cls = "tree-row" + (state.selectedId === entry.id ? " selected" : "") + (hidden ? " hidden-stage" : "");
      html += "<div class='" + cls + "' data-id='" + entry.id + "' data-stack='1' draggable='true'>";
      html += "<span class='tree-index'>" + i + "</span>";
      html += "<span>" + (def ? def.icon + " " + def.name : entry.partId) + "</span>";
      if (entry.partId === "decoupler") html += "<span class='tree-tag'>级</span>";
      html += "</div>";
      const sides = state.side.filter(s => s.parentIndex === i);
      for (const s of sides) {
        const sd = getDef(s.partId);
        const sHidden = hidden;
        const scls = "tree-row side" + (state.selectedId === s.id ? " selected" : "") + (sHidden ? " hidden-stage" : "");
        html += "<div class='" + scls + "' data-id='" + s.id + "' style='padding-left:34px'>";
        html += "<span class='tree-index'>↳</span>";
        html += "<span>" + (sd ? sd.icon + " " + sd.name : s.partId) + "</span>";
        html += "</div>";
      }
    }
    el.innerHTML = html;
    el.querySelectorAll(".tree-row").forEach(row => {
      row.addEventListener("click", () => {
        state.selectedId = row.dataset.id;
        rebuild();
      });
      if (row.dataset.stack) {
        row.addEventListener("dragstart", (e) => {
          e.dataTransfer.setData("text/plain", "tree:" + row.dataset.id);
          e.dataTransfer.effectAllowed = "move";
        });
        row.addEventListener("dragover", (e) => e.preventDefault());
        row.addEventListener("drop", (e) => {
          e.preventDefault();
          const data = e.dataTransfer.getData("text/plain");
          if (data && data.indexOf("tree:") === 0) {
            swapStackEntriesById(data.slice(5), row.dataset.id);
          }
        });
      }
    });
  }

  function renderStats() {
    const el = $("asmStats");
    if (!el) return;
    if (state.flightMode && flight) {
      const st = flight.stages[flight.activeStage] || { fuel: 0, thrust: 0 };
      const altKm = (Math.hypot(flight.pos.x, PLANET_R + flight.pos.y) - PLANET_R).toFixed(2);
      const speedMs = (Math.hypot(flight.vel.x, flight.vel.y) * 1000).toFixed(1);
      const attitudeDeg = (flight.attitude || 0) * 180 / Math.PI;
      const velAngleDeg = Math.atan2(flight.vel.x, flight.vel.y) * 180 / Math.PI;
      const orbit = computeOrbitInfo();
      let html = "";
      html += "<div class='asm-stat-row'><span>⏱ 飞行时间</span><b>" + flight.time.toFixed(1) + " s</b></div>";
      html += "<div class='asm-stat-row'><span>⏩ 时间加速</span><b>x" + (flight.timeScale || 1) + "</b></div>";
      html += "<div class='asm-stat-row'><span>高度</span><b>" + altKm + " km</b></div>";
      html += "<div class='asm-stat-row'><span>速度</span><b>" + speedMs + " m/s</b></div>";
      html += "<div class='asm-stat-row'><span>火箭姿态</span><b>" + attitudeDeg.toFixed(1) + "°</b></div>";
      html += "<div class='asm-stat-row'><span>速度方向</span><b>" + velAngleDeg.toFixed(1) + "°</b></div>";
      html += "<div class='asm-stat-row'><span>质量</span><b>" + flight.mass.toFixed(2) + " t</b></div>";
      html += "<div class='asm-stat-row'><span>当前级</span><b>" + (flight.activeStage + 1) + " / " + flight.stages.length + "</b></div>";
      html += "<div class='asm-stat-row'><span>当前级燃料</span><b>" + (st.fuel || 0).toFixed(1) + " t</b></div>";
      html += "<div class='asm-stat-row'><span>当前推力</span><b>" + Math.round(flight.thrust) + " kN</b></div>";
      if (orbit) {
        html += "<div class='asm-stat-row'><span>偏心率</span><b>" + (orbit.e === Infinity ? "∞" : orbit.e.toFixed(3)) + "</b></div>";
        html += "<div class='asm-stat-row'><span>近地点</span><b>" + (orbit.periapsis !== null && orbit.periapsis !== undefined ? (orbit.periapsis - PLANET_R).toFixed(1) + " km" : "-") + "</b></div>";
      }
      if (flight.orbitAchieved) {
        html += "<div style='margin-top:6px; color:#7dff9a; font-size:12px'>✅ 已入轨，自动演示继续运行</div>";
      }
      if (flight.ended) {
        html += "<div style='margin-top:6px; color:#ffd27e; font-size:12px'>⏹ " + flight.endReason + "</div>";
      }
      el.innerHTML = html;
      return;
    }
    const s = computeStats();
    let html = "";
    html += "<div class='asm-stat-row'><span>总质量</span><b>" + s.mass.toFixed(2) + " t</b></div>";
    html += "<div class='asm-stat-row'><span>干质量</span><b>" + s.dry.toFixed(2) + " t</b></div>";
    html += "<div class='asm-stat-row'><span>燃料</span><b>" + s.fuel.toFixed(1) + " t</b></div>";
    html += "<div class='asm-stat-row'><span>总推力</span><b>" + Math.round(s.thrust) + " kN</b></div>";
    html += "<div class='asm-stat-row'><span>发动机</span><b>" + s.engineCount + " 台</b></div>";
    html += "<div class='asm-stat-row'><span>起飞推重比</span><b>" + s.twr.toFixed(2) + "</b></div>";
    html += "<div class='asm-stat-row'><span>估算 Δv</span><b>" + Math.round(s.dv) + " m/s</b></div>";
    html += "<div class='asm-stat-row'><span>部件数</span><b>" + s.partCount + "</b></div>";
    if (state.testMode) {
      html += "<div style='margin-top:8px; padding-top:6px; border-top:1px dashed rgba(255,180,80,0.25)'>";
      html += "<div style='color:#ffd27e; font-size:12px; margin-bottom:4px'>点火测试数据" + (state.firing ? " · 点火中" : "") + (state.droppedGroups > 0 ? " · 已分离 " + state.droppedGroups + " 级" : "") + "</div>";
      html += "<div class='asm-stat-row'><span>速度</span><b>0 m/s（静态试车）</b></div>";
      html += "<div class='asm-stat-row'><span>轨迹</span><b>未起飞</b></div>";
      html += "<div class='asm-stat-row'><span>火箭姿态</span><b>垂直 90°</b></div>";
      html += "<div class='asm-stat-row'><span>理论加速度</span><b>" + ((s.liftoffThrust || 0) > 0 && s.mass > 0 ? (s.liftoffThrust / s.mass).toFixed(1) : "0") + " m/s²</b></div>";
      html += "</div>";
    }
    if (collisionIds.size) {
      html += "<div style='margin-top:6px; color:#ff8080; font-size:12px'>💥 检测到 " + collisionIds.size + " 个部件发生碰撞/重叠</div>";
    }
    const problems = get2DCompatProblems();
    const warnings = get2DCompatWarnings();
    if (problems.length || warnings.length) {
      html += "<div style='margin-top:8px; padding-top:6px; border-top:1px dashed rgba(255,180,80,0.25)'>";
      html += "<div style='color:#ffb347; font-size:12px; margin-bottom:4px'>2D 兼容性检查</div>";
      for (const p of problems) html += "<div style='color:#ff8080; font-size:11px; line-height:1.5'>" + p + "</div>";
      for (const w of warnings) html += "<div style='color:#ffd27e; font-size:11px; line-height:1.5'>" + w + "</div>";
      html += "</div>";
    }
    el.innerHTML = html;
  }

  function partDetailHTML(def, isSide) {
    let html = "";
    html += "<div class='detail-title'>" + (def ? def.icon + " " + def.name : "") + (isSide ? " <span style='color:#7ec8ff'>(侧挂)</span>" : "") + "</div>";
    if (def.desc) html += "<div>" + def.desc + "</div>";
    if (def.usage) html += "<div><span class='detail-label'>用途：</span>" + def.usage + "</div>";
    if (def.payloadFuel != null) html += "<div><span class='detail-label'>载荷默认燃料：</span>" + def.payloadFuel.toFixed(2) + " t</div>";
    if (def.payloadRcsFuel != null) html += "<div><span class='detail-label'>载荷默认 RCS：</span>" + def.payloadRcsFuel.toFixed(2) + " t</div>";
    if (def.payloadEngine) html += "<div><span class='detail-label'>自带推进：</span>" + def.payloadEngine + "（推力 " + def.payloadThrust + " kN，Isp " + def.payloadIsp + "s）</div>";
    if (def.combo) html += "<div><span class='detail-label'>组件配合：</span>" + def.combo + "</div>";
    if (def.need) html += "<div><span class='detail-label'>是否必要：</span>" + def.need + "</div>";
    if (def.tech) html += "<div><span class='detail-label'>解锁：</span>需要研究「" + techName(def.tech) + "」</div>";
    return html;
  }

  function showPartDetail(partId) {
    const el = $("asmPartDetail");
    if (!el) return;
    const def = getDef(partId);
    if (!def) {
      el.innerHTML = "<div style='color:#6d7f9e'>未知模块</div>";
      return;
    }
    el.innerHTML = partDetailHTML(def, def.cat === "side");
  }

  function renderSelectedInfo() {
    const el = $("asmSelectedInfo");
    if (!el) return;
    if (!state.selectedId) {
      el.innerHTML = "<div style='color:#6d7f9e'>未选中部件</div>";
      return;
    }
    let partId = null;
    let isSide = false;
    for (const e of state.stack) if (e.id === state.selectedId) partId = e.partId;
    for (const s of state.side) if (s.id === state.selectedId) { partId = s.partId; isSide = true; }
    const def = getDef(partId);
    if (!def) {
      el.innerHTML = "<div style='color:#6d7f9e'>未知部件</div>";
      return;
    }
    let html = "";
    const partWetMass = def.mass + (def.fuel || 0) + (def.payloadFuel || 0) + (def.payloadRcsFuel || 0);
    html += "<div class='asm-stat-row'><span>质量</span><b>" + partWetMass.toFixed(2) + " t</b></div>";
    if (def.fuel) html += "<div class='asm-stat-row'><span>燃料</span><b>" + def.fuel.toFixed(1) + " t</b></div>";
    if (def.payloadFuel != null) html += "<div class='asm-stat-row'><span>载荷燃料</span><b>" + def.payloadFuel.toFixed(2) + " t</b></div>";
    if (def.payloadRcsFuel != null) html += "<div class='asm-stat-row'><span>载荷 RCS</span><b>" + def.payloadRcsFuel.toFixed(2) + " t</b></div>";
    if (def.payloadEngine) {
      html += "<div class='asm-stat-row'><span>自带发动机</span><b>" + def.payloadEngine + "</b></div>";
      html += "<div class='asm-stat-row'><span>推力 / 比冲</span><b>" + def.payloadThrust + " kN / " + def.payloadIsp + " s</b></div>";
    }
    if (def.thrust) {
      html += "<div class='asm-stat-row'><span>推力</span><b>" + def.thrust + " kN</b></div>";
      html += "<div class='asm-stat-row'><span>比冲</span><b>" + def.isp + " s</b></div>";
    }
    html += "<div style='margin-top:8px; border-top:1px solid rgba(0,229,255,0.12); padding-top:6px'>" + partDetailHTML(def, isSide) + "</div>";
    el.innerHTML = html;
  }

  function rebuild() {
    if (!rocketGroup) return;
    // 清空火箭组
    while (rocketGroup.children.length) {
      const child = rocketGroup.children[0];
      rocketGroup.remove(child);
      disposeObject(child);
    }
    flameGroup.clear();
    partVolumes = [];
    collisionIds = new Set();

    const start = visibleStartIndex();
    const centerYByIndex = {};
    let y = 0;

    // 轴向堆叠
    for (let i = start; i < state.stack.length; i++) {
      const entry = state.stack[i];
      const def = getDef(entry.partId);
      if (!def) continue;
      const centerY = y + def.height / 2;
      centerYByIndex[i] = centerY;
      const group = createPartMesh(entry.partId);
      group.position.set(0, centerY, 0);
      group.userData.entryId = entry.id;
      group.userData.stackIndex = i;
      propagateMeta(group);
      rocketGroup.add(group);
      partVolumes.push({ id: entry.id, partId: entry.partId, x: 0, y: centerY, z: 0, r: def.radius, h: def.height });
      if (state.selectedId === entry.id) addSelectionBox(group);
      y += def.height;
    }

    // 侧挂
    const sideByParent = {};
    for (const s of state.side) {
      if (s.parentIndex >= start && s.parentIndex < state.stack.length) {
        if (!sideByParent[s.parentIndex]) sideByParent[s.parentIndex] = [];
        sideByParent[s.parentIndex].push(s);
      }
    }
    for (const parentIndexStr of Object.keys(sideByParent)) {
      const parentIndex = parseInt(parentIndexStr, 10);
      const parentDef = getDef(state.stack[parentIndex].partId);
      if (!parentDef || centerYByIndex[parentIndex] === undefined) continue;
      const list = sideByParent[parentIndex];
      list.forEach((s, i) => {
        const def = getDef(s.partId);
        if (!def) return;
        const angle = (i / Math.max(1, list.length)) * Math.PI * 2 + 0.3;
        const r = parentDef.radius + (s.partId === "booster" ? def.radius + 0.05 : def.radius + 0.08);
        const yOff = def.partId === "legs" ? -parentDef.height / 2 + def.height / 2 : 0;
        const group = createPartMesh(s.partId);
        group.position.set(Math.cos(angle) * r, centerYByIndex[parentIndex] + yOff, Math.sin(angle) * r);
        group.userData.entryId = s.id;
        group.userData.sideId = s.id;
        group.userData.stackIndex = parentIndex;
        propagateMeta(group);
        rocketGroup.add(group);
        partVolumes.push({ id: s.id, partId: s.partId, x: group.position.x, y: group.position.y, z: group.position.z, r: def.radius, h: def.height });
        if (state.selectedId === s.id) addSelectionBox(group);
      });
    }

    collisionIds = findCollisions(partVolumes);
    if (collisionIds.size) {
      rocketGroup.children.forEach(child => {
        if (child.isGroup && collisionIds.has(child.userData.entryId)) addCollisionBox(child);
      });
    }
    updateDebugVisuals();

    refreshFlames();
    renderTree();
    renderStats();
    renderSelectedInfo();
  }

  function disposeObject(obj) {
    if (!obj) return;
    obj.traverse(child => {
      if (child.geometry) child.geometry.dispose();
      if (child.material) {
        if (Array.isArray(child.material)) child.material.forEach(m => m.dispose());
        else child.material.dispose();
      }
    });
  }

  function addSelectionBox(group) {
    if (!group) return;
    const box = new THREE.Box3().setFromObject(group);
    const size = box.getSize(new THREE.Vector3());
    if (size.lengthSq() < 0.0001) return;
    const helper = new THREE.Box3Helper(box, 0x00e5ff);
    helper.userData.isHelper = true;
    rocketGroup.add(helper);
  }

  function propagateMeta(group) {
    const entryId = group.userData.entryId;
    const sideId = group.userData.sideId;
    const stackIndex = group.userData.stackIndex;
    group.traverse(o => {
      if (!o.isMesh) return;
      if (entryId !== undefined) o.userData.entryId = entryId;
      if (sideId !== undefined) o.userData.sideId = sideId;
      if (stackIndex !== undefined) o.userData.stackIndex = stackIndex;
    });
  }

  function findCollisions(volumes) {
    const colliding = new Set();
    for (let i = 0; i < volumes.length; i++) {
      for (let j = i + 1; j < volumes.length; j++) {
        const a = volumes[i], b = volumes[j];
        const vOverlap = Math.min(a.y + a.h / 2, b.y + b.h / 2) - Math.max(a.y - a.h / 2, b.y - b.h / 2);
        if (vOverlap <= 0.02 * Math.min(a.h, b.h)) continue;
        const hDist = Math.hypot(a.x - b.x, a.z - b.z);
        const minDist = (a.r + b.r) * 0.88;
        if (hDist < minDist) {
          colliding.add(a.id);
          colliding.add(b.id);
        }
      }
    }
    return colliding;
  }

  function addCollisionBox(group) {
    if (!group) return;
    const box = new THREE.Box3().setFromObject(group);
    const size = box.getSize(new THREE.Vector3());
    if (size.lengthSq() < 0.0001) return;
    const helper = new THREE.Box3Helper(box, 0xff4444);
    helper.userData.isHelper = true;
    rocketGroup.add(helper);
  }

  function computeCoM() {
    let mx = 0, my = 0, mz = 0, total = 0;
    for (const v of partVolumes) {
      const def = getDef(v.partId);
      if (!def) continue;
      const m = def.mass + (def.fuel || 0);
      mx += m * v.x;
      my += m * v.y;
      mz += m * v.z;
      total += m;
    }
    if (total <= 0) return null;
    return new THREE.Vector3(mx / total, my / total, mz / total);
  }

  function updateDebugVisuals() {
    if (!debugGroup) return;
    while (debugGroup.children.length) debugGroup.remove(debugGroup.children[0]);
    const com = computeCoM();
    if (!com) return;

    // 质心标记
    const sphere = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 16, 16),
      new THREE.MeshBasicMaterial({ color: 0xffdd44 })
    );
    sphere.position.copy(com);
    debugGroup.add(sphere);

    // 推力线：从质心沿火箭轴向向上
    const len = 2.2;
    const end = com.clone().add(new THREE.Vector3(0, len, 0));
    const lineGeo = new THREE.BufferGeometry().setFromPoints([com.clone(), end]);
    const line = new THREE.Line(lineGeo, new THREE.LineBasicMaterial({ color: 0x00e5ff }));
    debugGroup.add(line);

    const arrow = new THREE.Mesh(
      new THREE.ConeGeometry(0.12, 0.3, 12),
      new THREE.MeshBasicMaterial({ color: 0x00e5ff })
    );
    arrow.position.copy(end);
    debugGroup.add(arrow);
  }

  // ===== 3D 部件网格 =====
  function stdMat(color, extra) {
    const opts = {
      color: color,
      roughness: 0.55,
      metalness: 0.35
    };
    const e = Object.assign({}, extra || {});
    const skipSkin = e.skin === false;
    delete e.skin;
    const skin = SKIN_DEFS[currentSkin];
    if (skin && skin.base && !skipSkin) {
      const map = getSkinTexture(currentSkin);
      if (map) {
        opts.map = map;
        opts.color = skin.tint || 0xffffff;
      }
    }
    Object.assign(opts, e);
    return new THREE.MeshStandardMaterial(opts);
  }

  function createPartMesh(partId) {
    const def = getDef(partId);
    const g = new THREE.Group();
    const mat = stdMat(def.color);
    const darkMat = stdMat(def.color, { roughness: 0.8, metalness: 0.1 });
    switch (partId) {
      case "pod":
      case "crewPod": {
        const body = new THREE.Mesh(new THREE.CylinderGeometry(def.radius * 0.82, def.radius, def.height * 0.7, 24), mat);
        body.position.y = def.height * 0.12;
        const nose = new THREE.Mesh(new THREE.ConeGeometry(def.radius * 0.82, def.height * 0.42, 24), darkMat);
        nose.position.y = def.height * 0.6;
        const window = new THREE.Mesh(new THREE.SphereGeometry(def.radius * 0.32, 12, 12), stdMat(0x88ddff, { emissive: 0x226688, emissiveIntensity: 0.6, skin: false }));
        window.position.set(0, def.height * 0.16, def.radius * 0.72);
        g.add(body); g.add(nose); g.add(window);
        break;
      }
      case "tank":
      case "tankL": {
        const body = new THREE.Mesh(new THREE.CylinderGeometry(def.radius, def.radius, def.height, 24), mat);
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(def.radius * 1.02, def.radius * 1.02, 0.05, 24), darkMat);
        cap.position.y = def.height / 2;
        g.add(body); g.add(cap);
        break;
      }
      case "engineSmall":
      case "engineMedium":
      case "engineLarge":
      case "engineIon": {
        const body = new THREE.Mesh(new THREE.CylinderGeometry(def.radius * 0.9, def.radius * 0.95, def.height * 0.55, 20), mat);
        body.position.y = def.height * 0.15;
        const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(def.radius * 0.35, def.radius * 0.85, def.height * 0.55, 20), darkMat);
        nozzle.position.y = -def.height * 0.35;
        g.add(body); g.add(nozzle);
        break;
      }
      case "decoupler": {
        const ring = new THREE.Mesh(new THREE.CylinderGeometry(def.radius, def.radius, def.height, 24), mat);
        const stripe = new THREE.Mesh(new THREE.TorusGeometry(def.radius, 0.03, 8, 24), stdMat(0xff8c5a));
        stripe.rotation.x = Math.PI / 2;
        g.add(ring); g.add(stripe);
        break;
      }
      case "fairing": {
        const base = new THREE.Mesh(new THREE.CylinderGeometry(def.radius, def.radius, def.height * 0.5, 24), mat);
        base.position.y = -def.height * 0.18;
        const nose = new THREE.Mesh(new THREE.ConeGeometry(def.radius, def.height * 0.7, 24), mat);
        nose.position.y = def.height * 0.4;
        g.add(base); g.add(nose);
        break;
      }
      case "payload": {
        const box = new THREE.Mesh(new THREE.BoxGeometry(def.radius * 1.2, def.height, def.radius * 1.2), mat);
        const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.3, 6), darkMat);
        antenna.position.y = def.height / 2 + 0.15;
        g.add(box); g.add(antenna);
        break;
      }
      case "booster": {
        const body = new THREE.Mesh(new THREE.CylinderGeometry(def.radius, def.radius, def.height * 0.78, 16), mat);
        body.position.y = -def.height * 0.08;
        const nose = new THREE.Mesh(new THREE.ConeGeometry(def.radius, def.height * 0.28, 16), darkMat);
        nose.position.y = def.height * 0.4;
        const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(def.radius * 0.3, def.radius * 0.65, def.height * 0.18, 16), darkMat);
        nozzle.position.y = -def.height * 0.5;
        g.add(body); g.add(nose); g.add(nozzle);
        break;
      }
      case "legs": {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, def.height, 0.08), mat);
        const foot = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.05, 0.22), darkMat);
        foot.position.y = -def.height / 2 - 0.02;
        g.add(leg); g.add(foot);
        break;
      }
      case "parachute": {
        const canopy = new THREE.Mesh(new THREE.SphereGeometry(def.radius, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), mat);
        canopy.scale.y = 0.6;
        canopy.position.y = def.height * 0.35;
        const riser = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, def.height * 0.6, 6), darkMat);
        riser.position.y = -def.height * 0.1;
        g.add(canopy); g.add(riser);
        break;
      }
      case "solar": {
        const panel = new THREE.Mesh(new THREE.BoxGeometry(def.radius * 2.4, def.height * 0.55, 0.04), mat);
        const frame = new THREE.Mesh(new THREE.BoxGeometry(def.radius * 2.5, 0.03, 0.06), darkMat);
        g.add(panel); g.add(frame);
        break;
      }
      case "docking": {
        const ring = new THREE.Mesh(new THREE.CylinderGeometry(def.radius, def.radius, def.height, 16), mat);
        const inner = new THREE.Mesh(new THREE.CylinderGeometry(def.radius * 0.55, def.radius * 0.55, def.height * 1.2, 12), darkMat);
        g.add(ring); g.add(inner);
        break;
      }
      case "science": {
        const box = new THREE.Mesh(new THREE.BoxGeometry(def.radius * 1.4, def.height, def.radius * 1.4), mat);
        const lens = new THREE.Mesh(new THREE.SphereGeometry(def.radius * 0.4, 10, 10), stdMat(0x66ccff, { emissive: 0x114466, emissiveIntensity: 0.4, skin: false }));
        lens.position.y = def.height / 2;
        g.add(box); g.add(lens);
        break;
      }
      case "antenna": {
        const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, def.height, 6), mat);
        mast.position.y = def.height / 2;
        const dish = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 10), darkMat);
        dish.position.y = def.height + 0.04;
        g.add(mast); g.add(dish);
        break;
      }
      case "rcsTank": {
        const cyl = new THREE.Mesh(new THREE.CylinderGeometry(def.radius, def.radius, def.height, 16), mat);
        g.add(cyl);
        break;
      }
      default: {
        const box = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 0.4), mat);
        g.add(box);
      }
    }
    g.userData.partId = partId;
    g.traverse(o => {
      if (o.isMesh) o.userData.partId = partId;
    });
    return g;
  }

  // ===== 火焰 =====
  function refreshFlames() {
    if (!flameGroup) return;
    flameGroup.clear();
    if (!state.testMode || !state.firing) return;

    const active = new Set(activeStageIndices());
    const visibleStackIndices = new Set();
    for (let i = visibleStartIndex(); i < state.stack.length; i++) visibleStackIndices.add(i);

    rocketGroup.children.forEach(child => {
      if (!child.isGroup || child.userData.isHelper) return;
      const partId = child.userData.partId;
      const isEngine = partId === "engineSmall" || partId === "engineMedium" || partId === "engineLarge" || partId === "engineIon";
      const isBooster = partId === "booster";
      if (!isEngine && !isBooster) return;

      const stackIdx = child.userData.stackIndex;
      const inActive = child.userData.sideId ? active.has(stackIdx) : active.has(stackIdx);
      if (!inActive || !visibleStackIndices.has(stackIdx)) return;

      const def = getDef(partId);
      const flame = new THREE.Mesh(
        new THREE.ConeGeometry(def.radius * 0.45, 0.9, 12),
        new THREE.MeshBasicMaterial({ color: 0xffaa33, transparent: true, opacity: 0.9 })
      );
      flame.position.copy(child.position);
      flame.position.y -= def.height / 2 + 0.45;
      flame.rotation.x = Math.PI;
      flame.userData.flame = true;
      flameGroup.add(flame);

      const glow = new THREE.Mesh(
        new THREE.SphereGeometry(def.radius * 0.35, 10, 10),
        new THREE.MeshBasicMaterial({ color: 0xffdd66, transparent: true, opacity: 0.45 })
      );
      glow.position.copy(flame.position);
      glow.position.y += 0.15;
      glow.userData.flame = true;
      flameGroup.add(glow);
    });
  }

  // ===== Three.js 场景 =====
  function initScene() {
    canvas = $("assembly3DCanvas");
    if (!canvas) return;

    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    } catch (e) {
      console.error("[designer3d] WebGL 初始化失败", e);
      showMsg("当前浏览器不支持 WebGL，3D 组装面板不可用。");
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = false;

    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x040914);
    scene.fog = new THREE.Fog(0x040914, 18, 40);

    camera = new THREE.PerspectiveCamera(50, 1, 0.1, 100);
    updateCamera();

    // 灯光
    const ambient = new THREE.AmbientLight(0x8899cc, 0.6);
    scene.add(ambient);
    const dir = new THREE.DirectionalLight(0xffffff, 1.0);
    dir.position.set(5, 8, 6);
    scene.add(dir);
    const fill = new THREE.DirectionalLight(0x4488ff, 0.35);
    fill.position.set(-4, 2, -5);
    scene.add(fill);

    // 地面网格 / 测试台
    gridHelper = new THREE.GridHelper(14, 14, 0x1a3a66, 0x0e1d3a);
    gridHelper.position.y = 0.01;
    scene.add(gridHelper);
    padMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(1.7, 1.9, 0.08, 32),
      new THREE.MeshStandardMaterial({ color: 0x1c2b4a, roughness: 0.8, metalness: 0.2 })
    );
    padMesh.position.y = 0.04;
    scene.add(padMesh);
    const padRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.8, 0.03, 8, 48),
      new THREE.MeshBasicMaterial({ color: 0x00e5ff })
    );
    padRing.rotation.x = Math.PI / 2;
    padRing.position.y = 0.09;
    scene.add(padRing);

    rocketGroup = new THREE.Group();
    scene.add(rocketGroup);
    flameGroup = new THREE.Group();
    scene.add(flameGroup);
    debugGroup = new THREE.Group();
    scene.add(debugGroup);
    flightGroup = new THREE.Group();
    flightGroup.visible = false;
    scene.add(flightGroup);

    raycaster = new THREE.Raycaster();
    pointer = new THREE.Vector2();

    attachCanvasEvents();
  }

  function updateCamera() {
    if (!camera) return;
    const phi = orbit.pitch;
    const theta = orbit.yaw;
    camera.position.set(
      orbit.target.x + orbit.dist * Math.sin(phi) * Math.sin(theta),
      orbit.target.y + orbit.dist * Math.cos(phi),
      orbit.target.z + orbit.dist * Math.sin(phi) * Math.cos(theta)
    );
    camera.lookAt(orbit.target);
  }

  function resizeRenderer() {
    if (!renderer || !canvas) return;
    const parent = canvas.parentElement;
    if (!parent) return;
    const w = parent.clientWidth;
    const h = parent.clientHeight;
    if (w === 0 || h === 0) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }

  function attachCanvasEvents() {
    if (!canvas) return;
    canvas.addEventListener("mousedown", (e) => {
      e.preventDefault();
      dragState = { button: e.button, moved: 0, x: e.clientX, y: e.clientY };
      lastMouse = { x: e.clientX, y: e.clientY };
    });
    window.addEventListener("mousemove", (e) => {
      if (!dragState) return;
      const dx = e.clientX - lastMouse.x;
      const dy = e.clientY - lastMouse.y;
      lastMouse = { x: e.clientX, y: e.clientY };
      dragState.moved += Math.abs(dx) + Math.abs(dy);
      if (dragState.button === 0) {
        orbit.yaw -= dx * 0.008;
        orbit.pitch = Math.max(0.1, Math.min(1.45, orbit.pitch + dy * 0.005));
        updateCamera();
      } else if (dragState.button === 2) {
        const scale = orbit.dist * 0.0015;
        orbit.target.x -= dx * scale;
        orbit.target.y += dy * scale;
        orbit.target.y = Math.max(0, Math.min(8, orbit.target.y));
        updateCamera();
      }
    });
    window.addEventListener("mouseup", (e) => {
      if (!dragState) return;
      const wasClick = dragState.moved < 6;
      const button = dragState.button;
      const x = e.clientX, y = e.clientY;
      dragState = null;
      if (wasClick && button === 0) pickPart(x, y);
    });
    canvas.addEventListener("wheel", (e) => {
      e.preventDefault();
      orbit.dist *= 1 + e.deltaY * 0.001;
      orbit.dist = Math.max(2.5, Math.min(22, orbit.dist));
      updateCamera();
    }, { passive: false });
    canvas.addEventListener("contextmenu", e => e.preventDefault());
    canvas.addEventListener("dragover", (e) => {
      e.preventDefault();
      e.dataTransfer.dropEffect = "copy";
    });
    canvas.addEventListener("drop", (e) => {
      e.preventDefault();
      const partId = e.dataTransfer.getData("text/plain");
      if (partId) addPart(partId);
    });
  }

  function pickPart(clientX, clientY) {
    if (!canvas || !raycaster || !pointer) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    rocketGroup.updateMatrixWorld(true);
    const meshes = [];
    rocketGroup.traverse(o => {
      if (o.isMesh && o.userData.partId) meshes.push(o);
    });
    const hits = raycaster.intersectObjects(meshes, false);
    if (hits.length) {
      state.selectedId = hits[0].object.userData.entryId || hits[0].object.userData.sideId || null;
    } else {
      state.selectedId = null;
    }
    rebuild();
  }

  // ===== 与 2D 建造配置同步 =====
  function partIdToEngineId(partId) {
    switch (partId) {
      case "engineSmall": return "small";
      case "engineMedium": return "medium";
      case "engineLarge": return "large";
      case "engineIon": return "ion";
      default: return null;
    }
  }

  function engineIdToPartId(engId) {
    switch (engId) {
      case "small": return "engineSmall";
      case "medium": return "engineMedium";
      case "large": return "engineLarge";
      case "ion": return "engineIon";
      default: return "engineSmall";
    }
  }

  function engineObjectToId(eng) {
    if (eng === ENGINES.large) return "large";
    if (eng === ENGINES.medium) return "medium";
    if (eng === ENGINES.ion) return "ion";
    return "small";
  }

  function loadCurrentDesign() {
    leaveFlightIfNeeded();
    resetTest();
    if (typeof getBuildConfig !== "function") {
      showMsg("无法读取当前 2D 建造配置。");
      return;
    }
    const cfg = getBuildConfig();
    state.stack = [];
    state.side = [];

    // 第一级
    state.stack.push({ id: uid(), partId: engineIdToPartId(engineObjectToId(cfg.eng1)) });
    for (let i = 0; i < cfg.tank1; i++) state.stack.push({ id: uid(), partId: "tank" });
    state.stack.push({ id: uid(), partId: "decoupler" });
    // 第二级
    state.stack.push({ id: uid(), partId: engineIdToPartId(engineObjectToId(cfg.eng2)) });
    for (let i = 0; i < cfg.tank2; i++) state.stack.push({ id: uid(), partId: "tank" });
    if (cfg.enable3) state.stack.push({ id: uid(), partId: "decoupler" });
    // 第三级
    if (cfg.enable3) {
      state.stack.push({ id: uid(), partId: engineIdToPartId(engineObjectToId(cfg.eng3)) });
      for (let i = 0; i < cfg.tank3; i++) state.stack.push({ id: uid(), partId: "tank" });
    }
    // 顶部：始终包含控制舱（与 2D 的 POD.mass 对应），再叠加载荷/整流罩
    state.stack.push({ id: uid(), partId: cfg.crewedEnabled ? "crewPod" : "pod" });
    if (cfg.payloadEnabled) state.stack.push({ id: uid(), partId: "payload" });
    if (cfg.fairingEnabled) state.stack.push({ id: uid(), partId: "fairing" });

    // 侧挂
    const stage1EngineIndex = 0;
    if (cfg.boostersEnabled) {
      for (let i = 0; i < cfg.boosterCount; i++) {
        state.side.push({ id: uid(), partId: "booster", parentIndex: stage1EngineIndex });
      }
    }
    if (cfg.legsEnabled) state.side.push({ id: uid(), partId: "legs", parentIndex: stage1EngineIndex });
    if (cfg.parachuteEnabled) state.side.push({ id: uid(), partId: "parachute", parentIndex: stage1EngineIndex });
    const topIndex = state.stack.length - 1;
    if (cfg.solarEnabled) state.side.push({ id: uid(), partId: "solar", parentIndex: topIndex });
    if (cfg.dockingEnabled) state.side.push({ id: uid(), partId: "docking", parentIndex: topIndex });
    if (cfg.scienceEnabled) state.side.push({ id: uid(), partId: "science", parentIndex: topIndex });
    if (cfg.antennaEnabled) state.side.push({ id: uid(), partId: "antenna", parentIndex: topIndex });
    if (cfg.rcsTankEnabled) state.side.push({ id: uid(), partId: "rcsTank", parentIndex: topIndex });

    state.selectedId = null;
    rebuild();
    showMsg("已从当前 2D 设计生成 3D 装配体。");
  }

  function applyToLaunch() {
    if (state.stack.length === 0) {
      showMsg("3D 装配体为空，无法应用。");
      return;
    }
    if (typeof getBuildConfig !== "function" || typeof updateBuildUI !== "function") {
      showMsg("无法访问 2D 建造接口。");
      return;
    }
    const problems = get2DCompatProblems();
    if (problems.length) {
      showMsg("无法应用： " + problems[0]);
      return;
    }

    // 按级间分离器分组
    const groups = computeStageGroups();
    const cfg = getBuildConfig();
    const engines = [];
    const tankCounts = [];
    const groupHasEngine = [];
    let hasPayload = false, hasCrew = false;
    const extras = { fairing: false, legs: false, parachute: false, solar: false, docking: false, science: false, antenna: false, rcsTank: false };
    let boosterCount = 0;

    for (const group of groups) {
      let eng = null, tanks = 0, hasEngine = false;
      for (const idx of group) {
        const partId = state.stack[idx].partId;
        if (partId.startsWith("engine")) {
          const eid = partIdToEngineId(partId);
          if (eid && !eng) eng = eid;
          if (eid) hasEngine = true;
        } else if (partId === "tank" || partId === "tankL") {
          tanks++;
        } else if (partId === "payload") hasPayload = true;
        else if (partId === "crewPod") hasCrew = true;
        else if (partId === "fairing") extras.fairing = true;
      }
      engines.push(eng || "small");
      tankCounts.push(tanks);
      groupHasEngine.push(hasEngine);
    }
    for (const s of state.side) {
      const partId = s.partId;
      if (partId === "booster") boosterCount++;
      else if (extras.hasOwnProperty(partId)) extras[partId] = true;
    }

    // 写入 2D 界面
    const setVal = (id, val) => { const el = $(id); if (el) el.value = val; };
    const setChecked = (id, val) => { const el = $(id); if (el) el.checked = !!val; };

    setVal("eng1", engines[0] || "large");
    setVal("tank1", Math.max(0, Math.min(6, tankCounts[0] || 0)));
    setVal("eng2", engines[1] || "small");
    setVal("tank2", Math.max(0, Math.min(5, tankCounts[1] || 0)));
    const hasThird = groups.length >= 3 && (groupHasEngine[2] || tankCounts[2] > 0);
    setChecked("enable3", hasThird);
    setVal("eng3", engines[2] || "small");
    setVal("tank3", Math.max(0, Math.min(4, tankCounts[2] || 0)));
    setChecked("boostersEnabled", boosterCount > 0);
    setVal("boosterCount", Math.max(0, Math.min(4, boosterCount)));
    setChecked("payloadEnabled", hasPayload);
    setChecked("crewedEnabled", hasCrew);
    setChecked("fairingEnabled", extras.fairing);
    setChecked("legsEnabled", extras.legs);
    setChecked("parachuteEnabled", extras.parachute);
    setChecked("solarEnabled", extras.solar);
    setChecked("dockingEnabled", extras.docking);
    setChecked("scienceEnabled", extras.science);
    setChecked("antennaEnabled", extras.antenna);
    setChecked("rcsTankEnabled", extras.rcsTank);
    setVal("vehicleType", "custom");

    if (typeof applyTechToUI === "function") applyTechToUI();
    else if (typeof updateBuildUI === "function") updateBuildUI();
    showMsg("3D 装配已应用到发射配置，可直接发射。");
  }

  // ===== 面板开关 =====
  function openPanel() {
    const panel = $("assembly3DPanel");
    if (!panel) return;
    if (typeof window.openPanel === "function") {
      window.openPanel("assembly3DPanel");
      panel.classList.remove("panel-anim");
    } else {
      panel.style.display = "flex";
    }
    // 该面板使用 flex 布局，不能使用通用 openPanel 的 block 显示
    panel.style.display = "flex";
    state.panelOpen = true;
    if (!renderer) initScene();
    if (!renderer) {
      state.panelOpen = false;
      panel.style.display = "none";
      return;
    }
    resizeRenderer();
    rebuild();
    renderPartList();
    renderSkinSelect();
    renderPresetList();
    const sandboxBtn = $("asmSandbox");
    if (sandboxBtn) sandboxBtn.textContent = state.sandbox ? "🔒 退出沙盒" : "沙盒测试";
    const launchSimBtn = $("asmLaunchSim");
    if (launchSimBtn) launchSimBtn.textContent = state.flightMode ? "⏹ 返回装配" : "发射仿真";
    startLoop();
  }

  function closePanel() {
    if (state.flightMode) exitFlightSim();
    const panel = $("assembly3DPanel");
    if (panel) panel.style.display = "none";
    state.panelOpen = false;
    stopLoop();
  }

  function startLoop() {
    if (animId !== null) return;
    lastTime = performance.now();
    const loop = (now) => {
      animId = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      animate(dt);
    };
    animId = requestAnimationFrame(loop);
  }

  function stopLoop() {
    if (animId !== null) {
      cancelAnimationFrame(animId);
      animId = null;
    }
  }

  function animate(dt) {
    if (!state.panelOpen) return;
    resizeRenderer();
    if (state.flightMode) {
      updateFlight(dt);
    }
    if (state.firing && flameGroup) {
      flameGroup.children.forEach(child => {
        if (child.userData.flame) {
          const s = 0.85 + 0.3 * Math.sin(performance.now() * 0.02 + child.position.y * 10);
          child.scale.set(s, 1 + 0.25 * Math.sin(performance.now() * 0.03), s);
        }
      });
    }
    if (renderer && scene && camera) renderer.render(scene, camera);
  }

  function init() {
    const btn = $("assembly3DBtn");
    if (btn) btn.addEventListener("click", openPanel);
    const close = $("closeAssembly3D");
    if (close) close.addEventListener("click", closePanel);

    const deleteBtn = $("asmDeletePart");
    if (deleteBtn) deleteBtn.addEventListener("click", deleteSelected);
    const clearBtn = $("asmClearAll");
    if (clearBtn) clearBtn.addEventListener("click", clearAssembly);
    const moveUpBtn = $("asmMoveUp");
    if (moveUpBtn) moveUpBtn.addEventListener("click", () => moveSelected(-1));
    const moveDownBtn = $("asmMoveDown");
    if (moveDownBtn) moveDownBtn.addEventListener("click", () => moveSelected(1));

    const loadBtn = $("asmLoadCurrent");
    if (loadBtn) loadBtn.addEventListener("click", loadCurrentDesign);
    const applyBtn = $("asmApplyToLaunch");
    if (applyBtn) applyBtn.addEventListener("click", applyToLaunch);
    const sandboxBtn = $("asmSandbox");
    if (sandboxBtn) sandboxBtn.addEventListener("click", toggleSandbox);
    const skinSel = $("asmSkinSelect");
    if (skinSel) skinSel.addEventListener("change", () => setSkin(skinSel.value));
    const randomSkinBtn = $("asmRandomSkin");
    if (randomSkinBtn) randomSkinBtn.addEventListener("click", randomSkin);
    const resetSkinBtn = $("asmResetSkin");
    if (resetSkinBtn) resetSkinBtn.addEventListener("click", () => setSkin("default"));
    const fireBtn = $("asmTestFire");
    if (fireBtn) fireBtn.addEventListener("click", toggleFire);
    const sepBtn = $("asmStageSep");
    if (sepBtn) sepBtn.addEventListener("click", doStageSeparation);
    const launchSimBtn = $("asmLaunchSim");
    if (launchSimBtn) launchSimBtn.addEventListener("click", () => {
      if (state.flightMode) exitFlightSim();
      else enterFlightSim();
    });
    const autoOrbitBtn = $("asmAutoOrbit");
    if (autoOrbitBtn) autoOrbitBtn.addEventListener("click", enterAutoOrbitDemo);
    const autoSpeedSel = $("asmAutoSpeed");
    if (autoSpeedSel) autoSpeedSel.addEventListener("change", () => {
      if (flight && state.flightMode) {
        const speed = Math.min(64, Math.max(2, parseInt(autoSpeedSel.value, 10) || 8));
        flight.timeScale = speed;
        showMsg("自动倍速：x" + speed, 800);
      }
    });
    const exitBtn = $("asmExitTest");
    if (exitBtn) exitBtn.addEventListener("click", () => {
      if (state.flightMode) exitFlightSim();
      else exitTestMode();
    });
    const resetViewBtn = $("asmResetView");
    if (resetViewBtn) resetViewBtn.addEventListener("click", () => {
      orbit.yaw = 0.6;
      orbit.pitch = 0.38;
      orbit.dist = 8.5;
      orbit.target.set(0, 2.2, 0);
      updateCamera();
    });

    // 面板打开时拦截主游戏快捷键
    window.addEventListener("keydown", (e) => {
      if (!state.panelOpen) return;
      // 说明手册打开时，3D 工作台不拦截按键，交给手册处理
      const manual = $("manualPanel");
      if (manual && manual.style.display === "flex") return;
      // 保留 3D 面板内表单控件的键盘操作，但阻止事件冒泡到主游戏
      const t = e.target;
      if (t && (t.tagName === "INPUT" || t.tagName === "SELECT" || t.tagName === "TEXTAREA" || t.isContentEditable)) {
        e.stopImmediatePropagation();
        return;
      }
      // F1 交给手册系统
      if (e.code === "F1") return;
      if (e.code === "Space") {
        e.preventDefault();
        e.stopImmediatePropagation();
        toggleFire();
        return;
      }
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopImmediatePropagation();
        closePanel();
        return;
      }
      e.preventDefault();
      e.stopImmediatePropagation();
    }, true);

    window.addEventListener("resize", () => {
      if (state.panelOpen) resizeRenderer();
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
