// 需安装 Playwright 和 Chromium。运行 node --test tests/game.test.cjs
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");
const { resolve } = require("node:path");
const { chromium } = require("playwright");

let browser;
before(async () => {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: ["--enable-unsafe-swiftshader"] });
});
after(async () => { await browser?.close(); });

async function scenario(t, run) {
  const page = await browser.newPage();
  t.after(() => page.close());
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  // 仅由测试控制帧时间，使用独立浏览器上下文隔离存档。
  await page.addInitScript(() => { window.requestAnimationFrame = () => 0; });
  await page.goto(pathToFileURL(resolve(__dirname, "../index.html")).href);
  await page.evaluate(() => document.getElementById("newGameBtn").click());
  const result = await page.evaluate(run);
  assert.deepEqual(errors, []);
  return result;
}

test("初始设计可发射，时间加速下天体和火箭同步，分级后 HUD 更新", async t => {
  const data = await scenario(t, () => {
    $("launchBtn").click();
    const startAngle = moonAngle;
    for (let i = 0; i < 10; i++) loop(lastFrame + 12);
    timeWarp = 64;
    rocket.throttle = 1;
    loop(lastFrame + 50);
    onKeyDown(new KeyboardEvent("keydown", {code:"Space"}));
    loop(lastFrame + 12);
    return [rocket.time, (moonAngle - startAngle) / MOON.angularSpeed, rocket.onPad, $("hStage").textContent];
  });
  assert.ok(Math.abs(data[0] - 4.088) < 1e-9);
  assert.ok(Math.abs(data[0] - data[1]) < 1e-9);
  assert.deepEqual(data.slice(2), [false, "2 / 2"]);
});

test("发射台附近坠毁只结算一次，返回建造保留残骸并支持手动恢复", async t => {
  const result = await scenario(t, () => {
    startFlight();
    Object.assign(rocket, {onPad:false, x:3, y:600, vy:-1});
    loop(16);
    loop(32);
    const impact = [state, records.history.length, loadJSON(AUTO_SAVE_KEY).records.history[0].result];
    switchToBuildView();
    const parked = [state, getVesselCount(), getSelectableVesselEntries().length];
    renderVesselList();
    $("vesselListContent").querySelector("button").click();
    cycleVessel(1);
    loop(48);
    return [...impact, ...parked, state, records.history.length];
  });
  assert.deepEqual(result, ["crashed", 1, "坠毁", "build", 1, 0, "crashed", 1]);
});

test("母星软着陆后可继续时间，地表位置读档不漂移", async t => {
  const result = await scenario(t, () => {
    startFlight();
    Object.assign(rocket, {onPad:false, y:600.00001, vy:-0.002});
    loop(16);
    const landed = [state, paused, rocket.parentBody];
    paused = false;
    loop(32);
    const resumed = !paused;
    const x = rocket.x;
    autoSave(true);
    loadAutoSave();
    const r = getRockets()[0];
    updateGroundedVessel(r, 0);
    return [...landed, resumed, x < 0, Math.abs(r.x - x) < 1e-9, records.history.length];
  });
  assert.deepEqual(result, ["landed", true, "home", true, true, true, 1]);
});

test("多枚火箭与载荷依次切换，忽略和姿态设置随存档隔离", async t => {
  const result = await scenario(t, () => {
    startFlight();
    rocket.name = "A";
    records.rockets.push({...createRocket(getBuildConfig()), name:"B"});
    records.satellites.push({name:"S", x:0, y:700, vx:2.2, vy:0});
    sasMode = 1;
    sasTargetAngle = 0;
    const order = [];
    for (let i = 0; i < 3; i++) {
      cycleVessel(1);
      order.push(vesselName());
      if (i === 0) sasTargetAngle = 1;
    }
    const angle = sasTargetAngle;
    cycleVessel(-1);
    fineMode = rcsOn = true;
    saveGameToSlot(1);
    toggleIgnoreVessel(rocket.uid);
    autoSave(true);
    loadAutoSave();
    const count = getSelectableVesselEntries().length;
    loadGameFromSlot(1);
    switchToVesselByNumber(3);
    return [order, angle, count, vesselName(), fineMode, rcsOn];
  });
  assert.deepEqual(result, [["B", "S", "A"], 0, 2, "S", true, true]);
});

