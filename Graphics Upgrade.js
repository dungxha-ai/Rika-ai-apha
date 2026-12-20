/* =====================================================================
   RIKA GRAPHICS UPGRADE v1.0.0
   Module nâng cấp đồ họa cho Planner 3D (không sửa logic gameplay).
   Gắn qua global.RikaGraphics: attach() / frame() / applyCamera()
   ===================================================================== */
(function (global) {
  "use strict";
  if (!global || global.RikaGraphics) return;

  var LS_LEVEL = "rika.gfx.level.v1";
  var LS_SENS = "rika.sens.v1";

  var LEVELS = {
    low: {
      label: "THẤP",
      pixelRatio: 0.85,
      shadows: false,
      shadowType: "BasicShadowMap",
      shadowSize: 512,
      fogNear: 70,
      fogFar: 300,
      drawDistance: 700,
      exposure: 1.02,
      lodTickMs: 240
    },
    medium: {
      label: "VỪA",
      pixelRatio: 1.1,
      shadows: true,
      shadowType: "PCFShadowMap",
      shadowSize: 1024,
      fogNear: 120,
      fogFar: 520,
      drawDistance: 1300,
      exposure: 1.05,
      lodTickMs: 200
    },
    high: {
      label: "CAO",
      pixelRatio: 1.75,
      shadows: true,
      shadowType: "PCFSoftShadowMap",
      shadowSize: 2048,
      fogNear: 180,
      fogFar: 760,
      drawDistance: 2500,
      exposure: 1.08,
      lodTickMs: 160
    }
  };

  var state = {
    p3d: null,
    level: "medium",
    auto: true,
    ceiling: "high",
    fps: 60,
    fpsSmooth: 60,
    lowTimer: 0,
    highTimer: 0,
    hud: null,
    hudFps: null,
    hudBtns: {},
    sensInput: null,
    sens: 1,
    sensOpen: false,
    colliders: [],
    colliderAt: 0,
    shrunk: false,
    baseDist: 4.8,
    raycaster: null,
    tmpDir: null,
    tmpVec: null,
    tickAt: 0
  };

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function lsGet(k, d) {
    try { var v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; }
  }
  function lsSet(k, v) {
    try { localStorage.setItem(k, v); } catch (e) {}
  }

  /* ---------- Cảm ứng: độ nhạy xoay camera ---------- */
  function getSensitivity() {
    var v = parseFloat(lsGet(LS_SENS, "1"));
    if (!isFinite(v)) v = 1;
    return clamp(v, 0.4, 2.4);
  }
  function setSensitivity(v) {
    v = clamp(parseFloat(v) || 1, 0.4, 2.4);
    lsSet(LS_SENS, String(v));
    state.sens = v;
  }

  /* ---------- Tự dò sức máy để đặt trần đồ họa ---------- */
  function detectCeiling() {
    try {
      var cores = navigator.hardwareConcurrency || 4;
      var mem = navigator.deviceMemory || 4;
      var dpr = window.devicePixelRatio || 1;
      var touch = (navigator.maxTouchPoints || 0) > 0;
      if (cores <= 2 || mem <= 2) return "low";
      if (touch && (cores <= 6 || dpr < 2)) return "medium";
      if (cores <= 4 || mem <= 4) return "medium";
      return "high";
    } catch (e) { return "medium"; }
  }

  /* ---------- Áp dụng mức đồ họa vào scene ---------- */
  function applyLevel(name, silent) {
    var p3d = state.p3d;
    var cfg = LEVELS[name] || LEVELS.medium;
    state.level = LEVELS[name] ? name : "medium";
    if (!p3d || !p3d.renderer) return;

    try {
      var renderer = p3d.renderer;
      var THREE = p3d.THREE;
      var dpr = (p3d.gfx && p3d.gfx.maxDpr) || window.devicePixelRatio || 1;

      renderer.setPixelRatio(clamp(Math.min(dpr * 1.0, cfg.pixelRatio), 0.6, 2));
      try { if (typeof global.dispatchEvent === "function") window.dispatchEvent(new Event("resize")); } catch (e) {}

      if (renderer.shadowMap) {
        renderer.shadowMap.enabled = !!cfg.shadows;
        if (THREE && THREE[cfg.shadowType] != null) renderer.shadowMap.type = THREE[cfg.shadowType];
        renderer.shadowMap.needsUpdate = true;
      }

      if (p3d.sun) {
        if (p3d.sun.shadow) {
          var size = cfg.shadowSize;
          p3d.sun.shadow.mapSize.set(size, size);
          if (p3d.sun.shadow.map) {
            try { p3d.sun.shadow.map.dispose(); } catch (e) {}
            p3d.sun.shadow.map = null;
          }
          p3d.sun.shadow.needsUpdate = true;
        }
        p3d.sun.castShadow = !!cfg.shadows;
      }

      if (p3d.scene && p3d.scene.fog) {
        p3d.scene.fog.near = cfg.fogNear;
        p3d.scene.fog.far = cfg.fogFar;
      }

      if (p3d.camera) {
        p3d.camera.far = cfg.drawDistance;
        p3d.camera.updateProjectionMatrix();
      }

      if ("toneMappingExposure" in renderer) renderer.toneMappingExposure = cfg.exposure;

      p3d.gfx = p3d.gfx || {};
      p3d.gfx.level = state.level;
      p3d.gfx.lodTickMs = cfg.lodTickMs;
      p3d.lastLodTick = 0; // buộc tính lại LOD ngay

      if (!silent) updateHud();
    } catch (err) {
      console.warn("[RikaGraphics] applyLevel:", err);
    }
  }

  function setLevel(name, fromUser) {
    if (name === "auto") {
      setAuto(true);
      return;
    }
    if (!LEVELS[name]) return;
    state.auto = false;
    state.lowTimer = 0;
    state.highTimer = 0;
    lsSet(LS_LEVEL, name);
    applyLevel(name);
    if (fromUser) updateHud();
  }

  function setAuto(on) {
    state.auto = !!on;
    lsSet(LS_LEVEL, state.auto ? "auto" : state.level);
    if (state.auto) {
      var start = state.ceiling === "low" ? "low" : state.ceiling === "medium" ? "medium" : "high";
      applyLevel(start);
    }
    updateHud();
  }

  /* ---------- HUD: FPS + nút chọn mức + thanh độ nhạy ---------- */
  function injectCss() {
    if (document.getElementById("rikaGfxCss")) return;
    var css = document.createElement("style");
    css.id = "rikaGfxCss";
    css.textContent = [
      "#rikaGfxHud{position:fixed;right:10px;bottom:10px;z-index:99999;display:flex;flex-direction:column;gap:6px;",
      "font-family:system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;pointer-events:none;user-select:none;-webkit-user-select:none}",
      "#rikaGfxHud .rgx-row{display:flex;gap:5px;pointer-events:auto;justify-content:flex-end;flex-wrap:wrap;max-width:min(86vw,420px)}",
      "#rikaGfxHud button.rgx-btn{appearance:none;border:0;border-radius:11px;padding:7px 11px;font-size:12px;font-weight:700;",
      "letter-spacing:.02em;color:#fff;background:rgba(20,24,34,.72);backdrop-filter:blur(8px);",
      "box-shadow:0 3px 10px rgba(0,0,0,.28);transition:transform .12s ease,background .18s ease,box-shadow .18s ease;cursor:pointer}",
      "#rikaGfxHud button.rgx-btn:hover{background:rgba(42,58,90,.86);transform:translateY(-1px)}",
      "#rikaGfxHud button.rgx-btn:active{transform:scale(.94)}",
      "#rikaGfxHud button.rgx-btn.on{background:linear-gradient(150deg,#12b886,#0ca678);box-shadow:0 4px 14px rgba(18,184,134,.45)}",
      "#rikaGfxHud .rgx-fps{pointer-events:auto;align-self:flex-end;border-radius:10px;padding:5px 10px;font-size:12px;font-weight:700;",
      "color:#e7f5ff;background:rgba(12,16,24,.68);backdrop-filter:blur(8px);box-shadow:0 3px 10px rgba(0,0,0,.25)}",
      "#rikaGfxHud .rgx-fps.good{color:#8ce99a}.rgx-fps.mid{color:#ffe066}.rgx-fps.bad{color:#ff8787}",
      "#rikaGfxHud .rgx-sens{display:none;align-items:center;gap:8px;pointer-events:auto;padding:7px 11px;border-radius:12px;",
      "background:rgba(12,16,24,.78);backdrop-filter:blur(8px);color:#dee2e6;font-size:12px;font-weight:600}",
      "#rikaGfxHud .rgx-sens.open{display:flex}",
      "#rikaGfxHud input.rgx-range{width:120px;accent-color:#12b886;height:18px}",
      "#rikaGfxHud.hidden{display:none}"
    ].join("");
    (document.head || document.documentElement).appendChild(css);
  }

  function buildHud() {
    if (state.hud || !document.body) return;
    injectCss();
    var hud = document.createElement("div");
    hud.id = "rikaGfxHud";

    var fps = document.createElement("div");
    fps.className = "rgx-fps good";
    fps.textContent = "60 FPS · VỪA";
    hud.appendChild(fps);

    var sens = document.createElement("div");
    sens.className = "rgx-sens";
    var lab = document.createElement("span");
    lab.textContent = "Độ nhạy";
    var input = document.createElement("input");
    input.type = "range";
    input.min = "0.4";
    input.max = "2.4";
    input.step = "0.05";
    input.value = String(getSensitivity());
    input.className = "rgx-range";
    var val = document.createElement("span");
    val.textContent = parseFloat(input.value).toFixed(2) + "×";
    sens.appendChild(lab); sens.appendChild(input); sens.appendChild(val);
    state.sensInput = input;
    hud.appendChild(sens);
    state.sensBox = sens;
    state.sensVal = val;

    var row = document.createElement("div");
    row.className = "rgx-row";
    var names = [["low", "THẤP"], ["medium", "VỪA"], ["high", "CAO"], ["auto", "AUTO"]];
    for (var i = 0; i < names.length; i++) {
      var b = document.createElement("button");
      b.className = "rgx-btn";
      b.type = "button";
      b.textContent = names[i][1];
      b.dataset.level = names[i][0];
      b.addEventListener("click", function (ev) {
        ev.stopPropagation();
        setLevel(this.dataset.level, true);
      });
      row.appendChild(b);
      state.hudBtns[names[i][0]] = b;
    }
    var sensBtn = document.createElement("button");
    sensBtn.className = "rgx-btn";
    sensBtn.type = "button";
    sensBtn.textContent = "⚙";
    sensBtn.title = "Độ nhạy xoay";
    sensBtn.addEventListener("click", function (ev) {
      ev.stopPropagation();
      sens.classList.toggle("open");
    });
    row.appendChild(sensBtn);
    hud.appendChild(row);

    // Chặn sự kiện chuột/cảm ứng rò rỉ xuống canvas (không xoay camera khi bấm nút)
    var stop = function (ev) { ev.stopPropagation(); };
    ["pointerdown", "mousedown", "touchstart", "wheel", "dblclick"].forEach(function (t) {
      hud.addEventListener(t, stop, { passive: false });
    });

    input.addEventListener("input", function () {
      state.sens = parseFloat(input.value) || 1;
      setSensitivity(state.sens);
      val.textContent = state.sens.toFixed(2) + "×";
    });

    document.body.appendChild(hud);
    state.hud = hud;
    state.hudFps = fps;
    updateHud();
  }

  function updateHud() {
    if (!state.hud) return;
    var cfg = LEVELS[state.level] || LEVELS.medium;
    if (state.hudFps) {
      var f = Math.round(state.fpsSmooth);
      state.hudFps.textContent = f + " FPS · " + cfg.label + (state.auto ? " · AUTO" : "");
      state.hudFps.className = "rgx-fps " + (f >= 52 ? "good" : f >= 40 ? "mid" : "bad");
    }
    for (var k in state.hudBtns) {
      var b = state.hudBtns[k];
      var on = (k === "auto") ? state.auto : (!state.auto && k === state.level);
      b.classList.toggle("on", !!on);
    }
  }

  /* ---------- Camera: chống xuyên tường bằng Raycaster ---------- */
  var NO_COLLIDE_TYPES = {
    floor: 1, road: 1, sidewalk: 1, rug: 1, crosswalk: 1, door: 1, window: 1, arch: 1,
    sit_block: 1, interior_seat_block: 1, water: 1, grass: 1, cloud: 1
  };

  function collectColliders(p3d) {
    var out = [];
    var target = p3d.orbit && p3d.orbit.target;
    if (!target) return out;
    var maxD2 = 12 * 12;
    var pushIfNear = function (obj) {
      if (!obj || !obj.visible) return;
      var t = obj.userData && obj.userData.type;
      if (NO_COLLIDE_TYPES[t]) return;
      var dx = obj.position.x - target.x;
      var dz = obj.position.z - target.z;
      if (dx * dx + dz * dz > maxD2) return;
      out.push(obj);
    };
    if (p3d.items && p3d.items.length) {
      for (var i = 0; i < p3d.items.length; i++) pushIfNear(p3d.items[i]);
    }
    if (p3d.chunks && typeof p3d.chunks.forEach === "function") {
      p3d.chunks.forEach(function (ch) {
        if (!ch || !ch.props || !ch.props.length) return;
        for (var j = 0; j < ch.props.length; j++) pushIfNear(ch.props[j]);
      });
    }
    return out;
  }

  function applyCamera(p3d, dt, charState) {
    if (!p3d || !p3d.camera || !p3d.Sphere) { /* noop */ }
    if (!p3d || !p3d.camera || !p3d.orbit) return;
    try {
      if (charState && (charState.viewMode === "1st" || charState.vehicle || charState.playing === false)) {
        state.shrunk = false;
        return;
      }
      var cam = p3d.camera;
      var target = p3d.orbit.target;
      var THREE = p3d.THREE;
      if (!THREE) return;
      if (!state.raycaster) state.raycaster = new THREE.Raycaster();
      var rc = state.raycaster;
      rc.near = 0.05;
      rc.far = 200;

      var dx = cam.position.x - target.x;
      var dy = cam.position.y - target.y;
      var dz = cam.position.z - target.z;
      var dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (!isFinite(dist) || dist < 0.05) return;

      var now = performance.now();
      if (now - state.colliderAt > 300) {
        state.colliderAt = now;
        state.colliders = collectColliders(p3d);
      }

      var inv = 1 / dist;
      var dir = { x: dx * inv, y: dy * inv, z: dz * inv };
      rc.set(target, new THREE.Vector3(dir.x, dir.y, dir.z));
      rc.far = dist;

      var hits = state.colliders.length ? rc.intersectObjects(state.colliders, true) : [];
      var blockDist = Infinity;
      for (var i = 0; i < hits.length; i++) {
        var h = hits[i];
        if (!h || h.distance <= 0.05) continue;
        var obj = h.object;
        if (obj && obj.userData && obj.userData.fixedMat) continue;
        if (obj && obj.isMesh && obj.material && obj.material.transparent && obj.material.opacity < 0.35) continue;
        if (h.distance < blockDist) blockDist = h.distance;
      }

      var norm = {
        x: dir.x, y: dir.y, z: dir.z
      };
      var ease = dt > 0 ? dt : 0.016;

      if (blockDist < dist) {
        var allowed = Math.max(0.55, blockDist - 0.32);
        if (allowed < dist) {
          if (!state.shrunk) { state.baseDist = dist; state.shrunk = true; }
          cam.position.set(target.x + norm.x * allowed, target.y + norm.y * allowed, target.z + norm.z * allowed);
        }
      } else if (state.shrunk) {
        // Nhả ra chậm rãi, không giật
        var k = 1 - Math.exp(-4.5 * ease);
        var newDist = dist + (state.baseDist - dist) * k;
        if (newDist >= state.baseDist - 0.06) {
          newDist = state.baseDist;
          state.shrunk = false;
        }
        cam.position.set(target.x + norm.x * newDist, target.y + norm.y * newDist, target.z + norm.z * newDist);
      }
    } catch (err) {
      /* lỗi camera không bao giờ phá gameplay */
    }
  }

  /* ---------- Vòng lặp: đếm FPS + auto hạ/nâng mức ---------- */
  function frame(p3d, dt) {
    if (!p3d || !p3d.renderer) return;
    if (!isFinite(dt) || dt <= 0) return;
    var fps = 1 / dt;

    state.fpsSmooth += (fps - state.fpsSmooth) * 0.12;
    state.fps = fps;

    // Ẩn HUD khi không mở trình tạo 3D
    if (state.hud) {
      var modal = document.getElementById("planner3dModal");
      var hidden = modal && modal.classList.contains("hidden");
      state.hud.classList.toggle("hidden", !!hidden);
    }

    var now = performance.now();
    if (now - state.tickAt > 480) {
      state.tickAt = now;
      updateHud();
    }

    if (!state.auto) return;

    if (state.fpsSmooth < 42) {
      state.lowTimer += dt;
      state.highTimer = 0;
      if (state.lowTimer > 2.2) {
        state.lowTimer = 0;
        if (state.level === "high") applyLevel("medium");
        else if (state.level === "medium") { state.ceiling = "low"; applyLevel("low"); }
        updateHud();
      }
    } else if (state.fpsSmooth > 58) {
      state.highTimer += dt;
      state.lowTimer = 0;
      if (state.highTimer > 8 && state.level !== state.ceiling) {
        state.highTimer = 0;
        var order = ["low", "medium", "high"];
        var idx = order.indexOf(state.level);
        var ceilIdx = order.indexOf(state.ceiling);
        if (idx < ceilIdx) applyLevel(order[idx + 1]);
        updateHud();
      }
    } else {
      state.lowTimer = 0;
      state.highTimer = 0;
    }
  }

  /* ---------- Gắn vào Planner3D ---------- */
  function attach(p3d) {
    if (!p3d || !p3d.renderer) return;
    state.p3d = p3d;
    p3d.gfx = p3d.gfx || {};

    state.ceiling = detectCeiling();
    state.sens = getSensitivity();

    var saved = lsGet(LS_LEVEL, "auto");
    if (saved === "auto" || !LEVELS[saved]) {
      state.auto = true;
      applyLevel(state.ceiling === "high" ? "high" : state.ceiling, true);
    } else {
      state.auto = false;
      // Không vượt trần máy
      var order = ["low", "medium", "high"];
      var lv = order[Math.min(order.indexOf(saved), order.indexOf(state.ceiling))] || "medium";
      applyLevel(lv, true);
    }

    // Đèn lấp bầu trời nếu scene chưa có HemisphereLight
    try {
      if (p3d.scene && !p3d.scene.userData.__rgxHemi) {
        var hasHemi = false;
        p3d.scene.traverse(function (o) { if (o && o.isHemisphereLight) hasHemi = true; });
        if (!hasHemi && p3d.THREE) {
          var hemi = new p3d.THREE.HemisphereLight(0xdceeff, 0x8fae7a, 0.45);
          hemi.name = "RikaSkyFill";
          p3d.scene.add(hemi);
          p3d.scene.userData.__rgxHemi = hemi;
        }
      }
    } catch (e) {}

    buildHud();
    updateHud();
  }

  global.RikaGraphics = {
    version: "1.0.0",
    attach: attach,
    frame: frame,
    applyCamera: applyCamera,
    getLevel: function () { return state.level; },
    setLevel: setLevel,
    setAuto: setAuto,
    isAuto: function () { return state.auto; },
    getSensitivity: getSensitivity,
    setSensitivity: setSensitivity,
    getFps: function () { return state.fpsSmooth; },
    LEVELS: LEVELS,
    _state: state
  };
})(typeof window !== "undefined" ? window : this);