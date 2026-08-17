
"use strict";
// ===== 物理常量 =====
const G0 = 9.8;                 // m/s^2, 用于 Isp/推重比显示
const MU = 3528;                // km^3/s^2
const PLANET_R = 600;           // km
const ATM_HEIGHT = 70;          // km 大气层高度
const ATM_SCALE = 12;           // 大气标高 km
const DT = 1/120;               // 物理子步秒

// ===== 部件数据 =====
const ENGINES = {
  small:  { name:"小型发动机", mass:0.4, thrust:70,  isp:300, flow:70/(300*G0) },
  medium: { name:"中型发动机", mass:1.0, thrust:180, isp:320, flow:180/(320*G0) },
  large:  { name:"大型发动机", mass:2.5, thrust:450, isp:310, flow:450/(310*G0) },
  ion:    { name:"离子推进器", mass:0.3, thrust:2,   isp:1200, flow:2/(1200*G0) },
};
const TANK = { dry:0.4, fuel:4.0 };
const POD = { mass:1.2 };
const BOOSTER = { dry:0.5, fuel:3.0, thrust:120, isp:240, flow:120/(240*G0) };
const EXTRA_PARTS = { fairing:0.3, legs:0.2, solar:0.1, docking:0.1, science:0.2, antenna:0.15, rcsTank:0.3, parachute:0.2 };
// 载荷自带的小型推进系统：让已部署卫星/探测器/模块可以执行轨道机动
const SATELLITE_ENGINE = { name:"卫星推进器", mass:0.05, thrust:2, isp:1200, flow:2/(1200*G0) };
const SATELLITE_FUEL = 0.2;          // t，小型载荷机动燃料
const SATELLITE_RCS_FUEL = 0.1;      // t，RCS 推进剂
const RELAY_RANGE = 5000;            // km，中继星可覆盖的通信范围
const VEHICLE_TYPES = {
  custom:   { name:"自定义", payload:false, crewed:false, solar:false, antenna:false, science:false, docking:false, legs:false },
  satellite:{ name:"卫星", payload:true, crewed:false, solar:true, antenna:true, science:false, docking:false, legs:false },
  probe:    { name:"探测器", payload:false, crewed:false, solar:true, antenna:true, science:true, docking:false, legs:false },
  crew:     { name:"载人飞船", payload:false, crewed:true, solar:true, antenna:true, science:false, docking:true, legs:false },
  cargo:    { name:"货运飞船", payload:false, crewed:false, solar:false, antenna:true, science:false, docking:true, legs:false },
  lander:   { name:"着陆器", payload:false, crewed:false, solar:true, antenna:true, science:true, docking:false, legs:true },
  station:  { name:"空间站模块", payload:false, crewed:false, solar:true, antenna:true, science:true, docking:true, legs:false },
  relay:    { name:"中继星", payload:false, crewed:false, solar:true, antenna:true, science:false, docking:true, legs:false },
};

// ===== 目标卫星 / 天体 =====
const MOON = {
  name: "Muna",
  radius: 80,
  orbitR: 1200,
  mu: 18,
  atmoHeight: 0,
  angularSpeed: Math.sqrt(MU / (1200 * 1200 * 1200)),
  // 潮汐锁定：自转周期 = 公转周期
  rotationPeriod: 2 * Math.PI / Math.sqrt(MU / (1200 * 1200 * 1200)),
};
let moonAngle = 1.0;
let moonRot = 0;

const MINMUS = {
  name: "Minmus",
  radius: 60,
  orbitR: 1700,
  mu: 8,
  atmoHeight: 0,
  angularSpeed: Math.sqrt(MU / (1700 * 1700 * 1700)),
  // 潮汐锁定：自转周期 = 公转周期
  rotationPeriod: 2 * Math.PI / Math.sqrt(MU / (1700 * 1700 * 1700)),
};
let minmusAngle = 2.0;
let minmusRot = 0;

// Duna：远距离行星，参与引力与稀薄大气
const DUNA = {
  name: "Duna",
  radius: 120,
  orbitR: 4200,
  mu: 50,
  atmoHeight: 15,
  angularSpeed: Math.sqrt(MU / (4200 * 4200 * 4200)),
  // 类火星星球：自转周期取 8 小时（游戏时间）
  rotationPeriod: 8 * 3600,
};
let dunaAngle = 0.8;
let dunaRot = 0;

// 母星：自转周期 6 小时（KSP 风格）
const HOME_ROT_PERIOD = 6 * 3600;
const HOME_ROT_SPEED = 2 * Math.PI / HOME_ROT_PERIOD;
let homeRot = 0;

function bodyRotationSpeed(body) {
  if (body.rotationSpeed != null) return body.rotationSpeed;
  return 2 * Math.PI / body.rotationPeriod;
}

function updateMoon(dt) {
  moonAngle += MOON.angularSpeed * dt;
  minmusAngle += MINMUS.angularSpeed * dt;
  dunaAngle += DUNA.angularSpeed * dt;
  homeRot += HOME_ROT_SPEED * dt;
  moonRot += bodyRotationSpeed(MOON) * dt;
  minmusRot += bodyRotationSpeed(MINMUS) * dt;
  dunaRot += bodyRotationSpeed(DUNA) * dt;
}
function getMoonPos() {
  return {
    x: MOON.orbitR * Math.cos(moonAngle),
    y: MOON.orbitR * Math.sin(moonAngle),
  };
}
function getMinmusPos() {
  return {
    x: MINMUS.orbitR * Math.cos(minmusAngle),
    y: MINMUS.orbitR * Math.sin(minmusAngle),
  };
}
function getDunaPos() {
  return {
    x: DUNA.orbitR * Math.cos(dunaAngle),
    y: DUNA.orbitR * Math.sin(dunaAngle),
  };
}

// ===== 全局状态 =====
let canvas, ctx, W, H;
let starCanvas = null;
let state = "build"; // build | flight | crashed | orbited
let rocket = null;
let keys = {};
let lastTime = 0;
let sasMode = 0; // 0=off 1=hold 2=prograde
let sasTargetAngle = Math.PI/2;
let timeWarp = 1;
let paused = false;
let mapView = false;
let zoomLevel = 1;
let rcsOn = false;
let fineMode = false;
let showNode = false;
let targetBody = "Muna";
let autoPilot = false;
let vesselIndex = 0;
let lastTabTime = 0; // 用于检测“双击 Tab 切换控制”
let ignoredVessels = new Set(); // 手动忽略的载荷/飞行器 uid
let parkedRocket = null; // 从当前火箭切换到在轨载荷时，临时保存火箭状态
let globalMap = false;
let statsPageTab = "spacecraft";
let particles = [];
let fxParticles = [];
let fxCtx = null;
let lastMouse = { x: 0, y: 0, time: 0 };
let mouseTrail = [];
let msgTimer = 0;
let trajectoryPoints = [];

// ===== 成就与记录 =====
const ACHIEVEMENTS = [
  // 核心任务线
  { id:"first_launch", name:"第一次发射", desc:"点击发射按钮", icon:"🚀" },
  { id:"atmo", name:"冲出大气层", desc:"高度达到 70 km", icon:"🌫️" },
  { id:"orbit", name:"进入轨道", desc:"近地点高于 70 km 并形成稳定轨道", icon:"🛰️" },
  { id:"speed", name:"极速飞驰", desc:"速度超过 2.5 km/s", icon:"💨" },
  { id:"high", name:"高空行者", desc:"高度超过 200 km", icon:"⛰️" },
  { id:"escape", name:"逃逸星球", desc:"达到逃逸轨道", icon:"🌌" },
  { id:"moon_flyby", name:"月球飞掠", desc:"距离 Muna 小于 200 km", icon:"🌙" },
  { id:"rcs_user", name:"空间机动", desc:"使用 RCS 平移", icon:"🛸" },
  { id:"fine_user", name:"精细操控", desc:"开启精细操控模式", icon:"🎯" },
  { id:"autopilot_user", name:"自动驾驶", desc:"使用自动入轨辅助", icon:"🛰️" },
  { id:"booster_user", name:"固体助推", desc:"使用并分离固体助推器", icon:"🔥" },
  { id:"three_stage", name:"三级火箭", desc:"启用第三级并发射", icon:"🚀" },
  { id:"satellite_deploy", name:"卫星部署", desc:"在轨道上部署一颗卫星", icon:"🛰️" },
  { id:"crewed_orbit", name:"载人入轨", desc:"载人飞船进入轨道", icon:"👨‍🚀" },
  { id:"muna_landing", name:"登陆 Muna", desc:"在 Muna 表面软着陆", icon:"🌙" },
  { id:"safe_return", name:"安全返航", desc:"从太空软着陆返回母星", icon:"🪂" },
  { id:"minmus_flyby", name:"Minmus 飞掠", desc:"距离 Minmus 小于 150 km", icon:"🟢" },
  { id:"minmus_landing", name:"登陆 Minmus", desc:"在 Minmus 表面软着陆", icon:"🟢" },
  { id:"node_planner", name:"节点规划", desc:"使用机动节点规划", icon:"📌" },
  // 部件与模块使用
  { id:"fairing_user", name:"空气动力学", desc:"使用整流罩发射", icon:"🧊" },
  { id:"legs_user", name:"着陆准备", desc:"携带着陆架", icon:"🦿" },
  { id:"solar_user", name:"能源系统", desc:"携带太阳能板", icon:"☀️" },
  { id:"docking_user", name:"对接准备", desc:"携带对接端口", icon:"🔗" },
  { id:"science_user", name:"科学探测", desc:"携带科学仪器", icon:"🔬" },
  { id:"antenna_user", name:"深空通讯", desc:"携带通讯天线", icon:"📡" },
  { id:"rcs_tank_user", name:"推进剂管理", desc:"携带 RCS 燃料箱", icon:"🧪" },
  { id:"vehicle_satellite", name:"卫星专家", desc:"发射卫星型载具", icon:"🛰️" },
  { id:"vehicle_probe", name:"深空探测器", desc:"发射探测器型载具", icon:"🔭" },
  { id:"vehicle_crew", name:"载人飞船", desc:"发射载人飞船", icon:"👨‍🚀" },
  { id:"vehicle_cargo", name:"货运飞船", desc:"发射货运飞船", icon:"📦" },
  { id:"vehicle_lander", name:"着陆器", desc:"发射着陆器", icon:"🦿" },
  { id:"vehicle_station", name:"空间站模块", desc:"发射空间站模块", icon:"🏗️" },
  { id:"vehicle_relay", name:"中继星", desc:"发射中继星", icon:"📡" },
  { id:"relay_user", name:"中继部署", desc:"部署中继星模块", icon:"📡" },
  { id:"satellite_fleet", name:"卫星星座", desc:"累计部署 3 颗卫星", icon:"🛰️" },
  { id:"fleet_10", name:"太空舰队", desc:"拥有 10 个在轨/地面载荷", icon:"🛰️" },
  { id:"station_3", name:"空间站群", desc:"拥有 3 个空间站模块", icon:"🏗️" },
  { id:"relay_3", name:"中继网络", desc:"拥有 3 颗中继星", icon:"📡" },
  { id:"dock_success", name:"交会对接", desc:"成功完成一次对接", icon:"🔗" },
  { id:"dock_5", name:"对接大师", desc:"累计完成 5 次对接", icon:"🔗" },
  // 累积与杂项
  { id:"designer", name:"火箭设计师", desc:"保存一次火箭设计", icon:"📐" },
  { id:"timewarp", name:"时间旅者", desc:"使用时间加速", icon:"⏩" },
  { id:"flights5", name:"资深指挥官", desc:"累计发射 5 次", icon:"🏅" },
  { id:"master_builder", name:"基建狂魔", desc:"所有建筑升到满级", icon:"🏗️" },
  { id:"data_exporter", name:"数据专家", desc:"导出一次统计数据", icon:"📊" },
  { id:"rich", name:"太空大亨", desc:"资金达到 100,000", icon:"💰" },
  { id:"scientist_1000", name:"首席科学家", desc:"累计科学达到 1,000", icon:"🔬" },
];
const ACH_KEY = "ksp_achievements_v1";
const REC_KEY = "ksp_records_v1";
let achievements = loadAchievements();
let records = loadRecords();

function loadJSON(key, fallback) {
  try {
    const v = localStorage.getItem(key);
    return v ? JSON.parse(v) : fallback;
  } catch (e) {
    return fallback;
  }
}
function saveJSON(key, val) {
  try {
    localStorage.setItem(key, JSON.stringify(val));
  } catch (e) {
    // 忽略隐私模式等无法保存的情况
  }
}
function loadAchievements() {
  return loadJSON(ACH_KEY, {});
}
function loadRecords() {
  return Object.assign(
    { flights:0, bestAltitude:0, bestSpeed:0, bestTime:0, orbits:0, escapes:0, history:[], funds:10000, science:0, reputation:0, satellites:[], rockets:[], docks:0, buildings:{ pad:1, tracking:1, mission:1 } },
    loadJSON(REC_KEY, {})
  );
}
function saveAchievements() { saveJSON(ACH_KEY, achievements); }
function saveRecords() { saveJSON(REC_KEY, records); }

// ===== 显示设置 =====
const SETTINGS_KEY = "ksp_settings_v1";
let settings = loadSettings();
function loadSettings() {
  return Object.assign(
    { showTrajectory: true, showAttitude: true, showVelocity: true, showStars: true, pageZoom: 1, animations: true, theme: "cyber" },
    loadJSON(SETTINGS_KEY, {})
  );
}
function saveSettings() { saveJSON(SETTINGS_KEY, settings); }
function applyPageZoom() {
  try {
    document.body.style.zoom = settings.pageZoom || 1;
  } catch (e) {}
}
function applyTheme() {
  const root = document.documentElement;
  if (!root) return;
  const themes = {
    cyber:   { "--neon-cyan": "#00e5ff", "--neon-blue": "#4d9fff", "--neon-purple": "#b388ff", "--panel-border": "rgba(0,229,255,0.35)" },
    violet:  { "--neon-cyan": "#b388ff", "--neon-blue": "#7c4dff", "--neon-purple": "#e040fb", "--panel-border": "rgba(179,136,255,0.4)" },
    emerald: { "--neon-cyan": "#00ffb3", "--neon-blue": "#00c9a7", "--neon-purple": "#7dffce", "--panel-border": "rgba(0,255,179,0.35)" },
  };
  const t = themes[settings.theme] || themes.cyber;
  for (const k in t) root.style.setProperty(k, t[k]);
}
function toggleSettings() {
  const panel = $("settingsPanel");
  if (!panel) return;
  if (panel.style.display === "block") {
    closePanel("settingsPanel");
  } else {
    $("setTrajectory").checked = settings.showTrajectory;
    $("setAttitude").checked = settings.showAttitude;
    $("setVelocity").checked = settings.showVelocity;
    $("setStars").checked = settings.showStars;
    if ($("setPageZoom")) $("setPageZoom").value = settings.pageZoom || 1;
    if ($("pageZoomV")) $("pageZoomV").textContent = Math.round((settings.pageZoom || 1) * 100) + "%";
    if ($("setAnimations")) $("setAnimations").checked = settings.animations !== false;
    if ($("setTheme")) $("setTheme").value = settings.theme || "cyber";
    openPanel("settingsPanel");
  }
}
function applySettingsFromUI() {
  settings.showTrajectory = $("setTrajectory").checked;
  settings.showAttitude = $("setAttitude").checked;
  settings.showVelocity = $("setVelocity").checked;
  settings.showStars = $("setStars").checked;
  if ($("setPageZoom")) settings.pageZoom = parseFloat($("setPageZoom").value) || 1;
  if ($("pageZoomV")) $("pageZoomV").textContent = Math.round(settings.pageZoom * 100) + "%";
  if ($("setAnimations")) settings.animations = $("setAnimations").checked;
  if ($("setTheme")) settings.theme = $("setTheme").value;
  saveSettings();
  applyPageZoom();
  applyTheme();
}

// ===== 科技树 =====
const TECH_KEY = "ksp_tech_v1";
const TECH_TREE = [
  { id: "boosters", name: "固体推进", desc: "解锁固体助推器", cost: 80 },
  { id: "advRocketry", name: "先进火箭技术", desc: "解锁大型发动机与第三级", cost: 100 },
  { id: "payload", name: "卫星技术", desc: "解锁卫星载荷", cost: 150 },
  { id: "crew", name: "载人航天", desc: "解锁载人任务", cost: 200 },
  { id: "parts", name: "先进部件", desc: "解锁整流罩 / 着陆架 / 太阳能板 / 对接端口", cost: 300 },
];
let unlockedTech = loadTech();
function loadTech() {
  const arr = loadJSON(TECH_KEY, []);
  return Array.isArray(arr) ? arr : [];
}
function saveTech() { saveJSON(TECH_KEY, unlockedTech); }
function hasTech(id) { return unlockedTech.indexOf(id) >= 0; }
function researchTech(id) {
  const tech = TECH_TREE.find(t => t.id === id);
  if (!tech || hasTech(id)) return false;
  if ((records.science || 0) < tech.cost) {
    alert("科学点不足，需要 " + tech.cost + " Science");
    return false;
  }
  records.science -= tech.cost;
  saveRecords();
  unlockedTech.push(id);
  saveTech();
  applyTechToUI();
  renderTech();
  showMsg("🔬 已研究：" + tech.name, 2000);
  return true;
}
function renderTech() {
  const el = $("techContent");
  if (!el) return;
  let html = "<div style='margin-bottom:10px; color:#8fa6c8'>当前科学：<b style='color:#7dff9a'>" + (records.science || 0) + "</b></div>";
  for (const t of TECH_TREE) {
    const done = hasTech(t.id);
    html += "<div style='background:#0d1626; border:1px solid #1d3152; border-radius:8px; padding:10px; margin-bottom:8px'>";
    html += "<div style='font-weight:bold; color:" + (done ? "#7dff9a" : "#ffd27e") + "'>" + (done ? "✅ " : "🔒 ") + t.name + "</div>";
    html += "<div style='color:#aac3e0; font-size:13px'>" + t.desc + "</div>";
    html += "<div style='margin-top:6px'>";
    if (done) {
      html += "<span style='color:#7dff9a'>已解锁</span>";
    } else {
      html += "<button class='launchBtn' style='display:inline-block; width:auto; padding:6px 14px; font-size:13px; margin:0;' onclick='researchTech(\"" + t.id + "\")'>研究（" + t.cost + " Science）</button>";
    }
    html += "</div></div>";
  }
  el.innerHTML = html;
}
function toggleTech() {
  const panel = $("techPanel");
  if (!panel) return;
  if (panel.style.display === "block") {
    closePanel("techPanel");
  } else {
    renderTech();
    openPanel("techPanel");
  }
}
// ===== 建筑升级 =====
const BUILDINGS = [
  { id: "pad", name: "发射台", desc: "提高可发射总质量上限", costs: [0, 5000, 15000], max: 3 },
  { id: "tracking", name: "跟踪站", desc: "增强轨道与卫星追踪能力", costs: [0, 3000, 10000], max: 3 },
  { id: "mission", name: "任务控制", desc: "解锁更多任务与合同", costs: [0, 4000, 12000], max: 3 },
];
function getBuildingLevel(id) {
  const b = (records.buildings || {});
  return b[id] || 1;
}
function upgradeBuilding(id) {
  const def = BUILDINGS.find(b => b.id === id);
  if (!def) return;
  const level = getBuildingLevel(id);
  if (level >= def.max) return;
  const cost = def.costs[level];
  if ((records.funds || 0) < cost) {
    alert("资金不足，需要 " + cost + " Funds");
    return;
  }
  records.funds -= cost;
  records.buildings = records.buildings || {};
  records.buildings[id] = level + 1;
  saveRecords();
  renderBuildings();
  const allMax = BUILDINGS.every(b => getBuildingLevel(b.id) >= b.max);
  if (allMax) unlockAchievement("master_builder");
  showMsg(def.name + " 升级到 Lv." + (level + 1), 2000);
}
function renderBuildings() {
  const el = $("buildingContent");
  if (!el) return;
  let html = "<div style='margin-bottom:10px; color:#8fa6c8'>当前资金：<b style='color:#f5c86e'>" + (records.funds || 0) + "</b> Funds</div>";
  for (const b of BUILDINGS) {
    const level = getBuildingLevel(b.id);
    const maxed = level >= b.max;
    const cost = maxed ? 0 : b.costs[level];
    html += "<div style='background:#0d1626; border:1px solid #1d3152; border-radius:8px; padding:10px; margin-bottom:8px'>";
    html += "<div style='font-weight:bold; color:#ffd27e'>" + b.name + " Lv." + level + (maxed ? " (MAX)" : "") + "</div>";
    html += "<div style='color:#aac3e0; font-size:13px'>" + b.desc + "</div>";
    html += "<div style='margin-top:6px'>";
    if (maxed) {
      html += "<span style='color:#7dff9a'>已满级</span>";
    } else {
      html += "<button class='launchBtn' style='display:inline-block; width:auto; padding:6px 14px; font-size:13px; margin:0;' onclick='upgradeBuilding(\"" + b.id + "\")'>升级（" + cost + " Funds）</button>";
    }
    html += "</div></div>";
  }
  el.innerHTML = html;
}
function toggleBuildings() {
  const panel = $("buildingPanel");
  if (!panel) return;
  if (panel.style.display === "block") {
    closePanel("buildingPanel");
  } else {
    renderBuildings();
    openPanel("buildingPanel");
  }
}

function setTechLock(lockId, unlocked) {
  const el = $(lockId);
  if (el) el.style.display = unlocked ? "none" : "inline";
}

function applyTechToUI() {
  // 大型发动机选项
  const largeOptions = document.querySelectorAll("option[value='large']");
  for (const opt of largeOptions) opt.disabled = !hasTech("advRocketry");
  const techLocks = [
    ["enable3", "lockEnable3", "advRocketry"],
    ["boostersEnabled", "lockBoosters", "boosters"],
    ["payloadEnabled", "lockPayload", "payload"],
    ["crewedEnabled", "lockCrew", "crew"],
    ["fairingEnabled", "lockFairing", "parts"],
    ["legsEnabled", "lockLegs", "parts"],
    ["parachuteEnabled", "lockParachute", "parts"],
    ["solarEnabled", "lockSolar", "parts"],
    ["dockingEnabled", "lockDocking", "parts"],
    ["scienceEnabled", "lockScience", "parts"],
    ["antennaEnabled", "lockAntenna", "parts"],
    ["rcsTankEnabled", "lockRcsTank", "parts"],
  ];
  for (const [checkboxId, lockId, techId] of techLocks) {
    const unlocked = hasTech(techId);
    const cb = $(checkboxId);
    if (cb) cb.disabled = !unlocked;
    setTechLock(lockId, unlocked);
  }

  // 如果当前选中的是未解锁项，自动切到第一个可用项
  ["eng1","eng2","eng3"].forEach(id => {
    const sel = $(id);
    if (!sel) return;
    const opts = Array.from(sel.options);
    const selected = sel.options[sel.selectedIndex];
    if (selected && selected.disabled) {
      const enabled = opts.find(o => !o.disabled);
      if (enabled) sel.value = enabled.value;
    }
  });
  // 未解锁的勾选项强制取消
  if ($("enable3") && $("enable3").disabled) $("enable3").checked = false;
  if ($("boostersEnabled") && $("boostersEnabled").disabled) $("boostersEnabled").checked = false;
  if ($("payloadEnabled") && $("payloadEnabled").disabled) $("payloadEnabled").checked = false;
  if ($("crewedEnabled") && $("crewedEnabled").disabled) $("crewedEnabled").checked = false;
  if ($("fairingEnabled") && $("fairingEnabled").disabled) $("fairingEnabled").checked = false;
  if ($("legsEnabled") && $("legsEnabled").disabled) $("legsEnabled").checked = false;
  if ($("parachuteEnabled") && $("parachuteEnabled").disabled) $("parachuteEnabled").checked = false;
  if ($("solarEnabled") && $("solarEnabled").disabled) $("solarEnabled").checked = false;
  if ($("dockingEnabled") && $("dockingEnabled").disabled) $("dockingEnabled").checked = false;
  if ($("scienceEnabled") && $("scienceEnabled").disabled) $("scienceEnabled").checked = false;
  if ($("antennaEnabled") && $("antennaEnabled").disabled) $("antennaEnabled").checked = false;
  if ($("rcsTankEnabled") && $("rcsTankEnabled").disabled) $("rcsTankEnabled").checked = false;
  updateBuildUI();
}

function saveFlightRecord(r, result) {
  if (!r || r.recorded) return;
  r.recorded = true;
  const rr = Math.hypot(r.x, r.y);
  const alt = Math.max(0, rr - PLANET_R);
  const speed = Math.hypot(r.vx, r.vy) * 1000;
  records.history = records.history || [];
  records.history.unshift({
    time: new Date().toLocaleString(),
    result: result,
    alt: alt,
    speed: speed,
    flightTime: r.time,
    orbit: !!r.orbited,
    escape: !!r.escaped,
  });
  if (records.history.length > 20) records.history.length = 20;
  saveRecords();
}

const DESIGN_KEY = "ksp_design_v1";
function saveDesign() {
  const cfg = getBuildConfig();
  const data = {
    eng1: $("eng1").value,
    tank1: cfg.tank1,
    eng2: $("eng2").value,
    tank2: cfg.tank2,
    enable3: cfg.enable3,
    eng3: $("eng3") ? $("eng3").value : "small",
    tank3: cfg.tank3,
    payloadEnabled: cfg.payloadEnabled,
    crewedEnabled: cfg.crewedEnabled,
    boostersEnabled: cfg.boostersEnabled,
    boosterCount: cfg.boosterCount,
    fairingEnabled: cfg.fairingEnabled,
    legsEnabled: cfg.legsEnabled,
    parachuteEnabled: cfg.parachuteEnabled,
    solarEnabled: cfg.solarEnabled,
    dockingEnabled: cfg.dockingEnabled,
    scienceEnabled: cfg.scienceEnabled,
    antennaEnabled: cfg.antennaEnabled,
    rcsTankEnabled: cfg.rcsTankEnabled,
    vehicleType: cfg.vehicleType,
  };
  saveJSON(DESIGN_KEY, data);
  unlockAchievement("designer");
  showMsg("设计已保存", 1500);
}
function loadDesign() {
  try {
    const data = loadJSON(DESIGN_KEY, null);
    if (!data) {
      alert("还没有保存过的设计");
      return;
    }
    $("eng1").value = data.eng1 != null ? data.eng1 : "large";
    $("tank1").value = data.tank1 != null ? data.tank1 : 3;
    $("eng2").value = data.eng2 != null ? data.eng2 : "small";
    $("tank2").value = data.tank2 != null ? data.tank2 : 2;
    if ($("enable3")) $("enable3").checked = !!data.enable3;
    if ($("eng3")) $("eng3").value = data.eng3 != null ? data.eng3 : "small";
    if ($("tank3")) $("tank3").value = data.tank3 != null ? data.tank3 : 1;
    if ($("payloadEnabled")) $("payloadEnabled").checked = !!data.payloadEnabled;
    if ($("crewedEnabled")) $("crewedEnabled").checked = !!data.crewedEnabled;
    if ($("boostersEnabled")) $("boostersEnabled").checked = !!data.boostersEnabled;
    if ($("boosterCount")) $("boosterCount").value = data.boosterCount || 0;
    if ($("fairingEnabled")) $("fairingEnabled").checked = !!data.fairingEnabled;
    if ($("legsEnabled")) $("legsEnabled").checked = !!data.legsEnabled;
    if ($("parachuteEnabled")) $("parachuteEnabled").checked = !!data.parachuteEnabled;
    if ($("solarEnabled")) $("solarEnabled").checked = !!data.solarEnabled;
    if ($("dockingEnabled")) $("dockingEnabled").checked = !!data.dockingEnabled;
    if ($("scienceEnabled")) $("scienceEnabled").checked = !!data.scienceEnabled;
    if ($("antennaEnabled")) $("antennaEnabled").checked = !!data.antennaEnabled;
    if ($("rcsTankEnabled")) $("rcsTankEnabled").checked = !!data.rcsTankEnabled;
    if ($("vehicleType")) $("vehicleType").value = data.vehicleType || "custom";
    updateBuildUI();
    applyTechToUI();
    showMsg("设计已读取", 1500);
  } catch (e) {
    alert("读取设计失败");
  }
}