test("释放或对接后读自动存档不会复活原火箭", async t => {
  const result = await scenario(t, () => {
    const counts = [];
    for (const action of ["release", "dock"]) {
      newGame();
      startFlight();
      const orbit = {x:0, y:700, vx:Math.sqrt(MU / 700), vy:0};
      Object.assign(rocket, orbit, {onPad:false, vehicleType:"station"});
      if (action === "release") {
        releaseModule();
      } else {
        rocket.parts.docking = true;
        records.satellites.push({...orbit, docking:true});
        tryDock();
      }
      loadAutoSave();
      counts.push([rocket, getVesselCount(), records.history[0].result]);
    }
    return counts;
  });
  assert.deepEqual(result, [[null, 1, "模块部署"], [null, 1, "对接成功"]]);
});

test("3D 工作台用默认设计完成自动入轨后关机", async t => {
  const page = await browser.newPage();
  t.after(() => page.close());
  await page.goto(pathToFileURL(resolve(__dirname, "../index.html")).href);
  await page.evaluate(() => {
    $("newGameBtn").click();
    $("assembly3DBtn").click();
    $("asmLoadCurrent").click();
    $("asmAutoSpeed").value = "64";
    $("asmAutoOrbit").click();
  });
  await page.waitForFunction(() => $("asmStats").textContent.includes("已入轨"));
  const stats = await page.evaluate(() => Object.fromEntries(
    [...$("asmStats").querySelectorAll(".asm-stat-row")].map(row => [row.firstChild.textContent, row.lastChild.textContent])
  ));
  assert.ok(parseFloat(stats["近地点"]) >= 70);
  assert.equal(stats["当前推力"], "0 kN");
  assert.equal(stats["当前级"], "2 / 2");
});

test("Muna、Minmus 与 Duna 触地后保持在同一侧，释放模块读档保留着陆点", async t => {
  const result = await scenario(t, () => {
    return ["muna", "minmus", "duna"].map(id => {
      newGame();
      startFlight();
      const body = getBodyState(id);
      Object.assign(rocket, {
        x:body.x + body.radius, y:body.y, vx:body.vx, vy:body.vy,
        onPad:false, vehicleType:"lander"
      });
      loop(lastFrame + 5);
      const landed = state === "landed" && rocket.x > body.x;
      const angle = rocket.surfaceAngle;
      releaseModule();
      loadAutoSave();
      const sat = getSatellites()[0];
      updateMoon(60);
      advanceVessel(sat, 60);
      const b = getBodyState(id);
      const expectedX = b.x + b.radius * Math.cos(angle + b.rot);
      return landed && sat.parentBody === id && Math.abs(sat.x - expectedX) < 1e-9;
    });
  });
  assert.deepEqual(result, [true, true, true]);
});

test("兼容缺少自转和保持角度数据的旧档，跳过已合并的原火箭", async t => {
  const result = await scenario(t, () => {
    const activeRocket = {...createRocket(getBuildConfig()), _sasMode:1, angle:0.4};
    const legacy = {version:1, activeRocket, records:{flights:1}};
    saveJSON(AUTO_SAVE_KEY, legacy);
    loadAutoSave();
    switchToOrbitView();
    const restored = [getVesselCount(), homeRot, sasTargetAngle];
    activeRocket.__docked = true;
    saveJSON(AUTO_SAVE_KEY, legacy);
    loadAutoSave();
    return [...restored, rocket, getVesselCount()];
  });
  assert.deepEqual(result, [1, 0, 0.4, null, 0]);
});
