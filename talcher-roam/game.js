(() => {
  "use strict";

  const MAP = window.TALCHER_MAP;
  if (!MAP) {
    alert("map_data.js failed to load!");
    return;
  }

  // ---- Config ----
  const BOUNDS = MAP.meta.bounds || { minX: -3500, maxX: 3500, minZ: -1600, maxZ: 1800 };
  const ZONES = MAP.zones || [];
  const CAMERA_MODES = ["CHASE", "HIGH", "HOOD"];
  const TIME_MODES = ["DAY", "SUNSET", "NIGHT"];

  // ---- DOM ----
  const container = document.getElementById("game-container");
  const startOverlay = document.getElementById("start-overlay");
  const playBtn = document.getElementById("play-btn");
  const hud = document.getElementById("hud");
  const cashEl = document.getElementById("cash-display");
  const cpCountEl = document.getElementById("cp-count");
  const timeModeEl = document.getElementById("time-mode");
  const speedEl = document.getElementById("speed-val");
  const nitroFill = document.getElementById("nitro-fill");
  const healthFill = document.getElementById("health-fill");
  const driftBadge = document.getElementById("drift-badge");
  const streetLabel = document.getElementById("street-label");
  const missionText = document.getElementById("mission-text");
  const toastEl = document.getElementById("toast");
  const stars = Array.from(document.querySelectorAll("#wanted-row .star"));
  const minimapCanvas = document.getElementById("minimap");
  const miniCtx = minimapCanvas.getContext("2d");

  // ---- State ----
  const audio = new window.GameAudio();
  let started = false;
  let camModeIdx = 0;
  let timeModeIdx = 0;
  let cash = 0;
  let checkpointsHit = 0;
  let wantedLevel = 0;
  let wantedHeat = 0; // cools down over time when not crashing
  let health = 100;
  let nitro = 100;
  let driftScore = 0;
  let driftTimer = 0;
  let toastTimer = 0;
  let shakeTime = 0;
  let shakeMag = 0;
  let currentStreet = "Talcher Town";

  // Input state
  const keys = {};
  const touch = { left: false, right: false, gas: false, brake: false };

  // Seeded PRNG for deterministic procedural fill
  let seed = 759100; // Talcher PIN code!
  function rand() {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  }

  // ---- Three.js Scene Setup ----
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x8ec5ea);
  scene.fog = new THREE.FogExp2(0x9ecbe8, 0.00145);

  const camera = new THREE.PerspectiveCamera(
    62,
    window.innerWidth / window.innerHeight,
    0.5,
    1800
  );

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  container.appendChild(renderer.domElement);

  // Lights
  const hemiLight = new THREE.HemisphereLight(0xdff2ff, 0x5c6648, 0.78);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xfff5de, 1.35);
  sunLight.position.set(160, 240, 120);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.near = 20;
  sunLight.shadow.camera.far = 650;
  const sc = 135;
  sunLight.shadow.camera.left = -sc;
  sunLight.shadow.camera.right = sc;
  sunLight.shadow.camera.top = sc;
  sunLight.shadow.camera.bottom = -sc;
  sunLight.shadow.bias = -0.0005;
  scene.add(sunLight);
  scene.add(sunLight.target);

  // Procedural Building Window Texture
  function createWindowTexture(baseHex, litHex = "#ffe39c", rows = 6, cols = 4) {
    const c = document.createElement("canvas");
    c.width = 128;
    c.height = 192;
    const ctx = c.getContext("2d");
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 128, 192);

    // Subtle plaster shading
    const grad = ctx.createLinearGradient(0, 0, 0, 192);
    grad.addColorStop(0, "rgba(255,255,255,0.08)");
    grad.addColorStop(1, "rgba(0,0,0,0.16)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 192);

    const cw = 128 / cols;
    const ch = 192 / rows;
    for (let r = 0; r < rows; r++) {
      // Floor ledge
      ctx.fillStyle = "rgba(0,0,0,0.14)";
      ctx.fillRect(0, r * ch, 128, 2);
      for (let col = 0; col < cols; col++) {
        const wx = col * cw + 6;
        const wy = r * ch + 6;
        const ww = cw - 12;
        const wh = ch - 12;
        const isLit = Math.random() < 0.3;
        ctx.fillStyle = isLit ? litHex : "#253344";
        ctx.fillRect(wx, wy, ww, wh);
        ctx.strokeStyle = "rgba(255,255,255,0.18)";
        ctx.lineWidth = 1;
        ctx.strokeRect(wx, wy, ww, wh);
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    return tex;
  }

  const BUILDING_PALETTES = [
    { wall: "#e8dcc8", roof: 0xb7a994 }, // Warm sandstone
    { wall: "#d99b6a", roof: 0x9b6440 }, // Odisha terracotta ochre
    { wall: "#cbd5e1", roof: 0x7c8b9c }, // Concrete light
    { wall: "#f1e5d1", roof: 0xb59f82 }, // Cream plaster
    { wall: "#c8d6cc", roof: 0x7d9182 }, // Pale sage
    { wall: "#e2b8a8", roof: 0x9e6f60 }, // Dusty rose
    { wall: "#b8c7d9", roof: 0x6c7d94 }, // Cool blue-grey
    { wall: "#e3cf8e", roof: 0xa49257 }, // Mustard yellow
  ];

  const buildingMaterials = BUILDING_PALETTES.map((p) => {
    const tex = createWindowTexture(p.wall);
    return new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.78,
      metalness: 0.08,
      emissive: new THREE.Color(0x000000),
      emissiveIntensity: 0,
    });
  });

  // ---- Spatial Data for Collision & Roads ----
  const roadSegments = []; // { x1, z1, x2, z2, w, name, isPath, len }
  const buildingBoxes = []; // { minX, maxX, minZ, maxZ, h }
  const driveableSegments = []; // subset inside PLAY_RADIUS for traffic & checkpoints

  // Build spatial grid helper for fast distance-to-road queries
  function pointToSegDistSq(px, pz, x1, z1, x2, z2) {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const lenSq = dx * dx + dz * dz;
    if (lenSq < 1e-6) return (px - x1) * (px - x1) + (pz - z1) * (pz - z1);
    let t = ((px - x1) * dx + (pz - z1) * dz) / lenSq;
    t = Math.max(0, Math.min(1, t));
    const cx = x1 + t * dx;
    const cz = z1 + t * dz;
    return (px - cx) * (px - cx) + (pz - cz) * (pz - cz);
  }

  function nearestRoadDist(px, pz, margin = 0) {
    let best = Infinity;
    for (let i = 0; i < roadSegments.length; i++) {
      const s = roadSegments[i];
      if (
        px < Math.min(s.x1, s.x2) - s.w - margin - 20 ||
        px > Math.max(s.x1, s.x2) + s.w + margin + 20 ||
        pz < Math.min(s.z1, s.z2) - s.w - margin - 20 ||
        pz > Math.max(s.z1, s.z2) + s.w + margin + 20
      ) {
        continue;
      }
      const d = Math.sqrt(pointToSegDistSq(px, pz, s.x1, s.z1, s.x2, s.z2)) - s.w * 0.5;
      if (d < best) best = d;
    }
    return best;
  }

  // ---- Ground Plane ----
  const groundMat = new THREE.MeshStandardMaterial({
    color: 0x6f8d53,
    roughness: 0.96,
    metalness: 0.0,
  });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(14000, 14000), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  // Subtle earthy town core apron
  const apron = new THREE.Mesh(
    new THREE.CircleGeometry(1500, 48),
    new THREE.MeshStandardMaterial({ color: 0x7a8f5e, roughness: 0.98 })
  );
  apron.rotation.x = -Math.PI / 2;
  apron.position.y = 0.02;
  apron.receiveShadow = true;
  scene.add(apron);

  // ---- Helper: Polygon Mesh ----
  function makePolygonShape(pts) {
    const shape = new THREE.Shape();
    shape.moveTo(pts[0][0], -pts[0][1]);
    for (let i = 1; i < pts.length; i++) {
      shape.lineTo(pts[i][0], -pts[i][1]);
    }
    shape.closePath();
    return shape;
  }

  // ---- Water Bodies ----
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x1d78a6,
    roughness: 0.16,
    metalness: 0.35,
  });
  (MAP.water || []).forEach((w) => {
    if (w.k === "poly" && w.pts.length >= 3) {
      const geo = new THREE.ShapeGeometry(makePolygonShape(w.pts));
      const mesh = new THREE.Mesh(geo, waterMat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.y = 0.08;
      mesh.receiveShadow = true;
      scene.add(mesh);
    } else if (w.k === "line" && w.pts.length >= 2) {
      for (let i = 0; i < w.pts.length - 1; i++) {
        const [x1, z1] = w.pts[i];
        const [x2, z2] = w.pts[i + 1];
        const dx = x2 - x1;
        const dz = z2 - z1;
        const len = Math.hypot(dx, dz);
        if (len < 1) continue;
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w.w, len + w.w * 0.5), waterMat);
        mesh.rotation.x = -Math.PI / 2;
        mesh.rotation.z = -Math.atan2(dx, dz);
        mesh.position.set((x1 + x2) * 0.5, 0.07, (z1 + z2) * 0.5);
        scene.add(mesh);
      }
    }
  });

  // ---- Parks ----
  const parkMat = new THREE.MeshStandardMaterial({ color: 0x4f8a48, roughness: 0.95 });
  (MAP.parks || []).forEach((p) => {
    if (p.pts.length < 3) return;
    const geo = new THREE.ShapeGeometry(makePolygonShape(p.pts));
    const mesh = new THREE.Mesh(geo, parkMat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = 0.06;
    mesh.receiveShadow = true;
    scene.add(mesh);
  });

  // ---- Real OSM Coal Quarries / Industrial Mine Zones ----
  const quarryMat = new THREE.MeshStandardMaterial({ color: 0x3b3532, roughness: 0.98 });
  const industrialMat = new THREE.MeshStandardMaterial({ color: 0x574c44, roughness: 0.95 });
  (MAP.quarries || []).forEach((q) => {
    if (q.pts.length < 3) return;
    const geo = new THREE.ShapeGeometry(makePolygonShape(q.pts));
    const mesh = new THREE.Mesh(geo, q.t === "quarry" ? quarryMat : industrialMat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = 0.05;
    mesh.receiveShadow = true;
    scene.add(mesh);
  });

  // ---- Roads (Real Talcher OpenStreetMap Network) ----
  const asphaltMat = new THREE.MeshStandardMaterial({
    color: 0x2f343c,
    roughness: 0.88,
    metalness: 0.05,
  });
  const sidewalkMat = new THREE.MeshStandardMaterial({
    color: 0x8f8a80,
    roughness: 0.92,
  });
  const stripeMat = new THREE.MeshBasicMaterial({ color: 0xf4c542 });
  const whiteStripeMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0 });

  const roadGroup = new THREE.Group();
  const streetLampPositions = [];

  (MAP.roads || []).forEach((road) => {
    const pts = road.pts;
    const w = road.w;
    const isMajor = road.t === "trunk" || road.t === "primary" || road.t === "secondary" || road.t === "tertiary";

    for (let i = 0; i < pts.length - 1; i++) {
      const [x1, z1] = pts[i];
      const [x2, z2] = pts[i + 1];
      const dx = x2 - x1;
      const dz = z2 - z1;
      const len = Math.hypot(dx, dz);
      if (len < 0.8) continue;

      const angle = Math.atan2(dx, dz);
      const mx = (x1 + x2) * 0.5;
      const mz = (z1 + z2) * 0.5;

      const seg = { x1, z1, x2, z2, w, name: road.n || "", isPath: !!road.p, len, angle };
      roadSegments.push(seg);
      if (!road.p && mx > BOUNDS.minX && mx < BOUNDS.maxX && mz > BOUNDS.minZ && mz < BOUNDS.maxZ) {
        driveableSegments.push(seg);
      }

      // Skip rendering ultra-far background segments outside bounds
      if (mx < BOUNDS.minX - 600 || mx > BOUNDS.maxX + 600 || mz < BOUNDS.minZ - 600 || mz > BOUNDS.maxZ + 600) continue;

      // Sidewalk / shoulder slightly wider underneath
      const swMesh = new THREE.Mesh(
        new THREE.BoxGeometry(w + 2.4, 0.14, len + w * 0.65),
        sidewalkMat
      );
      swMesh.position.set(mx, 0.07, mz);
      swMesh.rotation.y = angle;
      swMesh.receiveShadow = true;
      roadGroup.add(swMesh);

      // Asphalt surface
      const roadMesh = new THREE.Mesh(
        new THREE.BoxGeometry(w, 0.16, len + w * 0.48),
        asphaltMat
      );
      roadMesh.position.set(mx, 0.11, mz);
      roadMesh.rotation.y = angle;
      roadMesh.receiveShadow = true;
      roadGroup.add(roadMesh);

      // Junction disk at start point to keep corners seamless
      const jDisc = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.51, w * 0.51, 0.16, 12), asphaltMat);
      jDisc.position.set(x1, 0.11, z1);
      jDisc.receiveShadow = true;
      roadGroup.add(jDisc);

      // Center dashes on major roads
      if (isMajor && len > 8) {
        const dashMat = road.t === "trunk" || road.t === "primary" ? stripeMat : whiteStripeMat;
        const count = Math.floor(len / 9);
        const dirX = dx / len;
        const dirZ = dz / len;
        for (let k = 0; k < count; k++) {
          const dist = (k + 0.5) * (len / count);
          const dMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 3.2), dashMat);
          dMesh.rotation.x = -Math.PI / 2;
          dMesh.rotation.z = -angle;
          dMesh.position.set(x1 + dirX * dist, 0.21, z1 + dirZ * dist);
          roadGroup.add(dMesh);
        }
      }

      // Collect streetlamp positions inside core town
      if (!road.p && len > 25 && Math.hypot(mx, mz) < 1200) {
        const perpX = -dz / len;
        const perpZ = dx / len;
        const step = isMajor ? 52 : 76;
        const lamps = Math.floor(len / step);
        for (let l = 1; l <= lamps; l++) {
          const f = l / (lamps + 1);
          const side = l % 2 === 0 ? 1 : -1;
          const lx = x1 + dx * f + perpX * (w * 0.5 + 1.5) * side;
          const lz = z1 + dz * f + perpZ * (w * 0.5 + 1.5) * side;
          streetLampPositions.push({ x: lx, z: lz, angle });
        }
      }
    }
  });
  scene.add(roadGroup);

  // ---- Real OSM Buildings ----
  function addBuildingBoxCollider(minX, maxX, minZ, maxZ, h) {
    buildingBoxes.push({ minX, maxX, minZ, maxZ, h });
  }

  (MAP.buildings || []).forEach((b) => {
    if (b.pts.length < 3) return;
    const shape = makePolygonShape(b.pts);
    const geo = new THREE.ExtrudeGeometry(shape, { depth: b.h, bevelEnabled: false });
    const mat = buildingMaterials[b.c % buildingMaterials.length];
    const mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);

    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const [x, z] of b.pts) {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (z < minZ) minZ = z;
      if (z > maxZ) maxZ = z;
    }
    addBuildingBoxCollider(minX, maxX, minZ, maxZ, b.h);
  });

  // ---- Procedural Odia Town Fill (houses, shops, trees along unmapped roadsides) ----
  const treeTrunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3d28, roughness: 0.95 });
  const treeLeafMats = [
    new THREE.MeshStandardMaterial({ color: 0x2f6d31, roughness: 0.9 }),
    new THREE.MeshStandardMaterial({ color: 0x3b7d39, roughness: 0.9 }),
    new THREE.MeshStandardMaterial({ color: 0x4b873c, roughness: 0.9 }),
  ];

  function overlapsExistingBuilding(cx, cz, rx, rz, pad = 2.0) {
    const minX = cx - rx - pad;
    const maxX = cx + rx + pad;
    const minZ = cz - rz - pad;
    const maxZ = cz + rz + pad;
    for (let i = 0; i < buildingBoxes.length; i++) {
      const b = buildingBoxes[i];
      if (maxX > b.minX && minX < b.maxX && maxZ > b.minZ && minZ < b.maxZ) return true;
    }
    return false;
  }

  function addTree(x, z, scale = 1) {
    const g = new THREE.Group();
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28 * scale, 0.42 * scale, 3.4 * scale, 6),
      treeTrunkMat
    );
    trunk.position.y = 1.7 * scale;
    trunk.castShadow = true;
    g.add(trunk);

    const leafMat = treeLeafMats[Math.floor(rand() * treeLeafMats.length)];
    const crown = new THREE.Mesh(
      new THREE.DodecahedronGeometry((2.4 + rand() * 0.8) * scale, 0),
      leafMat
    );
    crown.position.y = 4.3 * scale;
    crown.scale.y = 0.85;
    crown.castShadow = true;
    g.add(crown);

    g.position.set(x, 0, z);
    scene.add(g);
  }

  const procGroup = new THREE.Group();
  let procCount = 0;
  for (let i = 0; i < driveableSegments.length && procCount < 380; i++) {
    const s = driveableSegments[i];
    const smx = (s.x1 + s.x2) * 0.5;
    const smz = (s.z1 + s.z2) * 0.5;
    // Keep procedural town houses mostly near towns/collieries, sparser inside open mines
    let inMine = false;
    for (let zi = 0; zi < ZONES.length; zi++) {
      const z = ZONES[zi];
      if (z.kind === "mine" && Math.hypot(smx - z.pos[0], smz - z.pos[1]) < z.radius * 0.9) {
        inMine = true;
        break;
      }
    }
    if (inMine) continue;
    if (s.len < 18) continue;

    const dirX = (s.x2 - s.x1) / s.len;
    const dirZ = (s.z2 - s.z1) / s.len;
    const perpX = -dirZ;
    const perpZ = dirX;

    const slots = Math.floor(s.len / 24);
    for (let k = 0; k < slots; k++) {
      const t = (k + 0.5) * (s.len / slots);
      for (const side of [-1, 1]) {
        const bw = 9 + rand() * 9;
        const bd = 8 + rand() * 8;
        const offset = s.w * 0.5 + bd * 0.5 + 5.5 + rand() * 4.5;
        const bx = s.x1 + dirX * t + perpX * offset * side;
        const bz = s.z1 + dirZ * t + perpZ * offset * side;

        const rDist = nearestRoadDist(bx, bz);
        if (rDist < Math.max(bw, bd) * 0.5 + 1.8) continue;

        const rad = Math.hypot(bw, bd) * 0.45;
        if (overlapsExistingBuilding(bx, bz, rad, rad, 1.5)) continue;

        if (rand() < 0.34) {
          addTree(bx, bz, 0.9 + rand() * 0.55);
        } else {
          const bh = 4.8 + rand() * (rand() < 0.25 ? 14 : 6.5);
          const matIdx = Math.floor(rand() * buildingMaterials.length);
          const geo = new THREE.BoxGeometry(bw, bh, bd);
          const mesh = new THREE.Mesh(geo, buildingMaterials[matIdx]);
          mesh.position.set(bx, bh * 0.5, bz);
          mesh.rotation.y = s.angle;
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          procGroup.add(mesh);

          // Small rooftop parapet
          const roofMat = new THREE.MeshStandardMaterial({
            color: BUILDING_PALETTES[matIdx].roof,
            roughness: 0.9,
          });
          const roof = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.5, 0.45, bd + 0.5), roofMat);
          roof.position.set(bx, bh + 0.22, bz);
          roof.rotation.y = s.angle;
          procGroup.add(roof);

          // Conservative AABB collider
          const cRad = Math.min(bw, bd) * 0.5 + Math.abs(Math.sin(s.angle)) * Math.abs(bw - bd) * 0.22;
          addBuildingBoxCollider(bx - cRad, bx + cRad, bz - cRad, bz + cRad, bh);
          procCount++;
        }
      }
    }
  }
  scene.add(procGroup);

  // Scatter a few extra roadside trees near spawn & outer hills
  for (let i = 0; i < 90; i++) {
    const a = rand() * Math.PI * 2;
    const d = 140 + rand() * 1100;
    const tx = Math.cos(a) * d;
    const tz = Math.sin(a) * d;
    if (nearestRoadDist(tx, tz) > 7 && !overlapsExistingBuilding(tx, tz, 3, 3, 2)) {
      addTree(tx, tz, 1.0 + rand() * 0.65);
    }
  }

  // ---- Street Lamps ----
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x3f4752, roughness: 0.6, metalness: 0.5 });
  const lampBulbMat = new THREE.MeshBasicMaterial({ color: 0xffe9a8 });
  const lampGroup = new THREE.Group();
  const cappedLamps = streetLampPositions.slice(0, 120);
  cappedLamps.forEach((lp) => {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.15, 6.5, 6), poleMat);
    pole.position.set(lp.x, 3.25, lp.z);
    lampGroup.add(pole);

    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 6), lampBulbMat);
    bulb.position.set(lp.x, 6.6, lp.z);
    lampGroup.add(bulb);
  });
  scene.add(lampGroup);

  // ---- Iconic Talcher Coalfields 3D Props (Coal Heaps, Excavators, Dumpers, Palace) ----
  const coalMat = new THREE.MeshStandardMaterial({ color: 0x1c1d21, roughness: 0.96, metalness: 0.08 });
  const obMat = new THREE.MeshStandardMaterial({ color: 0x6b5847, roughness: 0.98 });
  const yellowSteelMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.45, metalness: 0.3 });
  const rustSteelMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.65, metalness: 0.55 });
  const palaceWallMat = new THREE.MeshStandardMaterial({ color: 0xf8eed9, roughness: 0.7 });
  const palaceTrimMat = new THREE.MeshStandardMaterial({ color: 0xc27b3c, roughness: 0.65 });

  function buildHaulDumper(x, z, rotY) {
    const g = new THREE.Group();
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x111318, roughness: 0.9 });
    // Massive mining dump bed
    const bed = new THREE.Mesh(new THREE.BoxGeometry(5.6, 3.2, 8.8), yellowSteelMat);
    bed.position.set(0, 3.3, -0.8);
    bed.castShadow = true;
    g.add(bed);
    // Coal load inside bed
    const load = new THREE.Mesh(new THREE.ConeGeometry(3.2, 2.2, 6), coalMat);
    load.position.set(0, 5.2, -0.8);
    g.add(load);
    // Front cab
    const cab = new THREE.Mesh(new THREE.BoxGeometry(4.4, 2.8, 3.4), yellowSteelMat);
    cab.position.set(0, 3.1, 4.4);
    cab.castShadow = true;
    g.add(cab);
    // Giant wheels
    [[-2.8, 1.4, 3.2], [2.8, 1.4, 3.2], [-2.8, 1.4, -2.6], [2.8, 1.4, -2.6]].forEach(([wx, wy, wz]) => {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.45, 1.1, 12), tireMat);
      w.rotation.z = Math.PI / 2;
      w.position.set(wx, wy, wz);
      g.add(w);
    });
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    scene.add(g);
    addBuildingBoxCollider(x - 4.2, x + 4.2, z - 4.5, z + 4.5, 5.5);
  }

  function buildExcavator(x, z, rotY) {
    const g = new THREE.Group();
    const base = new THREE.Mesh(new THREE.BoxGeometry(7.2, 1.8, 9.0), rustSteelMat);
    base.position.y = 0.9;
    g.add(base);
    const house = new THREE.Mesh(new THREE.BoxGeometry(6.4, 4.2, 7.6), yellowSteelMat);
    house.position.set(0, 3.9, 0);
    house.castShadow = true;
    g.add(house);
    // Long dragline boom angled upward
    const boom = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.2, 22), rustSteelMat);
    boom.position.set(0, 11.5, 8.2);
    boom.rotation.x = -0.68;
    boom.castShadow = true;
    g.add(boom);
    // Warning beacon on top
    const beacon = new THREE.Mesh(
      new THREE.SphereGeometry(0.65, 8, 6),
      new THREE.MeshBasicMaterial({ color: 0xff3b30 })
    );
    beacon.position.set(0, 6.6, -2.0);
    g.add(beacon);
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    scene.add(g);
    addBuildingBoxCollider(x - 4.8, x + 4.8, z - 5.2, z + 5.2, 6.5);
  }

  function buildCoalSilo(x, z, height = 28) {
    const g = new THREE.Group();
    const silo = new THREE.Mesh(new THREE.CylinderGeometry(5.5, 6.0, height, 14), rustSteelMat);
    silo.position.y = height * 0.5;
    silo.castShadow = true;
    g.add(silo);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(6.6, 5.8, 2.2, 14), yellowSteelMat);
    cap.position.y = height + 1.0;
    g.add(cap);
    const light = new THREE.Mesh(
      new THREE.SphereGeometry(0.7, 8, 6),
      new THREE.MeshBasicMaterial({ color: 0xff453a })
    );
    light.position.y = height + 3.0;
    g.add(light);
    g.position.set(x, 0, z);
    scene.add(g);
    addBuildingBoxCollider(x - 6, x + 6, z - 6, z + 6, height);
  }

  function buildTalcherPalace(x, z) {
    const g = new THREE.Group();
    // Grand rectangular palace wing
    const main = new THREE.Mesh(new THREE.BoxGeometry(58, 13, 30), palaceWallMat);
    main.position.y = 6.5;
    main.castShadow = true;
    main.receiveShadow = true;
    g.add(main);
    // Upper royal tier
    const upper = new THREE.Mesh(new THREE.BoxGeometry(34, 7.5, 18), palaceWallMat);
    upper.position.y = 16.5;
    upper.castShadow = true;
    g.add(upper);
    // Trim bands
    const band = new THREE.Mesh(new THREE.BoxGeometry(59, 1.1, 31), palaceTrimMat);
    band.position.y = 13.0;
    g.add(band);
    // Royal central dome + corner chhatris
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(6.5, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2),
      palaceTrimMat
    );
    dome.position.y = 20.2;
    g.add(dome);
    [[-25, 13.2, -11], [25, 13.2, -11], [-25, 13.2, 11], [25, 13.2, 11]].forEach(([cx, cy, cz]) => {
      const t = new THREE.Mesh(new THREE.ConeGeometry(3.2, 5.5, 8), palaceTrimMat);
      t.position.set(cx, cy + 2.75, cz);
      g.add(t);
    });
    g.position.set(x, 0, z);
    scene.add(g);
    addBuildingBoxCollider(x - 29, x + 29, z - 15, z + 15, 22);
  }

  ZONES.forEach((zone) => {
    const [zx, zz] = zone.pos;
    if (zone.kind === "mine") {
      // Dusty dark quarry ground disc
      const pitPad = new THREE.Mesh(
        new THREE.CircleGeometry(zone.radius * 0.85, 24),
        new THREE.MeshStandardMaterial({ color: 0x36312d, roughness: 0.99 })
      );
      pitPad.rotation.x = -Math.PI / 2;
      pitPad.position.set(zx, 0.04, zz);
      scene.add(pitPad);

      // Towering coal heaps & overburden mounds around mine perimeter
      for (let h = 0; h < 7; h++) {
        const ang = (h / 7) * Math.PI * 2 + rand() * 0.5;
        const dist = 65 + rand() * (zone.radius * 0.58);
        const hx = zx + Math.cos(ang) * dist;
        const hz = zz + Math.sin(ang) * dist;
        if (nearestRoadDist(hx, hz) < 28) continue;
        const r = 18 + rand() * 24;
        const ht = 12 + rand() * 20;
        const heap = new THREE.Mesh(
          new THREE.ConeGeometry(r, ht, 7),
          h % 2 === 0 ? coalMat : obMat
        );
        heap.position.set(hx, ht * 0.5, hz);
        heap.castShadow = true;
        heap.receiveShadow = true;
        scene.add(heap);
        addBuildingBoxCollider(hx - r * 0.55, hx + r * 0.55, hz - r * 0.55, hz + r * 0.55, ht);
      }

      // Giant yellow haul dumpers & draglines
      for (let d = 0; d < 2; d++) {
        const ang = rand() * Math.PI * 2;
        const dx = zx + Math.cos(ang) * (42 + d * 36);
        const dz = zz + Math.sin(ang) * (42 + d * 36);
        if (nearestRoadDist(dx, dz) > 10) buildHaulDumper(dx, dz, ang + 1.2);
      }
      buildExcavator(zx + 55, zz - 45, 0.8);
      buildCoalSilo(zx - 65, zz + 50, 26);
    } else if (zone.kind === "colliery") {
      // Colliery coal silo / headframe & a parked dumper
      buildCoalSilo(zx + 48, zz - 38, 22);
      if (nearestRoadDist(zx - 45, zz + 38) > 10) buildHaulDumper(zx - 45, zz + 38, 0.5);
    } else if (zone.id === "palace") {
      // Iconic Talcher Palace / Rajbati
      const px = zx + 20;
      const pz = zz - 25;
      if (nearestRoadDist(px, pz) > 14) buildTalcherPalace(px, pz);
      else buildTalcherPalace(zx + 65, zz - 55);
    }
  });

  // ---- Landmark Beacons (Real Talcher Landmarks + Coalfield Zones) ----
  function makeLabelSprite(text, color = "#fbbf24", large = false) {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 96;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "rgba(15, 23, 42, 0.86)";
    ctx.beginPath();
    ctx.roundRect(12, 14, 488, 68, 34);
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = large ? 6 : 4;
    ctx.stroke();

    ctx.fillStyle = large ? "#fef08a" : "#f8fafc";
    ctx.font = `bold ${large ? 34 : 28}px Segoe UI, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text.slice(0, 28), 256, 49);

    const tex = new THREE.CanvasTexture(c);
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
    const sp = new THREE.Sprite(mat);
    sp.scale.set(large ? 52 : 30, large ? 9.75 : 5.6, 1);
    return sp;
  }

  (MAP.landmarks || []).forEach((lm) => {
    const [lx, lz] = lm.pos;
    if (lx < BOUNDS.minX - 200 || lx > BOUNDS.maxX + 200 || lz < BOUNDS.minZ - 200 || lz > BOUNDS.maxZ + 200) return;
    const isFeatured = !!lm.featured;
    const col = lm.type === "mine" ? "#ef4444" : lm.type === "colliery" ? "#fb923c" : "#fbbf24";
    const sp = makeLabelSprite(lm.name, col, isFeatured);
    sp.position.set(lx, isFeatured ? 56 : 26, lz);
    scene.add(sp);
  });

  // ---- Build Low-Poly 3D Car Helper ----
  function buildCarMesh(colorHex = 0xe11d48, isPolice = false, isAuto = false) {
    const g = new THREE.Group();

    const bodyMat = new THREE.MeshStandardMaterial({
      color: colorHex,
      roughness: 0.35,
      metalness: 0.35,
    });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e242b, roughness: 0.7 });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x1f3a52,
      roughness: 0.15,
      metalness: 0.65,
    });

    if (isAuto) {
      // Iconic Odisha / Indian auto-rickshaw (yellow top, green body)
      const base = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.75, 2.7), bodyMat);
      base.position.y = 0.68;
      base.castShadow = true;
      g.add(base);
      const canopy = new THREE.Mesh(
        new THREE.BoxGeometry(1.4, 0.85, 2.2),
        new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.6 })
      );
      canopy.position.set(0, 1.42, -0.1);
      canopy.castShadow = true;
      g.add(canopy);
      const frontWheel = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.22, 10), darkMat);
      frontWheel.rotation.z = Math.PI / 2;
      frontWheel.position.set(0, 0.28, 1.05);
      g.add(frontWheel);
      for (const sx of [-0.68, 0.68]) {
        const w = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.24, 10), darkMat);
        w.rotation.z = Math.PI / 2;
        w.position.set(sx, 0.3, -0.82);
        g.add(w);
      }
      g.userData = { wheels: [], headLights: [], tailLights: [] };
      return g;
    }

    // Chassis
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.66, 4.45), bodyMat);
    chassis.position.y = 0.68;
    chassis.castShadow = true;
    chassis.receiveShadow = true;
    g.add(chassis);

    // Cabin
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.62, 2.25), bodyMat);
    cabin.position.set(0, 1.26, -0.18);
    cabin.castShadow = true;
    g.add(cabin);

    // Windows
    const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.46, 2.3), glassMat);
    windshield.position.set(0, 1.25, -0.18);
    g.add(windshield);

    // Rear spoiler (player & sports style)
    if (!isPolice) {
      const spoiler = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.1, 0.35), darkMat);
      spoiler.position.set(0, 1.12, -2.02);
      g.add(spoiler);
    }

    // Headlights
    const hlMat = new THREE.MeshBasicMaterial({ color: 0xfff8d1 });
    const headLights = [];
    for (const sx of [-0.68, 0.68]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.2, 0.08), hlMat);
      hl.position.set(sx, 0.72, 2.23);
      g.add(hl);
      headLights.push(hl);
    }

    // Taillights
    const tlMat = new THREE.MeshBasicMaterial({ color: 0xff2a2a });
    const tailLights = [];
    for (const sx of [-0.68, 0.68]) {
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.18, 0.08), tlMat);
      tl.position.set(sx, 0.72, -2.23);
      g.add(tl);
      tailLights.push(tl);
    }

    // Police lightbar
    let sirenRed = null, sirenBlue = null;
    if (isPolice) {
      sirenRed = new THREE.Mesh(
        new THREE.BoxGeometry(0.48, 0.18, 0.28),
        new THREE.MeshBasicMaterial({ color: 0xff1e42 })
      );
      sirenRed.position.set(-0.35, 1.66, -0.1);
      g.add(sirenRed);
      sirenBlue = new THREE.Mesh(
        new THREE.BoxGeometry(0.48, 0.18, 0.28),
        new THREE.MeshBasicMaterial({ color: 0x1e88ff })
      );
      sirenBlue.position.set(0.35, 1.66, -0.1);
      g.add(sirenBlue);
    }

    // Wheels
    const wheelGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.3, 12);
    const rimGeo = new THREE.CylinderGeometry(0.2, 0.2, 0.32, 8);
    const rimMat = new THREE.MeshStandardMaterial({ color: 0xd1d5db, metalness: 0.7, roughness: 0.25 });
    const wheels = [];
    const wheelPos = [
      [-1.02, 0.38, 1.38],
      [1.02, 0.38, 1.38],
      [-1.02, 0.38, -1.35],
      [1.02, 0.38, -1.35],
    ];
    wheelPos.forEach(([wx, wy, wz], idx) => {
      const wg = new THREE.Group();
      const tire = new THREE.Mesh(wheelGeo, darkMat);
      tire.rotation.z = Math.PI / 2;
      const rim = new THREE.Mesh(rimGeo, rimMat);
      rim.rotation.z = Math.PI / 2;
      wg.add(tire, rim);
      wg.position.set(wx, wy, wz);
      wg.userData.isFront = idx < 2;
      g.add(wg);
      wheels.push(wg);
    });

    g.userData = { wheels, headLights, tailLights, sirenRed, sirenBlue };
    return g;
  }

  // ---- Player Car ----
  const playerMesh = buildCarMesh(0xf59e0b, false, false); // Bold Amber-Gold GT
  // Real headlight spotlight cone (activated at sunset/night)
  const headSpot = new THREE.SpotLight(0xfff4cc, 0, 85, Math.PI / 5, 0.55, 1.1);
  headSpot.position.set(0, 1.0, 2.0);
  headSpot.target.position.set(0, 0.2, 26);
  playerMesh.add(headSpot);
  playerMesh.add(headSpot.target);

  // Nitro flame cones
  const flameMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.0 });
  const flameGeo = new THREE.ConeGeometry(0.18, 1.5, 8);
  flameGeo.rotateX(-Math.PI / 2);
  const flameL = new THREE.Mesh(flameGeo, flameMat);
  flameL.position.set(-0.55, 0.45, -2.9);
  const flameR = new THREE.Mesh(flameGeo, flameMat);
  flameR.position.set(0.55, 0.45, -2.9);
  playerMesh.add(flameL, flameR);

  scene.add(playerMesh);

  const player = {
    x: MAP.meta.spawn.x,
    z: MAP.meta.spawn.z,
    angle: MAP.meta.spawn.angle,
    vx: 0,
    vz: 0,
    speed: 0,
    steer: 0,
  };
  playerMesh.position.set(player.x, 0, player.z);
  playerMesh.rotation.y = player.angle;

  // ---- Smoke / Drift Particles ----
  const particles = [];
  const pGeo = new THREE.SphereGeometry(0.35, 6, 5);
  function spawnSmoke(x, z, color = 0xdbe4ee) {
    if (particles.length > 70) return;
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.55 });
    const m = new THREE.Mesh(pGeo, mat);
    m.position.set(x + (rand() - 0.5) * 0.4, 0.25, z + (rand() - 0.5) * 0.4);
    scene.add(m);
    particles.push({ mesh: m, life: 0.55, maxLife: 0.55, vy: 1.4 + rand() });
  }

  // ---- Checkpoint Beacon ----
  const cpGroup = new THREE.Group();
  const cpRing = new THREE.Mesh(
    new THREE.TorusGeometry(6.2, 0.48, 10, 28),
    new THREE.MeshBasicMaterial({ color: 0xfde047 })
  );
  cpRing.rotation.x = Math.PI / 2;
  cpRing.position.y = 0.6;
  cpGroup.add(cpRing);

  const cpBeam = new THREE.Mesh(
    new THREE.CylinderGeometry(5.5, 5.5, 55, 18, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  cpBeam.position.y = 27.5;
  cpGroup.add(cpBeam);
  scene.add(cpGroup);

  const checkpoint = { x: 0, z: 0, name: "Talcher Road" };
  function pickNewCheckpoint() {
    if (!driveableSegments.length) return;
    let chosen = null;
    for (let tries = 0; tries < 25; tries++) {
      const s = driveableSegments[Math.floor(rand() * driveableSegments.length)];
      const mx = (s.x1 + s.x2) * 0.5;
      const mz = (s.z1 + s.z2) * 0.5;
      const dist = Math.hypot(mx - player.x, mz - player.z);
      if (dist > 140 && dist < 850) {
        chosen = { x: mx, z: mz, name: s.name || "Talcher Junction" };
        break;
      }
    }
    if (!chosen) {
      const s = driveableSegments[Math.floor(rand() * driveableSegments.length)];
      chosen = { x: (s.x1 + s.x2) * 0.5, z: (s.z1 + s.z2) * 0.5, name: s.name || "Talcher Junction" };
    }
    checkpoint.x = chosen.x;
    checkpoint.z = chosen.z;
    checkpoint.name = chosen.name;
    cpGroup.position.set(checkpoint.x, 0, checkpoint.z);
    missionText.textContent = `Next: ${checkpoint.name}`;
  }
  pickNewCheckpoint();

  // ---- AI Traffic Cars (including iconic Talcher auto-rickshaws!) ----
  const TRAFFIC_COLORS = [0x3b82f6, 0xef4444, 0xf8fafc, 0x10b981, 0x8b5cf6, 0x64748b, 0xf97316];
  const traffic = [];
  function spawnTrafficCar(idx) {
    if (!driveableSegments.length) return;
    const isAuto = idx % 3 === 0;
    const color = isAuto ? 0x15803d : TRAFFIC_COLORS[idx % TRAFFIC_COLORS.length];
    const mesh = buildCarMesh(color, false, isAuto);
    const seg = driveableSegments[Math.floor(rand() * driveableSegments.length)];
    const dir = rand() < 0.5 ? 1 : -1;
    const t = rand();
    const x = seg.x1 + (seg.x2 - seg.x1) * t;
    const z = seg.z1 + (seg.z2 - seg.z1) * t;
    scene.add(mesh);
    traffic.push({
      mesh,
      seg,
      dir,
      t,
      speed: isAuto ? 9 + rand() * 4 : 12 + rand() * 7,
      x,
      z,
      angle: dir > 0 ? seg.angle : seg.angle + Math.PI,
      isAuto,
    });
  }
  for (let i = 0; i < 20; i++) spawnTrafficCar(i);

  // ---- Police Cruisers ----
  const police = [];
  function syncPoliceCount() {
    const target = Math.min(wantedLevel, 4);
    while (police.length < target) {
      const mesh = buildCarMesh(0x111827, true, false);
      const a = rand() * Math.PI * 2;
      const dist = 120 + rand() * 55;
      const px = player.x + Math.cos(a) * dist;
      const pz = player.z + Math.sin(a) * dist;
      mesh.position.set(px, 0, pz);
      scene.add(mesh);
      police.push({ mesh, x: px, z: pz, angle: 0, speed: 0, flashT: rand() * 10 });
    }
    while (police.length > target) {
      const p = police.pop();
      scene.remove(p.mesh);
    }
  }

  // ---- Toast & HUD Helpers ----
  function showToast(msg, dur = 2.0) {
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    toastTimer = dur;
  }

  function addCash(amount) {
    cash += amount;
    cashEl.textContent = `₹${cash.toLocaleString("en-IN")}`;
  }

  function setWanted(level) {
    wantedLevel = Math.max(0, Math.min(5, level));
    stars.forEach((s, i) => s.classList.toggle("active", i < wantedLevel));
    syncPoliceCount();
  }

  function bumpWanted(heat) {
    wantedHeat = Math.min(100, wantedHeat + heat);
    const nextLvl = Math.min(5, Math.floor(wantedHeat / 20));
    if (nextLvl > wantedLevel) {
      setWanted(nextLvl);
      showToast(`★ WANTED LEVEL ${nextLvl}!`, 2.0);
    }
  }

  function resetCarOnRoad() {
    let best = null;
    let bestD = Infinity;
    for (let i = 0; i < driveableSegments.length; i++) {
      const s = driveableSegments[i];
      const d = pointToSegDistSq(player.x, player.z, s.x1, s.z1, s.x2, s.z2);
      if (d < bestD) {
        bestD = d;
        best = s;
      }
    }
    if (best) {
      player.x = (best.x1 + best.x2) * 0.5;
      player.z = (best.z1 + best.z2) * 0.5;
      player.angle = best.angle;
    } else {
      player.x = MAP.meta.spawn.x;
      player.z = MAP.meta.spawn.z;
      player.angle = MAP.meta.spawn.angle;
    }
    player.vx = 0;
    player.vz = 0;
    player.speed = 0;
    health = 100;
    showToast("RESET TO ROAD", 1.2);
  }

  function applyTimeMode() {
    const mode = TIME_MODES[timeModeIdx];
    timeModeEl.textContent = mode;
    if (mode === "DAY") {
      scene.background.setHex(0x8ec5ea);
      scene.fog.color.setHex(0x9ecbe8);
      scene.fog.density = 0.0014;
      sunLight.color.setHex(0xfff5de);
      sunLight.intensity = 1.35;
      hemiLight.color.setHex(0xdff2ff);
      hemiLight.groundColor.setHex(0x5c6648);
      hemiLight.intensity = 0.78;
      headSpot.intensity = 0;
      lampBulbMat.color.setHex(0xd9ccb2);
      buildingMaterials.forEach((m) => {
        m.emissive.setHex(0x000000);
        m.emissiveIntensity = 0;
      });
    } else if (mode === "SUNSET") {
      scene.background.setHex(0xe88a55);
      scene.fog.color.setHex(0xd97d54);
      scene.fog.density = 0.0018;
      sunLight.color.setHex(0xffb16b);
      sunLight.intensity = 1.15;
      hemiLight.color.setHex(0xffb88c);
      hemiLight.groundColor.setHex(0x3b2c32);
      hemiLight.intensity = 0.55;
      headSpot.intensity = 12;
      lampBulbMat.color.setHex(0xffe194);
      buildingMaterials.forEach((m) => {
        m.emissive.setHex(0x5c3814);
        m.emissiveIntensity = 0.16;
      });
    } else {
      scene.background.setHex(0x0a1020);
      scene.fog.color.setHex(0x0c1326);
      scene.fog.density = 0.0021;
      sunLight.color.setHex(0x7aa2ff);
      sunLight.intensity = 0.42;
      hemiLight.color.setHex(0x2d3f66);
      hemiLight.groundColor.setHex(0x0b0f18);
      hemiLight.intensity = 0.35;
      headSpot.intensity = 28;
      lampBulbMat.color.setHex(0xfff1a8);
      buildingMaterials.forEach((m) => {
        m.emissive.setHex(0x6e4b1f);
        m.emissiveIntensity = 0.32;
      });
    }
  }
  applyTimeMode();

  // ---- Events ----
  playBtn.addEventListener("click", () => {
    started = true;
    startOverlay.classList.add("hidden");
    hud.classList.remove("hidden");
    audio.init();
    showToast("WELCOME TO TALCHER, ODISHA!", 2.5);
  });

  // ---- Zone Fast-Travel UI + Hotkeys (1-9) ----
  const zoneBar = document.getElementById("zone-bar");
  const zoneChips = [];
  function teleportToZone(idx) {
    const z = ZONES[idx];
    if (!z) return;
    // Snap to closest driveable road segment near the zone center
    let best = null;
    let bestD = Infinity;
    for (let i = 0; i < driveableSegments.length; i++) {
      const s = driveableSegments[i];
      const d = pointToSegDistSq(z.pos[0], z.pos[1], s.x1, s.z1, s.x2, s.z2);
      if (d < bestD) {
        bestD = d;
        best = s;
      }
    }
    if (best) {
      player.x = (best.x1 + best.x2) * 0.5;
      player.z = (best.z1 + best.z2) * 0.5;
      player.angle = best.angle;
    } else {
      player.x = z.pos[0];
      player.z = z.pos[1];
    }
    player.vx = 0;
    player.vz = 0;
    player.speed = 0;
    streetLabel.textContent = z.name;
    showToast(`ARRIVED: ${z.name.toUpperCase()}`, 1.8);
  }

  if (zoneBar) {
    ZONES.forEach((z, idx) => {
      const btn = document.createElement("button");
      btn.className = `zone-chip ${z.kind === "mine" ? "mine" : ""}`;
      const shortName = z.name
        .replace(" Colliery", "")
        .replace(" / Balram OCP", "")
        .replace(" OCP Mine", " OCP")
        .replace("Talcher ", "");
      btn.innerHTML = `<kbd>${idx + 1}</kbd>${shortName}`;
      btn.title = `Fast-travel to ${z.name} (Key ${idx + 1})`;
      btn.addEventListener("click", () => {
        audio.init();
        teleportToZone(idx);
      });
      zoneBar.appendChild(btn);
      zoneChips.push(btn);
    });
  }

  window.addEventListener("keydown", (e) => {
    const code = e.code;
    keys[code] = true;
    if (!started) {
      if (code === "Enter" || code === "Space") playBtn.click();
      return;
    }
    if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(code)) {
      e.preventDefault();
    }
    if (code.startsWith("Digit")) {
      const n = parseInt(code.slice(5), 10);
      if (n >= 1 && n <= ZONES.length) teleportToZone(n - 1);
    } else if (code === "KeyC") {
      camModeIdx = (camModeIdx + 1) % CAMERA_MODES.length;
      showToast(`CAM: ${CAMERA_MODES[camModeIdx]}`, 1.1);
    } else if (code === "KeyN") {
      timeModeIdx = (timeModeIdx + 1) % TIME_MODES.length;
      applyTimeMode();
      showToast(`TIME: ${TIME_MODES[timeModeIdx]}`, 1.1);
    } else if (code === "KeyR") {
      resetCarOnRoad();
    } else if (code === "KeyH") {
      audio.playHorn();
    } else if (code === "KeyM") {
      const m = audio.toggleMute();
      document.getElementById("btn-audio").textContent = m ? "🔇" : "🔊";
    }
  });

  window.addEventListener("keyup", (e) => {
    keys[e.code] = false;
  });

  document.getElementById("btn-time").addEventListener("click", () => {
    timeModeIdx = (timeModeIdx + 1) % TIME_MODES.length;
    applyTimeMode();
  });
  document.getElementById("btn-cam").addEventListener("click", () => {
    camModeIdx = (camModeIdx + 1) % CAMERA_MODES.length;
    showToast(`CAM: ${CAMERA_MODES[camModeIdx]}`, 1.0);
  });
  document.getElementById("btn-audio").addEventListener("click", () => {
    const m = audio.toggleMute();
    document.getElementById("btn-audio").textContent = m ? "🔇" : "🔊";
  });
  document.getElementById("btn-reset").addEventListener("click", resetCarOnRoad);

  // Touch bindings
  const bindTouch = (id, key) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener("touchstart", (e) => { e.preventDefault(); touch[key] = true; audio.init(); }, { passive: false });
    el.addEventListener("touchend", (e) => { e.preventDefault(); touch[key] = false; }, { passive: false });
  };
  bindTouch("t-left", "left");
  bindTouch("t-right", "right");
  bindTouch("t-gas", "gas");
  bindTouch("t-brake", "brake");

  window.addEventListener("resize", () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  // ---- Collision Helpers ----
  function resolveBuildingCollision(entity, radius = 1.6) {
    let hit = false;
    for (let i = 0; i < buildingBoxes.length; i++) {
      const b = buildingBoxes[i];
      const cx = Math.max(b.minX, Math.min(entity.x, b.maxX));
      const cz = Math.max(b.minZ, Math.min(entity.z, b.maxZ));
      const dx = entity.x - cx;
      const dz = entity.z - cz;
      const dSq = dx * dx + dz * dz;
      if (dSq < radius * radius) {
        const d = Math.sqrt(dSq) || 0.001;
        const overlap = radius - d;
        entity.x += (dx / d) * overlap;
        entity.z += (dz / d) * overlap;
        hit = true;
      }
    }
    return hit;
  }

  // ---- Minimap Render ----
  function drawMinimap() {
    const w = minimapCanvas.width;
    const h = minimapCanvas.height;
    const cx = w * 0.5;
    const cy = h * 0.5;
    const scale = 0.14; // wider coalfield radar scale

    miniCtx.clearRect(0, 0, w, h);
    miniCtx.fillStyle = "#0e1726";
    miniCtx.fillRect(0, 0, w, h);

    miniCtx.save();
    miniCtx.translate(cx, cy);
    miniCtx.rotate(player.angle + Math.PI); // Player-up radar

    const toM = (x, z) => [(x - player.x) * scale, (z - player.z) * scale];

    // Quarries / Coal mines shaded dark ochre
    miniCtx.fillStyle = "rgba(180, 83, 9, 0.35)";
    (MAP.quarries || []).forEach((q) => {
      if (q.pts.length >= 3) {
        miniCtx.beginPath();
        q.pts.forEach((p, idx) => {
          const [mx, my] = toM(p[0], p[1]);
          if (idx === 0) miniCtx.moveTo(mx, my);
          else miniCtx.lineTo(mx, my);
        });
        miniCtx.closePath();
        miniCtx.fill();
      }
    });

    // Water
    miniCtx.fillStyle = "#1c6c99";
    (MAP.water || []).forEach((wt) => {
      if (wt.k === "poly" && wt.pts.length >= 3) {
        miniCtx.beginPath();
        wt.pts.forEach((p, idx) => {
          const [mx, my] = toM(p[0], p[1]);
          if (idx === 0) miniCtx.moveTo(mx, my);
          else miniCtx.lineTo(mx, my);
        });
        miniCtx.closePath();
        miniCtx.fill();
      }
    });

    // Roads
    miniCtx.strokeStyle = "#475569";
    miniCtx.lineCap = "round";
    for (let i = 0; i < roadSegments.length; i++) {
      const s = roadSegments[i];
      const [x1, y1] = toM(s.x1, s.z1);
      const [x2, y2] = toM(s.x2, s.z2);
      if (Math.abs(x1) > 260 && Math.abs(x2) > 260 && Math.abs(y1) > 260 && Math.abs(y2) > 260) continue;
      miniCtx.lineWidth = Math.max(1.2, s.w * scale * 1.15);
      miniCtx.beginPath();
      miniCtx.moveTo(x1, y1);
      miniCtx.lineTo(x2, y2);
      miniCtx.stroke();
    }

    // Traffic dots
    miniCtx.fillStyle = "#94a3b8";
    traffic.forEach((tr) => {
      const [tx, ty] = toM(tr.x, tr.z);
      if (Math.hypot(tx, ty) < 120) {
        miniCtx.fillRect(tx - 1.5, ty - 1.5, 3, 3);
      }
    });

    // Police dots (flashing)
    police.forEach((p, idx) => {
      const [px, py] = toM(p.x, p.z);
      miniCtx.fillStyle = (Math.floor(performance.now() / 160) + idx) % 2 === 0 ? "#ef4444" : "#3b82f6";
      miniCtx.beginPath();
      miniCtx.arc(px, py, 3.8, 0, Math.PI * 2);
      miniCtx.fill();
    });

    // Zone markers on minimap
    ZONES.forEach((z) => {
      const [zx, zy] = toM(z.pos[0], z.pos[1]);
      if (Math.hypot(zx, zy) < 110) {
        miniCtx.fillStyle = z.color || "#fbbf24";
        miniCtx.beginPath();
        miniCtx.arc(zx, zy, 3.2, 0, Math.PI * 2);
        miniCtx.fill();
      }
    });

    // Checkpoint blip
    const [cpx, cpy] = toM(checkpoint.x, checkpoint.z);
    const cpDist = Math.hypot(cpx, cpy);
    let bx = cpx, by = cpy;
    if (cpDist > 82) {
      bx = (cpx / cpDist) * 82;
      by = (cpy / cpDist) * 82;
    }
    miniCtx.fillStyle = "#facc15";
    miniCtx.beginPath();
    miniCtx.arc(bx, by, 5, 0, Math.PI * 2);
    miniCtx.fill();
    miniCtx.strokeStyle = "#0f172a";
    miniCtx.lineWidth = 1.5;
    miniCtx.stroke();

    miniCtx.restore();

    // Player arrow at center
    miniCtx.save();
    miniCtx.translate(cx, cy);
    miniCtx.fillStyle = "#f59e0b";
    miniCtx.beginPath();
    miniCtx.moveTo(0, -8);
    miniCtx.lineTo(6, 7);
    miniCtx.lineTo(0, 4);
    miniCtx.lineTo(-6, 7);
    miniCtx.closePath();
    miniCtx.fill();
    miniCtx.restore();
  }

  // ---- Main Update Loop ----
  let lastT = performance.now();
  let frameCount = 0;

  function update(dt) {
    // Animate checkpoint
    cpRing.rotation.z += dt * 1.4;
    cpBeam.scale.set(1 + Math.sin(performance.now() * 0.004) * 0.06, 1, 1 + Math.sin(performance.now() * 0.004) * 0.06);

    if (!started) {
      // Gentle scenic orbit around Talcher spawn on title screen
      const a = performance.now() * 0.00018;
      camera.position.set(
        player.x + Math.sin(a) * 58,
        28,
        player.z + Math.cos(a) * 58
      );
      camera.lookAt(player.x, 3, player.z);
      return;
    }

    // ---- Controls ----
    const gas = keys["KeyW"] || keys["ArrowUp"] || touch.gas ? 1 : 0;
    const brake = keys["KeyS"] || keys["ArrowDown"] || touch.brake ? 1 : 0;
    const left = keys["KeyA"] || keys["ArrowLeft"] || touch.left ? 1 : 0;
    const right = keys["KeyD"] || keys["ArrowRight"] || touch.right ? 1 : 0;
    const handbrake = !!keys["Space"];
    const nitroKey = !!(keys["ShiftLeft"] || keys["ShiftRight"]);
    const isNitro = nitroKey && nitro > 2 && gas > 0;

    // Arcade-Sim Car Physics
    const fx = Math.sin(player.angle);
    const fz = Math.cos(player.angle);
    const rx = Math.cos(player.angle);
    const rz = -Math.sin(player.angle);

    let forwardVel = player.vx * fx + player.vz * fz;
    let sideVel = player.vx * rx + player.vz * rz;

    const accel = isNitro ? 46 : 26;
    if (gas) forwardVel += accel * dt;
    if (brake) {
      if (forwardVel > 1.5) forwardVel -= 38 * dt;
      else forwardVel -= 15 * dt;
    }

    // Nitro consumption / recharge
    if (isNitro) {
      nitro = Math.max(0, nitro - 34 * dt);
      flameMat.opacity = 0.72 + Math.random() * 0.25;
      flameL.scale.z = 0.8 + Math.random() * 0.6;
      flameR.scale.z = 0.8 + Math.random() * 0.6;
    } else {
      nitro = Math.min(100, nitro + 10 * dt);
      flameMat.opacity = 0;
    }

    // Drag & max speed
    const maxSpeed = isNitro ? 54 : 38;
    const drag = handbrake ? 2.2 : 0.75;
    forwardVel *= Math.max(0, 1 - drag * dt);
    if (forwardVel > maxSpeed) forwardVel = maxSpeed;
    if (forwardVel < -14) forwardVel = -14;

    // Steering
    const steerInput = left - right;
    const targetSteer = steerInput * 0.55;
    player.steer += (targetSteer - player.steer) * Math.min(1, dt * 11);

    const speedFactor = Math.min(1, Math.abs(forwardVel) / 6.5);
    const turnDir = forwardVel >= -0.2 ? 1 : -1;
    const turnRate = (handbrake ? 3.2 : 2.35) * speedFactor * turnDir;
    player.angle += steerInput * turnRate * dt;

    // Lateral grip (drifting drops grip!)
    const grip = handbrake ? 1.85 : 8.2;
    sideVel *= Math.max(0, 1 - grip * dt);

    // Reconstruct world velocity from new heading
    const nfx = Math.sin(player.angle);
    const nfz = Math.cos(player.angle);
    const nrx = Math.cos(player.angle);
    const nrz = -Math.sin(player.angle);
    player.vx = nfx * forwardVel + nrx * sideVel;
    player.vz = nfz * forwardVel + nrz * sideVel;
    player.speed = Math.hypot(player.vx, player.vz);

    player.x += player.vx * dt;
    player.z += player.vz * dt;

    // Soft playable boundary using coalfield bounds
    if (player.x < BOUNDS.minX || player.x > BOUNDS.maxX || player.z < BOUNDS.minZ || player.z > BOUNDS.maxZ) {
      player.x = Math.max(BOUNDS.minX, Math.min(BOUNDS.maxX, player.x));
      player.z = Math.max(BOUNDS.minZ, Math.min(BOUNDS.maxZ, player.z));
      player.vx *= 0.7;
      player.vz *= 0.7;
      if (frameCount % 60 === 0) showToast("EDGE OF TALCHER COALFIELDS — TURN BACK", 1.5);
    }

    // Building collision
    if (resolveBuildingCollision(player, 1.7)) {
      if (player.speed > 5) {
        audio.playCrash(Math.min(1, player.speed / 30));
        shakeTime = 0.22;
        shakeMag = Math.min(0.8, player.speed * 0.025);
        health = Math.max(15, health - player.speed * 0.22);
      }
      player.vx *= -0.35;
      player.vz *= -0.35;
    }

    // Drift detection & smoke
    const isDrifting = (handbrake || Math.abs(sideVel) > 4.2) && player.speed > 9;
    if (isDrifting) {
      driftScore += Math.floor(player.speed * dt * 12);
      driftTimer = 0.7;
      if (frameCount % 2 === 0) {
        const rearX = player.x - nfx * 1.5;
        const rearZ = player.z - nfz * 1.5;
        spawnSmoke(rearX - nrx * 0.8, rearZ - nrz * 0.8);
        spawnSmoke(rearX + nrx * 0.8, rearZ + nrz * 0.8);
      }
      driftBadge.textContent = `DRIFT +₹${driftScore}`;
      driftBadge.classList.add("show");
    } else if (driftTimer > 0) {
      driftTimer -= dt;
      if (driftTimer <= 0) {
        if (driftScore >= 50) {
          addCash(driftScore);
          showToast(`DRIFT BONUS +₹${driftScore}!`, 1.2);
        }
        driftScore = 0;
        driftBadge.classList.remove("show");
      }
    }

    // Update player mesh & wheels
    playerMesh.position.set(player.x, 0, player.z);
    playerMesh.rotation.y = player.angle;
    playerMesh.userData.wheels.forEach((w) => {
      if (w.userData.isFront) w.rotation.y = player.steer * 0.65;
      w.rotation.x += forwardVel * dt * 0.9;
    });

    // Checkpoint check
    if (Math.hypot(player.x - checkpoint.x, player.z - checkpoint.z) < 8.5) {
      checkpointsHit++;
      const reward = 500 + checkpointsHit * 50;
      addCash(reward);
      nitro = Math.min(100, nitro + 40);
      health = Math.min(100, health + 18);
      cpCountEl.textContent = checkpointsHit;
      audio.playCheckpoint();
      showToast(`CHECKPOINT! +₹${reward}`, 1.6);
      pickNewCheckpoint();
    }

    // Wanted cooldown
    if (wantedHeat > 0) {
      wantedHeat = Math.max(0, wantedHeat - dt * 1.8);
      const calcLvl = Math.floor(wantedHeat / 20);
      if (calcLvl < wantedLevel) setWanted(calcLvl);
    }

    // ---- Traffic Update ----
    traffic.forEach((tr) => {
      const s = tr.seg;
      const step = (tr.speed * dt) / Math.max(1, s.len);
      tr.t += step * tr.dir;
      if (tr.t > 1 || tr.t < 0) {
        // Flip around on same road segment for clean continuous flow
        tr.dir *= -1;
        tr.t = Math.max(0, Math.min(1, tr.t));
      }
      tr.angle = tr.dir > 0 ? s.angle : s.angle + Math.PI;
      // Offset into left lane (Indian left-hand driving!)
      const lnx = Math.cos(s.angle) * (s.w * 0.24) * tr.dir;
      const lnz = -Math.sin(s.angle) * (s.w * 0.24) * tr.dir;
      tr.x = s.x1 + (s.x2 - s.x1) * tr.t + lnx;
      tr.z = s.z1 + (s.z2 - s.z1) * tr.t + lnz;
      tr.mesh.position.set(tr.x, 0, tr.z);
      tr.mesh.rotation.y = tr.angle;

      // Player vs Traffic collision
      const d = Math.hypot(player.x - tr.x, player.z - tr.z);
      if (d < 3.1 && d > 0.01) {
        const nx = (player.x - tr.x) / d;
        const nz = (player.z - tr.z) / d;
        const push = 3.1 - d;
        player.x += nx * push * 0.8;
        player.z += nz * push * 0.8;
        if (player.speed > 6) {
          audio.playCrash(0.5);
          shakeTime = 0.18;
          shakeMag = 0.45;
          bumpWanted(14);
          player.vx *= 0.65;
          player.vz *= 0.65;
        }
      }
    });

    // ---- Police Chase AI ----
    police.forEach((p, idx) => {
      const dx = player.x - p.x;
      const dz = player.z - p.z;
      const dist = Math.hypot(dx, dz) || 1;
      const desiredAngle = Math.atan2(dx, dz);
      let diff = desiredAngle - p.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      p.angle += Math.max(-2.6 * dt, Math.min(2.6 * dt, diff));
      p.speed = Math.min(24 + wantedLevel * 3.0, Math.max(10, dist * 0.8));
      p.x += Math.sin(p.angle) * p.speed * dt;
      p.z += Math.cos(p.angle) * p.speed * dt;
      resolveBuildingCollision(p, 1.8);

      p.mesh.position.set(p.x, 0, p.z);
      p.mesh.rotation.y = p.angle;

      // Flash red/blue siren
      p.flashT += dt * 10;
      const rOn = Math.sin(p.flashT) > 0;
      if (p.mesh.userData.sirenRed) {
        p.mesh.userData.sirenRed.material.color.setHex(rOn ? 0xff1e42 : 0x3b0a14);
        p.mesh.userData.sirenBlue.material.color.setHex(rOn ? 0x0a1c3b : 0x1e88ff);
      }

      if (dist < 3.4) {
        shakeTime = 0.2;
        shakeMag = 0.6;
        audio.playCrash(0.65);
        bumpWanted(6);
        player.vx += (dx / dist) * -8;
        player.vz += (dz / dist) * -8;
      }
    });

    // ---- Particles ----
    for (let i = particles.length - 1; i >= 0; i--) {
      const pt = particles[i];
      pt.life -= dt;
      if (pt.life <= 0) {
        scene.remove(pt.mesh);
        pt.mesh.material.dispose();
        particles.splice(i, 1);
      } else {
        pt.mesh.position.y += pt.vy * dt;
        const s = 1 + (1 - pt.life / pt.maxLife) * 2.1;
        pt.mesh.scale.set(s, s, s);
        pt.mesh.material.opacity = (pt.life / pt.maxLife) * 0.48;
      }
    }

    // ---- Update Street / Zone Name (every 15 frames) ----
    if (frameCount % 15 === 0) {
      let closestZone = null;
      let bestZ = Infinity;
      ZONES.forEach((z, idx) => {
        const d = Math.hypot(player.x - z.pos[0], player.z - z.pos[1]);
        if (d < bestZ) {
          bestZ = d;
          closestZone = { z, idx };
        }
      });
      zoneChips.forEach((btn, i) => btn.classList.toggle("active", closestZone && closestZone.idx === i));

      let closestName = closestZone && bestZ < closestZone.z.radius * 1.45 ? closestZone.z.name : "Talcher Coalfields";
      let best = 38 * 38;
      for (let i = 0; i < roadSegments.length; i++) {
        const s = roadSegments[i];
        if (!s.name) continue;
        const dSq = pointToSegDistSq(player.x, player.z, s.x1, s.z1, s.x2, s.z2);
        if (dSq < best) {
          best = dSq;
          closestName = `${closestZone && bestZ < 450 ? closestZone.z.name + " · " : ""}${s.name}`;
        }
      }
      if (closestName !== currentStreet) {
        currentStreet = closestName;
        streetLabel.textContent = currentStreet;
      }
    }

    // ---- Camera Follow ----
    const mode = CAMERA_MODES[camModeIdx];
    let camTargetX, camTargetY, camTargetZ, lookX, lookY, lookZ;
    if (mode === "CHASE") {
      camTargetX = player.x - nfx * 11.5;
      camTargetY = 5.6;
      camTargetZ = player.z - nfz * 11.5;
      lookX = player.x + nfx * 6;
      lookY = 1.6;
      lookZ = player.z + nfz * 6;
    } else if (mode === "HIGH") {
      camTargetX = player.x - nfx * 22;
      camTargetY = 26;
      camTargetZ = player.z - nfz * 22;
      lookX = player.x + nfx * 8;
      lookY = 0;
      lookZ = player.z + nfz * 8;
    } else {
      camTargetX = player.x + nfx * 1.4;
      camTargetY = 2.0;
      camTargetZ = player.z + nfz * 1.4;
      lookX = player.x + nfx * 24;
      lookY = 1.6;
      lookZ = player.z + nfz * 24;
    }

    const camSmooth = mode === "HOOD" ? 0.55 : Math.min(1, dt * 7.5);
    camera.position.x += (camTargetX - camera.position.x) * camSmooth;
    camera.position.y += (camTargetY - camera.position.y) * camSmooth;
    camera.position.z += (camTargetZ - camera.position.z) * camSmooth;

    if (shakeTime > 0) {
      shakeTime -= dt;
      camera.position.x += (Math.random() - 0.5) * shakeMag;
      camera.position.y += (Math.random() - 0.5) * shakeMag;
    }

    // Dynamic FOV punch with speed/nitro
    const targetFov = 60 + Math.min(18, player.speed * 0.34) + (isNitro ? 7 : 0);
    camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 6);
    camera.updateProjectionMatrix();

    camera.lookAt(lookX, lookY, lookZ);

    // Move sun shadow frustum with player
    sunLight.position.set(player.x + 120, 210, player.z + 90);
    sunLight.target.position.set(player.x, 0, player.z);

    // ---- HUD & Audio ----
    const kmh = Math.round(player.speed * 3.4);
    speedEl.textContent = kmh;
    nitroFill.style.width = `${Math.round(nitro)}%`;
    healthFill.style.width = `${Math.round(health)}%`;
    healthFill.style.background =
      health > 50
        ? "linear-gradient(90deg, #22c55e, #4ade80)"
        : health > 28
        ? "linear-gradient(90deg, #f59e0b, #facc15)"
        : "linear-gradient(90deg, #ef4444, #f87171)";

    if (toastTimer > 0) {
      toastTimer -= dt;
      if (toastTimer <= 0) toastEl.classList.remove("show");
    }

    audio.update(player.speed, isDrifting, isNitro, wantedLevel, dt);
    if (frameCount % 2 === 0) drawMinimap();
  }

  function animate(now) {
    requestAnimationFrame(animate);
    const dt = Math.min(0.05, (now - lastT) / 1000);
    lastT = now;
    frameCount++;
    update(dt);
    renderer.render(scene, camera);
  }
  requestAnimationFrame(animate);
})();
