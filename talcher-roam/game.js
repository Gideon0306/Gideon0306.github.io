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
  const POIS = MAP.pois || [];
  const CAMERA_MODES = ["CHASE", "HIGH", "HOOD", "FPS"];
  const TIME_MODES = ["DAY", "SUNSET", "NIGHT"];
  const ODIA_FONT = '"Noto Sans Oriya", "Nirmala UI", "Kalinga", "Segoe UI", sans-serif';

  const BHARATPUR = window.Bharatpur;
  const COLONY = window.BharatpurColony;
  const groundH = BHARATPUR.groundHeight;
  let bharatpur = null;
  const removable = []; // generated houses/trees that an area module may clear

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
  const streetOdEl = document.getElementById("street-od");
  const streetEnEl = document.getElementById("street-label");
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
  let wantedHeat = 0;
  let health = 100;
  let nitro = 100;
  let driftScore = 0;
  let driftTimer = 0;
  let toastTimer = 0;
  let shakeTime = 0;
  let shakeMag = 0;
  let currentStreetKey = "";

  const keys = {};
  const touch = { left: false, right: false, gas: false, brake: false };

  let seed = 759100; // Talcher PIN!
  function rand() {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  }

  // ---- Three.js Scene ----
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x88c4ea);
  scene.fog = new THREE.FogExp2(0x9dcce8, 0.00125);

  const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.5, 2000);

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  container.appendChild(renderer.domElement);

  const hemiLight = new THREE.HemisphereLight(0xe4f3ff, 0x6b6048, 0.82);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xfff4db, 1.42);
  sunLight.position.set(160, 240, 120);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.near = 20;
  sunLight.shadow.camera.far = 650;
  const sc = 145;
  sunLight.shadow.camera.left = -sc;
  sunLight.shadow.camera.right = sc;
  sunLight.shadow.camera.top = sc;
  sunLight.shadow.camera.bottom = -sc;
  sunLight.shadow.bias = -0.0005;
  scene.add(sunLight);
  scene.add(sunLight.target);

  // ---- Authentic Odia Shop Boards & High-Detail Facade Textures ----
  const ODIA_SHOPS = [
    { od: "ମା ହିଙ୍ଗୁଳା ମିଠା ଦୋକାନ", en: "MAA HINGULA SWEETS", bg: "#b91c1c", fg: "#fef08a" },
    { od: "କଟକ ଦହିବରା ଆଳୁଦମ୍", en: "DAHIBARA & JALAKHIA", bg: "#d97706", fg: "#ffffff" },
    { od: "ଉତ୍କଳ ଔଷଧ ଦୋକାନ", en: "UTKAL MEDICINE STORE", bg: "#047857", fg: "#ffffff" },
    { od: "ଜଗନ୍ନାଥ ଭେରାଇଟି ଷ୍ଟୋର", en: "JAGANNATH VARIETY", bg: "#1d4ed8", fg: "#fde047" },
    { od: "ତାଳଚେର ଚା ଓ ପାନ ଦୋକାନ", en: "TALCHER TEA & BETEL", bg: "#7c2d12", fg: "#fef3c7" },
    { od: "କଳିଙ୍ଗ ହୋଟେଲ ଓ ଭୋଜନାଳୟ", en: "KALINGA BHOJANALAYA", bg: "#991b1b", fg: "#fde68a" },
    { od: "ଓଡ଼ିଶା ବସ୍ତ୍ରାଳୟ", en: "ODISHA HANDLOOM & SAREE", bg: "#6d28d9", fg: "#fef08a" },
    { od: "ମହାବୀର ହାର୍ଡୱେୟାର", en: "MAHABIR HARDWARE", bg: "#0f766e", fg: "#ffffff" },
    { od: "ରାଜଧାନୀ ସେଲୁନ୍ ଓ ପାର୍ଲର", en: "RAJDHANI SALON", bg: "#be123c", fg: "#ffffff" },
    { od: "ବଳଦେବଜୀଉ ପୁସ୍ତକ ଭଣ୍ଡାର", en: "BOOK & STATIONERY", bg: "#1e40af", fg: "#ffffff" },
    { od: "ଅନୁଗୁଳ ମୋବାଇଲ୍ ସେଣ୍ଟର", en: "MOBILE & RECHARGE", bg: "#0369a1", fg: "#fef08a" },
    { od: "ହିଙ୍ଗୁଳା ଅଟୋ ପାର୍ଟସ୍", en: "AUTO SPARES & TYRES", bg: "#374151", fg: "#facc15" },
  ];

  function createDetailedFacadeTexture(baseHex, trimHex, shopInfo) {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 384;
    const ctx = c.getContext("2d");

    // Plaster wall base
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 256, 384);

    // Subtle weathering bands
    const grad = ctx.createLinearGradient(0, 0, 0, 384);
    grad.addColorStop(0, "rgba(255,255,255,0.12)");
    grad.addColorStop(0.75, "rgba(0,0,0,0.06)");
    grad.addColorStop(1, "rgba(0,0,0,0.22)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 384);

    // Vertical structural pilasters
    ctx.fillStyle = trimHex;
    ctx.fillRect(0, 0, 12, 384);
    ctx.fillRect(244, 0, 12, 384);
    ctx.fillRect(124, 0, 8, 286);

    // Upper floors (3 floors of windows with sunshades/chhajjas, grilles & AC boxes)
    const floors = 3;
    const floorH = 88;
    for (let f = 0; f < floors; f++) {
      const fy = 12 + f * floorH;
      // Floor slab band
      ctx.fillStyle = "rgba(0,0,0,0.18)";
      ctx.fillRect(0, fy + floorH - 6, 256, 4);

      for (let col = 0; col < 2; col++) {
        const wx = col === 0 ? 28 : 148;
        const wy = fy + 16;
        const ww = 76;
        const wh = 50;

        // Concrete sunshade (chhajja) above window
        ctx.fillStyle = trimHex;
        ctx.fillRect(wx - 6, wy - 7, ww + 12, 7);
        ctx.fillStyle = "rgba(0,0,0,0.25)";
        ctx.fillRect(wx - 4, wy, ww + 8, 4);

        // Window frame
        ctx.fillStyle = "#f1f5f9";
        ctx.fillRect(wx - 2, wy, ww + 4, wh + 3);

        // Glass pane (warm lit or dark)
        const lit = ((f * 7 + col * 3) % 5) === 0;
        ctx.fillStyle = lit ? "#ffdf8e" : "#1e2e3e";
        ctx.fillRect(wx, wy + 2, ww, wh - 1);

        // Indian iron window grille bars
        ctx.strokeStyle = "rgba(226,232,240,0.45)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(wx + ww * 0.33, wy + 2);
        ctx.lineTo(wx + ww * 0.33, wy + wh);
        ctx.moveTo(wx + ww * 0.66, wy + 2);
        ctx.lineTo(wx + ww * 0.66, wy + wh);
        ctx.moveTo(wx, wy + wh * 0.5);
        ctx.lineTo(wx + ww, wy + wh * 0.5);
        ctx.stroke();

        // Occasional split AC outdoor unit
        if ((f + col) % 2 === 1) {
          ctx.fillStyle = "#e2e8f0";
          ctx.fillRect(wx + ww - 22, wy + wh + 5, 24, 14);
          ctx.fillStyle = "#334155";
          ctx.beginPath();
          ctx.arc(wx + ww - 14, wy + wh + 12, 5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Ground floor: Authentic Odia Commercial Shopfront OR Residential Gate
    const gy = 282;
    if (shopInfo) {
      // Vibrant Odia Shop Hoarding Board
      ctx.fillStyle = shopInfo.bg;
      ctx.fillRect(10, gy, 236, 40);
      ctx.strokeStyle = "#fde047";
      ctx.lineWidth = 2.5;
      ctx.strokeRect(12, gy + 2, 232, 36);

      ctx.fillStyle = shopInfo.fg;
      ctx.font = `800 16px ${ODIA_FONT}`;
      ctx.textAlign = "center";
      ctx.fillText(shopInfo.od, 128, gy + 19);

      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 9.5px Segoe UI, sans-serif";
      ctx.fillText(shopInfo.en, 128, gy + 33);

      // Open rolling shutter + warm shop interior
      for (const sx of [18, 136]) {
        ctx.fillStyle = "#3b2818";
        ctx.fillRect(sx, gy + 43, 102, 58);
        // Warm shop counter & shelves
        ctx.fillStyle = "#fbbf24";
        ctx.fillRect(sx + 6, gy + 48, 90, 14);
        ctx.fillStyle = "#d97706";
        ctx.fillRect(sx + 6, gy + 78, 90, 22);
        // Rolling shutter slats at top
        ctx.fillStyle = "#64748b";
        ctx.fillRect(sx, gy + 42, 102, 9);
      }
    } else {
      // Residential ground floor veranda & iron gate
      ctx.fillStyle = trimHex;
      ctx.fillRect(10, gy, 236, 10);
      ctx.fillStyle = "#334155";
      ctx.fillRect(88, gy + 16, 80, 84);
      ctx.strokeStyle = "#cbd5e1";
      ctx.lineWidth = 2;
      for (let gx = 96; gx < 164; gx += 10) {
        ctx.beginPath();
        ctx.moveTo(gx, gy + 18);
        ctx.lineTo(gx, gy + 98);
        ctx.stroke();
      }
    }

    const tex = new THREE.CanvasTexture(c);
    tex.anisotropy = 4;
    return tex;
  }

  function createShopBoardTexture(shop) {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 128;
    const ctx = c.getContext("2d");
    ctx.fillStyle = shop.bg;
    ctx.fillRect(0, 0, 512, 128);
    ctx.strokeStyle = "#fde047";
    ctx.lineWidth = 8;
    ctx.strokeRect(6, 6, 500, 116);

    ctx.fillStyle = shop.fg;
    ctx.font = `800 44px ${ODIA_FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(shop.od, 256, 48);

    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 24px Segoe UI, sans-serif";
    ctx.fillText(shop.en, 256, 96);
    return new THREE.CanvasTexture(c);
  }

  function createPlateTexture(text = "OD 19 X 7591", yellow = false) {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 64;
    const ctx = c.getContext("2d");
    ctx.fillStyle = yellow ? "#facc15" : "#f8fafc";
    ctx.fillRect(0, 0, 256, 64);
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 5;
    ctx.strokeRect(2, 2, 252, 60);
    ctx.fillStyle = "#1d4ed8";
    ctx.fillRect(6, 6, 32, 52);
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 13px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("IND", 22, 38);
    ctx.fillStyle = "#0f172a";
    ctx.font = "900 28px Segoe UI, sans-serif";
    ctx.fillText(text, 146, 43);
    return new THREE.CanvasTexture(c);
  }

  const BUILDING_PALETTES = [
    { wall: "#ebd9c0", trim: "#b89b78", roof: 0xa68f72 },
    { wall: "#dfa06e", trim: "#9e5c32", roof: 0x8f5530 },
    { wall: "#d7e0e8", trim: "#7f92a3", roof: 0x738394 },
    { wall: "#f2e5ce", trim: "#c79958", roof: 0xab8956 },
    { wall: "#cde0d0", trim: "#6e8f75", roof: 0x67826c },
    { wall: "#e8beb0", trim: "#a36858", roof: 0x8f5c4e },
    { wall: "#c2d2e3", trim: "#647a94", roof: 0x5d7087 },
    { wall: "#ebd48d", trim: "#ad8e3b", roof: 0x967c38 },
  ];

  // Build rich variety of commercial (with Odia shop boards) + residential materials
  const commercialMaterials = ODIA_SHOPS.map((shop, i) => {
    const pal = BUILDING_PALETTES[i % BUILDING_PALETTES.length];
    return new THREE.MeshStandardMaterial({
      map: createDetailedFacadeTexture(pal.wall, pal.trim, shop),
      roughness: 0.78,
      metalness: 0.06,
    });
  });

  const residentialMaterials = BUILDING_PALETTES.map((pal) => {
    return new THREE.MeshStandardMaterial({
      map: createDetailedFacadeTexture(pal.wall, pal.trim, null),
      roughness: 0.8,
      metalness: 0.05,
    });
  });

  const shopBoardMats = ODIA_SHOPS.map(
    (s) => new THREE.MeshStandardMaterial({ map: createShopBoardTexture(s), roughness: 0.5 })
  );

  // ---- Spatial Data ----
  const roadSegments = [];
  const buildingBoxes = [];
  const driveableSegments = [];
  const animatedFlags = [];
  const pedestrians = [];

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
      ) continue;
      const d = Math.sqrt(pointToSegDistSq(px, pz, s.x1, s.z1, s.x2, s.z2)) - s.w * 0.5;
      if (d < best) best = d;
    }
    return best;
  }

  function findNearestRoadSeg(px, pz) {
    let best = null;
    let bestD = Infinity;
    for (let i = 0; i < driveableSegments.length; i++) {
      const s = driveableSegments[i];
      const d = pointToSegDistSq(px, pz, s.x1, s.z1, s.x2, s.z2);
      if (d < bestD) {
        bestD = d;
        best = s;
      }
    }
    return best;
  }

  // ---- Ground & Laterite Odisha Soil ----
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(16000, 16000),
    BHARATPUR.cutPitOpening(new THREE.MeshStandardMaterial({ color: 0x6b874e, roughness: 0.96 }))
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  function makePolygonShape(pts) {
    const shape = new THREE.Shape();
    shape.moveTo(pts[0][0], -pts[0][1]);
    for (let i = 1; i < pts.length; i++) shape.lineTo(pts[i][0], -pts[i][1]);
    shape.closePath();
    return shape;
  }

  // ---- Water Bodies (Brahmani tributaries, ponds / Pokhari) ----
  const waterMat = new THREE.MeshStandardMaterial({ color: 0x1874a5, roughness: 0.14, metalness: 0.38 });
  (MAP.water || []).forEach((w) => {
    if (w.k === "poly" && w.pts.length >= 3) {
      const mesh = new THREE.Mesh(new THREE.ShapeGeometry(makePolygonShape(w.pts)), waterMat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.y = 0.08;
      scene.add(mesh);
    } else if (w.k === "line" && w.pts.length >= 2) {
      for (let i = 0; i < w.pts.length - 1; i++) {
        const [x1, z1] = w.pts[i];
        const [x2, z2] = w.pts[i + 1];
        const dx = x2 - x1, dz = z2 - z1;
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

  // ---- Parks & Real OSM Quarries ----
  const parkMat = new THREE.MeshStandardMaterial({ color: 0x458542, roughness: 0.94 });
  (MAP.parks || []).forEach((p) => {
    if (p.pts.length < 3) return;
    const mesh = new THREE.Mesh(new THREE.ShapeGeometry(makePolygonShape(p.pts)), parkMat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = 0.06;
    scene.add(mesh);
  });

  const quarryMat = BHARATPUR.cutPitOpening(new THREE.MeshStandardMaterial({ color: 0x332e2b, roughness: 0.98 }));
  const industrialMat = new THREE.MeshStandardMaterial({ color: 0x544940, roughness: 0.95 });
  (MAP.quarries || []).forEach((q) => {
    if (q.pts.length < 3) return;
    const mesh = new THREE.Mesh(
      new THREE.ShapeGeometry(makePolygonShape(q.pts)),
      q.t === "quarry" ? quarryMat : industrialMat
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = 0.05;
    scene.add(mesh);
  });

  // ---- Roads (Real Talcher Streets with Odisha Red-Earth Shoulders & Markings) ----
  const asphaltMat = new THREE.MeshStandardMaterial({ color: 0x2c3138, roughness: 0.87 });
  const lateriteShoulderMat = new THREE.MeshStandardMaterial({ color: 0x9c6b4e, roughness: 0.95 }); // Odisha red laterite soil shoulder!
  const stripeMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
  const whiteStripeMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0 });

  const roadGroup = new THREE.Group();
  const streetLampPositions = [];
  const pwdSignCandidates = [];

  (MAP.roads || []).forEach((road) => {
    const pts = road.pts;
    const w = road.w;
    const isMajor = ["trunk", "primary", "secondary", "tertiary"].includes(road.t);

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

      const seg = {
        x1, z1, x2, z2, w,
        name: road.n || "",
        od: road.od || "ତାଳଚେର ରାସ୍ତା",
        en: road.en || "Talcher Road",
        type: road.t,
        isPath: !!road.p,
        len, angle,
      };
      roadSegments.push(seg);
      if (!road.p && mx > BOUNDS.minX && mx < BOUNDS.maxX && mz > BOUNDS.minZ && mz < BOUNDS.maxZ) {
        driveableSegments.push(seg);
        if (isMajor && len > 45 && i === Math.floor(pts.length / 2)) {
          pwdSignCandidates.push(seg);
        }
      }

      if (mx < BOUNDS.minX - 600 || mx > BOUNDS.maxX + 600 || mz < BOUNDS.minZ - 600 || mz > BOUNDS.maxZ + 600) continue;

      // Red laterite shoulder / footpath
      const swMesh = new THREE.Mesh(new THREE.BoxGeometry(w + 2.6, 0.13, len + w * 0.65), lateriteShoulderMat);
      swMesh.position.set(mx, 0.065, mz);
      swMesh.rotation.y = angle;
      swMesh.receiveShadow = true;
      roadGroup.add(swMesh);

      // Asphalt surface
      const roadMesh = new THREE.Mesh(new THREE.BoxGeometry(w, 0.16, len + w * 0.48), asphaltMat);
      roadMesh.position.set(mx, 0.11, mz);
      roadMesh.rotation.y = angle;
      roadMesh.receiveShadow = true;
      roadGroup.add(roadMesh);

      // Junction disc
      const jDisc = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.51, w * 0.51, 0.16, 12), asphaltMat);
      jDisc.position.set(x1, 0.11, z1);
      roadGroup.add(jDisc);

      if (isMajor && len > 10) {
        const dashMat = road.t === "trunk" || road.t === "primary" ? stripeMat : whiteStripeMat;
        const count = Math.floor(len / 9.5);
        const dirX = dx / len, dirZ = dz / len;
        for (let k = 0; k < count; k++) {
          const dist = (k + 0.5) * (len / count);
          const dMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 3.2), dashMat);
          dMesh.rotation.x = -Math.PI / 2;
          dMesh.rotation.z = -angle;
          dMesh.position.set(x1 + dirX * dist, 0.21, z1 + dirZ * dist);
          roadGroup.add(dMesh);
        }
      }

      if (!road.p && len > 28 && streetLampPositions.length < 180 && rand() < 0.45) {
        const perpX = -dz / len, perpZ = dx / len;
        const lx = mx + perpX * (w * 0.5 + 1.6);
        const lz = mz + perpZ * (w * 0.5 + 1.6);
        streetLampPositions.push({ x: lx, z: lz, angle });
      }
    }
  });
  scene.add(roadGroup);

  function addBuildingBoxCollider(minX, maxX, minZ, maxZ, h) {
    const b = { minX, maxX, minZ, maxZ, h };
    buildingBoxes.push(b);
    return b;
  }

  function overlapsExistingBuilding(cx, cz, rx, rz, pad = 2.0) {
    const minX = cx - rx - pad, maxX = cx + rx + pad;
    const minZ = cz - rz - pad, maxZ = cz + rz + pad;
    for (let i = 0; i < buildingBoxes.length; i++) {
      const b = buildingBoxes[i];
      if (maxX > b.minX && minX < b.maxX && maxZ > b.minZ && minZ < b.maxZ) return true;
    }
    return false;
  }

  // ---- Real OSM Buildings ----
  (MAP.buildings || []).forEach((b, idx) => {
    if (b.pts.length < 3) return;
    const shape = makePolygonShape(b.pts);
    const geo = new THREE.ExtrudeGeometry(shape, { depth: b.h, bevelEnabled: false });
    const mat = idx % 2 === 0
      ? commercialMaterials[idx % commercialMaterials.length]
      : residentialMaterials[b.c % residentialMaterials.length];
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

  // ---- Authentic Odisha Trees (Banyan/Neem with Chabutra, Coconut Palms, Flowering Krishnachura) ----
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3d28, roughness: 0.95 });
  const palmTrunkMat = new THREE.MeshStandardMaterial({ color: 0x735943, roughness: 0.92 });
  const brickMat = new THREE.MeshStandardMaterial({ color: 0x9e4731, roughness: 0.9 });
  const foliageMats = [
    new THREE.MeshStandardMaterial({ color: 0x2d6e32, roughness: 0.88 }), // Neem green
    new THREE.MeshStandardMaterial({ color: 0x3b8038, roughness: 0.88 }), // Banyan green
    new THREE.MeshStandardMaterial({ color: 0xd9381e, roughness: 0.85 }), // Krishnachura / Gulmohar flame red!
    new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.85 }), // Sunari / Golden shower!
  ];

  function addOdishaTree(x, z, scale = 1, forceType = null) {
    const type = forceType || (rand() < 0.3 ? "palm" : rand() < 0.16 ? "flowering" : "banyan");
    const g = new THREE.Group();

    if (type === "palm") {
      // Curved Coconut Palm tree with radial fronds
      let px = 0, py = 0;
      const lean = (rand() - 0.5) * 0.25;
      for (let s = 0; s < 5; s++) {
        const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.18 * scale, 0.23 * scale, 1.45 * scale, 6), palmTrunkMat);
        seg.position.set(px, py + 0.7 * scale, 0);
        seg.rotation.z = -lean * (s + 1) * 0.35;
        seg.castShadow = true;
        g.add(seg);
        px += Math.sin(lean * (s + 1) * 0.35) * 1.3 * scale;
        py += 1.35 * scale;
      }
      for (let f = 0; f < 7; f++) {
        const frond = new THREE.Mesh(new THREE.BoxGeometry(0.45 * scale, 0.08 * scale, 2.7 * scale), foliageMats[1]);
        const fa = (f / 7) * Math.PI * 2;
        frond.position.set(px + Math.sin(fa) * 1.2 * scale, py + 0.1, Math.cos(fa) * 1.2 * scale);
        frond.rotation.y = fa;
        frond.rotation.x = 0.42;
        frond.castShadow = true;
        g.add(frond);
      }
    } else {
      // Multi-clump Banyan / Neem / Krishnachura tree
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.32 * scale, 0.52 * scale, 3.3 * scale, 7), trunkMat);
      trunk.position.y = 1.65 * scale;
      trunk.castShadow = true;
      g.add(trunk);

      // Village brick Chabutra platform around big banyan trees
      if (scale > 1.2 && rand() < 0.35) {
        const chabutra = new THREE.Mesh(new THREE.CylinderGeometry(1.7 * scale, 1.85 * scale, 0.55, 8), brickMat);
        chabutra.position.y = 0.28;
        g.add(chabutra);
      }

      const lMat = type === "flowering"
        ? (rand() < 0.65 ? foliageMats[2] : foliageMats[3])
        : foliageMats[Math.floor(rand() * 2)];

      const blobs = [
        [0, 4.3, 0, 2.4],
        [-1.3, 3.7, 0.7, 1.65],
        [1.3, 3.8, -0.6, 1.7],
        [0.4, 3.6, 1.2, 1.55],
      ];
      blobs.forEach(([bx, by, bz, br]) => {
        const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(br * scale, 1), lMat);
        crown.position.set(bx * scale, by * scale, bz * scale);
        crown.scale.y = 0.76;
        crown.castShadow = true;
        g.add(crown);
      });
    }

    g.position.set(x, 0, z);
    scene.add(g);
    removable.push({ mesh: g, x, z });
  }

  // ---- Enhanced Multi-Part Odia Buildings + Roadside Cha Stalls ----
  const sintexMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.5 }); // Black rooftop Sintex water tank!
  const concreteMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.85 });
  const awningMats = [
    new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.7 }),
    new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.7 }),
    new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.7 }),
    new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.7 }),
  ];

  function buildEnhancedOdiaBuilding(bx, bz, bw, bd, bh, rotY, isCommercial, styleIdx) {
    const g = new THREE.Group();
    const pal = BUILDING_PALETTES[styleIdx % BUILDING_PALETTES.length];
    const wallMat = isCommercial
      ? commercialMaterials[styleIdx % commercialMaterials.length]
      : residentialMaterials[styleIdx % residentialMaterials.length];
    const roofMat = new THREE.MeshStandardMaterial({ color: pal.roof, roughness: 0.88 });

    // Main structure
    const body = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), wallMat);
    body.position.y = bh * 0.5;
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);

    // Roof parapet wall (hollow rim look via raised perimeter slab + inset roof)
    const parapet = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.5, 0.85, bd + 0.5), roofMat);
    parapet.position.y = bh + 0.4;
    g.add(parapet);

    // Rooftop staircase penthouse (Mumty) + Black Sintex Water Tank!
    if (bh > 6.5) {
      const mumty = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.4, 2.8), roofMat);
      mumty.position.set(bw * 0.22, bh + 1.5, -bd * 0.18);
      mumty.castShadow = true;
      g.add(mumty);

      const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 1.35, 10), sintexMat);
      tank.position.set(-bw * 0.24, bh + 1.3, bd * 0.18);
      g.add(tank);
    }

    // Protruding 3D Odia Shop Signboard + Sloped Awning facing the road!
    if (isCommercial) {
      const board = new THREE.Mesh(
        new THREE.BoxGeometry(bw * 0.88, 1.25, 0.22),
        shopBoardMats[styleIdx % shopBoardMats.length]
      );
      board.position.set(0, 3.6, bd * 0.5 + 0.14);
      g.add(board);

      const awning = new THREE.Mesh(
        new THREE.BoxGeometry(bw * 0.92, 0.12, 1.65),
        awningMats[styleIdx % awningMats.length]
      );
      awning.position.set(0, 2.85, bd * 0.5 + 0.75);
      awning.rotation.x = 0.26;
      awning.castShadow = true;
      g.add(awning);
    }

    // Upper-floor protruding balcony facing road
    if (bh > 8.0) {
      const balSlab = new THREE.Mesh(new THREE.BoxGeometry(bw * 0.62, 0.22, 1.35), concreteMat);
      balSlab.position.set(0, 6.2, bd * 0.5 + 0.65);
      g.add(balSlab);
      const balRail = new THREE.Mesh(new THREE.BoxGeometry(bw * 0.62, 0.85, 0.12), roofMat);
      balRail.position.set(0, 6.7, bd * 0.5 + 1.25);
      g.add(balRail);
    }

    g.position.set(bx, 0, bz);
    g.rotation.y = rotY;
    return g;
  }

  function buildTeaTiffinStall(x, z, rotY) {
    const g = new THREE.Group();
    const tarpMat = awningMats[Math.floor(rand() * awningMats.length)];
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x78472a, roughness: 0.9 });
    // Counter
    const counter = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.05, 1.6), woodMat);
    counter.position.y = 0.52;
    counter.castShadow = true;
    g.add(counter);
    // 4 bamboo/iron posts
    for (const [px, pz] of [[-1.5, -0.75], [1.5, -0.75], [-1.5, 0.75], [1.5, 0.75]]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.6, 5), concreteMat);
      p.position.set(px, 1.3, pz);
      g.add(p);
    }
    // Sloped tarpaulin canopy
    const roof = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.1, 2.4), tarpMat);
    roof.position.y = 2.62;
    roof.rotation.x = 0.12;
    roof.castShadow = true;
    g.add(roof);
    // Odia stall sign strip
    const sign = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.58, 0.08), shopBoardMats[1]);
    sign.position.set(0, 2.35, 1.15);
    g.add(sign);

    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    scene.add(g);
  }

  // Populate roadsides with detailed Odia buildings, shops, tea stalls & trees
  const procGroup = new THREE.Group();
  let procCount = 0;
  for (let i = 0; i < driveableSegments.length && procCount < 420; i++) {
    const s = driveableSegments[i];
    const smx = (s.x1 + s.x2) * 0.5;
    const smz = (s.z1 + s.z2) * 0.5;
    let inMine = false;
    let nearBazar = false;
    for (let zi = 0; zi < ZONES.length; zi++) {
      const z = ZONES[zi];
      const d = Math.hypot(smx - z.pos[0], smz - z.pos[1]);
      if (z.kind === "mine" && d < z.radius * 0.85) inMine = true;
      if ((z.kind === "town" || z.kind === "palace") && d < z.radius * 1.4) nearBazar = true;
    }
    if (inMine || s.len < 18) continue;

    const dirX = (s.x2 - s.x1) / s.len;
    const dirZ = (s.z2 - s.z1) / s.len;
    const perpX = -dirZ;
    const perpZ = dirX;

    const slots = Math.floor(s.len / 22);
    for (let k = 0; k < slots; k++) {
      const t = (k + 0.5) * (s.len / slots);
      for (const side of [-1, 1]) {
        const bw = 8.5 + rand() * 8.5;
        const bd = 8 + rand() * 7.5;
        const offset = s.w * 0.5 + bd * 0.5 + 5.2 + rand() * 3.5;
        const bx = s.x1 + dirX * t + perpX * offset * side;
        const bz = s.z1 + dirZ * t + perpZ * offset * side;

        if (nearestRoadDist(bx, bz) < Math.max(bw, bd) * 0.5 + 1.8) continue;
        const rad = Math.hypot(bw, bd) * 0.45;
        if (overlapsExistingBuilding(bx, bz, rad, rad, 1.5)) continue;

        const roll = rand();
        if (roll < 0.28) {
          addOdishaTree(bx, bz, 0.95 + rand() * 0.55);
        } else if (roll < 0.34 && nearBazar) {
          const faceRoad = Math.atan2(-perpX * side, -perpZ * side);
          buildTeaTiffinStall(bx, bz, faceRoad);
          addBuildingBoxCollider(bx - 1.8, bx + 1.8, bz - 1.8, bz + 1.8, 2.7);
        } else {
          const floors = nearBazar ? (rand() < 0.45 ? 3 : 2) : (rand() < 0.25 ? 3 : 1 + Math.floor(rand() * 2));
          const bh = 3.8 + floors * 3.2;
          const isComm = nearBazar ? rand() < 0.78 : rand() < 0.42;
          const faceRoad = Math.atan2(-perpX * side, -perpZ * side);
          const bMesh = buildEnhancedOdiaBuilding(
            bx, bz, bw, bd, bh, faceRoad, isComm, Math.floor(rand() * 24)
          );
          procGroup.add(bMesh);
          const cRad = Math.min(bw, bd) * 0.5 + 0.6;
          const box = addBuildingBoxCollider(bx - cRad, bx + cRad, bz - cRad, bz + cRad, bh);
          removable.push({ mesh: bMesh, x: bx, z: bz, box });
          procCount++;
        }
      }
    }
  }
  scene.add(procGroup);

  // ---- Authentic 3D Green Indian PWD / NH Roadside Signboards in Odia + English ----
  function makePWDSignTexture(odText, enText, subOd = "ତାଳଚେର · TALCHER") {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 220;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#065f33";
    ctx.fillRect(0, 0, 512, 220);
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 10;
    ctx.strokeRect(10, 10, 492, 200);

    // Top yellow route header
    ctx.fillStyle = "#facc15";
    ctx.font = `800 24px ${ODIA_FONT}`;
    ctx.textAlign = "center";
    ctx.fillText(`↑ ${subOd}`, 256, 48);

    ctx.strokeStyle = "rgba(255,255,255,0.4)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(28, 66);
    ctx.lineTo(484, 66);
    ctx.stroke();

    // Main Odia Street Name
    ctx.fillStyle = "#ffffff";
    ctx.font = `800 38px ${ODIA_FONT}`;
    ctx.fillText(odText.slice(0, 22), 256, 122);

    // English Street Name
    ctx.fillStyle = "#dcfce7";
    ctx.font = "bold 24px Segoe UI, sans-serif";
    ctx.fillText(enText.toUpperCase().slice(0, 28), 256, 174);

    return new THREE.CanvasTexture(c);
  }

  const whitePostMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.5, metalness: 0.3 });
  pwdSignCandidates.slice(0, 34).forEach((seg) => {
    const mx = (seg.x1 + seg.x2) * 0.5;
    const mz = (seg.z1 + seg.z2) * 0.5;
    const perpX = -(seg.z2 - seg.z1) / seg.len;
    const perpZ = (seg.x2 - seg.x1) / seg.len;
    const sx = mx + perpX * (seg.w * 0.5 + 3.2);
    const sz = mz + perpZ * (seg.w * 0.5 + 3.2);
    if (overlapsExistingBuilding(sx, sz, 2, 2, 0.5)) return;

    const g = new THREE.Group();
    for (const px of [-1.8, 1.8]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 4.2, 6), whitePostMat);
      post.position.set(px, 2.1, 0);
      g.add(post);
    }
    const boardTex = makePWDSignTexture(seg.od, seg.en);
    const boardMat = new THREE.MeshStandardMaterial({ map: boardTex, roughness: 0.45 });
    const board = new THREE.Mesh(new THREE.BoxGeometry(5.2, 2.25, 0.16), boardMat);
    board.position.set(0, 3.8, 0);
    board.castShadow = true;
    g.add(board);

    g.position.set(sx, 0, sz);
    g.rotation.y = seg.angle;
    scene.add(g);
  });

  // ---- Overhead MCL Colliery & Town Welcome Gantry Arches ----
  function buildOverheadRoadArch(seg, titleOd, subtitleEn, accentHex = "#1d4ed8") {
    if (!seg) return;
    const mx = (seg.x1 + seg.x2) * 0.5;
    const mz = (seg.z1 + seg.z2) * 0.5;
    const span = seg.w + 5.6;

    const c = document.createElement("canvas");
    c.width = 1024;
    c.height = 192;
    const ctx = c.getContext("2d");
    ctx.fillStyle = accentHex;
    ctx.fillRect(0, 0, 1024, 192);
    ctx.strokeStyle = "#facc15";
    ctx.lineWidth = 12;
    ctx.strokeRect(8, 8, 1008, 176);

    ctx.fillStyle = "#fde047";
    ctx.font = `800 52px ${ODIA_FONT}`;
    ctx.textAlign = "center";
    ctx.fillText(titleOd, 512, 78);

    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 30px Segoe UI, sans-serif";
    ctx.fillText(subtitleEn, 512, 142);

    const bannerMat = new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(c), roughness: 0.4 });
    const pillarMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.5, metalness: 0.4 });

    const g = new THREE.Group();
    for (const sx of [-span * 0.5, span * 0.5]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.45, 8.8, 10), pillarMat);
      col.position.set(sx, 4.4, 0);
      col.castShadow = true;
      g.add(col);
    }
    const banner = new THREE.Mesh(new THREE.BoxGeometry(span + 1.2, 2.4, 0.55), bannerMat);
    banner.position.set(0, 7.9, 0);
    banner.castShadow = true;
    g.add(banner);

    g.position.set(mx, 0, mz);
    g.rotation.y = seg.angle;
    scene.add(g);
  }

  // ---- Authentic Kalinga Architecture: Rekha Deula + Pidha Deula Temple ----
  function buildKalingaTemple(x, z, isHingula = false) {
    const g = new THREE.Group();
    const stoneMat = new THREE.MeshStandardMaterial({
      color: isHingula ? 0xd9481e : 0xe6c38c, // Vermilion-saffron for Maa Hingula, warm Kalinga sandstone for Jagannath/Shiva
      roughness: 0.82,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: isHingula ? 0xfacc15 : 0xb85328,
      roughness: 0.7,
    });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.75, roughness: 0.25 });

    // Meghanada Pacheri (Temple Compound Boundary Wall with battlements)
    const wallMat = new THREE.MeshStandardMaterial({ color: 0xd6b88d, roughness: 0.9 });
    for (const [wx, wz, ww, wd] of [
      [0, -20, 38, 1.4],
      [-19, 0, 1.4, 40],
      [19, 0, 1.4, 40],
      [-11.5, 20, 15, 1.4],
      [11.5, 20, 15, 1.4],
    ]) {
      const w = new THREE.Mesh(new THREE.BoxGeometry(ww, 3.6, wd), wallMat);
      w.position.set(wx, 1.8, wz);
      w.castShadow = true;
      g.add(w);
    }

    // Singhadwara (Lion Entrance Gate) + 2 Golden/White Lions
    for (const sx of [-3.6, 3.6]) {
      const pier = new THREE.Mesh(new THREE.BoxGeometry(2.2, 6.2, 2.4), stoneMat);
      pier.position.set(sx, 3.1, 20);
      g.add(pier);
      // Stylized guardian Lion (Singha)
      const lion = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.6, 1.8), new THREE.MeshStandardMaterial({ color: 0xf8fafc }));
      lion.position.set(sx, 1.1, 22.1);
      g.add(lion);
    }
    const gateTop = new THREE.Mesh(new THREE.ConeGeometry(5.6, 3.6, 4), trimMat);
    gateTop.rotation.y = Math.PI / 4;
    gateTop.position.set(0, 7.8, 20);
    g.add(gateTop);

    // Aruna Stambha (sacred monolithic pillar outside Singhadwara)
    const stambha = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.38, 9.5, 10), stoneMat);
    stambha.position.set(0, 4.75, 25.5);
    g.add(stambha);
    const stambhaCap = new THREE.Mesh(new THREE.SphereGeometry(0.6, 8, 8), goldMat);
    stambhaCap.position.set(0, 9.8, 25.5);
    g.add(stambhaCap);

    // Raised Stone Plinth (Pista)
    const pista = new THREE.Mesh(new THREE.BoxGeometry(20, 1.8, 28), wallMat);
    pista.position.set(0, 0.9, -1);
    pista.receiveShadow = true;
    g.add(pista);

    // Main Sanctum: Kalinga Rekha Deula (curved stacked shikhar with Ratha projections)
    const tiers = 8;
    for (let i = 0; i < tiers; i++) {
      const f = i / tiers;
      const w = 13.5 * (1 - Math.pow(f, 1.45) * 0.62);
      const h = 3.1;
      const y = 1.8 + i * 2.85;
      const tier = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), i % 2 === 0 ? stoneMat : trimMat);
      tier.position.set(0, y + h * 0.5, -6);
      tier.castShadow = true;
      g.add(tier);
      // Central Ratha vertical rib projection
      const rib = new THREE.Mesh(new THREE.BoxGeometry(w * 0.45, h, w + 1.1), stoneMat);
      rib.position.set(0, y + h * 0.5, -6);
      g.add(rib);
      const rib2 = new THREE.Mesh(new THREE.BoxGeometry(w + 1.1, h, w * 0.45), stoneMat);
      rib2.position.set(0, y + h * 0.5, -6);
      g.add(rib2);
    }

    const topY = 1.8 + tiers * 2.85;
    // Beki (neck) + Amalaka (ribbed stone crown disc) + Kalasa + Nilachakra
    const amalaka = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.0, 1.3, 16), trimMat);
    amalaka.position.set(0, topY + 0.9, -6);
    g.add(amalaka);

    const kalasa = new THREE.Mesh(new THREE.ConeGeometry(1.4, 2.6, 12), goldMat);
    kalasa.position.set(0, topY + 2.7, -6);
    g.add(kalasa);

    const chakra = new THREE.Mesh(new THREE.TorusGeometry(1.35, 0.18, 8, 18), goldMat);
    chakra.position.set(0, topY + 5.1, -6);
    g.add(chakra);

    // Animated Saffron Patitapabana Bana (Temple Flag)!
    const flagMat = new THREE.MeshBasicMaterial({
      color: isHingula ? 0xff2a00 : 0xff6b00,
      side: THREE.DoubleSide,
    });
    const flagGeo = new THREE.BufferGeometry();
    const verts = new Float32Array([0, 0, 0, 6.5, 0.7, 0, 0, 1.8, 0]);
    flagGeo.setAttribute("position", new THREE.BufferAttribute(verts, 3));
    flagGeo.computeVertexNormals();
    const flag = new THREE.Mesh(flagGeo, flagMat);
    flag.position.set(0, topY + 4.8, -6);
    g.add(flag);
    animatedFlags.push(flag);

    // Front Jagamohana: Stepped Pyramid Pidha Deula Hall
    const jagaBase = new THREE.Mesh(new THREE.BoxGeometry(11.5, 6.5, 11.5), stoneMat);
    jagaBase.position.set(0, 5.05, 5.5);
    jagaBase.castShadow = true;
    g.add(jagaBase);
    for (let p = 0; p < 5; p++) {
      const pw = 12.2 - p * 2.1;
      const pidha = new THREE.Mesh(new THREE.BoxGeometry(pw, 1.15, pw), p % 2 === 0 ? trimMat : stoneMat);
      pidha.position.set(0, 8.8 + p * 1.1, 5.5);
      pidha.castShadow = true;
      g.add(pidha);
    }

    // Eternal Sacred Flame (Agni Kund) for Maa Hingula Pitha!
    if (isHingula) {
      const kund = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.6, 1.4, 8), trimMat);
      kund.position.set(7.5, 2.3, 6.5);
      g.add(kund);
      const fire = new THREE.Mesh(
        new THREE.ConeGeometry(1.5, 3.8, 8),
        new THREE.MeshBasicMaterial({ color: 0xff5500 })
      );
      fire.position.set(7.5, 4.6, 6.5);
      g.add(fire);
    }

    g.position.set(x, 0, z);
    scene.add(g);
    addBuildingBoxCollider(x - 19.5, x + 19.5, z - 20.5, z + 21, 28);
  }

  // ---- Grand Talcher Rajbati (Royal Palace) ----
  function buildTalcherPalace(x, z) {
    const g = new THREE.Group();
    const ivoryMat = new THREE.MeshStandardMaterial({ color: 0xfbf2df, roughness: 0.68 });
    const ochreMat = new THREE.MeshStandardMaterial({ color: 0xc97a36, roughness: 0.65 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.7, roughness: 0.3 });

    // Main heritage wings
    const main = new THREE.Mesh(new THREE.BoxGeometry(62, 13.5, 28), ivoryMat);
    main.position.y = 6.75;
    main.castShadow = true;
    main.receiveShadow = true;
    g.add(main);

    // Front Colonnade Pillars along Veranda
    for (let px = -26; px <= 26; px += 5.2) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.55, 12.8, 10), ivoryMat);
      col.position.set(px, 6.4, 15.2);
      col.castShadow = true;
      g.add(col);
    }
    const cornice = new THREE.Mesh(new THREE.BoxGeometry(64, 1.3, 33), ochreMat);
    cornice.position.set(0, 13.4, 1);
    g.add(cornice);

    // Upper Durbar Hall
    const upper = new THREE.Mesh(new THREE.BoxGeometry(36, 7.8, 18), ivoryMat);
    upper.position.y = 17.4;
    upper.castShadow = true;
    g.add(upper);

    // Central Royal Dome + Finial + 4 Corner Chhatris
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(6.8, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2),
      ochreMat
    );
    dome.position.y = 21.3;
    g.add(dome);
    const spire = new THREE.Mesh(new THREE.ConeGeometry(0.7, 3.2, 8), goldMat);
    spire.position.y = 29.2;
    g.add(spire);

    for (const [cx, cz] of [[-26, -11], [26, -11], [-26, 12], [26, 12]]) {
      const chhatri = new THREE.Mesh(new THREE.ConeGeometry(3.4, 5.2, 8), ochreMat);
      chhatri.position.set(cx, 16.6, cz);
      g.add(chhatri);
    }

    // Ornate Royal Singhadwara Gate in front of Palace
    const gateSignTex = makePWDSignTexture("ତାଳଚେର ରାଜବାଟୀ · ସିଂହଦ୍ୱାର", "TALCHER ROYAL PALACE", "ରାଜଦରବାର");
    const gateBoard = new THREE.Mesh(
      new THREE.BoxGeometry(14, 2.6, 0.4),
      new THREE.MeshStandardMaterial({ map: gateSignTex })
    );
    gateBoard.position.set(0, 9.2, 26);
    g.add(gateBoard);
    for (const gx of [-6.2, 6.2]) {
      const gp = new THREE.Mesh(new THREE.BoxGeometry(2.6, 10.5, 2.6), ochreMat);
      gp.position.set(gx, 5.25, 26);
      g.add(gp);
    }

    g.position.set(x, 0, z);
    scene.add(g);
    addBuildingBoxCollider(x - 31, x + 31, z - 15, z + 27, 25);
  }

  // ---- Rani Park, Talcher Autonomous College & Busy Chhak Rotaries ----
  function buildRaniPark(x, z) {
    const g = new THREE.Group();
    const lawn = new THREE.Mesh(
      new THREE.CircleGeometry(38, 28),
      new THREE.MeshStandardMaterial({ color: 0x3b8c40, roughness: 0.92 })
    );
    lawn.rotation.x = -Math.PI / 2;
    lawn.position.y = 0.08;
    g.add(lawn);

    // Central Circular Fountain
    const basin = new THREE.Mesh(
      new THREE.CylinderGeometry(6.5, 7.0, 1.1, 18),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0 })
    );
    basin.position.y = 0.55;
    g.add(basin);
    const pool = new THREE.Mesh(new THREE.CylinderGeometry(5.9, 5.9, 1.18, 18), waterMat);
    pool.position.y = 0.58;
    g.add(pool);
    const jet = new THREE.Mesh(
      new THREE.ConeGeometry(1.4, 5.5, 10),
      new THREE.MeshBasicMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.72 })
    );
    jet.position.y = 3.6;
    g.add(jet);

    // Rani Park Welcome Arch
    const signTex = makePWDSignTexture("ରାଣୀ ପାର୍କ, ତାଳଚେର", "RANI PARK · TALCHER", "ସ୍ୱାଗତମ୍ · WELCOME");
    const arch = new THREE.Mesh(
      new THREE.BoxGeometry(12, 2.5, 0.35),
      new THREE.MeshStandardMaterial({ map: signTex })
    );
    arch.position.set(0, 6.8, 34);
    g.add(arch);
    for (const px of [-5.5, 5.5]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.4, 7.2, 8), whitePostMat);
      p.position.set(px, 3.6, 34);
      g.add(p);
    }

    g.position.set(x, 0, z);
    scene.add(g);
    // Flowering Krishnachura & Sunari trees around park perimeter
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      addOdishaTree(x + Math.cos(a) * 30, z + Math.sin(a) * 30, 1.25, "flowering");
    }
    addBuildingBoxCollider(x - 7, x + 7, z - 7, z + 7, 4);
  }

  function buildTalcherCollege(x, z) {
    const g = new THREE.Group();
    const wallMat = residentialMaterials[3];
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.7 });
    // Main Academic Wing + 2 Side Wings
    const center = new THREE.Mesh(new THREE.BoxGeometry(44, 11.5, 13), wallMat);
    center.position.y = 5.75;
    center.castShadow = true;
    g.add(center);
    for (const sx of [-18, 18]) {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(10, 11, 22), wallMat);
      wing.position.set(sx, 5.5, 10);
      wing.castShadow = true;
      g.add(wing);
    }
    const clockTower = new THREE.Mesh(new THREE.BoxGeometry(8, 16.5, 9), trimMat);
    clockTower.position.set(0, 8.25, 2);
    g.add(clockTower);

    const signTex = makePWDSignTexture("ତାଳଚେର ସ୍ୱୟଂଶାସିତ ମହାବିଦ୍ୟାଳୟ", "TALCHER AUTONOMOUS COLLEGE", "ସ୍ଥାପିତ ୧୯୬୯ · ESTD 1969");
    const board = new THREE.Mesh(
      new THREE.BoxGeometry(15, 2.5, 0.35),
      new THREE.MeshStandardMaterial({ map: signTex })
    );
    board.position.set(0, 6.8, 23);
    g.add(board);

    g.position.set(x, 0, z);
    scene.add(g);
    addBuildingBoxCollider(x - 23, x + 23, z - 7, z + 22, 16);
  }

  function buildChhakIsland(x, z, odName, enName) {
    // Authentic Odisha Chhak rotary with red/white curb, statue pedestal & High-Mast Floodlight!
    const g = new THREE.Group();
    const curb = new THREE.Mesh(
      new THREE.CylinderGeometry(3.4, 3.6, 0.55, 16),
      new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.7 })
    );
    curb.position.y = 0.28;
    g.add(curb);
    const inner = new THREE.Mesh(
      new THREE.CylinderGeometry(2.7, 2.7, 0.75, 16),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc })
    );
    inner.position.y = 0.38;
    g.add(inner);

    // Tall High-Mast Chhak Floodlight Tower
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.32, 21, 8), whitePostMat);
    mast.position.y = 10.5;
    g.add(mast);
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(1.7, 0.22, 6, 14),
      new THREE.MeshBasicMaterial({ color: 0xfff5cc })
    );
    halo.rotation.x = Math.PI / 2;
    halo.position.y = 20.8;
    g.add(halo);

    // Chhak Name Plaque
    const tex = makePWDSignTexture(odName, enName, "ଛକ · JUNCTION");
    const plaque = new THREE.Mesh(
      new THREE.BoxGeometry(4.8, 2.0, 0.25),
      new THREE.MeshStandardMaterial({ map: tex })
    );
    plaque.position.set(0, 3.2, 0);
    g.add(plaque);

    g.position.set(x, 0, z);
    scene.add(g);
    addBuildingBoxCollider(x - 3.3, x + 3.3, z - 3.3, z + 3.3, 21);
  }

  // ---- Coalfield Mines, Coal Heaps, Excavators, Haul Dumpers & POIs ----
  const coalMat = new THREE.MeshStandardMaterial({ color: 0x18191d, roughness: 0.95 });
  const obMat = new THREE.MeshStandardMaterial({ color: 0x6b5442, roughness: 0.98 });
  const yellowSteelMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.42, metalness: 0.32 });
  const rustSteelMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.62, metalness: 0.55 });

  function buildHaulDumper(x, z, rotY) {
    const g = new THREE.Group();
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x111318, roughness: 0.9 });
    const bed = new THREE.Mesh(new THREE.BoxGeometry(5.8, 3.2, 9.0), yellowSteelMat);
    bed.position.set(0, 3.3, -0.8);
    bed.castShadow = true;
    g.add(bed);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.45, 2.6), yellowSteelMat);
    visor.position.set(0, 5.05, 4.3);
    g.add(visor);
    const load = new THREE.Mesh(new THREE.ConeGeometry(3.3, 2.3, 7), coalMat);
    load.position.set(0, 5.2, -0.8);
    g.add(load);
    const cab = new THREE.Mesh(new THREE.BoxGeometry(4.4, 2.7, 3.4), yellowSteelMat);
    cab.position.set(0, 3.1, 4.4);
    cab.castShadow = true;
    g.add(cab);
    const radGrille = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.0, 0.25), coalMat);
    radGrille.position.set(0, 2.8, 6.1);
    g.add(radGrille);
    for (const [wx, wy, wz] of [[-2.85, 1.45, 3.2], [2.85, 1.45, 3.2], [-2.85, 1.45, -2.6], [2.85, 1.45, -2.6]]) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(1.48, 1.48, 1.15, 14), tireMat);
      w.rotation.z = Math.PI / 2;
      w.position.set(wx, wy, wz);
      g.add(w);
    }
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    scene.add(g);
    addBuildingBoxCollider(x - 4.3, x + 4.3, z - 4.6, z + 4.6, 5.6);
  }

  function buildExcavator(x, z, rotY) {
    const g = new THREE.Group();
    const base = new THREE.Mesh(new THREE.BoxGeometry(7.4, 1.8, 9.2), rustSteelMat);
    base.position.y = 0.9;
    g.add(base);
    const house = new THREE.Mesh(new THREE.BoxGeometry(6.5, 4.3, 7.8), yellowSteelMat);
    house.position.set(0, 3.95, 0);
    house.castShadow = true;
    g.add(house);
    const boom = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.3, 24), rustSteelMat);
    boom.position.set(0, 12.0, 8.6);
    boom.rotation.x = -0.68;
    boom.castShadow = true;
    g.add(boom);
    const bucket = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.6, 3.4), coalMat);
    bucket.position.set(0, 4.2, 17.5);
    g.add(bucket);
    const beacon = new THREE.Mesh(
      new THREE.SphereGeometry(0.68, 8, 6),
      new THREE.MeshBasicMaterial({ color: 0xff3b30 })
    );
    beacon.position.set(0, 6.7, -2.0);
    g.add(beacon);
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    scene.add(g);
    addBuildingBoxCollider(x - 4.8, x + 4.8, z - 5.2, z + 5.2, 6.5);
  }

  function buildCoalSilo(x, z, height = 28) {
    const g = new THREE.Group();
    const silo = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 6.1, height, 16), rustSteelMat);
    silo.position.y = height * 0.5;
    silo.castShadow = true;
    g.add(silo);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(6.7, 5.9, 2.3, 16), yellowSteelMat);
    cap.position.y = height + 1.0;
    g.add(cap);
    // Inclined coal conveyor chute
    const chute = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.0, height * 1.35), rustSteelMat);
    chute.position.set(0, height * 0.48, -height * 0.52);
    chute.rotation.x = 0.62;
    g.add(chute);
    const light = new THREE.Mesh(
      new THREE.SphereGeometry(0.75, 8, 6),
      new THREE.MeshBasicMaterial({ color: 0xff453a })
    );
    light.position.y = height + 3.0;
    g.add(light);
    g.position.set(x, 0, z);
    scene.add(g);
    addBuildingBoxCollider(x - 6.2, x + 6.2, z - 6.2, z + 6.2, height);
  }

  // Place Zone Architecture & MCL Road Gantry Arches
  ZONES.forEach((zone) => {
    const [zx, zz] = zone.pos;
    const nearSeg = findNearestRoadSeg(zx, zz);

    if (zone.kind === "mine") {
      // Stepped Open-Cast Pit Benches
      for (let b = 0; b < 3; b++) {
        const ring = new THREE.Mesh(
          new THREE.CircleGeometry(zone.radius * (0.86 - b * 0.22), 24),
          BHARATPUR.cutPitOpening(new THREE.MeshStandardMaterial({
            color: b === 2 ? 0x18191c : b === 1 ? 0x2c2723 : 0x453b33,
            roughness: 0.99,
          }))
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(zx, 0.03 + b * 0.015, zz);
        scene.add(ring);
      }

      for (let h = 0; h < 7; h++) {
        const ang = (h / 7) * Math.PI * 2 + rand() * 0.4;
        const dist = 68 + rand() * (zone.radius * 0.56);
        const hx = zx + Math.cos(ang) * dist;
        const hz = zz + Math.sin(ang) * dist;
        if (nearestRoadDist(hx, hz) < 28) continue;
        const r = 19 + rand() * 24;
        const ht = 13 + rand() * 20;
        if (BHARATPUR.nearPit(hx, hz, r + 14) || COLONY.inArea(hx - r, hz)) continue;
        const heap = new THREE.Mesh(new THREE.ConeGeometry(r, ht, 8), h % 2 === 0 ? coalMat : obMat);
        heap.position.set(hx, ht * 0.5, hz);
        heap.castShadow = true;
        scene.add(heap);
        addBuildingBoxCollider(hx - r * 0.55, hx + r * 0.55, hz - r * 0.55, hz + r * 0.55, ht);
      }

      for (let d = 0; d < 2; d++) {
        const ang = rand() * Math.PI * 2;
        const dx = zx + Math.cos(ang) * (44 + d * 36);
        const dz = zz + Math.sin(ang) * (44 + d * 36);
        if (nearestRoadDist(dx, dz) > 12) buildHaulDumper(dx, dz, ang + 1.2);
      }
      if (nearestRoadDist(zx + 56, zz - 46) > 12) buildExcavator(zx + 56, zz - 46, 0.8);
      if (nearestRoadDist(zx - 66, zz + 52) > 14) buildCoalSilo(zx - 66, zz + 52, 27);
      buildOverheadRoadArch(nearSeg, `${zone.od} · MCL`, `MAHANADI COALFIELDS LTD · ${zone.name.toUpperCase()}`, "#991b1b");
    } else if (zone.kind === "colliery") {
      if (nearestRoadDist(zx + 50, zz - 40) > 12) buildCoalSilo(zx + 50, zz - 40, 23);
      if (nearestRoadDist(zx - 46, zz + 40) > 12) buildHaulDumper(zx - 46, zz + 40, 0.5);
      buildOverheadRoadArch(nearSeg, `${zone.od} · ଏମ୍.ସି.ଏଲ୍`, `MCL · ${zone.name.toUpperCase()}`, "#1e40af");
    } else if (zone.id === "palace") {
      const px = nearestRoadDist(zx + 28, zz - 30) > 22 ? zx + 28 : zx + 72;
      const pz = nearestRoadDist(zx + 28, zz - 30) > 22 ? zz - 30 : zz - 62;
      buildTalcherPalace(px, pz);
      buildOverheadRoadArch(nearSeg, "ବଡ଼ଦାଣ୍ଡ ଓ ରାଜବାଟୀକୁ ସ୍ୱାଗତ", "WELCOME TO TALCHER RAJBATI & BADADANDA", "#92400e");
    } else if (zone.id === "hatatota") {
      buildOverheadRoadArch(nearSeg, "ତାଳଚେର ପୌରପରିଷଦ · ହାଟତୋଟା ବଜାର", "TALCHER MUNICIPALITY · HATATOTA BAZAR", "#065f46");
    }
  });

  // Place Curated Local Talcher Landmarks (Jagannath Temple, Maa Hingula Pitha, Paschimeswar, Rani Park, College, Chhaks!)
  POIS.forEach((poi) => {
    let [px, pz] = poi.pos;
    if (poi.kind === "temple" || poi.kind === "hingula_temple") {
      if (nearestRoadDist(px, pz) < 24) { px += 34; pz -= 34; }
      buildKalingaTemple(px, pz, poi.kind === "hingula_temple");
    } else if (poi.kind === "park_gate") {
      if (nearestRoadDist(px, pz) < 38) { px -= 44; pz -= 42; }
      buildRaniPark(px, pz);
    } else if (poi.kind === "college") {
      if (nearestRoadDist(px, pz) < 28) { px -= 36; pz += 32; }
      buildTalcherCollege(px, pz);
    } else if (poi.kind === "chhak") {
      // Place slightly off road centerline if needed so cars can circle around it
      buildChhakIsland(px + 8, pz + 8, poi.od, poi.name);
    }
  });

  // Scatter lush tropical Odisha trees
  for (let i = 0; i < 110; i++) {
    const a = rand() * Math.PI * 2;
    const d = 120 + rand() * 1600;
    const tx = 1200 + Math.cos(a) * d;
    const tz = Math.sin(a) * d * 0.7;
    if (nearestRoadDist(tx, tz) > 8 && !overlapsExistingBuilding(tx, tz, 3, 3, 2)) {
      addOdishaTree(tx, tz, 1.0 + rand() * 0.65);
    }
  }

  // ---- Street Lamps ----
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x3f4752, roughness: 0.6, metalness: 0.5 });
  const lampBulbMat = new THREE.MeshBasicMaterial({ color: 0xffe9a8 });
  const lampGroup = new THREE.Group();
  streetLampPositions.forEach((lp) => {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 6.8, 6), poleMat);
    pole.position.set(lp.x, 3.4, lp.z);
    lampGroup.add(pole);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 1.6), poleMat);
    arm.position.set(lp.x, 6.7, lp.z);
    arm.rotation.y = lp.angle + Math.PI * 0.5;
    lampGroup.add(arm);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 6), lampBulbMat);
    bulb.position.set(lp.x, 6.65, lp.z);
    lampGroup.add(bulb);
  });
  scene.add(lampGroup);

  // ---- Bilingual Odia + English Sky Beacons ----
  function makeBilingualBeacon(odText, enText, borderHex = "#fbbf24", large = false) {
    const c = document.createElement("canvas");
    c.width = 640;
    c.height = 148;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "rgba(15, 23, 42, 0.88)";
    ctx.beginPath();
    ctx.roundRect(10, 10, 620, 128, 28);
    ctx.fill();
    ctx.strokeStyle = borderHex;
    ctx.lineWidth = large ? 6 : 4;
    ctx.stroke();

    if (odText) {
      ctx.fillStyle = "#fde047";
      ctx.font = `800 ${large ? 36 : 30}px ${ODIA_FONT}`;
      ctx.textAlign = "center";
      ctx.fillText(odText.slice(0, 26), 320, 60);

      ctx.fillStyle = "#f8fafc";
      ctx.font = `bold ${large ? 23 : 20}px Segoe UI, sans-serif`;
      ctx.fillText(enText.slice(0, 32), 320, 108);
    } else {
      ctx.fillStyle = "#f8fafc";
      ctx.font = "bold 30px Segoe UI, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(enText.slice(0, 28), 320, 84);
    }

    const tex = new THREE.CanvasTexture(c);
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
    const sp = new THREE.Sprite(mat);
    sp.scale.set(large ? 58 : 34, large ? 13.4 : 7.8, 1);
    return sp;
  }

  (MAP.landmarks || []).forEach((lm) => {
    const [lx, lz] = lm.pos;
    if (lx < BOUNDS.minX - 200 || lx > BOUNDS.maxX + 200 || lz < BOUNDS.minZ - 200 || lz > BOUNDS.maxZ + 200) return;
    const isFeatured = !!lm.featured;
    if (!isFeatured && (COLONY.inArea(lx, lz) || /Kalakendra|Kalyan Mandap|RED LEAF/.test(lm.name))) return; // real buildings with signboards stand here
    const col = lm.type === "mine" ? "#ef4444" : lm.type === "colliery" ? "#fb923c" : lm.type.includes("temple") ? "#f97316" : "#fbbf24";
    const sp = makeBilingualBeacon(lm.od || "", lm.name, col, isFeatured);
    sp.position.set(lx, isFeatured ? 56 : 26, lz);
    if (lm.name.startsWith("Bharatpur &")) sp.position.set(BHARATPUR.PIT.cx, 56, BHARATPUR.PIT.cz);
    scene.add(sp);
  });

  // ---- Sculpted Detailed 3D Vehicles (SUV, Police Bolero, Bajaj Auto, Coal Hyva Tipper, Odisha Bus) ----
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x181c22, roughness: 0.75 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.85, roughness: 0.18 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x13283c, roughness: 0.12, metalness: 0.75 });
  const playerPlateMat = new THREE.MeshBasicMaterial({ map: createPlateTexture("OD 19 X 7591", false) });
  const commPlateMat = new THREE.MeshBasicMaterial({ map: createPlateTexture("OD 19 T 4208", true) });

  function makeDetailedWheel(radius = 0.4, width = 0.3) {
    const wg = new THREE.Group();
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, width, 16), darkMat);
    tire.rotation.z = Math.PI / 2;
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.6, radius * 0.6, width + 0.02, 10), chromeMat);
    rim.rotation.z = Math.PI / 2;
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.2, radius * 0.2, width + 0.04, 8), darkMat);
    hub.rotation.z = Math.PI / 2;
    wg.add(tire, rim, hub);
    return wg;
  }

  function buildVehicleMesh(kind = "suv", colorHex = 0xf59e0b) {
    const g = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.28, metalness: 0.42 });
    const wheels = [];

    if (kind === "auto") {
      // Detailed Odisha Bajaj Auto-Rickshaw (green body, curved front shield, black/yellow soft canopy)
      const greenMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.45 });
      const yellowMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.45 });
      const hoodMat = new THREE.MeshStandardMaterial({ color: 0x1f2421, roughness: 0.85 });

      const tub = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.68, 2.2), greenMat);
      tub.position.set(0, 0.62, -0.25);
      tub.castShadow = true;
      g.add(tub);

      const frontCowl = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.62, 1.05, 12), yellowMat);
      frontCowl.position.set(0, 0.78, 0.92);
      g.add(frontCowl);

      const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.56, 0.08), glassMat);
      windshield.position.set(0, 1.34, 0.86);
      windshield.rotation.x = -0.15;
      g.add(windshield);

      const canopy = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.16, 2.25), hoodMat);
      canopy.position.set(0, 1.72, -0.12);
      canopy.castShadow = true;
      g.add(canopy);
      const backCurtain = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.78, 0.1), hoodMat);
      backCurtain.position.set(0, 1.32, -1.22);
      g.add(backCurtain);

      // Single round chrome headlamp
      const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.12, 12), new THREE.MeshBasicMaterial({ color: 0xfff7cc }));
      lamp.rotation.x = Math.PI / 2;
      lamp.position.set(0, 0.82, 1.44);
      g.add(lamp);

      const fw = makeDetailedWheel(0.28, 0.2);
      fw.position.set(0, 0.28, 1.2);
      g.add(fw);
      for (const sx of [-0.68, 0.68]) {
        const rw = makeDetailedWheel(0.29, 0.22);
        rw.position.set(sx, 0.29, -0.92);
        g.add(rw);
      }
      g.userData = { wheels: [], sirenRed: null, sirenBlue: null };
      return g;
    }

    if (kind === "hyva") {
      // Iconic 10-Wheeler Indian Coal Tipper Truck (Hyva) carrying Talcher coal!
      const cabMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.4, metalness: 0.25 });
      const bedMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.7, metalness: 0.35 });

      const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.38, 8.2), darkMat);
      chassis.position.y = 0.72;
      g.add(chassis);

      // Cab + Indian painted crown brow
      const cab = new THREE.Mesh(new THREE.BoxGeometry(2.45, 2.05, 2.2), cabMat);
      cab.position.set(0, 1.85, 2.85);
      cab.castShadow = true;
      g.add(cab);
      const glass = new THREE.Mesh(new THREE.BoxGeometry(2.22, 0.78, 0.1), glassMat);
      glass.position.set(0, 2.22, 3.94);
      g.add(glass);
      const grille = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.72, 0.12), darkMat);
      grille.position.set(0, 1.32, 3.95);
      g.add(grille);
      const crown = new THREE.Mesh(new THREE.BoxGeometry(2.48, 0.46, 0.4), shopBoardMats[0]);
      crown.position.set(0, 3.05, 3.78);
      g.add(crown);

      // Ribbed dump tipper box + heaped black coal
      const dump = new THREE.Mesh(new THREE.BoxGeometry(2.55, 1.85, 5.4), bedMat);
      dump.position.set(0, 1.82, -1.15);
      dump.castShadow = true;
      g.add(dump);
      const coalLoad = new THREE.Mesh(new THREE.ConeGeometry(1.55, 1.15, 6), coalMat);
      coalLoad.scale.set(0.85, 1, 1.8);
      coalLoad.position.set(0, 3.15, -1.15);
      g.add(coalLoad);

      const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.24), commPlateMat);
      plate.position.set(0, 0.88, 3.97);
      g.add(plate);

      for (const wz of [2.8, -1.6, -2.95]) {
        for (const sx of [-1.22, 1.22]) {
          const w = makeDetailedWheel(0.54, 0.38);
          w.position.set(sx, 0.54, wz);
          g.add(w);
        }
      }
      g.userData = { wheels: [], sirenRed: null, sirenBlue: null };
      return g;
    }

    if (kind === "bus") {
      // Odisha Town Bus (Talcher - Angul)
      const busMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.35 });
      const stripe = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 });
      const body = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.55, 8.8), busMat);
      body.position.y = 1.72;
      body.castShadow = true;
      g.add(body);
      const band = new THREE.Mesh(new THREE.BoxGeometry(2.64, 0.38, 8.82), stripe);
      band.position.y = 1.35;
      g.add(band);
      const winBand = new THREE.Mesh(new THREE.BoxGeometry(2.63, 0.86, 7.6), glassMat);
      winBand.position.set(0, 2.18, -0.1);
      g.add(winBand);
      const frontWin = new THREE.Mesh(new THREE.BoxGeometry(2.38, 1.05, 0.1), glassMat);
      frontWin.position.set(0, 2.12, 4.41);
      g.add(frontWin);
      const dest = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.38, 0.1), shopBoardMats[3]);
      dest.position.set(0, 2.8, 4.42);
      g.add(dest);

      for (const wz of [2.7, -2.5]) {
        for (const sx of [-1.26, 1.26]) {
          const w = makeDetailedWheel(0.52, 0.36);
          w.position.set(sx, 0.52, wz);
          g.add(w);
        }
      }
      g.userData = { wheels: [], sirenRed: null, sirenBlue: null };
      return g;
    }

    // Sculpted Modern Indian SUV / Sports Crossover (Player, Police Bolero, Sedan traffic)
    const isPolice = kind === "police";
    const mainMat = isPolice
      ? new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.32, metalness: 0.25 })
      : bodyMat;

    // Lower cladding + bumpers
    const underbody = new THREE.Mesh(new THREE.BoxGeometry(2.12, 0.32, 4.66), darkMat);
    underbody.position.y = 0.44;
    g.add(underbody);

    // Main sculpted lower body
    const lower = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.62, 4.54), mainMat);
    lower.position.y = 0.82;
    lower.castShadow = true;
    lower.receiveShadow = true;
    g.add(lower);

    // Police blue/red Odisha Police side stripe
    if (isPolice) {
      const pStripe = new THREE.Mesh(
        new THREE.BoxGeometry(2.11, 0.22, 4.48),
        new THREE.MeshBasicMaterial({ color: 0x1d4ed8 })
      );
      pStripe.position.y = 0.84;
      g.add(pStripe);
    }

    // Sculpted raised hood power-bulge
    const hood = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.12, 1.48), mainMat);
    hood.position.set(0, 1.15, 1.32);
    g.add(hood);

    // Wraparound dark glass greenhouse + painted roof
    const greenhouse = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.58, 2.42), glassMat);
    greenhouse.position.set(0, 1.38, -0.18);
    greenhouse.castShadow = true;
    g.add(greenhouse);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.1, 2.15), mainMat);
    roof.position.set(0, 1.69, -0.22);
    g.add(roof);

    // Roof rails + side wing mirrors
    for (const sx of [-0.74, 0.74]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.08, 1.85), darkMat);
      rail.position.set(sx, 1.76, -0.25);
      g.add(rail);
    }
    for (const sx of [-1.12, 1.12]) {
      const mir = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.15, 0.14), mainMat);
      mir.position.set(sx, 1.22, 0.72);
      g.add(mir);
    }

    // Front honeycomb grille + silver skid plate + OD-19 Number Plate
    const grille = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.34, 0.08), darkMat);
    grille.position.set(0, 0.84, 2.28);
    g.add(grille);
    const chromeBar = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.07, 0.1), chromeMat);
    chromeBar.position.set(0, 0.94, 2.29);
    g.add(chromeBar);
    const skid = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.14, 0.1), chromeMat);
    skid.position.set(0, 0.36, 2.32);
    g.add(skid);

    const pMat = kind === "player" ? playerPlateMat : commPlateMat;
    const fPlate = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.19), pMat);
    fPlate.position.set(0, 0.54, 2.34);
    g.add(fPlate);
    const rPlate = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.19), pMat);
    rPlate.rotation.y = Math.PI;
    rPlate.position.set(0, 0.62, -2.34);
    g.add(rPlate);

    // LED DRL Headlights + Full-width LED Taillight Bar
    const hlMat = new THREE.MeshBasicMaterial({ color: 0xfffbeb });
    for (const sx of [-0.76, 0.76]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.18, 0.1), hlMat);
      hl.position.set(sx, 0.92, 2.28);
      g.add(hl);
    }
    const tailBar = new THREE.Mesh(
      new THREE.BoxGeometry(1.88, 0.15, 0.09),
      new THREE.MeshBasicMaterial({ color: 0xff1e27 })
    );
    tailBar.position.set(0, 0.94, -2.28);
    g.add(tailBar);

    if (!isPolice) {
      const spoiler = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.09, 0.36), darkMat);
      spoiler.position.set(0, 1.72, -1.36);
      g.add(spoiler);
    }

    let sirenRed = null, sirenBlue = null;
    if (isPolice) {
      sirenRed = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.17, 0.28), new THREE.MeshBasicMaterial({ color: 0xff1e42 }));
      sirenRed.position.set(-0.36, 1.82, -0.1);
      g.add(sirenRed);
      sirenBlue = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.17, 0.28), new THREE.MeshBasicMaterial({ color: 0x1e88ff }));
      sirenBlue.position.set(0.36, 1.82, -0.1);
      g.add(sirenBlue);
    }

    const wheelPos = [
      [-1.04, 0.41, 1.42],
      [1.04, 0.41, 1.42],
      [-1.04, 0.41, -1.38],
      [1.04, 0.41, -1.38],
    ];
    wheelPos.forEach(([wx, wy, wz], idx) => {
      const wg = makeDetailedWheel(0.41, 0.3);
      wg.position.set(wx, wy, wz);
      wg.userData.isFront = idx < 2;
      g.add(wg);
      wheels.push(wg);
    });

    g.userData = { wheels, sirenRed, sirenBlue };
    return g;
  }

  // ---- Player Car (`OD 19 X 7591`) ----
  const playerMesh = buildVehicleMesh("player", 0xf59e0b);
  const headSpot = new THREE.SpotLight(0xfff4cc, 0, 92, Math.PI / 5, 0.55, 1.1);
  headSpot.position.set(0, 1.05, 2.1);
  headSpot.target.position.set(0, 0.2, 28);
  playerMesh.add(headSpot, headSpot.target);

  const flameMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0 });
  const flameGeo = new THREE.ConeGeometry(0.18, 1.5, 8);
  flameGeo.rotateX(-Math.PI / 2);
  const flameL = new THREE.Mesh(flameGeo, flameMat);
  flameL.position.set(-0.58, 0.42, -2.95);
  const flameR = new THREE.Mesh(flameGeo, flameMat);
  flameR.position.set(0.58, 0.42, -2.95);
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
  playerMesh.rotation.order = "YXZ";
  playerMesh.rotation.y = player.angle;

  // ---- Animated Roadside Pedestrians (Townsfolk) ----
  const PED_SHIRTS = [0xef4444, 0xf59e0b, 0x10b981, 0x3b82f6, 0xd946ef, 0xf97316, 0xf8fafc];
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xc6865c, roughness: 0.8 });
  const pantMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 });

  function spawnPedestrians(count = 36, pool = driveableSegments) {
    for (let i = 0; i < count && pool.length > 0; i++) {
      const seg = pool[Math.floor(rand() * pool.length)];
      if (seg.len < 16) continue;
      const g = new THREE.Group();
      const shirtMat = new THREE.MeshStandardMaterial({ color: PED_SHIRTS[i % PED_SHIRTS.length], roughness: 0.8 });
      const torso = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.68, 0.26), shirtMat);
      torso.position.y = 1.12;
      torso.castShadow = true;
      g.add(torso);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.19, 8, 8), skinMat);
      head.position.y = 1.65;
      g.add(head);
      const legL = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.72, 0.18), pantMat);
      legL.position.set(-0.12, 0.42, 0);
      const legR = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.72, 0.18), pantMat);
      legR.position.set(0.12, 0.42, 0);
      g.add(legL, legR);

      scene.add(g);
      pedestrians.push({
        mesh: g,
        legL,
        legR,
        seg,
        t: rand(),
        dir: rand() < 0.5 ? 1 : -1,
        side: rand() < 0.5 ? 1 : -1,
        phase: rand() * 6.28,
      });
    }
  }
  spawnPedestrians();

  // ---- Smoke Particles ----
  const particles = [];
  const pGeo = new THREE.SphereGeometry(0.35, 6, 5);
  function spawnSmoke(x, z, color = 0xdbe4ee) {
    if (particles.length > 70) return;
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.55 });
    const m = new THREE.Mesh(pGeo, mat);
    m.position.set(x + (rand() - 0.5) * 0.4, groundH(x, z) + 0.25, z + (rand() - 0.5) * 0.4);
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

  const checkpoint = { x: 0, z: 0, name: "" };
  function pickNewCheckpoint() {
    if (!driveableSegments.length) return;
    let chosen = null;
    for (let tries = 0; tries < 30; tries++) {
      const s = driveableSegments[Math.floor(rand() * driveableSegments.length)];
      const mx = (s.x1 + s.x2) * 0.5;
      const mz = (s.z1 + s.z2) * 0.5;
      const dist = Math.hypot(mx - player.x, mz - player.z);
      if (dist > 160 && dist < 980) {
        chosen = { x: mx, z: mz, name: `${s.od} · ${s.en}` };
        break;
      }
    }
    if (!chosen) {
      const s = driveableSegments[Math.floor(rand() * driveableSegments.length)];
      chosen = { x: (s.x1 + s.x2) * 0.5, z: (s.z1 + s.z2) * 0.5, name: `${s.od} · ${s.en}` };
    }
    checkpoint.x = chosen.x;
    checkpoint.z = chosen.z;
    checkpoint.name = chosen.name;
    cpGroup.position.set(checkpoint.x, groundH(checkpoint.x, checkpoint.z), checkpoint.z);
    missionText.textContent = `ଲକ୍ଷ୍ୟ · ${checkpoint.name}`;
  }
  pickNewCheckpoint();

  // ---- Rich Authentic Odisha Traffic (Bajaj Autos, Coal Hyva Tippers, Buses & Cars!) ----
  const CAR_COLORS = [0xf8fafc, 0x2563eb, 0xdc2626, 0x475569, 0x059669, 0x7c3aed];
  const traffic = [];
  function spawnTrafficVehicle(idx) {
    if (!driveableSegments.length) return;
    let kind = "suv";
    let color = CAR_COLORS[idx % CAR_COLORS.length];
    let speed = 13 + rand() * 7;

    if (idx % 4 === 0) {
      kind = "auto";
      speed = 9 + rand() * 4;
    } else if (idx % 5 === 1) {
      kind = "hyva"; // Coal Tipper Truck!
      color = idx % 2 === 0 ? 0xea580c : 0xb45309;
      speed = 10 + rand() * 4.5;
    } else if (idx % 9 === 2) {
      kind = "bus";
      speed = 11 + rand() * 4;
    }

    const mesh = buildVehicleMesh(kind, color);
    const seg = driveableSegments[Math.floor(rand() * driveableSegments.length)];
    const dir = rand() < 0.5 ? 1 : -1;
    const t = rand();
    const x = seg.x1 + (seg.x2 - seg.x1) * t;
    const z = seg.z1 + (seg.z2 - seg.z1) * t;
    scene.add(mesh);
    traffic.push({
      mesh, seg, dir, t, speed, x, z,
      angle: dir > 0 ? seg.angle : seg.angle + Math.PI,
      radius: kind === "hyva" || kind === "bus" ? 3.8 : 2.9,
    });
  }
  for (let i = 0; i < 28; i++) spawnTrafficVehicle(i);

  // ---- Odisha Police Cruisers ----
  const police = [];
  function syncPoliceCount() {
    const target = Math.min(wantedLevel, 4);
    while (police.length < target) {
      const mesh = buildVehicleMesh("police", 0xf8fafc);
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

  // ---- HUD Helpers ----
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
      showToast(`★ ଓଡ଼ିଶା ପୋଲିସ · WANTED LEVEL ${nextLvl}!`, 2.0);
    }
  }

  function resetCarOnRoad() {
    const best = findNearestRoadSeg(player.x, player.z);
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
    showToast("ରାସ୍ତାକୁ ଫେରିଲେ · RESET TO ROAD", 1.3);
  }

  function applyTimeMode() {
    const mode = TIME_MODES[timeModeIdx];
    timeModeEl.textContent = mode;
    if (mode === "DAY") {
      scene.background.setHex(0x88c4ea);
      scene.fog.color.setHex(0x9dcce8);
      scene.fog.density = 0.00125;
      sunLight.color.setHex(0xfff4db);
      sunLight.intensity = 1.42;
      hemiLight.color.setHex(0xe4f3ff);
      hemiLight.groundColor.setHex(0x6b6048);
      hemiLight.intensity = 0.82;
      headSpot.intensity = 0;
      lampBulbMat.color.setHex(0xd9ccb2);
    } else if (mode === "SUNSET") {
      scene.background.setHex(0xe8854e);
      scene.fog.color.setHex(0xd97950);
      scene.fog.density = 0.0016;
      sunLight.color.setHex(0xffab61);
      sunLight.intensity = 1.18;
      hemiLight.color.setHex(0xffb88c);
      hemiLight.groundColor.setHex(0x3b2c32);
      hemiLight.intensity = 0.58;
      headSpot.intensity = 14;
      lampBulbMat.color.setHex(0xffe194);
    } else {
      scene.background.setHex(0x090f1f);
      scene.fog.color.setHex(0x0b1224);
      scene.fog.density = 0.0019;
      sunLight.color.setHex(0x7aa2ff);
      sunLight.intensity = 0.42;
      hemiLight.color.setHex(0x2d3f66);
      hemiLight.groundColor.setHex(0x0b0f18);
      hemiLight.intensity = 0.36;
      headSpot.intensity = 30;
      lampBulbMat.color.setHex(0xfff1a8);
    }
  }
  applyTimeMode();

  // ---- Zone Fast-Travel UI (Odia + English) ----
  const zoneBar = document.getElementById("zone-bar");
  const zoneChips = [];
  function teleportToZone(idx) {
    const z = ZONES[idx];
    if (!z) return;
    const best = findNearestRoadSeg(z.pos[0], z.pos[1]);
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
    streetOdEl.textContent = z.od;
    streetEnEl.textContent = z.name;
    showToast(`${z.od} · ${z.name.toUpperCase()}`, 2.0);
  }

  if (zoneBar) {
    ZONES.forEach(addZoneChip);
  }
  function addZoneChip(z, idx) {
      const btn = document.createElement("button");
      btn.className = `zone-chip ${z.kind === "mine" ? "mine" : ""}`;
      const shortOd = z.od.split(" ଓ ")[0].replace(" କୋଲିୟରୀ", "").replace(" ଖଣି", "");
      btn.innerHTML = `<kbd>${(idx + 1) % 10}</kbd>${shortOd}`;
      btn.title = `${z.od} · ${z.name} (Key ${(idx + 1) % 10})`;
      btn.addEventListener("click", () => {
        audio.init();
        teleportToZone(idx);
      });
      zoneBar.appendChild(btn);
      zoneChips.push(btn);
  }

  // ---- Bharatpur: mine, then colony and market ----
  const areaCtx = {
    THREE, scene, rand, player, playerMesh, zones: ZONES,
    roadSegments, driveableSegments, buildingBoxes, removable, animatedFlags, lampBulbMat,
    addCollider: addBuildingBoxCollider, overlapsBuilding: overlapsExistingBuilding,
    nearestRoadDist, pointToSegDistSq, addTree: addOdishaTree,
    makeSign: makePWDSignTexture, buildArch: buildOverheadRoadArch,
    toast: showToast, cash: addCash, timeMode: () => timeModeIdx,
    horn: () => audio.playHorn(), chime: () => audio.playCheckpoint(),
    crash: (v = 0.5) => { audio.playCrash(v); shakeTime = 0.25; shakeMag = 0.5; },
    makeShop: createShopBoardTexture, buildVehicle: buildVehicleMesh, addPeople: spawnPedestrians, findRoad: findNearestRoadSeg,
    addZone: (z) => { ZONES.push(z); addZoneChip(z, ZONES.length - 1); },
  };
  bharatpur = BHARATPUR.install(areaCtx);
  const colony = COLONY.install(areaCtx);

  // ---- Garage: SUV or first-person sedan ----
  const sedan = window.SedanFPS.install({ THREE, playerMesh, renderer, camera, minimapCanvas, plateMat: playerPlateMat, keep: [headSpot, headSpot.target, flameL, flameR] });
  function setCar(useSedan) {
    sedan.setActive(useSedan);
    camModeIdx = useSedan ? 3 : 0;
    showToast(useSedan ? "ସାରଥି ସେଡାନ୍ · SARATHI SEDAN, FPS VIEW" : "SUV", 1.8);
  }
  function cycleCamera() {
    camModeIdx = (camModeIdx + 1) % (sedan.active ? 4 : 3);
    showToast(`CAM: ${CAMERA_MODES[camModeIdx]}`, 1.1);
  }

  // ---- Events ----
  playBtn.addEventListener("click", () => {
    started = true;
    startOverlay.classList.add("hidden");
    hud.classList.remove("hidden");
    audio.init();
    showToast("ତାଳଚେରକୁ ସ୍ୱାଗତ · WELCOME TO TALCHER!", 2.5);
  });

  window.addEventListener("keydown", (e) => {
    const code = e.code;
    keys[code] = true;
    if (!started) {
      if (code === "Enter" || code === "Space") playBtn.click();
      return;
    }
    if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(code)) e.preventDefault();

    if (code.startsWith("Digit")) {
      const n = parseInt(code.slice(5), 10) || 10;
      if (n >= 1 && n <= ZONES.length) teleportToZone(n - 1);
    } else if (code === "KeyC") {
      cycleCamera();
    } else if (code === "KeyV") {
      setCar(!sedan.active);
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

  window.addEventListener("keyup", (e) => { keys[e.code] = false; });

  document.getElementById("btn-time").addEventListener("click", () => {
    timeModeIdx = (timeModeIdx + 1) % TIME_MODES.length;
    applyTimeMode();
  });
  document.getElementById("btn-cam").addEventListener("click", () => {
    cycleCamera();
  });
  document.getElementById("btn-audio").addEventListener("click", () => {
    const m = audio.toggleMute();
    document.getElementById("btn-audio").textContent = m ? "🔇" : "🔊";
  });
  document.getElementById("btn-car").addEventListener("click", () => setCar(!sedan.active));
  document.getElementById("play-fps-btn").addEventListener("click", () => {
    playBtn.click();
    setCar(true);
    teleportToZone(ZONES.length - 1);
  });
  document.getElementById("btn-reset").addEventListener("click", resetCarOnRoad);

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

  function resolveBuildingCollision(entity, radius = 1.65) {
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

  // ---- Minimap ----
  function drawMinimap() {
    const w = minimapCanvas.width;
    const h = minimapCanvas.height;
    const cx = w * 0.5;
    const cy = h * 0.5;
    const scale = 0.14;

    miniCtx.clearRect(0, 0, w, h);
    miniCtx.fillStyle = "#0e1726";
    miniCtx.fillRect(0, 0, w, h);

    miniCtx.save();
    miniCtx.translate(cx, cy);
    miniCtx.rotate(player.angle + Math.PI);

    const toM = (x, z) => [(x - player.x) * scale, (z - player.z) * scale];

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

    miniCtx.fillStyle = "#94a3b8";
    traffic.forEach((tr) => {
      const [tx, ty] = toM(tr.x, tr.z);
      if (Math.hypot(tx, ty) < 120) miniCtx.fillRect(tx - 1.5, ty - 1.5, 3, 3);
    });

    ZONES.forEach((z) => {
      const [zx, zy] = toM(z.pos[0], z.pos[1]);
      if (Math.hypot(zx, zy) < 110) {
        miniCtx.fillStyle = z.color || "#fbbf24";
        miniCtx.beginPath();
        miniCtx.arc(zx, zy, 3.4, 0, Math.PI * 2);
        miniCtx.fill();
      }
    });

    police.forEach((p, idx) => {
      const [px, py] = toM(p.x, p.z);
      miniCtx.fillStyle = (Math.floor(performance.now() / 160) + idx) % 2 === 0 ? "#ef4444" : "#3b82f6";
      miniCtx.beginPath();
      miniCtx.arc(px, py, 3.8, 0, Math.PI * 2);
      miniCtx.fill();
    });

    bharatpur.markers().forEach((mk) => {
      const [bx0, by0] = toM(mk.x, mk.z);
      if (Math.hypot(bx0, by0) > 110) return;
      miniCtx.fillStyle = mk.color;
      miniCtx.beginPath();
      miniCtx.arc(bx0, by0, mk.r, 0, Math.PI * 2);
      miniCtx.fill();
    });

    const [cpx, cpy] = toM(checkpoint.x, checkpoint.z);
    const cpDist = Math.hypot(cpx, cpy);
    let bx = cpx, by = cpy;
    if (cpDist > 85) {
      bx = (cpx / cpDist) * 85;
      by = (cpy / cpDist) * 85;
    }
    miniCtx.fillStyle = "#facc15";
    miniCtx.beginPath();
    miniCtx.arc(bx, by, 5, 0, Math.PI * 2);
    miniCtx.fill();
    miniCtx.strokeStyle = "#0f172a";
    miniCtx.lineWidth = 1.5;
    miniCtx.stroke();

    miniCtx.restore();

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
  let carY = 0;

  function update(dt) {
    const nowSec = performance.now() * 0.001;
    cpRing.rotation.z += dt * 1.4;
    cpBeam.scale.set(1 + Math.sin(nowSec * 4) * 0.06, 1, 1 + Math.sin(nowSec * 4) * 0.06);

    // Fluttering temple Patitapabana Bana flags!
    animatedFlags.forEach((f, idx) => {
      f.rotation.y = Math.sin(nowSec * 4.5 + idx) * 0.35;
    });

    bharatpur.update(dt, nowSec, started);

    if (!started) {
      const a = nowSec * 0.18;
      camera.position.set(player.x + Math.sin(a) * 52, 24, player.z + Math.cos(a) * 52);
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

    if (isNitro) {
      nitro = Math.max(0, nitro - 34 * dt);
      flameMat.opacity = 0.75 + Math.random() * 0.22;
      flameL.scale.z = 0.8 + Math.random() * 0.6;
      flameR.scale.z = 0.8 + Math.random() * 0.6;
    } else {
      nitro = Math.min(100, nitro + 10 * dt);
      flameMat.opacity = 0;
    }

    const maxSpeed = isNitro ? 54 : 38;
    const drag = handbrake ? 2.2 : 0.75;
    forwardVel *= Math.max(0, 1 - drag * dt);
    if (forwardVel > maxSpeed) forwardVel = maxSpeed;
    if (forwardVel < -14) forwardVel = -14;

    const steerInput = left - right;
    const targetSteer = steerInput * 0.55;
    player.steer += (targetSteer - player.steer) * Math.min(1, dt * 11);

    const speedFactor = Math.min(1, Math.abs(forwardVel) / 6.5);
    const turnDir = forwardVel >= -0.2 ? 1 : -1;
    const turnRate = (handbrake ? 3.2 : 2.35) * speedFactor * turnDir;
    player.angle += steerInput * turnRate * dt;

    const grip = handbrake ? 1.85 : 8.2;
    sideVel *= Math.max(0, 1 - grip * dt);

    const nfx = Math.sin(player.angle);
    const nfz = Math.cos(player.angle);
    const nrx = Math.cos(player.angle);
    const nrz = -Math.sin(player.angle);
    player.vx = nfx * forwardVel + nrx * sideVel;
    player.vz = nfz * forwardVel + nrz * sideVel;
    player.speed = Math.hypot(player.vx, player.vz);

    const prevX = player.x, prevZ = player.z, prevY = groundH(prevX, prevZ);
    player.x += player.vx * dt;
    player.z += player.vz * dt;

    // Pit faces and safety berms are too steep to climb
    const climb = groundH(player.x, player.z) - prevY;
    if (climb > 0.01 && climb > 0.5 * Math.hypot(player.x - prevX, player.z - prevZ)) {
      if (player.speed > 7) {
        audio.playCrash(Math.min(0.7, player.speed / 40));
        shakeTime = 0.15;
        shakeMag = 0.3;
      }
      player.x = prevX;
      player.z = prevZ;
      player.vx *= -0.3;
      player.vz *= -0.3;
    }

    if (player.x < BOUNDS.minX || player.x > BOUNDS.maxX || player.z < BOUNDS.minZ || player.z > BOUNDS.maxZ) {
      player.x = Math.max(BOUNDS.minX, Math.min(BOUNDS.maxX, player.x));
      player.z = Math.max(BOUNDS.minZ, Math.min(BOUNDS.maxZ, player.z));
      player.vx *= 0.7;
      player.vz *= 0.7;
      if (frameCount % 60 === 0) showToast("ତାଳଚେର ସୀମା · EDGE OF TALCHER", 1.5);
    }

    if (resolveBuildingCollision(player, 1.72)) {
      if (player.speed > 5) {
        audio.playCrash(Math.min(1, player.speed / 30));
        shakeTime = 0.22;
        shakeMag = Math.min(0.8, player.speed * 0.025);
        health = Math.max(15, health - player.speed * 0.22);
      }
      player.vx *= -0.35;
      player.vz *= -0.35;
    }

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

    const gy = groundH(player.x, player.z);
    const gyF = groundH(player.x + nfx * 1.6, player.z + nfz * 1.6);
    const gyB = groundH(player.x - nfx * 1.6, player.z - nfz * 1.6);
    const pitch = Math.max(-0.6, Math.min(0.6, Math.atan2(gyB - gyF, 3.2)));
    carY = gy < carY ? Math.max(gy, carY - 26 * dt) : gy;
    playerMesh.position.set(player.x, carY, player.z);
    playerMesh.rotation.y = player.angle;
    playerMesh.rotation.x += (pitch - playerMesh.rotation.x) * Math.min(1, dt * 10);
    (sedan.active ? sedan.wheels : playerMesh.userData.wheels).forEach((w) => {
      if (w.userData.isFront) w.rotation.y = player.steer * 0.65;
      w.rotation.x += forwardVel * dt * 0.9;
    });

    if (Math.hypot(player.x - checkpoint.x, player.z - checkpoint.z) < 8.8) {
      checkpointsHit++;
      const reward = 500 + checkpointsHit * 50;
      addCash(reward);
      nitro = Math.min(100, nitro + 40);
      health = Math.min(100, health + 18);
      cpCountEl.textContent = checkpointsHit;
      audio.playCheckpoint();
      showToast(`ଚେକପଏଣ୍ଟ! +₹${reward}`, 1.6);
      pickNewCheckpoint();
    }

    if (wantedHeat > 0) {
      wantedHeat = Math.max(0, wantedHeat - dt * 1.8);
      const calcLvl = Math.floor(wantedHeat / 20);
      if (calcLvl < wantedLevel) setWanted(calcLvl);
    }

    // ---- Pedestrians Update ----
    pedestrians.forEach((ped) => {
      const s = ped.seg;
      ped.t += ((1.75 * dt) / Math.max(1, s.len)) * ped.dir;
      if (ped.t > 1 || ped.t < 0) {
        ped.dir *= -1;
        ped.t = Math.max(0, Math.min(1, ped.t));
      }
      const perpX = -(s.z2 - s.z1) / s.len;
      const perpZ = (s.x2 - s.x1) / s.len;
      let px = s.x1 + (s.x2 - s.x1) * ped.t + perpX * (s.w * 0.5 + 1.2) * ped.side;
      let pz = s.z1 + (s.z2 - s.z1) * ped.t + perpZ * (s.w * 0.5 + 1.2) * ped.side;

      // Dodge away if car comes close!
      const cd = Math.hypot(px - player.x, pz - player.z);
      if (cd < 6.5 && cd > 0.1) {
        px += ((px - player.x) / cd) * 1.8;
        pz += ((pz - player.z) / cd) * 1.8;
      }

      ped.mesh.position.set(px, 0, pz);
      ped.mesh.rotation.y = ped.dir > 0 ? s.angle : s.angle + Math.PI;
      ped.phase += dt * 7;
      ped.legL.rotation.x = Math.sin(ped.phase) * 0.5;
      ped.legR.rotation.x = -Math.sin(ped.phase) * 0.5;
    });

    // ---- Traffic Update ----
    traffic.forEach((tr) => {
      const s = tr.seg;
      const step = (tr.speed * dt) / Math.max(1, s.len);
      tr.t += step * tr.dir;
      if (tr.t > 1 || tr.t < 0) {
        tr.dir *= -1;
        tr.t = Math.max(0, Math.min(1, tr.t));
      }
      tr.angle = tr.dir > 0 ? s.angle : s.angle + Math.PI;
      const lnx = Math.cos(s.angle) * (s.w * 0.24) * tr.dir;
      const lnz = -Math.sin(s.angle) * (s.w * 0.24) * tr.dir;
      tr.x = s.x1 + (s.x2 - s.x1) * tr.t + lnx;
      tr.z = s.z1 + (s.z2 - s.z1) * tr.t + lnz;
      tr.mesh.position.set(tr.x, 0, tr.z);
      tr.mesh.rotation.y = tr.angle;

      const d = Math.hypot(player.x - tr.x, player.z - tr.z);
      if (d < tr.radius && d > 0.01) {
        const nx = (player.x - tr.x) / d;
        const nz = (player.z - tr.z) / d;
        const push = tr.radius - d;
        player.x += nx * push * 0.85;
        player.z += nz * push * 0.85;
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
    police.forEach((p) => {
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

      p.mesh.position.set(p.x, groundH(p.x, p.z), p.z);
      p.mesh.rotation.y = p.angle;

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

    // ---- Update Bilingual Odia + English PWD Street Sign (every 15 frames) ----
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

      let odTitle = closestZone ? closestZone.z.od : "ତାଳଚେର କୋଇଲା ଖଣି ଅଞ୍ଚଳ";
      let enTitle = closestZone ? closestZone.z.name : "Talcher Coalfields";

      let best = 48 * 48;
      for (let i = 0; i < roadSegments.length; i++) {
        const s = roadSegments[i];
        const dSq = pointToSegDistSq(player.x, player.z, s.x1, s.z1, s.x2, s.z2);
        if (dSq < best) {
          best = dSq;
          odTitle = s.od;
          enTitle = s.en;
        }
      }

      const key = `${odTitle}|${enTitle}`;
      if (key !== currentStreetKey) {
        currentStreetKey = key;
        streetOdEl.textContent = odTitle;
        streetEnEl.textContent = enTitle;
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

    // Follow the car down into the pit without dipping under the benches
    camTargetY = Math.max(camTargetY + carY, mode === "HOOD" ? -99 : groundH(camTargetX, camTargetZ) + 2.4);
    lookY += carY;

    const camSmooth = mode === "HOOD" ? 0.55 : Math.min(1, dt * 7.5);
    camera.position.x += (camTargetX - camera.position.x) * camSmooth;
    camera.position.y += (camTargetY - camera.position.y) * camSmooth;
    camera.position.z += (camTargetZ - camera.position.z) * camSmooth;
    camera.position.y = Math.max(camera.position.y, groundH(camera.position.x, camera.position.z) + 1);

    if (shakeTime > 0) {
      shakeTime -= dt;
      camera.position.x += (Math.random() - 0.5) * shakeMag;
      camera.position.y += (Math.random() - 0.5) * shakeMag;
    }

    const fps = mode === "FPS";
    const targetFov = fps ? 68 + Math.min(8, player.speed * 0.2) : 60 + Math.min(18, player.speed * 0.34) + (isNitro ? 7 : 0);
    camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 6);
    camera.updateProjectionMatrix();
    if (fps) sedan.placeCamera(dt, player.speed);
    else camera.lookAt(lookX, lookY, lookZ);
    sedan.update(fps, player.speed, player.steer, frameCount, streetEnEl.textContent);

    sunLight.position.set(player.x + 120, 210 + carY, player.z + 90);
    sunLight.target.position.set(player.x, carY, player.z);

    // ---- HUD & Audio ----
    speedEl.textContent = Math.round(player.speed * 3.4);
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
