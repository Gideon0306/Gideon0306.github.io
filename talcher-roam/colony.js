/* Bharatpur Colony (N S Nagar), Koilanagar, Talcher.
 * Streets and places are digitised from map/satellite positions into game units (0.36 unit = 1 m).
 * Quarters are laid out along the real lanes; individual houses are representative. */
(() => {
  "use strict";
  const MAP = window.TALCHER_MAP;

  // Pixel frames of the three reference views -> game coordinates
  const frame = (cx, cz, s) => (x, y) => [cx + (x - 640) * s, cz + (y - 406) * s];
  const A = frame(-928, 880.7, 0.236), B = frame(-1077.8, 896.6, 0.236), C = frame(-890.7, 964.3, 0.236), D = frame(-954.5, 948.5, 0.472);

  // ---- Line the two existing main roads up with their true position here ----
  const sBalanda = [B(62, 408), B(250, 380), B(413, 350), B(635, 322), B(840, 310), A(537, 362), A(705, 355), A(872, 346), A(1037, 326), A(1194, 270)];
  const coalRoad = [B(160, 300), B(300, 305), B(500, 280), B(700, 265), A(230, 312), A(420, 280), A(620, 245), A(814, 220), A(1000, 200), A(1200, 180)];
  const zAt = (line, x) => {
    for (let i = 1; i < line.length; i++) if (x >= line[i - 1][0] && x <= line[i][0]) {
      const t = (x - line[i - 1][0]) / (line[i][0] - line[i - 1][0]); return line[i - 1][1] + (line[i][1] - line[i - 1][1]) * t;
    }
    return null;
  };
  const passes = (r, x, z) => r.pts.some((p) => Math.abs(p[0] - x) < 0.2 && Math.abs(p[1] - z) < 0.2);
  const main = MAP.roads.find((r) => passes(r, -1013.9, 886.5)), coal = MAP.roads.find((r) => passes(r, -978.4, 856.4));
  const loop = MAP.roads.find((r) => passes(r, -983.3, 936.5));
  main.pts.forEach((p) => { const z = zAt(sBalanda, p[0]); if (z !== null) p[1] = z; });
  coal.pts.forEach((p) => { const z = zAt(coalRoad, p[0]); if (z !== null) p[1] = z; });
  loop.pts[loop.pts.length - 1][1] = zAt(sBalanda, -929.1);
  main.od = "ଦକ୍ଷିଣ ବଳଣ୍ଡା ରୋଡ୍"; main.en = "S Balanda Road";
  loop.od = "ଭରତପୁର କଲୋନୀ ରୋଡ୍"; loop.en = "Bharatpur Colony Road";
  [main, loop].forEach((r) => { r.n = `${r.od} · ${r.en}`; });

  const AREA = { x0: -1205, x1: -690, z0: 806, z1: 1200 };
  const inArea = (x, z) => x > AREA.x0 && x < AREA.x1 && z > AREA.z0 && z < AREA.z1;

  const LANE = (n, od, pts) => ({ w: 5, lane: true, od: `ଲେନ୍ ${od}, ଏନ୍.ଏସ୍. ନଗର`, en: `Lane ${n}, N S Nagar`, pts });
  const ROADS = [
    { w: 6.5, od: "ଭରତପୁର କଲୋନୀ ରୋଡ୍", en: "Bharatpur Colony Road",
      pts: [[-929.7, 888.9], C(592, 88), C(742, 88), C(872, 94), C(942, 128), C(1007, 216), C(992, 266), C(902, 351), [-836.3, 976.7]] },
    LANE(1, "୧", [C(258, 336), C(505, 127)]), LANE(2, "୨", [C(343, 438), C(578, 237)]),
    LANE(3, "୩", [C(420, 532), C(588, 388)]), LANE(4, "୪", [C(490, 627), C(668, 473)]),
    { w: 5, lane: true, od: "ଲନ୍ ୨, ଏନ୍.ଏସ୍. ନଗର", en: "Ln 2, N S Nagar", pts: [C(587, 236), C(640, 266), C(690, 262), C(840, 122), C(874, 94)] },
    { w: 5.5, lane: true, od: "ଡିସପେନସାରୀ ରାସ୍ତା", en: "Dispensary Road", pts: [C(482, 80), C(532, 166), C(587, 236), C(576, 330), C(600, 402), C(668, 473), [-863.4, 994.8]] },
    { w: 6, od: "ବଡ଼ସିଂହଡ଼ା ରୋଡ୍", en: "Badasinghada Road", pts: [[-1031, zAt(sBalanda, -1031)], C(112, 146), C(172, 256), C(217, 366), C(300, 490), C(370, 580), C(440, 690), C(490, 800)] },
    { w: 6, od: "ବଡ଼ସିଂହଡ଼ା ରୋଡ୍", en: "Badasinghada Road", pts: [[-1074.5, zAt(sBalanda, -1074.5)], B(665, 430), B(690, 505), B(715, 600), B(715, 690), D(398, 540), D(398, 640), D(500, 645), C(220, 740), C(270, 640), C(335, 582), C(370, 580)] },
    { w: 6, od: "ଖଣି ସଂଯୋଗ ରାସ୍ତା", en: "Coal Road Link", pts: [[-1024.8, zAt(coalRoad, -1024.8)], [-1027, zAt(sBalanda, -1027)]] },
  ];

  const PLACES = [
    { id: "c_market", od: "ଭରତପୁର ବଜାର", en: "Bharatpur Market", pos: [-925, 869], r: 17, info: "The market strip on S Balanda Road, at the turning into the colony: medical store, variety and computer shops, with bank ATMs across the road." },
    { id: "c_gm", od: "ମହାପ୍ରବନ୍ଧକଙ୍କ କାର୍ଯ୍ୟାଳୟ", en: "GM Office, Bharatpur", pos: [-984, 879], r: 15, info: "The General Manager's office for MCL's Bharatpur Area, just west of the colony turning." },
    { id: "c_nsnagar", od: "ଏନ୍.ଏସ୍. ନଗର କଲୋନୀ", en: "N S Nagar Quarters", pos: C(460, 338), r: 15, info: "Rows of colliery staff quarters along Lanes 1 to 5, running between Colony Road and the temple grounds." },
    { id: "c_disp", od: "ଭରତପୁର ଡିସପେନସାରୀ", en: "Bharatpur Dispensary", pos: C(518, 142), r: 10, info: "The colony's health centre, at the top of Lane 1." },
    { id: "c_school", od: "ଭରତପୁର ଉ.ପ୍ରା. ବିଦ୍ୟାଳୟ", en: "Bharatpur U.P. School", pos: C(580, 300), r: 10, info: "Upper primary school beside the playground, in the middle of the colony." },
    { id: "c_temple", od: "ଏନ୍.ଏସ୍. ନଗର ମନ୍ଦିର", en: "NS Nagar Temple", pos: C(603, 405), r: 11, info: "Temple complex with shrines to Shiva, Rama and Hanuman, next to the park." },
    { id: "c_park", od: "ଭରତପୁର ପାର୍କ", en: "Bharatpur Park", pos: C(690, 492), r: 10, info: "Small colony park with walking paths and a children's play area." },
    { id: "c_ground", od: "ବଡ଼ସିଂହଡ଼ା କ୍ରିକେଟ୍ ପଡ଼ିଆ", en: "Badasinghada Cricket Ground", pos: [-1024, 890], r: 14, info: "Open ground used by the Badasinghada Cricket Club. The puja mandap stands on its western side." },
    { id: "c_village", od: "ବଡ଼ସିଂହଡ଼ା ଗ୍ରାମ", en: "Badasinghada Village", pos: C(270, 640), r: 22, info: "The older village next to the colony, with its own U.P. school and ponds." },
    { id: "c_uco", od: "ୟୁକୋ ବ୍ୟାଙ୍କ", en: "UCO Bank, Bharatpur Colliery", pos: [-734, 852], r: 18, info: "The colliery branch, by the bend where S Balanda Road turns south towards Jagannath Colony." },
  ];

  function install(ctx) {
    const { THREE, rand, addCollider, buildingBoxes, removable, roadSegments, driveableSegments } = ctx;
    const scene = new THREE.Group(); // static township geometry, merged by material below
    ctx.scene.add(scene);
    const M = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.86, ...o });
    const m = { wall: M(0xefe3c8), white: M(0xf1f5f9), blue: M(0x2b62b5), red: M(0xb83227), saffron: M(0xe0672a), stone: M(0xe6c38c), dark: M(0x23272e),
      steel: M(0x7b8794, { metalness: 0.4, roughness: 0.5 }), concrete: M(0xa3a49f), road: M(0x34363a), lane: M(0x8d8a82), soil: M(0x8b6a4d), ground: M(0x7a7f50),
      dirt: M(0xb39368), green: M(0x3f7f3d), glass: M(0x1a3246, { roughness: 0.2, metalness: 0.6 }), water: M(0x3b7a4a, { roughness: 0.25 }), lake: M(0x1b3b57, { roughness: 0.12, metalness: 0.35 }),
      rust: M(0x7a3b24, { metalness: 0.3 }), coal: M(0x18191d), gold: M(0xfbbf24, { metalness: 0.7, roughness: 0.3 }), court: M(0x2b6cb0) };
    const box = (g, mt, w, h, d, x, y, z, sh = true) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mt); o.position.set(x, y, z); o.castShadow = sh; o.receiveShadow = true; g.add(o); return o; };
    const cyl = (g, mt, a, b, h, x, y, z, n = 10) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(a, b, h, n), mt); o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; };
    const put = (g, x, z, ry = 0) => { g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g); return g; };
    // Rotated footprints are approximated with small axis-aligned boxes so alleys stay open
    const solid = (x, z, w, d, ry, h) => {
      const n = Math.max(1, Math.round(w / d)), cell = w / n, half = Math.min(cell, d) / 2 * (Math.abs(Math.sin(2 * ry)) > 0.3 ? 0.86 : 1);
      for (let i = 0; i < n; i++) { const o = (i + 0.5) * cell - w / 2, px = x + Math.cos(ry) * o, pz = z - Math.sin(ry) * o; addCollider(px - half, px + half, pz - half, pz + half, h); }
    };
    const reserved = [];
    const reserve = (x, z, r) => reserved.push([x, z, r]);

    // ---- Replace the generated roadside filler inside the township ----
    removable.forEach((r) => {
      if (!inArea(r.x, r.z)) return;
      if (r.mesh.parent) r.mesh.parent.remove(r.mesh);
      const i = r.box ? buildingBoxes.indexOf(r.box) : -1; if (i >= 0) buildingBoxes.splice(i, 1);
    });
    const flat = (mt, pts, y) => { const o = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(pts.map((p) => new THREE.Vector2(p[0], -p[1])))), mt); o.rotation.x = -Math.PI / 2; o.position.y = y; o.receiveShadow = true; scene.add(o); return o; };
    const rect = (mt, x, z, w, d, ry, y) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mt); o.rotation.set(-Math.PI / 2, 0, ry, "XYZ"); o.position.set(x, y, z); o.receiveShadow = true; scene.add(o); return o; };
    flat(m.ground, [[-1200, 812], [-770, 806], [-752, 880], [-775, 1000], [-790, 1190], [-1110, 1190], [-1180, 1080]], 0.07);

    // ---- Streets ----
    const segs = [];
    ROADS.forEach((r) => r.pts.forEach((p, i) => {
      const mt = r.lane ? m.lane : m.road;
      cyl(scene, mt, r.w / 2, r.w / 2, 0.14, p[0], r.lane ? 0.085 : 0.105, p[1], 16).castShadow = false;
      if (!i) return;
      const q = r.pts[i - 1], len = Math.hypot(p[0] - q[0], p[1] - q[1]), angle = Math.atan2(p[0] - q[0], p[1] - q[1]);
      const s = { x1: q[0], z1: q[1], x2: p[0], z2: p[1], w: r.w, name: `${r.od} · ${r.en}`, od: r.od, en: r.en, type: "residential", isPath: false, len, angle, lane: r.lane };
      roadSegments.push(s); driveableSegments.push(s); segs.push(s);
      const mx = (q[0] + p[0]) / 2, mz = (q[1] + p[1]) / 2;
      box(scene, m.soil, r.w + 1.4, 0.1, len, mx, 0.05, mz, false).rotation.y = angle;
      box(scene, mt, r.w, 0.14, len, mx, r.lane ? 0.085 : 0.105, mz, false).rotation.y = angle;
    }));

    // ---- Building kit ----
    const board = (g, od, en, bg, w, h, x, y, z, ry = 0) => {
      const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.18), new THREE.MeshStandardMaterial({ map: ctx.makeShop({ od, en, bg, fg: "#fff7d6" }), roughness: 0.55 }));
      o.position.set(x, y, z); o.rotation.y = ry; g.add(o); return o;
    };
    // Public building; its front faces local +z
    function block(x, z, w, d, h, ry, wall, roof, od, en, bg) {
      const g = new THREE.Group(); box(g, wall, w, h, d, 0, h / 2, 0); box(g, roof, w + 0.9, 0.35, d + 0.9, 0, h + 0.17, 0);
      const n = Math.max(2, Math.round(w / 3)), fl = Math.max(1, Math.floor(h / 3));
      for (let f = 0; f < fl; f++) for (let i = 0; i < n; i++) {
        const wx = (i + 0.5) * (w / n) - w / 2; if (!f && Math.abs(wx) < 1.3) continue;
        box(g, m.glass, 1.2, 1.1, 0.08, wx, 1.7 + f * 3, d / 2 + 0.03, false); box(g, roof, 1.6, 0.1, 0.5, wx, 2.4 + f * 3, d / 2 + 0.22, false);
      }
      box(g, m.dark, 1.7, 2.3, 0.1, 0, 1.15, d / 2 + 0.03, false);
      if (en) board(g, od, en, bg || "#1e40af", Math.min(9, w * 0.8), Math.min(2, w * 0.18), 0, h + 1.2, d / 2);
      put(g, x, z, ry); solid(x, z, w, d, ry, h); reserve(x, z, Math.hypot(w, d) / 2); return g;
    }
    const goods = [0xf59e0b, 0x22c55e, 0xef4444, 0x38bdf8, 0xe879f9].map((c) => M(c));
    function shop(x, z, ry, od, en, bg, i, w = 5.4, d = 5.6) {
      const g = new THREE.Group(), wall = [m.wall, m.white, m.blue, m.stone][i % 4], h = 3.6 + (i % 3) * 0.35;
      box(g, wall, w, h, d, 0, h / 2, 0); box(g, m.concrete, w + 0.3, 0.25, d + 0.3, 0, h + 0.12, 0);
      box(g, m.dark, w - 1, 2.15, 0.08, 0, 1.15, d / 2 + 0.02, false); box(g, m.steel, w - 1, 0.4, 0.2, 0, 2.3, d / 2 + 0.06, false);
      for (let k = 0; k < 4; k++) box(g, goods[(i + k) % 5], 0.75, 0.5 + (k % 2) * 0.25, 0.6, -1.5 + k, 0.45, d / 2 + 0.45, false);
      for (let k = 0; k < 3; k++) box(g, goods[(i * 2 + k) % 5], 1, 0.3, 0.1, -1.2 + k * 1.2, 1.6, d / 2 + 0.08, false);
      board(g, od, en, bg, w * 0.98, 1.15, 0, 3.05, d / 2 + 0.22);
      const a = box(g, goods[i % 5], w, 0.08, 1.5, 0, 2.42, d / 2 + 0.85); a.rotation.x = 0.2;
      put(g, x, z, ry); solid(x, z, w, d, ry, h); reserve(x, z, 3.6);
    }
    // A frontage position on S Balanda Road at a given x
    const front = (x, side, depth) => {
      const z = zAt(sBalanda, x), e = 2, dz = (zAt(sBalanda, x + e) - zAt(sBalanda, x - e)) / (2 * e), L = Math.hypot(1, dz), off = 4.75 + 2.1 + depth / 2;
      return [x - (dz / L) * off * side, z + (1 / L) * off * side, side > 0 ? Math.PI - Math.atan(dz) : -Math.atan(dz)];
    };

    // ---- Shops: named ones sit at their mapped spot, the rest carry generic trade boards ----
    const NAMED = [[-940, "ଲେନୋଭୋ · କମ୍ପ୍ୟୁଟର କେୟାର", "LENOVO STORE · COMPUTER CARE", "#0f766e"], [-930.5, "ପ୍ରଧାନ ଭେରାଇଟି ଷ୍ଟୋର", "PRADHAN VARIETY STORE", "#9a3412"],
      [-911.5, "ଶରତ ମେଡିକାଲ ଷ୍ଟୋର", "SARAT MEDICAL STORE", "#047857"], [-902.5, "ଡେଣ୍ଟାଲ କ୍ଲିନିକ୍", "DENTAL CLINIC", "#0369a1"], [-1131, "ଶ୍ରୀ ସାଇ ପାଥୋଲାବ୍", "SHREE SAI PATHOLAB", "#7c3aed"]];
    const TRADES = [["ଚା ଓ ଜଳଖିଆ", "TEA & TIFFIN", "#7c2d12"], ["ପରିବା ଦୋକାନ", "VEGETABLES", "#166534"], ["ସେଲୁନ୍", "SALON", "#be123c"], ["କିରାନା ଦୋକାନ", "GROCERY", "#1d4ed8"],
      ["ମିଠା ଦୋକାନ", "SWEETS", "#b91c1c"], ["ମୋବାଇଲ୍ ରିଚାର୍ଜ", "MOBILE RECHARGE", "#0369a1"], ["ସାଇକେଲ ମରାମତି", "CYCLE REPAIR", "#374151"], ["ଦରଜୀ ଦୋକାନ", "TAILOR", "#6d28d9"], ["ହାର୍ଡୱେୟାର", "HARDWARE", "#0f766e"]];
    let si = 0;
    const row = (from, to, side) => {
      for (let x = from; x <= to; x += 6.3) {
        if (NAMED.some((n) => Math.abs(n[0] - x) < 5.7) && side < 0) continue;
        const [px, pz, ry] = front(x, side, 5.6);
        if (ctx.nearestRoadDist(px, pz) < 3.4 || ctx.overlapsBuilding(px, pz, 2.6, 2.6, 0.1)) continue;
        const t = TRADES[si % TRADES.length]; shop(px, pz, ry, t[0], t[1], t[2], si++);
      }
    };
    NAMED.forEach((n) => { const [x, z, ry] = front(n[0], -1, 5.6); shop(x, z, ry, n[1], n[2], n[3], si++); });
    row(-972, -884, -1); row(-1176, -1108, -1); row(-1170, -1140, 1);
    [[-950, "ଏସ୍.ବି.ଆଇ ଏଟିଏମ୍", "SBI ATM", "#1d4ed8"], [-956, "ୟୁକୋ ବ୍ୟାଙ୍କ ଏଟିଏମ୍", "UCO BANK ATM", "#1e3a8a"]].forEach((a, i) => { const [x, z, ry] = front(a[0], 1, 4); shop(x, z, ry, a[1], a[2], a[3], i + 1, 4.6, 4); });
    (() => { // market name arch at the lane into the strip
      const [x, z, ry] = front(-921, -1, 1), g = new THREE.Group();
      for (const o of [-3.4, 3.4]) box(g, m.saffron, 0.5, 5.4, 0.5, o, 2.7, 0); board(g, "ଭରତପୁର ବଜାର", "BHARATPUR MARKET", "#991b1b", 7.6, 1.8, 0, 5.8, 0); put(g, x, z, ry);
      for (const o of [-3.4, 3.4]) addCollider(x + o - 0.3, x + o + 0.3, z - 0.3, z + 0.3, 5);
    })();

    // ---- Public places ----
    const LANE_RY = Math.atan2(-160, 185) * -1; // long side parallel to the lanes
    block(...A(382, 474), 15, 9, 7, Math.PI, m.wall, m.blue, "ମହାପ୍ରବନ୍ଧକଙ୍କ କାର୍ଯ୍ୟାଳୟ", "GM OFFICE BHARATPUR", "#991b1b");
    block(...A(500, 440), 10, 7, 5, Math.PI, m.white, m.blue, "ରବୀନ୍ଦ୍ର ଭାରତୀ", "RABINDRA BHARATI", "#6d28d9");
    block(...C(568, 158), 8, 6, 3.6, LANE_RY - Math.PI / 2, m.white, m.red, "ଭରତପୁର ଡିସପେନସାରୀ", "BHARATPUR DISPENSARY", "#b91c1c");
    block(...C(655, 312), 17, 8, 6.4, LANE_RY - Math.PI / 2 + 0.2, m.wall, m.red, "ଭରତପୁର ଉ.ପ୍ରା. ବିଦ୍ୟାଳୟ", "BHARATPUR U.P. SCHOOL", "#1e40af");
    rect(m.dirt, ...C(608, 335), 9, 15, 0.6, 0.085);
    block(...C(757, 432), 6, 5, 3.4, Math.PI / 2, m.white, m.blue, "ଭାରତ ଗ୍ୟାସ୍ ଏଜେନ୍ସି", "BHARAT GAS AGENCY", "#c2410c");
    block(...B(612, 392), 12, 7, 6.6, Math.PI, m.wall, m.concrete, "ଭରତପୁର ପ୍ରକଳ୍ପ କାର୍ଯ୍ୟାଳୟ", "BHARATPUR PROJECT OFFICE", "#0f766e");
    block(...B(715, 418), 10, 9, 5, Math.PI / 2, m.saffron, m.blue, "ଭରତପୁର ପୂଜା ମଣ୍ଡପ", "BHARATPUR PUJA MANDAP", "#b91c1c");
    block(...B(632, 478), 6, 5, 3.6, Math.PI / 2, m.white, m.green, "ରାଜପୁତ ଫିଟନେସ୍", "RAJPUT FITNESS", "#111827");
    block(...B(898, 488), 7, 5, 3.6, 0, m.stone, m.saffron, "ଜଗନ୍ନାଥ ଆଶ୍ରମ", "JAGANNATH ASHRAM", "#c2410c");
    block(...D(432, 552), 14, 7, 3.8, -Math.PI / 2, m.wall, m.red, "ବଡ଼ସିଂହଡ଼ା ଉ.ପ୍ରା. ବିଦ୍ୟାଳୟ", "BADASINGHADA U.P. SCHOOL", "#1e40af");
    block(-878, 1180, 10, 7, 6.4, 0, m.white, m.blue, "ଏଲିଟ୍ ଏକାଡେମୀ", "ELITE ACADEMY", "#7c2d12");
    block(...C(1045, 300), 13, 8, 5, LANE_RY + Math.PI, m.white, m.concrete);
    block(-745, 866, 8, 6, 3.6, Math.PI, m.stone, m.red, "ସାହୁ ଢାବା", "SAHOO DHABA", "#b45309");
    block(-708, 848, 11, 7, 6.4, -Math.PI / 2, m.wall, m.blue, "ୟୁକୋ ବ୍ୟାଙ୍କ", "UCO BANK", "#1e3a8a");
    (() => { const p = C(715, 160); const g = block(p[0], p[1], 6, 5, 3.4, LANE_RY, m.red, m.gold, "ଭାରତୀୟ ଡାକ", "INDIA POST", "#b91c1c"); return g; })();

    // NS Nagar temple: walled court with three shrines
    (() => {
      const [x, z] = C(668, 392), g = new THREE.Group();
      box(g, m.stone, 15, 0.5, 13, 0, 0.25, 0);
      [[0, -1.5, 5, 12], [-5, 1.5, 3, 7], [5, 1.5, 3, 7]].forEach(([sx, sz, w, h], i) => {
        const mt = i === 2 ? m.saffron : m.white; box(g, mt, w, 3, w, sx, 2, sz);
        for (let k = 0; k < 7; k++) { const s = w * (1 - (k / 7) ** 1.5 * 0.65), y = 3.5 + (k * (h - 3.5)) / 7; box(g, k % 2 ? m.saffron : mt, s, (h - 3.5) / 7 + 0.05, s, sx, y + 0.4, sz); }
        cyl(g, m.gold, 0.08, w * 0.12, 1.2, sx, h + 0.8, sz); cyl(g, m.white, 0.04, 0.04, 1.6, sx, h + 1.7, sz, 5);
        ctx.animatedFlags.push(box(g, m.saffron, 1.3, 0.6, 0.04, sx + 0.65, h + 2.2, sz, false)); box(g, m.dark, 1, 1.7, 0.08, sx, 1.4, sz + w / 2 + 0.03, false);
      });
      box(g, m.white, 4, 0.3, 4, 0, 3.4, 3.6); for (const a of [-1.7, 1.7]) cyl(g, m.white, 0.15, 0.15, 3, a, 1.9, 5.3, 8);
      board(g, "ଏନ୍.ଏସ୍. ନଗର ମନ୍ଦିର", "NS NAGAR TEMPLE", "#b91c1c", 5, 1.1, 0, 4.2, 5.6);
      put(g, x, z, -Math.PI / 2 + 0.3); addCollider(x - 6.5, x + 6.5, z - 6.5, z + 6.5, 12); reserve(x, z, 10);
    })();
    // Park
    (() => {
      const [x, z] = C(655, 447); rect(m.green, x, z, 13, 10, 0.7, 0.09); reserve(x, z, 8.5);
      const g = new THREE.Group(); board(g, "ଭରତପୁର ପାର୍କ", "BHARATPUR PARK", "#166534", 4.6, 1.1, 0, 2.6, 5.4); for (const a of [-2, 2]) cyl(g, m.steel, 0.07, 0.07, 2.2, a, 1.1, 5.4, 6);
      const sl = box(g, m.court, 0.9, 0.1, 3.4, -2.5, 1, 0); sl.rotation.x = 0.6; box(g, m.red, 0.9, 1.9, 0.5, -2.5, 0.95, -1.7);
      for (const a of [1, 3]) for (const b of [-1, 1]) cyl(g, m.gold, 0.06, 0.06, 2.4, a, 1.2, b, 6); box(g, m.gold, 2.2, 0.1, 0.1, 2, 2.4, 0); put(g, x, z, 0.7);
      ctx.addTree(x - 5, z - 4, 0.8, "flowering"); ctx.addTree(x + 5, z + 4, 0.8, "banyan");
    })();
    // Cricket ground, ponds and lake
    flat(m.dirt, [B(755, 335), B(838, 322), B(875, 370), B(910, 440), B(800, 470), B(745, 480), B(752, 400)], 0.082); rect(M(0xd6bd8d), ...B(825, 405), 2, 9, 0.5, 0.09); reserve(...B(825, 400), 17);
    for (const o of [-4, 4]) for (const k of [-0.2, 0, 0.2]) { const p = B(825, 405); cyl(scene, m.white, 0.04, 0.04, 0.9, p[0] + Math.sin(0.5) * o + k, 0.5, p[1] + Math.cos(0.5) * o, 5); }
    const pond = (p, rx, rz, mt) => { const o = new THREE.Mesh(new THREE.CircleGeometry(1, 28), mt); o.rotation.x = -Math.PI / 2; o.scale.set(rx, rz, 1); o.position.set(p[0], 0.085, p[1]); scene.add(o); addCollider(p[0] - rx * 0.7, p[0] + rx * 0.7, p[1] - rz * 0.7, p[1] + rz * 0.7, 0); reserve(p[0], p[1], Math.max(rx, rz) + 2); };
    pond(B(770, 585), 10, 13, m.water); pond(B(902, 603), 7, 4.5, m.water); pond(D(628, 733), 9, 11, m.lake);
    flat(m.lake, [D(290, 513), D(320, 520), D(330, 590), D(367, 635), D(345, 650), D(290, 632), D(240, 625), D(212, 590), D(246, 560)], 0.085);
    { const p = D(295, 585); addCollider(p[0] - 26, p[0] + 22, p[1] - 18, p[1] + 20, 0); reserve(p[0], p[1], 38); }
    // Large octagonal complex, tennis court, substation, workshop sheds
    (() => {
      for (const [px, py, r] of [[852, 502, 5.8], [895, 560, 6]]) { const [x, z] = C(px, py); const o = cyl(scene, m.wall, r, r, 5, x, 2.5, z, 8); o.rotation.y = 0.39; cyl(scene, m.concrete, r + 0.5, r + 0.5, 0.4, x, 5.2, z, 8).rotation.y = 0.39; cyl(scene, m.dark, r * 0.45, r * 0.45, 0.1, x, 5.45, z, 8); addCollider(x - r * 0.85, x + r * 0.85, z - r * 0.85, z + r * 0.85, 5); reserve(x, z, r + 1); }
      { const [x, z] = C(1003, 435); rect(m.court, x, z, 7, 13, -0.45, 0.09); box(scene, m.white, 6.4, 0.9, 0.05, x, 0.5, z, false).rotation.y = -0.45; reserve(x, z, 8); }
      const [sx, sz] = [-752, 906]; rect(m.concrete, sx, sz, 16, 22, 0, 0.09); reserve(sx, sz, 13);
      for (let i = 0; i < 3; i++) for (let k = 0; k < 2; k++) { box(scene, m.steel, 2, 2, 2, sx - 4 + i * 4, 1, sz - 4 + k * 8); for (const o of [-0.5, 0.5]) cyl(scene, m.white, 0.12, 0.18, 1.3, sx - 4 + i * 4 + o, 2.6, sz - 4 + k * 8, 6); }
      for (const o of [-6, 6]) { cyl(scene, m.steel, 0.15, 0.2, 7, sx + o, 3.5, sz, 6); } box(scene, m.steel, 12, 0.2, 0.2, sx, 6.8, sz); addCollider(sx - 6, sx + 6, sz - 6, sz + 6, 4);
      const g = new THREE.Group(); board(g, "ବିଦ୍ୟୁତ୍ ଉପକେନ୍ଦ୍ର", "33 KV SUBSTATION", "#b91c1c", 5, 1.2, 0, 2.6, 0); put(g, sx, sz + 11.5, 0);
      for (const [px, pz] of [[-707, 884], [-694, 878]]) { box(scene, m.white, 11, 5, 16, px, 2.5, pz); for (const s of [-1, 1]) { const r = box(scene, m.blue, 6.2, 0.2, 16.6, px + s * 2.9, 5.9, pz); r.rotation.z = -s * 0.3; } addCollider(px - 5.5, px + 5.5, pz - 8, pz + 8, 6); }
    })();
    // Jagannath Colony side
    [[-671, 963, 7, 5, "ବେହେରା ମେଡିକାଲ ଷ୍ଟୋର", "BEHERA MEDICAL STORE", "#047857"], [-657, 958, 9, 7, "ଦି ରେଡ୍ ଲିଫ୍ ରେଷ୍ଟୁରାଣ୍ଟ", "THE RED LEAF RESTAURANT", "#991b1b"], [-645.8, 938, 14, 9, "ଜଗନ୍ନାଥ କଳାକେନ୍ଦ୍ର", "JAGANNATH KALAKENDRA", "#6d28d9"],
      [-699, 1097.5, 16, 10, "ଜଗନ୍ନାଥ କଲ୍ୟାଣ ମଣ୍ଡପ", "JAGANNATH KALYAN MANDAP", "#b45309"], [-594, 1096, 9, 6, "ୟୁନିଅନ୍ ବ୍ୟାଙ୍କ", "UNION BANK OF INDIA", "#1e3a8a"]].forEach(([x, z, w, d, od, en, bg]) => {
      for (let r = 0; r < 40; r += 2) for (let a = 0; a < 12; a++) {
        const px = x + Math.cos(a * 0.5236) * r, pz = z + Math.sin(a * 0.5236) * r;
        if (ctx.nearestRoadDist(px, pz) > Math.max(w, d) / 2 + 0.8 && !ctx.overlapsBuilding(px, pz, w / 2, d / 2, 1)) {
          const s = ctx.findRoad(px, pz), dx = s.x2 - s.x1, dz = s.z2 - s.z1, t = Math.max(0, Math.min(1, ((px - s.x1) * dx + (pz - s.z1) * dz) / (s.len * s.len)));
          return void block(px, pz, w, d, 4.2, Math.round(Math.atan2(s.x1 + dx * t - px, s.z1 + dz * t - pz) / (Math.PI / 2)) * (Math.PI / 2), m.wall, m.red, od, en, bg);
        }
      }
    });

    // ---- Quarters along the lanes, and village houses ----
    const houses = [];
    const bends = ROADS.flatMap((r) => r.pts.slice(1, -1).map((p) => [p[0], p[1], r.w / 2 + 5]));
    const tryHouse = (x, z, ry, w, d, h, wall, roof) => {
      if (bends.some((b) => Math.hypot(x - b[0], z - b[1]) < b[2])) return; // keep corners open
      if (reserved.some((r) => Math.hypot(x - r[0], z - r[1]) < r[2] + 2.6) || ctx.nearestRoadDist(x, z) < d / 2 + 0.5) return;
      if (houses.some((q) => Math.hypot(q.x - x, q.z - z) < 4.35)) return;
      if (ctx.overlapsBuilding(x, z, 1.9, 1.9, 0)) return;
      houses.push({ x, z, ry, w, d, h, wall, roof }); addCollider(x - 1.95, x + 1.95, z - 1.95, z + 1.95, h);
    };
    const WALLS = [0xf0e4c8, 0xe9d7b0, 0xf3ede0, 0xe4d2ab], TIN = [0x3a6fc0, 0x8d8f92, 0xa79d8c, 0x9a8f7d, 0x5a87c9];
    const VW = [0xe7c9a1, 0xb9d3c2, 0xe6b9a4, 0xcfd9e6, 0xf0e4c8, 0xe8d487], VR = [0x9e4731, 0x7d8188, 0xa2452f, 0x3a6fc0, 0xb8a48a];
    const along = (s, off, step, fn) => { const ux = (s.x2 - s.x1) / s.len, uz = (s.z2 - s.z1) / s.len; for (let t = 2.6; t < s.len - 1.5; t += step) for (const k of [-1, 1]) for (const o of off) { const e = s.w / 2 + o; fn(s.x1 + ux * t - uz * e * k, s.z1 + uz * t + ux * e * k, Math.atan2(uz * k, -ux * k)); } };
    const pick = (a) => a[Math.floor(rand() * a.length)];
    const loopSegs = roadSegments.filter((s) => s.en === "Bharatpur Colony Road" && !segs.includes(s) && s.x1 < -845 && s.z1 > 985);
    segs.filter((s) => /N S Nagar/.test(s.en)).concat(loopSegs).forEach((s) => along(s, [3.2, 8], 4.9, (x, z, ry) => tryHouse(x, z, ry, 4.5, 4.3, 3, pick(WALLS), pick(TIN))));
    segs.filter((s) => /Badasinghada/.test(s.en) && Math.max(s.z1, s.z2) > 925).forEach((s) => along(s, [4, 11, 18.5], 7.5, (x, z, ry) => { if (rand() < 0.72) tryHouse(x + (rand() - 0.5) * 2, z + (rand() - 0.5) * 2, ry + (rand() - 0.5) * 0.3, 4.6 + rand(), 4.6, rand() < 0.25 ? 6 : 3.1, pick(VW), pick(VR)); }));
    (() => {
      const unit = new THREE.BoxGeometry(1, 1, 1), white = M(0xffffff), dummy = new THREE.Object3D(), col = new THREE.Color();
      const inst = (mt, list, shadow) => { const im = new THREE.InstancedMesh(unit, mt, list.length); list.forEach((e, i) => {
        const h = e.house; dummy.rotation.set(0, h.ry, 0); const c = Math.cos(h.ry), s = Math.sin(h.ry);
        dummy.position.set(h.x + e.p[0] * c + e.p[2] * s, e.p[1], h.z - e.p[0] * s + e.p[2] * c); dummy.scale.set(...e.s); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); if (e.c !== undefined) im.setColorAt(i, col.setHex(e.c)); });
        im.castShadow = !!shadow; im.receiveShadow = true; im.frustumCulled = false; scene.add(im); };
      const w = [], r = [], d = [], g = [], t = [];
      houses.forEach((h, i) => {
        w.push({ house: h, p: [0, h.h / 2, 0], s: [h.w, h.h, h.d], c: h.wall }); r.push({ house: h, p: [0, h.h + 0.12, 0.15], s: [h.w + 0.45, 0.22, h.d + 0.7], c: h.roof });
        d.push({ house: h, p: [-0.7, 1, h.d / 2 + 0.02], s: [0.95, 2, 0.08], c: [0x5b3a22, 0x2f6b4f, 0x365f91][i % 3] });
        g.push({ house: h, p: [1.1, 1.6, h.d / 2 + 0.02], s: [1, 0.9, 0.08] }); if (h.h > 4) g.push({ house: h, p: [0.8, 4.6, h.d / 2 + 0.02], s: [1.1, 1, 0.08] });
        if (i % 3 === 0) t.push({ house: h, p: [1.2, h.h + 0.65, -1], s: [0.9, 0.9, 0.9] });
      });
      if (!w.length) return; inst(white, w, true); inst(white, r, true); inst(white, d); inst(m.glass, g); inst(m.dark, t, true);
    })();

    // ---- Railway along the north side with a standing coal rake ----
    (() => {
      const line = [B(62, 200), B(150, 232), B(250, 245), B(500, 225), B(820, 180), A(400, 225), A(700, 185), A(1000, 150), A(1280, 115)];
      const pts = []; line.forEach((p, i) => { if (!i) return; const q = line[i - 1], L = Math.hypot(p[0] - q[0], p[1] - q[1]), an = Math.atan2(p[0] - q[0], p[1] - q[1]), mx = (p[0] + q[0]) / 2, mz = (p[1] + q[1]) / 2;
        box(scene, m.concrete, 5, 0.3, L + 1, mx, 0.15, mz, false).rotation.y = an;
        for (const o of [-0.8, 0.8]) box(scene, m.rust, 0.14, 0.2, L + 0.4, mx + Math.cos(an) * o, 0.42, mz - Math.sin(an) * o, false).rotation.y = an;
        for (let t = 0; t < L; t += 1.5) pts.push([q[0] + ((p[0] - q[0]) * t) / L, q[1] + ((p[1] - q[1]) * t) / L, an]); });
      const im = new THREE.InstancedMesh(new THREE.BoxGeometry(2.6, 0.1, 0.45), m.dark, pts.length), o = new THREE.Object3D();
      pts.forEach((p, i) => { o.position.set(p[0], 0.33, p[1]); o.rotation.set(0, p[2], 0); o.updateMatrix(); im.setMatrixAt(i, o.matrix); }); im.frustumCulled = false; scene.add(im);
      for (let i = 0; i < 15; i++) { const p = pts[90 + i * 7]; if (!p) break; const g = new THREE.Group(); box(g, i ? m.rust : m.saffron, 2.6, i ? 1.9 : 2.7, 9.4, 0, i ? 1.9 : 2.3, 0); box(g, m.dark, 2, 0.5, 9.8, 0, 0.75, 0, false); if (i) { const c = cyl(g, m.coal, 0.4, 1.7, 0.7, 0, 3.1, 0, 6); c.scale.set(0.7, 1, 2.6); } put(g, p[0], p[1], p[2]); addCollider(p[0] - 4.8, p[0] + 4.8, p[1] - 1.7, p[1] + 1.7, 4); }
    })();

    // ---- Street life: lamp posts, trees, parked autos, people ----
    segs.forEach((s, i) => { if (s.len < 16) return; const o = s.w / 2 + 0.8, x = (s.x1 + s.x2) / 2 + Math.cos(s.angle) * o, z = (s.z1 + s.z2) / 2 - Math.sin(s.angle) * o; if (ctx.nearestRoadDist(x, z) < 0.3) return; cyl(scene, m.steel, 0.06, 0.09, 5.4, x, 2.7, z, 6); box(scene, ctx.lampBulbMat, 0.5, 0.16, 0.5, x, 5.4, z, false); });
    let n = 0;
    for (let i = 0; i < 600 && n < 55; i++) { const x = -1190 + rand() * 410, z = 850 + rand() * 330; if (ctx.nearestRoadDist(x, z) < 2.6 || ctx.nearestRoadDist(x, z) > 60 || ctx.overlapsBuilding(x, z, 1.6, 1.6, 1) || reserved.some((r) => Math.hypot(x - r[0], z - r[1]) < r[2] + 1)) continue; ctx.addTree(x, z, 0.75 + rand() * 0.35); n++; }
    const autos = [];
    for (const x of [-917.5, -947, -1122]) { const [px, pz, ry] = front(x, -1, -1.4); const v = ctx.buildVehicle("auto", 0x15803d); v.position.set(px, 0, pz); v.rotation.y = ry + Math.PI / 2; scene.add(v); autos.push(v); addCollider(px - 1.2, px + 1.2, pz - 0.8, pz + 0.8, 1.8); }
    // Merge the static pieces so the whole township costs only a few dozen draw calls
    (() => {
      scene.updateMatrixWorld(true);
      const sets = new Map(), v = new THREE.Vector3(), nm = new THREE.Matrix3();
      scene.traverse((o) => {
        if (!o.isMesh || o.isInstancedMesh || o.material.map || Array.isArray(o.material) || ctx.animatedFlags.includes(o)) return;
        for (let q = o.parent; q; q = q.parent) if (autos.includes(q)) return;
        const key = o.material.uuid + o.castShadow; if (!sets.has(key)) sets.set(key, []); sets.get(key).push(o);
      });
      sets.forEach((list) => {
        const P = [], N = [];
        list.forEach((o) => {
          const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry, p = g.attributes.position, n = g.attributes.normal; nm.getNormalMatrix(o.matrixWorld);
          for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); P.push(v.x, v.y, v.z); v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize(); N.push(v.x, v.y, v.z); }
          o.parent.remove(o);
        });
        const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(N, 3));
        const o = new THREE.Mesh(g, list[0].material); o.castShadow = list[0].castShadow; o.receiveShadow = true; scene.add(o);
      });
    })();
    ctx.addPeople(26, segs.filter((s) => s.len > 16).concat(roadSegments.filter((s) => s.en === "S Balanda Road" && s.x1 < -880 && s.x1 > -1000)));

    ctx.addZone({ id: "colony", name: "Bharatpur Colony & Market", od: "ଭରତପୁର କଲୋନୀ ଓ ବଜାର", kind: "township", pos: [-945, 870], color: "#fb923c", radius: 200 });
    return { houses: houses.length, shops: si, segs };
  }

  window.BharatpurColony = { install, PLACES, inArea, ROADS };
})();
