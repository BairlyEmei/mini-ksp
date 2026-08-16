// ===== 恒星系系统预留接口 =====
// 当前版本只实现“母星 + 卫星”系统。
// 这里定义未来多恒星系 / 多行星系统的数据结构和注册接口，
// 方便后续扩展而不需要改动核心物理逻辑。

window.StarSystem = (function () {
  "use strict";

  // 天体统一结构（未来实现）
  // {
  //   id: "kerbin",
  //   name: "Kerbin",
  //   type: "planet",            // planet | moon | star | asteroid
  //   parentId: null,            // 围绕谁公转
  //   radius: 600,               // km
  //   mu: 3528,                  // km^3/s^2
  //   orbitR: 0,                 // 相对 parent 的轨道半径
  //   atmoHeight: 70,
  //   color: "#4a7fb5",
  //   texture: "kerbin",
  //   moons: []
  // }

  const bodies = [];

  function registerBody(body) {
    if (!body || !body.id) return false;
    bodies.push(body);
    return true;
  }

  function getBodies() {
    return bodies.slice();
  }

  function getBody(id) {
    return bodies.find(b => b.id === id) || null;
  }

  function clearBodies() {
    bodies.length = 0;
  }

  return {
    version: 1,
    registerBody,
    getBodies,
    getBody,
    clearBodies,
  };
})();