// ===== 存档管理 =====
const SAVE_SLOT_PREFIX = "ksp_save_slot_";
const SAVE_SLOT_COUNT = 10;
const AUTO_SAVE_KEY = "ksp_autosave_v1";
let lastAutoSaveMsg = 0;
let currentSlot = null; // 当前正在使用的存档位，null 表示尚未绑定/新建

function defaultRecords() {
  return {
    flights:0, bestAltitude:0, bestSpeed:0, bestTime:0, orbits:0, escapes:0,
    history:[], funds:10000, science:0, reputation:0, satellites:[], rockets:[], docks:0,
    buildings:{ pad:1, tracking:1, mission:1 }
  };
}

function getCurrentDesignData() {
  const cfg = getBuildConfig();
  return {
    eng1: $("eng1").value,
    tank1: cfg.tank1,
    eng2: $("eng2").value,
    tank2: cfg.tank2,
    enable3: cfg.enable3,
    eng3: $("eng3") ? $("eng3").value : "small",
    tank3: cfg.tank3,
    payloadEnabled: cfg.payloadEnabled,
    crewedEnabled: cfg.crewedEnabled,
    boostersEnabled: cfg.boostersEnabled,
    boosterCount: cfg.boosterCount,
    fairingEnabled: cfg.fairingEnabled,
    legsEnabled: cfg.legsEnabled,
    parachuteEnabled: cfg.parachuteEnabled,
    solarEnabled: cfg.solarEnabled,
    dockingEnabled: cfg.dockingEnabled,
    scienceEnabled: cfg.scienceEnabled,
    antennaEnabled: cfg.antennaEnabled,
    rcsTankEnabled: cfg.rcsTankEnabled,
    vehicleType: cfg.vehicleType,
  };
}

function applyDesignData(d) {
  if (!d) return;
  $("eng1").value = d.eng1 != null ? d.eng1 : "large";
  $("tank1").value = d.tank1 != null ? d.tank1 : 3;
  $("eng2").value = d.eng2 != null ? d.eng2 : "small";
  $("tank2").value = d.tank2 != null ? d.tank2 : 2;
  if ($("enable3")) $("enable3").checked = !!d.enable3;
  if ($("eng3")) $("eng3").value = d.eng3 != null ? d.eng3 : "small";
  if ($("tank3")) $("tank3").value = d.tank3 != null ? d.tank3 : 1;
  if ($("payloadEnabled")) $("payloadEnabled").checked = !!d.payloadEnabled;
  if ($("crewedEnabled")) $("crewedEnabled").checked = !!d.crewedEnabled;
  if ($("boostersEnabled")) $("boostersEnabled").checked = !!d.boostersEnabled;
  if ($("boosterCount")) $("boosterCount").value = d.boosterCount != null ? d.boosterCount : 0;
  if ($("fairingEnabled")) $("fairingEnabled").checked = !!d.fairingEnabled;
  if ($("legsEnabled")) $("legsEnabled").checked = !!d.legsEnabled;
  if ($("parachuteEnabled")) $("parachuteEnabled").checked = !!d.parachuteEnabled;
  if ($("solarEnabled")) $("solarEnabled").checked = !!d.solarEnabled;
  if ($("dockingEnabled")) $("dockingEnabled").checked = !!d.dockingEnabled;
  if ($("scienceEnabled")) $("scienceEnabled").checked = !!d.scienceEnabled;
  if ($("antennaEnabled")) $("antennaEnabled").checked = !!d.antennaEnabled;
  if ($("rcsTankEnabled")) $("rcsTankEnabled").checked = !!d.rcsTankEnabled;
  if ($("vehicleType")) $("vehicleType").value = d.vehicleType || "custom";
  updateBuildUI();
  if (typeof applyTechToUI === "function") applyTechToUI();
}

function saveGameToSlot(slot) {
  saveActiveSatellite();
  const data = {
    version: 1,
    time: new Date().toISOString(),
    records: records,
    achievements: achievements,
    settings: settings,
    mission: (typeof window.getMissionState === "function") ? window.getMissionState() : null,
    design: getCurrentDesignData(),
    tech: unlockedTech,
    activeRocket: (rocket && !rocket.__isSatellite) ? rocket : null,
    moonAngle: moonAngle,
    minmusAngle: minmusAngle,
    dunaAngle: dunaAngle,
    homeRot: homeRot,
    moonRot: moonRot,
    minmusRot: minmusRot,
    dunaRot: dunaRot,
  };
  saveJSON(SAVE_SLOT_PREFIX + slot, data);
  currentSlot = slot;
  renderSaveSlots();
  showMsg("已保存到存档位 " + slot, 1500);
}

function loadGameFromSlot(slot) {
  const data = loadJSON(SAVE_SLOT_PREFIX + slot, null);
  if (!data) {
    alert("这个存档位是空的");
    return;
  }
  records = Object.assign(
    { flights:0, bestAltitude:0, bestSpeed:0, bestTime:0, orbits:0, escapes:0, history:[], funds:10000, science:0, reputation:0, satellites:[], rockets:[], docks:0, buildings:{ pad:1, tracking:1, mission:1 } },
    data.records || {}
  );
  moonAngle = data.moonAngle != null ? data.moonAngle : 1.0;
  minmusAngle = data.minmusAngle != null ? data.minmusAngle : 2.0;
  dunaAngle = data.dunaAngle != null ? data.dunaAngle : 0.8;
  homeRot = data.homeRot != null ? data.homeRot : 0;
  moonRot = data.moonRot != null ? data.moonRot : 0;
  minmusRot = data.minmusRot != null ? data.minmusRot : 0;
  dunaRot = data.dunaRot != null ? data.dunaRot : 0;
  rocket = data.activeRocket || null;
  achievements = data.achievements || {};
  settings = Object.assign(
    { showTrajectory: true, showAttitude: true, showVelocity: true, showStars: true },
    data.settings || {}
  );
  unlockedTech = Array.isArray(data.tech) ? data.tech.slice() : [];
  saveTech();
  if (typeof window.setMissionState === "function") {
    window.setMissionState(data.mission || { current: 0, completed: [] });
  }
  applyDesignData(data.design);
  applyTechToUI();
  saveRecords();
  saveAchievements();
  saveSettings();
  applyPageZoom();
  applyTheme();
  currentSlot = slot;
  if (rocket && !rocket.__isSatellite && !rocket.__released && !rocket.__docked) {
    const rockets = getRockets();
    if (rockets.indexOf(rocket) < 0) rockets.push(rocket);
    rocket = null;
  }
  saveRecords();
  timeWarp = 1;
  paused = false;
  mapView = false;
  globalMap = false;
  rcsOn = false;
  fineMode = false;
  showNode = false;
  autoPilot = false;
  sasMode = 0;
  vesselIndex = 0;
  particles = [];
  renderSaveSlots();
  enterBuildView();
  showMsg("已从存档位 " + slot + " 加载", 1800);
}

function autoSave(silent) {
  saveActiveSatellite();
  const data = {
    version: 1,
    time: new Date().toISOString(),
    records: records,
    achievements: achievements,
    settings: settings,
    mission: (typeof window.getMissionState === "function") ? window.getMissionState() : null,
    design: getCurrentDesignData(),
    tech: unlockedTech,
    activeRocket: (rocket && !rocket.__isSatellite) ? rocket : null,
    moonAngle: moonAngle,
    minmusAngle: minmusAngle,
    dunaAngle: dunaAngle,
    auto: true,
  };
  saveJSON(AUTO_SAVE_KEY, data);
  const now = performance.now();
  if (!silent && now - lastAutoSaveMsg > 5000) {
    lastAutoSaveMsg = now;
    const toast = $("autoSaveToast");
    if (toast) {
      toast.textContent = "🔄 已自动保存";
      toast.classList.add("show");
      clearTimeout(autoSave._t);
      autoSave._t = setTimeout(() => toast.classList.remove("show"), 1200);
    }
  }
}

function loadAutoSave() {
  const data = loadJSON(AUTO_SAVE_KEY, null);
  if (!data) {
    alert("没有找到自动存档");
    return;
  }
  records = Object.assign(
    { flights:0, bestAltitude:0, bestSpeed:0, bestTime:0, orbits:0, escapes:0, history:[], funds:10000, science:0, reputation:0, satellites:[], rockets:[], docks:0, buildings:{ pad:1, tracking:1, mission:1 } },
    data.records || {}
  );
  moonAngle = data.moonAngle != null ? data.moonAngle : 1.0;
  minmusAngle = data.minmusAngle != null ? data.minmusAngle : 2.0;
  dunaAngle = data.dunaAngle != null ? data.dunaAngle : 0.8;
  homeRot = data.homeRot != null ? data.homeRot : 0;
  moonRot = data.moonRot != null ? data.moonRot : 0;
  minmusRot = data.minmusRot != null ? data.minmusRot : 0;
  dunaRot = data.dunaRot != null ? data.dunaRot : 0;
  rocket = data.activeRocket || null;
  achievements = data.achievements || {};
  settings = Object.assign(
    { showTrajectory: true, showAttitude: true, showVelocity: true, showStars: true, pageZoom: 1, animations: true, theme: "cyber" },
    data.settings || {}
  );
  unlockedTech = Array.isArray(data.tech) ? data.tech.slice() : [];
  saveTech();
  if (typeof window.setMissionState === "function") {
    window.setMissionState(data.mission || { current: 0, completed: [] });
  }
  applyDesignData(data.design);
  applyTechToUI();
  saveRecords();
  saveAchievements();
  saveSettings();
  applyPageZoom();
  applyTheme();
  currentSlot = "auto";
  if (rocket && !rocket.__isSatellite && !rocket.__released && !rocket.__docked) {
    const rockets = getRockets();
    if (rockets.indexOf(rocket) < 0) rockets.push(rocket);
    rocket = null;
  }
  saveRecords();
  timeWarp = 1;
  paused = false;
  mapView = false;
  globalMap = false;
  rcsOn = false;
  fineMode = false;
  showNode = false;
  autoPilot = false;
  sasMode = 0;
  vesselIndex = 0;
  particles = [];
  renderSaveSlots();
  enterBuildView();
  showMsg("已从自动存档恢复", 1800);
}

function enterOrbitView() {
  const entry = $("entryScreen");
  if (entry) entry.style.display = "none";
  const savePanel = $("savePanel");
  if (savePanel) savePanel.style.display = "none";
  buildPanel.style.display = "none";
  hud.style.display = "block";
  help.style.display = "block";
  resetBtn.style.display = "block";
  state = "flight";
  if (!rocket) {
    const selectable = getSelectableVesselEntries();
    if (selectable.length > 0) {
      const all = getAllVesselEntries();
      switchVessel(all.findIndex(e => e.data === selectable[0].data));
    }
  }
}

function enterBuildView() {
  const entry = $("entryScreen");
  if (entry) entry.style.display = "none";
  const savePanel = $("savePanel");
  if (savePanel) savePanel.style.display = "none";
  buildPanel.style.display = "flex";
  hud.style.display = "none";
  help.style.display = "none";
  resetBtn.style.display = "none";
  state = "build";
}

function isNearLaunchPad(obj) {
  if (!obj) return false;
  return Math.hypot(obj.x - 0, obj.y - PLANET_R) < 15;
}

function isOnLaunchPad(obj) {
  if (!obj) return false;
  return Math.abs(obj.x) < 1 && Math.abs(obj.y - PLANET_R) < 1 && Math.hypot(obj.vx || 0, obj.vy || 0) < 0.01;
}

function canSwitchToBuild() {
  const blocked = (obj) => isNearLaunchPad(obj) && !isOnLaunchPad(obj);
  if (rocket && blocked(rocket)) return false;
  for (const r of getRockets()) {
    if (blocked(r)) return false;
  }
  for (const s of getSatellites()) {
    if (blocked(s)) return false;
  }
  return true;
}

function switchToBuildView() {
  if (state === "build") return false;
  if (!canSwitchToBuild()) {
    showMsg("发射台附近有火箭，无法返回建造", 1800);
    return false;
  }
  saveControlStateToVessel(rocket);
  saveActiveSatellite();
  if (rocket && !rocket.__isSatellite && !rocket.crashed && !rocket.__docked && !rocket.__released) {
    parkActiveRocket();
  }
  saveRecords();
  state = "build";
  rocket = null;
  timeWarp = 1;
  paused = false;
  mapView = false;
  globalMap = false;
  rcsOn = false;
  fineMode = false;
  showNode = false;
  autoPilot = false;
  vesselIndex = 0;
  particles = [];
  buildPanel.style.display = "flex";
  hud.style.display = "none";
  help.style.display = "none";
  resetBtn.style.display = "none";
  msgBox.style.display = "none";
  $("vesselListPanel").style.display = "none";
  updateBuildUI();
  return true;
}

function switchToOrbitView() {
  if (state !== "build") return false;
  state = "flight";
  buildPanel.style.display = "none";
  hud.style.display = "block";
  help.style.display = "block";
  resetBtn.style.display = "block";
  $("vesselListPanel").style.display = "none";
  if (!rocket) {
    const selectable = getSelectableVesselEntries();
    if (selectable.length > 0) {
      const all = getAllVesselEntries();
      switchVessel(all.findIndex(e => e.data === selectable[0].data));
    }
  }
  return true;
}

function newGame() {
  records = defaultRecords();
  achievements = {};
  unlockedTech = [];
  saveRecords();
  saveAchievements();
  saveTech();
  if (typeof window.setMissionState === "function") {
    window.setMissionState({ current: 0, completed: [] });
  }
  currentSlot = null;
  parkedRocket = null;
  rocket = null;
  state = "build";
  timeWarp = 1;
  paused = false;
  mapView = false;
  zoomLevel = 1;
  rcsOn = false;
  fineMode = false;
  showNode = false;
  targetBody = "Muna";
  autoPilot = false;
  vesselIndex = 0;
  globalMap = false;
  particles = [];
  applyTechToUI();
  applyPageZoom();
  applyTheme();
  updateBuildUI();
  enterBuildView();
  if (typeof window.dispatchEvent === "function") window.dispatchEvent(new Event("gameEntered"));
  showMsg("已新建游戏，开始你的太空计划！", 2200);
}

function deleteSaveSlot(slot) {
  if (!confirm("确定删除存档位 " + slot + " 吗？此操作不可恢复。")) return;
  try {
    localStorage.removeItem(SAVE_SLOT_PREFIX + slot);
  } catch (e) {}
  if (currentSlot === slot) currentSlot = null;
  renderSaveSlots();
  showMsg("已删除存档位 " + slot, 1200);
}

function openSavePanel(fromStart) {
  const panel = $("savePanel");
  if (!panel) return;
  panel.style.zIndex = fromStart ? 60 : 25;
  renderSaveSlots();
  openPanel("savePanel");
}

function renderSaveSlots() {
  const el = $("saveSlots");
  if (!el) return;
  const entryScreen = $("entryScreen");
  const isStartSelect = entryScreen && entryScreen.style.display !== "none";
  let html = "";
  // 顶部操作区：新建游戏 / 关闭页面（各占一半宽度）
  html += "<div style='display:flex; gap:8px; margin-bottom:8px'>";
  html += "<button class='launchBtn' style='flex:1; font-size:14px; padding:8px; margin:0; background:#1d3f5e;' onclick='newGame()'>新建游戏</button>";
  html += "<button class='launchBtn' style='flex:1; font-size:14px; padding:8px; margin:0; background:#7f3f3f;' onclick='closePanel(\"savePanel\")'>关闭页面</button>";
  html += "</div>";
  html += "<div style='color:#8fa6c8; font-size:12px; text-align:center; margin-bottom:10px'>当前存档：" + (currentSlot === "auto" ? "自动存档" : (currentSlot ? "存档位 " + currentSlot : "未绑定 / 新建")) + "</div>";

  // 自动存档
  const autoData = loadJSON(AUTO_SAVE_KEY, null);
  html += "<div style='background:#0d1626; border:1px solid #00e5ff; border-radius:8px; padding:10px; margin-bottom:8px'>";
  html += "<div style='font-weight:bold; color:#00e5ff'>🔄 自动存档</div>";
  if (autoData && autoData.time) {
    html += "<div style='color:#8fa6c8; font-size:12px'>" + new Date(autoData.time).toLocaleString() + " | 发射 " + ((autoData.records||{}).flights||0) + " 次</div>";
    html += "<div style='margin-top:6px'><button class='launchBtn' style='font-size:13px;padding:6px 14px;margin:0;' onclick='loadAutoSave()'>读取自动存档</button></div>";
  } else {
    html += "<div style='color:#8fa6c8; font-size:12px'>暂无自动存档</div>";
  }
  html += "</div>";

  for (let i = 1; i <= SAVE_SLOT_COUNT; i++) {
    const data = loadJSON(SAVE_SLOT_PREFIX + i, null);
    const occupied = !!data;
    const time = data && data.time ? new Date(data.time).toLocaleString() : "空";
    const flights = data && data.records ? (data.records.flights || 0) : 0;
    const funds = data && data.records ? (data.records.funds || 0) : 0;
    const science = data && data.records ? (data.records.science || 0) : 0;
    const sats = data && data.records && data.records.satellites ? data.records.satellites.length : 0;
    const rockets = data && data.records && data.records.rockets ? data.records.rockets.length : 0;
    const historyCount = data && data.records && data.records.history ? data.records.history.length : 0;
    const isCurrent = currentSlot === i;
    const borderColor = isCurrent ? "#00e5ff" : (occupied ? "#2d4a75" : "#1d3152");
    html += "<div style='background:#0d1626; border:1px solid " + borderColor + "; border-radius:8px; padding:10px; margin-bottom:8px; box-shadow:" + (isCurrent ? "0 0 12px rgba(0,229,255,0.15)" : "none") + "'>";
    html += "<div style='display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap'>";
    html += "<div style='font-weight:bold; color:" + (occupied ? "#ffd27e" : "#8fa6c8") + "'>存档位 " + i + " " + (occupied ? "" : "⬜") + "</div>";
    html += "<div style='color:#8fa6c8; font-size:12px'>" + (occupied ? "有存档" : "空存档") + (isCurrent ? " · 当前" : "") + "</div>";
    html += "</div>";
    if (occupied) {
      html += "<div style='color:#8fa6c8; font-size:12px; margin-top:4px'>" + time + " | 发射 " + flights + " 次 | 历史 " + historyCount + " 条 | 💰 " + funds + " | 🔬 " + science + " | " + sats + " | " + rockets + "</div>";
    } else {
      html += "<div style='color:#8fa6c8; font-size:12px; margin-top:4px'>空存档位，可保存当前进度到这里</div>";
    }
    html += "<div style='margin-top:6px; display:flex; gap:8px; flex-wrap:wrap'>";
    html += "<button class='launchBtn' style='flex:1; font-size:14px; padding:8px; margin:0; background:#2e7d5b;' onclick='loadGameFromSlot(" + i + ")'" + (occupied ? "" : " disabled") + ">读取</button>";
    html += "<button class='launchBtn' style='flex:1; font-size:14px; padding:8px; margin:0;' onclick='saveGameToSlot(" + i + ")'" + (isStartSelect ? " disabled title='请先新建或读取存档'" : "") + ">" + (isStartSelect ? "先新建/读取" : "保存到此处") + "</button>";
    if (occupied) {
      html += "<button class='launchBtn' style='flex:1; font-size:14px; padding:8px; margin:0; background:#7f3f3f;' onclick='deleteSaveSlot(" + i + ")'>删除</button>";
    }
    html += "</div></div>";
  }
  el.innerHTML = html;
}

function toggleSavePanel() {
  const panel = $("savePanel");
  if (!panel) return;
  if (panel.style.display === "block") {
    closePanel("savePanel");
  } else {
    openSavePanel(false);
  }
}

// ===== 在轨飞行器列表 =====
function renderVesselList() {
  const el = $("vesselListContent");
  if (!el) return;
  const all = getAllVesselEntries();
  const selectable = all.filter(e => !isVesselIgnored(e));
  if (all.length === 0) {
    el.innerHTML = "<div style='color:#8fa6c8'>当前没有在轨飞行器</div>";
    return;
  }
  let html = "";
  for (let i = 0; i < all.length; i++) {
    const e = all[i];
    if (!e.data) continue;
    const uid = e.data.uid;
    const ignored = isVesselIgnored(e);
    const num = ignored ? null : (selectable.indexOf(e) + 1);
    const isCurrent = rocket && e.data.uid === rocket.uid;
    const typeName = (e.kind === "activeRocket" || e.kind === "rocket") ? "火箭" : "载荷";
    html += "<div style='display:flex; align-items:center; gap:8px; padding:8px; border-bottom:1px solid #1d3152; opacity:" + (ignored ? 0.55 : 1) + "'>";
    html += "<div style='width:28px; text-align:center; font-weight:bold; color:" + (isCurrent ? "#ffd27e" : "#8fa6c8") + "'>" + (num ? num : "·") + "</div>";
    html += "<div style='flex:1; min-width:0'>";
    html += "<div style='color:" + (isCurrent ? "#ffd27e" : "#e6f7ff") + "; font-weight:bold; font-size:13px;'>" + (e.data.name || "未命名") + (isCurrent ? " ◀ 当前" : "") + "</div>";
    html += "<div style='color:#8fa6c8; font-size:11px;'>" + typeName + (ignored ? " · 已忽略" : "") + "</div>";
    html += "</div>";
    html += "<button class='mini-btn' style='flex:0 0 auto; font-size:12px; padding:4px 8px;' onclick='toggleIgnoreVessel(\"" + uid + "\")'>" + (ignored ? "✅ 恢复" : "忽略") + "</button>";
    html += "</div>";
  }
  el.innerHTML = html;
}

function toggleVesselList() {
  const panel = $("vesselListPanel");
  if (!panel) return;
  if (panel.style.display === "block") {
    closePanel("vesselListPanel");
  } else {
    renderVesselList();
    openPanel("vesselListPanel");
  }
}

function toggleIgnoreVessel(uid) {
  if (!uid) return;
  const all = getAllVesselEntries();
  const entry = all.find(e => e.data && e.data.uid === uid);
  const d = entry ? entry.data : null;
  if (ignoredVessels.has(uid)) {
    ignoredVessels.delete(uid);
    if (d) d._userUnignored = true;
  } else {
    ignoredVessels.add(uid);
    if (d) d._userUnignored = false;
  }
  renderVesselList();
}

function switchToVesselByNumber(n) {
  const selectable = getSelectableVesselEntries();
  if (n < 1 || n > selectable.length) {
    showMsg("没有对应的在轨飞行器", 1000);
    return;
  }
  const all = getAllVesselEntries();
  const target = selectable[n - 1];
  const idx = target ? all.findIndex(e => e.data === target.data) : -1;
  switchVessel(idx);
}

