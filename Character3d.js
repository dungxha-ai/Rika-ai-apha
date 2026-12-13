/* ===================================================================
   CHARACTER 3D MODULE (Standalone & Self-Connecting)
   - Chế độ Đi bộ (Joystick + Nhảy + Tương tác + Ngồi/Đứng + Chạy)
   - Chế độ Lái Ô tô (Joystick trái + Ga/Phanh/Hướng phải + Va chạm & Bánh xe đồng bộ)
   - Chế độ Lái Máy bay (Joystick trái + Cần gạt ga + Cất/Hạ cánh + Vật lý bay)
   - Hỗ trợ sit_block, interior_seat_block, invisible_block & Chunk Streaming
   =================================================================== */
(function (global) {
  "use strict";

  const C3D_PRESETS = [
    { id: "classic", name: "Cơ bản", shirt: "#2563eb", pants: "#16a34a", skin: "#facc15", acc: "none" },
    { id: "builder", name: "Thợ xây", shirt: "#f97316", pants: "#334155", skin: "#fde68a", acc: "cap" },
    { id: "rika", name: "Rika", shirt: "#8b5cf6", pants: "#1e293b", skin: "#fde68a", acc: "headphones" },
    { id: "cyber", name: "Cyber", shirt: "#0ea5e9", pants: "#0f172a", skin: "#e2e8f0", acc: "visor" },
  ];

  const ACCESSORIES = [
    { id: "none", name: "Không" },
    { id: "cap", name: "Mũ" },
    { id: "headphones", name: "Tai nghe" },
    { id: "visor", name: "Kính" },
    { id: "cape", name: "Áo choàng" },
  ];

  const VEHICLE_TYPES = new Set(["car", "motorbike", "truck", "airplane", "helicopter", "boat"]);
  const AIR_TYPES = new Set(["airplane", "helicopter"]);
  const SEAT_TYPES = new Set(["chair", "sofa", "bench", "sit_block", "interior_seat_block"]);

  const state = {
    playing: false,
    viewMode: "3rd",
    preset: "classic",
    shirt: "#2563eb",
    pants: "#16a34a",
    skin: "#facc15",
    acc: "none",
    scale: 1.0,
    charGroup: null,
    parts: null,
    pos: { x: 0, y: 0, z: 0 },
    velY: 0,
    yaw: 0,
    onGround: true,
    walkPhase: 0,
    sprint: false,
    keys: new Set(),
    joy: { active: false, dx: 0, dy: 0, pointerId: null },
    planeJoy: { active: false, dx: 0, dy: 0, pointerId: null },
    // Ghế & phương tiện
    seat: null,
    nearSeat: null,
    nearVehicle: null,
    seatCooldown: 0,
    vehicle: null,
    vehicleSpeed: 0,
    vehicleVelY: 0,
    vehiclePitch: 0,
    planeThrottle: 0, // 0..1
    vehicleCooldown: 0,
    driveInput: { gas: false, brake: false, left: false, right: false, flyUp: false, flyDown: false },
    camTouching: false,
    lastCamTouchEnd: 0,
    savedCam: null,
    uiInjected: false,
    observer: null,
    fallbackRaf: 0,
    animState: "idle",
    idlePhase: 0,
    landTimer: 0,
    moveVelX: 0,
    moveVelZ: 0,
    steerInput: 0,
    pose: {
      legLX: 0, legRX: 0, legLZ: 0, legRZ: 0,
      armLX: 0, armRX: 0, armLZ: 0.05, armRZ: -0.05,
      torsoX: 0, torsoZ: 0, torsoY: 0.68,
      headX: 0, headY: 0
    },
    weaponIdx: 0,
    ammo: 12,
    maxAmmo: 12,
    reloading: false,
    reloadTimer: 0,
    fireCooldown: 0,
    aiming: false,
    recoilTimer: 0,
    muzzleTimer: 0,
    weaponMesh: null,
    muzzleMesh: null,
    projectiles: [],
    nearNpc: null,
    activeDialogNpc: null,
    aimTargetNpc: null,
    aimTargetTimer: 0,
    preGunViewMode: "3rd",
    fpsViewModel: null,
    fpsMuzzleMesh: null,
    fpsLeftArm: null,
    fpsRightArm: null,
    interactAnimTimer: 0,
    coins: 100,
    shopBuffs: { fastReload: false, dmgBoost: false },
    visitedZones: new Set(["downtown"]),
    talkedNpcs: new Set(),
    droveVehicle: false,
    quests: {
      explore3: { done: false, claimed: false },
      talk3: { done: false, claimed: false },
      drive1: { done: false, claimed: false }
    },
    currentZone: { id: "downtown", name: "Trung tâm thành phố", color: "#3b82f6" },
    minimapCollapsed: false,
    lastMinimapDraw: 0,
    eventTimer: 18,
    eventHideTimer: 0
  };

  function getP3D() {
    if (global.__RIKA_P3D__) return global.__RIKA_P3D__;
    if (global.RikaModules?.planner3d?.getState) {
      const s = global.RikaModules.planner3d.getState();
      if (s) return s;
    }
    return null;
  }

  function getAllWorldObjects() {
    const p3d = getP3D();
    if (!p3d) return [];
    const list = Array.isArray(p3d.items) ? p3d.items.slice() : [];
    if (p3d.chunks) {
      p3d.chunks.forEach((ch) => {
        if (ch && Array.isArray(ch.props)) {
          for (const p of ch.props) if (p) list.push(p);
        }
      });
    }
    return list;
  }

  const WEAPONS = [
    { id: "none", name: "Tay không", dmg: 0, maxAmmo: 0, reloadSec: 0, fireRate: 0.2, color: 0x94a3b8, range: 0 },
    { id: "blaster", name: "Súng Năng Lượng", dmg: 25, maxAmmo: 12, reloadSec: 1.1, fireRate: 0.22, color: 0x38bdf8, range: 55 },
    { id: "pulse", name: "Súng Xung Lực", dmg: 38, maxAmmo: 8, reloadSec: 1.4, fireRate: 0.36, color: 0xa855f7, range: 65 }
  ];

  let audioCtx = null;
  function playSfx(kind) {
    try {
      const AC = global.AudioContext || global.webkitAudioContext;
      if (!AC) return;
      if (!audioCtx) audioCtx = new AC();
      if (audioCtx.state === "suspended") audioCtx.resume().catch(() => {});
      const now = audioCtx.currentTime;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      if (kind === "shoot") {
        osc.type = "triangle";
        osc.frequency.setValueAtTime(620, now);
        osc.frequency.exponentialRampToValueAtTime(140, now + 0.11);
        gain.gain.setValueAtTime(0.14, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
        osc.start(now); osc.stop(now + 0.12);
      } else if (kind === "hit") {
        osc.type = "sine";
        osc.frequency.setValueAtTime(340, now);
        osc.frequency.exponentialRampToValueAtTime(680, now + 0.08);
        gain.gain.setValueAtTime(0.12, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
        osc.start(now); osc.stop(now + 0.09);
      } else if (kind === "reload") {
        osc.type = "square";
        osc.frequency.setValueAtTime(280, now);
        osc.frequency.setValueAtTime(440, now + 0.08);
        gain.gain.setValueAtTime(0.07, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
        osc.start(now); osc.stop(now + 0.18);
      } else if (kind === "dissolve") {
        osc.type = "sine";
        osc.frequency.setValueAtTime(520, now);
        osc.frequency.exponentialRampToValueAtTime(980, now + 0.35);
        gain.gain.setValueAtTime(0.09, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
        osc.start(now); osc.stop(now + 0.36);
      } else if (kind === "talk") {
        osc.type = "sine";
        osc.frequency.setValueAtTime(480, now);
        osc.frequency.exponentialRampToValueAtTime(600, now + 0.06);
        gain.gain.setValueAtTime(0.06, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
        osc.start(now); osc.stop(now + 0.07);
      }
    } catch {}
  }

  // ===================================================================
  // LIVING NPC SYSTEM (5x5 Per-Chunk Streaming, Memory, HP, Dissolve)
  // ===================================================================
  const NPC_NAMES = ["Minh", "Linh", "Hùng", "Thảo", "Tuấn", "Mai", "Bảo", "Ngọc", "Khánh", "Vy", "Nam", "Trang", "Phong", "Lan", "Đạt", "Hà"];
  const NPC_ROLES = ["Cư dân", "Chủ quán Cafe", "Bảo vệ", "Sinh viên", "Kỹ sư 3D", "Nhân viên Shop", "Nghệ sĩ", "Tài xế"];
  const NPC_SHIRTS = ["#2563eb", "#ec4899", "#0f766e", "#f59e0b", "#7c3aed", "#10b981", "#ef4444", "#0284c7", "#db2777", "#6366f1"];
  const NPC_PANTS = ["#1e293b", "#334155", "#0f172a", "#1d4ed8", "#312e81"];
  const NPC_SKINS = ["#f1c27d", "#ffdbac", "#e0ac69"];

  const NPC_DIALOGS = {
    ask_way: [
      "Bạn đi thẳng theo đại lộ chính tới ngã tư sẽ thấy công viên xanh, trường học và khu giải trí.",
      "Muốn đi tới vùng ngoại ô hay dãy núi biên giới 800m, bạn có thể lấy xe ngay trên đường lớn.",
      "Các ngôi nhà trong khu dân cư đều có cửa tự mở, phòng khách, bếp, phòng tắm và cầu thang."
    ],
    ask_city: [
      "Thành phố có 9 khu vực khác nhau: Trung tâm, Thương mại, Dân cư, Trường học, Giải trí, Công nghiệp, Công viên, Ngoại ô và Thiên nhiên.",
      "Đèn giao thông ở các ngã tư hoạt động thật đấy, xe cộ sẽ tự dừng khi đèn đỏ!",
      "Khi trời tối hoặc mưa, đèn đường sáng lên và thời tiết thay đổi theo chu kỳ thực."
    ],
    chat: [
      "Hôm nay không khí khu phố thật nhộn nhịp! Bạn đang khám phá khu vực nào thế?",
      "Trang bị súng sẽ tự chuyển sang góc nhìn thứ nhất để bạn ngắm bắn chuẩn hơn.",
      "Bạn có thể mở mục Nhiệm vụ & Shop trên thanh đen phía trên để nhận thưởng Xu nhé!"
    ],
    react_shot: [
      "Ối! Cẩn thận chứ, tia năng lượng vừa sượt qua làm mình giật mình!",
      "Này bạn ơi, đừng bắn về phía cư dân chứ!"
    ]
  };

  const npcMgr = {
    list: [],
    chunkCache: {},
    activeKeys: new Set(),
    particles: [],
    shared: null
  };

  function npcHash(a, b, c) {
    let h = (a * 374761393 + b * 668265263 + c * 2147483647) ^ 0x5bd1e995;
    h = (h ^ (h >>> 13)) * 1274126177;
    return (h ^ (h >>> 16)) >>> 0;
  }

  function ensureNpcSharedGeos(THREE) {
    if (npcMgr.shared) return npcMgr.shared;
    const legGeo = new THREE.BoxGeometry(0.23, 0.66, 0.25);
    legGeo.translate(0, -0.33, 0);
    const torsoGeo = new THREE.BoxGeometry(0.50, 0.62, 0.27);
    const armGeo = new THREE.BoxGeometry(0.19, 0.60, 0.23);
    armGeo.translate(0, -0.26, 0);
    const headGeo = new THREE.CylinderGeometry(0.21, 0.21, 0.36, 14);
    const eyeGeo = new THREE.BoxGeometry(0.042, 0.06, 0.02);
    const mouthGeo = new THREE.BoxGeometry(0.10, 0.025, 0.02);
    const particleGeo = new THREE.BoxGeometry(0.13, 0.13, 0.13);
    npcMgr.shared = { legGeo, torsoGeo, armGeo, headGeo, eyeGeo, mouthGeo, particleGeo };
    return npcMgr.shared;
  }

  function buildNpcMesh(THREE, prof) {
    const g = ensureNpcSharedGeos(THREE);
    const root = new THREE.Group();
    const shirtMat = new THREE.MeshStandardMaterial({ color: prof.shirt, roughness: 0.6, transparent: true, opacity: 1 });
    const pantsMat = new THREE.MeshStandardMaterial({ color: prof.pants, roughness: 0.7, transparent: true, opacity: 1 });
    const skinMat = new THREE.MeshStandardMaterial({ color: prof.skin, roughness: 0.58, transparent: true, opacity: 1 });
    const faceMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.4, transparent: true, opacity: 1 });

    const leftLeg = new THREE.Mesh(g.legGeo, pantsMat);
    leftLeg.position.set(-0.125, 0.66, 0);
    const rightLeg = new THREE.Mesh(g.legGeo, pantsMat);
    rightLeg.position.set(0.125, 0.66, 0);

    const upperBody = new THREE.Group();
    upperBody.position.set(0, 0.66, 0);
    const torso = new THREE.Mesh(g.torsoGeo, shirtMat);
    torso.position.set(0, 0.31, 0);
    const leftArm = new THREE.Mesh(g.armGeo, skinMat);
    leftArm.position.set(-0.355, 0.56, 0);
    const rightArm = new THREE.Mesh(g.armGeo, skinMat);
    rightArm.position.set(0.355, 0.56, 0);
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 0.80, 0);
    const head = new THREE.Mesh(g.headGeo, skinMat);
    const eyeL = new THREE.Mesh(g.eyeGeo, faceMat);
    eyeL.position.set(-0.07, 0.03, 0.205);
    const eyeR = new THREE.Mesh(g.eyeGeo, faceMat);
    eyeR.position.set(0.07, 0.03, 0.205);
    const mouth = new THREE.Mesh(g.mouthGeo, faceMat);
    mouth.position.set(0, -0.07, 0.205);
    headGroup.add(head, eyeL, eyeR, mouth);

    upperBody.add(torso, leftArm, rightArm, headGroup);
    root.add(leftLeg, rightLeg, upperBody);
    const isMob = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent || "") || (navigator.maxTouchPoints > 0 && window.innerWidth < 1024);
    root.traverse((c) => { if (c.isMesh) { c.castShadow = !isMob; c.receiveShadow = !isMob; } });
    return {
      group: root,
      mats: [shirtMat, pantsMat, skinMat, faceMat],
      parts: { leftLeg, rightLeg, leftArm, rightArm, upperBody, headGroup }
    };
  }

  function pickSafeChunkSidewalk(cx, cz, slot) {
    const ox = cx * 32;
    const oz = cz * 32;
    const candidates = [
      [ox - 11.2, oz - 4.0],
      [ox - 11.2, oz + 5.0],
      [ox - 4.0, oz - 11.2],
      [ox + 6.0, oz - 11.2],
      [ox + 2.0, oz + 8.6],
      [ox + 9.2, oz + 2.0]
    ];
    const base = candidates[slot % candidates.length];
    const res = resolveMovement(base[0], base[1], 0, 0.3, 1.7, 0.5, null);
    return { x: res.x, y: res.groundY, z: res.z };
  }

  function createChunkNpcs(cx, cz) {
    const p3d = getP3D();
    if (!p3d || !p3d.scene || !p3d.THREE) return;
    const key = cx + "," + cz;
    if (npcMgr.activeKeys.has(key)) return;
    const maxC = global.RikaModules?.planner3d?.WORLD_MAX_CHUNK || 12;
    if (Math.max(Math.abs(cx), Math.abs(cz)) >= maxC) return;

    npcMgr.activeKeys.add(key);
    const cached = npcMgr.chunkCache[key];
    const h = npcHash(cx, cz, 7);
    const count = (cx === 0 && cz === 0) ? 2 : (1 + (h % 2));

    for (let i = 0; i < count; i++) {
      const saved = cached && cached[i];
      const ih = npcHash(cx, cz, i + 11);
      const prof = saved ? saved.prof : {
        name: NPC_NAMES[ih % NPC_NAMES.length],
        role: NPC_ROLES[(ih >> 3) % NPC_ROLES.length],
        shirt: NPC_SHIRTS[(ih >> 5) % NPC_SHIRTS.length],
        pants: NPC_PANTS[(ih >> 7) % NPC_PANTS.length],
        skin: NPC_SKINS[(ih >> 9) % NPC_SKINS.length],
        home: [cx * 32 - 11.2, cz * 32 + (i === 0 ? -4 : 5)],
        work: [cx * 32 + (i === 0 ? 4 : -4), cz * 32 - 11.2],
        patrol: (ih % 5 === 0)
      };
      const sp = saved ? { x: saved.x, y: 0, z: saved.z } : pickSafeChunkSidewalk(cx, cz, (ih + i * 2) % 6);
      const built = buildNpcMesh(p3d.THREE, prof);
      built.group.position.set(sp.x, sp.y, sp.z);
      p3d.scene.add(built.group);
      npcMgr.list.push({
        id: `${key}#${i}`,
        chunkKey: key,
        cx, cz,
        slot: i,
        prof,
        name: prof.name,
        role: prof.role,
        group: built.group,
        mats: built.mats,
        parts: built.parts,
        x: sp.x, y: sp.y, z: sp.z,
        yaw: (ih % 628) / 100,
        targetX: prof.work[0],
        targetZ: prof.work[1],
        hp: saved ? saved.hp : 100,
        maxHp: 100,
        alive: saved ? saved.alive : true,
        dissolveTimer: 0,
        respawnTimer: saved && !saved.alive ? 6.0 : 0,
        actState: "walk",
        statusText: "Đang sinh hoạt",
        waitTimer: 1 + (i % 3),
        phase: i * 0.9,
        fleeTimer: 0,
        reactTimer: 0,
        pose: { legL: 0, legR: 0, armL: 0, armR: 0, torsoX: 0, torsoY: 0.66, headY: 0 },
        memory: saved?.memory ? Object.assign({}, saved.memory) : {
          metCount: 0,
          affinity: 0,
          lastTopic: null,
          rememberedChoice: null,
          wasShot: false
        }
      });
      const added = npcMgr.list[npcMgr.list.length - 1];
      if (!added.alive) added.group.visible = false;
    }
  }

  function unloadChunkNpcs(key) {
    const p3d = getP3D();
    const keep = [];
    const toCache = [];
    for (const n of npcMgr.list) {
      if (n.chunkKey === key) {
        toCache.push({
          prof: n.prof,
          x: n.x, z: n.z,
          hp: n.hp,
          alive: n.alive,
          memory: n.memory
        });
        if (state.activeDialogNpc === n) closeNpcDialog();
        if (state.nearNpc === n) state.nearNpc = null;
        if (state.aimTargetNpc === n) state.aimTargetNpc = null;
        if (p3d && p3d.scene && n.group) p3d.scene.remove(n.group);
        if (n.mats) n.mats.forEach((m) => m.dispose?.());
      } else {
        keep.push(n);
      }
    }
    npcMgr.list = keep;
    if (toCache.length) npcMgr.chunkCache[key] = toCache;
    npcMgr.activeKeys.delete(key);
  }

  let lastNpcChunkKey = "";
  function syncNpcsToActiveChunks(force = false) {
    const curCx = Math.round(state.pos.x / 32);
    const curCz = Math.round(state.pos.z / 32);
    const ck = curCx + "," + curCz;
    if (!force && ck === lastNpcChunkKey) return;
    lastNpcChunkKey = ck;
    const isMob = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent || "") || (navigator.maxTouchPoints > 0 && window.innerWidth < 1024);
    const rad = isMob ? 1 : 2;
    for (const key of Array.from(npcMgr.activeKeys)) {
      const [kcx, kcz] = key.split(",").map(Number);
      if (Math.max(Math.abs(kcx - curCx), Math.abs(kcz - curCz)) > rad + 1) {
        unloadChunkNpcs(key);
      }
    }
    for (let dx = -rad; dx <= rad; dx++) {
      for (let dz = -rad; dz <= rad; dz++) {
        createChunkNpcs(curCx + dx, curCz + dz);
      }
    }
  }

  function initNpcs() {
    clearNpcs();
    clearTraffic();
    removeFpsViewmodel();
    document.getElementById("c3dWorldDrawer")?.classList.add("hidden");
    document.getElementById("c3dMoreMenu")?.classList.add("hidden");
    syncNpcsToActiveChunks(true);
  }

  function clearNpcs() {
    const p3d = getP3D();
    for (const n of npcMgr.list) {
      if (p3d && p3d.scene && n.group) p3d.scene.remove(n.group);
      if (n.mats) n.mats.forEach((m) => m.dispose?.());
    }
    npcMgr.list = [];
    npcMgr.activeKeys.clear();
    for (const pt of npcMgr.particles) {
      if (p3d && p3d.scene && pt.mesh) p3d.scene.remove(pt.mesh);
      pt.mat?.dispose?.();
    }
    npcMgr.particles = [];
  }

  function spawnDissolveParticles(npc) {
    const p3d = getP3D();
    if (!p3d || !p3d.scene || !p3d.THREE) return;
    const g = ensureNpcSharedGeos(p3d.THREE);
    const count = Math.min(16, Math.max(8, 32 - npcMgr.particles.length));
    for (let i = 0; i < count; i++) {
      const mat = new p3d.THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? 0x38bdf8 : 0xfef08a,
        transparent: true,
        opacity: 0.95
      });
      const m = new p3d.THREE.Mesh(g.particleGeo, mat);
      m.position.set(
        npc.x + (Math.random() - 0.5) * 0.55,
        npc.y + 0.25 + Math.random() * 1.35,
        npc.z + (Math.random() - 0.5) * 0.55
      );
      p3d.scene.add(m);
      npcMgr.particles.push({
        mesh: m, mat,
        vx: (Math.random() - 0.5) * 0.9,
        vy: 1.2 + Math.random() * 1.4,
        vz: (Math.random() - 0.5) * 0.9,
        life: 0,
        maxLife: 1.05 + Math.random() * 0.3
      });
    }
  }

  function showFloatingDamage(worldX, worldY, worldZ, amount) {
    const p3d = getP3D();
    const wrap = document.getElementById("c3dDmgFloats");
    if (!p3d || !p3d.camera || !wrap) return;
    const v = new p3d.THREE.Vector3(worldX, worldY, worldZ).project(p3d.camera);
    if (v.z > 1) return;
    const rect = wrap.getBoundingClientRect();
    const sx = (v.x * 0.5 + 0.5) * rect.width;
    const sy = (-v.y * 0.5 + 0.5) * rect.height;
    const el = document.createElement("div");
    el.className = "c3d-dmg-float";
    el.textContent = `-${amount}`;
    el.style.left = `${sx}px`;
    el.style.top = `${sy}px`;
    wrap.appendChild(el);
    setTimeout(() => el.remove(), 800);
  }

  function damageNpc(npc, dmg, hitPoint) {
    if (!npc || !npc.alive) return;
    npc.hp = Math.max(0, npc.hp - dmg);
    npc.reactTimer = 4.0;
    npc.memory.wasShot = true;
    npc.memory.affinity = Math.max(-5, (npc.memory.affinity || 0) - 2);
    state.aimTargetNpc = npc;
    state.aimTargetTimer = 3.2;
    playSfx("hit");
    showFloatingDamage(hitPoint ? hitPoint.x : npc.x, (hitPoint ? hitPoint.y : npc.y + 1.5) + 0.3, hitPoint ? hitPoint.z : npc.z, dmg);

    if (npc.hp <= 0) {
      npc.alive = false;
      npc.dissolveTimer = 1.2;
      npc.respawnTimer = 14.0;
      npc.actState = "dead";
      npc.statusText = "Đang tan biến";
      if (state.activeDialogNpc === npc) closeNpcDialog();
      if (state.nearNpc === npc) { state.nearNpc = null; updateUIState(); }
      spawnDissolveParticles(npc);
      playSfx("dissolve");
      addCoins(10);
    } else {
      npc.fleeTimer = 3.2;
      npc.actState = "run";
      npc.statusText = "Đang né tránh";
      const dx = npc.x - state.pos.x;
      const dz = npc.z - state.pos.z;
      const len = Math.max(0.1, Math.hypot(dx, dz));
      npc.targetX = npc.x + (dx / len) * 10;
      npc.targetZ = npc.z + (dz / len) * 10;
    }
    updateAimTargetHud();
  }

  function chooseNpcDestination(npc, hour) {
    const p = npc.prof;
    const ox = npc.cx * 32;
    const oz = npc.cz * 32;
    const isNight = hour >= 21.5 || hour < 5.5;
    if (isNight && !p.patrol) {
      npc.targetX = p.home[0] + (Math.random() - 0.5) * 1.4;
      npc.targetZ = p.home[1] + (Math.random() - 0.5) * 1.4;
      npc.statusText = "Về nhà nghỉ ngơi";
      return;
    }
    const r = Math.random();
    if (r < 0.4) {
      npc.targetX = p.work[0] + (Math.random() - 0.5) * 2.0;
      npc.targetZ = p.work[1] + (Math.random() - 0.5) * 2.0;
      npc.statusText = p.patrol ? "Đang tuần tra" : "Đang làm việc";
    } else {
      const sp = pickSafeChunkSidewalk(npc.cx, npc.cz, Math.floor(Math.random() * 6));
      npc.targetX = sp.x + (Math.random() - 0.5) * 2.0;
      npc.targetZ = sp.z + (Math.random() - 0.5) * 2.0;
      npc.statusText = "Đi dạo khu phố";
    }
    // Keep within chunk neighborhood
    npc.targetX = Math.max(ox - 13, Math.min(ox + 13, npc.targetX));
    npc.targetZ = Math.max(oz - 13, Math.min(oz + 13, npc.targetZ));
  }

  function applyNpcPose(npc, dt, mode) {
    const p = npc.pose;
    let tLegL = 0, tLegR = 0, tArmL = 0, tArmR = 0, tTorsoX = 0, tTorsoY = 0.66, tHeadY = 0;
    if (mode === "walk" || mode === "run") {
      const amp = mode === "run" ? 0.92 : 0.58;
      const s = Math.sin(npc.phase);
      tLegL = s * amp; tLegR = -s * amp;
      tArmL = -s * amp * 0.85; tArmR = s * amp * 0.85;
      tTorsoX = mode === "run" ? 0.14 : 0.04;
      tTorsoY = 0.66 + Math.abs(s) * (mode === "run" ? 0.045 : 0.025);
    } else if (mode === "sit") {
      tLegL = -Math.PI / 2; tLegR = -Math.PI / 2;
      tArmL = -0.28; tArmR = -0.28;
      tTorsoY = 0.52;
    } else if (mode === "talk") {
      const w = Math.sin(npc.phase * 1.4);
      tArmL = -0.35 + w * 0.18;
      tArmR = -0.25 - w * 0.15;
      tHeadY = Math.sin(npc.phase * 0.8) * 0.12;
    } else {
      const br = Math.sin(npc.phase * 0.9);
      tArmL = br * 0.04; tArmR = -br * 0.04;
    }
    const k = 1 - Math.exp(-12 * dt);
    p.legL += (tLegL - p.legL) * k;
    p.legR += (tLegR - p.legR) * k;
    p.armL += (tArmL - p.armL) * k;
    p.armR += (tArmR - p.armR) * k;
    p.torsoX += (tTorsoX - p.torsoX) * k;
    p.torsoY += (tTorsoY - p.torsoY) * k;
    p.headY += (tHeadY - p.headY) * k;

    const pt = npc.parts;
    pt.leftLeg.rotation.x = p.legL;
    pt.rightLeg.rotation.x = p.legR;
    pt.leftArm.rotation.x = p.armL;
    pt.rightArm.rotation.x = p.armR;
    pt.upperBody.position.y = p.torsoY;
    pt.upperBody.rotation.x = p.torsoX;
    pt.headGroup.rotation.y = p.headY;
  }

  function tickNpcs(dt) {
    const p3d = getP3D();
    if (!p3d || !p3d.scene) return;
    syncNpcsToActiveChunks();
    const dn = global.RikaModules?.planner3d?.getDayNight?.();
    const hour = dn ? dn.hour : 10.5;

    for (let i = npcMgr.particles.length - 1; i >= 0; i--) {
      const pt = npcMgr.particles[i];
      pt.life += dt;
      if (pt.life >= pt.maxLife) {
        p3d.scene.remove(pt.mesh);
        pt.mat.dispose();
        npcMgr.particles.splice(i, 1);
      } else {
        pt.mesh.position.x += pt.vx * dt;
        pt.mesh.position.y += pt.vy * dt;
        pt.mesh.position.z += pt.vz * dt;
        const frac = 1 - pt.life / pt.maxLife;
        pt.mat.opacity = frac;
        pt.mesh.scale.setScalar(0.35 + frac * 0.75);
      }
    }

    let closestNpc = null;
    let closestDist = 3.2;

    for (const npc of npcMgr.list) {
      if (!npc.alive) {
        if (npc.dissolveTimer > 0) {
          npc.dissolveTimer = Math.max(0, npc.dissolveTimer - dt);
          const alpha = npc.dissolveTimer / 1.2;
          npc.mats.forEach((m) => { m.opacity = alpha; });
          npc.group.position.y += dt * 0.35;
          if (npc.dissolveTimer <= 0) npc.group.visible = false;
        } else {
          npc.respawnTimer -= dt;
          if (npc.respawnTimer <= 0) {
            const sp = pickSafeChunkSidewalk(npc.cx, npc.cz, npc.slot);
            npc.x = sp.x; npc.y = sp.y; npc.z = sp.z;
            npc.hp = npc.maxHp;
            npc.alive = true;
            npc.fleeTimer = 0;
            npc.reactTimer = 0;
            npc.mats.forEach((m) => { m.opacity = 1; });
            npc.group.position.set(npc.x, npc.y, npc.z);
            npc.group.visible = true;
            chooseNpcDestination(npc, hour);
          }
        }
        continue;
      }

      if (npc.fleeTimer > 0) npc.fleeTimer = Math.max(0, npc.fleeTimer - dt);
      if (npc.reactTimer > 0) npc.reactTimer = Math.max(0, npc.reactTimer - dt);

      if (state.vehicle && Math.abs(state.vehicleSpeed) > 1.5) {
        const dv = Math.hypot(npc.x - state.vehicle.position.x, npc.z - state.vehicle.position.z);
        if (dv < 4.5) {
          npc.fleeTimer = 1.6;
          const awayX = npc.x - state.vehicle.position.x;
          const awayZ = npc.z - state.vehicle.position.z;
          const len = Math.max(0.1, Math.hypot(awayX, awayZ));
          npc.targetX = npc.x + (awayX / len) * 6.5;
          npc.targetZ = npc.z + (awayZ / len) * 6.5;
          npc.statusText = "Tránh xe";
        }
      }

      const dPlayer = Math.hypot(npc.x - state.pos.x, npc.z - state.pos.z);
      if (dPlayer > 38) continue;
      if (dPlayer < closestDist && Math.abs(npc.y - state.pos.y) < 2.0) {
        closestDist = dPlayer;
        closestNpc = npc;
      }

      const talkingWithMe = state.activeDialogNpc === npc;
      if (talkingWithMe || (dPlayer < 2.6 && npc.fleeTimer <= 0)) {
        const lookYaw = Math.atan2(state.pos.x - npc.x, state.pos.z - npc.z);
        let diff = lookYaw - npc.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        npc.yaw += diff * Math.min(1, dt * 8);
        npc.phase += dt * 3.2;
        applyNpcPose(npc, dt, talkingWithMe ? "talk" : "idle");
        npc.group.position.set(npc.x, npc.y, npc.z);
        npc.group.rotation.y = npc.yaw;
        continue;
      }

      const distToTarget = Math.hypot(npc.targetX - npc.x, npc.targetZ - npc.z);
      if (distToTarget < 0.75) {
        npc.waitTimer -= dt;
        npc.phase += dt * 2.0;
        applyNpcPose(npc, dt, "idle");
        if (npc.waitTimer <= 0) {
          npc.waitTimer = 3.0 + Math.random() * 4.5;
          chooseNpcDestination(npc, hour);
        }
      } else {
        const isFlee = npc.fleeTimer > 0;
        const spd = isFlee ? 4.8 : 1.75;
        const dirX = (npc.targetX - npc.x) / distToTarget;
        const dirZ = (npc.targetZ - npc.z) / distToTarget;
        const prevX = npc.x, prevZ = npc.z;
        const res = resolveMovement(npc.x + dirX * spd * dt, npc.z + dirZ * spd * dt, npc.y, 0.28, 1.7, 0.5, null);
        npc.x = res.x;
        npc.y = res.groundY;
        npc.z = res.z;
        if (Math.hypot(npc.x - prevX, npc.z - prevZ) < spd * dt * 0.25) {
          chooseNpcDestination(npc, hour);
        }
        const targetYaw = Math.atan2(dirX, dirZ);
        let diff = targetYaw - npc.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        npc.yaw += diff * Math.min(1, dt * 10);
        npc.phase += dt * (isFlee ? 12.5 : 6.2);
        applyNpcPose(npc, dt, isFlee ? "run" : "walk");
      }
      npc.group.position.set(npc.x, npc.y, npc.z);
      npc.group.rotation.y = npc.yaw;
    }

    if (closestNpc !== state.nearNpc) {
      state.nearNpc = closestNpc;
      updateUIState();
    }
  }

  // ===================================================================
  // NPC VEHICLE TRAFFIC SYSTEM (Road Lanes, Traffic Lights, Obstacle Avoidance)
  // ===================================================================
  const trafficMgr = {
    vehicles: [],
    colors: [0xef4444, 0x3b82f6, 0xfacc15, 0x10b981, 0xf97316, 0xe2e8f0]
  };

  function buildTrafficCarMesh(THREE, colorHex, kind) {
    const g = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.35, metalness: 0.25 });
    const cabMat = new THREE.MeshStandardMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.72, roughness: 0.1 });
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.85 });
    const isTruck = kind === "truck";
    const len = isTruck ? 3.2 : 2.55;
    const w = isTruck ? 1.65 : 1.44;
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, 0.56, len), bodyMat);
    body.position.set(0, 0.44, 0);
    const cab = new THREE.Mesh(new THREE.BoxGeometry(w * 0.85, 0.46, len * 0.48), cabMat);
    cab.position.set(0, 0.92, isTruck ? 0.55 : -0.1);
    const wGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.2, 10);
    wGeo.rotateZ(Math.PI / 2);
    [[-w * 0.5, 0.24, len * 0.32], [w * 0.5, 0.24, len * 0.32], [-w * 0.5, 0.24, -len * 0.32], [w * 0.5, 0.24, -len * 0.32]].forEach(([wx, wy, wz]) => {
      const wm = new THREE.Mesh(wGeo, wheelMat);
      wm.position.set(wx, wy, wz);
      g.add(wm);
    });
    g.add(body, cab);
    g.traverse((c) => { if (c.isMesh) { c.castShadow = true; c.receiveShadow = true; } });
    return g;
  }

  function spawnTrafficVehicle(idx) {
    const p3d = getP3D();
    if (!p3d || !p3d.scene || !p3d.THREE) return null;
    const curCx = Math.round(state.pos.x / 32);
    const curCz = Math.round(state.pos.z / 32);
    const axis = idx % 2 === 0 ? "ns" : "ew";
    const offsetC = (idx % 3) - 1;
    const dir = idx % 4 < 2 ? 1 : -1;
    const laneOff = dir > 0 ? 0.85 : -0.85;
    let x, z;
    if (axis === "ns") {
      x = (curCx + offsetC) * 32 - 14 + laneOff;
      z = curCz * 32 + ((idx * 17) % 40) - 20;
    } else {
      z = (curCz + offsetC) * 32 - 14 + laneOff;
      x = curCx * 32 + ((idx * 19) % 40) - 20;
    }
    const kind = idx === 4 ? "truck" : "car";
    const mesh = buildTrafficCarMesh(p3d.THREE, trafficMgr.colors[idx % trafficMgr.colors.length], kind);
    const yaw = axis === "ns" ? (dir > 0 ? 0 : Math.PI) : (dir > 0 ? Math.PI / 2 : -Math.PI / 2);
    mesh.position.set(x, 0, z);
    mesh.rotation.y = yaw;
    p3d.scene.add(mesh);
    return { mesh, x, z, axis, dir, yaw, speed: 5.5, maxSpeed: 6.2 + (idx % 3) * 0.8 };
  }

  function initTraffic() {
    clearTraffic();
    for (let i = 0; i < 6; i++) {
      const v = spawnTrafficVehicle(i);
      if (v) trafficMgr.vehicles.push(v);
    }
  }

  function clearTraffic() {
    const p3d = getP3D();
    for (const v of trafficMgr.vehicles) {
      if (p3d && p3d.scene && v.mesh) p3d.scene.remove(v.mesh);
    }
    trafficMgr.vehicles = [];
  }

  function tickTraffic(dt) {
    if (!trafficMgr.vehicles.length) return;
    const getSig = global.RikaModules?.planner3d?.getTrafficSignal;
    const maxBound = (global.RikaModules?.planner3d?.getWorldBound?.() || 360) - 12;

    for (let i = 0; i < trafficMgr.vehicles.length; i++) {
      const v = trafficMgr.vehicles[i];
      // Recycle if too far outside 5x5 area
      if (Math.abs(v.x - state.pos.x) > 95 || Math.abs(v.z - state.pos.z) > 95) {
        const curCx = Math.round(state.pos.x / 32);
        const curCz = Math.round(state.pos.z / 32);
        const laneOff = v.dir > 0 ? 0.85 : -0.85;
        if (v.axis === "ns") {
          v.x = (curCx + ((i % 3) - 1)) * 32 - 14 + laneOff;
          v.z = state.pos.z + (v.dir > 0 ? -70 : 70);
        } else {
          v.z = (curCz + ((i % 3) - 1)) * 32 - 14 + laneOff;
          v.x = state.pos.x + (v.dir > 0 ? -70 : 70);
        }
      }

      // Check traffic light ahead (road intersections at coord = k*32 - 14)
      let mustStop = false;
      const coord = v.axis === "ns" ? v.z : v.x;
      const sig = getSig ? getSig(v.axis) : "green";
      if (sig !== "green") {
        const nextInter = Math.round((coord + 14) / 32) * 32 - 14;
        const distAhead = (nextInter - coord) * v.dir;
        if (distAhead > 2.2 && distAhead < 6.8) mustStop = true;
      }

      // Avoid player / player's vehicle / other traffic vehicles ahead
      const fx = v.axis === "ns" ? 0 : v.dir;
      const fz = v.axis === "ns" ? v.dir : 0;
      const px = state.vehicle ? state.vehicle.position.x : state.pos.x;
      const pz = state.vehicle ? state.vehicle.position.z : state.pos.z;
      const dpFwd = (px - v.x) * fx + (pz - v.z) * fz;
      const dpSide = Math.abs((px - v.x) * fz - (pz - v.z) * fx);
      if (dpFwd > 0 && dpFwd < 5.5 && dpSide < 2.2) mustStop = true;

      for (let j = 0; j < trafficMgr.vehicles.length; j++) {
        if (i === j) continue;
        const o = trafficMgr.vehicles[j];
        const oFwd = (o.x - v.x) * fx + (o.z - v.z) * fz;
        const oSide = Math.abs((o.x - v.x) * fz - (o.z - v.z) * fx);
        if (oFwd > 0 && oFwd < 5.2 && oSide < 1.8) { mustStop = true; break; }
      }

      const targetSpd = mustStop ? 0 : v.maxSpeed;
      v.speed += (targetSpd - v.speed) * Math.min(1, dt * (mustStop ? 7.5 : 3.2));
      v.x = Math.max(-maxBound, Math.min(maxBound, v.x + fx * v.speed * dt));
      v.z = Math.max(-maxBound, Math.min(maxBound, v.z + fz * v.speed * dt));
      if (Math.abs(v.x) >= maxBound - 1 || Math.abs(v.z) >= maxBound - 1) {
        v.dir *= -1;
        v.yaw = v.axis === "ns" ? (v.dir > 0 ? 0 : Math.PI) : (v.dir > 0 ? Math.PI / 2 : -Math.PI / 2);
      }
      v.mesh.position.set(v.x, 0, v.z);
      v.mesh.rotation.y = v.yaw;
    }
  }

  // ===================================================================
  // COINS, QUESTS, SHOP, MINIMAP & RANDOM EVENTS
  // ===================================================================
  function addCoins(amount) {
    state.coins = Math.max(0, state.coins + amount);
    const el = document.getElementById("c3dCoinVal");
    if (el) el.textContent = String(state.coins);
  }

  function checkQuestProgress() {
    if (!state.quests.explore3.done && state.visitedZones.size >= 3) {
      state.quests.explore3.done = true;
      showToast("Hoàn thành nhiệm vụ: Khám phá 3 khu vực! Mở bảng Nhiệm vụ để nhận thưởng.");
    }
    if (!state.quests.talk3.done && state.talkedNpcs.size >= 3) {
      state.quests.talk3.done = true;
      showToast("Hoàn thành nhiệm vụ: Trò chuyện với 3 cư dân!");
    }
    if (!state.quests.drive1.done && state.droveVehicle) {
      state.quests.drive1.done = true;
      showToast("Hoàn thành nhiệm vụ: Lái xe dạo quanh thành phố!");
    }
  }

  function renderWorldDrawer(tab = "quests") {
    const body = document.getElementById("c3dWorldDrawerBody");
    if (!body) return;
    document.querySelectorAll("#c3dWorldDrawer [data-wtab]").forEach((b) => b.classList.toggle("is-on", b.dataset.wtab === tab));

    if (tab === "quests") {
      const items = [
        { key: "explore3", title: "Khám phá 3 khu vực", desc: `Đã ghé ${state.visitedZones.size}/3 khu vực`, reward: 50 },
        { key: "talk3", title: "Trò chuyện với 3 cư dân", desc: `Đã nói chuyện ${state.talkedNpcs.size}/3 người`, reward: 40 },
        { key: "drive1", title: "Lái xe dạo thành phố", desc: state.droveVehicle ? "Đã hoàn thành 1/1" : "Hãy lên bất kỳ chiếc xe nào (0/1)", reward: 35 }
      ];
      body.innerHTML = items.map((q) => {
        const st = state.quests[q.key];
        const btn = st.claimed ? `<span style="color:#4ade80;font-weight:700;">Đã nhận</span>` :
          st.done ? `<button type="button" class="c3d-bb-btn is-on" data-claimq="${q.key}" data-reward="${q.reward}">Nhận +${q.reward} xu</button>` :
          `<span style="color:#94a3b8;font-size:11px;">+${q.reward} xu</span>`;
        return `<div class="c3d-drawer-card"><div><strong>${q.title}</strong><small>${q.desc}</small></div>${btn}</div>`;
      }).join("");
      body.querySelectorAll("[data-claimq]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const k = btn.dataset.claimq;
          const rw = parseInt(btn.dataset.reward, 10) || 0;
          if (state.quests[k] && state.quests[k].done && !state.quests[k].claimed) {
            state.quests[k].claimed = true;
            addCoins(rw);
            playSfx("talk");
            showToast(`Đã nhận +${rw} xu!`);
            renderWorldDrawer("quests");
          }
        });
      });
    } else if (tab === "shop") {
      const shopItems = [
        { id: "fastReload", title: "Nạp đạn siêu tốc", desc: "Giảm 45% thời gian nạp đạn", price: 60, owned: state.shopBuffs.fastReload },
        { id: "dmgBoost", title: "Lõi năng lượng +50%", desc: "Tăng 50% sát thương súng", price: 90, owned: state.shopBuffs.dmgBoost },
        { id: "spawnCar", title: "Triệu hồi Ô tô Thể thao", desc: "Đặt ngay 1 chiếc xe cạnh bạn", price: 80, owned: false },
        { id: "spawnSofa", title: "Triệu hồi Ghế Sofa VIP", desc: "Đặt 1 ghế Sofa để nghỉ ngơi", price: 45, owned: false }
      ];
      body.innerHTML = shopItems.map((it) => `
        <div class="c3d-drawer-card">
          <div><strong>${it.title}</strong><small>${it.desc}</small></div>
          ${it.owned ? `<span style="color:#4ade80;font-weight:700;">Đã có</span>` : `<button type="button" class="c3d-bb-btn is-on" data-buy="${it.id}" data-price="${it.price}">${it.price} xu</button>`}
        </div>
      `).join("");
      body.querySelectorAll("[data-buy]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const id = btn.dataset.buy;
          const price = parseInt(btn.dataset.price, 10) || 0;
          if (state.coins < price) { showToast(`Không đủ xu (cần ${price} xu).`); return; }
          addCoins(-price);
          if (id === "fastReload") state.shopBuffs.fastReload = true;
          else if (id === "dmgBoost") state.shopBuffs.dmgBoost = true;
          else if (id === "spawnCar" || id === "spawnSofa") {
            const p3d = getP3D();
            if (p3d && typeof global.RikaModules?.planner3d?.getState === "function") {
              const evt = new CustomEvent("rika:spawn-shop-item", {
                detail: { type: id === "spawnCar" ? "car" : "sofa", x: state.pos.x + Math.sin(state.yaw) * 3.5, z: state.pos.z + Math.cos(state.yaw) * 3.5 }
              });
              global.dispatchEvent(evt);
            }
          }
          playSfx("talk");
          showToast("Mua vật phẩm thành công!");
          renderWorldDrawer("shop");
        });
      });
    } else {
      const p3d = getP3D();
      const chCount = p3d?.chunks?.size || 0;
      body.innerHTML = `
        <div class="c3d-drawer-card"><div><strong>Khu vực hiện tại</strong><small>${state.currentZone.name}</small></div><span style="color:#38bdf8;font-weight:700;">${chCount} chunk</span></div>
        <div class="c3d-drawer-card"><div><strong>Cư dân &amp; Giao thông</strong><small>${npcMgr.list.length} NPC • ${trafficMgr.vehicles.length} Xe</small></div></div>
        <div style="display:flex;gap:6px;margin-top:4px;">
          <button id="c3dDrawerSaveBtn" type="button" class="c3d-bb-btn is-on" style="flex:1;justify-content:center;">Lưu toàn bộ thế giới</button>
          <button id="c3dDrawerLoadBtn" type="button" class="c3d-bb-btn" style="flex:1;justify-content:center;">Tải bản lưu</button>
        </div>
      `;
      document.getElementById("c3dDrawerSaveBtn")?.addEventListener("click", saveGameplayWorld);
      document.getElementById("c3dDrawerLoadBtn")?.addEventListener("click", loadGameplayWorld);
    }
  }

  function saveGameplayWorld() {
    const fn = global.RikaModules?.planner3d?.saveWorldFull;
    if (!fn) return;
    const res = fn({
      coins: state.coins,
      shopBuffs: state.shopBuffs,
      quests: state.quests,
      visitedZones: Array.from(state.visitedZones),
      talkedNpcs: Array.from(state.talkedNpcs),
      droveVehicle: state.droveVehicle,
      playerPos: { x: state.pos.x, y: state.pos.y, z: state.pos.z, yaw: state.yaw }
    });
    if (res?.ok) showToast("Đã lưu toàn bộ thế giới thành công!");
    else showToast("Lưu thất bại: " + (res?.error || "Không rõ nguyên nhân"));
  }

  function loadGameplayWorld() {
    const fn = global.RikaModules?.planner3d?.loadWorldFull;
    if (!fn) return;
    const data = fn();
    if (!data) { showToast("Chưa có bản lưu thế giới nào."); return; }
    const gp = data.gameplay;
    if (gp) {
      if (typeof gp.coins === "number") { state.coins = gp.coins; addCoins(0); }
      if (gp.shopBuffs) Object.assign(state.shopBuffs, gp.shopBuffs);
      if (gp.quests) Object.assign(state.quests, gp.quests);
      if (Array.isArray(gp.visitedZones)) state.visitedZones = new Set(gp.visitedZones);
      if (Array.isArray(gp.talkedNpcs)) state.talkedNpcs = new Set(gp.talkedNpcs);
      if (gp.droveVehicle) state.droveVehicle = true;
      if (gp.playerPos) {
        state.pos.x = gp.playerPos.x || 0;
        state.pos.y = gp.playerPos.y || 0;
        state.pos.z = gp.playerPos.z || 0;
        state.yaw = gp.playerPos.yaw || 0;
        syncCameraToCharacter(true);
      }
    }
    showToast("Đã khôi phục thế giới đã lưu!");
    renderWorldDrawer("world");
  }

  function drawMinimap() {
    const now = performance.now();
    if (now - state.lastMinimapDraw < 350) return;
    state.lastMinimapDraw = now;
    const curCx = Math.round(state.pos.x / 32);
    const curCz = Math.round(state.pos.z / 32);
    const getZone = global.RikaModules?.planner3d?.getZoneAt;
    if (getZone) {
      const z = getZone(curCx, curCz);
      if (z && z.id !== state.currentZone.id) {
        state.currentZone = z;
        if (!state.visitedZones.has(z.id) && z.id !== "border") {
          state.visitedZones.add(z.id);
          checkQuestProgress();
        }
      }
    }
  }

  function tickRandomEvents(dt) {
    if (state.eventHideTimer > 0) {
      state.eventHideTimer = Math.max(0, state.eventHideTimer - dt);
      if (state.eventHideTimer <= 0) document.getElementById("c3dEventBanner")?.classList.add("hidden");
    }
    state.eventTimer -= dt;
    if (state.eventTimer <= 0) {
      state.eventTimer = 42 + Math.random() * 25;
      const events = [
        "Sự kiện: Giờ cao điểm giao thông tại Trung tâm",
        "Sự kiện: Thưởng khám phá thành phố (+15 xu)",
        "Sự kiện: Cư dân tụ họp tại Công viên xanh",
        "Sự kiện: Cửa hàng đang mở bán trang bị mới"
      ];
      const pick = events[Math.floor(Math.random() * events.length)];
      if (pick.includes("+15 xu")) addCoins(15);
      const b = document.getElementById("c3dEventBanner");
      if (b) {
        b.textContent = pick;
        b.classList.remove("hidden");
        state.eventHideTimer = 6.5;
      }
    }
  }

  // ===================================================================
  // WEAPON SYSTEM (Auto-FPS, Two-Handed R6 FPS Viewmodel, Lasers, SFX)
  // ===================================================================
  function updateAimTargetHud() {
    const hud = document.getElementById("c3dAimTargetHud");
    const nameEl = document.getElementById("c3dAimNpcName");
    const txtEl = document.getElementById("c3dAimNpcHpText");
    const fillEl = document.getElementById("c3dAimNpcHpFill");
    if (!hud) return;
    const npc = state.aimTargetNpc;
    if (!npc || !state.playing || state.weaponIdx === 0) {
      hud.classList.add("hidden");
      return;
    }
    hud.classList.remove("hidden");
    if (nameEl) nameEl.textContent = `${npc.name} (${npc.role})`;
    const pct = Math.max(0, Math.min(100, Math.round((npc.hp / npc.maxHp) * 100)));
    if (txtEl) txtEl.textContent = `${Math.ceil(npc.hp)}/${npc.maxHp}`;
    if (fillEl) {
      fillEl.style.width = `${pct}%`;
      fillEl.classList.toggle("is-low", pct <= 35);
    }
  }

  function openNpcDialog(npc) {
    if (!npc || !npc.alive) return;
    state.activeDialogNpc = npc;
    state.talkedNpcs.add(npc.name);
    checkQuestProgress();
    npc.memory.metCount = (npc.memory.metCount || 0) + 1;

    const dlg = document.getElementById("c3dNpcDialog");
    const nameEl = document.getElementById("c3dNpcDlgName");
    const roleEl = document.getElementById("c3dNpcDlgRole");
    const memEl = document.getElementById("c3dNpcDlgMem");
    const txtEl = document.getElementById("c3dNpcDlgText");
    if (!dlg) return;
    if (nameEl) nameEl.textContent = npc.name;
    if (roleEl) roleEl.textContent = `• ${npc.role}`;
    if (memEl) memEl.textContent = npc.memory.metCount > 1 ? `Đã gặp ${npc.memory.metCount} lần` : "Lần đầu gặp";

    if (txtEl) {
      if (npc.memory.wasShot) {
        txtEl.textContent = `Khoan đã... lần trước bạn vừa bắn gần tôi đấy! Hãy cẩn thận vũ khí nhé.`;
      } else if (npc.memory.metCount > 1 && npc.memory.rememberedChoice) {
        txtEl.textContent = `Chào lại bạn! Lần trước chúng ta vừa trò chuyện về "${npc.memory.rememberedChoice}". Bạn muốn hỏi thêm gì không?`;
      } else {
        txtEl.textContent = `Chào bạn! Mình là ${npc.name}, hiện đang ${npc.statusText.toLowerCase()}. Bạn cần giúp gì không?`;
      }
    }
    dlg.classList.remove("hidden");
    playSfx("talk");
  }

  function closeNpcDialog() {
    state.activeDialogNpc = null;
    document.getElementById("c3dNpcDialog")?.classList.add("hidden");
  }

  function replyNpcDialog(topic) {
    const npc = state.activeDialogNpc;
    if (!npc) return;
    if (topic === "bye") { closeNpcDialog(); return; }
    const pool = NPC_DIALOGS[topic] || NPC_DIALOGS.chat;
    const line = pool[Math.floor(Math.random() * pool.length)];
    npc.memory.lastTopic = topic;
    npc.memory.rememberedChoice = topic === "ask_way" ? "chỉ đường" : topic === "ask_city" ? "thành phố" : "trò chuyện";
    npc.memory.affinity = Math.min(5, (npc.memory.affinity || 0) + 1);
    if (npc.memory.wasShot && topic === "chat") {
      npc.memory.wasShot = false;
    }
    const txtEl = document.getElementById("c3dNpcDlgText");
    if (txtEl) txtEl.textContent = line;
    playSfx("talk");
  }

  function removeFpsViewmodel() {
    const p3d = getP3D();
    if (state.fpsViewModel && p3d && p3d.camera) {
      p3d.camera.remove(state.fpsViewModel);
    }
    state.fpsViewModel = null;
    state.fpsMuzzleMesh = null;
    state.fpsLeftArm = null;
    state.fpsRightArm = null;
  }

  function attachFpsViewmodel() {
    const p3d = getP3D();
    if (!p3d || !p3d.THREE || !p3d.camera) return;
    removeFpsViewmodel();
    const w = WEAPONS[state.weaponIdx];
    if (!w || w.id === "none") return;

    const THREE = p3d.THREE;
    if (!state.fpsViewModel && p3d.camera.parent !== p3d.scene) {
      p3d.scene.add(p3d.camera);
    }
    const vm = new THREE.Group();
    const skinMat = new THREE.MeshStandardMaterial({ color: state.skin || "#facc15", roughness: 0.55 });
    const shirtMat = new THREE.MeshStandardMaterial({ color: state.shirt || "#2563eb", roughness: 0.65 });
    const gunMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.72, roughness: 0.25 });
    const glowMat = new THREE.MeshStandardMaterial({ color: w.color, emissive: w.color, emissiveIntensity: 1.0, roughness: 0.2 });

    // Right arm holding grip
    const rArm = new THREE.Group();
    const rFore = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.42), skinMat);
    rFore.position.set(0.11, -0.09, 0.16);
    rFore.rotation.set(0.22, -0.18, 0);
    const rSleeve = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.135, 0.22), shirtMat);
    rSleeve.position.set(0.14, -0.11, 0.30);
    rSleeve.rotation.set(0.22, -0.18, 0);
    rArm.add(rFore, rSleeve);

    // Left arm supporting foregrip
    const lArm = new THREE.Group();
    const lFore = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.115, 0.44), skinMat);
    lFore.position.set(-0.14, -0.10, 0.08);
    lFore.rotation.set(0.24, 0.42, 0);
    const lSleeve = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.13, 0.22), shirtMat);
    lSleeve.position.set(-0.22, -0.13, 0.20);
    lSleeve.rotation.set(0.24, 0.42, 0);
    lArm.add(lFore, lSleeve);

    // Sci-fi weapon aimed straight forward (-Z)
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.12, w.id === "pulse" ? 0.54 : 0.42), gunMat);
    body.position.set(0, 0, -0.06);
    const core = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.045, 0.24), glowMat);
    core.position.set(0, 0.03, -0.08);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.14, 0.08), gunMat);
    grip.position.set(0, -0.09, 0.08);
    grip.rotation.x = 0.25;
    const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 8), new THREE.MeshBasicMaterial({ color: w.color, transparent: true, opacity: 0.92 }));
    muzzle.position.set(0, 0.01, w.id === "pulse" ? -0.35 : -0.29);
    muzzle.visible = false;

    vm.add(rArm, lArm, body, core, grip, muzzle);
    vm.position.set(0.24, -0.22, -0.50);
    p3d.camera.add(vm);
    state.fpsViewModel = vm;
    state.fpsMuzzleMesh = muzzle;
    state.fpsLeftArm = lArm;
    state.fpsRightArm = rArm;
  }

  function attachWeaponMesh() {
    const p3d = getP3D();
    if (state.weaponMesh && state.parts?.rightArm) {
      state.parts.rightArm.remove(state.weaponMesh);
      state.weaponMesh = null;
      state.muzzleMesh = null;
    }
    const w = WEAPONS[state.weaponIdx];
    if (!w || w.id === "none" || !p3d || !p3d.THREE) {
      removeFpsViewmodel();
      return;
    }
    attachFpsViewmodel();
    if (!state.parts?.rightArm) return;
    const THREE = p3d.THREE;
    const g = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.7, roughness: 0.25 });
    const glowMat = new THREE.MeshStandardMaterial({ color: w.color, emissive: w.color, emissiveIntensity: 0.9, roughness: 0.2 });

    const body = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.14, w.id === "pulse" ? 0.56 : 0.42), bodyMat);
    body.position.set(0, -0.52, 0.16);
    const core = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.05, 0.26), glowMat);
    core.position.set(0, -0.49, 0.20);
    const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), new THREE.MeshBasicMaterial({ color: w.color, transparent: true, opacity: 0.9 }));
    muzzle.position.set(0, -0.50, w.id === "pulse" ? 0.48 : 0.40);
    muzzle.visible = false;

    g.add(body, core, muzzle);
    g.rotation.x = Math.PI / 2;
    state.parts.rightArm.add(g);
    state.weaponMesh = g;
    state.muzzleMesh = muzzle;
  }

  function attachWeaponMesh() {
    const p3d = getP3D();
    if (!p3d || !p3d.THREE || !state.parts?.rightArm) return;
    if (state.weaponMesh) {
      state.weaponMesh.parent?.remove(state.weaponMesh);
      state.weaponMesh = null;
      state.muzzleMesh = null;
    }
    const w = WEAPONS[state.weaponIdx];
    if (!w || w.id === "none") return;

    const THREE = p3d.THREE;
    const g = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.7, roughness: 0.25 });
    const glowMat = new THREE.MeshStandardMaterial({ color: w.color, emissive: w.color, emissiveIntensity: 0.9, roughness: 0.2 });

    const body = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.14, w.id === "pulse" ? 0.56 : 0.42), bodyMat);
    body.position.set(0, -0.52, 0.16);
    const core = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.05, 0.26), glowMat);
    core.position.set(0, -0.49, 0.20);
    const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), new THREE.MeshBasicMaterial({ color: w.color, transparent: true, opacity: 0.9 }));
    muzzle.position.set(0, -0.50, w.id === "pulse" ? 0.48 : 0.40);
    muzzle.visible = false;

    g.add(body, core, muzzle);
    g.rotation.x = Math.PI / 2;
    state.parts.rightArm.add(g);
    state.weaponMesh = g;
    state.muzzleMesh = muzzle;
  }

  function cycleWeapon() {
    if (!state.playing || state.vehicle) return;
    const prevIdx = state.weaponIdx;
    state.weaponIdx = (state.weaponIdx + 1) % WEAPONS.length;
    const w = WEAPONS[state.weaponIdx];
    state.maxAmmo = w.maxAmmo;
    state.ammo = w.maxAmmo;
    state.reloading = false;
    state.reloadTimer = 0;
    if (prevIdx === 0 && state.weaponIdx > 0) {
      state.preGunViewMode = state.viewMode;
      if (state.viewMode !== "1st") {
        state.viewMode = "1st";
        syncCameraToCharacter(true);
      }
    } else if (state.weaponIdx === 0) {
      state.aiming = false;
      if (state.preGunViewMode && state.viewMode !== state.preGunViewMode) {
        state.viewMode = state.preGunViewMode;
        syncCameraToCharacter(true);
      }
    }
    attachWeaponMesh();
    updateUIState();
    showToast(w.id === "none" ? "Đã cất vũ khí (về góc nhìn 3P)." : `Đã trang bị ${w.name} (${w.maxAmmo} viên • Góc nhìn 1P).`);
  }

  function reloadWeapon() {
    const w = WEAPONS[state.weaponIdx];
    if (!w || w.id === "none" || state.reloading || state.ammo >= w.maxAmmo) return;
    state.reloading = true;
    state.reloadTimer = w.reloadSec * (state.shopBuffs.fastReload ? 0.55 : 1.0);
    playSfx("reload");
    updateUIState();
  }

  function toggleAim() {
    if (!state.playing || state.vehicle || state.weaponIdx === 0) return;
    state.aiming = !state.aiming;
    updateUIState();
  }

  function spawnLaserBolt(startPos, endPos, colorHex) {
    const p3d = getP3D();
    if (!p3d || !p3d.scene || !p3d.THREE) return;
    const THREE = p3d.THREE;
    const dist = Math.max(0.5, startPos.distanceTo(endPos));
    const geo = new THREE.CylinderGeometry(0.025, 0.025, dist, 6);
    geo.rotateX(Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.95 });
    const bolt = new THREE.Mesh(geo, mat);
    bolt.position.copy(startPos).lerp(endPos, 0.5);
    bolt.lookAt(endPos);
    p3d.scene.add(bolt);

    const hitGeo = new THREE.SphereGeometry(0.16, 8, 8);
    const hitMat = new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.9 });
    const hitFx = new THREE.Mesh(hitGeo, hitMat);
    hitFx.position.copy(endPos);
    p3d.scene.add(hitFx);

    state.projectiles.push({ bolt, hitFx, life: 0, maxLife: 0.14 });
  }

  function fireWeapon() {
    const p3d = getP3D();
    if (!state.playing || !p3d || !p3d.THREE || state.vehicle) return;
    const w = WEAPONS[state.weaponIdx];
    if (!w || w.id === "none") return;
    if (state.reloading) return;
    if (state.ammo <= 0) { reloadWeapon(); return; }
    if (state.fireCooldown > 0) return;

    state.ammo -= 1;
    state.fireCooldown = w.fireRate;
    state.recoilTimer = 0.14;
    state.muzzleTimer = 0.065;
    if (state.muzzleMesh) state.muzzleMesh.visible = true;
    if (state.fpsMuzzleMesh) state.fpsMuzzleMesh.visible = true;
    playSfx("shoot");

    const THREE = p3d.THREE;
    const camDir = new THREE.Vector3();
    p3d.camera.getWorldDirection(camDir);
    const rayOrigin = p3d.camera.position.clone();
    const raycaster = new THREE.Raycaster(rayOrigin, camDir, 0.4, w.range);

    const muzzlePos = new THREE.Vector3(state.pos.x, state.pos.y + 1.25 * state.scale, state.pos.z);
    if (state.viewMode === "1st" && state.fpsMuzzleMesh) {
      state.fpsMuzzleMesh.getWorldPosition(muzzlePos);
    } else if (state.muzzleMesh) {
      state.muzzleMesh.getWorldPosition(muzzlePos);
    }

    let bestDist = w.range;
    let bestNpc = null;
    let bestPoint = rayOrigin.clone().addScaledVector(camDir, w.range);

    // Check NPC hits
    for (const npc of npcMgr.list) {
      if (!npc.alive || !npc.group) continue;
      const hits = raycaster.intersectObject(npc.group, true);
      if (hits.length > 0 && hits[0].distance < bestDist) {
        bestDist = hits[0].distance;
        bestNpc = npc;
        bestPoint = hits[0].point.clone();
      }
    }

    // Check World object hits
    const worldMeshes = [];
    for (const it of p3d.items) {
      if (it && it.visible && it.userData?.type !== "invisible_block") worldMeshes.push(it);
    }
    if (p3d.chunks) {
      p3d.chunks.forEach((ch) => {
        if (ch && ch.props) for (const pr of ch.props) if (pr && pr.visible) worldMeshes.push(pr);
      });
    }
    const objHits = raycaster.intersectObjects(worldMeshes, true);
    if (objHits.length > 0 && objHits[0].distance < bestDist) {
      bestDist = objHits[0].distance;
      bestNpc = null;
      bestPoint = objHits[0].point.clone();
      // Phản ứng vật thể khi bị bắn trúng
      let rootObj = objHits[0].object;
      while (rootObj.parent && !rootObj.userData?.type) rootObj = rootObj.parent;
      const rt = rootObj?.userData?.type;
      if (rt === "crate" || rt === "barrier" || rt === "box" || rt === "sphere") {
        rootObj.position.y += 0.14;
        if (rootObj.userData) {
          rootObj.userData.physicsEnabled = true;
          rootObj.userData.sleeping = false;
        }
      }
    }

    spawnLaserBolt(muzzlePos, bestPoint, w.color);
    if (bestNpc) {
      damageNpc(bestNpc, Math.round(w.dmg * (state.shopBuffs.dmgBoost ? 1.5 : 1.0)), bestPoint);
      const chEl = document.getElementById("c3dCrosshair");
      if (chEl) {
        chEl.classList.add("is-hit");
        setTimeout(() => chEl.classList.remove("is-hit"), 120);
      }
    }

    if (state.ammo <= 0) reloadWeapon();
    updateUIState();
  }

  function tickWeaponAndProjectiles(dt) {
    const p3d = getP3D();
    if (state.fireCooldown > 0) state.fireCooldown = Math.max(0, state.fireCooldown - dt);
    if (state.recoilTimer > 0) state.recoilTimer = Math.max(0, state.recoilTimer - dt);
    if (state.muzzleTimer > 0) {
      state.muzzleTimer = Math.max(0, state.muzzleTimer - dt);
      if (state.muzzleTimer <= 0) {
        if (state.muzzleMesh) state.muzzleMesh.visible = false;
        if (state.fpsMuzzleMesh) state.fpsMuzzleMesh.visible = false;
      }
    }
    if (state.fpsViewModel) {
      const showVm = state.playing && state.viewMode === "1st" && state.weaponIdx > 0 && !state.vehicle;
      state.fpsViewModel.visible = showVm;
      if (showVm) {
        const horiz = Math.hypot(state.moveVelX, state.moveVelZ);
        const bobX = horiz > 0.2 ? Math.cos(state.walkPhase) * 0.016 : Math.sin(state.idlePhase * 1.8) * 0.004;
        const bobY = horiz > 0.2 ? Math.abs(Math.sin(state.walkPhase)) * 0.018 : Math.cos(state.idlePhase * 1.8) * 0.003;
        const tx = (state.aiming ? 0.0 : 0.24) + bobX;
        const ty = (state.aiming ? -0.17 : -0.22) - bobY - (state.reloading ? 0.14 : 0);
        const tz = (state.aiming ? -0.43 : -0.50) + (state.recoilTimer > 0 ? 0.075 : 0);
        const k = 1 - Math.exp(-16 * dt);
        state.fpsViewModel.position.x += (tx - state.fpsViewModel.position.x) * k;
        state.fpsViewModel.position.y += (ty - state.fpsViewModel.position.y) * k;
        state.fpsViewModel.position.z += (tz - state.fpsViewModel.position.z) * k;
        const targetRotX = state.reloading ? -0.55 : (state.recoilTimer > 0 ? 0.18 : 0);
        state.fpsViewModel.rotation.x += (targetRotX - state.fpsViewModel.rotation.x) * k;
      }
    }
    if (p3d && p3d.camera) {
      const targetFov = (state.weaponIdx > 0 && state.aiming && !state.vehicle) ? 36 : 45;
      if (Math.abs(p3d.camera.fov - targetFov) > 0.1) {
        p3d.camera.fov += (targetFov - p3d.camera.fov) * Math.min(1, dt * 12);
        p3d.camera.updateProjectionMatrix();
      }
    }
    if (state.reloading) {
      state.reloadTimer -= dt;
      if (state.reloadTimer <= 0) {
        state.reloading = false;
        state.ammo = state.maxAmmo;
        updateUIState();
      }
    }
    if (state.aimTargetTimer > 0) {
      state.aimTargetTimer = Math.max(0, state.aimTargetTimer - dt);
      if (state.aimTargetTimer <= 0) {
        state.aimTargetNpc = null;
        updateAimTargetHud();
      }
    }
    // Check crosshair hover on NPC when aiming/equipped
    if (p3d && state.weaponIdx > 0 && !state.vehicle) {
      const camDir = new p3d.THREE.Vector3();
      p3d.camera.getWorldDirection(camDir);
      const rc = new p3d.THREE.Raycaster(p3d.camera.position, camDir, 0.5, 45);
      for (const npc of npcMgr.list) {
        if (!npc.alive || !npc.group) continue;
        if (rc.intersectObject(npc.group, true).length > 0) {
          state.aimTargetNpc = npc;
          state.aimTargetTimer = 0.6;
          updateAimTargetHud();
          break;
        }
      }
    }

    for (let i = state.projectiles.length - 1; i >= 0; i--) {
      const pr = state.projectiles[i];
      pr.life += dt;
      if (pr.life >= pr.maxLife) {
        if (p3d && p3d.scene) {
          p3d.scene.remove(pr.bolt);
          p3d.scene.remove(pr.hitFx);
        }
        pr.bolt.geometry.dispose(); pr.bolt.material.dispose();
        pr.hitFx.geometry.dispose(); pr.hitFx.material.dispose();
        state.projectiles.splice(i, 1);
      } else {
        const k = 1 - pr.life / pr.maxLife;
        pr.bolt.material.opacity = k;
        pr.hitFx.material.opacity = k;
        pr.hitFx.scale.setScalar(1 + (1 - k) * 1.4);
      }
    }
  }

  let toastTimer = 0;
  function showToast(msg) {
    const vp = document.getElementById("p3dViewport");
    if (vp) {
      let el = document.getElementById("c3dToast");
      if (!el) {
        el = document.createElement("div");
        el.id = "c3dToast";
        el.style.cssText = "position:absolute;bottom:14px;left:50%;transform:translateX(-50%);z-index:70;background:rgba(15,23,42,0.88);color:#fff;padding:7px 14px;border-radius:999px;font-size:12px;font-weight:600;pointer-events:none;max-width:85%;text-align:center;box-shadow:0 6px 20px rgba(0,0,0,0.3);transition:opacity .2s;";
        vp.appendChild(el);
      }
      el.textContent = msg;
      el.style.opacity = "1";
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => { if (el) el.style.opacity = "0"; }, 3200);
      return;
    }
    if (typeof global.showToast === "function") global.showToast(msg);
  }

  function injectStyles() {
    if (document.getElementById("c3dStyles")) return;
    const style = document.createElement("style");
    style.id = "c3dStyles";
    style.textContent = `
      .c3d-play-btn {
        background: linear-gradient(135deg, #22c55e, #16a34a) !important;
        color: #fff !important; border-color: transparent !important; font-weight: 700 !important;
        box-shadow: 0 3px 10px rgba(22, 163, 74, 0.35);
      }
      .c3d-play-btn.is-playing {
        background: linear-gradient(135deg, #ef4444, #dc2626) !important;
        box-shadow: 0 3px 10px rgba(220, 38, 38, 0.35);
      }
      .c3d-setup-card {
        position: absolute; top: 10px; right: 10px; z-index: 55;
        width: min(272px, calc(100% - 20px)); max-height: calc(100% - 20px);
        overflow-y: auto; overscroll-behavior: contain;
        background: rgba(255, 255, 255, 0.95); backdrop-filter: blur(14px);
        border: 1px solid rgba(15, 23, 42, 0.14); border-radius: 16px;
        padding: 10px 12px; box-shadow: 0 16px 36px rgba(15, 23, 42, 0.22);
        color: #0f172a; font-family: inherit;
      }
      body.dark .c3d-setup-card, [data-theme="dark"] .c3d-setup-card {
        background: rgba(24, 24, 27, 0.94); border-color: rgba(255, 255, 255, 0.14); color: #f4f4f5;
      }
      .c3d-setup-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 8px; }
      .c3d-setup-head strong { font-size: 13px; font-weight: 700; }
      .c3d-close-x { width: 24px; height: 24px; border-radius: 50%; border: none; background: rgba(148,163,184,0.22); color: inherit; cursor: pointer; font-size: 15px; }
      .c3d-preset-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 5px; margin-bottom: 8px; }
      .c3d-preset-btn { padding: 6px 5px; border-radius: 9px; border: 1px solid rgba(148,163,184,0.3); background: transparent; color: inherit; font-size: 11px; font-weight: 600; cursor: pointer; }
      .c3d-preset-btn.is-on { background: #2563eb; color: #fff; border-color: #2563eb; }
      .c3d-colors-3 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; margin-bottom: 8px; }
      .c3d-color-box { display: flex; flex-direction: column; align-items: center; gap: 3px; font-size: 10px; font-weight: 600; }
      .c3d-color-box input[type="color"] { width: 100%; height: 24px; border: 1px solid rgba(148,163,184,0.3); border-radius: 7px; background: transparent; cursor: pointer; padding: 1px; }
      .c3d-acc-row { display: flex; flex-wrap: wrap; gap: 4px; margin-bottom: 8px; }
      .c3d-acc-btn { padding: 4px 7px; border-radius: 8px; border: 1px solid rgba(148,163,184,0.3); background: transparent; color: inherit; font-size: 10px; font-weight: 600; cursor: pointer; }
      .c3d-acc-btn.is-on { background: #10a37f; color: #fff; border-color: #10a37f; }
      .c3d-row { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 8px; font-size: 11px; font-weight: 600; }
      .c3d-row input[type="range"] { flex: 1; accent-color: #2563eb; }
      .c3d-seg { display: flex; gap: 3px; background: rgba(148,163,184,0.16); padding: 2px; border-radius: 8px; }
      .c3d-seg button { border: none; background: transparent; color: inherit; font-size: 10px; font-weight: 600; padding: 4px 8px; border-radius: 6px; cursor: pointer; }
      .c3d-seg button.is-on { background: #fff; color: #0f172a; }
      .c3d-spawn-btn { width: 100%; padding: 9px; border-radius: 10px; border: none; background: linear-gradient(135deg, #22c55e, #16a34a); color: #fff; font-size: 12px; font-weight: 700; cursor: pointer; }
      .c3d-hud { position: absolute; inset: 0; pointer-events: none; z-index: 45; }
      .c3d-hud-top { position: absolute; top: 8px; left: 8px; right: 8px; display: flex; align-items: center; justify-content: space-between; gap: 6px; flex-wrap: wrap; }
      .c3d-hud-pill, .c3d-hud-actions {
        pointer-events: auto; display: flex; align-items: center; gap: 5px;
        background: rgba(15, 23, 42, 0.74); color: #fff; backdrop-filter: blur(10px);
        padding: 4px 9px; border-radius: 999px; font-size: 11px; border: 1px solid rgba(255,255,255,0.14);
      }
      .c3d-hud-btn { border: none; background: rgba(255,255,255,0.16); color: #fff; padding: 4px 9px; border-radius: 999px; font-size: 11px; font-weight: 600; cursor: pointer; }
      .c3d-hud-btn.danger { background: rgba(239, 68, 68, 0.88); }
      .c3d-hud-btn.primary { background: rgba(34, 197, 94, 0.9); }
      .c3d-joy-base {
        pointer-events: auto; position: absolute; left: 16px; bottom: 16px;
        width: 98px; height: 98px; border-radius: 50%;
        background: rgba(15, 23, 42, 0.36); border: 2px solid rgba(255,255,255,0.34);
        backdrop-filter: blur(6px); touch-action: none;
        display: flex; align-items: center; justify-content: center;
      }
      .c3d-joy-knob { width: 42px; height: 42px; border-radius: 50%; background: rgba(255,255,255,0.92); box-shadow: 0 4px 12px rgba(0,0,0,0.3); pointer-events: none; }
      .c3d-touch-acts { pointer-events: auto; position: absolute; right: 16px; bottom: 18px; display: flex; gap: 8px; align-items: flex-end; }
      .c3d-act-circle {
        width: 50px; height: 50px; border-radius: 50%; border: 2px solid rgba(255,255,255,0.32);
        background: rgba(15, 23, 42, 0.7); color: #fff; font-size: 11px; font-weight: 700;
        backdrop-filter: blur(8px); cursor: pointer; touch-action: manipulation;
      }
      .c3d-act-circle.is-on { background: #f59e0b; border-color: #fde68a; color: #111827; }
      .c3d-act-circle.jump { width: 60px; height: 60px; background: rgba(34, 197, 94, 0.88); }
      .c3d-act-circle.sit { width: 56px; height: 56px; background: rgba(59, 130, 246, 0.9); }
      .c3d-act-circle.interact { width: 56px; height: 56px; background: rgba(139, 92, 246, 0.92); }
      /* Car HUD (Right side: Gas, Brake, L/R + Exit; Left side shares circular joystick) */
      .c3d-car-pad { pointer-events: none; position: absolute; inset: 0; }
      .c3d-car-right {
        pointer-events: auto; position: absolute; right: 14px; bottom: 16px;
        display: flex; flex-direction: column; gap: 8px; align-items: flex-end;
      }
      .c3d-car-row { display: flex; gap: 8px; align-items: center; }
      .c3d-car-btn {
        min-width: 54px; height: 52px; padding: 0 12px; border-radius: 14px;
        border: 2px solid rgba(255,255,255,0.34); background: rgba(15, 23, 42, 0.76); color: #fff;
        font-size: 13px; font-weight: 700; backdrop-filter: blur(8px); cursor: pointer; touch-action: none; user-select: none;
      }
      .c3d-car-btn.gas { background: rgba(34, 197, 94, 0.88); min-width: 68px; height: 58px; }
      .c3d-car-btn.brake { background: rgba(239, 68, 68, 0.88); min-width: 68px; height: 52px; }
      .c3d-car-btn.is-active, .c3d-car-btn:active { transform: scale(0.95); filter: brightness(1.15); }
      /* Airplane HUD (Completely distinct: Left flight joystick + Right vertical throttle lever & takeoff/land) */
      .c3d-plane-hud { pointer-events: none; position: absolute; inset: 0; }
      .c3d-plane-right {
        pointer-events: auto; position: absolute; right: 14px; bottom: 14px;
        display: flex; gap: 10px; align-items: flex-end;
      }
      .c3d-throttle-box {
        display: flex; flex-direction: column; align-items: center; gap: 4px;
        background: rgba(15, 23, 42, 0.78); border: 1px solid rgba(255,255,255,0.24);
        border-radius: 14px; padding: 8px 6px; color: #fff; font-size: 10px; font-weight: 700;
        backdrop-filter: blur(8px);
      }
      .c3d-throttle-slider {
        writing-mode: vertical-lr; direction: rtl;
        width: 28px; height: 110px; accent-color: #38bdf8; cursor: pointer;
      }
      .c3d-plane-btns { display: flex; flex-direction: column; gap: 6px; }
      .c3d-plane-btn {
        padding: 9px 12px; border-radius: 12px; border: 1px solid rgba(255,255,255,0.3);
        background: rgba(14, 165, 233, 0.86); color: #fff; font-size: 11px; font-weight: 700;
        cursor: pointer; touch-action: manipulation;
      }
      .c3d-plane-btn.land { background: rgba(245, 158, 11, 0.88); }
      @media (max-width: 760px) { .c3d-hud-hint { display: none; } }
    `;
    document.head.appendChild(style);
  }

  function buildCharacterMesh() {
    const p3d = getP3D();
    if (!p3d || !p3d.THREE) return null;
    const THREE = p3d.THREE;
    const root = new THREE.Group();
    root.name = "rika_character3d";

    const shirtMat = new THREE.MeshStandardMaterial({ color: state.shirt, roughness: 0.55 });
    const pantsMat = new THREE.MeshStandardMaterial({ color: state.pants, roughness: 0.65 });
    const skinMat = new THREE.MeshStandardMaterial({ color: state.skin, roughness: 0.55 });
    const faceDark = new THREE.MeshStandardMaterial({ color: "#111827", roughness: 0.4 });
    const accMat = new THREE.MeshStandardMaterial({ color: "#ef4444", roughness: 0.4 });
    const cyberMat = new THREE.MeshStandardMaterial({ color: "#38bdf8", emissive: "#0284c7", emissiveIntensity: 0.45, roughness: 0.25 });

    const legGeo = new THREE.BoxGeometry(0.24, 0.68, 0.26);
    legGeo.translate(0, -0.34, 0);
    const leftLeg = new THREE.Mesh(legGeo, pantsMat);
    leftLeg.position.set(-0.13, 0.68, 0);
    leftLeg.castShadow = true;

    const rightLeg = new THREE.Mesh(legGeo, pantsMat);
    rightLeg.position.set(0.13, 0.68, 0);
    rightLeg.castShadow = true;

    // R6 Waist/UpperBody pivot at hip height (y=0.68) so torso, arms, head & cape move coherently
    const upperBody = new THREE.Group();
    upperBody.position.set(0, 0.68, 0);

    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.64, 0.28), shirtMat);
    torso.position.set(0, 0.32, 0);
    torso.castShadow = true;

    const armGeo = new THREE.BoxGeometry(0.2, 0.62, 0.24);
    armGeo.translate(0, -0.27, 0);
    const leftArm = new THREE.Mesh(armGeo, skinMat);
    leftArm.position.set(-0.37, 0.60, 0);
    leftArm.castShadow = true;

    const rightArm = new THREE.Mesh(armGeo, skinMat);
    rightArm.position.set(0.37, 0.60, 0);
    rightArm.castShadow = true;

    const sleeveGeo = new THREE.BoxGeometry(0.215, 0.24, 0.255);
    const sleeveL = new THREE.Mesh(sleeveGeo, shirtMat);
    sleeveL.position.set(0, -0.09, 0);
    const sleeveR = new THREE.Mesh(sleeveGeo, shirtMat);
    sleeveR.position.set(0, -0.09, 0);
    leftArm.add(sleeveL);
    rightArm.add(sleeveR);

    const headGroup = new THREE.Group();
    headGroup.position.set(0, 0.84, 0);
    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.38, 16), skinMat);
    head.castShadow = true;
    headGroup.add(head);

    const eyeGeo = new THREE.BoxGeometry(0.045, 0.065, 0.02);
    const eyeL = new THREE.Mesh(eyeGeo, faceDark);
    eyeL.position.set(-0.075, 0.03, 0.215);
    const eyeR = new THREE.Mesh(eyeGeo, faceDark);
    eyeR.position.set(0.075, 0.03, 0.215);
    const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.028, 0.02), faceDark);
    mouth.position.set(0, -0.07, 0.215);
    headGroup.add(eyeL, eyeR, mouth);

    if (state.acc === "cap") {
      const capTop = new THREE.Mesh(new THREE.CylinderGeometry(0.235, 0.235, 0.13, 16), accMat);
      capTop.position.set(0, 0.16, 0);
      const brim = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.04, 0.22), accMat);
      brim.position.set(0, 0.11, 0.22);
      headGroup.add(capTop, brim);
    } else if (state.acc === "headphones") {
      const band = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.06, 0.08), faceDark);
      band.position.set(0, 0.22, 0);
      const earL = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.07, 12), cyberMat);
      earL.rotation.z = Math.PI / 2;
      earL.position.set(-0.25, 0.02, 0);
      const earR = earL.clone();
      earR.position.set(0.25, 0.02, 0);
      headGroup.add(band, earL, earR);
    } else if (state.acc === "visor") {
      const visor = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.11, 0.08), cyberMat);
      visor.position.set(0, 0.03, 0.21);
      headGroup.add(visor);
    } else if (state.acc === "cape") {
      const cape = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.72, 0.05), accMat);
      cape.position.set(0, 0.28, -0.18);
      cape.rotation.x = 0.12;
      cape.castShadow = true;
      upperBody.add(cape);
    }

    upperBody.add(torso, leftArm, rightArm, headGroup);
    root.add(leftLeg, rightLeg, upperBody);
    root.scale.setScalar(state.scale);
    state.parts = { leftLeg, rightLeg, leftArm, rightArm, headGroup, torso, upperBody };
    return root;
  }

  function rebuildCharacterLive() {
    const p3d = getP3D();
    if (!state.playing || !p3d || !p3d.scene) return;
    if (state.charGroup) p3d.scene.remove(state.charGroup);
    state.charGroup = buildCharacterMesh();
    if (state.charGroup) {
      state.charGroup.position.set(state.pos.x, state.pos.y, state.pos.z);
      state.charGroup.rotation.y = state.yaw;
      state.charGroup.visible = state.viewMode !== "1st";
      p3d.scene.add(state.charGroup);
      attachWeaponMesh();
    }
  }

  function resolveMovement(nextX, nextZ, curY, radius, height, stepUp, excludeSet) {
    const mod = global.RikaModules?.planner3d;
    if (mod && typeof mod.resolveEntityMovement === "function") {
      return mod.resolveEntityMovement(nextX, nextZ, curY, radius, height, stepUp, excludeSet);
    }
    return { x: nextX, z: nextZ, groundY: 0 };
  }

  function findSafeSpawn() {
    const p3d = getP3D();
    const base = p3d?.orbit?.target ? { x: p3d.orbit.target.x, z: p3d.orbit.target.z } : { x: 0, z: 0 };
    const r = 0.28 * state.scale;
    const h = 1.72 * state.scale;
    const res = resolveMovement(base.x, base.z, 0, r, h, 0.58 * state.scale, null);
    return { x: res.x, y: res.groundY, z: res.z };
  }

  function applyR6Pose(dt, animMode, phase = 0, steer = 0) {
    if (!state.parts) return;
    const { leftLeg, rightLeg, leftArm, rightArm, headGroup, upperBody } = state.parts;
    const p = state.pose;
    let tLegLX = 0, tLegRX = 0, tLegLZ = 0, tLegRZ = 0;
    let tArmLX = 0, tArmRX = 0, tArmLZ = 0.05, tArmRZ = -0.05;
    let tTorsoX = 0, tTorsoZ = 0, tTorsoY = 0.68;
    let tHeadX = 0, tHeadY = 0;
    let blendRate = 14;

    if (animMode === "drive") {
      tLegLX = -Math.PI / 2 + 0.08;
      tLegRX = -Math.PI / 2 + 0.08;
      tLegLZ = -0.06;
      tLegRZ = 0.06;
      tArmLX = -0.82 - steer * 0.14;
      tArmRX = -0.82 + steer * 0.14;
      tArmLZ = 0.12;
      tArmRZ = -0.12;
      tTorsoX = 0.08;
      tTorsoZ = -steer * 0.06;
      tTorsoY = 0.64;
      tHeadY = steer * 0.18;
      blendRate = 16;
    } else if (animMode === "sit") {
      tLegLX = -Math.PI / 2;
      tLegRX = -Math.PI / 2;
      tLegLZ = -0.06;
      tLegRZ = 0.06;
      tArmLX = -0.32;
      tArmRX = -0.32;
      tArmLZ = 0.08;
      tArmRZ = -0.08;
      tTorsoX = -0.03;
      tTorsoY = 0.66;
      blendRate = 14;
    } else if (animMode === "jump") {
      tLegLX = 0.44;
      tLegRX = -0.34;
      tArmLX = -1.05;
      tArmRX = -0.95;
      tArmLZ = 0.24;
      tArmRZ = -0.24;
      tTorsoX = -0.06;
      tTorsoY = 0.70;
      tHeadX = -0.08;
      blendRate = 16;
    } else if (animMode === "fall") {
      tLegLX = 0.24;
      tLegRX = -0.22;
      tArmLX = -0.58;
      tArmRX = -0.58;
      tArmLZ = 0.36;
      tArmRZ = -0.36;
      tTorsoX = 0.08;
      tTorsoY = 0.69;
      tHeadX = 0.06;
      blendRate = 10;
    } else if (animMode === "land") {
      tLegLX = -0.22;
      tLegRX = -0.22;
      tArmLX = -0.25;
      tArmRX = -0.25;
      tArmLZ = 0.26;
      tArmRZ = -0.26;
      tTorsoX = 0.14;
      tTorsoY = 0.61;
      tHeadX = 0.05;
      blendRate = 22;
    } else if (animMode === "run") {
      const s = Math.sin(phase);
      const bob = Math.abs(Math.sin(phase)) * 0.055;
      tLegLX = s * 0.94;
      tLegRX = -s * 0.94;
      tArmLX = -s * 0.96;
      tArmRX = s * 0.96;
      tArmLZ = 0.12;
      tArmRZ = -0.12;
      tTorsoX = 0.16;
      tTorsoZ = s * 0.035;
      tTorsoY = 0.68 + bob;
      tHeadX = -0.08;
      blendRate = 18;
    } else if (animMode === "walk") {
      const s = Math.sin(phase);
      const bob = Math.abs(Math.sin(phase)) * 0.03;
      tLegLX = s * 0.60;
      tLegRX = -s * 0.60;
      tArmLX = -s * 0.54;
      tArmRX = s * 0.54;
      tArmLZ = 0.07;
      tArmRZ = -0.07;
      tTorsoX = 0.05;
      tTorsoZ = s * 0.02;
      tTorsoY = 0.68 + bob;
      tHeadX = -0.02;
      blendRate = 16;
    } else {
      const br = Math.sin(state.idlePhase * 2.1);
      tLegLX = 0;
      tLegRX = 0;
      tArmLX = br * 0.035;
      tArmRX = -br * 0.035;
      tArmLZ = 0.05 + br * 0.015;
      tArmRZ = -0.05 - br * 0.015;
      tTorsoX = br * 0.015;
      tTorsoY = 0.68 + br * 0.01;
      tHeadX = br * 0.02;
      blendRate = 10;
    }

    const k = dt <= 0 ? 1 : 1 - Math.exp(-blendRate * dt);
    p.legLX += (tLegLX - p.legLX) * k;
    p.legRX += (tLegRX - p.legRX) * k;
    p.legLZ += (tLegLZ - p.legLZ) * k;
    p.legRZ += (tLegRZ - p.legRZ) * k;
    p.armLX += (tArmLX - p.armLX) * k;
    p.armRX += (tArmRX - p.armRX) * k;
    p.armLZ += (tArmLZ - p.armLZ) * k;
    p.armRZ += (tArmRZ - p.armRZ) * k;
    p.torsoX += (tTorsoX - p.torsoX) * k;
    p.torsoZ += (tTorsoZ - p.torsoZ) * k;
    p.torsoY += (tTorsoY - p.torsoY) * k;
    p.headX += (tHeadX - p.headX) * k;
    p.headY += (tHeadY - p.headY) * k;

    leftLeg.rotation.x = p.legLX;
    rightLeg.rotation.x = p.legRX;
    leftLeg.rotation.z = p.legLZ;
    rightLeg.rotation.z = p.legRZ;
    leftArm.rotation.x = p.armLX;
    rightArm.rotation.x = state.interactAnimTimer > 0 ? -0.85 : (state.weaponIdx > 0 && animMode !== "drive" && animMode !== "sit")
      ? (state.aiming ? -1.48 : -1.15) - (state.recoilTimer > 0 ? 0.25 : 0)
      : p.armRX;
    leftArm.rotation.z = p.armLZ;
    rightArm.rotation.z = p.armRZ;
    if (upperBody) {
      upperBody.position.y = p.torsoY;
      upperBody.rotation.x = p.torsoX;
      upperBody.rotation.z = p.torsoZ;
    }
    if (headGroup) {
      headGroup.rotation.x = p.headX;
      headGroup.rotation.y = p.headY;
    }
    state.animState = animMode;
  }

  function setSittingPose(isSitting) {
    applyR6Pose(0, isSitting ? (state.vehicle ? "drive" : "sit") : "idle");
  }

  function getItemWorldPose(item) {
    const p3d = getP3D();
    if (!p3d || !item) return null;
    item.updateMatrixWorld(true);
    const wp = new p3d.THREE.Vector3();
    const wq = new p3d.THREE.Quaternion();
    const ws = new p3d.THREE.Vector3();
    item.getWorldPosition(wp);
    item.getWorldQuaternion(wq);
    item.getWorldScale(ws);
    const euler = new p3d.THREE.Euler().setFromQuaternion(wq, "YXZ");
    return { wp, wq, ws, yaw: euler.y };
  }

  function syncCharacterToSeat(seatItem) {
    const pose = getItemWorldPose(seatItem);
    if (!pose) return;
    const t = seatItem.userData?.type;
    const sy = pose.ws.y || 1;
    const offY = Number(seatItem.userData?.seatOffY) || 0;
    const extraYaw = ((Number(seatItem.userData?.seatYaw) || 0) * Math.PI) / 180;
    let seatH = 0.42 * sy;
    if (t === "sofa") seatH = 0.34 * sy;
    else if (t === "sit_block") seatH = 0.22 * sy;
    else if (t === "interior_seat_block") seatH = 0.14 * sy;

    state.pos.x = pose.wp.x;
    state.pos.z = pose.wp.z;
    state.pos.y = pose.wp.y + seatH + offY - (t === "interior_seat_block" ? 0.38 : 0.48) * state.scale;
    state.yaw = pose.yaw + extraYaw;
  }

  function sitOnSeat(seatItem) {
    if (!seatItem) return;
    state.seat = seatItem;
    state.velY = 0;
    state.onGround = true;
    syncCharacterToSeat(seatItem);
    applyR6Pose(0, "drive", 0, 0);
    syncCameraToCharacter(true);
    updateUIState();
  }

  function standUp() {
    if (!state.seat) return;
    const seatItem = state.seat;
    const pose = getItemWorldPose(seatItem);
    const t = seatItem.userData?.type;
    state.seat = null;
    state.seatCooldown = 1.1;
    const basePos = pose ? pose.wp : seatItem.position;
    const distOut = t === "interior_seat_block" ? 1.1 : 0.65;
    const tryAngles = [state.yaw, state.yaw + Math.PI / 2, state.yaw - Math.PI / 2, state.yaw + Math.PI];
    let best = { x: basePos.x + Math.sin(state.yaw) * distOut, z: basePos.z + Math.cos(state.yaw) * distOut, groundY: Math.max(0, basePos.y) };
    for (const ang of tryAngles) {
      const tx = basePos.x + Math.sin(ang) * distOut;
      const tz = basePos.z + Math.cos(ang) * distOut;
      const res = resolveMovement(tx, tz, Math.max(0, basePos.y), 0.28 * state.scale, 1.72 * state.scale, 0.58 * state.scale, new Set([seatItem]));
      if (Math.hypot(res.x - tx, res.z - tz) < 0.2) {
        best = res;
        break;
      }
    }
    state.pos.x = best.x;
    state.pos.z = best.z;
    state.pos.y = best.groundY;
    applyR6Pose(0, withJump ? "jump" : "idle", 0, 0);
    syncCameraToCharacter(true);
    updateUIState();
  }

  function enterVehicle(vItem) {
    state.droveVehicle = true;
    checkQuestProgress();
    if (!vItem || state.vehicle) return;
    if (vItem.userData?.isChunkProp && global.RikaModules?.planner3d?.promoteChunkProp) {
      vItem = global.RikaModules.planner3d.promoteChunkProp(vItem);
    }
    state.seat = null;
    state.vehicle = vItem;
    state.vehicleSpeed = 0;
    state.vehicleVelY = 0;
    state.vehiclePitch = 0;
    state.planeThrottle = 0;
    const thr = document.getElementById("c3dThrottleSlider");
    const thrVal = document.getElementById("c3dThrottleVal");
    if (thr) thr.value = "0";
    if (thrVal) thrVal.textContent = "0%";

    state.joy.active = false;
    state.joy.dx = 0;
    state.joy.dy = 0;
    const knob = document.getElementById("c3dJoyKnob");
    if (knob) knob.style.transform = "translate(0px, 0px)";

    setSittingPose(true);
    updateUIState();
    const t = vItem.userData?.type;
    const isAir = AIR_TYPES.has(t);
    const label = t === "motorbike" ? "xe máy" : t === "airplane" ? "máy bay" : t === "helicopter" ? "trực thăng" : t === "truck" ? "xe tải" : t === "boat" ? "thuyền" : "ô tô";
    showToast(isAir ? `Đã lên ${label}! Kéo cần gạt ga bên phải để cất cánh.` : `Đã lên ${label}! Dùng Joystick để lái, bấm Nhảy để nhảy khỏi xe.`);
  }

  function exitVehicle(withJump = false) {
    if (!state.vehicle) return;
    const v = state.vehicle;
    state.vehicle = null;
    state.vehicleSpeed = 0;
    state.vehicleVelY = 0;
    state.vehiclePitch = 0;
    v.rotation.x = 0;
    v.rotation.z = 0;
    state.vehicleCooldown = 1.5;
    state.driveInput = { gas: false, brake: false, left: false, right: false, flyUp: false, flyDown: false };
    const rightAngle = (v.rotation.y || 0) + Math.PI / 2;
    const tx = v.position.x + Math.sin(rightAngle) * 1.45;
    const tz = v.position.z + Math.cos(rightAngle) * 1.45;
    const res = resolveMovement(tx, tz, Math.max(0, v.position.y), 0.28 * state.scale, 1.72 * state.scale, 0.58 * state.scale, new Set([v]));
    state.pos.x = res.x;
    state.pos.z = res.z;
    state.pos.y = Math.max(res.groundY, v.position.y + (withJump ? 0.25 : 0));
    if (withJump) {
      state.velY = 5.6;
      state.onGround = false;
    } else {
      state.pos.y = res.groundY;
      state.velY = 0;
    }
    setSittingPose(false);
    updateUIState();
  }

  function updateDoorsAndInteractions(dt) {
    const objects = getAllWorldObjects();
    if (!objects.length) return;

    const refX = state.vehicle ? state.vehicle.position.x : state.pos.x;
    const refZ = state.vehicle ? state.vehicle.position.z : state.pos.z;
    const refY = state.vehicle ? state.vehicle.position.y : state.pos.y;

    let closestSeat = null;
    let closestSeatDist = 1.45;
    let closestVeh = null;
    let closestVehDist = 2.2;

    for (const item of objects) {
      if (!item || (!item.visible && item.userData?.type !== "invisible_block")) continue;
      const t = item.userData?.type;
      const pose = getItemWorldPose(item);
      if (!pose) continue;
      const wx = pose.wp.x;
      const wy = pose.wp.y;
      const wz = pose.wp.z;

      // 1. Cửa tự mở khi đi lại gần
      if (t === "door") {
        const hinge = item.getObjectByName("p3d_door_hinge");
        if (hinge) {
          const d = Math.hypot(refX - wx, refZ - wz);
          const targetRot = d < 1.65 && Math.abs(refY - wy) < 2.2 ? Math.PI * 0.48 : 0;
          hinge.rotation.y += (targetRot - hinge.rotation.y) * Math.min(1, dt * 8);
        }
      }

      // 2. Ghế ngồi (bao gồm sit_block & interior_seat_block)
      if (!state.vehicle && !state.seat && SEAT_TYPES.has(t)) {
        const d = Math.hypot(refX - wx, refZ - wz);
        if (t === "sit_block" && state.seatCooldown <= 0 && d < 0.52 && Math.abs(refY - (wy + 0.22 * pose.ws.y)) < 0.65) {
          sitOnSeat(item);
          return;
        }
        if (d < closestSeatDist && Math.abs(refY - wy) < 1.6) {
          closestSeatDist = d;
          closestSeat = item;
        }
      }

      // 3. Phương tiện (tự lên khi chạm gần hoặc bấm nút Tương tác)
      if (!state.vehicle && state.vehicleCooldown <= 0 && VEHICLE_TYPES.has(t)) {
        const d = Math.hypot(refX - wx, refZ - wz);
        const autoDist = t === "motorbike" ? 1.05 : 1.35;
        if (d < autoDist && Math.abs(refY - wy) < 1.6) {
          enterVehicle(item);
          return;
        }
        if (d < closestVehDist && Math.abs(refY - wy) < 1.8) {
          closestVehDist = d;
          closestVeh = item;
        }
      }
    }

    if (closestSeat !== state.nearSeat || closestVeh !== state.nearVehicle) {
      state.nearSeat = closestSeat;
      state.nearVehicle = closestVeh;
      updateUIState();
    }
  }

  function startFallbackLoopIfNeeded() {
    if (global.RikaModules?.planner3d?.getState) return;
    if (state.fallbackRaf) cancelAnimationFrame(state.fallbackRaf);
    let last = performance.now();
    const step = () => {
      if (!state.playing) { state.fallbackRaf = 0; return; }
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;
      tick(dt);
      state.fallbackRaf = requestAnimationFrame(step);
    };
    state.fallbackRaf = requestAnimationFrame(step);
  }

  function enterPlayMode() {
    const p3d = getP3D();
    if (!p3d || !p3d.scene || !p3d.THREE) {
      showToast("Đang tải không gian 3D, hãy đợi xong lưới rồi bấm lại.");
      return;
    }

    if (p3d.mode2D && typeof global.RikaModules?.planner3d?.setMode2D === "function") {
      global.RikaModules.planner3d.setMode2D(false);
    }
    if (typeof global.RikaModules?.planner3d?.select === "function") {
      global.RikaModules.planner3d.select(null);
    }
    if (typeof global.RikaModules?.planner3d?.setPlayModeVisibility === "function") {
      global.RikaModules.planner3d.setPlayModeVisibility(true);
    }

    if (!state.savedCam) {
      state.savedCam = {
        pos: p3d.camera.position.clone(),
        target: p3d.orbit.target.clone(),
        camMode: p3d.camMode || "edit",
      };
    }

    if (state.charGroup) {
      p3d.scene.remove(state.charGroup);
      state.charGroup = null;
    }

    state.seat = null;
    state.nearSeat = null;
    state.nearVehicle = null;
    state.vehicle = null;
    state.vehicleSpeed = 0;
    state.vehicleVelY = 0;
    state.vehiclePitch = 0;
    state.planeThrottle = 0;
    state.vehicleCooldown = 0;
    state.seatCooldown = 0;

    state.charGroup = buildCharacterMesh();
    const spawn = findSafeSpawn();
    state.pos = { x: spawn.x, y: spawn.y, z: spawn.z };
    state.velY = 0;
    state.onGround = true;
    state.yaw = 0;
    state.walkPhase = 0;
    state.playing = true;

    if (state.charGroup) {
      state.charGroup.position.set(state.pos.x, state.pos.y, state.pos.z);
      p3d.scene.add(state.charGroup);
    }

    if (typeof global.RikaModules?.planner3d?.setCamMode === "function") {
      global.RikaModules.planner3d.setCamMode("rotate");
    }

    state.weaponIdx = 0;
    state.ammo = 0;
    state.aiming = false;
    initNpcs();
    initTraffic();
    syncCameraToCharacter(true);
    updateUIState();
    startFallbackLoopIfNeeded();
    showToast("Đã vào thành phố thế giới mở! Khám phá, trò chuyện NPC & thử Ngày/Đêm.");
  }

  function exitPlayMode() {
    if (!state.playing) return;
    const p3d = getP3D();
    state.playing = false;
    state.seat = null;
    state.nearSeat = null;
    state.nearVehicle = null;
    if (state.vehicle) {
      state.vehicle.rotation.x = 0;
      state.vehicle.rotation.z = 0;
      state.vehicle = null;
    }
    state.vehicleSpeed = 0;
    state.keys.clear();
    state.joy.active = false;
    state.joy.dx = 0;
    state.joy.dy = 0;
    state.planeJoy.active = false;
    state.planeJoy.dx = 0;
    state.planeJoy.dy = 0;

    closeNpcDialog();
    document.getElementById("c3dDayNightPanel")?.classList.add("hidden");
    state.weaponIdx = 0;
    state.aiming = false;
    state.aimTargetNpc = null;
    state.nearNpc = null;
    clearNpcs();
    if (typeof global.RikaModules?.planner3d?.toggleLeftCatalog === "function") {
      global.RikaModules.planner3d.toggleLeftCatalog(false);
    }
    if (typeof global.RikaModules?.planner3d?.setPlayModeVisibility === "function") {
      global.RikaModules.planner3d.setPlayModeVisibility(false);
    }
    if (state.fallbackRaf) {
      cancelAnimationFrame(state.fallbackRaf);
      state.fallbackRaf = 0;
    }
    if (p3d && state.charGroup) {
      p3d.scene.remove(state.charGroup);
      state.charGroup = null;
    }
    if (p3d && state.savedCam) {
      p3d.camera.position.copy(state.savedCam.pos);
      p3d.orbit.target.copy(state.savedCam.target);
      p3d.orbit.update();
      if (typeof global.RikaModules?.planner3d?.setCamMode === "function") {
        global.RikaModules.planner3d.setCamMode(state.savedCam.camMode || "edit");
      }
      state.savedCam = null;
    }
    updateUIState();
  }

  function syncCameraToCharacter(snapNow, dt = 0.016, shouldAutoCenter = false) {
    const p3d = getP3D();
    if (!p3d || !state.charGroup) return;
    const eyeH = 1.54 * state.scale;
    const lookY = state.pos.y + (state.viewMode === "1st" ? eyeH : 1.18 * state.scale);

    if (state.viewMode === "1st") {
      state.charGroup.visible = false;
      const dir = p3d.orbit.target.clone().sub(p3d.camera.position);
      dir.y = Math.max(-0.6, Math.min(0.6, dir.y));
      if (dir.lengthSq() < 0.0001) dir.set(0, 0, -1);
      dir.normalize().multiplyScalar(0.6);
      p3d.camera.position.set(state.pos.x, lookY, state.pos.z);
      p3d.orbit.target.set(state.pos.x + dir.x, lookY + dir.y, state.pos.z + dir.z);
      return;
    }

    state.charGroup.visible = true;

    // Chế độ camera lái xe chuyên biệt: bám theo tâm xe, quan sát rộng phía trước & 2 bên, không xuyên xe
    if (state.vehicle) {
      const v = state.vehicle;
      const vt = v.userData?.type;
      const isAir = AIR_TYPES.has(vt);
      const dist = vt === "motorbike" ? 4.8 : vt === "truck" ? 7.2 : isAir ? 8.0 : vt === "boat" ? 6.4 : 6.0;
      const height = vt === "motorbike" ? 2.05 : vt === "truck" ? 2.85 : isAir ? 2.75 : 2.35;
      const vYaw = v.rotation.y || 0;
      const lookAhead = Math.max(-0.5, Math.min(1.5, (state.vehicleSpeed || 0) * 0.11));
      const tx = v.position.x + Math.sin(vYaw) * lookAhead;
      const ty = v.position.y + (vt === "truck" ? 1.45 : isAir ? 1.35 : 1.15);
      const tz = v.position.z + Math.cos(vYaw) * lookAhead;

      if (snapNow) {
        p3d.orbit.target.set(tx, ty, tz);
        p3d.camera.position.set(
          tx - Math.sin(vYaw) * dist,
          ty + height,
          tz - Math.cos(vYaw) * dist
        );
        return;
      }

      const followK = 1 - Math.exp(-10.0 * dt);
      const prevTx = p3d.orbit.target.x;
      const prevTy = p3d.orbit.target.y;
      const prevTz = p3d.orbit.target.z;
      const nextTx = prevTx + (tx - prevTx) * followK;
      const nextTy = prevTy + (ty - prevTy) * followK;
      const nextTz = prevTz + (tz - prevTz) * followK;
      p3d.orbit.target.set(nextTx, nextTy, nextTz);
      p3d.camera.position.x += nextTx - prevTx;
      p3d.camera.position.y += nextTy - prevTy;
      p3d.camera.position.z += nextTz - prevTz;

      if (!state.camTouching && (performance.now() - state.lastCamTouchEnd >= 950)) {
        const desiredX = nextTx - Math.sin(vYaw) * dist;
        const desiredY = Math.max(v.position.y + 1.55, nextTy + height);
        const desiredZ = nextTz - Math.cos(vYaw) * dist;
        const camK = 1 - Math.exp(-5.2 * dt);
        p3d.camera.position.x += (desiredX - p3d.camera.position.x) * camK;
        p3d.camera.position.y += (desiredY - p3d.camera.position.y) * camK;
        p3d.camera.position.z += (desiredZ - p3d.camera.position.z) * camK;
      }

      const minCamY = Math.max(0.75, v.position.y + 0.9);
      if (p3d.camera.position.y < minCamY) {
        p3d.camera.position.y = minCamY;
      }
      return;
    }

    const targetFov = state.aiming ? 34 : 45;
    if (Math.abs(p3d.camera.fov - targetFov) > 0.2) {
      p3d.camera.fov += (targetFov - p3d.camera.fov) * Math.min(1, dt * 12);
      p3d.camera.updateProjectionMatrix();
    }

    // Chế độ camera đứng / đi bộ: giữ nguyên hành vi ổn định
    const dist = 4.8;
    const height = 2.15;
    if (snapNow) {
      p3d.orbit.target.set(state.pos.x, lookY, state.pos.z);
      p3d.camera.position.set(
        state.pos.x - Math.sin(state.yaw) * dist,
        lookY + height,
        state.pos.z - Math.cos(state.yaw) * dist
      );
    } else {
      const dx = state.pos.x - p3d.orbit.target.x;
      const dy = lookY - p3d.orbit.target.y;
      const dz = state.pos.z - p3d.orbit.target.z;
      p3d.orbit.target.set(state.pos.x, lookY, state.pos.z);
      p3d.camera.position.x += dx;
      p3d.camera.position.y += dy;
      p3d.camera.position.z += dz;
    }
  }

  function jump() {
    if (!state.playing) return;
    if (state.seat) { standUp(); return; }
    if (state.vehicle) { exitVehicle(true); return; }
    if (!state.onGround) return;
    state.velY = 6.5;
    state.onGround = false;
  }

  function interact() {
    state.interactAnimTimer = 0.28;
    if (!state.playing) return;
    if (state.vehicle) { exitVehicle(); return; }
    if (state.seat) { standUp(); return; }
    if (state.nearNpc) { openNpcDialog(state.nearNpc); return; }
    if (state.nearVehicle) { enterVehicle(state.nearVehicle); return; }
    if (state.nearSeat) { sitOnSeat(state.nearSeat); return; }
  }

  function toggleViewMode() {
    state.viewMode = state.viewMode === "3rd" ? "1st" : "3rd";
    const p3d = getP3D();
    if (p3d && state.viewMode === "3rd") {
      const back = p3d.camera.position.clone().sub(p3d.orbit.target);
      back.y = 0;
      if (back.lengthSq() < 0.01) back.set(0, 0, 1);
      back.normalize().multiplyScalar(4.4);
      p3d.camera.position.set(state.pos.x + back.x, state.pos.y + 3.1, state.pos.z + back.z);
    }
    syncCameraToCharacter(false);
    updateUIState();
  }

  function placeDriverInVehicle(v) {
    const p3d = getP3D();
    const attachedSeat = p3d?.items?.find((x) => x && x.userData?.parentId === v.userData?.id && SEAT_TYPES.has(x.userData?.type));
    if (attachedSeat) {
      syncCharacterToSeat(attachedSeat);
      state.charGroup.position.set(state.pos.x, state.pos.y, state.pos.z);
      state.charGroup.rotation.y = state.yaw;
      return;
    }

    const t = v.userData?.type;
    const sy = v.scale?.y || 1;
    const fwdX = Math.sin(v.rotation.y);
    const fwdZ = Math.cos(v.rotation.y);
    let seatY = 0.22 * sy;
    let seatFwd = -0.08;
    if (t === "motorbike") { seatY = 0.42 * sy; seatFwd = -0.18; }
    else if (t === "truck") { seatY = 0.40 * sy; seatFwd = 1.02; }
    else if (t === "airplane") { seatY = 0.56 * sy; seatFwd = 0.42; }
    else if (t === "helicopter") { seatY = 0.30 * sy; seatFwd = 0.32; }
    else if (t === "boat") { seatY = 0.24 * sy; seatFwd = 0.08; }

    state.pos.x = v.position.x + fwdX * seatFwd;
    state.pos.z = v.position.z + fwdZ * seatFwd;
    state.pos.y = v.position.y + seatY;
    state.yaw = v.rotation.y;
    state.charGroup.position.set(state.pos.x, state.pos.y, state.pos.z);
    state.charGroup.rotation.y = state.yaw;
  }

  function tickAirplane(dt) {
    const v = state.vehicle;
    const t = v.userData?.type;
    const thr = state.planeThrottle;
    const maxAirSpeed = t === "airplane" ? 22 : 14;
    const targetSpeed = thr * maxAirSpeed;
    state.vehicleSpeed += (targetSpeed - state.vehicleSpeed) * Math.min(1, dt * 1.8);

    const jx = state.planeJoy.dx + (state.keys.has("KeyD") || state.keys.has("ArrowRight") ? 1 : 0) - (state.keys.has("KeyA") || state.keys.has("ArrowLeft") ? 1 : 0);
    const jy = state.planeJoy.dy + (state.keys.has("KeyS") || state.keys.has("ArrowDown") ? 1 : 0) - (state.keys.has("KeyW") || state.keys.has("ArrowUp") ? 1 : 0);

    const steer = Math.max(-1, Math.min(1, jx));
    const pitchIn = Math.max(-1, Math.min(1, -jy)); // kéo xuống hoặc lên

    if (Math.abs(steer) > 0.08 && (state.vehicleSpeed > 1.0 || t === "helicopter")) {
      v.rotation.y -= steer * 1.65 * dt;
    }
    const targetRoll = -steer * 0.35 * Math.min(1, state.vehicleSpeed / 6);
    v.rotation.z += (targetRoll - v.rotation.z) * Math.min(1, dt * 5);

    const canLift = t === "helicopter" ? thr > 0.35 : state.vehicleSpeed > 4.5;
    if (canLift && Math.abs(pitchIn) > 0.08) {
      state.vehiclePitch = Math.max(-0.55, Math.min(0.55, state.vehiclePitch + pitchIn * 0.9 * dt));
    } else {
      state.vehiclePitch *= Math.pow(0.25, dt);
    }
    v.rotation.x = -state.vehiclePitch * 0.7;

    const fwdX = Math.sin(v.rotation.y);
    const fwdZ = Math.cos(v.rotation.y);
    const nextX = v.position.x + fwdX * state.vehicleSpeed * dt;
    const nextZ = v.position.z + fwdZ * state.vehicleSpeed * dt;

    const res = resolveMovement(nextX, nextZ, v.position.y, 1.35, 1.6, 0.4, new Set([v]));
    v.position.x = res.x;
    v.position.z = res.z;

    if (canLift) {
      const climb = Math.sin(state.vehiclePitch) * Math.max(6, state.vehicleSpeed) + (thr > 0.55 ? (thr - 0.55) * 4.5 : 0);
      v.position.y = Math.max(res.groundY, v.position.y + climb * dt);
      state.vehicleVelY = 0;
    } else {
      state.vehicleVelY -= 14.0 * dt;
      v.position.y += state.vehicleVelY * dt;
      if (v.position.y <= res.groundY) {
        v.position.y = res.groundY;
        state.vehicleVelY = 0;
      }
    }

    const rotor = v.getObjectByName("p3d_rotor");
    if (rotor) {
      const spin = (4 + thr * 28) * dt;
      if (t === "airplane") rotor.rotation.z += spin;
      else rotor.rotation.y += spin;
    }

    placeDriverInVehicle(v);
    applyR6Pose(dt, "drive", 0, steer);
    syncCameraToCharacter(false, dt, true);
  }

  function tickCar(dt) {
    const v = state.vehicle;
    const t = v.userData?.type;
    const joyFwdAmt = state.joy.dy < -0.12 ? -state.joy.dy : 0;
    const joyRevAmt = state.joy.dy > 0.12 ? state.joy.dy : 0;
    const gas = state.keys.has("KeyW") || state.keys.has("ArrowUp") || joyFwdAmt > 0;
    const brake = state.keys.has("KeyS") || state.keys.has("ArrowDown") || joyRevAmt > 0;
    const joySteer = Math.abs(state.joy.dx) > 0.08 ? -state.joy.dx : 0;
    const btnSteer = (state.keys.has("KeyA") || state.keys.has("ArrowLeft") ? 1 : 0) -
                     (state.keys.has("KeyD") || state.keys.has("ArrowRight") ? 1 : 0);
    const steer = Math.max(-1, Math.min(1, btnSteer || joySteer));

    const maxFwd = (t === "motorbike" ? 13.5 : t === "truck" ? 10.5 : 12.5) * (joyFwdAmt > 0 ? Math.max(0.35, joyFwdAmt) : 1);
    const maxRev = -5.0 * (joyRevAmt > 0 ? Math.max(0.35, joyRevAmt) : 1);
    const accel = 14.0;

    if (gas) state.vehicleSpeed = Math.min(maxFwd, state.vehicleSpeed + accel * dt);
    else if (brake) state.vehicleSpeed = Math.max(maxRev, state.vehicleSpeed - accel * dt);
    else state.vehicleSpeed *= Math.pow(0.08, dt);

    if (Math.abs(state.vehicleSpeed) < 0.04 && !gas && !brake && joyFwdAmt === 0 && joyRevAmt === 0) state.vehicleSpeed = 0;

    state.steerInput = steer;
    if (Math.abs(steer) > 0.05 && Math.abs(state.vehicleSpeed) > 0.15) {
      const reverseFlip = state.vehicleSpeed < -0.1 ? -1 : 1;
      v.rotation.y += steer * 2.25 * dt * reverseFlip;
    }

    const speedRatio = Math.min(1, Math.abs(state.vehicleSpeed) / 10);
    const targetRoll = (t === "motorbike" ? 0.22 : 0.055) * steer * speedRatio;
    const targetPitch = (gas ? -0.025 : brake ? 0.03 : 0);
    const tiltK = 1 - Math.exp(-8 * dt);
    v.rotation.z += (targetRoll - v.rotation.z) * tiltK;
    v.rotation.x += (targetPitch - v.rotation.x) * tiltK;

    const fwdX = Math.sin(v.rotation.y);
    const fwdZ = Math.cos(v.rotation.y);
    const nextX = v.position.x + fwdX * state.vehicleSpeed * dt;
    const nextZ = v.position.z + fwdZ * state.vehicleSpeed * dt;

    const rad = t === "motorbike" ? 0.55 : t === "truck" ? 1.15 : 0.95;
    const res = resolveMovement(nextX, nextZ, v.position.y, rad, 1.4, 0.45, new Set([v]));
    if (Math.hypot(res.x - nextX, res.z - nextZ) > 0.08) {
      state.vehicleSpeed *= 0.45;
    }
    v.position.x = res.x;
    v.position.z = res.z;

    state.vehicleVelY -= 16.5 * dt;
    v.position.y += state.vehicleVelY * dt;
    if (v.position.y <= res.groundY) {
      v.position.y = res.groundY;
      state.vehicleVelY = 0;
    }

    // Đồng bộ quay bánh xe theo tốc độ
    const wheelSpin = state.vehicleSpeed * dt * 2.4;
    v.traverse((ch) => {
      if (ch.name === "p3d_wheel_front" || ch.name === "p3d_wheel_rear") {
        ch.rotation.x += wheelSpin;
      }
    });

    placeDriverInVehicle(v);
    applyR6Pose(dt, "drive", 0, steer);
    syncCameraToCharacter(false, dt, true);
  }

  function tick(dt) {
    const p3d = getP3D();
    if (!state.playing || !p3d || !state.charGroup) return;

    if (state.vehicleCooldown > 0) state.vehicleCooldown = Math.max(0, state.vehicleCooldown - dt);
    if (state.seatCooldown > 0) state.seatCooldown = Math.max(0, state.seatCooldown - dt);

    if (state.interactAnimTimer > 0) state.interactAnimTimer = Math.max(0, state.interactAnimTimer - dt);
    updateDoorsAndInteractions(dt);
    tickNpcs(dt);
    tickTraffic(dt);
    tickWeaponAndProjectiles(dt);
    drawMinimap();
    tickRandomEvents(dt);
    const dn = global.RikaModules?.planner3d?.getDayNight?.();
    const timeEl = document.getElementById("c3dTimeLabel");
    if (dn && timeEl) {
      const hh = Math.floor(dn.hour);
      const mm = Math.floor((dn.hour - hh) * 60);
      timeEl.textContent = `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
    }

    if (state.vehicle) {
      if (AIR_TYPES.has(state.vehicle.userData?.type)) tickAirplane(dt);
      else tickCar(dt);
      return;
    }

    let ix = state.joy.dx;
    let iy = state.joy.dy;
    if (state.keys.has("KeyW") || state.keys.has("ArrowUp")) iy -= 1;
    if (state.keys.has("KeyS") || state.keys.has("ArrowDown")) iy += 1;
    if (state.keys.has("KeyA") || state.keys.has("ArrowLeft")) ix -= 1;
    if (state.keys.has("KeyD") || state.keys.has("ArrowRight")) ix += 1;

    const mag = Math.hypot(ix, iy);
    const isMoving = mag > 0.08;

    if (state.seat) {
      if (isMoving && state.seat.userData?.type !== "interior_seat_block") {
        standUp();
      } else {
        syncCharacterToSeat(state.seat);
        state.charGroup.position.set(state.pos.x, state.pos.y, state.pos.z);
        state.charGroup.rotation.y = state.yaw;
        applyR6Pose(dt, "sit");
        syncCameraToCharacter(false);
        return;
      }
    }

    const isSprinting = state.sprint || state.keys.has("ShiftLeft") || state.keys.has("ShiftRight");
    const maxSpeed = (isSprinting ? 6.8 : 3.9) * Math.min(1.25, Math.max(0.85, state.scale));

    let targetVelX = 0;
    let targetVelZ = 0;

    if (isMoving) {
      const nx = ix / Math.max(1, mag);
      const ny = iy / Math.max(1, mag);
      const camFwd = new p3d.THREE.Vector3();
      p3d.camera.getWorldDirection(camFwd);
      camFwd.y = 0;
      if (camFwd.lengthSq() < 0.0001) camFwd.set(0, 0, -1);
      camFwd.normalize();
      const camRight = new p3d.THREE.Vector3().crossVectors(camFwd, new p3d.THREE.Vector3(0, 1, 0)).normalize();

      const moveX = camRight.x * nx - camFwd.x * ny;
      const moveZ = camRight.z * nx - camFwd.z * ny;
      const inputMag = Math.min(1, mag);
      targetVelX = moveX * maxSpeed * inputMag;
      targetVelZ = moveZ * maxSpeed * inputMag;

      const targetYaw = Math.atan2(moveX, moveZ);
      let diff = targetYaw - state.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      const yawK = 1 - Math.exp(-15 * dt);
      state.yaw += diff * yawK;
    }

    const velRate = isMoving ? (state.onGround ? 14 : 7) : (state.onGround ? 12 : 4);
    const velK = 1 - Math.exp(-velRate * dt);
    state.moveVelX += (targetVelX - state.moveVelX) * velK;
    state.moveVelZ += (targetVelZ - state.moveVelZ) * velK;
    if (!isMoving && Math.hypot(state.moveVelX, state.moveVelZ) < 0.04) {
      state.moveVelX = 0;
      state.moveVelZ = 0;
    }

    const nextX = state.pos.x + state.moveVelX * dt;
    const nextZ = state.pos.z + state.moveVelZ * dt;

    const radius = 0.28 * state.scale;
    const height = 1.72 * state.scale;
    const res = resolveMovement(nextX, nextZ, state.pos.y, radius, height, 0.58 * state.scale, null);
    state.pos.x = res.x;
    state.pos.z = res.z;

    const prevOnGround = state.onGround;
    state.velY -= 16.5 * dt;
    state.pos.y += state.velY * dt;
    if (state.pos.y <= res.groundY) {
      if (!prevOnGround && state.velY < -3.0) {
        state.landTimer = 0.18;
      }
      state.pos.y = res.groundY;
      state.velY = 0;
      state.onGround = true;
    } else {
      state.onGround = false;
    }
    if (state.landTimer > 0) state.landTimer = Math.max(0, state.landTimer - dt);

    state.charGroup.position.set(state.pos.x, state.pos.y, state.pos.z);
    state.charGroup.rotation.y = state.yaw;

    const horizSpeed = Math.hypot(state.moveVelX, state.moveVelZ);
    state.idlePhase += dt;
    let animMode = "idle";
    if (!state.onGround) {
      animMode = state.velY > 0.4 ? "jump" : "fall";
    } else if (state.landTimer > 0 && horizSpeed < 1.2) {
      animMode = "land";
    } else if (horizSpeed > 0.25) {
      const spdFactor = Math.min(1.5, horizSpeed / 3.9);
      state.walkPhase += dt * (isSprinting ? 13.5 : 9.5) * Math.max(0.7, spdFactor * 0.85);
      animMode = isSprinting && horizSpeed > 4.6 ? "run" : "walk";
    }
    applyR6Pose(dt, animMode, state.walkPhase, 0);

    syncCameraToCharacter(false, dt, isMoving);
  }

  function updateUIState() {
    const playBtn = document.getElementById("c3dPlayBtn");
    const hud = document.getElementById("c3dHud");
    const setup = document.getElementById("c3dSetupCard");
    const viewBtn = document.getElementById("c3dViewToggle");
    const sprintBtn = document.getElementById("c3dSprintBtn");
    const labelEl = document.getElementById("c3dHudName");
    const spawnBtn = document.getElementById("c3dSpawnBtn");
    const joyBase = document.getElementById("c3dJoyBase");
    const touchActs = document.getElementById("c3dTouchActs");
    const carPad = document.getElementById("c3dCarPad");
    const planeHud = document.getElementById("c3dPlaneHud");
    const exitVehBtn = document.getElementById("c3dExitVehBtn");
    const sitBtn = document.getElementById("c3dSitBtn");
    const intBtn = document.getElementById("c3dInteractBtn");

    if (playBtn) {
      playBtn.classList.toggle("is-playing", state.playing);
      playBtn.textContent = state.playing ? "■ Dừng" : "▶ Chơi";
    }
    if (hud) hud.classList.toggle("hidden", !state.playing);
    if (setup && state.playing) setup.classList.add("hidden");
    if (spawnBtn) spawnBtn.textContent = state.playing ? "Cập nhật nhân vật" : "▶ Vào map chơi ngay";
    if (viewBtn) viewBtn.textContent = state.viewMode === "3rd" ? "3P" : "1P";
    if (sprintBtn) sprintBtn.classList.toggle("is-on", state.sprint);

    const driving = !!state.vehicle;
    const isAir = driving && AIR_TYPES.has(state.vehicle?.userData?.type);
    const isCar = driving && !isAir;

    // Walk & Car both show the left circular Joystick + right Jump button; Airplane has its own dedicated HUD
    if (joyBase) joyBase.classList.toggle("hidden", isAir);
    if (touchActs) touchActs.classList.toggle("hidden", isAir);
    if (sprintBtn) sprintBtn.classList.toggle("hidden", driving);
    if (carPad) carPad.classList.add("hidden");
    if (planeHud) planeHud.classList.toggle("hidden", !isAir);
    if (exitVehBtn) {
      exitVehBtn.classList.toggle("hidden", !isAir);
      exitVehBtn.textContent = "Thoát máy bay";
    }

    if (sitBtn) {
      const showSit = !driving && (!!state.seat || !!state.nearSeat);
      sitBtn.classList.toggle("hidden", !showSit);
      sitBtn.textContent = state.seat ? "Đứng" : "Ngồi";
    }
    if (intBtn) {
      const showInt = !driving && (!!state.nearNpc || !!state.nearVehicle || !!state.nearSeat || !!state.seat);
      intBtn.classList.toggle("hidden", !showInt);
      intBtn.textContent = state.nearNpc ? "Nói" : "Dùng";
    }
    const w = WEAPONS[state.weaponIdx];
    const hasGun = !driving && w && w.id !== "none";
    document.getElementById("c3dCrosshair")?.classList.toggle("hidden", !hasGun);
    document.getElementById("c3dFireBtn")?.classList.toggle("hidden", !hasGun);
    const aimBtn = document.getElementById("c3dAimBtn");
    if (aimBtn) {
      aimBtn.classList.toggle("hidden", !hasGun);
      aimBtn.classList.toggle("is-on", state.aiming);
    }
    document.getElementById("c3dReloadBtn")?.classList.toggle("hidden", !hasGun);
    const wBtn = document.getElementById("c3dWeaponBarBtn");
    if (wBtn) {
      wBtn.classList.toggle("is-on", state.weaponIdx > 0);
      wBtn.textContent = state.weaponIdx === 0 ? "Vũ khí" : (state.reloading ? "Đang nạp..." : `${w.name.split(" ")[1] || w.name} (${state.ammo}/${w.maxAmmo})`);
    }

    if (labelEl) {
      const p = C3D_PRESETS.find((it) => it.id === state.preset);
      labelEl.textContent = isAir ? "Đang lái máy bay" : isCar ? "Đang lái xe" : state.seat ? "Đang ngồi" : (p ? p.name : "Nhân vật 3D");
    }
  }

  function bindJoystickEl(baseEl, knobEl, targetJoy, modal) {
    if (!baseEl || !knobEl) return;
    const maxR = 30;
    const toLocalDelta = (sx, sy) => {
      const card = modal.querySelector(".modal-planner3d");
      if (card && typeof DOMMatrix !== "undefined") {
        const tf = getComputedStyle(card).transform;
        if (tf && tf !== "none") {
          const m = new DOMMatrix(tf);
          const det = m.a * m.d - m.b * m.c;
          if (Math.abs(det) > 0.001) return { dx: (m.d * sx - m.c * sy) / det, dy: (-m.b * sx + m.a * sy) / det };
        }
      }
      if (global.RikaModules?.planner3d?.isCssRotated?.()) return { dx: sy, dy: -sx };
      return { dx: sx, dy: sy };
    };
    const update = (clientX, clientY) => {
      const rect = baseEl.getBoundingClientRect();
      let { dx, dy } = toLocalDelta(clientX - (rect.left + rect.width / 2), clientY - (rect.top + rect.height / 2));
      const dist = Math.hypot(dx, dy);
      if (dist > maxR) { dx = (dx / dist) * maxR; dy = (dy / dist) * maxR; }
      knobEl.style.transform = `translate(${dx}px, ${dy}px)`;
      targetJoy.dx = dx / maxR;
      targetJoy.dy = dy / maxR;
    };
    const reset = () => {
      targetJoy.active = false;
      targetJoy.pointerId = null;
      targetJoy.dx = 0;
      targetJoy.dy = 0;
      knobEl.style.transform = "translate(0px, 0px)";
    };
    baseEl.addEventListener("touchstart", (e) => { e.preventDefault(); e.stopPropagation(); }, { passive: false });
    baseEl.addEventListener("touchmove", (e) => { e.preventDefault(); e.stopPropagation(); }, { passive: false });
    baseEl.addEventListener("pointerdown", (e) => {
      e.preventDefault(); e.stopPropagation();
      targetJoy.active = true;
      targetJoy.pointerId = e.pointerId;
      try { baseEl.setPointerCapture(e.pointerId); } catch {}
      update(e.clientX, e.clientY);
    });
    baseEl.addEventListener("pointermove", (e) => {
      if (!targetJoy.active || e.pointerId !== targetJoy.pointerId) return;
      e.preventDefault(); e.stopPropagation();
      update(e.clientX, e.clientY);
    });
    baseEl.addEventListener("pointerup", reset);
    baseEl.addEventListener("pointercancel", reset);
  }

  function injectUI() {
    const modal = document.getElementById("planner3dModal");
    if (!modal || state.uiInjected) return;
    const topActions = modal.querySelector(".p3d-top-actions");
    const viewport = document.getElementById("p3dViewport");
    if (!topActions || !viewport) return;

    injectStyles();
    state.uiInjected = true;

    const closeBtn = topActions.querySelector('[data-close="planner3dModal"]');
    const playBtn = document.createElement("button");
    playBtn.id = "c3dPlayBtn";
    playBtn.type = "button";
    playBtn.className = "p3d-chip-btn c3d-play-btn";
    playBtn.textContent = "▶ Chơi";

    const avatarBtn = document.createElement("button");
    avatarBtn.id = "c3dToggleBtn";
    avatarBtn.type = "button";
    avatarBtn.className = "p3d-chip-btn";
    avatarBtn.textContent = "Nhân vật";

    topActions.insertBefore(playBtn, closeBtn || null);
    topActions.insertBefore(avatarBtn, closeBtn || null);

    const setup = document.createElement("div");
    setup.id = "c3dSetupCard";
    setup.className = "c3d-setup-card hidden";
    setup.innerHTML = `
      <div class="c3d-setup-head"><strong>Tạo nhân vật 3D</strong><button id="c3dSetupClose" class="c3d-close-x" type="button">×</button></div>
      <div class="c3d-preset-grid" id="c3dPresetGrid">${C3D_PRESETS.map((p) => `<button type="button" class="c3d-preset-btn${p.id === state.preset ? " is-on" : ""}" data-preset="${p.id}">${p.name}</button>`).join("")}</div>
      <div class="c3d-colors-3">
        <label class="c3d-color-box">Áo<input id="c3dShirtIn" type="color" value="${state.shirt}"></label>
        <label class="c3d-color-box">Quần<input id="c3dPantsIn" type="color" value="${state.pants}"></label>
        <label class="c3d-color-box">Da<input id="c3dSkinIn" type="color" value="${state.skin}"></label>
      </div>
      <div class="c3d-acc-row" id="c3dAccRow">${ACCESSORIES.map((a) => `<button type="button" class="c3d-acc-btn${a.id === state.acc ? " is-on" : ""}" data-acc="${a.id}">${a.name}</button>`).join("")}</div>
      <div class="c3d-row"><span>Cỡ</span><input id="c3dScaleInput" type="range" min="0.7" max="1.5" step="0.05" value="${state.scale}"><div class="c3d-seg" id="c3dViewSeg"><button type="button" data-view="3rd" class="is-on">3P</button><button type="button" data-view="1st">1P</button></div></div>
      <button id="c3dSpawnBtn" class="c3d-spawn-btn" type="button">▶ Vào map chơi ngay</button>
    `;
    viewport.appendChild(setup);

    const hud = document.createElement("div");
    hud.id = "c3dHud";
    hud.className = "c3d-hud hidden";
    hud.innerHTML = `
      <div id="c3dCrosshair" class="c3d-crosshair hidden"></div>
      <div id="c3dDmgFloats" style="position:absolute;inset:0;pointer-events:none;overflow:hidden;"></div>
      <div id="c3dAimTargetHud" class="c3d-aim-hp hidden">
        <div class="c3d-aim-hp-head"><span id="c3dAimNpcName">NPC</span><span id="c3dAimNpcHpText">100/100</span></div>
        <div class="c3d-aim-hp-track"><div id="c3dAimNpcHpFill" class="c3d-aim-hp-fill" style="width:100%"></div></div>
      </div>

      <div id="c3dTopBar" class="c3d-top-bar">
        <div class="c3d-tb-left">
          <span class="c3d-bb-meta"><strong id="c3dHudName">Cơ bản</strong> • <span id="c3dTimeLabel">10:30</span></span>
          <span class="c3d-coin-pill">🪙 <span id="c3dCoinVal">${state.coins}</span></span>
        </div>
        <div class="c3d-tb-scroll">
          <button id="c3dSpawnBlockBtn" class="c3d-bb-btn" type="button">Gọi khối</button>
          <button id="c3dDayNightBtn" class="c3d-bb-btn" type="button">Ngày / Đêm</button>
          <button id="c3dWeaponBarBtn" class="c3d-bb-btn" type="button">Xung</button>
          <button id="c3dExitVehBtn" class="c3d-bb-btn is-on hidden" type="button">Xuống xe</button>
          <button id="c3dViewToggle" class="c3d-bb-btn" type="button">3P</button>
          <button id="c3dCustomizeBtn" class="c3d-bb-btn c3d-tb-collapsible" type="button">Sửa</button>
          <button id="c3dRespawnBtn" class="c3d-bb-btn c3d-tb-collapsible" type="button">Hồi sinh</button>
          <button id="c3dWorldBtn" class="c3d-bb-btn c3d-tb-collapsible" type="button">Nhiệm vụ</button>
          <button id="c3dSaveWorldBtn" class="c3d-bb-btn c3d-tb-collapsible" type="button">Lưu</button>
        </div>
        <div class="c3d-tb-right">
          <button id="c3dMoreBtn" class="c3d-bb-btn c3d-more-btn" type="button" aria-label="Menu thêm">⋯</button>
          <button id="c3dExitBtn" class="c3d-bb-btn is-warn" type="button">Thoát</button>
        </div>
      </div>

      <div id="c3dMoreMenu" class="c3d-more-menu hidden">
        <button id="c3dMoreCustomize" class="c3d-bb-btn" type="button">Sửa nhân vật</button>
        <button id="c3dMoreRespawn" class="c3d-bb-btn" type="button">Hồi sinh</button>
        <button id="c3dMoreWorld" class="c3d-bb-btn" type="button">Nhiệm vụ &amp; Shop</button>
        <button id="c3dMoreSave" class="c3d-bb-btn is-on" type="button">Lưu thế giới</button>
      </div>

      <div id="c3dEventBanner" class="c3d-event-banner hidden"></div>

      <div id="c3dDayNightPanel" class="c3d-dn-panel hidden">
        <div class="c3d-dn-head"><span>Ngày / Đêm &amp; Thời tiết</span><button id="c3dDnClose" class="c3d-close-x" type="button">×</button></div>
        <div class="c3d-dn-grid">
          <button type="button" class="c3d-dn-btn" data-dnhour="6.2">Bình minh</button>
          <button type="button" class="c3d-dn-btn" data-dnhour="11.0">Ban ngày</button>
          <button type="button" class="c3d-dn-btn" data-dnhour="17.8">Hoàng hôn</button>
          <button type="button" class="c3d-dn-btn" data-dnhour="22.5">Ban đêm</button>
        </div>
        <div class="c3d-dn-row">
          <button id="c3dDnAutoBtn" type="button" class="c3d-dn-btn is-on" style="flex:1;">Chu kỳ: Bật</button>
          <button id="c3dDnSpeedBtn" type="button" class="c3d-dn-btn" style="flex:1;">Tốc độ: 1x</button>
          <button id="c3dDnLockBtn" type="button" class="c3d-dn-btn" style="flex:1;">Giữ giờ</button>
        </div>
        <div class="c3d-dn-sub">Thời tiết thành phố</div>
        <div class="c3d-dn-grid">
          <button type="button" class="c3d-dn-btn is-on" data-weather="sunny">Nắng</button>
          <button type="button" class="c3d-dn-btn" data-weather="cloudy">Mây</button>
          <button type="button" class="c3d-dn-btn" data-weather="rain">Mưa</button>
          <button type="button" class="c3d-dn-btn" data-weather="fog">Sương mù</button>
        </div>
        <div class="c3d-dn-row">
          <button id="c3dRainAudioBtn" type="button" class="c3d-dn-btn" style="flex:1;">Âm thanh mưa: Tắt</button>
        </div>
      </div>

      <div id="c3dWorldDrawer" class="c3d-world-drawer hidden">
        <div class="c3d-dn-head"><span>Thế giới &amp; Nhiệm vụ</span><button id="c3dWorldClose" class="c3d-close-x" type="button">×</button></div>
        <div class="c3d-drawer-tabs">
          <button type="button" class="c3d-dn-btn is-on" data-wtab="quests">Nhiệm vụ</button>
          <button type="button" class="c3d-dn-btn" data-wtab="shop">Cửa hàng</button>
          <button type="button" class="c3d-dn-btn" data-wtab="world">Lưu / Tải</button>
        </div>
        <div id="c3dWorldDrawerBody" class="c3d-drawer-list"></div>
      </div>

      <div id="c3dNpcDialog" class="c3d-npc-dialog hidden">
        <div class="c3d-npc-dlg-head">
          <div>
            <span id="c3dNpcDlgName" class="c3d-npc-dlg-name">NPC</span>
            <span id="c3dNpcDlgRole" class="c3d-npc-dlg-role">Cư dân</span>
            <span id="c3dNpcDlgMem" class="c3d-npc-dlg-mem"></span>
          </div>
          <button id="c3dNpcDlgClose" class="c3d-close-x" type="button">×</button>
        </div>
        <div id="c3dNpcDlgText" class="c3d-npc-dlg-text">Xin chào!</div>
        <div class="c3d-npc-choices">
          <button type="button" class="c3d-npc-choice" data-npctopic="ask_way">Hỏi đường</button>
          <button type="button" class="c3d-npc-choice" data-npctopic="ask_city">Hỏi về thành phố</button>
          <button type="button" class="c3d-npc-choice" data-npctopic="chat">Trò chuyện</button>
          <button type="button" class="c3d-npc-choice" data-npctopic="bye">Tạm biệt</button>
        </div>
      </div>

      <div id="c3dJoyBase" class="c3d-joy-base"><div id="c3dJoyKnob" class="c3d-joy-knob"></div></div>
      <div id="c3dTouchActs" class="c3d-touch-acts">
        <button id="c3dReloadBtn" class="c3d-act-circle reload hidden" type="button">Nạp</button>
        <button id="c3dAimBtn" class="c3d-act-circle aim hidden" type="button">Ngắm</button>
        <button id="c3dFireBtn" class="c3d-act-circle fire hidden" type="button">Bắn</button>
        <button id="c3dInteractBtn" class="c3d-act-circle interact hidden" type="button">Dùng</button>
        <button id="c3dSitBtn" class="c3d-act-circle sit hidden" type="button">Ngồi</button>
        <button id="c3dSprintBtn" class="c3d-act-circle" type="button">Chạy</button>
        <button id="c3dJumpBtn" class="c3d-act-circle jump" type="button">Nhảy</button>
      </div>

      <div id="c3dCarPad" class="c3d-car-pad hidden">
        <div class="c3d-car-right">
          <div class="c3d-car-row">
            <button id="c3dCarLeft" class="c3d-car-btn" type="button">◀</button>
            <button id="c3dCarRight" class="c3d-car-btn" type="button">▶</button>
          </div>
          <div class="c3d-car-row">
            <button id="c3dCarBrake" class="c3d-car-btn brake" type="button">Phanh</button>
            <button id="c3dCarGas" class="c3d-car-btn gas" type="button">Ga ▲</button>
          </div>
        </div>
      </div>
      <div id="c3dPlaneHud" class="c3d-plane-hud hidden">
        <div id="c3dPlaneJoyBase" class="c3d-joy-base"><div id="c3dPlaneJoyKnob" class="c3d-joy-knob"></div></div>
        <div class="c3d-plane-right">
          <div class="c3d-plane-btns">
            <button id="c3dTakeoffBtn" class="c3d-plane-btn" type="button">Cất cánh</button>
            <button id="c3dLandBtn" class="c3d-plane-btn land" type="button">Hạ cánh</button>
          </div>
          <div class="c3d-throttle-box">
            <span>GA</span>
            <input id="c3dThrottleSlider" class="c3d-throttle-slider" type="range" min="0" max="100" value="0">
            <span id="c3dThrottleVal">0%</span>
          </div>
        </div>
      </div>
    `;
    viewport.appendChild(hud);

    playBtn.addEventListener("click", () => { if (state.playing) exitPlayMode(); else enterPlayMode(); });
    avatarBtn.addEventListener("click", () => setup.classList.toggle("hidden"));
    document.getElementById("c3dSetupClose")?.addEventListener("click", () => setup.classList.add("hidden"));
    document.getElementById("c3dSpawnBtn")?.addEventListener("click", () => {
      if (state.playing) { rebuildCharacterLive(); setup.classList.add("hidden"); }
      else enterPlayMode();
    });
    document.getElementById("c3dExitBtn")?.addEventListener("click", exitPlayMode);
    document.getElementById("c3dExitVehBtn")?.addEventListener("click", exitVehicle);
    document.getElementById("c3dViewToggle")?.addEventListener("click", toggleViewMode);
    document.getElementById("c3dCustomizeBtn")?.addEventListener("click", () => setup.classList.toggle("hidden"));
    const doRespawn = () => {
      if (state.vehicle) exitVehicle();
      if (state.seat) standUp();
      const s = findSafeSpawn();
      state.pos = { x: s.x, y: s.y, z: s.z };
      state.velY = 0;
      syncCameraToCharacter(true);
    };
    document.getElementById("c3dRespawnBtn")?.addEventListener("click", doRespawn);

    // Responsive More Menu & World Drawer
    document.getElementById("c3dMoreBtn")?.addEventListener("click", () => {
      document.getElementById("c3dMoreMenu")?.classList.toggle("hidden");
    });
    document.getElementById("c3dMoreCustomize")?.addEventListener("click", () => {
      document.getElementById("c3dMoreMenu")?.classList.add("hidden");
      setup.classList.toggle("hidden");
    });
    document.getElementById("c3dMoreRespawn")?.addEventListener("click", () => {
      document.getElementById("c3dMoreMenu")?.classList.add("hidden");
      doRespawn();
    });
    const toggleWorldDrawer = () => {
      const dr = document.getElementById("c3dWorldDrawer");
      if (!dr) return;
      dr.classList.toggle("hidden");
      if (!dr.classList.contains("hidden")) renderWorldDrawer("quests");
    };
    document.getElementById("c3dWorldBtn")?.addEventListener("click", toggleWorldDrawer);
    document.getElementById("c3dMoreWorld")?.addEventListener("click", () => {
      document.getElementById("c3dMoreMenu")?.classList.add("hidden");
      toggleWorldDrawer();
    });
    document.getElementById("c3dWorldClose")?.addEventListener("click", () => {
      document.getElementById("c3dWorldDrawer")?.classList.add("hidden");
    });
    document.querySelectorAll("#c3dWorldDrawer [data-wtab]").forEach((b) => {
      b.addEventListener("click", () => renderWorldDrawer(b.dataset.wtab));
    });
    document.getElementById("c3dSaveWorldBtn")?.addEventListener("click", saveGameplayWorld);
    document.getElementById("c3dMoreSave")?.addEventListener("click", () => {
      document.getElementById("c3dMoreMenu")?.classList.add("hidden");
      saveGameplayWorld();
    });


    setup.querySelectorAll(".c3d-preset-btn").forEach((b) => {
      b.addEventListener("click", () => {
        state.preset = b.dataset.preset;
        const p = C3D_PRESETS.find((it) => it.id === state.preset);
        if (p) {
          state.shirt = p.shirt; state.pants = p.pants; state.skin = p.skin; state.acc = p.acc;
          document.getElementById("c3dShirtIn").value = p.shirt;
          document.getElementById("c3dPantsIn").value = p.pants;
          document.getElementById("c3dSkinIn").value = p.skin;
          setup.querySelectorAll(".c3d-acc-btn").forEach((x) => x.classList.toggle("is-on", x.dataset.acc === p.acc));
        }
        setup.querySelectorAll(".c3d-preset-btn").forEach((x) => x.classList.toggle("is-on", x === b));
        rebuildCharacterLive(); updateUIState();
      });
    });
    setup.querySelectorAll(".c3d-acc-btn").forEach((b) => {
      b.addEventListener("click", () => {
        state.acc = b.dataset.acc;
        setup.querySelectorAll(".c3d-acc-btn").forEach((x) => x.classList.toggle("is-on", x === b));
        rebuildCharacterLive();
      });
    });
    document.getElementById("c3dShirtIn")?.addEventListener("input", (e) => { state.shirt = e.target.value; rebuildCharacterLive(); });
    document.getElementById("c3dPantsIn")?.addEventListener("input", (e) => { state.pants = e.target.value; rebuildCharacterLive(); });
    document.getElementById("c3dSkinIn")?.addEventListener("input", (e) => { state.skin = e.target.value; rebuildCharacterLive(); });
    document.getElementById("c3dScaleInput")?.addEventListener("input", (e) => { state.scale = parseFloat(e.target.value) || 1; rebuildCharacterLive(); });
    document.getElementById("c3dViewSeg")?.querySelectorAll("button").forEach((b) => {
      b.addEventListener("click", () => {
        state.viewMode = b.dataset.view;
        document.getElementById("c3dViewSeg").querySelectorAll("button").forEach((x) => x.classList.toggle("is-on", x === b));
        if (state.playing) syncCameraToCharacter(false);
        updateUIState();
      });
    });

    const bindTap = (id, fn) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener("touchstart", (e) => e.stopPropagation(), { passive: true });
      el.addEventListener("pointerdown", (e) => { e.preventDefault(); e.stopPropagation(); fn(); });
    };
    bindTap("c3dJumpBtn", jump);
    bindTap("c3dSprintBtn", () => { state.sprint = !state.sprint; updateUIState(); });
    bindTap("c3dSitBtn", () => { if (state.seat) standUp(); else if (state.nearSeat) sitOnSeat(state.nearSeat); });
    bindTap("c3dInteractBtn", interact);
    bindTap("c3dFireBtn", fireWeapon);
    bindTap("c3dAimBtn", toggleAim);
    bindTap("c3dReloadBtn", reloadWeapon);

    document.getElementById("c3dWeaponBarBtn")?.addEventListener("click", cycleWeapon);
    document.getElementById("c3dSpawnBlockBtn")?.addEventListener("click", () => {
      const open = global.RikaModules?.planner3d?.toggleLeftCatalog?.();
      document.getElementById("c3dSpawnBlockBtn")?.classList.toggle("is-on", !!open);
    });
    document.getElementById("c3dDayNightBtn")?.addEventListener("click", () => {
      document.getElementById("c3dDayNightPanel")?.classList.toggle("hidden");
    });
    document.getElementById("c3dDnClose")?.addEventListener("click", () => {
      document.getElementById("c3dDayNightPanel")?.classList.add("hidden");
    });
    document.querySelectorAll("#c3dDayNightPanel [data-dnhour]").forEach((b) => {
      b.addEventListener("click", () => {
        const h = parseFloat(b.dataset.dnhour);
        global.RikaModules?.planner3d?.setDayNight?.({ hour: h });
      });
    });
    document.getElementById("c3dDnAutoBtn")?.addEventListener("click", (e) => {
      const dn = global.RikaModules?.planner3d?.getDayNight?.();
      if (!dn) return;
      const next = !dn.enabled;
      global.RikaModules?.planner3d?.setDayNight?.({ enabled: next });
      e.currentTarget.textContent = next ? "Chu kỳ: Bật" : "Chu kỳ: Tắt";
      e.currentTarget.classList.toggle("is-on", next);
    });
    document.getElementById("c3dDnSpeedBtn")?.addEventListener("click", (e) => {
      const dn = global.RikaModules?.planner3d?.getDayNight?.();
      if (!dn) return;
      const speeds = [1, 3, 6];
      const next = speeds[(speeds.indexOf(dn.speed) + 1) % speeds.length];
      global.RikaModules?.planner3d?.setDayNight?.({ speed: next });
      e.currentTarget.textContent = `Tốc độ: ${next}x`;
    });
    document.getElementById("c3dDnLockBtn")?.addEventListener("click", (e) => {
      const dn = global.RikaModules?.planner3d?.getDayNight?.();
      if (!dn) return;
      const next = !dn.locked;
      global.RikaModules?.planner3d?.setDayNight?.({ locked: next });
      e.currentTarget.classList.toggle("is-on", next);
    });

    document.querySelectorAll("#c3dDayNightPanel [data-weather]").forEach((b) => {
      b.addEventListener("click", () => {
        const mode = b.dataset.weather;
        global.RikaModules?.planner3d?.setWeather?.(mode);
        document.querySelectorAll("#c3dDayNightPanel [data-weather]").forEach((x) => x.classList.toggle("is-on", x === b));
      });
    });
    document.getElementById("c3dRainAudioBtn")?.addEventListener("click", (e) => {
      const w = global.RikaModules?.planner3d?.getWeather?.();
      const next = !(w && w.rainAudio);
      global.RikaModules?.planner3d?.setWeather?.(null, next);
      e.currentTarget.textContent = next ? "Âm thanh mưa: Bật" : "Âm thanh mưa: Tắt";
      e.currentTarget.classList.toggle("is-on", next);
    });

    document.getElementById("c3dNpcDlgClose")?.addEventListener("click", closeNpcDialog);
    document.querySelectorAll("#c3dNpcDialog [data-npctopic]").forEach((b) => {
      b.addEventListener("click", () => replyNpcDialog(b.dataset.npctopic));
    });

    const bindHold = (id, key) => {
      const el = document.getElementById(id);
      if (!el) return;
      const set = (on, e) => { if (e) { e.preventDefault(); e.stopPropagation(); } state.driveInput[key] = on; el.classList.toggle("is-active", on); };
      el.addEventListener("touchstart", (e) => set(true, e), { passive: false });
      el.addEventListener("touchend", (e) => set(false, e), { passive: false });
      el.addEventListener("touchcancel", (e) => set(false, e), { passive: false });
      el.addEventListener("pointerdown", (e) => { try { el.setPointerCapture(e.pointerId); } catch {} set(true, e); });
      el.addEventListener("pointerup", (e) => set(false, e));
      el.addEventListener("pointercancel", (e) => set(false, e));
      el.addEventListener("pointerleave", () => set(false));
    };
    bindHold("c3dCarGas", "gas");
    bindHold("c3dCarBrake", "brake");
    bindHold("c3dCarLeft", "left");
    bindHold("c3dCarRight", "right");

    const thrSlider = document.getElementById("c3dThrottleSlider");
    const thrVal = document.getElementById("c3dThrottleVal");
    if (thrSlider) {
      ["touchstart", "touchmove", "pointerdown", "pointermove"].forEach((ev) => thrSlider.addEventListener(ev, (e) => e.stopPropagation(), { passive: true }));
      thrSlider.addEventListener("input", () => {
        const pct = Math.max(0, Math.min(100, parseInt(thrSlider.value, 10) || 0));
        state.planeThrottle = pct / 100;
        if (thrVal) thrVal.textContent = pct + "%";
      });
    }
    bindTap("c3dTakeoffBtn", () => {
      state.planeThrottle = 0.85;
      if (thrSlider) thrSlider.value = "85";
      if (thrVal) thrVal.textContent = "85%";
      state.vehiclePitch = 0.28;
    });
    bindTap("c3dLandBtn", () => {
      state.planeThrottle = 0.15;
      if (thrSlider) thrSlider.value = "15";
      if (thrVal) thrVal.textContent = "15%";
      state.vehiclePitch = -0.18;
    });

    bindJoystickEl(document.getElementById("c3dJoyBase"), document.getElementById("c3dJoyKnob"), state.joy, modal);
    const canvas = document.getElementById("p3dCanvas");
    if (canvas) {
      let downX = 0, downY = 0;
      const startCamTouch = (e) => {
        state.camTouching = true;
        if (e && e.clientX !== undefined) { downX = e.clientX; downY = e.clientY; }
      };
      const endCamTouch = (e) => {
        state.camTouching = false;
        state.lastCamTouchEnd = performance.now();
        if (e && state.playing && state.weaponIdx > 0 && !state.vehicle && e.pointerType === "mouse") {
          const moved = Math.hypot((e.clientX || 0) - downX, (e.clientY || 0) - downY);
          if (moved < 6) {
            if (e.button === 2) toggleAim();
            else if (e.button === 0) fireWeapon();
          }
        }
      };
      canvas.addEventListener("contextmenu", (e) => { if (state.playing && state.weaponIdx > 0) e.preventDefault(); });
      canvas.addEventListener("pointerdown", startCamTouch, { passive: true });
      canvas.addEventListener("pointerup", endCamTouch, { passive: true });
      canvas.addEventListener("pointercancel", endCamTouch, { passive: true });
      canvas.addEventListener("touchstart", startCamTouch, { passive: true });
      canvas.addEventListener("touchend", (e) => { if (!e.targetTouches || e.targetTouches.length === 0) endCamTouch(); }, { passive: true });
      canvas.addEventListener("touchcancel", endCamTouch, { passive: true });
    }
    bindJoystickEl(document.getElementById("c3dPlaneJoyBase"), document.getElementById("c3dPlaneJoyKnob"), state.planeJoy, modal);

    if (!state.observer) {
      state.observer = new MutationObserver(() => {
        if (modal.classList.contains("hidden") && state.playing) exitPlayMode();
      });
      state.observer.observe(modal, { attributes: true, attributeFilter: ["class"] });
    }
  }

  document.addEventListener("keydown", (e) => {
    if (!state.playing) return;
    const tag = document.activeElement?.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
    if (e.code === "Space") { e.preventDefault(); jump(); }
    else if (e.code === "KeyF" && state.vehicle) { e.preventDefault(); exitVehicle(); }
    else if (e.code === "KeyE" || (e.code === "KeyF" && !state.vehicle)) { e.preventDefault(); interact(); }
    else if (e.code === "KeyQ") { e.preventDefault(); cycleWeapon(); }
    else if (e.code === "KeyR") { e.preventDefault(); reloadWeapon(); }
    else if (e.code === "KeyC") { e.preventDefault(); toggleViewMode(); }
    else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); exitPlayMode(); }
    else state.keys.add(e.code);
  }, true);

  document.addEventListener("keyup", (e) => { state.keys.delete(e.code); });

  function autoConnect() { injectUI(); }

  global.RikaModules = global.RikaModules || {};
  global.RikaModules.character3d = {
    name: "character3d",
    isPlaying: () => state.playing,
    enter: enterPlayMode,
    exit: exitPlayMode,
    tick,
    init: autoConnect,
  };

  global.addEventListener("rika:planner3d-ready", autoConnect);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", autoConnect, { once: true });
  else autoConnect();
})(window);