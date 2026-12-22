/* Bharatpur Opencast Project (MCL), Talcher Coalfield, Odisha.
 * Self-contained area module: terrain, architecture, live machinery, info cards and the coal run.
 * The mine centre follows its published coordinates (20.95753 N, 85.12891 E); the layout of
 * structures around the pit is a playable approximation, not a survey. */
(() => {
  "use strict";

  // ---- Pit terrain: one continuous spiral haul ramp, two full turns down to the coal floor ----
  const PIT = { cx: -1480, cz: -420, a: 220, b: 165, rings: 5, turns: 2, drop: 16 };
  const FLOOR = PIT.turns * PIT.drop;
  const LANE = 0.62, CREST = 0.66, FACE = 0.7;

  // k = bench number, f = 0..1 across the bench, u = 0..1 around the pit
  function profile(k, f, u) {
    const level = Math.max(0, Math.min(FLOOR, PIT.drop * (k + u)));
    const next = Math.max(0, Math.min(FLOOR, PIT.drop * (k + 1 + u)));
    if (f <= LANE) return -level;
    if (f <= FACE) {
      const berm = 1.4 * Math.min(1, (next - level) / 4);
      const t = f <= CREST ? (f - LANE) / (CREST - LANE) : (FACE - f) / (FACE - CREST);
      return -level + berm * t;
    }
    const raw = PIT.drop * (k + u) + (PIT.drop * (f - FACE)) / (1 - FACE);
    return -Math.max(level, Math.min(next, raw));
  }

  function groundHeight(x, z) {
    const dx = (x - PIT.cx) / PIT.a, dz = (z - PIT.cz) / PIT.b;
    const rho = Math.sqrt(dx * dx + dz * dz);
    if (rho >= 1) return 0;
    let u = Math.atan2(dz, dx) / (Math.PI * 2);
    if (u < 0) u += 1;
    const q = (1 - rho) * PIT.rings - u;
    const k = Math.floor(q);
    return profile(k, q - k, u);
  }

  function pitPoint(s, u) {
    const rho = Math.max(0, 1 - s / PIT.rings), a = u * Math.PI * 2;
    return [PIT.cx + Math.cos(a) * PIT.a * rho, PIT.cz + Math.sin(a) * PIT.b * rho];
  }

  function nearPit(x, z, pad = 0) {
    const dx = (x - PIT.cx) / (PIT.a + pad), dz = (z - PIT.cz) / (PIT.b + pad);
    return dx * dx + dz * dz < 1;
  }

  // Cuts the pit opening out of the game's flat ground layers
  const APRON = { cx: -1535, cz: -345, a: 345, b: 285 }; // laterite working surface around the pit
  function cutPitOpening(mat, withApron = true) {
    mat.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec2 vPitXZ;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvPitXZ = (modelMatrix * vec4(position, 1.0)).xz;");
      sh.fragmentShader = sh.fragmentShader
        .replace("#include <common>", "#include <common>\nvarying vec2 vPitXZ;")
        .replace("void main() {", `void main() {
          vec2 pitD = (vPitXZ - vec2(${PIT.cx.toFixed(1)}, ${PIT.cz.toFixed(1)})) / vec2(${PIT.a.toFixed(1)}, ${PIT.b.toFixed(1)});
          if (dot(pitD, pitD) < 1.0) discard;${withApron ? `
          vec2 aprD = (vPitXZ - vec2(${APRON.cx.toFixed(1)}, ${APRON.cz.toFixed(1)})) / vec2(${(APRON.a - 1).toFixed(1)}, ${(APRON.b - 1).toFixed(1)});
          if (dot(aprD, aprD) < 1.0) discard;` : ""}`);
    };
    mat.customProgramCacheKey = () => `bharatpur-pit-${withApron}`;
    return mat;
  }

  // ---- Places to discover ----
  const PLACES = [
    { id: "gate", od: "ଭରତପୁର ଖଣି ପ୍ରବେଶ ଦ୍ୱାର", en: "Bharatpur Mine Gate", pos: [-1222, -404], r: 20,
      info: "Entry to Mahanadi Coalfields' Bharatpur opencast mine in Talcher tehsil, Angul district. Loaded tippers are checked and weighed here." },
    { id: "office", od: "ଭରତପୁର କ୍ଷେତ୍ର କାର୍ଯ୍ୟାଳୟ", en: "Bharatpur Area Office", pos: [-1206, -462], r: 34,
      info: "Bharatpur is one of the working areas MCL runs in the Talcher Coalfield. Planning, safety and despatch are managed from the area office." },
    { id: "view", od: "ଖଣି ଦର୍ଶନ ସ୍ଥଳ", en: "Pit View Point", pos: [-1480, -222], r: 22,
      info: "Look north over the benches. Rock above the coal (overburden) is stripped in steps so each face stays low enough to be stable." },
    { id: "ramp", od: "ହଲ୍ ରାସ୍ତା", en: "Pit Haul Ramp", pos: [-1480, -272], r: 22,
      info: "Haul roads wind down at a gentle grade because a loaded dumper can't climb a steep one. Keep behind the berm: it is there to stop runaway trucks." },
    { id: "seam", od: "କୋଇଲା ସ୍ତର", en: "Coal Seams", pos: [-1590, -420], r: 28,
      info: "Eleven seams are correlated in the Bharatpur block: seam I in the Karharbari Formation and seams II to XI in the Barakar Formation." },
    { id: "floor", od: "ଖଣି ତଳ", en: "Pit Floor & Shovel Face", pos: [-1480, -420], r: 40,
      info: "Shovels load dumpers at the coal face. Rainwater and seepage collect in the sump, the lowest corner, and are pumped out." },
    { id: "chp", od: "କୋଇଲା ହ୍ୟାଣ୍ଡଲିଂ ପ୍ଲାଣ୍ଟ", en: "Coal Handling Plant", pos: [-1440, -205], r: 24,
      info: "Dumpers tip into the receiving hopper. Coal is crushed, then travels up a covered conveyor to the loading silo." },
    { id: "silo", od: "ରାପିଡ୍ ଲୋଡିଂ ସାଇଲୋ", en: "Rapid Loading Silo", pos: [-1560, -205], r: 24,
      info: "Part of Coal India's First Mile Connectivity work: conveyor and silo loading fills rail wagons directly and cuts road haulage and dust." },
    { id: "siding", od: "ଭରତପୁର ରେଳ ସାଇଡିଂ", en: "Bharatpur Railway Siding", pos: [-1700, -207], r: 30,
      info: "Rakes of open wagons creep under the silo as they fill. Talcher coal mostly feeds thermal power stations." },
    { id: "dump", od: "ଓଭରବର୍ଡେନ୍ ଡମ୍ପ", en: "Overburden Dump & Plantation", pos: [-1790, -320], r: 34,
      info: "Stripped rock is stacked in terraces, then covered with soil and planted so the slopes hold together through the monsoon." },
    ...window.BharatpurColony.PLACES,
  ];

  const ROADS = [
    { w: 12, od: "ଭରତପୁର ଖଣି ରାସ୍ତା", en: "Bharatpur Mine Road",
      pts: [[-1169.2, -377.8], [-1200, -394], [-1244, -414], [-1270, -420]] },
    { w: 10, od: "ଭରତପୁର ସାଇଡିଂ ରାସ୍ତା", en: "Bharatpur Siding Road",
      pts: [[-1218.2, -236.7], [-1262, -220], [-1340, -208], [-1480, -205], [-1640, -205], [-1745, -212], [-1775, -245], [-1785, -330], [-1770, -400]] },
  ];

  function install(ctx) {
    const { THREE, scene, rand, addCollider, buildingBoxes, removable, roadSegments, driveableSegments, player } = ctx;
    const M = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...o });
    const mat = {
      coal: M(0x18191d, { roughness: 0.95 }), asphalt: M(0x33322f, { roughness: 0.95 }), laterite: M(0x9c6b4e),
      steel: M(0x64748b, { metalness: 0.45, roughness: 0.55 }), dark: M(0x181c22), yellow: M(0xeab308, { roughness: 0.45, metalness: 0.25 }),
      wall: M(0xefe3c8), blue: M(0x1e4e8c), roof: M(0x9e4731), white: M(0xf1f5f9), red: M(0xc62828),
      concrete: M(0x9aa3ad), green: M(0x3b8038), soil: M(0x7c6248), soil2: M(0x6d7a45), rust: M(0x7a3b24, { metalness: 0.3 }),
      glass: M(0x13283c, { roughness: 0.15, metalness: 0.7 }), water: M(0x2f6f73, { roughness: 0.12, metalness: 0.35 }),
      saffron: M(0xe0672a), orange: M(0xea580c),
    };
    const lamp = ctx.lampBulbMat;
    const box = (g, m, w, h, d, x, y, z, shadow = true) => {
      const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
      o.position.set(x, y, z); o.castShadow = shadow; o.receiveShadow = true; g.add(o); return o;
    };
    const cyl = (g, m, r1, r2, h, x, y, z, n = 12) => {
      const o = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, n), m);
      o.position.set(x, y, z); o.castShadow = true; g.add(o); return o;
    };
    // Straight member between two points
    const beam = (g, m, p, q, w, h) => {
      const A = new THREE.Vector3(...p), B = new THREE.Vector3(...q);
      const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, A.distanceTo(B)), m);
      o.position.copy(A).add(B).multiplyScalar(0.5); o.lookAt(B); o.castShadow = true; g.add(o); return o;
    };
    const sign = (g, od, en, sub, w, h, x, y, z, ry = 0) => {
      const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.25),
        new THREE.MeshStandardMaterial({ map: ctx.makeSign(od, en, sub), roughness: 0.5 }));
      o.position.set(x, y, z); o.rotation.y = ry; g.add(o); return o;
    };
    const place = (g, x, z, ry = 0) => { g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g); return g; };
    const solid = (x, z, w, d, h) => addCollider(x - w / 2, x + w / 2, z - d / 2, z + d / 2, h);

    // ---- Make room: generated houses and trees that sit on the new roads and yards ----
    const segDist = ctx.pointToSegDistSq;
    const yards = [[-1262, -1172, -560, -428], [-1500, -1330, -200, -120], [-1262, -1190, -436, -380]];
    const blocked = (x, z) => {
      if (nearPit(x, z, 24)) return true;
      if (yards.some((y) => x > y[0] - 6 && x < y[1] + 6 && z > y[2] - 6 && z < y[3] + 6)) return true;
      if (x > -2100 && x < -1320 && z > -152 && z < -128) return true;
      return ROADS.some((r) => r.pts.some((p, i) => i &&
        segDist(x, z, r.pts[i - 1][0], r.pts[i - 1][1], p[0], p[1]) < (r.w / 2 + 14) ** 2));
    };
    removable.forEach((r) => {
      if (!blocked(r.x, r.z)) return;
      r.mesh.parent && r.mesh.parent.remove(r.mesh);
      const i = r.box ? buildingBoxes.indexOf(r.box) : -1;
      if (i >= 0) buildingBoxes.splice(i, 1);
    });

    // ---- Pit mesh with visible strata ----
    (() => {
      const pos = [], col = [], STEPS = 200, c = new THREE.Color();
      const bands = [[3, 0xa5603c], [6.5, 0xb8935f], [9.5, 0x1b1b20], [11.5, 0x81776a], [14, 0x202026], [16.4, 0x6f665c],
        [20, 0xa08a68], [25, 0x17171b], [26.8, 0x777069], [99, 0x141418]];
      const faceColor = (d) => bands.find((b) => d < b[0])[1];
      const fs = [0, 0.3, LANE, CREST, FACE];
      for (let i = 1; i <= 10; i++) fs.push(FACE + ((1 - FACE) * i) / 10);
      const row = (u) => {
        const out = [];
        for (let k = -1; k < PIT.turns; k++) for (const f of fs) {
          const s = k + f + u;
          if (s <= 0) { const p = pitPoint(0, u); out.push([p[0], 0, p[1], k, f]); continue; }
          const p = pitPoint(s, u); out.push([p[0], profile(k, f, u), p[1], k, f]);
        }
        for (const t of [0.35, 0.7, 1]) {
          const s0 = PIT.turns + u, p = pitPoint(s0 + (PIT.rings - s0) * t, u);
          out.push([p[0], -FLOOR, p[1], 9, 0]);
        }
        return out;
      };
      let prev = row(0);
      for (let i = 1; i <= STEPS; i++) {
        const cur = row(i / STEPS);
        for (let j = 0; j < cur.length - 1; j++) {
          const A = prev[j], B = prev[j + 1], C = cur[j], D = cur[j + 1];
          const avg = -(A[1] + B[1] + C[1] + D[1]) / 4, face = B[4] > FACE && B[3] < 9;
          const hex = face && Math.abs(A[1] - B[1]) > 0.05 ? faceColor(avg)
            : B[3] === 9 ? 0x34333a : avg < 0.4 ? 0x8a5f45 : B[4] > LANE ? 0x9a7050 : 0x74614f;
          const n = 0.92 + 0.16 * (((i * 7919 + j * 104729) % 97) / 97);
          for (const [P, Q, R] of [[A, C, B], [B, C, D]]) {
            pos.push(P[0], P[1], P[2], Q[0], Q[1], Q[2], R[0], R[1], R[2]);
            c.setHex(hex).multiplyScalar(n);
            for (let v = 0; v < 3; v++) col.push(c.r, c.g, c.b);
          }
        }
        prev = cur;
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
      g.computeVertexNormals();
      const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.97, side: THREE.DoubleSide }));
      m.receiveShadow = true; scene.add(m);
    })();

    // Laterite working surface around the mine
    (() => {
      const m = cutPitOpening(M(0x80604a, { roughness: 0.98 }), false);
      const o = new THREE.Mesh(new THREE.CircleGeometry(1, 160), m);
      o.rotation.x = -Math.PI / 2; o.scale.set(APRON.a, APRON.b, 1); o.position.set(APRON.cx, 0.02, APRON.cz); o.receiveShadow = true; scene.add(o);
    })();

    // ---- Roads ----
    function addSeg(p, q, w, od, en) {
      const len = Math.hypot(q[0] - p[0], q[1] - p[1]);
      if (len < 0.8) return null;
      const s = { x1: p[0], z1: p[1], x2: q[0], z2: q[1], w, name: `${od} · ${en}`, od, en, type: "service", isPath: false,
        len, angle: Math.atan2(q[0] - p[0], q[1] - p[1]) };
      roadSegments.push(s); driveableSegments.push(s); return s;
    }
    let gateSeg = null;
    ROADS.forEach((r) => r.pts.forEach((p, i) => {
      cyl(scene, mat.asphalt, r.w * 0.51, r.w * 0.51, 0.16, p[0], 0.1, p[1], 18).castShadow = false;
      if (!i) return;
      const s = addSeg(r.pts[i - 1], p, r.w, r.od, r.en);
      const mx = (s.x1 + s.x2) / 2, mz = (s.z1 + s.z2) / 2;
      const a = box(scene, mat.laterite, r.w + 3, 0.12, s.len + 2, mx, 0.05, mz, false);
      const b = box(scene, mat.asphalt, r.w, 0.16, s.len, mx, 0.1, mz, false);
      a.rotation.y = b.rotation.y = s.angle;
      if (r === ROADS[0] && i === 2) gateSeg = s;
    }));

    // Spiral ramp centreline: used for street names, minimap, reset and truck routes
    const ramp = [];
    for (let i = 0; i <= 64; i++) {
      const t = (i / 64) * PIT.turns;
      ramp.push(pitPoint(t + 0.31, t % 1));
    }
    for (let i = 1; i < ramp.length; i++) addSeg(ramp[i - 1], ramp[i], 12, "ଭରତପୁର ହଲ୍ ରାସ୍ତା", "Bharatpur Pit Haul Ramp");
    const floorPt = [PIT.cx + 34, PIT.cz + 8];
    addSeg(ramp[ramp.length - 1], floorPt, 12, "ଖଣି ତଳ", "Bharatpur Pit Floor");

    // ---- Gate, check post, weighbridge ----
    ctx.buildArch(gateSeg, "ଭରତପୁର ଖୋଲାମୁହାଁ କୋଇଲା ଖଣି", "MCL · BHARATPUR OPENCAST PROJECT", "#991b1b");
    (() => {
      const g = new THREE.Group();
      box(g, mat.wall, 5, 3.4, 4, 0, 1.7, 0); box(g, mat.blue, 6, 0.4, 5, 0, 3.6, 0); box(g, mat.glass, 3, 1.2, 0.1, 0, 2, 2.05);
      place(g, -1212, -416, 0.4); solid(-1212, -416, 6, 5, 4);
      const w = new THREE.Group();
      box(w, mat.steel, 5, 0.2, 15, 0, 0.2, 0, false);
      for (const x of [-2.7, 2.7]) box(w, mat.yellow, 0.3, 0.5, 15, x, 0.3, 0, false);
      box(w, mat.white, 4, 3.2, 4, 7.5, 1.6, 0); box(w, mat.red, 4.6, 0.35, 4.6, 7.5, 3.3, 0);
      sign(w, "ଓଜନ ସେତୁ", "WEIGHBRIDGE", "ଭରତପୁର", 5, 2.1, 7.5, 4.7, 0, -Math.PI / 2);
      place(w, -1206, -385, gateSeg.angle);
      const ox = -1206 + Math.cos(gateSeg.angle) * 7.5, oz = -385 - Math.sin(gateSeg.angle) * 7.5;
      solid(ox, oz, 4.6, 4.6, 4);
    })();

    // ---- Area office, canteen, workshop ----
    function hall(x, z, w, d, h, wall, roof, od, en, sub, opt = {}) {
      const g = new THREE.Group();
      box(g, wall, w, h, d, 0, h / 2, 0); box(g, roof, w + 1.4, 0.5, d + 1.4, 0, h + 0.25, 0);
      const n = Math.max(2, Math.floor(w / 4.2));
      for (let fl = 0; fl < Math.max(1, Math.floor(h / 3.4)); fl++) for (let i = 0; i < n; i++) {
        const wx = (i + 0.5) * (w / n) - w / 2;
        if (fl === 0 && Math.abs(wx) < 2) continue;
        box(g, mat.glass, 1.7, 1.3, 0.12, wx, 1.9 + fl * 3.4, d / 2 + 0.03, false);
        box(g, roof, 2.2, 0.15, 0.7, wx, 2.8 + fl * 3.4, d / 2 + 0.3, false);
      }
      box(g, mat.dark, 2.4, 2.7, 0.14, 0, 1.35, d / 2 + 0.03, false);
      sign(g, od, en, sub, Math.min(w * 0.75, 11), 2.3, 0, h + 1.7, d / 2);
      const ry = opt.ry || 0;
      place(g, x, z, ry);
      const c = Math.abs(Math.cos(ry)), s = Math.abs(Math.sin(ry));
      solid(x, z, w * c + d * s, w * s + d * c, h);
      return g;
    }
    hall(-1212, -486, 36, 13, 8, mat.wall, mat.blue, "ଭରତପୁର କ୍ଷେତ୍ର କାର୍ଯ୍ୟାଳୟ", "BHARATPUR AREA OFFICE", "ଏମ୍.ସି.ଏଲ୍ · MCL");
    (() => { // flagpole, parking shade
      cyl(scene, mat.white, 0.09, 0.13, 13, -1212, 6.5, -462, 8);
      box(scene, M(0xff9933), 3.2, 0.7, 0.06, -1210.3, 12.4, -462); box(scene, mat.white, 3.2, 0.7, 0.06, -1210.3, 11.7, -462);
      box(scene, M(0x138808), 3.2, 0.7, 0.06, -1210.3, 11, -462);
      box(scene, mat.blue, 16, 0.2, 6, -1240, 3, -462);
      for (const x of [-1247, -1233]) cyl(scene, mat.steel, 0.12, 0.12, 3, x, 1.5, -462, 6);
    })();
    hall(-1226, -530, 24, 14, 7, mat.steel, mat.orange, "ଏଚ୍.ଇ.ଏମ୍.ଏମ୍ କର୍ମଶାଳା", "HEMM WORKSHOP", "ଭରତପୁର");

    // ---- View point ----
    (() => {
      const g = new THREE.Group();
      for (const [x, z] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) cyl(g, mat.steel, 0.16, 0.2, 8, x, 4, z, 6);
      box(g, mat.concrete, 8, 0.3, 8, 0, 5, 0); box(g, mat.roof, 9, 0.3, 9, 0, 8.1, 0);
      for (const [w, d, x, z] of [[8, 0.12, 0, -4], [8, 0.12, 0, 4], [0.12, 8, -4, 0], [0.12, 8, 4, 0]]) box(g, mat.yellow, w, 0.9, d, x, 5.7, z, false);
      beam(g, mat.steel, [4.5, 0.1, 9], [4.5, 5, 0], 1.4, 0.2);
      sign(g, "ଖଣି ଦର୍ଶନ ସ୍ଥଳ", "BHARATPUR VIEW POINT", "ସ୍ୱାଗତମ୍", 7, 2.4, 0, 2.6, 4.2);
      place(g, -1480, -232); solid(-1480, -232, 8, 8, 8);
    })();

    // ---- Coal handling plant, conveyor, silo, siding ----
    const TRACK_Z = -140, SILO_X = -1560;
    (() => {
      const g = new THREE.Group();
      box(g, mat.concrete, 16, 4, 11, -1440, 2, -184);                    // tipping hopper
      box(g, mat.coal, 12, 0.6, 7, -1440, 4.2, -184);
      box(g, mat.steel, 12, 15, 11, -1440, 7.5, -168); box(g, mat.blue, 13, 0.6, 12, -1440, 15.3, -168);
      sign(g, "କୋଇଲା ହ୍ୟାଣ୍ଡଲିଂ ପ୍ଲାଣ୍ଟ", "BHARATPUR CHP", "ଏମ୍.ସି.ଏଲ୍", 10, 3.6, -1440, 11, -173.8, Math.PI);
      solid(-1440, -176, 17, 28, 15);
      // covered conveyor on trestles
      const A = [-1446, 12, -166], B = [SILO_X + 4, 37, TRACK_Z];
      beam(g, mat.blue, A, B, 3.2, 3); beam(g, mat.yellow, [A[0], A[1] - 1.8, A[2]], [B[0], B[1] - 1.8, B[2]], 3.6, 0.4);
      for (const t of [0.25, 0.5, 0.75]) {
        const x = A[0] + (B[0] - A[0]) * t, y = A[1] + (B[1] - A[1]) * t - 2, z = A[2] + (B[2] - A[2]) * t;
        for (const o of [-1.6, 1.6]) beam(g, mat.steel, [x, 0, z + o * 1.8], [x, y, z + o], 0.45, 0.45);
        solid(x, z, 1.4, 7, y);
      }
      // silo on legs so wagons pass underneath
      cyl(g, mat.concrete, 8, 8, 24, SILO_X, 22, TRACK_Z, 24); cyl(g, mat.steel, 8, 2.4, 4, SILO_X, 8, TRACK_Z, 24);
      cyl(g, mat.blue, 8.6, 8.6, 3, SILO_X, 35.5, TRACK_Z, 24);
      for (const y of [16, 22, 28]) cyl(g, mat.yellow, 8.12, 8.12, 0.5, SILO_X, y, TRACK_Z, 24);
      for (const x of [-6, 6]) for (const z of [-6, 6]) {
        cyl(g, mat.concrete, 0.8, 0.9, 10.5, SILO_X + x, 5.2, TRACK_Z + z, 10); solid(SILO_X + x, TRACK_Z + z, 2, 2, 10);
      }
      sign(g, "ଭରତପୁର ସାଇଲୋ", "RAPID LOADING SILO", "ଏମ୍.ସି.ଏଲ୍", 11, 4.6, SILO_X, 23, TRACK_Z - 8.2, Math.PI);
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.8, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff453a }));
      tip.position.set(SILO_X, 38, TRACK_Z); g.add(tip);
      // stockpiles
      for (const [x, r, h] of [[-1630, 19, 11], [-1664, 16, 9]]) {
        const p = new THREE.Mesh(new THREE.ConeGeometry(r, h, 14), mat.coal); p.position.set(x, h / 2, -174); p.castShadow = true; g.add(p);
        solid(x, -174, r * 1.3, r * 1.3, h);
      }
      // substation
      box(g, mat.wall, 7, 3.6, 5, -1385, 1.8, -182);
      for (let i = 0; i < 3; i++) { box(g, mat.steel, 2.4, 2.6, 2.4, -1395 - i * 4, 1.4, -170); cyl(g, mat.white, 0.2, 0.25, 1.6, -1395 - i * 4, 3.4, -170, 6); }
      sign(g, "ବିଦ୍ୟୁତ୍ ଉପକେନ୍ଦ୍ର", "33 KV SUBSTATION", "ବିପଦ · DANGER", 5, 2.1, -1385, 4.7, -184.6, Math.PI);
      solid(-1391, -176, 22, 17, 4);
      // track
      const x0 = -2060, x1 = -1330, mid = (x0 + x1) / 2, L = x1 - x0;
      box(g, mat.concrete, L, 0.3, 5, mid, 0.12, TRACK_Z, false);
      const n = Math.floor(L / 2.4), tie = new THREE.InstancedMesh(new THREE.BoxGeometry(0.7, 0.16, 4), mat.white, n), m4 = new THREE.Matrix4();
      for (let i = 0; i < n; i++) tie.setMatrixAt(i, m4.makeTranslation(x0 + 1 + i * 2.4, 0.34, TRACK_Z));
      tie.instanceMatrix.needsUpdate = true; tie.frustumCulled = false; g.add(tie);
      for (const z of [-1.25, 1.25]) box(g, mat.rust, L, 0.22, 0.18, mid, 0.52, TRACK_Z + z, false);
      for (const x of [x0, x1]) { box(g, mat.red, 1, 2.2, 4.4, x, 1.1, TRACK_Z); solid(x, TRACK_Z, 1.2, 4.6, 2); }
      const sg = sign(g, "ଭରତପୁର ସାଇଡିଂ", "BHARATPUR SIDING", "ରେଳପଥ", 9, 3.6, -1700, 5, -152, Math.PI);
      sg.castShadow = true; for (const x of [-3.6, 3.6]) cyl(g, mat.white, 0.15, 0.15, 4, -1700 + x, 2, -152, 6);
      solid(-1700, -152, 9, 1, 6);
      scene.add(g);
    })();

    // Coal rake: locomotive and wagons creeping under the silo
    const train = new THREE.Group(), WAGONS = 12, WL = 13, coalTops = [];
    (() => {
      box(train, mat.saffron, 16, 3.4, 3.2, 0, 2.9, 0); box(train, mat.white, 16.1, 0.5, 3.25, 0, 2.3, 0, false);
      box(train, mat.dark, 16, 0.7, 2.8, 0, 0.95, 0); box(train, mat.glass, 0.1, 1, 2.6, 8.03, 3.7, 0, false);
      sign(train, "ଭାରତୀୟ ରେଳ", "INDIAN RAILWAYS", "WAG-9", 6, 1.5, 0, 3.4, -1.7, Math.PI);
      for (let i = 0; i < WAGONS; i++) {
        const x = -(i + 1) * WL - 2;
        box(train, mat.rust, WL - 1, 2.5, 3.2, x, 2.2, 0); box(train, mat.dark, WL - 0.4, 0.4, 2.4, x, 0.85, 0, false);
        for (const w of [-4, 4]) box(train, mat.dark, 2.4, 0.8, 2.7, x + w, 0.75, 0, false);
        const c = new THREE.Mesh(new THREE.ConeGeometry(1.7, 1.4, 6), mat.coal); c.scale.set(3.1, 1, 0.9); c.position.set(x, 3.9, 0); train.add(c);
        coalTops.push({ mesh: c, x });
      }
      train.position.set(SILO_X + 20, 0, TRACK_Z); scene.add(train);
    })();
    const trainBox = addCollider(0, 0, TRACK_Z - 1.8, TRACK_Z + 1.8, 4);
    const TMIN = -2050 + WAGONS * WL + 12, TMAX = -1345;
    let trainV = 3.2;

    // ---- Overburden dump, terraced and part-planted ----
    [[-1872, -430, 100, 78, 12], [-1878, -434, 74, 56, 24], [-1884, -438, 46, 34, 34]].forEach(([x, z, rx, rz, top], i) => {
      const h = i === 2 ? 10 : 12;
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.86, 1, h, 28), [mat.soil, mat.soil, mat.soil2][i]);
      m.scale.set(rx, 1, rz); m.position.set(x, top - h / 2, z); m.castShadow = m.receiveShadow = true; scene.add(m);
      const n = [0, 12, 9][i];
      for (let t = 0; t < n; t++) {
        const a = (t / n) * 6.283, y = top - h;
        const c = cyl(scene, mat.dark, 0.2, 0.3, 2.4, x + Math.cos(a) * rx * 1.12, y + 1.2, z + Math.sin(a) * rz * 1.12, 5); c.castShadow = false;
        const f = new THREE.Mesh(new THREE.DodecahedronGeometry(2.1, 0), mat.green); f.position.set(c.position.x, y + 3.6, c.position.z); f.castShadow = true; scene.add(f);
      }
    });
    for (let i = -3; i <= 3; i++) { // stepped colliders follow the oval outline
      const z = -430 + i * 21, w = 2 * 97 * Math.sqrt(Math.max(0, 1 - ((Math.abs(i) * 21) / 86) ** 2));
      solid(-1872, z, w, 21, 34);
    }
    (() => { const g = new THREE.Group(); sign(g, "ଓଭରବର୍ଡେନ୍ ଡମ୍ପ", "OVERBURDEN DUMP", "ବୃକ୍ଷରୋପଣ · GREEN BELT", 6, 2.5, 0, 3.4, 0);
      for (const x of [-2, 2]) cyl(g, mat.white, 0.1, 0.1, 3, x, 1.5, 0, 6); place(g, -1772, -348, Math.PI / 2); })();

    // ---- Pit floor: shovel, drill, sump, coal piles, floodlights ----
    const shovel = new THREE.Group(), arm = new THREE.Group();
    (() => {
      box(shovel, mat.dark, 2, 1.8, 10, -3.2, 0.9, 0); box(shovel, mat.dark, 2, 1.8, 10, 3.2, 0.9, 0);
      const top = new THREE.Group(); top.position.y = 1.9; shovel.add(top); shovel.userData.top = top;
      box(top, mat.yellow, 7, 4.4, 9, 0, 2.3, -1.5); box(top, mat.glass, 2.2, 1.8, 0.15, -2, 3.2, 3.05, false);
      box(top, mat.dark, 6, 1.6, 1.4, 0, 1.6, -6.4);
      arm.position.set(1, 2, 3); top.add(arm);
      beam(arm, mat.yellow, [0, 0, 0], [0, 9, 9], 1.2, 1.4); beam(arm, mat.steel, [0, 9, 9], [0, 1.5, 14], 0.9, 1);
      box(arm, mat.dark, 3.4, 2.4, 3, 0, 0.8, 14);
      shovel.position.set(PIT.cx - 20, -FLOOR, PIT.cz - 14); scene.add(shovel); solid(PIT.cx - 20, PIT.cz - 14, 9, 11, 0);
      const pile = (x, z, r, h) => { const p = new THREE.Mesh(new THREE.ConeGeometry(r, h, 11), mat.coal); p.position.set(x, -FLOOR + h / 2, z); scene.add(p); solid(x, z, r * 1.2, r * 1.2, 0); };
      pile(PIT.cx - 38, PIT.cz + 4, 13, 8); pile(PIT.cx - 28, PIT.cz + 24, 9, 5);
      const sump = new THREE.Mesh(new THREE.CircleGeometry(1, 28), mat.water); sump.rotation.x = -Math.PI / 2; sump.scale.set(17, 9, 1);
      sump.position.set(PIT.cx + 18, -FLOOR + 0.1, PIT.cz - 28); scene.add(sump);
      const pump = new THREE.Group(); box(pump, mat.blue, 3, 1.8, 2, 0, 1, 0); cyl(pump, mat.steel, 0.2, 0.2, 7, 3, 0.6, 0, 6).rotation.z = 1.57;
      pump.position.set(PIT.cx + 6, -FLOOR, PIT.cz - 34); scene.add(pump);
      const drill = new THREE.Group(); box(drill, mat.orange, 3, 2.2, 5.5, 0, 1.7, 0); box(drill, mat.dark, 3.6, 0.9, 5.5, 0, 0.45, 0);
      box(drill, mat.steel, 0.7, 12, 0.7, 0, 6.4, 2.8); const dp = pitPoint(1 + 0.75 + 0.12, 0.75);
      drill.position.set(dp[0], groundHeight(dp[0], dp[1]), dp[1]); scene.add(drill); solid(dp[0], dp[1], 4, 5, 0);
      for (const [x, z] of [[-1698, -330], [-1262, -520], [-1330, -246], [-1640, -560]]) {
        const g = new THREE.Group(); cyl(g, mat.steel, 0.2, 0.42, 22, 0, 11, 0, 8); box(g, mat.dark, 5, 0.4, 1, 0, 22, 0);
        for (const o of [-1.8, -0.6, 0.6, 1.8]) box(g, lamp, 0.8, 0.8, 0.5, o, 22.4, 0, false);
        place(g, x, z, Math.atan2(PIT.cx - x, PIT.cz - z)); solid(x, z, 1.2, 1.2, 22);
      }
    })();

    // Floodlighting: on at sunset and night
    const flood = new THREE.PointLight(0xffe2b0, 0, 420, 0.9);
    flood.position.set(PIT.cx, 34, PIT.cz); scene.add(flood);

    // Ramp hazard posts on the berm crest
    (() => {
      const pts = [];
      for (let i = 0; i < 90; i++) { const t = (i / 90) * 1.95, u = t % 1, k = Math.floor(t); pts.push([...pitPoint(t + CREST, u), profile(k, CREST, u)]); }
      [[mat.white, 0.45], [mat.red, 1.25]].forEach(([m, y]) => {
        const im = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.13, 0.13, 0.8, 6), m, pts.length), m4 = new THREE.Matrix4();
        pts.forEach((p, i) => im.setMatrixAt(i, m4.makeTranslation(p[0], p[2] + y, p[1])));
        im.instanceMatrix.needsUpdate = true; im.frustumCulled = false; scene.add(im);
      });
    })();

    // ---- Green belt ----
    [[-1300, -238], [-1390, -226], [-1530, -222], [-1590, -224], [-1650, -226], [-1722, -250], [-1185, -440], [-1236, -444], [-1190, -520], [-1330, -192], [-1500, -186]]
      .forEach(([x, z], i) => { if (ctx.nearestRoadDist(x, z) > 3) ctx.addTree(x, z, 1.1, i % 3 === 0 ? "flowering" : "banyan"); });

    // ---- Working dumpers: coal face to CHP hopper and back ----
    const route = [floorPt, ...ramp.slice().reverse(), [-1244, -414], [-1200, -394], [-1169.2, -377.8], [-1173.2, -360.1], [-1181.6, -329.6], [-1218.2, -236.7],
      [-1262, -220], [-1340, -208], [-1440, -205]];
    const cum = [0];
    for (let i = 1; i < route.length; i++) cum.push(cum[i - 1] + Math.hypot(route[i][0] - route[i - 1][0], route[i][1] - route[i - 1][1]));
    const total = cum[cum.length - 1];
    const along = (d) => {
      let i = 1; while (i < cum.length - 1 && cum[i] < d) i++;
      const t = Math.max(0, Math.min(1, (d - cum[i - 1]) / (cum[i] - cum[i - 1]))), p = route[i - 1], q = route[i];
      return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, Math.atan2(q[0] - p[0], q[1] - p[1])];
    };
    const wheelGeo = new THREE.CylinderGeometry(1.05, 1.05, 0.9, 12); wheelGeo.rotateZ(Math.PI / 2);
    const dumpers = [];
    for (let i = 0; i < 6; i++) {
      const g = new THREE.Group();
      box(g, mat.dark, 2.6, 0.7, 8, 0, 1.4, 0); box(g, mat.yellow, 3.6, 1.8, 5.4, 0, 2.9, -1); box(g, mat.yellow, 3.6, 0.25, 2, 0, 3.9, 2.6);
      box(g, mat.yellow, 2.8, 1.7, 2, 0, 2.4, 2.9); box(g, mat.glass, 2.3, 0.8, 0.1, 0, 2.8, 3.95, false);
      const load = new THREE.Mesh(new THREE.ConeGeometry(1.9, 1.5, 7), mat.coal); load.scale.z = 1.4; load.position.set(0, 4.4, -1); g.add(load);
      for (const x of [-1.7, 1.7]) for (const z of [2.6, -1, -3]) { const w = new THREE.Mesh(wheelGeo, mat.dark); w.position.set(x, 1.05, z); g.add(w); }
      g.rotation.order = "YXZ"; scene.add(g);
      dumpers.push({ g, load, d: (total * i) / 6 * 0.98 + 10, dir: i % 2 ? 1 : -1, wait: 0, x: 0, z: 0 });
    }
    // Water sprinkler loops the siding road
    const tanker = new THREE.Group();
    box(tanker, mat.dark, 2.2, 0.5, 7, 0, 0.9, 0); box(tanker, mat.blue, 2.4, 2, 2, 0, 2, 2.6); box(tanker, mat.glass, 2, 0.8, 0.1, 0, 2.3, 3.65, false);
    const tank = cyl(tanker, mat.white, 1.2, 1.2, 4.8, 0, 2.3, -1); tank.rotation.x = Math.PI / 2;
    for (const x of [-1.1, 1.1]) for (const z of [2.4, -2.2]) { const w = new THREE.Mesh(wheelGeo, mat.dark); w.scale.set(0.4, 0.55, 0.55); w.position.set(x, 0.58, z); tanker.add(w); }
    const sprayMat = new THREE.MeshBasicMaterial({ color: 0xcfe8f5, transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide });
    const spray = new THREE.Mesh(new THREE.ConeGeometry(3.2, 1.6, 12, 1, true), sprayMat); spray.position.set(0, 0.8, -4.4); tanker.add(spray);
    scene.add(tanker);
    const sr = ROADS[1].pts; let tk = { i: 0, t: 0, dir: 1, x: 0, z: 0 };

    // ---- Blasting ----
    const dust = [];
    for (let i = 0; i < 14; i++) {
      const m = new THREE.Mesh(new THREE.DodecahedronGeometry(5, 1), new THREE.MeshBasicMaterial({ color: 0x8f7c68, transparent: true, opacity: 0, depthWrite: false }));
      m.visible = false; scene.add(m); dust.push({ m, a: (i / 14) * 6.283, v: 3 + rand() * 5 });
    }
    const blastAt = [PIT.cx - 128, PIT.cz - 60];
    let blastT = 45, blastLife = 0, warned = false;

    // ---- Info card + coal run UI ----
    const card = document.getElementById("place-card");
    const cardQ = (s) => card.querySelector(s);
    const found = new Set(); let inside = null, cardT = 0;
    function showCard(p) {
      cardQ(".pc-od").textContent = p.od; cardQ(".pc-en").textContent = p.en; cardQ(".pc-info").textContent = p.info;
      cardQ(".pc-count").textContent = `BHARATPUR ${found.size}/${PLACES.length}`;
      card.classList.add("show"); cardT = 9;
    }
    const jobRing = new THREE.Mesh(new THREE.TorusGeometry(6, 0.4, 8, 28), new THREE.MeshBasicMaterial({ color: 0xfb923c }));
    jobRing.rotation.x = Math.PI / 2; scene.add(jobRing);
    const jobBeam = new THREE.Mesh(new THREE.CylinderGeometry(5.4, 5.4, 60, 18, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xfb923c, transparent: true, opacity: 0.18, side: THREE.DoubleSide, depthWrite: false }));
    scene.add(jobBeam);
    const carCoal = new THREE.Mesh(new THREE.ConeGeometry(0.85, 0.7, 7), mat.coal); carCoal.position.set(0, 2.05, -0.3); carCoal.visible = false; carCoal.userData.shared = true; ctx.playerMesh.add(carCoal);
    const LOAD = [floorPt[0] + 6, floorPt[1] + 12], TIP = [-1440, -205];
    let loaded = false, trips = 0;
    function setJob() {
      const [x, z] = loaded ? TIP : LOAD, y = groundHeight(x, z);
      jobRing.position.set(x, y + 0.6, z); jobBeam.position.set(x, y + 30, z); carCoal.visible = loaded;
    }
    setJob();

    // Fast travel now lands on the mine road; the old coordinates stay with the Ananta workings
    const zone = ctx.zones.find((z) => z.id === "bharatpur");
    if (zone) { zone.pos = [(gateSeg.x1 + gateSeg.x2) / 2, (gateSeg.z1 + gateSeg.z2) / 2]; }

    const bump = (x, z, r) => {
      const dx = player.x - x, dz = player.z - z, d = Math.hypot(dx, dz);
      if (d >= r || d < 0.01) return;
      player.x += (dx / d) * (r - d); player.z += (dz / d) * (r - d);
      if (player.speed > 6) { ctx.crash(); player.vx *= 0.5; player.vz *= 0.5; }
    };

    function update(dt, now, started) {
      if (Math.hypot(player.x - PIT.cx, player.z - PIT.cz) > 1500 && player.z < 600) return;

      flood.intensity = [0, 22, 62][ctx.timeMode()];
      train.position.x += trainV * dt;
      if (train.position.x > TMAX) trainV = -3.2; else if (train.position.x < TMIN) trainV = 3.2;
      trainBox.maxX = train.position.x + 8; trainBox.minX = train.position.x - WAGONS * WL - 8;
      coalTops.forEach((c) => { c.mesh.visible = train.position.x + c.x > SILO_X - 1; });

      const top = shovel.userData.top;
      top.rotation.y = 0.5 + Math.sin(now * 0.5) * 0.9; arm.rotation.x = Math.sin(now) * 0.14;

      dumpers.forEach((D) => {
        if (D.wait > 0) D.wait -= dt;
        else {
          const near = Math.hypot(player.x - D.x, player.z - D.z) < 11 && player.speed < 3;
          if (!near) D.d += D.dir * 10.5 * dt;
          if (D.d > total) { D.d = total; D.dir = -1; D.wait = 4; } else if (D.d < 0) { D.d = 0; D.dir = 1; D.wait = 5; }
        }
        const [x, z, a] = along(D.d), ang = D.dir > 0 ? a : a + Math.PI;
        D.x = x - Math.cos(ang) * 3; D.z = z + Math.sin(ang) * 3; // keep left
        const y = groundHeight(D.x, D.z), ahead = groundHeight(D.x + Math.sin(ang) * 3, D.z + Math.cos(ang) * 3);
        D.g.position.set(D.x, y, D.z);
        D.g.rotation.y = ang; D.g.rotation.x = -Math.max(-0.2, Math.min(0.2, (ahead - y) / 3));
        D.load.visible = D.dir > 0;
        if (started) bump(D.x, D.z, 4.4);
      });

      { const p = sr[tk.i], q = sr[tk.i + 1], L = Math.hypot(q[0] - p[0], q[1] - p[1]);
        tk.t += (tk.dir * 7 * dt) / L;
        const t = Math.max(0, Math.min(1, tk.t)), a = Math.atan2(q[0] - p[0], q[1] - p[1]) + (tk.dir > 0 ? 0 : Math.PI);
        tk.x = p[0] + (q[0] - p[0]) * t - Math.cos(a) * 2.4; tk.z = p[1] + (q[1] - p[1]) * t + Math.sin(a) * 2.4;
        tanker.position.set(tk.x, 0, tk.z); tanker.rotation.y = a; spray.scale.set(1 + Math.sin(now * 20) * 0.06, 1, 1);
        if (tk.t > 1) { if (tk.i < sr.length - 2) { tk.i++; tk.t = 0; } else tk.dir = -1; }
        else if (tk.t < 0) { if (tk.i > 0) { tk.i--; tk.t = 1; } else tk.dir = 1; }
        if (started) bump(tk.x, tk.z, 3.6); }

      const nearMine = nearPit(player.x, player.z, 160);
      blastT -= dt;
      if (blastT < 5 && !warned) { warned = true; if (started && nearMine) { ctx.toast("ସାବଧାନ! ବ୍ଲାଷ୍ଟିଂ · BLASTING IN 5 SECONDS", 3); ctx.horn(); } }
      if (blastT <= 0) { blastT = 80; warned = false; blastLife = 6; if (started && nearMine) ctx.crash(1); }
      if (blastLife > 0) {
        blastLife -= dt; const e = 6 - blastLife, by = groundHeight(blastAt[0], blastAt[1]);
        dust.forEach((p) => {
          p.m.visible = blastLife > 0; const s = 0.6 + e * 0.75; p.m.scale.set(s, s * 0.8, s);
          p.m.position.set(blastAt[0] + Math.cos(p.a) * p.v * e * 0.8, by + p.v * e * 0.9, blastAt[1] + Math.sin(p.a) * p.v * e * 0.8);
          p.m.material.opacity = Math.max(0, 0.5 * (blastLife / 6));
        });
      }

      if (!started) return;
      const hit = PLACES.find((p) => Math.hypot(player.x - p.pos[0], player.z - p.pos[1]) < p.r) || null;
      if (hit && hit !== inside) {
        if (!found.has(hit.id)) {
          found.add(hit.id); ctx.cash(250);
          if (found.size === PLACES.length) { ctx.cash(10000); ctx.toast("ଭରତପୁର ସମ୍ପୂର୍ଣ୍ଣ · ALL OF BHARATPUR FOUND +₹10,000", 4); }
          else ctx.toast(`${hit.od} +₹250`, 2);
        }
        showCard(hit);
      }
      inside = hit;
      if (cardT > 0 && (cardT -= dt) <= 0) card.classList.remove("show");

      jobRing.rotation.z += dt;
      const [jx, jz] = loaded ? TIP : LOAD;
      if (Math.hypot(player.x - jx, player.z - jz) < 7) {
        if (!loaded) { loaded = true; ctx.toast("କୋଇଲା ଲୋଡ୍ ହେଲା · COAL LOADED! TAKE IT UP TO THE CHP", 3.5); }
        else { loaded = false; trips++; const pay = 4000 + trips * 500; ctx.cash(pay); ctx.chime(); ctx.toast(`କୋଇଲା ପହଞ୍ଚିଲା · COAL DELIVERED +₹${pay.toLocaleString("en-IN")}`, 3.5); }
        setJob();
      }
    }

    return {
      update, ramp,
      markers: () => [
        ...PLACES.map((p) => ({ x: p.pos[0], z: p.pos[1], color: found.has(p.id) ? "#4ade80" : "#f8fafc", r: 2.4 })),
        { x: (loaded ? TIP : LOAD)[0], z: (loaded ? TIP : LOAD)[1], color: "#fb923c", r: 4 },
      ],
      state: () => ({ found: [...found], loaded, trips }),
    };
  }

  window.Bharatpur = { groundHeight, nearPit, cutPitOpening, install, PIT, PLACES };
})();
