// ===== 新手引导系统 =====
(function () {
  "use strict";

  const TUTORIAL_KEY = "ksp_tutorial_done_v1";

  function orbitCard(id, title, svg, desc, ops) {
    return "<div style='background:#0d1626;border:1px solid #2d4a75;border-radius:10px;padding:10px'>"
      + "<div style='color:#9fe8ff;font-weight:bold;margin-bottom:6px'>" + title + "</div>"
      + svg
      + "<div style='color:#c6d6f0;font-size:12px;margin-top:6px'>" + desc + "</div>"
      + "<div style='color:#ffd27e;font-size:12px;margin-top:4px'>" + ops + "</div>"
      + "</div>";
  }

  function orbitStepContent() {
    const orbitSvg = "<svg viewBox='0 0 260 170' style='width:100%;background:#0a1428;border-radius:8px'>"
      + "<defs><marker id='arrowOrbitTutorial' viewBox='0 0 10 10' refX='8' refY='5' markerWidth='10' markerHeight='10' markerUnits='userSpaceOnUse' orient='auto'><path d='M 0 0 L 10 5 L 0 10 z' fill='#fff'/></marker></defs>"
      + "<ellipse cx='132' cy='85' rx='100' ry='55' fill='none' stroke='#00e5ff' stroke-width='2.5'/>"
      + "<circle cx='52' cy='85' r='22' fill='#1a3a5a' stroke='#4d9fff' stroke-width='2'/>"
      + "<circle cx='32' cy='85' r='4' fill='#7dff9a'/><text x='4' y='80' fill='#7dff9a' font-size='10'>Pe</text><text x='4' y='92' fill='#7dff9a' font-size='8'>近地点</text>"
      + "<circle cx='232' cy='85' r='4' fill='#ffd27e'/><text x='240' y='36' text-anchor='end' fill='#ffd27e' font-size='10'>Ap 远地点</text>"
      + "<circle cx='82' cy='37.4' r='3.5' fill='#fff' stroke='#0a1428' stroke-width='1'/>"
      + "<path d='M 82 37.4 L 105 30.4' fill='none' stroke='#fff' stroke-width='2' marker-end='url(#arrowOrbitTutorial)'/>"
      + "<text x='44' y='22' fill='#fff' font-size='9'>飞行器</text>"
      + "<text x='118' y='20' fill='#fff' font-size='9'>飞行方向</text>"
      + "</svg>";
    const escapeSvg = "<svg viewBox='0 0 260 170' style='width:100%;background:#0a1428;border-radius:8px'>"
      + "<defs><marker id='arrowEscapeTutorial' viewBox='0 0 10 10' refX='8' refY='5' markerWidth='10' markerHeight='10' markerUnits='userSpaceOnUse' orient='auto'><path d='M 0 0 L 10 5 L 0 10 z' fill='#ffb347'/></marker></defs>"
      + "<circle cx='70' cy='95' r='22' fill='#1a3a5a' stroke='#4d9fff' stroke-width='2'/>"
      + "<circle cx='70' cy='95' r='50' fill='none' stroke='#2a4a6a' stroke-width='1.2' stroke-dasharray='4 5'/>"
      + "<path d='M 70 45 C 110 45, 160 25, 240 5' fill='none' stroke='#ffb347' stroke-width='2.5' marker-end='url(#arrowEscapeTutorial)'/>"
      + "<circle cx='70' cy='45' r='4' fill='#ffd27e' stroke='#fff' stroke-width='1'/>"
      + "<text x='126' y='58' fill='#ffd27e' font-size='10'>加速点</text>"
      + "<text x='160' y='40' fill='#ffb347' font-size='10'>逃逸/转移方向</text>"
      + "</svg>";
    const landSvg = "<svg viewBox='0 0 260 180' style='width:100%;background:#0a1428;border-radius:8px'>"
      + "<defs><marker id='arrowLandTutorial' viewBox='0 0 10 10' refX='8' refY='5' markerWidth='10' markerHeight='10' markerUnits='userSpaceOnUse' orient='auto'><path d='M 0 0 L 10 5 L 0 10 z' fill='#ff6b6b'/></marker></defs>"
      + "<circle cx='130' cy='165' r='60' fill='#1a3a5a' stroke='#4d9fff' stroke-width='2'/>"
      + "<circle cx='130' cy='165' r='85' fill='none' stroke='#00e5ff' stroke-width='1.5' stroke-dasharray='5 5'/>"
      + "<path d='M 130 80 C 100 82, 80 105, 80 135' fill='none' stroke='#ff6b6b' stroke-width='2.5' marker-end='url(#arrowLandTutorial)'/>"
      + "<circle cx='130' cy='80' r='5' fill='#fff'/><text x='136' y='76' fill='#fff' font-size='10'>反向减速</text>"
      + "<text x='10' y='122' fill='#ff6b6b' font-size='9'>进入大气</text>"
      + "<text x='10' y='134' fill='#ff6b6b' font-size='9'>接近表面</text>"
      + "</svg>";

    return "<div style='display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:10px;margin-top:8px'>"
      + orbitCard("orbit", "环绕轨道", orbitSvg,
          "火箭围绕行星做椭圆/近圆运动，近地点 Pe 高于大气层（70 km）。",
          "离开大气层后水平加速，直到 Pe > 70 km 即可入轨。")
      + orbitCard("escape", "逃逸（转移）轨道", escapeSvg,
          "速度超过逃逸速度，或沿转移轨道飞向 Muna / Minmus / Duna。",
          "在近地点沿速度方向加速，直到轨道变为双曲线/转移轨道。")
      + orbitCard("landing", "降落轨道", landSvg,
          "从轨道上反向减速，使近地点降低并最终接触地表。",
          "在远地点反向点火降低近地点，接近表面前垂直减速着陆。")
      + "</div>";
  }

  const STEPS = [
    { title: "欢迎来到迷你坎巴拉", content: "这是一款 2D 火箭建造与轨道飞行游戏。你将学习如何设计火箭、发射、入轨、建设空间站，并挑战更遥远的太空任务。" },
    { title: "1. 建造火箭", content: "新游戏默认配置可以直接发射。第一级用中型发动机和 2 个燃料箱，第二级用小型发动机和 1 个燃料箱。按 R 可切换到轨道视图查看发射台与在轨物体。注意起飞推重比（TWR）必须大于 1，否则无法升空。未在科技树中研究的部件会被禁用。" },
    { title: "2. 载具类型与载荷", content: "可以选择卫星、探测器、载人飞船、货运飞船、着陆器、空间站模块、中继星等载具类型，预设会自动配置对应模块。也可以切回自定义手动调整。" },
    { title: "3. 发射与控制", content: "点击「发射」后，火箭会出现在轨道视图的发射台上；使用 ↑/W 增加油门起飞，↓/S 减小油门，←/→ 或 A/D 旋转火箭。按空格进行级间分离。按 H 可开启自动入轨辅助。" },
    { title: "4. 入轨技巧", content: "离开大气层（70 km）后，逐渐转向水平方向加速。当近地点 Pe 高于 70 km 时，就进入了稳定轨道。" },
    { title: "4.5 三种轨道图解", content: orbitStepContent() },
    { title: "5. 辅助功能", content: "按 R 可在轨道/建造视图间切换；按 T 切换 SAS（保持/速度/反速度/径向），按 E/Q 时间加速，按 P 暂停，按 M 打开轨道地图，按 . 打开全局地图，按 Z/X 缩放，按 O 打开显示设置。" },
    { title: "6. 进阶操控", content: "按 F 开启 RCS，使用 I/K/J/L 平移；按 V 开启精细操控；按 G 显示机动节点；按 Y 切换目标天体；双击 Tab 或按 [ / ] 可真正切换并控制火箭或在轨载荷；按 / 可打开在轨列表并用数字键快速切换，还能手动忽略某些载荷。着陆或坠毁的航天器默认跳过，在列表点「恢复」可重新选中。未受控物体会在轨道视图中继续运行。" },
    { title: "7. 多次发射与空间站", content: "每次任务完成后，已部署的卫星、释放的空间站模块会永久保留。轨道视图左侧 HUD 小地图会显示所有星体与载荷位置，并高亮当前操纵对象。返回建造界面后仍可用双击 Tab、[ / ] 或 M 重新接管停放的火箭/载荷。可以多次发射逐步建设星座和空间站。携带对接端口并低速接近目标即可自动对接；控制科学载荷时按 B 可进行科学实验。" },
    { title: "8. 科技与建筑", content: "完成任务获得 Science 和 Funds。在「科技树」中研究新部件，在「建筑升级」中提升发射台、跟踪站、任务控制等级。" },
    { title: "9. 挑战与目标", content: "打开「任务」面板可以查看循序渐进的主线挑战：起飞、穿大气、入轨、环游、月球飞掠、逃逸、三级火箭、RCS 机动、空间站、中继星等。祝你好运！" },
  ];

  let stepIndex = 0;

  function isDone() {
    try {
      return localStorage.getItem(TUTORIAL_KEY) === "1";
    } catch (e) {
      return false;
    }
  }

  function setDone() {
    try {
      localStorage.setItem(TUTORIAL_KEY, "1");
    } catch (e) {}
  }

  function render() {
    const step = STEPS[stepIndex];
    const content = document.getElementById("tutorialContent");
    if (!content) return;
    content.innerHTML = "<h3 style='color:#ffd27e; margin-bottom:8px'>" + step.title + "</h3>"
      + "<div style='color:#dbe4ff'>" + step.content + "</div>"
      + "<div style='color:#7e93b5; margin-top:12px'>第 " + (stepIndex + 1) + " / " + STEPS.length + " 步</div>";
    const prev = document.getElementById("tutorialPrev");
    const next = document.getElementById("tutorialNext");
    if (prev) prev.style.visibility = stepIndex === 0 ? "hidden" : "visible";
    if (next) next.textContent = stepIndex === STEPS.length - 1 ? "完成" : "下一步";
  }

  function openTutorial() {
    stepIndex = 0;
    render();
    openPanel("tutorialPanel");
  }

  function closeTutorial() {
    closePanel("tutorialPanel");
    setDone();
  }

  function next() {
    if (stepIndex < STEPS.length - 1) {
      stepIndex++;
      render();
    } else {
      closeTutorial();
    }
  }

  function prev() {
    if (stepIndex > 0) {
      stepIndex--;
      render();
    }
  }

  // 供游戏内 Esc 等通用关闭逻辑调用，确保关闭即标记教程完成
  window.closeTutorial = closeTutorial;

  function init() {
    const openBtn = document.getElementById("tutorialBtn");
    if (openBtn) openBtn.addEventListener("click", openTutorial);
    const nextBtn = document.getElementById("tutorialNext");
    const prevBtn = document.getElementById("tutorialPrev");
    const skipBtn = document.getElementById("tutorialSkip");
    if (nextBtn) nextBtn.addEventListener("click", next);
    if (prevBtn) prevBtn.addEventListener("click", prev);
    if (skipBtn) skipBtn.addEventListener("click", closeTutorial);
    // 首次访问自动打开（等进入游戏后）
    if (!isDone()) {
      const tryOpen = () => {
        if (isDone()) return;
        window.removeEventListener("gameEntered", tryOpen);
        setTimeout(openTutorial, 300);
      };
      const entry = document.getElementById("entryScreen");
      if (entry && entry.style.display !== "none") {
        window.addEventListener("gameEntered", tryOpen);
      } else {
        tryOpen();
      }
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
