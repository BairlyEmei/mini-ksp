// ===== 任务与挑战系统 =====
(function () {
  "use strict";

  const MISSIONS = [
    { id: "m1", name: "第一次起飞", desc: "发射火箭并达到 10 km 高度", icon: "🚀", rewardFunds: 500, rewardScience: 10,
      check: (ctx) => ctx.alt >= 10 },

    { id: "m2", name: "冲出大气层", desc: "高度达到 70 km", icon: "🌫️", rewardFunds: 800, rewardScience: 20,
      check: (ctx) => ctx.alt >= 70 },

    { id: "m3", name: "进入轨道", desc: "近地点高于 70 km，形成稳定轨道", icon: "🛰️", rewardFunds: 1500, rewardScience: 40,
      check: (ctx) => ctx.orb.periapsis != null && ctx.orb.periapsis > PLANET_R + ATM_HEIGHT && ctx.orb.e < 1 },

    { id: "m4", name: "轨道环游", desc: "入轨后累计飞行超过 120 秒", icon: "⏱️", rewardFunds: 1000, rewardScience: 25,
      check: (ctx) => ctx.rocket.orbited && ctx.rocket.time >= 120 },

    { id: "m6", name: "逃逸星球", desc: "达到逃逸轨道", icon: "🌌", rewardFunds: 2000, rewardScience: 80,
      check: (ctx) => ctx.orb.periapsis != null && ctx.orb.periapsis > PLANET_R && ctx.orb.e >= 1 },

    { id: "m5", name: "月球飞掠", desc: "距离 Muna 小于 200 km", icon: "🌙", rewardFunds: 2500, rewardScience: 100,
      check: (ctx) => ctx.moonDist < 200 },

    { id: "m7", name: "深空挑战", desc: "先入轨，再逃逸星球", icon: "☄️", rewardFunds: 4000, rewardScience: 140,
      check: (ctx) => ctx.rocket.orbited && ctx.rocket.escaped },

    { id: "m9", name: "RCS 机动", desc: "使用 RCS 平移系统", icon: "🛸", rewardFunds: 800, rewardScience: 25,
      check: (ctx) => ctx.rocket.rcsUsed },

    { id: "m10", name: "精细大师", desc: "开启精细操控模式", icon: "🎯", rewardFunds: 500, rewardScience: 20,
      check: (ctx) => ctx.rocket.fineUsed },

    { id: "m23", name: "自动驾驶", desc: "使用自动入轨辅助", icon: "🛰️", rewardFunds: 1000, rewardScience: 20,
      check: (ctx) => ctx.rocket.autoPilotUsed },

    { id: "m18", name: "固体助推", desc: "使用并分离固体助推器", icon: "🔥", rewardFunds: 1200, rewardScience: 30,
      check: (ctx) => ctx.rocket.boosters && ctx.rocket.boosters.jettisoned },

    { id: "m8", name: "三级火箭", desc: "使用三级火箭进入轨道", icon: "🏗️", rewardFunds: 2000, rewardScience: 70,
      check: (ctx) => ctx.rocket.stages.length >= 3 && ctx.rocket.stages[2].fuelCap > 0 && ctx.orb.periapsis != null && ctx.orb.periapsis > PLANET_R + ATM_HEIGHT && ctx.orb.e < 1 },

    { id: "m11", name: "卫星部署", desc: "在轨道上部署卫星载荷", icon: "🛰️", rewardFunds: 3000, rewardScience: 100,
      check: (ctx) => ctx.rocket.payload && ctx.rocket.payload.deployed },

    { id: "m12", name: "载人入轨", desc: "使用载人飞船进入轨道", icon: "👨‍🚀", rewardFunds: 3500, rewardScience: 150,
      check: (ctx) => ctx.rocket.crewed && ctx.rocket.orbited },

    { id: "m13", name: "登陆 Muna", desc: "在 Muna 表面软着陆", icon: "🌙", rewardFunds: 8000, rewardScience: 400,
      check: (ctx) => ctx.rocket.landedOnMoon },

    { id: "m14", name: "安全返航", desc: "从太空软着陆返回母星", icon: "🪂", rewardFunds: 5000, rewardScience: 200,
      check: (ctx) => ctx.rocket.landed },

    { id: "m15", name: "Minmus 飞掠", desc: "距离 Minmus 小于 150 km", icon: "🟢", rewardFunds: 4000, rewardScience: 180,
      check: (ctx) => ctx.minmusDist < 150 },

    { id: "m16", name: "登陆 Minmus", desc: "在 Minmus 表面软着陆", icon: "🟢", rewardFunds: 12000, rewardScience: 600,
      check: (ctx) => ctx.rocket.landedOnMinmus },

    { id: "m17", name: "Duna 飞掠", desc: "距离 Duna 小于 400 km", icon: "🔴", rewardFunds: 15000, rewardScience: 800,
      check: (ctx) => ctx.dunaDist < 400 },

    { id: "m19", name: "整流罩发射", desc: "携带整流罩发射", icon: "🧊", rewardFunds: 600, rewardScience: 10,
      check: (ctx) => ctx.rocket.parts && ctx.rocket.parts.fairing },

    { id: "m20", name: "着陆准备", desc: "携带着陆架", icon: "🦿", rewardFunds: 600, rewardScience: 10,
      check: (ctx) => ctx.rocket.parts && ctx.rocket.parts.legs },

    { id: "m21", name: "能源系统", desc: "携带太阳能板", icon: "☀️", rewardFunds: 600, rewardScience: 10,
      check: (ctx) => ctx.rocket.parts && ctx.rocket.parts.solar },

    { id: "m22", name: "对接准备", desc: "携带对接端口", icon: "🔗", rewardFunds: 600, rewardScience: 10,
      check: (ctx) => ctx.rocket.parts && ctx.rocket.parts.docking },

    { id: "m25", name: "科学探测", desc: "携带科学仪器", icon: "🔬", rewardFunds: 800, rewardScience: 40,
      check: (ctx) => ctx.rocket.parts && ctx.rocket.parts.science },

    { id: "m26", name: "深空通讯", desc: "携带通讯天线", icon: "📡", rewardFunds: 800, rewardScience: 40,
      check: (ctx) => ctx.rocket.parts && ctx.rocket.parts.antenna },

    { id: "m27", name: "推进剂管理", desc: "携带 RCS 燃料箱", icon: "🧪", rewardFunds: 800, rewardScience: 40,
      check: (ctx) => ctx.rocket.parts && ctx.rocket.parts.rcsTank },

    { id: "m28", name: "离子推进", desc: "使用离子推进器", icon: "⚡", rewardFunds: 3000, rewardScience: 200,
      check: (ctx) => ctx.rocket.stages.some(s => s.engine && s.engine.name === "离子推进器") },

    { id: "m24", name: "卫星星座", desc: "累计部署 3 颗卫星", icon: "🛰️", rewardFunds: 8000, rewardScience: 300,
      check: (ctx) => (records.satellites || []).length >= 3 },

    { id: "m36", name: "交会对接", desc: "成功完成一次空间对接", icon: "🔗", rewardFunds: 6000, rewardScience: 250,
      check: (ctx) => (records.docks || 0) > 0 },

    { id: "m29", name: "卫星专家", desc: "发射卫星型载具", icon: "🛰️", rewardFunds: 1500, rewardScience: 60,
      check: (ctx) => ctx.rocket.vehicleType === "satellite" },

    { id: "m30", name: "深空探测器", desc: "发射探测器型载具", icon: "🔭", rewardFunds: 1500, rewardScience: 60,
      check: (ctx) => ctx.rocket.vehicleType === "probe" },

    { id: "m31", name: "载人飞船", desc: "发射载人飞船", icon: "👨‍🚀", rewardFunds: 2500, rewardScience: 100,
      check: (ctx) => ctx.rocket.vehicleType === "crew" },

    { id: "m32", name: "货运飞船", desc: "发射货运飞船", icon: "📦", rewardFunds: 2000, rewardScience: 80,
      check: (ctx) => ctx.rocket.vehicleType === "cargo" },

    { id: "m33", name: "着陆器", desc: "发射着陆器", icon: "🦿", rewardFunds: 2500, rewardScience: 100,
      check: (ctx) => ctx.rocket.vehicleType === "lander" },

    { id: "m34", name: "空间站模块", desc: "发射空间站模块", icon: "🏗️", rewardFunds: 3000, rewardScience: 120,
      check: (ctx) => ctx.rocket.vehicleType === "station" },

    { id: "m35", name: "中继星", desc: "发射中继星", icon: "📡", rewardFunds: 2500, rewardScience: 100,
      check: (ctx) => ctx.rocket.vehicleType === "relay" },

  ];

  const MISSION_KEY = "ksp_missions_v1";
  let missionState = loadMissions();

  function loadMissions() {
    return Object.assign({ current: 0, completed: [] }, loadJSON(MISSION_KEY, {}));
  }
  function saveMissions() {
    saveJSON(MISSION_KEY, missionState);
  }

  function currentMission() {
    // 如果当前任务已经完成（例如旧存档），自动跳到下一个未完成任务
    let changed = false;
    while (missionState.current < MISSIONS.length &&
           missionState.completed.indexOf(MISSIONS[missionState.current].id) >= 0) {
      missionState.current++;
      changed = true;
    }
    if (changed) saveMissions();
    return MISSIONS[missionState.current] || null;
  }

  function missionContext() {
    if (!rocket) return null;
    const rr = Math.hypot(rocket.x, rocket.y);
    const alt = Math.max(0, rr - PLANET_R);
    const orb = orbitalElements(rocket);
    const mp = getMoonPos();
    const moonDist = Math.hypot(rocket.x - mp.x, rocket.y - mp.y);
    const mpMin = getMinmusPos();
    const minmusDist = Math.hypot(rocket.x - mpMin.x, rocket.y - mpMin.y);
    const mpDuna = getDunaPos();
    const dunaDist = Math.hypot(rocket.x - mpDuna.x, rocket.y - mpDuna.y);
    return { rocket, alt, orb, moonDist, minmusDist, dunaDist };
  }

  function checkMissions() {
    if (!rocket || (state !== "flight" && state !== "landed")) return;
    const mission = currentMission();
    if (!mission) return;
    if (missionState.completed.indexOf(mission.id) >= 0) return;
    const ctx = missionContext();
    if (!ctx) return;
    if (mission.check(ctx)) {
      missionState.completed.push(mission.id);
      saveMissions();
      records.funds = (records.funds || 0) + (mission.rewardFunds || 0);
      records.science = (records.science || 0) + (mission.rewardScience || 0);
      records.reputation = (records.reputation || 0) + (mission.rewardRep || 0);
      saveRecords();
      showMsg("任务完成：" + mission.name + " " + mission.icon + "  +" + (mission.rewardFunds||0) + " Funds / +" + (mission.rewardScience||0) + " Sci", 3500);
      if (missionState.current < MISSIONS.length - 1) {
        missionState.current++;
        saveMissions();
        setTimeout(() => {
          showMsg("新任务：" + MISSIONS[missionState.current].name, 2500);
        }, 1200);
      } else {
        showMsg("所有主线任务已完成！", 4000);
      }
    }
  }

  function renderMissions() {
    let html = "<h3 style='margin-bottom:8px'>当前主线</h3>";
    const cur = currentMission();
    if (cur) {
      const done = missionState.completed.indexOf(cur.id) >= 0;
      html += "<div style='background:#12233d; border:1px solid #2d4a75; border-radius:8px; padding:10px; margin-bottom:12px'>"
        + "<div style='font-size:18px; color:#ffd27e'>" + cur.icon + " " + cur.name + "</div>"
        + "<div style='color:#aac3e0; margin-top:4px'>" + cur.desc + "</div>"
        + "<div style='margin-top:6px'>奖励：💰 " + (cur.rewardFunds||0) + " Funds / 🔬 " + (cur.rewardScience||0) + " Sci</div>"
        + "<div style='margin-top:6px'>" + (done ? "✅ 已完成" : "⏳ 进行中") + "</div>"
        + "</div>";
    } else {
      html += "<div style='color:#7dff9a'>已通关全部主线任务</div>";
    }

    html += "<h3 style='margin:10px 0 8px'>全部任务</h3>";
    for (let i = 0; i < MISSIONS.length; i++) {
      const m = MISSIONS[i];
      const done = missionState.completed.indexOf(m.id) >= 0;
      const active = i === missionState.current;
      html += "<div style='opacity:" + (done ? 0.75 : 1) + "; border-bottom:1px solid #1d3152; padding:6px 0'>"
        + (done ? "✅" : (active ? "▶" : "🔒")) + " "
        + m.icon + " " + m.name
        + " <span style='color:#8fa6c8'>— " + m.desc + "</span>"
        + " <span style='color:#f5c86e'>💰" + (m.rewardFunds||0) + "/🔬" + (m.rewardScience||0) + "</span>"
        + (done ? " <span style='color:#7dff9a'>已完成</span>" : "")
        + "</div>";
    }
    const el = document.getElementById("missionContent");
    if (el) el.innerHTML = html;
  }

  function toggleMissions() {
    const panel = document.getElementById("missionPanel");
    if (!panel) return;
    if (panel.style.display === "block") {
      closePanel("missionPanel");
    } else {
      renderMissions();
      openPanel("missionPanel");
    }
  }

  // 初始化
  function init() {
    const btn = document.getElementById("missionsBtn");
    if (btn) btn.addEventListener("click", toggleMissions);
    const close = document.getElementById("closeMissions");
    if (close) close.addEventListener("click", () => {
      document.getElementById("missionPanel").style.display = "none";
    });
    window.addEventListener("keydown", (e) => {
      if (e.code === "KeyN") {
        e.preventDefault();
        toggleMissions();
      }
    });
    setInterval(checkMissions, 500);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }

  // 供存档系统读取/恢复任务进度
  window.getMissionState = function () {
    return JSON.parse(JSON.stringify(missionState));
  };
  window.setMissionState = function (state) {
    missionState = Object.assign({ current: 0, completed: [] }, state || {});
    saveMissions();
  };
})();
