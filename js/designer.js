// ===== 火箭仿真设计模块 =====
(function () {
  "use strict";

  function stageInfo(cfg, stage) {
    let eng, tanks, hasPod = false;
    if (stage === 1) { eng = cfg.eng1; tanks = cfg.tank1; hasPod = false; }
    else if (stage === 2) { eng = cfg.eng2; tanks = cfg.tank2; hasPod = !cfg.enable3; }
    else { eng = cfg.eng3; tanks = cfg.tank3; hasPod = true; }
    const fuel = tanks * TANK.fuel;
    const dry = (hasPod ? POD.mass : 0) + eng.mass + tanks * TANK.dry;
    return { eng, tanks, fuel, dry, initMass: dry + fuel };
  }

  function render() {
    const cfg = getBuildConfig();
    const s = buildStats(cfg);
    const st1 = stageInfo(cfg, 1);
    const st2 = stageInfo(cfg, 2);

    let html = "<h3 style='margin-bottom:8px'>当前设计</h3>";
    html += "<div style='background:#12233d; border:1px solid #2d4a75; border-radius:8px; padding:10px; margin-bottom:12px'>";
    html += "<div>第一级：<b>" + st1.eng.name + "</b> × " + st1.tanks + " 燃料箱</div>";
    html += "<div>第二级：<b>" + st2.eng.name + "</b> × " + st2.tanks + " 燃料箱</div>";
    if (cfg.enable3) {
      const st3 = stageInfo(cfg, 3);
      html += "<div>第三级：<b>" + st3.eng.name + "</b> × " + st3.tanks + " 燃料箱</div>";
    }
    html += "<div>总质量：<b>" + s.total.toFixed(1) + " t</b></div>";
    html += "<div>起飞推重比：<b>" + s.twr.toFixed(2) + "</b></div>";
    html += "<div>理论真空 Δv：<b>" + Math.round(s.dv) + " m/s</b></div>";
    html += "<div>载具类型：<b>" + (VEHICLE_TYPES[cfg.vehicleType] || VEHICLE_TYPES.custom).name + "</b></div>";
    html += "<div>载荷：" + (cfg.payloadEnabled ? "卫星载荷（0.5t）" : "无") + "</div>";
    html += "<div>乘员：" + (cfg.crewedEnabled ? "载人" : "无人") + "</div>";
    html += "<div>固体助推器：" + (cfg.boostersEnabled ? "× " + cfg.boosterCount : "无") + "</div>";
    html += "<div>附加部件："
      + (cfg.fairingEnabled ? "整流罩 " : "")
      + (cfg.legsEnabled ? "着陆架 " : "")
      + (cfg.parachuteEnabled ? "降落伞 " : "")
      + (cfg.solarEnabled ? "太阳能 " : "")
      + (cfg.dockingEnabled ? "对接端口 " : "")
      + (cfg.scienceEnabled ? "🔬科学仪器 " : "")
      + (cfg.antennaEnabled ? "天线 " : "")
      + (cfg.rcsTankEnabled ? "RCS燃料箱" : "")
      + "</div>";
    html += "</div>";

    html += "<h3 style='margin:10px 0 8px'>各级详细参数</h3>";
    html += "<div style='background:#0d1626; border:1px solid #1d3152; border-radius:8px; padding:10px; margin-bottom:8px'>";
    html += "<div style='color:#ff9d7e'>🟥 第一级</div>";
    html += "<div>发动机：<b>" + st1.eng.name + "</b>（推力 " + st1.eng.thrust + " kN，Isp " + st1.eng.isp + "s）</div>";
    html += "<div>干质量：<b>" + st1.dry.toFixed(2) + " t</b>，燃料：<b>" + st1.fuel.toFixed(1) + " t</b></div>";
    html += "<div>初始质量：<b>" + st1.initMass.toFixed(2) + " t</b></div>";
    html += "</div>";
    html += "<div style='background:#0d1626; border:1px solid #1d3152; border-radius:8px; padding:10px; margin-bottom:8px'>";
    html += "<div style='color:#7ec8ff'>🟩 第二级</div>";
    html += "<div>发动机：<b>" + st2.eng.name + "</b>（推力 " + st2.eng.thrust + " kN，Isp " + st2.eng.isp + "s）</div>";
    html += "<div>干质量：<b>" + st2.dry.toFixed(2) + " t</b>，燃料：<b>" + st2.fuel.toFixed(1) + " t</b></div>";
    html += "<div>初始质量：<b>" + st2.initMass.toFixed(2) + " t</b></div>";
    html += "</div>";

    if (cfg.enable3) {
      const st3 = stageInfo(cfg, 3);
      html += "<div style='background:#0d1626; border:1px solid #1d3152; border-radius:8px; padding:10px; margin-bottom:8px'>";
      html += "<div style='color:#b39ddb'>🟦 第三级</div>";
      html += "<div>发动机：<b>" + st3.eng.name + "</b>（推力 " + st3.eng.thrust + " kN，Isp " + st3.eng.isp + "s）</div>";
      html += "<div>干质量：<b>" + st3.dry.toFixed(2) + " t</b>，燃料：<b>" + st3.fuel.toFixed(1) + " t</b></div>";
      html += "<div>初始质量：<b>" + st3.initMass.toFixed(2) + " t</b></div>";
      html += "</div>";
    }

    html += "<h3 style='margin:10px 0 8px'>仿真评估</h3>";
    html += "<div style='background:#0d1626; border:1px solid #1d3152; border-radius:8px; padding:10px'>";
    if (cfg.tank1 < 1) html += "<div style='color:#ff8080'>⚠️ 第一级至少需要 1 个燃料箱。</div>";
    else if (s.twr < 1) html += "<div style='color:#ff8080'>⚠️ 起飞推重比不足，无法升空！</div>";
    else html += "<div style='color:#7dff9a'>✅ 可以起飞</div>";
    if (s.dv < 3500) html += "<div style='color:#ffb347'>⚠️ Δv 较低，入轨会比较困难</div>";
    else if (s.dv < 6000) html += "<div style='color:#7dff9a'>✅ Δv 足以完成近地轨道任务</div>";
    else html += "<div style='color:#7dff9a'>Δv 充足，具备挑战月球任务的潜力</div>";
    html += "</div>";

    html += "<h3 style='margin:10px 0 8px'>未来扩展规划</h3>";
    html += "<div style='color:#8fa6c8; font-size:13px; line-height:1.8'>";
    html += "• 组装模式：多级火箭、捆绑助推器、整流罩、分离器<br>";
    html += "• 细致操控：RCS、动量轮、SAS 模式、节点机动<br>";
    html += "• 卫星发射：入轨后部署卫星载荷<br>";
    html += "• 载人航天：指令舱、生命维持、返回舱<br>";
    html += "• 星际航行：前往其他星球、降落、返航<br>";
    html += "</div>";

    const el = document.getElementById("designerContent");
    if (el) el.innerHTML = html;
  }

  function openDesigner() {
    render();
    openPanel("designerPanel");
  }

  function closeDesigner() {
    closePanel("designerPanel");
  }

  function init() {
    const btn = document.getElementById("designerBtn");
    if (btn) btn.addEventListener("click", openDesigner);
    const close = document.getElementById("closeDesigner");
    if (close) close.addEventListener("click", closeDesigner);
    const panel = document.getElementById("designerPanel");
    if (panel) {
      // 如果建造参数变化，打开时重新渲染即可
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