// ===== 数据统计中心 =====
function openStatsPage() {
  renderStatsPage();
  openPanel("statsPagePanel");
}
function closeStatsPage() {
  closePanel("statsPagePanel");
}
function renderStatsPage() {
  const el = $("statsPageContent");
  if (!el) return;
  let html = "";
  if (statsPageTab === "spacecraft") {
    html += "<h3 style='margin-bottom:8px'>航天器数据</h3>";
    if (rocket) {
      const rr = Math.hypot(rocket.x, rocket.y);
      const alt = Math.max(0, rr - PLANET_R);
      const spd = Math.hypot(rocket.vx, rocket.vy);
      const orb = orbitalElements(rocket);
      html += "<div style='background:#0d1626; border:1px solid #1d3152; border-radius:8px; padding:10px; margin-bottom:8px'>";
      html += "<div>当前火箭：<b>" + (VEHICLE_TYPES[rocket.vehicleType] || VEHICLE_TYPES.custom).name + "</b></div>";
      html += "<div>高度：<b>" + alt.toFixed(1) + " km</b></div>";
      html += "<div>速度：<b>" + (spd*1000).toFixed(0) + " m/s</b></div>";
      html += "<div>质量：<b>" + rocketMass(rocket).toFixed(2) + " t</b></div>";
      html += "<div>轨道：Pe " + (orb.periapsis != null ? formatKm(orb.periapsis) : "∞") + " / Ap " + (orb.apoapsis != null ? formatKm(orb.apoapsis) : "∞") + "</div>";
      html += "</div>";
    } else {
      html += "<div style='color:#8fa6c8'>当前没有进行中的火箭</div>";
    }
    const sats = getSatellites();
    html += "<div style='margin-top:8px'><b>在轨/地面载荷：" + sats.length + "</b></div>";
    for (let i=0;i<sats.length;i++) {
      const sat = sats[i];
      const dist = rocket ? Math.hypot(rocket.x - sat.x, rocket.y - sat.y).toFixed(0) : "-";
      html += "<div style='border-bottom:1px solid #1d3152; padding:6px 0'>"
        + (i+1) + ". " + (sat.name || "载荷")
        + " | 类型:" + (sat.type || "satellite")
        + " | 燃料:" + (sat.fuel != null ? sat.fuel.toFixed(2) : "-") + "t"
        + " | 对接:" + (sat.docking ? "是" : "否")
        + " | 中继:" + (sat.relay ? "是" : "否")
        + " | 科学:" + (sat.science ? "是" : "否")
        + " | 距火箭:" + dist + " km"
        + "</div>";
    }
  } else if (statsPageTab === "save") {
    html += "<h3 style='margin-bottom:8px'>当前存档统计</h3>";
    html += "<div style='background:#0d1626; border:1px solid #1d3152; border-radius:8px; padding:10px; margin-bottom:8px'>";
    html += "<div>发射次数：<b>" + records.flights + "</b></div>";
    html += "<div>最高高度：<b>" + records.bestAltitude.toFixed(1) + " km</b></div>";
    html += "<div>最高速度：<b>" + Math.round(records.bestSpeed) + " m/s</b></div>";
    html += "<div>入轨次数：<b>" + records.orbits + "</b></div>";
    html += "<div>逃逸次数：<b>" + records.escapes + "</b></div>";
    html += "<div>对接次数：<b>" + (records.docks || 0) + "</b></div>";
    html += "<div>在轨载荷：<b>" + getSatellites().length + "</b></div>";
    html += "<div>资金 / 科学 / 声望：<b>" + Math.round(records.funds||0) + " / " + Math.round(records.science||0) + " / " + Math.round(records.reputation||0) + "</b></div>";
    html += "</div>";
    html += "<h3 style='margin:10px 0 8px'>最近飞行记录</h3>";
    const history = records.history || [];
    for (const h of history.slice(0, 10)) {
      html += "<div style='font-size:12px; border-bottom:1px solid #1d3152; padding:4px 0'>" + h.time + " — " + h.result + " | 高 " + h.alt.toFixed(1) + " km | 速 " + Math.round(h.speed) + " m/s</div>";
    }
  } else {
    html += "<h3 style='margin-bottom:8px'>所有存档统计</h3>";
    html += "<div style='display:grid; grid-template-columns:repeat(auto-fit,minmax(240px,1fr)); gap:10px'>";
    for (let i=1;i<=SAVE_SLOT_COUNT;i++) {
      const data = loadJSON(SAVE_SLOT_PREFIX + i, null);
      if (!data || !data.records) {
        html += "<div style='background:#0d1626; border:1px solid #1d3152; border-radius:8px; padding:10px'>存档 " + i + "：空</div>";
        continue;
      }
      const r = data.records;
      html += "<div style='background:#0d1626; border:1px solid #1d3152; border-radius:8px; padding:10px'>";
      html += "<div style='font-weight:bold; color:#ffd27e'>存档 " + i + "</div>";
      html += "<div>发射：" + (r.flights||0) + " 次</div>";
      html += "<div>入轨：" + (r.orbits||0) + " 次</div>";
      html += "<div>载荷：" + ((r.satellites||[]).length) + " 个</div>";
      html += "<div>资金：" + Math.round(r.funds||0) + "</div>";
      html += "<div>科学：" + Math.round(r.science||0) + "</div>";
      html += "<div>建筑：Lv." + ((r.buildings||{}).pad||1) + "/" + ((r.buildings||{}).tracking||1) + "/" + ((r.buildings||{}).mission||1) + "</div>";
      html += "</div>";
    }
    html += "</div>";
  }
  el.innerHTML = html;
}
function exportStatsJSON() {
  const data = {
    tab: statsPageTab,
    records: records,
    achievements: achievements,
    settings: settings,
    unlockedTech: unlockedTech,
    satellites: records.satellites || [],
    saveSlots: (function(){
      const slots = {};
      for (let i=1;i<=SAVE_SLOT_COUNT;i++) slots[i] = loadJSON(SAVE_SLOT_PREFIX + i, null);
      return slots;
    })(),
  };
  downloadFile("ksp_stats.json", JSON.stringify(data, null, 2), "application/json");
  unlockAchievement("data_exporter");
}
function exportStatsCSV() {
  let rows = [];
  if (statsPageTab === "spacecraft") {
    rows.push(["名称","类型","对接","中继","科学"]);
    for (const sat of (records.satellites || [])) {
      rows.push([sat.name || "载荷", sat.type || "satellite", sat.docking ? "是":"否", sat.relay ? "是":"否", sat.science ? "是":"否"]);
    }
  } else if (statsPageTab === "save") {
    rows.push(["指标","数值"]);
    rows.push(["发射次数", records.flights]);
    rows.push(["最高高度", records.bestAltitude]);
    rows.push(["最高速度", records.bestSpeed]);
    rows.push(["入轨次数", records.orbits]);
    rows.push(["逃逸次数", records.escapes]);
    rows.push(["对接次数", records.docks || 0]);
    rows.push(["在轨载荷", (records.satellites || []).length]);
    rows.push(["资金", records.funds || 0]);
    rows.push(["科学", records.science || 0]);
    rows.push(["声望", records.reputation || 0]);
  } else {
    rows.push(["存档","发射","入轨","载荷","资金","科学"]);
    for (let i=1;i<=SAVE_SLOT_COUNT;i++) {
      const data = loadJSON(SAVE_SLOT_PREFIX + i, null);
      const r = data && data.records ? data.records : {};
      rows.push([i, r.flights||0, r.orbits||0, (r.satellites||[]).length, r.funds||0, r.science||0]);
    }
  }
  const csv = rows.map(r => r.map(c => '"' + String(c).replace(/"/g, '""') + '"').join(",")).join("\n");
  downloadFile("ksp_stats.csv", csv, "text/csv");
  unlockAchievement("data_exporter");
}
function downloadFile(name, content, type) {
  try {
    const blob = new Blob([content], { type: type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch (e) {
    alert("导出失败：" + e.message);
  }
}

function checkFleetAchievements() {
  const sats = getSatellites();
  if (sats.length >= 10) unlockAchievement("fleet_10");
  const stations = sats.filter(s => s.type === "station" || (typeof s.name === "string" && s.name.indexOf("空间站") >= 0)).length;
  if (stations >= 3) unlockAchievement("station_3");
  const relays = sats.filter(s => s.relay).length;
  if (relays >= 3) unlockAchievement("relay_3");
}

function unlockAchievement(id) {
  if (achievements[id]) return false;
  const def = ACHIEVEMENTS.find(a => a.id === id);
  achievements[id] = true;
  saveAchievements();
  if (def) showMsg("成就解锁：" + def.name + " " + def.icon, 3200);
  return true;
}

function toggleStats() {
  const panel = $("statsPanel");
  if (panel.style.display === "block") {
    closePanel("statsPanel");
  } else {
    renderStats();
    openPanel("statsPanel");
  }
}

function renderStats() {
  let html = "<div style='margin-bottom:12px'>";
  html += "<h3 style='margin-bottom:6px'>飞行记录</h3>";
  html += "<div>累计发射：<b>" + records.flights + "</b> 次</div>";
  html += "<div>最高高度：<b>" + records.bestAltitude.toFixed(1) + "</b> km</div>";
  html += "<div>最高速度：<b>" + Math.round(records.bestSpeed) + "</b> m/s</div>";
  html += "<div>最长飞行：<b>" + records.bestTime.toFixed(1) + "</b> s</div>";
  html += "<div>入轨次数：<b>" + records.orbits + "</b> 次</div>";
  html += "<div>逃逸次数：<b>" + records.escapes + "</b> 次</div>";
  const satList = getSatellites();
  const stationCount = satList.filter(s => s.type === "station" || (typeof s.name === "string" && s.name.indexOf("空间站") >= 0)).length;
  const relayCount = satList.filter(s => s.relay).length;
  html += "<div>在轨载荷：<b>" + satList.length + "</b> 个（空间站 " + stationCount + " / 中继 " + relayCount + "）</div>";
  html += "<div>对接次数：<b>" + (records.docks || 0) + "</b> 次</div>";
  const bd = records.buildings || {};
  html += "<div>建筑等级：发射台 Lv." + (bd.pad||1) + " / 跟踪站 Lv." + (bd.tracking||1) + " / 任务控制 Lv." + (bd.mission||1) + "</div>";
  html += "<div>资金：<b>" + (records.funds || 0) + "</b>  Funds</div>";
  html += "<div>科学：<b>" + (records.science || 0) + "</b>  Science</div>";
  html += "<div>声望：<b>" + (records.reputation || 0) + "</b>  Rep</div>";
  html += "</div>";
  html += "<h3 style='margin:10px 0 6px'>最近飞行记录</h3>";
  const history = records.history || [];
  if (history.length === 0) {
    html += "<div style='color:#8fa6c8'>还没有飞行记录</div>";
  } else {
    for (const h of history) {
      html += "<div style='font-size:12px; border-bottom:1px solid #1d3152; padding:4px 0'>"
        + h.time + " — " + h.result
        + " | 高 " + h.alt.toFixed(1) + " km"
        + " | 速 " + Math.round(h.speed) + " m/s"
        + " | 时 " + h.flightTime.toFixed(1) + "s"
        + (h.orbit ? " | 入轨" : "") + (h.escape ? " | 逃逸" : "")
        + "</div>";
    }
  }
  html += "</div>";
  html += "<h3 style='margin-bottom:6px'>成就</h3>";
  for (const a of ACHIEVEMENTS) {
    const unlocked = !!achievements[a.id];
    html += "<div style='opacity:" + (unlocked ? 1 : 0.55) + "; margin:5px 0'>"
      + (unlocked ? "✅" : "🔒") + " " + a.icon + " " + a.name
      + " <span style='color:#8fa6c8'>— " + a.desc + "</span></div>";
  }
  $("statsContent").innerHTML = html;
}

// ===== DOM =====
const $ = id => document.getElementById(id);
const buildPanel = $("buildPanel");
const hud = $("hud");
const help = $("help");
const resetBtn = $("resetBtn");
const msgBox = $("msg");

function openPanel(id) {
  const el = $(id);
  if (!el) return;
  if (settings.animations !== false) {
    el.classList.remove("panel-anim");
    void el.offsetWidth;
    el.classList.add("panel-anim");
  }
  el.style.display = "block";
}
function closePanel(id) {
  const el = $(id);
  if (el) el.style.display = "none";
}

function setupCanvas() {
  canvas = $("cv");
  ctx = canvas.getContext("2d");
  resize();
  buildStarCanvas();
  window.addEventListener("resize", () => { resize(); buildStarCanvas(); });
}
function resize() {
  W = canvas.width = window.innerWidth;
  H = canvas.height = window.innerHeight;
}
function mulberry32(a) {
  return function() {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

function buildStarCanvas() {
  if (!W || !H) return;
  starCanvas = document.createElement("canvas");
  starCanvas.width = W;
  starCanvas.height = H;
  const sctx = starCanvas.getContext("2d");
  const rand = mulberry32(20240817);

  // 底色
  sctx.fillStyle = "#02040a";
  sctx.fillRect(0, 0, W, H);

  // 银河带：沿对角线分布的多层柔和光带 + 尘埃暗带
  const bandAngle = Math.atan2(H, W);
  const bandLen = Math.hypot(W, H);
  for (let i = 0; i < 60; i++) {
    const along = (i / 60) * bandLen;
    const bx = W/2 + Math.cos(bandAngle) * (along - bandLen/2) + (rand()-0.5) * W * 0.12;
    const by = H/2 + Math.sin(bandAngle) * (along - bandLen/2) + (rand()-0.5) * H * 0.12;
    const br = Math.min(W, H) * (0.03 + rand() * 0.06);
    const g = sctx.createRadialGradient(bx, by, 0, bx, by, br);
    const alpha = 0.02 + rand() * 0.04;
    g.addColorStop(0, "rgba(200,215,255," + alpha.toFixed(3) + ")");
    g.addColorStop(1, "rgba(200,215,255,0)");
    sctx.fillStyle = g;
    sctx.beginPath();
    sctx.arc(bx, by, br, 0, Math.PI*2);
    sctx.fill();
  }
  // 尘埃暗带
  for (let i = 0; i < 25; i++) {
    const along = (i / 25) * bandLen;
    const bx = W/2 + Math.cos(bandAngle) * (along - bandLen/2) + (rand()-0.5) * W * 0.15;
    const by = H/2 + Math.sin(bandAngle) * (along - bandLen/2) + (rand()-0.5) * H * 0.15;
    const br = Math.min(W, H) * (0.02 + rand() * 0.04);
    const g = sctx.createRadialGradient(bx, by, 0, bx, by, br);
    g.addColorStop(0, "rgba(0,0,0,0.35)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    sctx.fillStyle = g;
    sctx.beginPath();
    sctx.arc(bx, by, br, 0, Math.PI*2);
    sctx.fill();
  }

  // 随机星云
  for (let i = 0; i < 8; i++) {
    const nx = rand() * W;
    const ny = rand() * H;
    const nr = Math.min(W, H) * (0.08 + rand() * 0.20);
    const palettes = [
      ["rgba(110,70,190,", "rgba(110,70,190,0)"],
      ["rgba(30,110,190,", "rgba(30,110,190,0)"],
      ["rgba(190,90,140,", "rgba(190,90,140,0)"],
      ["rgba(80,180,160,", "rgba(80,180,160,0)"],
    ];
    const p = palettes[i % palettes.length];
    const g = sctx.createRadialGradient(nx, ny, 0, nx, ny, nr);
    g.addColorStop(0, p[0] + (0.04 + rand()*0.05).toFixed(3) + ")");
    g.addColorStop(1, p[1]);
    sctx.fillStyle = g;
    sctx.beginPath();
    sctx.arc(nx, ny, nr, 0, Math.PI*2);
    sctx.fill();
  }

  // 随机恒星（沿银河更密集）
  const colors = ["#ffffff", "#cfe4ff", "#ffe9c4", "#d9b8ff", "#aee8ff", "#ffd2a1"];
  for (let i = 0; i < 1600; i++) {
    const sx = rand() * W;
    const sy = rand() * H;
    // 到银河中心线的距离（用于密度）
    const px = sx - W/2, py = sy - H/2;
    const proj = px * Math.cos(bandAngle) + py * Math.sin(bandAngle);
    const distToBand = Math.abs(-px * Math.sin(bandAngle) + py * Math.cos(bandAngle));
    const bandWidth = H * 0.14;
    const inBand = distToBand < bandWidth;
    const bright = (inBand ? 0.35 : 0.15) + rand() * 0.65;
    sctx.globalAlpha = Math.min(1, bright);
    sctx.fillStyle = colors[Math.floor(rand() * colors.length)];
    const sz = inBand ? (0.5 + rand() * 2.2) : (0.4 + rand() * 1.4);
    sctx.fillRect(sx, sy, sz, sz);
    // 亮星十字星芒
    if (inBand && rand() < 0.03) {
      sctx.globalAlpha = bright * 0.5;
      sctx.fillRect(sx - 4, sy + sz/2 - 0.5, 9, 1);
      sctx.fillRect(sx + sz/2 - 0.5, sy - 4, 1, 9);
    }
  }

  // 星团
  for (let c = 0; c < 6; c++) {
    const cx = rand() * W;
    const cy = rand() * H;
    const count = 18 + Math.floor(rand() * 20);
    for (let j = 0; j < count; j++) {
      const ang = rand() * Math.PI * 2;
      const dist = rand() * rand() * Math.min(W, H) * 0.04;
      const sx = cx + Math.cos(ang) * dist;
      const sy = cy + Math.sin(ang) * dist;
      sctx.globalAlpha = 0.4 + rand() * 0.6;
      sctx.fillStyle = "#ffffff";
      const sz = 0.4 + rand() * 1.2;
      sctx.fillRect(sx, sy, sz, sz);
    }
  }

  // 深空星系（小椭圆光斑）
  const galaxyColors = ["rgba(220,230,255,", "rgba(255,220,200,", "rgba(180,220,255,", "rgba(230,200,255,", "rgba(200,255,230,"];
  for (let i = 0; i < 5; i++) {
    const gx = rand() * W;
    const gy = rand() * H;
    const gr = Math.min(W, H) * (0.010 + rand() * 0.022);
    const tilt = rand() * Math.PI;
    const gc = galaxyColors[i % galaxyColors.length];
    const glow = sctx.createRadialGradient(gx, gy, 0, gx, gy, gr * 3);
    glow.addColorStop(0, gc + "0.20)");
    glow.addColorStop(1, gc + "0)");
    sctx.fillStyle = glow;
    sctx.beginPath();
    sctx.arc(gx, gy, gr * 3, 0, Math.PI*2);
    sctx.fill();
    sctx.save();
    sctx.translate(gx, gy);
    sctx.rotate(tilt);
    sctx.scale(1, 0.35);
    sctx.fillStyle = gc + "0.6)";
    sctx.beginPath();
    sctx.arc(0, 0, gr, 0, Math.PI*2);
    sctx.fill();
    sctx.restore();
  }

  // 脉冲星：带旋转光束效果的亮星
  for (let i = 0; i < 2; i++) {
    const px = rand() * W;
    const py = rand() * H;
    const pr = Math.min(W, H) * (0.006 + rand() * 0.006);
    const tilt = rand() * Math.PI;
    const glow = sctx.createRadialGradient(px, py, 0, px, py, pr * 5);
    glow.addColorStop(0, "rgba(180,230,255,0.35)");
    glow.addColorStop(1, "rgba(180,230,255,0)");
    sctx.fillStyle = glow;
    sctx.beginPath();
    sctx.arc(px, py, pr * 5, 0, Math.PI*2);
    sctx.fill();
    sctx.save();
    sctx.translate(px, py);
    sctx.rotate(tilt);
    sctx.fillStyle = "rgba(220,245,255,0.9)";
    sctx.fillRect(-pr*3, -0.6, pr*6, 1.2);
    sctx.fillRect(-0.6, -pr*3, 1.2, pr*6);
    sctx.fillStyle = "#ffffff";
    sctx.beginPath();
    sctx.arc(0, 0, pr, 0, Math.PI*2);
    sctx.fill();
    sctx.restore();
  }

  // 黑洞：暗心 + 吸积盘光晕
  for (let i = 0; i < 1; i++) {
    const bx = rand() * W;
    const by = rand() * H;
    const br = Math.min(W, H) * (0.008 + rand() * 0.008);
    const glow = sctx.createRadialGradient(bx, by, 0, bx, by, br * 6);
    glow.addColorStop(0, "rgba(255,200,120,0.30)");
    glow.addColorStop(0.3, "rgba(255,160,80,0.12)");
    glow.addColorStop(1, "rgba(255,160,80,0)");
    sctx.fillStyle = glow;
    sctx.beginPath();
    sctx.arc(bx, by, br * 6, 0, Math.PI*2);
    sctx.fill();
    // 吸积盘
    sctx.strokeStyle = "rgba(255,220,160,0.5)";
    sctx.lineWidth = 1.2;
    sctx.beginPath();
    sctx.ellipse(bx, by, br * 2.4, br * 0.8, 0.4, 0, Math.PI*2);
    sctx.stroke();
    // 事件视界
    sctx.fillStyle = "#000";
    sctx.beginPath();
    sctx.arc(bx, by, br * 0.8, 0, Math.PI*2);
    sctx.fill();
  }

  // 彗星：静态小彗尾
  for (let i = 0; i < 2; i++) {
    const cx = rand() * W;
    const cy = rand() * H;
    const tail = Math.min(W, H) * (0.02 + rand() * 0.03);
    const ang = rand() * Math.PI * 2;
    const tailX = cx - Math.cos(ang) * tail;
    const tailY = cy - Math.sin(ang) * tail;
    const grad = sctx.createLinearGradient(cx, cy, tailX, tailY);
    grad.addColorStop(0, "rgba(200,230,255,0.8)");
    grad.addColorStop(1, "rgba(200,230,255,0)");
    sctx.strokeStyle = grad;
    sctx.lineWidth = 1.2;
    sctx.beginPath();
    sctx.moveTo(cx, cy);
    sctx.lineTo(tailX, tailY);
    sctx.stroke();
    sctx.fillStyle = "#fff";
    sctx.beginPath();
    sctx.arc(cx, cy, 1.5, 0, Math.PI*2);
    sctx.fill();
  }

  sctx.globalAlpha = 1;
}

// ===== 火箭建造 =====
function applyVehiclePreset() {
  const vt = $("vehicleType") ? $("vehicleType").value : "custom";
  const p = VEHICLE_TYPES[vt] || VEHICLE_TYPES.custom;
  if (vt === "custom") {
    updateBuildUI();
    return;
  }
  if ($("payloadEnabled")) $("payloadEnabled").checked = p.payload;
  if ($("crewedEnabled")) $("crewedEnabled").checked = p.crewed;
  if ($("solarEnabled")) $("solarEnabled").checked = p.solar;
  if ($("antennaEnabled")) $("antennaEnabled").checked = p.antenna;
  if ($("scienceEnabled")) $("scienceEnabled").checked = p.science;
  if ($("dockingEnabled")) $("dockingEnabled").checked = p.docking;
  if ($("legsEnabled")) $("legsEnabled").checked = p.legs;
  if ($("parachuteEnabled")) $("parachuteEnabled").checked = false;
  // 应用预设后立即按科技树校正，避免预设绕过未解锁部件
  applyTechToUI();
}

function getBuildConfig() {
  return {
    eng1: ENGINES[$("eng1").value],
    tank1: parseInt($("tank1").value, 10),
    eng2: ENGINES[$("eng2").value],
    tank2: parseInt($("tank2").value, 10),
    enable3: $("enable3") ? $("enable3").checked : false,
    eng3: ENGINES[$("eng3") ? $("eng3").value : "small"],
    tank3: parseInt($("tank3") ? $("tank3").value : "0", 10),
    payloadEnabled: $("payloadEnabled") ? $("payloadEnabled").checked : false,
    crewedEnabled: $("crewedEnabled") ? $("crewedEnabled").checked : false,
    boostersEnabled: $("boostersEnabled") ? $("boostersEnabled").checked : false,
    boosterCount: parseInt($("boosterCount") ? $("boosterCount").value : "0", 10),
    fairingEnabled: $("fairingEnabled") ? $("fairingEnabled").checked : false,
    legsEnabled: $("legsEnabled") ? $("legsEnabled").checked : false,
    parachuteEnabled: $("parachuteEnabled") ? $("parachuteEnabled").checked : false,
    solarEnabled: $("solarEnabled") ? $("solarEnabled").checked : false,
    dockingEnabled: $("dockingEnabled") ? $("dockingEnabled").checked : false,
    scienceEnabled: $("scienceEnabled") ? $("scienceEnabled").checked : false,
    antennaEnabled: $("antennaEnabled") ? $("antennaEnabled").checked : false,
    rcsTankEnabled: $("rcsTankEnabled") ? $("rcsTankEnabled").checked : false,
    vehicleType: $("vehicleType") ? $("vehicleType").value : "custom",
  };
}

function buildStats(cfg) {
  const payloadMass = cfg.payloadEnabled ? 0.5 + SATELLITE_FUEL + (cfg.rcsTankEnabled ? SATELLITE_RCS_FUEL : 0) : 0;
  const boosterMass = (cfg.boostersEnabled ? cfg.boosterCount : 0) * (BOOSTER.dry + BOOSTER.fuel);
  const boosterThrust = (cfg.boostersEnabled ? cfg.boosterCount : 0) * BOOSTER.thrust;
  const extraMass = (cfg.fairingEnabled ? EXTRA_PARTS.fairing : 0)
    + (cfg.legsEnabled ? EXTRA_PARTS.legs : 0)
    + (cfg.parachuteEnabled ? EXTRA_PARTS.parachute : 0)
    + (cfg.solarEnabled ? EXTRA_PARTS.solar : 0)
    + (cfg.dockingEnabled ? EXTRA_PARTS.docking : 0)
    + (cfg.scienceEnabled ? EXTRA_PARTS.science : 0)
    + (cfg.antennaEnabled ? EXTRA_PARTS.antenna : 0)
    + (cfg.rcsTankEnabled ? EXTRA_PARTS.rcsTank : 0);
  const s3Fuel = (cfg.enable3 ? cfg.tank3 : 0) * TANK.fuel;
  const s3Dry = (cfg.enable3 ? POD.mass + cfg.eng3.mass + cfg.tank3 * TANK.dry : 0);
  const s3Init = s3Dry + s3Fuel;
  const s2Fuel = cfg.tank2 * TANK.fuel;
  const s2Dry = (cfg.enable3 ? cfg.eng2.mass + cfg.tank2 * TANK.dry : POD.mass + cfg.eng2.mass + cfg.tank2 * TANK.dry);
  const s2Init = s2Dry + s2Fuel;
  const s1Fuel = cfg.tank1 * TANK.fuel;
  const s1Dry = cfg.eng1.mass + cfg.tank1 * TANK.dry;
  const total = s1Dry + s1Fuel + s2Init + s3Init + payloadMass + boosterMass + extraMass;
  const twr = (cfg.eng1.thrust + boosterThrust) / (total * G0);
  // 粗略真空 Δv（从下往上逐级计算）
  let dv = 0;
  // 第一级（含助推器与附加部件；按主发动机+助推器联合比冲估算）
  let mBefore = total;
  let mAfter = s1Dry + s2Init + s3Init + payloadMass + extraMass;
  const mainFlow = cfg.eng1.thrust / (cfg.eng1.isp * G0);
  const boosterFlow = boosterThrust > 0 ? boosterThrust / (BOOSTER.isp * G0) : 0;
  const firstIsp = (cfg.eng1.thrust + boosterThrust) / ((mainFlow + boosterFlow) * G0);
  dv += firstIsp * G0 * Math.log(mBefore / mAfter);
  // 第二级
  mBefore = s2Init + s3Init + payloadMass + extraMass;
  mAfter = s2Dry + s3Init + payloadMass + extraMass;
  dv += cfg.eng2.isp * G0 * Math.log(mBefore / mAfter);
  // 第三级
  if (cfg.enable3 && s3Fuel > 0) {
    mBefore = s3Init + payloadMass + extraMass;
    mAfter = s3Dry + payloadMass + extraMass;
    dv += cfg.eng3.isp * G0 * Math.log(mBefore / mAfter);
  }
  return { total, twr, dv, s1Fuel, s2Fuel, s3Fuel, s2Init, s1Dry, s2Dry, s3Init, s3Dry, enable3: !!cfg.enable3, boosterMass, boosterThrust, boosterCount: cfg.boostersEnabled ? cfg.boosterCount : 0 };
}

function updateBuildUI() {
  const cfg = getBuildConfig();
  const s = buildStats(cfg);
  $("tank1v").textContent = cfg.tank1;
  $("tank2v").textContent = cfg.tank2;
  if ($("tank3v")) $("tank3v").textContent = cfg.tank3;
  if ($("eng3")) $("eng3").disabled = !cfg.enable3;
  if ($("tank3")) $("tank3").disabled = !cfg.enable3;
  if ($("boosterCountv")) $("boosterCountv").textContent = cfg.boosterCount;
  if ($("boosterCount")) $("boosterCount").disabled = !cfg.boostersEnabled;
  $("stMass").textContent = s.total.toFixed(1) + " t";
  $("stTwr").textContent = s.twr.toFixed(2);
  $("stDv").textContent = Math.round(s.dv) + " m/s";
  $("stFuel1").textContent = s.s1Fuel.toFixed(1) + " t";
  $("stFuel2").textContent = s.s2Fuel.toFixed(1) + " t";
  updateTopBar();
}
function updateTopBar() {
  if ($("hFundsTop")) $("hFundsTop").textContent = Math.round(records.funds || 0);
  if ($("hScienceTop")) $("hScienceTop").textContent = Math.round(records.science || 0);
  if ($("hRepTop")) $("hRepTop").textContent = Math.round(records.reputation || 0);
}

// ===== 创建火箭 =====
function createRocket(cfg) {
  const stages = [];
  // 第三级（最上面，可选）
  if (cfg.enable3) {
    stages.push({
      name: "第三级",
      dryMass: POD.mass + cfg.eng3.mass + cfg.tank3 * TANK.dry,
      fuel: cfg.tank3 * TANK.fuel,
      fuelCap: cfg.tank3 * TANK.fuel,
      engine: cfg.eng3,
      decoupled: false,
      active: false,
    });
  }
  // 第二级
  stages.unshift({
    name: "第二级",
    dryMass: (cfg.enable3 ? cfg.eng2.mass + cfg.tank2 * TANK.dry : POD.mass + cfg.eng2.mass + cfg.tank2 * TANK.dry),
    fuel: cfg.tank2 * TANK.fuel,
    fuelCap: cfg.tank2 * TANK.fuel,
    engine: cfg.eng2,
    decoupled: false,
    active: false,
  });
  // 第一级（最下面）
  stages.unshift({
    name: "第一级",
    dryMass: cfg.eng1.mass + cfg.tank1 * TANK.dry,
    fuel: cfg.tank1 * TANK.fuel,
    fuelCap: cfg.tank1 * TANK.fuel,
    engine: cfg.eng1,
    decoupled: false,
    active: true,
  });
  return {
    stages: stages,
    x: 0,
    y: PLANET_R,
    vx: 0,
    vy: 0,
    angle: Math.PI/2,
    throttle: 0,
    onPad: true,
    time: 0,
    crashed: false,
    landed: false,
    landedOnMoon: false,
    landedOnMinmus: false,
    landedOnDuna: false,
    orbited: false,
    escaped: false,
    recorded: false,
    rcsUsed: false,
    fineUsed: false,
    autoPilotUsed: false,
    _sasMode: 0,
    _rcsOn: false,
    _fineMode: false,
    _autoPilot: false,
    payload: { enabled: !!cfg.payloadEnabled, mass: cfg.payloadEnabled ? 0.5 + SATELLITE_FUEL + (cfg.rcsTankEnabled ? SATELLITE_RCS_FUEL : 0) : 0, deployed: false },
    crewed: !!cfg.crewedEnabled,
    vehicleType: cfg.vehicleType || "custom",
    uid: "rocket_" + Date.now() + "_" + Math.random().toString(36).slice(2, 8),
    boosters: {
      enabled: !!cfg.boostersEnabled,
      count: cfg.boostersEnabled ? cfg.boosterCount : 0,
      fuel: (cfg.boostersEnabled ? cfg.boosterCount : 0) * BOOSTER.fuel,
      fuelCap: (cfg.boostersEnabled ? cfg.boosterCount : 0) * BOOSTER.fuel,
      jettisoned: false,
    },
    parts: {
      fairing: !!cfg.fairingEnabled,
      legs: !!cfg.legsEnabled,
      parachute: !!cfg.parachuteEnabled,
      solar: !!cfg.solarEnabled,
      docking: !!cfg.dockingEnabled,
      science: !!cfg.scienceEnabled,
      antenna: !!cfg.antennaEnabled,
      rcsTank: !!cfg.rcsTankEnabled,
    },
    milestones: { launch:false, atmo:false, orbit:false, escape:false },
  };
}

function rocketMass(r) {
  if (r.__isSatellite) return (r.mass || 0.8) + (r.fuel || 0) + (r.rcsFuel || 0);
  let m = 0;
  for (const st of r.stages) {
    if (!st.decoupled) m += st.dryMass + st.fuel;
  }
  if (r.payload && r.payload.enabled && !r.payload.deployed) m += r.payload.mass;
  if (r.boosters && r.boosters.enabled && !r.boosters.jettisoned) {
    m += r.boosters.count * BOOSTER.dry + r.boosters.fuel;
  }
  if (r.parts) {
    if (r.parts.fairing) m += EXTRA_PARTS.fairing;
    if (r.parts.legs) m += EXTRA_PARTS.legs;
    if (r.parts.parachute) m += EXTRA_PARTS.parachute;
    if (r.parts.solar) m += EXTRA_PARTS.solar;
    if (r.parts.docking) m += EXTRA_PARTS.docking;
    if (r.parts.science) m += EXTRA_PARTS.science;
    if (r.parts.antenna) m += EXTRA_PARTS.antenna;
    if (r.parts.rcsTank) m += EXTRA_PARTS.rcsTank;
  }
  return m;
}
function activeStage(r) {
  if (r.__isSatellite) return null;
  for (const st of r.stages) if (st.active && !st.decoupled) return st;
  return null;
}
function currentFuel(r) {
  if (r.__isSatellite) return r.fuel || 0;
  const st = activeStage(r);
  return st ? st.fuel : 0;
}
function currentStageIndex(r) {
  if (r.__isSatellite) return 1;
  for (let i=0;i<r.stages.length;i++) if (r.stages[i].active && !r.stages[i].decoupled) return i+1;
  return r.stages.length;
}

// ===== 在轨载荷控制 =====
function getSatellites() {
  records.satellites = records.satellites || [];
  for (let i = 0; i < records.satellites.length; i++) {
    records.satellites[i] = normalizeSatellite(records.satellites[i]);
  }
  return records.satellites;
}

function getRockets() {
  records.rockets = records.rockets || [];
  for (let i = 0; i < records.rockets.length; i++) {
    const r = records.rockets[i];
    if (r && !r.uid) r.uid = "rocket_" + (r.time || 0) + "_" + (r.x || 0) + "_" + (r.y || 0) + "_" + Math.random().toString(36).slice(2, 8);
  }
  return records.rockets;
}

function normalizeSatellite(sat) {
  if (!sat) return sat;
  const vt = VEHICLE_TYPES[sat.type] || VEHICLE_TYPES.satellite;
  sat.parts = sat.parts || {};
  // 旧存档兼容：为已有在轨载荷补上推进与 RCS 数据
  if (typeof sat.fuel !== "number") sat.fuel = SATELLITE_FUEL;
  if (typeof sat.fuelCap !== "number") sat.fuelCap = SATELLITE_FUEL;
  if (typeof sat.rcsFuel !== "number") sat.rcsFuel = sat.parts.rcsTank ? SATELLITE_RCS_FUEL : 0;
  if (typeof sat.rcsFuelCap !== "number") sat.rcsFuelCap = sat.parts.rcsTank ? SATELLITE_RCS_FUEL : 0;
  if (!sat.engine) sat.engine = SATELLITE_ENGINE;
  if (typeof sat.mass !== "number") sat.mass = sat.type === "satellite" ? 0.5 : (sat.mass || 0.8);
  if (typeof sat.angle !== "number") sat.angle = Math.PI/2;
  if (typeof sat.throttle !== "number") sat.throttle = 0;
  if (typeof sat.time !== "number") sat.time = sat.time || 0;
  if (typeof sat.landed !== "boolean") sat.landed = false;
  if (typeof sat.landedOnMoon !== "boolean") sat.landedOnMoon = false;
  if (typeof sat.landedOnMinmus !== "boolean") sat.landedOnMinmus = false;
  if (typeof sat.landedOnDuna !== "boolean") sat.landedOnDuna = false;
  if (typeof sat.crashed !== "boolean") sat.crashed = false;
  if (typeof sat.name !== "string" || !sat.name) sat.name = (vt.name || "卫星") + " 载荷";
  if (!sat.uid) sat.uid = "sat_" + (sat.time || 0) + "_" + (sat.x || 0) + "_" + (sat.y || 0) + "_" + Math.random().toString(36).slice(2, 8);
  // 让载荷也能被统一物理积分：补上空级/助推器结构
  if (!Array.isArray(sat.stages)) sat.stages = [];
  if (!sat.boosters) sat.boosters = { enabled:false, count:0, fuel:0, fuelCap:0, jettisoned:true };
  if (!sat.payload) sat.payload = { enabled:false, mass:0, deployed:true };
  if (typeof sat.crewed !== "boolean") sat.crewed = false;
  if (!sat.milestones) sat.milestones = { launch:true, atmo:true, orbit:true, escape:false };
  sat.__isSatellite = true;
  return sat;
}

function satelliteToRocket(sat, index) {
  sat = normalizeSatellite(sat);
  return {
    __isSatellite: true,
    __satIndex: index,
    uid: sat.uid,
    name: sat.name,
    relay: !!sat.relay,
    docking: !!sat.docking,
    science: !!sat.science,
    stages: [],
    x: sat.x, y: sat.y,
    vx: sat.vx, vy: sat.vy,
    angle: sat.angle != null ? sat.angle : Math.PI/2,
    throttle: sat.throttle || 0,
    time: sat.time || 0,
    crashed: !!sat.crashed,
    landed: !!sat.landed,
    landedOnMoon: !!sat.landedOnMoon,
    landedOnMinmus: !!sat.landedOnMinmus,
    landedOnDuna: !!sat.landedOnDuna,
    parentBody: sat.parentBody,
    surfaceAngle: sat.surfaceAngle,
    surfaceDist: sat.surfaceDist,
    orbited: true,
    escaped: false,
    recorded: true,
    rcsUsed: sat.rcsUsed || false,
    fineUsed: sat.fineUsed || false,
    autoPilotUsed: sat.autoPilotUsed || false,
    _sasMode: sat._sasMode || 0,
    _rcsOn: !!sat._rcsOn,
    _fineMode: !!sat._fineMode,
    _autoPilot: !!sat._autoPilot,
    _userUnignored: !!sat._userUnignored,
    lastExperimentAt: sat.lastExperimentAt || 0,
    payload: { enabled: false, mass: 0, deployed: true },
    crewed: false,
    vehicleType: sat.type || "satellite",
    boosters: { enabled:false, count:0, fuel:0, fuelCap:0, jettisoned:true },
    parts: sat.parts || {},
    milestones: { launch:true, atmo:true, orbit:true, escape:false },
    mass: sat.mass || 0.8,
    fuel: sat.fuel || 0,
    fuelCap: sat.fuelCap != null ? sat.fuelCap : SATELLITE_FUEL,
    rcsFuel: sat.rcsFuel || 0,
    rcsFuelCap: sat.rcsFuelCap != null ? sat.rcsFuelCap : 0,
    engine: sat.engine || SATELLITE_ENGINE,
  };
}

function saveActiveSatellite() {
  if (!rocket || !rocket.__isSatellite) return;
  const sats = getSatellites();
  const sat = sats[rocket.__satIndex];
  if (!sat) return;
  sat.x = rocket.x; sat.y = rocket.y;
  sat.vx = rocket.vx; sat.vy = rocket.vy;
  sat.angle = rocket.angle;
  sat.throttle = rocket.throttle;
  sat.time = rocket.time;
  sat.fuel = rocket.fuel;
  sat.rcsFuel = rocket.rcsFuel;
  sat.landed = !!rocket.landed;
  sat.landedOnMoon = !!rocket.landedOnMoon;
  sat.landedOnMinmus = !!rocket.landedOnMinmus;
  sat.landedOnDuna = !!rocket.landedOnDuna;
  sat.parentBody = rocket.parentBody;
  sat.surfaceAngle = rocket.surfaceAngle;
  sat.surfaceDist = rocket.surfaceDist;
  sat.crashed = !!rocket.crashed;
  sat.rcsUsed = rocket.rcsUsed || sat.rcsUsed || false;
  sat.fineUsed = rocket.fineUsed || sat.fineUsed || false;
  sat.autoPilotUsed = rocket.autoPilotUsed || sat.autoPilotUsed || false;
  sat._sasMode = rocket._sasMode || 0;
  sat._rcsOn = !!rocket._rcsOn;
  sat._fineMode = !!rocket._fineMode;
  sat._autoPilot = !!rocket._autoPilot;
  sat._userUnignored = !!rocket._userUnignored;
  sat.lastExperimentAt = rocket.lastExperimentAt || sat.lastExperimentAt || 0;
  saveRecords();
}

function getAllVesselEntries() {
  const entries = [];
  if (rocket && !rocket.__isSatellite) {
    entries.push({ kind: "activeRocket", data: rocket });
  }
  const rockets = getRockets();
  for (let i = 0; i < rockets.length; i++) {
    entries.push({ kind: "rocket", index: i, data: rockets[i] });
  }
  const sats = getSatellites();
  for (let i = 0; i < sats.length; i++) {
    if (rocket && rocket.__isSatellite && rocket.__satIndex === i) {
      entries.push({ kind: "activeSatellite", satIndex: i, data: rocket });
    } else {
      entries.push({ kind: "satellite", satIndex: i, data: sats[i] });
    }
  }
  return entries;
}

function isVesselIgnored(entry) {
  if (!entry.data) return false;
  const d = entry.data;
  // 坠毁/着陆后的航天器默认自动加入忽略列表；手动“恢复”后可重新出现在切换候选里
  if (d.uid && (d.crashed || d.landed || d.landedOnMoon || d.landedOnMinmus || d.landedOnDuna) && !d._userUnignored) {
    ignoredVessels.add(d.uid);
  }
  return !!(d.uid && ignoredVessels.has(d.uid));
}

function getSelectableVesselEntries() {
  return getAllVesselEntries().filter(e => !isVesselIgnored(e));
}

function getVesselCount() {
  return getAllVesselEntries().length;
}

function getVesselName(index) {
  const entries = getAllVesselEntries();
  const e = entries[index];
  if (!e) return "未知";
  if (e.data && e.data.name) return e.data.name;
  return (e.kind === "activeRocket" || e.kind === "rocket") ? "火箭" : "载荷";
}

function hasCommLink(satOrRocket) {
  const parts = satOrRocket.parts || {};
  if (parts.antenna) return true;
  const rr = Math.hypot(satOrRocket.x, satOrRocket.y);
  const alt = rr - PLANET_R;
  const trackingLevel = getBuildingLevel("tracking") || 1;
  // 地面站直接覆盖低轨：Lv1=1000km, Lv2=1500km, Lv3=2000km
  const groundRange = 500 + trackingLevel * 500;
  if (alt <= groundRange) return true;
  const sats = getSatellites();
  for (const s of sats) {
    if (s.relay) {
      const d = Math.hypot(s.x - satOrRocket.x, s.y - satOrRocket.y);
      if (d <= RELAY_RANGE) return true;
    }
  }
  return false;
}

function cycleVessel(dir) {
  const selectable = getSelectableVesselEntries();
  if (selectable.length === 0) {
    showMsg("没有可控制的在轨飞行器", 1200);
    return;
  }
  const all = getAllVesselEntries();
  let cur = selectable.findIndex(e => rocket && e.data.uid === rocket.uid);
  if (cur < 0) cur = 0;
  const next = (cur + dir + selectable.length) % selectable.length;
  const target = selectable[next];
  const idx = target ? all.findIndex(e => e.data === target.data) : -1;
  switchVessel(idx);
}

function saveActiveVessel() {
  saveActiveSatellite();
}

function parkActiveRocket() {
  if (rocket && !rocket.__isSatellite) {
    const rockets = getRockets();
    if (rockets.indexOf(rocket) < 0) rockets.push(rocket);
  }
}

function saveControlStateToVessel(r) {
  if (!r) return;
  r._sasMode = sasMode;
  r._rcsOn = rcsOn;
  r._fineMode = fineMode;
  r._autoPilot = autoPilot;
}

function switchVessel(index) {
  const entries = getAllVesselEntries();
  if (index < 0 || index >= entries.length) return;
  const target = entries[index];
  // 目标就是当前活动物体时无需切换
  if ((target.kind === "activeRocket" && rocket && !rocket.__isSatellite) ||
      (target.kind === "activeSatellite" && rocket && rocket.__isSatellite && rocket.__satIndex === target.satIndex)) {
    vesselIndex = index;
    return;
  }
  // 保存当前活动载荷与控制设置
  saveControlStateToVessel(rocket);
  saveActiveSatellite();
  // 当前是普通火箭且要切走：放入停放火箭列表，保证切换过程中不丢失
  if (rocket && !rocket.__isSatellite) {
    const rockets = getRockets();
    if (rockets.indexOf(rocket) < 0) rockets.push(rocket);
    saveRecords();
  }
  rocket = null;
  // 重新获取列表（普通火箭可能已进入 records.rockets）
  // 注意：不能再按原 index 查找，因为插入停放火箭后索引会偏移；改为按对象引用定位目标
  const entries2 = getAllVesselEntries();
  const target2 = entries2.find(e => e.data === target.data);
  if (!target2) return;
  let newIndex = entries2.indexOf(target2);
  if (target2.kind === "rocket") {
    const rockets = getRockets();
    rocket = rockets[target2.index];
    rockets.splice(target2.index, 1);
  } else if (target2.kind === "satellite" || target2.kind === "activeSatellite") {
    const sats = getSatellites();
    rocket = satelliteToRocket(sats[target2.satIndex], target2.satIndex);
  } else if (target2.kind === "activeRocket") {
    rocket = target2.data;
  }
  // 切换后重新计算当前对象在最新列表中的索引（移除停放火箭后索引会变化）
  const finalEntries = getAllVesselEntries();
  if (rocket && rocket.__isSatellite) {
    vesselIndex = finalEntries.findIndex(e => e.kind === "activeSatellite" && e.satIndex === rocket.__satIndex);
  } else {
    vesselIndex = 0;
  }
  if (vesselIndex < 0) vesselIndex = 0;
  state = "flight";
  // 恢复该航天器自身的控制设置（SAS/RCS/精细/自动驾驶）
  sasMode = rocket._sasMode || 0;
  rcsOn = !!rocket._rcsOn;
  fineMode = !!rocket._fineMode;
  autoPilot = !!rocket._autoPilot;
  // 切换控制不改变时间流速/暂停状态
  mapView = false;
  globalMap = false;
  showNode = false;
  particles = [];
  buildPanel.style.display = "none";
  hud.style.display = "block";
  help.style.display = "block";
  resetBtn.style.display = "block";
  if (rocket) trajectoryPoints = computeTrajectory(rocket);
  showMsg("已切换控制：" + getVesselName(vesselIndex), 1200);
}

// ===== 轨道根数 =====
function orbitalElements(r) {
  const rx = r.x, ry = r.y;
  const vx = r.vx, vy = r.vy;
  const rr = Math.hypot(rx, ry);
  const v2 = vx*vx + vy*vy;
  const speed = Math.sqrt(v2);
  // 比机械能
  const eps = v2/2 - MU/rr;
  const nearParabolic = Math.abs(eps) < 1e-12;
  let a = null;
  if (!nearParabolic) a = -MU/(2*eps); // 半长轴，双曲线为负
  // 角动量
  const h = rx*vy - ry*vx;
  // 偏心率
  let e = 0;
  if (Math.abs(MU) > 1e-9) {
    const ex = (v2 - MU/rr)*rx - (rx*vx+ry*vy)*vx;
    const ey = (v2 - MU/rr)*ry - (rx*vx+ry*vy)*vy;
    e = Math.hypot(ex, ey)/MU;
  }
  // 近/远点半径
  let periapsis = null, apoapsis = null;
  if (nearParabolic) {
    // 抛物线轨道：r_p = h^2 / (2μ)
    periapsis = h*h/(2*MU);
  } else if (a > 0 && e < 1) {
    periapsis = a*(1-e);
    apoapsis = a*(1+e);
  } else if (e >= 1 && a > 0) {
    periapsis = a*(1-e); // 对双曲线 periapsis 仍可算
  } else if (a < 0) {
    periapsis = a*(1-e); // 双曲线 e>1, a<0 -> periapsis = a*(1-e)>0
  }
  return { rr, speed, a, e, periapsis, apoapsis, h };
}

function formatKm(x) {
  if (x == null) return "∞";
  const alt = x - PLANET_R;
  if (alt >= 100) return alt.toFixed(0) + " km";
  return alt.toFixed(1) + " km";
}

// ===== 粒子系统 =====
function spawnParticle(x, y, vx, vy, life, size, color) {
  particles.push({ x, y, vx, vy, life, maxLife: life, size, color });
}
function updateParticles(dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt;
    if (p.life <= 0) {
      particles.splice(i, 1);
      continue;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
}
function drawParticles(r) {
  for (const p of particles) {
    const s = worldToScreen(r, p.x, p.y);
    const a = Math.max(0, p.life / p.maxLife);
    ctx.globalAlpha = a * 0.8;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(s.x, s.y, p.size * a + 0.5, 0, Math.PI*2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// ===== 鼠标粒子特效 =====
function initFx() {
  const cv = document.getElementById("fxCanvas");
  if (!cv) return;
  fxCtx = cv.getContext("2d");
  function resizeFx() {
    cv.width = window.innerWidth;
    cv.height = window.innerHeight;
  }
  resizeFx();
  window.addEventListener("resize", resizeFx);
  if (!document.addEventListener) return;
  document.addEventListener("mousemove", (e) => {
    const now = performance.now();
    if (now - lastMouse.time > 14) {
      mouseTrail.push({ x: e.clientX, y: e.clientY, life: 1 });
      if (mouseTrail.length > 16) mouseTrail.shift();
      lastMouse = { x: e.clientX, y: e.clientY, time: now };
      const colors = ["#00e5ff", "#4d9fff", "#b388ff", "#ffffff", "#7dffce"];
      const count = 2 + (Math.random() < 0.5 ? 1 : 0);
      for (let k=0;k<count;k++) {
        const isStreak = Math.random() < 0.3;
        fxParticles.push({
          x: e.clientX + (Math.random()-0.5)*8,
          y: e.clientY + (Math.random()-0.5)*8,
          vx: (Math.random()-0.5)*1.4,
          vy: (Math.random()-0.5)*1.4 - 0.3,
          life: 0.4 + Math.random()*0.5,
          maxLife: 0.9,
          size: 0.8 + Math.random()*2.8,
          color: colors[Math.floor(Math.random()*colors.length)],
          kind: isStreak ? "streak" : "dot",
        });
      }
    }
    if (fxParticles.length > 350) fxParticles.splice(0, fxParticles.length - 350);
  });
  document.addEventListener("click", (e) => {
    for (let i=0;i<30;i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 1.5 + Math.random() * 4;
      fxParticles.push({
        x: e.clientX, y: e.clientY,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 0.6,
        life: 0.5 + Math.random()*0.7,
        maxLife: 1.2,
        size: 1.2 + Math.random()*3.5,
        color: Math.random()<0.5 ? "#00e5ff" : (Math.random()<0.5 ? "#b388ff" : "#ffffff"),
        kind: Math.random() < 0.25 ? "streak" : "dot",
      });
    }
  });
  function loopFx() {
    requestAnimationFrame(loopFx);
    if (!fxCtx) return;
    const fw = fxCtx.canvas ? fxCtx.canvas.width : window.innerWidth;
    const fh = fxCtx.canvas ? fxCtx.canvas.height : window.innerHeight;
    fxCtx.clearRect(0, 0, fw, fh);
    // 鼠标拖尾连线
    if (mouseTrail.length > 1) {
      for (let i=1;i<mouseTrail.length;i++) {
        const a = mouseTrail[i].life * 0.4;
        fxCtx.strokeStyle = "rgba(0,229,255," + a.toFixed(3) + ")";
        fxCtx.lineWidth = 1.5 * mouseTrail[i].life;
        fxCtx.beginPath();
        fxCtx.moveTo(mouseTrail[i-1].x, mouseTrail[i-1].y);
        fxCtx.lineTo(mouseTrail[i].x, mouseTrail[i].y);
        fxCtx.stroke();
      }
      for (let i=mouseTrail.length-1;i>=0;i--) {
        mouseTrail[i].life -= 0.04;
        if (mouseTrail[i].life <= 0) mouseTrail.splice(i,1);
      }
    }
    for (let i=fxParticles.length-1;i>=0;i--) {
      const p = fxParticles[i];
      p.life -= 0.016;
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.02;
      if (p.life <= 0) { fxParticles.splice(i,1); continue; }
      const a = Math.max(0, p.life / p.maxLife);
      fxCtx.globalAlpha = a * 0.85;
      fxCtx.strokeStyle = p.color;
      fxCtx.fillStyle = p.color;
      if (p.kind === "streak") {
        fxCtx.lineWidth = p.size * a * 0.5 + 0.3;
        fxCtx.beginPath();
        fxCtx.moveTo(p.x - p.vx * 3, p.y - p.vy * 3);
        fxCtx.lineTo(p.x, p.y);
        fxCtx.stroke();
      }
      fxCtx.beginPath();
      fxCtx.arc(p.x, p.y, p.size * a + 0.3, 0, Math.PI*2);
      fxCtx.fill();
    }
    fxCtx.globalAlpha = 1;
  }
  loopFx();
}

// ===== 物理更新 =====
function canSoftLandHome(r, spd) {
  const parts = r.parts || {};
  // 降落伞适用于有大气层的母星，允许较高触地速度
  if (parts.parachute && spd <= 0.05) return true;
  // 着陆架 + 较低速度
  if (parts.legs && spd <= 0.015) return true;
  // 反推点火（油门 > 0.1）且速度很低
  if (r.throttle > 0.1 && spd <= 0.01) return true;
  // 极低速直接软着陆
  return spd <= 0.005;
}

function canSoftLandAirless(r, spd) {
  const parts = r.parts || {};
  // 无大气天体：降落伞无效，必须靠着陆架或反推
  if (parts.legs && spd <= 0.015) return true;
  if (r.throttle > 0.1 && spd <= 0.01) return true;
  return spd <= 0.005;
}

function getBodyState(id) {
  if (id === "muna") {
    const p = getMoonPos();
    return { x: p.x, y: p.y, vx: -MOON.angularSpeed * p.y, vy: MOON.angularSpeed * p.x, rot: moonRot, radius: MOON.radius, rotationSpeed: bodyRotationSpeed(MOON) };
  }
  if (id === "minmus") {
    const p = getMinmusPos();
    return { x: p.x, y: p.y, vx: -MINMUS.angularSpeed * p.y, vy: MINMUS.angularSpeed * p.x, rot: minmusRot, radius: MINMUS.radius, rotationSpeed: bodyRotationSpeed(MINMUS) };
  }
  if (id === "duna") {
    const p = getDunaPos();
    return { x: p.x, y: p.y, vx: -DUNA.angularSpeed * p.y, vy: DUNA.angularSpeed * p.x, rot: dunaRot, radius: DUNA.radius, rotationSpeed: bodyRotationSpeed(DUNA) };
  }
  return { x: 0, y: 0, vx: 0, vy: 0, rot: homeRot, radius: PLANET_R, rotationSpeed: HOME_ROT_SPEED };
}

function attachToBody(r, id) {
  const b = getBodyState(id);
  const dx = r.x - b.x, dy = r.y - b.y;
  const angle = Math.atan2(dy, dx);
  r.parentBody = id;
  r.surfaceAngle = angle - b.rot;
  r.surfaceDist = b.radius;
}

function updateGroundedVessel(r, dt) {
  const b = getBodyState(r.parentBody);
  const angle = r.surfaceAngle + b.rot;
  const R = r.surfaceDist || b.radius;
  r.x = b.x + Math.cos(angle) * R;
  r.y = b.y + Math.sin(angle) * R;
  const rotVx = b.rotationSpeed * R * (-Math.sin(angle));
  const rotVy = b.rotationSpeed * R * Math.cos(angle);
  r.vx = b.vx + rotVx;
  r.vy = b.vy + rotVy;
  r.time += dt;
}

function updatePhysics(r, dt) {
  const rx = r.x, ry = r.y;
  const rr = Math.hypot(rx, ry);
  const alt = rr - PLANET_R;
  // 行星重力
  const gAcc = -MU / (rr*rr);
  let ax = gAcc * rx / rr;
  let ay = gAcc * ry / rr;

  // 卫星 Muna 重力（近距离才会明显）
  const mp = getMoonPos();
  const mdx = mp.x - rx;
  const mdy = mp.y - ry;
  const rm = Math.hypot(mdx, mdy);
  if (rm > MOON.radius) {
    const gm = MOON.mu / (rm*rm*rm);
    ax += gm * mdx;
    ay += gm * mdy;
  }

  // 卫星 Minmus 重力
  const mpMin = getMinmusPos();
  const mdxMin = mpMin.x - rx;
  const mdyMin = mpMin.y - ry;
  const rmMin = Math.hypot(mdxMin, mdyMin);
  if (rmMin > MINMUS.radius && MINMUS.mu > 0) {
    const gmMin = MINMUS.mu / (rmMin*rmMin*rmMin);
    ax += gmMin * mdxMin;
    ay += gmMin * mdyMin;
  }

  // Duna 重力
  const dpDuna = getDunaPos();
  const ddxD = dpDuna.x - rx;
  const ddyD = dpDuna.y - ry;
  const rdD = Math.hypot(ddxD, ddyD);
  if (rdD > DUNA.radius && DUNA.mu > 0) {
    const gdD = DUNA.mu / (rdD*rdD*rdD);
    ax += gdD * ddxD;
    ay += gdD * ddyD;
  }

  // 发射台地面支撑：抵消重力，避免刚放置时出现向下的竖直速度
  if (r.onPad) {
    ax = 0;
    ay = 0;
  }

  // 推力
  const st = activeStage(r);
  if (st && st.fuel > 0 && r.throttle > 0) {
    const dirX = Math.cos(r.angle);
    const dirY = Math.sin(r.angle);
    const thrustAcc = st.engine.thrust / rocketMass(r) / 1000; // kN/t -> km/s^2
    ax += dirX * thrustAcc * r.throttle;
    ay += dirY * thrustAcc * r.throttle;
    st.fuel = Math.max(0, st.fuel - st.engine.flow * r.throttle * dt);
  }

  // 在轨载荷的卫星推进器
  if (r.__isSatellite && r.fuel > 0 && r.throttle > 0) {
    const dirX = Math.cos(r.angle);
    const dirY = Math.sin(r.angle);
    const thrustAcc = r.engine.thrust / rocketMass(r) / 1000; // kN/t -> km/s^2
    ax += dirX * thrustAcc * r.throttle;
    ay += dirY * thrustAcc * r.throttle;
    r.fuel = Math.max(0, r.fuel - r.engine.flow * r.throttle * dt);
  }

  // 固体助推器（与第一级同时工作，燃料耗尽后自动抛弃）
  const firstStage = r.stages[0];
  if (r.boosters && r.boosters.enabled && !r.boosters.jettisoned && firstStage && !firstStage.decoupled && r.boosters.fuel > 0 && r.throttle > 0) {
    const dirX = Math.cos(r.angle);
    const dirY = Math.sin(r.angle);
    const boosterAcc = (r.boosters.count * BOOSTER.thrust) / rocketMass(r) / 1000;
    ax += dirX * boosterAcc * r.throttle;
    ay += dirY * boosterAcc * r.throttle;
    r.boosters.fuel = Math.max(0, r.boosters.fuel - r.boosters.count * BOOSTER.flow * r.throttle * dt);
    if (r.boosters.fuel <= 0 && !r.boosters.jettisoned) {
      r.boosters.jettisoned = true;
      showMsg("固体助推器已分离", 2000);
      unlockAchievement("booster_user");
    }
  }

  // 大气阻力（简化）
  if (alt < ATM_HEIGHT && alt >= 0) {
    const rho = Math.exp(-alt / ATM_SCALE);
    const vx = r.vx, vy = r.vy;
    const sp = Math.hypot(vx, vy);
    if (sp > 0.0001) {
      // 调校过的系数，让低空不会太假
      const aDrag = 0.02 * rho * sp * sp / Math.max(rocketMass(r), 0.1);
      ax -= aDrag * vx / sp;
      ay -= aDrag * vy / sp;
    }
  }
  // Duna 稀薄大气
  if (DUNA.atmoHeight > 0) {
    const dpD = getDunaPos();
    const ddxD = r.x - dpD.x, ddyD = r.y - dpD.y;
    const ddist = Math.hypot(ddxD, ddyD);
    const dAlt = ddist - DUNA.radius;
    if (dAlt >= 0 && dAlt < DUNA.atmoHeight) {
      const rhoD = Math.exp(-dAlt / 6);
      const dunaVx = -DUNA.angularSpeed * dpD.y;
      const dunaVy = DUNA.angularSpeed * dpD.x;
      const rvx = r.vx - dunaVx, rvy = r.vy - dunaVy;
      const sp = Math.hypot(rvx, rvy);
      if (sp > 0.0001) {
        const aDragD = 0.00003 * rhoD * sp * sp / Math.max(rocketMass(r), 0.1);
        ax -= aDragD * rvx / sp;
        ay -= aDragD * rvy / sp;
      }
    }
  }

  r.vx += ax * dt;
  r.vy += ay * dt;
  r.x += r.vx * dt;
  r.y += r.vy * dt;
  r.time += dt;
  if (Math.hypot(r.x, r.y) > PLANET_R + 0.01) r.onPad = false;

  // 落地（低速软着陆 / 高速坠毁）
  const rr2 = Math.hypot(r.x, r.y);
  if (rr2 <= PLANET_R) {
    const spd = Math.hypot(r.vx, r.vy);
    r.x = r.x / rr2 * PLANET_R;
    r.y = r.y / rr2 * PLANET_R;
    if (r.onPad) {
      // 发射台状态：不判为着陆/坠毁，允许油门累积后离地
      r.landed = false;
      if (r.throttle <= 0) {
        r.vx = 0;
        r.vy = 0;
      }
    } else if (canSoftLandHome(r, spd)) {
      r.landed = true;
      r.throttle = 0;
      r.vx = 0; r.vy = 0;
    } else {
      r.crashed = true;
      r.throttle = 0;
      r.vx = 0; r.vy = 0;
    }
  }

  // Muna 着陆 / 撞毁
  const mp2 = getMoonPos();
  const mdx2 = mp2.x - r.x, mdy2 = mp2.y - r.y;
  const rm2 = Math.hypot(mdx2, mdy2);
  if (rm2 <= MOON.radius + 0.05) {
    attachToBody(r, "muna");
    const moonVx = -MOON.angularSpeed * mp2.y;
    const moonVy = MOON.angularSpeed * mp2.x;
    const relV = Math.hypot(r.vx - moonVx, r.vy - moonVy);
    if (canSoftLandAirless(r, relV)) {
      r.landedOnMoon = true;
      r.throttle = 0;
      const surfR = MOON.radius;
      if (rm2 > 0.01) {
        r.x = mp2.x + (mdx2 / rm2) * surfR;
        r.y = mp2.y + (mdy2 / rm2) * surfR;
      }
      r.vx = moonVx; r.vy = moonVy;
    } else {
      r.crashed = true;
      r.throttle = 0;
    }
  }

  // Minmus 着陆 / 撞毁
  const mpMin2 = getMinmusPos();
  const mdxMin2 = mpMin2.x - r.x, mdyMin2 = mpMin2.y - r.y;
  const rmMin2 = Math.hypot(mdxMin2, mdyMin2);
  if (rmMin2 <= MINMUS.radius + 0.05) {
    attachToBody(r, "minmus");
    const minVx = -MINMUS.angularSpeed * mpMin2.y;
    const minVy = MINMUS.angularSpeed * mpMin2.x;
    const relVMin = Math.hypot(r.vx - minVx, r.vy - minVy);
    if (canSoftLandAirless(r, relVMin)) {
      r.landedOnMinmus = true;
      r.throttle = 0;
      const surfR = MINMUS.radius;
      if (rmMin2 > 0.01) {
        r.x = mpMin2.x + (mdxMin2 / rmMin2) * surfR;
        r.y = mpMin2.y + (mdyMin2 / rmMin2) * surfR;
      }
      r.vx = minVx; r.vy = minVy;
    } else {
      r.crashed = true;
      r.throttle = 0;
    }
  }

  // Duna 着陆 / 撞毁（有稀薄大气，允许降落伞辅助）
  const dp2 = getDunaPos();
  const ddx2 = dp2.x - r.x, ddy2 = dp2.y - r.y;
  const rd2 = Math.hypot(ddx2, ddy2);
  if (rd2 <= DUNA.radius + 0.05) {
    attachToBody(r, "duna");
    const dunaVx = -DUNA.angularSpeed * dp2.y;
    const dunaVy = DUNA.angularSpeed * dp2.x;
    const relVD = Math.hypot(r.vx - dunaVx, r.vy - dunaVy);
    if (canSoftLandHome(r, relVD)) {
      r.landedOnDuna = true;
      r.throttle = 0;
      const surfR = DUNA.radius;
      if (rd2 > 0.01) {
        r.x = dp2.x + (ddx2 / rd2) * surfR;
        r.y = dp2.y + (ddy2 / rd2) * surfR;
      }
      r.vx = dunaVx; r.vy = dunaVy;
    } else {
      r.crashed = true;
      r.throttle = 0;
    }
  }
}

function stageRocket(r) {
  const idx = r.stages.findIndex(st => st.active && !st.decoupled);
  if (idx < 0) return false;
  const next = r.stages[idx+1];
  if (!next || next.decoupled) {
    showMsg("没有更多级了");
    return false;
  }
  const cur = r.stages[idx];
  cur.active = false;
  cur.decoupled = true;
  if (idx === 0 && r.boosters && r.boosters.enabled && !r.boosters.jettisoned) {
    r.boosters.jettisoned = true;
    unlockAchievement("booster_user");
    showMsg("固体助推器随第一级分离", 2000);
  }
  next.active = true;
  showMsg("级间分离！" + next.name + " 点火");
  return true;
}

function deployPayload() {
  // 如果没有独立卫星载荷，则尝试释放当前载具为在轨模块
  if (!rocket || !rocket.payload || !rocket.payload.enabled) {
    releaseModule();
    return;
  }
  if (rocket.payload.deployed) return;
  const rr = Math.hypot(rocket.x, rocket.y);
  const alt = rr - PLANET_R;
  const orb = orbitalElements(rocket);
  const inOrbit = orb.periapsis != null && orb.periapsis > PLANET_R + ATM_HEIGHT && orb.e < 1;
  if (alt < 100 && !inOrbit) {
    showMsg("需要更高的轨道才能部署卫星", 1500);
    return;
  }
  rocket.payload.deployed = true;
  records.satellites = records.satellites || [];
  const vt = VEHICLE_TYPES[rocket.vehicleType] || VEHICLE_TYPES.custom;
  const sat = {
    x: rocket.x,
    y: rocket.y,
    vx: rocket.vx,
    vy: rocket.vy,
    time: rocket.time,
    type: rocket.vehicleType || "satellite",
    name: (vt.name || "卫星") + " 载荷",
    parts: rocket.parts || {},
    docking: !!(rocket.parts && rocket.parts.docking),
    relay: rocket.vehicleType === "relay",
    science: !!(rocket.parts && rocket.parts.science),
    engine: SATELLITE_ENGINE,
    fuel: SATELLITE_FUEL,
    fuelCap: SATELLITE_FUEL,
    rcsFuel: (rocket.parts && rocket.parts.rcsTank) ? SATELLITE_RCS_FUEL : 0,
    rcsFuelCap: (rocket.parts && rocket.parts.rcsTank) ? SATELLITE_RCS_FUEL : 0,
    mass: 0.5,
    angle: rocket.angle,
    throttle: 0,
    justDeployed: rocket.time,
  };
  records.satellites.push(sat);
  saveRecords();
  autoSave(true);
  unlockAchievement("satellite_deploy");
  checkFleetAchievements();
  showMsg("卫星已部署！当前共 " + records.satellites.length + " 个在轨载荷", 3000);
}

function releaseModule() {
  if (!rocket) return;
  const releasableTypes = ["station", "cargo", "lander", "relay", "probe"];
  if (releasableTypes.indexOf(rocket.vehicleType) < 0) {
    showMsg("当前载具类型不能释放为在轨模块", 1500);
    return;
  }
  const rr = Math.hypot(rocket.x, rocket.y);
  const alt = rr - PLANET_R;
  const orb = orbitalElements(rocket);
  const inOrbit = orb.periapsis != null && orb.periapsis > PLANET_R + ATM_HEIGHT && orb.e < 1;
  const onSurface = rocket.landed || rocket.landedOnMoon || rocket.landedOnMinmus || rocket.landedOnDuna;
  if (!inOrbit && !onSurface) {
    showMsg("需要进入轨道或着陆后才能释放模块", 1500);
    return;
  }
  const vt = VEHICLE_TYPES[rocket.vehicleType] || VEHICLE_TYPES.custom;
  const actSt = activeStage(rocket);
  const modEngine = actSt ? actSt.engine : SATELLITE_ENGINE;
  const modFuel = actSt ? actSt.fuel : SATELLITE_FUEL;
  const modFuelCap = actSt ? actSt.fuelCap : SATELLITE_FUEL;
  records.satellites = records.satellites || [];
  records.satellites.push({
    x: rocket.x,
    y: rocket.y,
    vx: rocket.vx,
    vy: rocket.vy,
    time: rocket.time,
    type: rocket.vehicleType || "module",
    name: (vt.name || "模块") + " 模块",
    parts: rocket.parts || {},
    docking: !!(rocket.parts && rocket.parts.docking),
    relay: rocket.vehicleType === "relay",
    science: !!(rocket.parts && rocket.parts.science),
    engine: modEngine,
    fuel: modFuel,
    fuelCap: modFuelCap,
    rcsFuel: (rocket.parts && rocket.parts.rcsTank) ? SATELLITE_RCS_FUEL : 0,
    rcsFuelCap: (rocket.parts && rocket.parts.rcsTank) ? SATELLITE_RCS_FUEL : 0,
    mass: Math.max(0, rocketMass(rocket) - modFuel),
    angle: rocket.angle,
    throttle: rocket.throttle || 0,
  });
  saveRecords();
  rocket.__released = true;
  autoSave(true);
  checkFleetAchievements();
  showMsg("模块已留轨：" + (vt.name || "模块"), 3000);
  if (rocket.vehicleType === "relay") unlockAchievement("relay_user");
  saveFlightRecord(rocket, "模块部署");
  backToBuild();
}

function runPayloadAction() {
  if (!rocket || !rocket.__isSatellite) return;
  if (rocket.parts && rocket.parts.science) {
    const cooldown = 60; // 秒
    const last = rocket.lastExperimentAt || 0;
    if (rocket.time - last < cooldown) {
      showMsg("🔬 科学实验冷却中，还需 " + Math.ceil(cooldown - (rocket.time - last)) + " s", 1600);
      return;
    }
    const trackingLevel = getBuildingLevel("tracking") || 1;
    const gain = 10 + trackingLevel * 5;
    records.science = (records.science || 0) + gain;
    rocket.lastExperimentAt = rocket.time;
    saveRecords();
    updateTopBar();
    showMsg("🔬 科学实验完成！+" + gain + " Science", 2200);
    return;
  }
  if (rocket.vehicleType === "relay") {
    showMsg("中继星在线，正在为附近航天器提供通信覆盖", 1800);
    return;
  }
  showMsg("该载荷没有可执行任务；携带科学仪器后按 B 可进行实验", 2000);
}

function tryDock() {
  if (!rocket || !rocket.parts || !rocket.parts.docking) return;
  if (rocket.crashed || rocket.landed || rocket.landedOnMoon || rocket.landedOnMinmus || rocket.landedOnDuna) return;
  const sats = getSatellites();
  for (let i = 0; i < sats.length; i++) {
    if (rocket.__isSatellite && rocket.__satIndex === i) continue;
    const sat = sats[i];
    if (!sat.docking) continue;
    // 刚部署的载荷有短暂保护期，避免与运载火箭在同一位置瞬间自动对接
    if (sat.justDeployed != null && rocket.time - sat.justDeployed < 5) continue;
    const dist = Math.hypot(rocket.x - sat.x, rocket.y - sat.y);
    const relV = Math.hypot(rocket.vx - sat.vx, rocket.vy - sat.vy);
    if (dist < 1.0 && relV < 0.005) {
      // 简化对接：合并模块到目标空间站/卫星
      sat.name = "空间站";
      sat.parts = sat.parts || {};
      if (rocket.parts) {
        for (const k in rocket.parts) {
          if (rocket.parts[k]) sat.parts[k] = true;
        }
      }
      sat.docking = true;
      sat.science = sat.science || !!(rocket.parts && rocket.parts.science);
      // 如果当前受控对象本身就是载荷，对接后它应合并进目标，不再作为独立载荷保留
      if (rocket.__isSatellite) {
        const idx = rocket.__satIndex;
        const arr = getSatellites();
        if (idx >= 0 && idx < arr.length) arr.splice(idx, 1);
        rocket.__satIndex = -1;
      }
      records.docks = (records.docks || 0) + 1;
      saveRecords();
      rocket.__docked = true;
      autoSave(true);
      if (records.docks >= 5) unlockAchievement("dock_5");
      unlockAchievement("dock_success");
      showMsg("对接成功！已合并到 " + sat.name, 3000);
      saveFlightRecord(rocket, "对接成功");
      backToBuild();
      return;
    }
  }
}

// ===== 轨道预测 =====
function computeTrajectory(r) {
  const pts = [];
  let x = r.x, y = r.y, vx = r.vx, vy = r.vy;
  const ang0 = Math.atan2(y, x);
  let prevAng = ang0;
  let totalAngle = 0;
  const orb = orbitalElements(r);
  const dt = 0.25;
  let maxSteps = 8000;
  // 椭圆轨道：算到完整一圈；双曲线/抛物线：画一段足够长的逃逸弧线
  if (orb.a && orb.a > 0 && orb.e < 1) {
    const period = 2 * Math.PI * Math.sqrt(orb.a * orb.a * orb.a / MU);
    maxSteps = Math.min(20000, Math.ceil(period / dt) + 800);
  } else {
    maxSteps = 6000;
  }
  for (let i=0;i<maxSteps;i++) {
    const rr = Math.hypot(x, y);
    if (rr < PLANET_R) break;
    const g = -MU / (rr*rr);
    const ax = g * x / rr, ay = g * y / rr;
    vx += ax * dt; vy += ay * dt;
    x += vx * dt; y += vy * dt;
    const ang = Math.atan2(y, x);
    let d = ang - prevAng;
    while (d > Math.PI) d -= 2*Math.PI;
    while (d < -Math.PI) d += 2*Math.PI;
    totalAngle += d;
    prevAng = ang;
    if (i % 8 === 0) pts.push({x, y});
    if (Math.abs(totalAngle) >= 2*Math.PI) break;
  }
  return pts;
}

// ===== 绘制 =====
function getScale(r) {
  const alt = Math.hypot(r.x, r.y) - PLANET_R;
  // 低空放大看火箭，高空缩小看轨道
  const s = 7 / (1 + alt / 55);
  return Math.min(12, Math.max(0.02, s * zoomLevel));
}

function worldToScreen(r, wx, wy) {
  const scale = getScale(r);
  return {
    x: (wx - r.x) * scale + W/2,
    y: -(wy - r.y) * scale + H/2,
    scale
  };
}

function drawStarfield() {
  if (!settings.showStars) return;
  const t = performance.now() / 1000;
  // 绘制缓存的静态星空
  if (starCanvas) ctx.drawImage(starCanvas, 0, 0);

  // 动态闪烁星星（伪随机分布）
  for (let i=0;i<100;i++) {
    const sx = (Math.sin(i * 127.1 + 311.7) * 0.5 + 0.5) * W;
    const sy = (Math.sin(i * 269.5 + 183.3) * 0.5 + 0.5) * H;
    const twinkle = 0.3 + 0.7 * Math.abs(Math.sin(t*2 + i*1.3));
    ctx.globalAlpha = twinkle * 0.5;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(sx, sy, 1.5, 1.5);
  }
  ctx.globalAlpha = 1;

  // 偶尔划过一颗流星（带随机位置、方向、渐变尾迹）
  const meteorCycle = t % 12;
  if (meteorCycle < 1.2) {
    const p = meteorCycle / 1.2;
    const seed = Math.floor(t / 12);
    const rnd = (n) => {
      const x = Math.sin(seed * 12.9898 + n * 78.233) * 43758.5453;
      return x - Math.floor(x);
    };
    const startX = W * (0.08 + 0.84 * rnd(1));
    const startY = H * (0.05 + 0.40 * rnd(2));
    const ang = -0.45 - rnd(3) * 0.45;
    const dist = Math.min(W, H) * (0.35 + 0.25 * rnd(4));
    const mx = startX + Math.cos(ang) * dist * p;
    const my = startY + Math.sin(ang) * dist * p;
    const tail = 55;
    const tx = mx - Math.cos(ang) * tail;
    const ty = my - Math.sin(ang) * tail;
    const grad = ctx.createLinearGradient(tx, ty, mx, my);
    grad.addColorStop(0, "rgba(255,255,255,0)");
    grad.addColorStop(0.7, "rgba(255,255,255,0.35)");
    grad.addColorStop(1, "rgba(255,255,255,0.9)");
    ctx.strokeStyle = grad;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(tx, ty);
    ctx.lineTo(mx, my);
    ctx.stroke();
    // 流星头部
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(mx, my, 2.6, 0, Math.PI*2);
    ctx.fill();
  }

  const colors = ["#ffffff", "#cfe4ff", "#ffe9c4", "#d9b8ff"];
  for (let i=0;i<280;i++) {
    const sx = (i*137.5 + 40) % W;
    const sy = (i*73.1 + 17) % H;
    const bright = 0.3 + 0.7*((i*53)%100)/100;
    const twinkle = 0.6 + 0.4*Math.sin(t*2 + i*1.7);
    ctx.globalAlpha = Math.max(0.12, bright * twinkle);
    ctx.fillStyle = colors[i % colors.length];
    const sz = ((i*17)%3) + 1 + (i%11 === 0 ? 1 : 0);
    ctx.fillRect(sx, sy, sz, sz);
    // 少数亮星加光晕
    if (i % 29 === 0) {
      ctx.globalAlpha *= 0.25;
      ctx.beginPath();
      ctx.arc(sx + sz/2, sy + sz/2, 4, 0, Math.PI*2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

// 远方带环行星，纯背景装饰
function drawDistantPlanet() {
  // 带环行星
  const x = W * 0.10;
  const y = H * 0.14;
  const r = Math.max(8, Math.min(W, H) * 0.025);
  const glow = ctx.createRadialGradient(x, y, r*0.2, x, y, r*3);
  glow.addColorStop(0, "rgba(220,180,120,0.12)");
  glow.addColorStop(1, "rgba(220,180,120,0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, r*3, 0, Math.PI*2);
  ctx.fill();

  ctx.fillStyle = "#b08d6a";
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI*2);
  ctx.fill();

  ctx.strokeStyle = "rgba(220,190,140,0.7)";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(x, y, r*2.0, r*0.55, -0.35, 0, Math.PI*2);
  ctx.stroke();

  // 红色沙漠行星
  const x2 = W * 0.88;
  const y2 = H * 0.78;
  const r2 = Math.max(6, Math.min(W, H) * 0.018);
  const glow2 = ctx.createRadialGradient(x2, y2, r2*0.2, x2, y2, r2*3);
  glow2.addColorStop(0, "rgba(220,120,80,0.10)");
  glow2.addColorStop(1, "rgba(220,120,80,0)");
  ctx.fillStyle = glow2;
  ctx.beginPath();
  ctx.arc(x2, y2, r2*3, 0, Math.PI*2);
  ctx.fill();
  ctx.fillStyle = "#c47a5a";
  ctx.beginPath();
  ctx.arc(x2, y2, r2, 0, Math.PI*2);
  ctx.fill();
  // 极冠
  ctx.fillStyle = "rgba(255,240,230,0.5)";
  ctx.beginPath();
  ctx.arc(x2, y2 - r2*0.7, r2*0.3, 0, Math.PI*2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x2, y2 + r2*0.7, r2*0.3, 0, Math.PI*2);
  ctx.fill();
}

// 背景小月亮，增加空间感
function drawMoon() {
  const mx = W * 0.84;
  const my = H * 0.16;
  const mr = Math.max(14, Math.min(W, H) * 0.035);
  const glow = ctx.createRadialGradient(mx, my, mr*0.2, mx, my, mr*2.5);
  glow.addColorStop(0, "rgba(200,220,255,0.18)");
  glow.addColorStop(1, "rgba(200,220,255,0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(mx, my, mr*2.5, 0, Math.PI*2);
  ctx.fill();

  ctx.fillStyle = "#cdd6e4";
  ctx.beginPath();
  ctx.arc(mx, my, mr, 0, Math.PI*2);
  ctx.fill();

  // 环形山
  ctx.fillStyle = "rgba(160,170,190,0.5)";
  const craters = [[0.3, -0.2, 0.18], [-0.4, 0.25, 0.12], [0.1, 0.45, 0.08], [0.55, 0.1, 0.1]];
  for (const [cx, cy, cr] of craters) {
    ctx.beginPath();
    ctx.arc(mx + cx*mr, my + cy*mr, cr*mr, 0, Math.PI*2);
    ctx.fill();
  }
}

function drawPlanet(r) {
  const scale = getScale(r);
  const c = worldToScreen(r, 0, 0);
  const rad = PLANET_R * scale;
  if (rad < 3) return;
  // 大气光晕
  const atmoRad = (PLANET_R + ATM_HEIGHT) * scale;
  if (atmoRad > 2) {
    const grd = ctx.createRadialGradient(c.x, c.y, rad*0.9, c.x, c.y, atmoRad);
    grd.addColorStop(0, "rgba(80,150,255,0.25)");
    grd.addColorStop(0.7, "rgba(80,150,255,0.08)");
    grd.addColorStop(1, "rgba(80,150,255,0)");
    ctx.fillStyle = grd;
    ctx.beginPath();
    ctx.arc(c.x, c.y, atmoRad, 0, Math.PI*2);
    ctx.fill();
  }
  // 星球本体
  const body = ctx.createRadialGradient(c.x-rad*0.2, c.y-rad*0.3, rad*0.1, c.x, c.y, rad);
  body.addColorStop(0, "#4a7fb5");
  body.addColorStop(0.55, "#2a4d7a");
  body.addColorStop(1, "#0f2340");
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(c.x, c.y, rad, 0, Math.PI*2);
  ctx.fill();

  // 大气边缘光
  if (rad > 30) {
    ctx.strokeStyle = "rgba(140,200,255,0.20)";
    ctx.lineWidth = Math.max(1.5, rad*0.015);
    ctx.beginPath();
    ctx.arc(c.x, c.y, rad - ctx.lineWidth/2, 0, Math.PI*2);
    ctx.stroke();
  }

  // 地表纹理
  ctx.save();
  ctx.beginPath();
  ctx.arc(c.x, c.y, rad, 0, Math.PI*2);
  ctx.clip();
  ctx.strokeStyle = "rgba(255,255,255,0.05)";
  ctx.lineWidth = 1;
  for (let i=0;i<10;i++) {
    const ang = i*0.6 + homeRot;
    ctx.beginPath();
    ctx.moveTo(c.x + Math.cos(ang)*rad*0.5, c.y + Math.sin(ang)*rad*0.5);
    ctx.lineTo(c.x + Math.cos(ang)*rad*1.2, c.y + Math.sin(ang)*rad*1.2);
    ctx.stroke();
  }
  // 极冠与大陆色块（缩放够大时才显示）
  if (rad > 60) {
    ctx.fillStyle = "rgba(230,240,255,0.22)";
    ctx.beginPath();
    ctx.arc(c.x, c.y - rad*0.82, rad*0.14, 0, Math.PI*2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(c.x, c.y + rad*0.82, rad*0.14, 0, Math.PI*2);
    ctx.fill();

    const landColors = ["rgba(90,150,100,0.12)", "rgba(120,160,90,0.10)", "rgba(160,140,90,0.08)", "rgba(80,130,110,0.10)"];
    for (let i=0;i<14;i++) {
      const ang = i * 1.31 + 0.4;
      const rr = rad * (0.45 + 0.35 * ((i*5)%11)/11);
      const cx = c.x + Math.cos(ang)*rr;
      const cy = c.y + Math.sin(ang)*rr;
      const cw = rad * (0.10 + 0.07 * (i%4));
      const ch = rad * (0.05 + 0.04 * (i%3));
      ctx.fillStyle = landColors[i % landColors.length];
      ctx.beginPath();
      ctx.ellipse(cx, cy, cw, ch, ang, 0, Math.PI*2);
      ctx.fill();
    }
    // 城市灯光
    ctx.fillStyle = "rgba(255,230,150,0.5)";
    for (let i=0;i<18;i++) {
      const ang = i * 2.1 + 0.2;
      const rr = rad * (0.78 + 0.12 * ((i*7)%9)/9);
      const cx = c.x + Math.cos(ang)*rr;
      const cy = c.y + Math.sin(ang)*rr;
      ctx.beginPath();
      ctx.arc(cx, cy, Math.max(0.8, rad*0.008), 0, Math.PI*2);
      ctx.fill();
    }
  }
  // 地表环形山 / 陨石坑（缩放够大时才显示）
  if (rad > 60) {
    for (let i=0;i<26;i++) {
      const ang = i * 2.399 + 0.3 + homeRot;
      const rr = rad * (0.72 + 0.22 * ((i*7)%10)/10);
      const cx = c.x + Math.cos(ang)*rr;
      const cy = c.y + Math.sin(ang)*rr;
      const cr = Math.max(1, rad * (0.006 + 0.012 * (i%4)/3));
      ctx.strokeStyle = "rgba(255,255,255,0.08)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(cx, cy, cr, 0, Math.PI*2);
      ctx.stroke();
    }
    // 大气云层（带缓慢飘动）
    const cloudT = performance.now() / 10000;
    for (let i=0;i<20;i++) {
      const ang = i * 0.9 + cloudT + 0.2 + homeRot;
      const rr = rad * (0.94 + 0.03 * ((i*3)%5)/5);
      const cx = c.x + Math.cos(ang)*rr;
      const cy = c.y + Math.sin(ang)*rr;
      const cw = Math.max(4, rad * (0.03 + 0.025 * (i%4)));
      const ch = Math.max(1.5, rad * 0.008);
      ctx.fillStyle = "rgba(255,255,255,0.06)";
      ctx.beginPath();
      ctx.ellipse(cx, cy, cw, ch, ang, 0, Math.PI*2);
      ctx.fill();
    }
  }
  ctx.restore();
  // 发射台与塔架
  const pad = worldToScreen(r, 0, PLANET_R);
  ctx.fillStyle = "#667788";
  ctx.fillRect(pad.x-16, pad.y-6, 32, 6);
  ctx.fillStyle = "#8899aa";
  ctx.fillRect(pad.x+14, pad.y-46, 4, 46);
  ctx.fillRect(pad.x-18, pad.y-46, 4, 46);
  ctx.fillStyle = "#ffd27e";
  ctx.fillRect(pad.x+15, pad.y-44, 2, 2);
  ctx.fillRect(pad.x-17, pad.y-44, 2, 2);
}

function drawMuna(r) {
  const mp = getMoonPos();
  const s = worldToScreen(r, mp.x, mp.y);
  const mr = MOON.radius * getScale(r);
  if (mr < 1.5) return;
  // 淡淡的光晕
  const glow = ctx.createRadialGradient(s.x, s.y, mr*0.2, s.x, s.y, mr*2.2);
  glow.addColorStop(0, "rgba(200,210,230,0.20)");
  glow.addColorStop(1, "rgba(200,210,230,0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(s.x, s.y, mr*2.2, 0, Math.PI*2);
  ctx.fill();
  // 球体
  const body = ctx.createRadialGradient(s.x-mr*0.2, s.y-mr*0.2, mr*0.1, s.x, s.y, mr);
  body.addColorStop(0, "#d8dde8");
  body.addColorStop(0.7, "#9aa5b5");
  body.addColorStop(1, "#5a6575");
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(s.x, s.y, mr, 0, Math.PI*2);
  ctx.fill();
  // 环形山
  ctx.fillStyle = "rgba(90,100,115,0.5)";
  const craters = [[0.3,-0.2,0.16],[-0.35,0.25,0.12],[0.1,0.4,0.08],[0.5,0.15,0.09],[-0.1,-0.45,0.07],[0.55,-0.35,0.06],[-0.55,0.05,0.05],[0.05,0.1,0.04]];
  for (const [cx, cy, cr] of craters) {
    const a = Math.atan2(cy, cx) + moonRot;
    const rr = Math.hypot(cx, cy);
    ctx.beginPath();
    ctx.arc(s.x + Math.cos(a)*rr*mr, s.y + Math.sin(a)*rr*mr, cr*mr, 0, Math.PI*2);
    ctx.fill();
  }
  // 名字
  ctx.font = "11px sans-serif";
  ctx.fillStyle = "rgba(255,255,255,0.7)";
  ctx.fillText(MOON.name, s.x + mr + 6, s.y - mr - 4);
}

function drawMinmus(r) {
  const mp = getMinmusPos();
  const s = worldToScreen(r, mp.x, mp.y);
  const mr = MINMUS.radius * getScale(r);
  if (mr < 1.5) return;
  const glow = ctx.createRadialGradient(s.x, s.y, mr*0.2, s.x, s.y, mr*2.2);
  glow.addColorStop(0, "rgba(180,230,180,0.20)");
  glow.addColorStop(1, "rgba(180,230,180,0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(s.x, s.y, mr*2.2, 0, Math.PI*2);
  ctx.fill();
  const body = ctx.createRadialGradient(s.x-mr*0.2, s.y-mr*0.2, mr*0.1, s.x, s.y, mr);
  body.addColorStop(0, "#d8f0d8");
  body.addColorStop(0.7, "#9ac79a");
  body.addColorStop(1, "#4a7a5a");
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(s.x, s.y, mr, 0, Math.PI*2);
  ctx.fill();
  ctx.fillStyle = "rgba(70,110,80,0.5)";
  const minCraters = [[0.3,-0.2,0.12],[-0.35,0.25,0.1],[0.1,0.4,0.07],[-0.1,-0.4,0.06],[0.5,0.1,0.05]];
  for (const [cx, cy, cr] of minCraters) {
    const a = Math.atan2(cy, cx) + minmusRot;
    const rr = Math.hypot(cx, cy);
    ctx.beginPath();
    ctx.arc(s.x + Math.cos(a)*rr*mr, s.y + Math.sin(a)*rr*mr, cr*mr, 0, Math.PI*2);
    ctx.fill();
  }
  ctx.font = "11px sans-serif";
  ctx.fillStyle = "rgba(255,255,255,0.7)";
  ctx.fillText(MINMUS.name, s.x + mr + 6, s.y - mr - 4);
}

function drawDunaBody(r) {
  const dp = getDunaPos();
  const s = worldToScreen(r, dp.x, dp.y);
  const dr = DUNA.radius * getScale(r);
  if (dr < 1.5) return;
  const glow = ctx.createRadialGradient(s.x, s.y, dr*0.2, s.x, s.y, dr*2.2);
  glow.addColorStop(0, "rgba(220,120,80,0.15)");
  glow.addColorStop(1, "rgba(220,120,80,0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(s.x, s.y, dr*2.2, 0, Math.PI*2);
  ctx.fill();
  const body = ctx.createRadialGradient(s.x-dr*0.2, s.y-dr*0.2, dr*0.1, s.x, s.y, dr);
  body.addColorStop(0, "#e8b090");
  body.addColorStop(0.7, "#b07050");
  body.addColorStop(1, "#5a3020");
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(s.x, s.y, dr, 0, Math.PI*2);
  ctx.fill();
  // 表面纹理随自转缓慢移动
  ctx.fillStyle = "rgba(120,60,40,0.4)";
  const dunaSpots = [[0.3,-0.25,0.12],[-0.35,0.2,0.09],[0.1,0.4,0.07],[-0.15,-0.4,0.06]];
  for (const [cx, cy, cr] of dunaSpots) {
    const a = Math.atan2(cy, cx) + dunaRot;
    const rr = Math.hypot(cx, cy);
    ctx.beginPath();
    ctx.arc(s.x + Math.cos(a)*rr*dr, s.y + Math.sin(a)*rr*dr, cr*dr, 0, Math.PI*2);
    ctx.fill();
  }
  ctx.font = "11px sans-serif";
  ctx.fillStyle = "rgba(255,255,255,0.7)";
  ctx.fillText(DUNA.name, s.x + dr + 6, s.y - dr - 4);
}

function drawTrajectory(r) {
  if (!trajectoryPoints.length) return;
  ctx.setLineDash([6,5]);
  ctx.beginPath();
  let first = true;
  for (const p of trajectoryPoints) {
    const s = worldToScreen(r, p.x, p.y);
    if (first) { ctx.moveTo(s.x, s.y); first=false; }
    else ctx.lineTo(s.x, s.y);
  }
  // 外层柔光
  ctx.strokeStyle = "rgba(255,255,120,0.12)";
  ctx.lineWidth = 6;
  ctx.stroke();
  // 主轨迹线
  ctx.strokeStyle = "rgba(255,255,120,0.55)";
  ctx.lineWidth = 1.8;
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawRocket(r) {
  const scale = getScale(r);
  const s = worldToScreen(r, r.x, r.y);
  // 即使缩得很远，也保证火箭本体有可辨识大小
  const len = Math.max(22, 4.2 * Math.min(scale, 3.5)); // 视觉长度（像素）
  const wid = Math.max(8, 1.6 * Math.min(scale, 3.5));
  // 本地坐标：+Y 为火箭头方向（在画布上由于 y 翻转，需要处理）
  // 世界坐标 y 向上，canvas y 向下；旋转角度基于世界坐标。
  // 绘制时把世界方向映射到屏幕：x同向，y反向。
  ctx.save();
  ctx.translate(s.x, s.y);
  // 屏幕旋转：让火箭本地 +Y 指向世界角度 r.angle（世界 Y 向上，屏幕 Y 向下）
  ctx.rotate(Math.PI/2 - r.angle);
  ctx.scale(1, -1); // 让 +y 向上

  const L = len;
  const W2 = wid/2;
  const showS1 = r.stages[0] && !r.stages[0].decoupled;
  const showS2 = r.stages[1] && !r.stages[1].decoupled;
  const showS3 = r.stages[2] && !r.stages[2].decoupled;
  const st = activeStage(r);

  // 三级火箭纵向布局（本地坐标 +Y 向上）
  const s1Y = -L*0.45;
  const s2Y = L*0.10;
  const s3Y = L*0.50;
  let flameY = s3Y;
  if (showS1) flameY = -L*0.4;
  else if (showS2) flameY = s2Y;
  else if (showS3) flameY = s3Y;
  const noseBase = showS3 ? s3Y : s2Y;

  // 尾焰：画在仍然存在的最低一级底部
  if (!r.crashed && st && st.fuel > 0 && r.throttle > 0) {
    const flameLen = (10 + Math.random()*12) * r.throttle;
    ctx.fillStyle = "rgba(255,180,60,0.9)";
    ctx.beginPath();
    ctx.moveTo(-W2*0.5, flameY);
    ctx.lineTo(W2*0.5, flameY);
    ctx.lineTo(0, flameY - flameLen);
    ctx.closePath();
    ctx.fill();
    // 外层高温焰
    ctx.fillStyle = "rgba(120,200,255,0.35)";
    ctx.beginPath();
    ctx.moveTo(-W2*0.35, flameY);
    ctx.lineTo(W2*0.35, flameY);
    ctx.lineTo(0, flameY - flameLen*1.6);
    ctx.closePath();
    ctx.fill();
  }
  // 第三级（深空级）
  if (showS3) {
    ctx.fillStyle = "#b39ddb";
    ctx.fillRect(-W2*0.7, s3Y, W2*1.4, L*0.35);
  }
  // 第二级（上面级）
  if (showS2) {
    ctx.fillStyle = "#7ec8ff";
    ctx.fillRect(-W2*0.7, s2Y, W2*1.4, L*0.35);
  }
  // 第一级
  if (showS1) {
    ctx.fillStyle = "#e4572e";
    ctx.fillRect(-W2, s1Y, W2*2, L*0.5);
  }
  // 发动机喷管与尾翼（第一级底部）
  if (showS1) {
    ctx.fillStyle = "#555";
    ctx.fillRect(-W2*0.5, s1Y - L*0.06, W2*1.0, L*0.06);
    ctx.fillStyle = "#888";
    ctx.fillRect(-W2*0.7, s1Y - L*0.10, W2*1.4, L*0.04);
    // 尾翼
    ctx.fillStyle = "#a33";
    ctx.beginPath();
    ctx.moveTo(-W2*1.0, s1Y + L*0.05);
    ctx.lineTo(-W2*1.6, s1Y - L*0.12);
    ctx.lineTo(-W2*0.9, s1Y - L*0.05);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(W2*1.0, s1Y + L*0.05);
    ctx.lineTo(W2*1.6, s1Y - L*0.12);
    ctx.lineTo(W2*0.9, s1Y - L*0.05);
    ctx.closePath();
    ctx.fill();
  }
  // 箭体高光
  ctx.fillStyle = "rgba(255,255,255,0.12)";
  ctx.fillRect(-W2*0.8, showS1 ? s1Y : (showS2 ? s2Y : s3Y), W2*0.35, showS1 ? L*0.5 : L*0.35);
  // 固体助推器（画在第一级两侧）
  if (r.boosters && r.boosters.enabled && !r.boosters.jettisoned && r.boosters.count > 0) {
    ctx.fillStyle = "#c8c8c8";
    ctx.strokeStyle = "#666";
    ctx.lineWidth = 1;
    const bW = W2 * 0.65;
    const bH = L * 0.38;
    const side = W2 * 1.5;
    const count = Math.min(r.boosters.count, 4);
    for (let i = 0; i < count; i++) {
      const dir = (i % 2 === 0) ? -1 : 1;
      const layer = Math.floor(i / 2);
      const offX = dir * (side + layer * bW * 1.1);
      const y = -L * 0.18;
      ctx.fillRect(offX - bW/2, y - bH/2, bW, bH);
      ctx.strokeRect(offX - bW/2, y - bH/2, bW, bH);
    }
  }
  // 附加部件
  if (r.parts) {
    if (r.parts.fairing) {
      ctx.fillStyle = "rgba(240,240,240,0.45)";
      ctx.fillRect(-W2*0.9, noseBase - L*0.05, W2*1.8, L*0.55);
    }
    if (r.parts.solar) {
      ctx.fillStyle = "#3a6ea5";
      ctx.fillRect(-W2*1.9, noseBase + L*0.02, W2*0.7, L*0.28);
      ctx.fillRect(W2*1.2, noseBase + L*0.02, W2*0.7, L*0.28);
    }
    if (r.parts.docking) {
      ctx.strokeStyle = "#aaa";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, noseBase + L*0.45, W2*0.45, 0, Math.PI*2);
      ctx.stroke();
    }
    if (r.parts.legs) {
      ctx.strokeStyle = "#999";
      ctx.lineWidth = 2;
      const legBase = showS1 ? s1Y : (showS2 ? s2Y : s3Y);
      ctx.beginPath();
      ctx.moveTo(-W2*1.3, legBase);
      ctx.lineTo(-W2*0.4, legBase - L*0.15);
      ctx.moveTo(W2*1.3, legBase);
      ctx.lineTo(W2*0.4, legBase - L*0.15);
      ctx.stroke();
    }
    if (r.parts.antenna) {
      ctx.strokeStyle = "#ccc";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, noseBase + L*0.42);
      ctx.lineTo(0, noseBase + L*0.62);
      ctx.stroke();
      ctx.fillStyle = "#ddd";
      ctx.beginPath();
      ctx.arc(0, noseBase + L*0.62, 2, 0, Math.PI*2);
      ctx.fill();
    }
    if (r.parts.science) {
      ctx.fillStyle = "#f0e68c";
      ctx.fillRect(-W2*1.1, noseBase + L*0.18, W2*0.5, L*0.14);
    }
    if (r.parts.rcsTank) {
      ctx.fillStyle = "#aaa";
      ctx.fillRect(W2*1.1, noseBase + L*0.18, W2*0.5, L*0.22);
    }
  }

  // 头锥（位于当前最上级顶部）
  ctx.fillStyle = "#f0f0f0";
  ctx.beginPath();
  ctx.moveTo(0, noseBase + L*0.45);
  ctx.lineTo(-W2*0.7, noseBase);
  ctx.lineTo(W2*0.7, noseBase);
  ctx.closePath();
  ctx.fill();
  // 舷窗
  ctx.fillStyle = "#0a1a2a";
  ctx.beginPath();
  ctx.arc(0, noseBase + L*0.16, W2*0.35, 0, Math.PI*2);
  ctx.fill();
  ctx.restore();
}

// 在火箭周围画一个姿态指示环，远距离也能看清机头方向
function drawAttitudeIndicator(r) {
  const s = worldToScreen(r, r.x, r.y);
  const R = 32;
  const scale = getScale(r);

  // 环
  ctx.strokeStyle = "rgba(255,255,255,0.30)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(s.x, s.y, R, 0, Math.PI*2);
  ctx.stroke();

  // 机头方向（黄色箭头）
  const nx = Math.cos(r.angle);
  const ny = -Math.sin(r.angle); // 世界 Y 向上 -> 屏幕 Y 向下
  const ang = Math.atan2(ny, nx);
  ctx.strokeStyle = "#ffd27e";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(s.x + nx*R*0.35, s.y + ny*R*0.35);
  ctx.lineTo(s.x + nx*R, s.y + ny*R);
  ctx.stroke();
  ctx.fillStyle = "#ffd27e";
  ctx.beginPath();
  const tx = s.x + nx*(R+7);
  const ty = s.y + ny*(R+7);
  ctx.moveTo(tx, ty);
  ctx.lineTo(tx - 9*Math.cos(ang-0.45), ty - 9*Math.sin(ang-0.45));
  ctx.lineTo(tx - 9*Math.cos(ang+0.45), ty - 9*Math.sin(ang+0.45));
  ctx.closePath();
  ctx.fill();

  // 速度方向标记（绿色小三角）
  const sp = Math.hypot(r.vx, r.vy);
  if (sp > 0.01) {
    const vnx = r.vx/sp;
    const vny = -r.vy/sp;
    const vang = Math.atan2(vny, vnx);
    const vx2 = s.x + vnx*R;
    const vy2 = s.y + vny*R;
    ctx.fillStyle = "#7dff9a";
    ctx.beginPath();
    ctx.moveTo(vx2, vy2);
    ctx.lineTo(vx2 - 8*Math.cos(vang-0.5), vy2 - 8*Math.sin(vang-0.5));
    ctx.lineTo(vx2 - 8*Math.cos(vang+0.5), vy2 - 8*Math.sin(vang+0.5));
    ctx.closePath();
    ctx.fill();
  }

  // 如果缩放很小，额外画一个“NOSE”小标签
  if (scale < 0.8) {
    ctx.font = "bold 11px sans-serif";
    ctx.fillStyle = "rgba(255,210,126,0.85)";
    ctx.fillText("机头", s.x + nx*(R+16) - 14, s.y + ny*(R+16) + 4);
  }
}

function drawVelocityVector(r) {
  const s = worldToScreen(r, r.x, r.y);
  const vx = r.vx, vy = r.vy;
  const sp = Math.hypot(vx, vy);
  if (sp < 0.001) return;
  const dx = vx / sp;
  const dy = -vy / sp; // 屏幕方向
  // 固定最小长度，远处也清晰；速度越快稍微更长
  const len = Math.max(72, Math.min(190, 40 + sp * 22));
  const ex = s.x + dx * len;
  const ey = s.y + dy * len;
  const ang = Math.atan2(dy, dx);

  // 黑色描边，增强对比
  ctx.lineCap = "round";
  ctx.strokeStyle = "rgba(0,0,0,0.65)";
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(s.x, s.y);
  ctx.lineTo(ex, ey);
  ctx.stroke();

  // 主速度线
  ctx.strokeStyle = "#7dff9a";
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(s.x, s.y);
  ctx.lineTo(ex, ey);
  ctx.stroke();

  // 箭头
  const as = 13;
  ctx.fillStyle = "#7dff9a";
  ctx.beginPath();
  ctx.moveTo(ex, ey);
  ctx.lineTo(ex - as*Math.cos(ang-0.45), ey - as*Math.sin(ang-0.45));
  ctx.lineTo(ex - as*Math.cos(ang+0.45), ey - as*Math.sin(ang+0.45));
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "rgba(0,0,0,0.5)";
  ctx.lineWidth = 2;
  ctx.stroke();

  // 速度标签
  ctx.font = "bold 15px sans-serif";
  ctx.fillStyle = "#7dff9a";
  ctx.fillText("v", ex + 12, ey - 10);
  ctx.lineCap = "butt";
}

// ===== 轨道地图视图 =====
function soiRadius(body, parentMu) {
  if (!body.mu || body.mu <= 0) return 0;
  return body.orbitR * Math.pow(body.mu / parentMu, 0.4);
}

function getMapScale() {
  if (!rocket) return 0.1;
  const rr = Math.hypot(rocket.x, rocket.y);
  const orb = orbitalElements(rocket);
  const maxR = Math.max(PLANET_R * 1.4, rr * 1.15, orb.apoapsis ? orb.apoapsis * 1.1 : 0);
  return Math.min(W, H) * 0.16 / maxR;
}

function mapWorldToScreen(wx, wy) {
  const scale = getMapScale();
  return { x: wx * scale + W/2, y: -wy * scale + H/2, scale };
}

function drawMap() {
  if (!rocket) return;
  const scale = getMapScale();
  const c = mapWorldToScreen(0, 0);
  const rad = PLANET_R * scale;

  // 大气圈
  const atmoRad = (PLANET_R + ATM_HEIGHT) * scale;
  if (atmoRad > 2) {
    const grd = ctx.createRadialGradient(c.x, c.y, rad*0.9, c.x, c.y, atmoRad);
    grd.addColorStop(0, "rgba(80,150,255,0.20)");
    grd.addColorStop(0.7, "rgba(80,150,255,0.06)");
    grd.addColorStop(1, "rgba(80,150,255,0)");
    ctx.fillStyle = grd;
    ctx.beginPath();
    ctx.arc(c.x, c.y, atmoRad, 0, Math.PI*2);
    ctx.fill();
  }

  // 星球
  const body = ctx.createRadialGradient(c.x-rad*0.2, c.y-rad*0.3, rad*0.1, c.x, c.y, rad);
  body.addColorStop(0, "#4a7fb5");
  body.addColorStop(0.55, "#2a4d7a");
  body.addColorStop(1, "#0f2340");
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(c.x, c.y, rad, 0, Math.PI*2);
  ctx.fill();

  // Muna 轨道与位置
  const moonOrbitR = MOON.orbitR * scale;
  ctx.strokeStyle = "rgba(200,210,230,0.25)";
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 6]);
  ctx.beginPath();
  ctx.arc(c.x, c.y, moonOrbitR, 0, Math.PI*2);
  ctx.stroke();
  ctx.setLineDash([]);
  const mp = getMoonPos();
  const ms = mapWorldToScreen(mp.x, mp.y);
  const mr = MOON.radius * scale;
  ctx.fillStyle = "#b8c0cc";
  ctx.beginPath();
  ctx.arc(ms.x, ms.y, Math.max(3, mr), 0, Math.PI*2);
  ctx.fill();
  ctx.font = "10px sans-serif";
  ctx.fillStyle = "rgba(255,255,255,0.6)";
  ctx.fillText(MOON.name, ms.x + 8, ms.y - 8);
  const munaSoi = soiRadius(MOON, MU) * scale;
  if (munaSoi > 2) {
    ctx.strokeStyle = "rgba(200,210,230,0.25)";
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 4]);
    ctx.beginPath();
    ctx.arc(ms.x, ms.y, munaSoi, 0, Math.PI*2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Minmus 轨道与位置
  const minOrbitR = MINMUS.orbitR * scale;
  ctx.strokeStyle = "rgba(160,220,160,0.20)";
  ctx.lineWidth = 1;
  ctx.setLineDash([3, 7]);
  ctx.beginPath();
  ctx.arc(c.x, c.y, minOrbitR, 0, Math.PI*2);
  ctx.stroke();
  ctx.setLineDash([]);
  const mpMin = getMinmusPos();
  const msMin = mapWorldToScreen(mpMin.x, mpMin.y);
  const mrMin = MINMUS.radius * scale;
  ctx.fillStyle = "#9ac79a";
  ctx.beginPath();
  ctx.arc(msMin.x, msMin.y, Math.max(2.5, mrMin), 0, Math.PI*2);
  ctx.fill();
  ctx.font = "10px sans-serif";
  ctx.fillStyle = "rgba(255,255,255,0.6)";
  ctx.fillText(MINMUS.name, msMin.x + 8, msMin.y - 8);
  const minSoi = soiRadius(MINMUS, MU) * scale;
  if (minSoi > 2) {
    ctx.strokeStyle = "rgba(160,220,160,0.25)";
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 4]);
    ctx.beginPath();
    ctx.arc(msMin.x, msMin.y, minSoi, 0, Math.PI*2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Duna 轨道与位置（远景目标）
  const dunaOrbitR = DUNA.orbitR * scale;
  ctx.strokeStyle = "rgba(220,140,100,0.15)";
  ctx.lineWidth = 1;
  ctx.setLineDash([2, 8]);
  ctx.beginPath();
  ctx.arc(c.x, c.y, dunaOrbitR, 0, Math.PI*2);
  ctx.stroke();
  ctx.setLineDash([]);
  const dpDuna = getDunaPos();
  const sDuna = mapWorldToScreen(dpDuna.x, dpDuna.y);
  const rDuna = DUNA.radius * scale;
  ctx.fillStyle = "#c47a5a";
  ctx.beginPath();
  ctx.arc(sDuna.x, sDuna.y, Math.max(2, rDuna), 0, Math.PI*2);
  ctx.fill();
  ctx.font = "10px sans-serif";
  ctx.fillStyle = "rgba(255,255,255,0.6)";
  ctx.fillText(DUNA.name, sDuna.x + 8, sDuna.y - 8);
  const dunaSoi = soiRadius(DUNA, MU) * scale;
  if (dunaSoi > 2) {
    ctx.strokeStyle = "rgba(220,140,100,0.25)";
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 4]);
    ctx.beginPath();
    ctx.arc(sDuna.x, sDuna.y, dunaSoi, 0, Math.PI*2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // 轨道线
  if (settings.showTrajectory && trajectoryPoints.length) {
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    let first = true;
    for (const p of trajectoryPoints) {
      const sp = mapWorldToScreen(p.x, p.y);
      if (first) { ctx.moveTo(sp.x, sp.y); first = false; }
      else ctx.lineTo(sp.x, sp.y);
    }
    ctx.strokeStyle = "rgba(255,255,120,0.16)";
    ctx.lineWidth = 6;
    ctx.stroke();
    ctx.strokeStyle = "rgba(255,255,120,0.8)";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // 火箭位置图标
  const s = mapWorldToScreen(rocket.x, rocket.y);
  if (vesselIndex === 0) {
    ctx.strokeStyle = "#ffd27e";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(s.x, s.y, 22, 0, Math.PI*2);
    ctx.stroke();
  }
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(-rocket.angle);
  ctx.fillStyle = "#ffd27e";
  ctx.strokeStyle = "#000";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(16, 0);
  ctx.lineTo(-9, -8);
  ctx.lineTo(-9, 8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // 速度向量（小）
  const spd = Math.hypot(rocket.vx, rocket.vy);
  if (spd > 0.01) {
    const len = Math.max(24, spd * 14);
    const dx = rocket.vx / spd * len;
    const dy = -rocket.vy / spd * len;
    ctx.strokeStyle = "#7dff9a";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(s.x, s.y);
    ctx.lineTo(s.x + dx, s.y + dy);
    ctx.stroke();
  }

  // 所有在轨飞行器/载荷（受控火箭已单独绘制）
  const entries = getAllVesselEntries();
  for (let i = 0; i < entries.length; i++) {
    const e = entries[i];
    if (e.kind === "activeRocket") continue;
    const d = e.data;
    if (!d) continue;
    const sp = mapWorldToScreen(d.x, d.y);
    const isStation = d.type === "station" || (typeof d.name === "string" && d.name.indexOf("空间站") >= 0);
    ctx.fillStyle = d.relay ? "#ffaa55" : (isStation ? "#ffd27e" : "#6ec6ff");
    const r = isStation ? 5 : 3;
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, r, 0, Math.PI*2);
    ctx.fill();
    if (vesselIndex === i) {
      ctx.strokeStyle = "#ffd27e";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, 7, 0, Math.PI*2);
      ctx.stroke();
    }
  }

  // 机动节点
  if (showNode) {
    const rr = Math.hypot(rocket.x, rocket.y);
    const spd = Math.hypot(rocket.vx, rocket.vy);
    const circV = Math.sqrt(MU / rr);
    const dv = Math.abs(spd - circV) * 1000;
    ctx.fillStyle = "#c39bd3";
    ctx.strokeStyle = "#c39bd3";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(s.x, s.y, 12, 0, Math.PI*2);
    ctx.stroke();
    ctx.font = "bold 12px sans-serif";
    ctx.fillText("节点", s.x + 18, s.y - 18);
    ctx.font = "11px sans-serif";
    ctx.fillText("建议 Δv " + dv.toFixed(0) + " m/s", s.x + 18, s.y - 4);
  }

  // 标注
  ctx.font = "bold 13px sans-serif";
  ctx.fillStyle = "#ffd27e";
  ctx.fillText(vesselName(), s.x + 18, s.y - 14);
  ctx.fillStyle = "rgba(255,255,255,0.6)";
  ctx.font = "11px sans-serif";
  ctx.fillText("轨道地图", 14, 30);
}

function drawGlobalMap() {
  ctx.clearRect(0, 0, W, H);
  drawStarfield();
  drawMoon();
  drawDistantPlanet();

  const maxR = DUNA.orbitR * 1.15;
  const scale = Math.min(W, H) * 0.34 / maxR * zoomLevel;
  const cx = W/2, cy = H/2;
  const toX = (wx) => cx + wx * scale;
  const toY = (wy) => cy - wy * scale;

  // 行星
  const rad = PLANET_R * scale;
  if (rad > 1) {
    const body = ctx.createRadialGradient(cx-rad*0.2, cy-rad*0.2, rad*0.1, cx, cy, rad);
    body.addColorStop(0, "#4a7fb5");
    body.addColorStop(0.55, "#2a4d7a");
    body.addColorStop(1, "#0f2340");
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI*2);
    ctx.fill();
  }

  // 天体轨道
  const bodies = [
    { def: MOON, pos: getMoonPos(), color: "rgba(200,210,230,0.5)" },
    { def: MINMUS, pos: getMinmusPos(), color: "rgba(160,220,160,0.5)" },
    { def: DUNA, pos: getDunaPos(), color: "rgba(220,140,100,0.5)" },
  ];
  for (const b of bodies) {
    const orbitR = b.def.orbitR * scale;
    ctx.strokeStyle = b.color;
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 5]);
    ctx.beginPath();
    ctx.arc(cx, cy, orbitR, 0, Math.PI*2);
    ctx.stroke();
    ctx.setLineDash([]);
    const bx = toX(b.pos.x), by = toY(b.pos.y);
    const br = Math.max(2, b.def.radius * scale);
    ctx.fillStyle = b.color.replace("0.5", "0.9");
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI*2);
    ctx.fill();
    ctx.font = "10px sans-serif";
    ctx.fillStyle = "rgba(255,255,255,0.7)";
    ctx.fillText(b.def.name, bx + 8, by - 8);
  }

  // 所有在轨飞行器/载荷（当前受控火箭由下方单独绘制）
  const entries = getAllVesselEntries();
  for (let i = 0; i < entries.length; i++) {
    const e = entries[i];
    if (!e.data || e.kind === "activeRocket") continue;
    const sx = toX(e.data.x), sy = toY(e.data.y);
    ctx.fillStyle = e.data.relay ? "#ffaa55" : ((e.kind === "activeRocket" || e.kind === "rocket") ? "#ff9d7e" : "#6ec6ff");
    ctx.beginPath();
    ctx.arc(sx, sy, 3, 0, Math.PI*2);
    ctx.fill();
    if (vesselIndex === i) {
      ctx.strokeStyle = "#ffd27e";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sx, sy, 7, 0, Math.PI*2);
      ctx.stroke();
    }
  }

  // 当前火箭 / 停放火箭
  const displayRocket = rocket || getRockets()[0];
  if (displayRocket) {
    const rx = toX(displayRocket.x), ry = toY(displayRocket.y);
    ctx.fillStyle = "#ffd27e";
    ctx.beginPath();
    ctx.arc(rx, ry, 5, 0, Math.PI*2);
    ctx.fill();
    if (rocket && vesselIndex === 0) {
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(rx, ry, 9, 0, Math.PI*2);
      ctx.stroke();
    }
    ctx.font = "bold 12px sans-serif";
    ctx.fillText(vesselName(), rx + 8, ry - 8);
  }

  ctx.fillStyle = "rgba(255,255,255,0.6)";
  ctx.font = "12px sans-serif";
  ctx.fillText("全局地图（. 关闭，Z/X 缩放）", 14, 30);
}

function getVesselIconType(obj) {
  if (!obj) return "module";
  const t = obj.vehicleType || obj.type || "";
  if (obj.__isSatellite || t === "satellite" || t === "probe" || t === "relay") {
    if (t === "station") return "station";
    return "satellite";
  }
  if (t === "station") return "station";
  if (t === "satellite" || t === "probe" || t === "relay") return "satellite";
  return "rocket";
}

function drawVesselIcon(ctx, x, y, angle, type, color, size) {
  if (!ctx) return;
  size = size || 10;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-(angle || Math.PI / 2));
  ctx.fillStyle = color || "#6ec6ff";
  ctx.strokeStyle = "rgba(255,255,255,0.75)";
  ctx.lineWidth = 1;
  if (type === "rocket") {
    ctx.beginPath();
    ctx.moveTo(size * 1.2, 0);
    ctx.lineTo(-size * 0.7, -size * 0.7);
    ctx.lineTo(-size * 0.4, 0);
    ctx.lineTo(-size * 0.7, size * 0.7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (type === "satellite") {
    ctx.fillRect(-size * 0.35, -size * 0.35, size * 0.7, size * 0.7);
    ctx.strokeRect(-size * 0.35, -size * 0.35, size * 0.7, size * 0.7);
    ctx.fillRect(-size * 1.4, -size * 0.15, size * 0.9, size * 0.3);
    ctx.fillRect(size * 0.5, -size * 0.15, size * 0.9, size * 0.3);
    ctx.strokeRect(-size * 1.4, -size * 0.15, size * 0.9, size * 0.3);
    ctx.strokeRect(size * 0.5, -size * 0.15, size * 0.9, size * 0.3);
  } else if (type === "station") {
    // 空间舱段：圆柱形舱体 + 两端对接端口 + 上下太阳能板，更像空间站模块
    const bodyW = size * 1.8;
    const bodyH = size * 0.7;
    ctx.beginPath();
    ctx.moveTo(-bodyW / 2 + bodyH / 2, -bodyH / 2);
    ctx.lineTo(bodyW / 2 - bodyH / 2, -bodyH / 2);
    ctx.arc(bodyW / 2 - bodyH / 2, 0, bodyH / 2, -Math.PI / 2, Math.PI / 2);
    ctx.lineTo(-bodyW / 2 + bodyH / 2, bodyH / 2);
    ctx.arc(-bodyW / 2 + bodyH / 2, 0, bodyH / 2, Math.PI / 2, -Math.PI / 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // 两端对接端口
    ctx.fillRect(-bodyW / 2 - size * 0.28, -size * 0.2, size * 0.28, size * 0.4);
    ctx.fillRect(bodyW / 2, -size * 0.2, size * 0.28, size * 0.4);
    // 太阳能板（上下两片）
    ctx.fillRect(-size * 0.85, -bodyH / 2 - size * 0.55, size * 0.65, size * 0.5);
    ctx.fillRect(size * 0.2, -bodyH / 2 - size * 0.55, size * 0.65, size * 0.5);
    ctx.fillRect(-size * 0.85, bodyH / 2 + size * 0.05, size * 0.65, size * 0.5);
    ctx.fillRect(size * 0.2, bodyH / 2 + size * 0.05, size * 0.65, size * 0.5);
  } else {
    // 通用模块：小型航天器平台 + 太阳能板 + 天线，更像航天器
    ctx.beginPath();
    ctx.moveTo(size * 0.9, 0);
    ctx.lineTo(size * 0.4, -size * 0.7);
    ctx.lineTo(-size * 0.5, -size * 0.7);
    ctx.lineTo(-size * 0.9, 0);
    ctx.lineTo(-size * 0.5, size * 0.7);
    ctx.lineTo(size * 0.4, size * 0.7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // 太阳能板（左右）
    ctx.fillRect(-size * 1.35, -size * 0.12, size * 0.55, size * 0.24);
    ctx.fillRect(size * 0.8, -size * 0.12, size * 0.55, size * 0.24);
    // 天线
    ctx.strokeStyle = "rgba(255,255,255,0.75)";
    ctx.beginPath();
    ctx.moveTo(size * 0.1, -size * 0.55);
    ctx.lineTo(size * 0.45, -size * 1.05);
    ctx.stroke();
    ctx.fillRect(size * 0.37, -size * 1.2, size * 0.16, size * 0.16);
  }
  ctx.restore();
}

function drawMiniMap() {
  const cv = $("miniMap");
  if (!cv) return;
  const mctx = cv.getContext("2d");
  const w = cv.width, h = cv.height;
  mctx.clearRect(0, 0, w, h);
  mctx.fillStyle = "rgba(3,8,18,0.92)";
  mctx.fillRect(0, 0, w, h);
  const maxR = DUNA.orbitR * 1.15;
  const scale = Math.min(w, h) * 0.38 / maxR;
  const cx = w / 2, cy = h / 2;
  const X = wx => cx + wx * scale;
  const Y = wy => cy - wy * scale;

  // 天体轨道参考线
  mctx.strokeStyle = "rgba(120,160,220,0.25)";
  mctx.lineWidth = 1;
  mctx.setLineDash([3, 3]);
  for (const b of [MOON, MINMUS, DUNA]) {
    mctx.beginPath();
    mctx.arc(cx, cy, b.orbitR * scale, 0, Math.PI * 2);
    mctx.stroke();
  }
  mctx.setLineDash([]);

  // 行星
  const pr = Math.max(2, PLANET_R * scale);
  mctx.fillStyle = "#2a4d7a";
  mctx.beginPath();
  mctx.arc(cx, cy, pr, 0, Math.PI * 2);
  mctx.fill();
  mctx.strokeStyle = "rgba(120,180,255,0.5)";
  mctx.lineWidth = 1;
  mctx.stroke();

  // 星体实时位置
  const bodies = [
    { def: MOON, pos: getMoonPos(), color: "#cfe4ff" },
    { def: MINMUS, pos: getMinmusPos(), color: "#a8e6a0" },
    { def: DUNA, pos: getDunaPos(), color: "#ff9d7e" },
  ];
  for (const b of bodies) {
    const bx = X(b.pos.x), by = Y(b.pos.y);
    mctx.fillStyle = b.color;
    mctx.beginPath();
    mctx.arc(bx, by, Math.max(1.5, b.def.radius * scale), 0, Math.PI * 2);
    mctx.fill();
  }

  // 发射台标记
  const padX = X(0), padY = Y(PLANET_R);
  mctx.fillStyle = "rgba(255,255,255,0.5)";
  mctx.fillRect(padX - 1.5, padY - 1.5, 3, 3);

  // 所有飞行器/载荷位置
  const entries = getAllVesselEntries();
  for (let i = 0; i < entries.length; i++) {
    const e = entries[i];
    if (!e.data) continue;
    const vx = X(e.data.x), vy = Y(e.data.y);
    const isCurrent = (i === vesselIndex);
    mctx.beginPath();
    mctx.arc(vx, vy, isCurrent ? 4 : 2.5, 0, Math.PI * 2);
    mctx.fillStyle = isCurrent ? "#ffd27e" : (e.kind === "activeRocket" || e.kind === "rocket" ? "#ff9d7e" : "#6ec6ff");
    mctx.fill();
    if (isCurrent) {
      mctx.strokeStyle = "#ffffff";
      mctx.lineWidth = 1;
      mctx.stroke();
    }
  }

  mctx.fillStyle = "rgba(255,255,255,0.45)";
  mctx.font = "9px sans-serif";
  mctx.fillText("小地图", 6, 12);
}

function draw() {
  ctx.clearRect(0, 0, W, H);
  drawStarfield();
  drawMoon();
  drawDistantPlanet();
  if (globalMap) {
    drawGlobalMap();
    return;
  }
  // 开始动画 / 建造页面保持原来的星空背景，不绘制轨道视图
  const entryScreen = $("entryScreen");
  if ((entryScreen && entryScreen.style.display !== "none") || state === "build") return;
  // 轨道视图允许没有活动火箭（新存档 / 刚从建造返回）
  const viewR = rocket || { x:0, y:PLANET_R, vx:0, vy:0, angle:Math.PI/2 };
  if (mapView) {
    if (rocket) {
      drawMap();
    } else {
      drawGlobalMap();
    }
    return;
  }
  drawPlanet(viewR);
  drawMuna(viewR);
  drawMinmus(viewR);
  drawDunaBody(viewR);
  if (state === "flight" || state === "crashed" || state === "orbited" || state === "landed") {
    if (rocket) {
      if (settings.showTrajectory) drawTrajectory(rocket);
      if (settings.showVelocity) drawVelocityVector(rocket);
      drawRocket(rocket);
      if (settings.showAttitude) drawAttitudeIndicator(rocket);
      drawParticles(rocket);
    }
    // 非受控物体在主视图中若可见，使用对应图标显示（火箭/卫星/空间舱段等）
    const entries = getAllVesselEntries();
    for (const e of entries) {
      if (!e.data || e.data === rocket) continue;
      const sp = worldToScreen(viewR, e.data.x, e.data.y);
      if (sp.x < -30 || sp.x > W + 30 || sp.y < -30 || sp.y > H + 30) continue;
      const color = (e.kind === "activeRocket" || e.kind === "rocket") ? "#ff9d7e" : "#6ec6ff";
      drawVesselIcon(ctx, sp.x, sp.y, e.data.angle || Math.PI / 2, getVesselIconType(e.data), color, 9);
    }
  }
}

function vesselName() {
  return getVesselName(vesselIndex);
}

// ===== HUD =====
function updateEmptyHUD() {
  const set = (id, v) => { const el = $(id); if (el) el.textContent = v; };
  set("hTime", "0.0 s");
  set("hWarp", "x" + timeWarp);
  set("hPause", paused ? "⏸ 已暂停" : "运行中");
  set("hView", mapView ? "地图" : "轨道");
  set("hAlt", "- km");
  set("hSpeed", "- m/s");
  set("hVSpeed", "- m/s");
  set("hHSpeed", "- m/s");
  set("hAngle", "-");
  set("hStage", "-");
  set("hFuel", "- t");
  set("hMass", "- t");
  set("hPe", "-");
  set("hAp", "-");
  set("hEcc", "-");
  set("hPeriod", "-");
  set("hThrottle", "0%");
  const tb = $("throttleBar"); if (tb) tb.style.width = "0%";
  set("hSas", "关闭");
  const sb = $("sasBar"); if (sb) sb.style.width = "0%";
  set("hRcs", "关闭");
  set("hComm", "无活动飞行器");
  set("hFine", "关闭");
  set("hAuto", "关闭");
  set("hPayload", "无");
  set("hCrew", "无");
  set("hOrbit", "等待建造火箭");
  set("hTarget", targetBody);
  set("hVessel", "无活动飞行器");
  set("hVehicleType", "-");
  set("hMoonDist", "-");
  set("hMoonRel", "-");
  set("hRendezvous", "-");
  set("msLaunch", "⬜ 发射");
  set("msAtmo", "⬜ 穿过大气层");
  set("msOrbit", "⬜ 进入轨道");
  set("msEscape", "⬜ 逃逸星球");
  set("msMoon", "⬜ 接近月球");
}

function updateHUD(r) {
  if (!r) {
    updateEmptyHUD();
    drawMiniMap();
    return;
  }
  const rr = Math.hypot(r.x, r.y);
  const alt = Math.max(0, rr - PLANET_R);
  const speed = Math.hypot(r.vx, r.vy);
  // 径向/切向速度
  const rHatX = r.x/rr, rHatY = r.y/rr;
  const vRad = r.vx*rHatX + r.vy*rHatY; // 径向（向上为正）
  // 水平速度大小 = sqrt(v^2 - vRad^2)
  const vHorizMag = Math.sqrt(Math.max(0, speed*speed - vRad*vRad));
  const orb = orbitalElements(r);
  const st = activeStage(r);
  const fuel = r.__isSatellite ? (r.fuel || 0) : (st ? st.fuel : 0);
  const stageIdx = currentStageIndex(r);

  $("hTime").textContent = r.time.toFixed(1) + " s";
  $("hWarp").textContent = "x" + timeWarp;
  $("hPause").textContent = paused ? "⏸ 已暂停" : "运行中";
  $("hPause").style.color = paused ? "#ffd27e" : "#7dff9a";
  $("hView").textContent = mapView ? "地图" : "飞行";
  $("hAlt").textContent = alt.toFixed(1) + " km";
  $("hSpeed").textContent = (speed*1000).toFixed(0) + " m/s";
  $("hVSpeed").textContent = (vRad*1000).toFixed(0) + " m/s";
  $("hHSpeed").textContent = (vHorizMag*1000).toFixed(0) + " m/s";
  let angleDeg = (r.angle*180/Math.PI) % 360;
  if (angleDeg < 0) angleDeg += 360;
  $("hAngle").textContent = angleDeg.toFixed(0) + "°";
  $("hStage").textContent = r.__isSatellite ? "载荷 / 1" : stageIdx + " / " + r.stages.length;
  $("hFuel").textContent = fuel.toFixed(1) + " t";
  $("hMass").textContent = rocketMass(r).toFixed(1) + " t";
  $("hPe").textContent = orb.periapsis != null ? formatKm(orb.periapsis) : "∞";
  $("hAp").textContent = orb.apoapsis != null ? formatKm(orb.apoapsis) : "∞";
  $("hEcc").textContent = orb.e.toFixed(3);
  if (orb.a && orb.a > 0 && orb.e < 1) {
    const period = 2 * Math.PI * Math.sqrt(orb.a * orb.a * orb.a / MU);
    $("hPeriod").textContent = period.toFixed(0) + " s";
  } else {
    $("hPeriod").textContent = "∞";
  }
  $("hThrottle").textContent = Math.round(r.throttle*100) + "%";
  $("throttleBar").style.width = (r.throttle*100) + "%";
  const sasNames = ["关闭", "保持姿态", "对准速度", "反速度", "径向外", "径向内"];
  $("hSas").textContent = sasNames[sasMode];
  $("sasBar").style.width = (sasMode/5*100) + "%";
  $("hRcs").textContent = rcsOn ? "开启" : "关闭";
  $("hRcs").style.color = rcsOn ? "#7dff9a" : "#8fa6c8";
  const linked = !r.__isSatellite || hasCommLink(r);
  $("hComm").textContent = linked ? (r.__isSatellite && (r.parts && r.parts.antenna) ? "直连" : (r.__isSatellite ? "中继" : "直连")) : "无链路";
  $("hComm").style.color = linked ? "#7dff9a" : "#ff8080";
  $("hFine").textContent = fineMode ? "开启" : "关闭";
  $("hFine").style.color = fineMode ? "#ffd27e" : "#8fa6c8";
  $("hAuto").textContent = autoPilot ? "开启" : "关闭";
  $("hAuto").style.color = autoPilot ? "#7dff9a" : "#8fa6c8";

  // 载荷/乘员
  const payloadText = r.__isSatellite ? "在轨载荷" : (!r.payload || !r.payload.enabled ? "无" : (r.payload.deployed ? "已部署" : "待部署"));
  $("hPayload").textContent = payloadText;
  $("hCrew").textContent = r.__isSatellite ? "无人" : (r.crewed ? "有" : "无");

  // 轨道状态
  if (r.crashed) {
    $("hOrbit").textContent = "已坠毁";
    $("hOrbit").className = "alert";
  } else if (r.onPad) {
    $("hOrbit").textContent = "发射台";
    $("hOrbit").className = "";
  } else if (r.landedOnMinmus) {
    $("hOrbit").textContent = "Minmus 着陆";
    $("hOrbit").className = "good";
  } else if (r.landedOnMoon) {
    $("hOrbit").textContent = "Muna 着陆";
    $("hOrbit").className = "good";
  } else if (r.landedOnDuna) {
    $("hOrbit").textContent = "Duna 着陆";
    $("hOrbit").className = "good";
  } else if (r.landed) {
    $("hOrbit").textContent = "已着陆";
    $("hOrbit").className = "good";
  } else if (orb.periapsis != null && orb.periapsis > PLANET_R + ATM_HEIGHT && orb.e < 1) {
    $("hOrbit").textContent = "稳定轨道";
    $("hOrbit").className = "good";
  } else if (orb.periapsis != null && orb.periapsis > PLANET_R && orb.e >= 1) {
    $("hOrbit").textContent = "逃逸轨道";
    $("hOrbit").className = "";
  } else if (orb.periapsis != null && orb.periapsis > PLANET_R) {
    $("hOrbit").textContent = "亚轨道";
    $("hOrbit").className = "";
  } else {
    $("hOrbit").textContent = "弹道/坠毁";
    $("hOrbit").className = "";
  }

  // 目标天体信息
  let tp, tvx, tvy, flybyDist;
  if (targetBody === "Minmus") {
    tp = getMinmusPos();
    tvx = -MINMUS.angularSpeed * tp.y;
    tvy = MINMUS.angularSpeed * tp.x;
    flybyDist = 150;
  } else if (targetBody === "Duna") {
    tp = getDunaPos();
    tvx = -DUNA.angularSpeed * tp.y;
    tvy = DUNA.angularSpeed * tp.x;
    flybyDist = 400;
  } else {
    tp = getMoonPos();
    tvx = -MOON.angularSpeed * tp.y;
    tvy = MOON.angularSpeed * tp.x;
    flybyDist = 200;
  }
  const mdx = r.x - tp.x, mdy = r.y - tp.y;
  const targetDist = Math.hypot(mdx, mdy);
  const targetRel = Math.hypot(r.vx - tvx, r.vy - tvy);
  const munaPos = getMoonPos();
  const munaDist = Math.hypot(r.x - munaPos.x, r.y - munaPos.y);
  $("hTarget").textContent = targetBody;
  $("hVessel").textContent = vesselName();
  const vtName = (VEHICLE_TYPES[r.vehicleType] || VEHICLE_TYPES.custom).name;
  $("hVehicleType").textContent = vtName;
  $("hMoonDist").textContent = targetDist.toFixed(0) + " km";
  $("hMoonRel").textContent = (targetRel * 1000).toFixed(0) + " m/s";
  $("hRendezvous").textContent = (targetRel * 1000).toFixed(0) + " m/s";
  if (targetBody === "Muna" && targetDist < 200) unlockAchievement("moon_flyby");
  if (targetBody === "Minmus" && targetDist < 150) unlockAchievement("minmus_flyby");

  // 任务进度
  const ms = r.milestones || {};
  if (r.time > 0.1) ms.launch = true;
  if (alt >= ATM_HEIGHT) ms.atmo = true;
  if (orb.periapsis != null && orb.periapsis > PLANET_R + ATM_HEIGHT && orb.e < 1) ms.orbit = true;
  if (orb.periapsis != null && orb.periapsis > PLANET_R && orb.e >= 1) ms.escape = true;
  if (munaDist < 200) ms.moon = true;
  $("msLaunch").textContent = (ms.launch ? "✅" : "⬜") + " 发射";
  $("msAtmo").textContent = (ms.atmo ? "✅" : "⬜") + " 穿过大气层";
  $("msOrbit").textContent = (ms.orbit ? "✅" : "⬜") + " 进入轨道";
  $("msEscape").textContent = (ms.escape ? "✅" : "⬜") + " 逃逸星球";
  $("msMoon").textContent = (ms.moon ? "✅" : "⬜") + " 接近月球";

  // 成就与记录
  if (alt >= ATM_HEIGHT) unlockAchievement("atmo");
  if (orb.periapsis != null && orb.periapsis > PLANET_R + ATM_HEIGHT && orb.e < 1) unlockAchievement("orbit");
  if (orb.periapsis != null && orb.periapsis > PLANET_R && orb.e >= 1) unlockAchievement("escape");
  if (speed * 1000 >= 2500) unlockAchievement("speed");
  if (alt >= 200) unlockAchievement("high");

  if ((records.funds || 0) >= 100000) unlockAchievement("rich");
  if ((records.science || 0) >= 1000) unlockAchievement("scientist_1000");

  let recordChanged = false;
  if (alt > records.bestAltitude) { records.bestAltitude = alt; recordChanged = true; }
  if (speed * 1000 > records.bestSpeed) { records.bestSpeed = speed * 1000; recordChanged = true; }
  if (r.time > records.bestTime) { records.bestTime = r.time; recordChanged = true; }
  if (recordChanged) saveRecords();
  drawMiniMap();
}

function showMsg(text, duration=1800) {
  msgBox.style.display = "block";
  msgBox.textContent = text;
  msgTimer = performance.now() + duration;
}

function hideMsgIfExpired(now) {
  if (msgTimer && now > msgTimer) {
    msgBox.style.display = "none";
    msgTimer = 0;
  }
}

// ===== 输入 =====
function onKeyDown(e) {
  keys[e.code] = true;
  if (e.code === "Space") e.preventDefault();
  // Esc：关闭当前打开的普通面板/统计页
  if (e.code === "Escape") {
    const panelIds = ["statsPagePanel","statsPanel","missionPanel","designerPanel","buildingPanel","techPanel","savePanel","settingsPanel","tutorialPanel","vesselListPanel"];
    let closed = false;
    for (const id of panelIds) {
      const el = $(id);
      if (el && el.style.display !== "none") {
        if (id === "tutorialPanel" && typeof window.closeTutorial === "function") {
          window.closeTutorial();
        } else {
          el.style.display = "none";
        }
        closed = true;
      }
    }
    if (closed) {
      showMsg("面板已关闭", 600);
      return;
    }
  }
  // /：打开在轨飞行器列表
  if (e.code === "Slash") {
    e.preventDefault();
    toggleVesselList();
    return;
  }
  // 数字键：快速切换在轨飞行器
  if (e.code.indexOf("Digit") === 0) {
    const n = parseInt(e.code.slice(5), 10);
    if (n >= 1 && n <= 9) {
      const panel = $("vesselListPanel");
      if ((panel && panel.style.display === "block") || state === "flight") {
        switchToVesselByNumber(n);
        return;
      }
    }
  }
  // Tab：双击切换控制目标（轨道/建造视图切换由 R 负责）
  if (e.code === "Tab") {
    e.preventDefault();
    if (e.repeat) return;
    const now = performance.now();
    if (now - lastTabTime < 300) {
      // 双击 Tab：仅用于切换控制目标
      lastTabTime = 0;
      cycleVessel(1);
    } else {
      lastTabTime = now;
    }
    return;
  }
  // R：轨道视图 / 建造视图切换（发射台附近有火箭时禁止从轨道回建造）
  if (e.code === "KeyR") {
    if (state === "build") {
      switchToOrbitView();
    } else {
      switchToBuildView();
    }
    return;
  }
  if (e.code === "KeyC") {
    toggleStats();
    return;
  }
  if (e.code === "KeyO") {
    toggleSettings();
    return;
  }
  if (e.code === "KeyU") {
    toggleTech();
    return;
  }
  if (e.code === "Period") {
    globalMap = !globalMap;
    showMsg(globalMap ? "全局地图" : "关闭全局地图", 1000);
    return;
  }
  // 建造界面也可以选择并接管在轨载荷 / 停放的火箭
  if (state === "build" && (e.code === "BracketLeft" || e.code === "BracketRight")) {
    cycleVessel(e.code === "BracketLeft" ? -1 : 1);
    return;
  }
  if (state === "build" && e.code === "KeyM") {
    const selectable = getSelectableVesselEntries();
    if (selectable.length === 0) {
      showMsg("没有可控制的在轨飞行器，无法打开轨道地图", 1600);
      return;
    }
    const all = getAllVesselEntries();
    const target = selectable[0];
    const idx = target ? all.findIndex(e => e.data === target.data) : -1;
    switchVessel(idx);
    mapView = true;
    showMsg("轨道地图：" + getVesselName(vesselIndex), 1000);
    return;
  }
  if (state === "build") return;
  if (e.code === "KeyP" || e.code === "Pause") {
    paused = !paused;
    showMsg(paused ? "⏸ 已暂停" : "▶ 继续", 1200);
    return;
  }
  if (e.code === "KeyM") {
    mapView = !mapView;
    showMsg(mapView ? "轨道地图" : "飞行视角", 1000);
    return;
  }
  if (e.code === "KeyZ") {
    zoomLevel = Math.max(0.3, zoomLevel * 0.8);
    showMsg("缩小  x" + zoomLevel.toFixed(2), 500);
    return;
  }
  if (e.code === "KeyX") {
    zoomLevel = Math.min(4, zoomLevel * 1.25);
    showMsg("放大  x" + zoomLevel.toFixed(2), 500);
    return;
  }
  if (e.code === "KeyF") {
    rcsOn = !rcsOn;
    if (rcsOn) unlockAchievement("rcs_user");
    showMsg(rcsOn ? "RCS 开启" : "RCS 关闭", 800);
    return;
  }
  if (e.code === "KeyV") {
    fineMode = !fineMode;
    if (fineMode) {
      if (rocket) rocket.fineUsed = true;
      unlockAchievement("fine_user");
    }
    showMsg(fineMode ? "精细操控开启" : "精细操控关闭", 800);
    return;
  }
  if (e.code === "KeyG") {
    showNode = !showNode;
    if (showNode) unlockAchievement("node_planner");
    showMsg(showNode ? "机动节点已显示" : "机动节点已隐藏", 800);
    return;
  }
  if (e.code === "KeyH") {
    autoPilot = !autoPilot;
    if (autoPilot) {
      if (rocket) rocket.autoPilotUsed = true;
      unlockAchievement("autopilot_user");
    }
    showMsg(autoPilot ? "自动驾驶开启" : "自动驾驶关闭", 1000);
    return;
  }
  if (e.code === "BracketLeft" || e.code === "BracketRight") {
    cycleVessel(e.code === "BracketLeft" ? -1 : 1);
    return;
  }
  if (e.code === "KeyY") {
    const targets = ["Muna", "Minmus", "Duna"];
    const idx = targets.indexOf(targetBody);
    targetBody = targets[(idx + 1) % targets.length];
    showMsg("目标天体：" + targetBody, 1000);
    return;
  }
  if (e.code === "KeyB") {
    if (rocket && rocket.__isSatellite) {
      runPayloadAction();
    } else {
      deployPayload();
    }
    return;
  }
  if (paused) return;
  if (e.code === "Space") {
    if (rocket && stageRocket(rocket)) {
      // 保持油门
    }
  }
  if (e.code === "KeyT") {
    if (!rocket) {
      showMsg("当前没有可控制的飞行器", 1000);
      return;
    }
    sasMode = (sasMode + 1) % 6;
    if (sasMode === 1) sasTargetAngle = rocket.angle;
    const sasNames = ["SAS 关闭", "SAS 保持姿态", "SAS 对准速度", "SAS 对准反速度", "SAS 径向向外", "SAS 径向向内"];
    showMsg(sasNames[sasMode], 1200);
  }
  if (e.code === "KeyE") {
    timeWarp = Math.min(64, timeWarp * 2);
    showMsg("时间加速 x" + timeWarp, 800);
    unlockAchievement("timewarp");
  }
  if (e.code === "KeyQ") {
    timeWarp = Math.max(1, Math.floor(timeWarp / 2));
    showMsg("时间加速 x" + timeWarp, 800);
    unlockAchievement("timewarp");
  }
}
function onKeyUp(e) {
  keys[e.code] = false;
}

// ===== 控制 =====
function handleInput(r, dt) {
  // 说明：通信链路仅作 HUD 提示，不再阻塞手动控制，确保载荷始终可被接管
  // 油门（精细模式更慢）
  const throttleRate = fineMode ? 0.15 : 0.5;
  const rotSpeed = fineMode ? 0.35 : 1.2;
  if (autoPilot) {
    // 简单自动入轨：先垂直上升，再逐渐转向水平
    r.throttle = Math.min(1, r.throttle + dt*0.3);
    const alt = Math.hypot(r.x, r.y) - PLANET_R;
    let targetAngle = Math.PI/2;
    if (alt > 8) {
      targetAngle = Math.PI/2 - Math.min(1.2, (alt - 8) / 80);
    }
    let diff = targetAngle - r.angle;
    while (diff > Math.PI) diff -= 2*Math.PI;
    while (diff < -Math.PI) diff += 2*Math.PI;
    r.angle += Math.max(-rotSpeed*dt, Math.min(rotSpeed*dt, diff*2*dt));
  } else {
    if (keys["ArrowUp"] || keys["KeyW"]) r.throttle = Math.min(1, r.throttle + dt*throttleRate);
    if (keys["ArrowDown"] || keys["KeyS"]) r.throttle = Math.max(0, r.throttle - dt*throttleRate);
    // 旋转
    if (keys["ArrowLeft"] || keys["KeyA"]) r.angle += rotSpeed*dt;
    if (keys["ArrowRight"] || keys["KeyD"]) r.angle -= rotSpeed*dt;
  }

  // RCS 平移（世界坐标）
  if (rcsOn) {
    const rcsAcc = 0.0025; // km/s^2
    const cosA = Math.cos(r.angle), sinA = Math.sin(r.angle);
    // 前后：I 前 / K 后
    const rcsPressed = keys["KeyI"] || keys["KeyK"] || keys["KeyJ"] || keys["KeyL"];
    if (r.__isSatellite && r.rcsFuel <= 0 && rcsPressed) {
      showMsg("RCS 燃料耗尽", 1200);
      rcsOn = false;
    } else {
      if (rcsPressed) r.rcsUsed = true;
      if (r.__isSatellite && rcsPressed) {
        r.rcsFuel = Math.max(0, r.rcsFuel - 0.002 * dt);
      }
      if (keys["KeyI"]) { r.vx += cosA * rcsAcc * dt; r.vy += sinA * rcsAcc * dt; }
      if (keys["KeyK"]) { r.vx -= cosA * rcsAcc * dt; r.vy -= sinA * rcsAcc * dt; }
      // 左右：J 左 / L 右（使用垂直向量）
      const px = -sinA, py = cosA;
      if (keys["KeyJ"]) { r.vx += px * rcsAcc * dt; r.vy += py * rcsAcc * dt; }
      if (keys["KeyL"]) { r.vx -= px * rcsAcc * dt; r.vy -= py * rcsAcc * dt; }
    }
  }

  // SAS
  if (sasMode === 1) {
    // 保持
    let diff = sasTargetAngle - r.angle;
    while (diff > Math.PI) diff -= 2*Math.PI;
    while (diff < -Math.PI) diff += 2*Math.PI;
    const maxRot = rotSpeed*dt;
    if (Math.abs(diff) > 0.002) r.angle += Math.max(-maxRot, Math.min(maxRot, diff*2.5*dt));
  } else if (sasMode >= 2) {
    let target = null;
    if (sasMode === 2) {
      const sp = Math.hypot(r.vx, r.vy);
      if (sp > 0.01) target = Math.atan2(r.vy, r.vx);
    } else if (sasMode === 3) {
      const sp = Math.hypot(r.vx, r.vy);
      if (sp > 0.01) target = Math.atan2(-r.vy, -r.vx);
    } else if (sasMode === 4) {
      target = Math.atan2(r.y, r.x);
    } else if (sasMode === 5) {
      target = Math.atan2(-r.y, -r.x);
    }
    if (target != null) {
      let diff = target - r.angle;
      while (diff > Math.PI) diff -= 2*Math.PI;
      while (diff < -Math.PI) diff += 2*Math.PI;
      const maxRot = rotSpeed*dt;
      if (Math.abs(diff) > 0.002) r.angle += Math.max(-maxRot, Math.min(maxRot, diff*3*dt));
    }
  }
}

// ===== 主循环 =====
let lastFrame = 0;
function loop(now) {
  requestAnimationFrame(loop);
  const dtReal = Math.min(0.05, (now - lastFrame)/1000 || 0.016);
  lastFrame = now;
  hideMsgIfExpired(now);

  if ((state === "flight" || state === "landed" || state === "crashed") && !paused) {
    // 所有在轨物体共同推进：受控物体接收输入，未受控物体按原有状态继续运行
    const simDt = dtReal * timeWarp;
    updateMoon(simDt);
    const steps = Math.max(1, Math.round(simDt / DT));
    const subDt = DT;
    if (rocket && !rocket.crashed) handleInput(rocket, dtReal);
    for (let i=0;i<steps;i++) {
      if (rocket) {
        if (rocket.parentBody && rocket.parentBody !== "home") updateGroundedVessel(rocket, subDt);
        else if (!rocket.crashed) updatePhysics(rocket, subDt);
      }
      const rockets = getRockets();
      for (const r of rockets) {
        if (r.parentBody && r.parentBody !== "home") updateGroundedVessel(r, subDt);
        else if (!r.crashed) updatePhysics(r, subDt);
      }
      const sats = getSatellites();
      for (let si=0; si<sats.length; si++) {
        if (rocket && rocket.__isSatellite && rocket.__satIndex === si) continue;
        const s = sats[si];
        if (s.parentBody && s.parentBody !== "home") updateGroundedVessel(s, subDt);
        else if (!s.crashed) updatePhysics(s, subDt);
      }
    }
    // 尾焰粒子（只给当前受控物体生成）
    if (rocket && !rocket.crashed) {
      const actSt = activeStage(rocket);
      if (actSt && actSt.fuel > 0 && rocket.throttle > 0) {
        const dx = Math.cos(rocket.angle), dy = Math.sin(rocket.angle);
        for (let i=0;i<2;i++) {
          const ox = (Math.random()-0.5)*0.008;
          const oy = (Math.random()-0.5)*0.008;
          spawnParticle(
            rocket.x - dx*0.02 + ox,
            rocket.y - dy*0.02 + oy,
            -dx*(0.001+Math.random()*0.002) + rocket.vx*0.1,
            -dy*(0.001+Math.random()*0.002) + rocket.vy*0.1,
            0.4+Math.random()*0.6,
            2+Math.random()*3,
            Math.random()<0.3 ? "#7ec8ff" : "#ffb347"
          );
        }
      }
      if (rocket.__isSatellite && rocket.fuel > 0 && rocket.throttle > 0) {
        const dx = Math.cos(rocket.angle), dy = Math.sin(rocket.angle);
        for (let i=0;i<1;i++) {
          const ox = (Math.random()-0.5)*0.004;
          const oy = (Math.random()-0.5)*0.004;
          spawnParticle(
            rocket.x - dx*0.012 + ox,
            rocket.y - dy*0.012 + oy,
            -dx*(0.0004+Math.random()*0.0006) + rocket.vx*0.1,
            -dy*(0.0004+Math.random()*0.0006) + rocket.vy*0.1,
            0.3+Math.random()*0.4,
            1+Math.random()*2,
            "#9fe8ff"
          );
        }
      }
      updateParticles(simDt);
      tryDock();
      if (state === "build") return; // 对接/释放后若已切到建造，本帧结束
      // 检查轨道达成
      const orb = orbitalElements(rocket);
      if (orb.periapsis != null && orb.periapsis > PLANET_R + ATM_HEIGHT && orb.e < 1 && !rocket.orbited) {
        rocket.orbited = true;
        records.orbits++;
        saveRecords();
        autoSave(true);
        if (rocket.crewed) unlockAchievement("crewed_orbit");
        showMsg("已进入稳定轨道！", 3000);
      }
      if (orb.periapsis != null && orb.periapsis > PLANET_R && orb.e >= 1 && !rocket.escaped) {
        rocket.escaped = true;
        records.escapes++;
        saveRecords();
        autoSave(true);
        showMsg("已逃逸星球引力！", 3000);
      }
      // 定期更新轨迹
      if (Math.floor(now/500) !== Math.floor((now-dtReal*1000)/500)) {
        trajectoryPoints = computeTrajectory(rocket);
      }
      if (rocket.crashed && state !== "crashed") {
        state = "crashed";
        saveFlightRecord(rocket, "坠毁");
        autoSave(true);
        showMsg("💥 火箭坠毁了，按 Tab/R 返回建造", 4000);
      } else if (rocket.landedOnMinmus) {
        state = "landed";
        paused = true;
        unlockAchievement("minmus_landing");
        saveFlightRecord(rocket, "Minmus 着陆");
        autoSave(true);
        showMsg("已登陆 Minmus！按 Tab/R 返回", 4000);
      } else if (rocket.landedOnMoon) {
        state = "landed";
        paused = true;
        unlockAchievement("muna_landing");
        saveFlightRecord(rocket, "Muna 着陆");
        autoSave(true);
        showMsg("已登陆 Muna！按 Tab/R 返回", 4000);
      } else if (rocket.landedOnDuna) {
        state = "landed";
        paused = true;
        saveFlightRecord(rocket, "Duna 着陆");
        autoSave(true);
        showMsg("已登陆 Duna！按 Tab/R 返回", 4000);
      } else if (rocket.landed) {
        state = "landed";
        paused = true;
        if (rocket.crewed) unlockAchievement("safe_return");
        saveFlightRecord(rocket, "安全着陆");
        autoSave(true);
        showMsg("安全着陆！按 Tab/R 返回", 4000);
      }
    }
  }
  updateHUD(rocket);
  draw();
}

// ===== 建造/发射 =====
function startFlight() {
  const cfg = getBuildConfig();
  const s = buildStats(cfg);
  if (cfg.tank1 < 1) {
    alert("第一级至少需要 1 个燃料箱才能起飞。");
    return;
  }
  if (s.twr < 1.0) {
    alert("起飞推重比小于 1，无法升空！请增加发动机或减少燃料箱。");
    return;
  }
  rocket = createRocket(cfg);
  state = "flight";
  sasMode = 0;
  timeWarp = 1;
  paused = false;
  mapView = false;
  zoomLevel = 1;
  rcsOn = false;
  fineMode = false;
  showNode = false;
  targetBody = "Muna";
  autoPilot = false;
  vesselIndex = 0;
  parkedRocket = null;
  globalMap = false;
  particles = [];
  rocket.throttle = 0; // 先放置在发射台，由玩家在轨道视图中手动起飞

  records.flights++;
  saveRecords();
  if (cfg.enable3) unlockAchievement("three_stage");
  if (cfg.fairingEnabled) unlockAchievement("fairing_user");
  if (cfg.legsEnabled) unlockAchievement("legs_user");
  if (cfg.solarEnabled) unlockAchievement("solar_user");
  if (cfg.dockingEnabled) unlockAchievement("docking_user");
  if (cfg.scienceEnabled) unlockAchievement("science_user");
  if (cfg.antennaEnabled) unlockAchievement("antenna_user");
  if (cfg.rcsTankEnabled) unlockAchievement("rcs_tank_user");
  const vtAch = {
    satellite:"vehicle_satellite", probe:"vehicle_probe", crew:"vehicle_crew",
    cargo:"vehicle_cargo", lander:"vehicle_lander", station:"vehicle_station", relay:"vehicle_relay"
  };
  if (vtAch[cfg.vehicleType]) unlockAchievement(vtAch[cfg.vehicleType]);
  // 延迟弹成就，避免覆盖“发射”提示
  setTimeout(() => {
    unlockAchievement("first_launch");
    if (records.flights >= 5) unlockAchievement("flights5");
  }, 800);
  trajectoryPoints = computeTrajectory(rocket);
  $("statsPanel").style.display = "none";
  $("missionPanel").style.display = "none";
  $("designerPanel").style.display = "none";
  $("tutorialPanel").style.display = "none";
  $("settingsPanel").style.display = "none";
  $("savePanel").style.display = "none";
  $("techPanel").style.display = "none";
  $("buildingPanel").style.display = "none";
  $("statsPagePanel").style.display = "none";
  $("vesselListPanel").style.display = "none";
  buildPanel.style.display = "none";
  hud.style.display = "block";
  help.style.display = "block";
  resetBtn.style.display = "block";
  showMsg("火箭已放置在发射台！按 ↑ 加大油门起飞", 2500);
}

function backToBuild() {
  // 若正在控制某个在轨载荷，先把状态与控制设置写回存档
  saveControlStateToVessel(rocket);
  saveActiveSatellite();
  if (rocket && (state === "flight" || state === "crashed" || state === "landed")) {
    let result = "返回";
    if (rocket.crashed) result = "坠毁";
    else if (rocket.landedOnMinmus) result = "Minmus 着陆";
    else if (rocket.landedOnMoon) result = "Muna 着陆";
    else if (rocket.landedOnDuna) result = "Duna 着陆";
    else if (rocket.landed) result = "安全着陆";
    else if (rocket.orbited) result = "入轨";
    else if (rocket.escaped) result = "逃逸";
    saveFlightRecord(rocket, result);
  }
  // 普通火箭返回建造后仍保留在“停放”状态，可从建造界面用 [ / ] 或 M 重新接管；
  // 只有发射新火箭时才会丢弃这枚旧火箭。
  if (rocket && !rocket.__isSatellite && !rocket.crashed && !rocket.__docked && !rocket.__released) {
    const rockets = getRockets();
    if (rockets.indexOf(rocket) < 0) rockets.push(rocket);
  }
  saveRecords();
  state = "build";
  rocket = null;
  timeWarp = 1;
  paused = false;
  mapView = false;
  zoomLevel = 1;
  rcsOn = false;
  fineMode = false;
  showNode = false;
  targetBody = "Muna";
  autoPilot = false;
  vesselIndex = 0;
  globalMap = false;
  particles = [];
  buildPanel.style.display = "flex";
  hud.style.display = "none";
  help.style.display = "none";
  resetBtn.style.display = "none";
  msgBox.style.display = "none";
  $("statsPanel").style.display = "none";
  $("missionPanel").style.display = "none";
  $("designerPanel").style.display = "none";
  $("tutorialPanel").style.display = "none";
  $("settingsPanel").style.display = "none";
  $("savePanel").style.display = "none";
  $("techPanel").style.display = "none";
  $("buildingPanel").style.display = "none";
  $("statsPagePanel").style.display = "none";
  $("vesselListPanel").style.display = "none";
  msgTimer = 0;
  updateBuildUI();
}

// ===== 初始化 =====
function init() {
  setupCanvas();
  initFx();
  // 进入动画：先选择“新建游戏”或“读取存档”
  const entryScreen = $("entryScreen");
  if (entryScreen) {
    buildPanel.style.display = "none";
    entryScreen.style.display = "flex";
    const newGameBtn = $("newGameBtn");
    const chooseSaveBtn = $("chooseSaveBtn");
    if (newGameBtn) newGameBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      newGame();
    });
    if (chooseSaveBtn) chooseSaveBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      openSavePanel(true);
    });
    // 兼容旧入口调用：直接新建游戏
    window.enterGame = newGame;
  }
  $("statsPageBtn").addEventListener("click", openStatsPage);
  $("closeStatsPage").addEventListener("click", closeStatsPage);
  $("statsTabSpacecraft").addEventListener("click", () => { statsPageTab = "spacecraft"; renderStatsPage(); });
  $("statsTabSave").addEventListener("click", () => { statsPageTab = "save"; renderStatsPage(); });
  $("statsTabAllSaves").addEventListener("click", () => { statsPageTab = "allSaves"; renderStatsPage(); });
  $("exportJsonBtn").addEventListener("click", exportStatsJSON);
  $("exportCsvBtn").addEventListener("click", exportStatsCSV);
  ["eng1","eng2","eng3","tank1","tank2","tank3","enable3","payloadEnabled","crewedEnabled","boostersEnabled","boosterCount","fairingEnabled","legsEnabled","parachuteEnabled","solarEnabled","dockingEnabled","scienceEnabled","antennaEnabled","rcsTankEnabled","vehicleType"].forEach(id => {
    const el = $(id);
    el.addEventListener("input", updateBuildUI);
    el.addEventListener("change", updateBuildUI);
  });
  $("launchBtn").addEventListener("click", startFlight);
  $("vehicleType").addEventListener("change", applyVehiclePreset);
  $("settingsBtn").addEventListener("click", toggleSettings);
  $("closeSettings").addEventListener("click", () => { $("settingsPanel").style.display = "none"; });
  $("saveSlotBtn").addEventListener("click", toggleSavePanel);
  $("closeSave").addEventListener("click", () => { $("savePanel").style.display = "none"; });
  $("closeVesselList").addEventListener("click", () => { $("vesselListPanel").style.display = "none"; });
  $("techBtn").addEventListener("click", toggleTech);
  $("closeTech").addEventListener("click", () => { $("techPanel").style.display = "none"; });
  $("buildingBtn").addEventListener("click", toggleBuildings);
  $("closeBuilding").addEventListener("click", () => { $("buildingPanel").style.display = "none"; });
  applyTechToUI();
  applyPageZoom();
  applyTheme();
  ["setTrajectory","setAttitude","setVelocity","setStars","setPageZoom","setAnimations","setTheme"].forEach(id => {
    $(id).addEventListener("change", applySettingsFromUI);
  });
  $("saveDesignBtn").addEventListener("click", saveDesign);
  $("loadDesignBtn").addEventListener("click", loadDesign);
  $("statsBtn").addEventListener("click", toggleStats);
  $("closeStats").addEventListener("click", () => { $("statsPanel").style.display = "none"; });
  resetBtn.addEventListener("click", () => switchToBuildView());
  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  window.addEventListener("blur", () => { keys = {}; });
  updateBuildUI();
  // 自动存档：每 60 秒（开始选择界面不自动覆盖存档）
  setInterval(() => {
    const entry = $("entryScreen");
    if (entry && entry.style.display !== "none") return;
    autoSave(false);
  }, 60000);
  // 在轨科学模块自动产出科学点
  setInterval(() => {
    let gained = 0;
    const sats = getSatellites();
    for (const sat of sats) {
      if (sat.science) gained += 0.5;
    }
    if (gained > 0) {
      records.science = (records.science || 0) + gained;
      saveRecords();
      updateTopBar();
    }
  }, 10000);
  requestAnimationFrame(loop);
}

init();
