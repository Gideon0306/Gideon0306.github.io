/* "Sarathi": an original mid-size sedan with a right-hand-drive cockpit for first-person driving. */
(() => {
  "use strict";
  function install({ THREE, playerMesh, renderer, camera, minimapCanvas, plateMat, keep }) {
    const M = (color, roughness = 0.6, metalness = 0, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
    const paint = M(0x9f1d20, 0.24, 0.45), black = M(0x14161a, 0.75), chrome = M(0xdfe5ea, 0.18, 0.85), glass = M(0x13212c, 0.1, 0.7),
      trim = M(0x24262b, 0.85), beige = M(0xb9a68a, 0.85), dash = M(0x1c1e22, 0.8), silver = M(0x9aa1a8, 0.35, 0.6);
    [black, trim, beige, dash, silver].forEach((x) => { x.emissive.copy(x.color); x.emissiveIntensity = 0.1; }); // faint cabin lighting
    const lampW = new THREE.MeshBasicMaterial({ color: 0xfffbeb }), lampR = new THREE.MeshBasicMaterial({ color: 0xff2430 });
    const car = new THREE.Group(), outer = new THREE.Group(), cabin = new THREE.Group(); car.add(outer, cabin); car.visible = false; playerMesh.add(car);
    const box = (g, m, w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); g.add(o); return o; };
    // Extrude a side profile (z, y) across the car width
    const slab = (g, m, pts, w, bevel = 0.05) => {
      const geo = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map((p) => new THREE.Vector2(p[0], p[1]))), { depth: w - bevel * 2, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2 });
      geo.translate(0, 0, -(w - bevel * 2) / 2); geo.rotateY(-Math.PI / 2);
      const o = new THREE.Mesh(geo, m); o.castShadow = true; g.add(o); return o;
    };
    // 4.54 long x 1.75 wide x 1.49 tall, 2.65 wheelbase
    slab(outer, paint, [[-2.2, 0.36], [2.16, 0.36], [2.2, 0.62], [2.08, 0.78], [1.0, 0.94], [-1.55, 0.96], [-2.18, 0.92], [-2.22, 0.6]], 1.75);
    slab(outer, glass, [[0.98, 0.94], [0.22, 1.42], [-0.72, 1.44], [-1.62, 0.96]], 1.5, 0.04);
    slab(outer, paint, [[0.28, 1.4], [0.2, 1.46], [-0.7, 1.48], [-0.8, 1.42]], 1.42, 0.03);
    for (const s of [-1, 1]) { box(outer, paint, 0.05, 0.05, 0.92, s * 0.75, 1.18, 0.6, 0.56); box(outer, paint, 0.05, 0.06, 1.05, s * 0.75, 1.2, -1.2, -0.5); box(outer, black, 0.03, 0.44, 0.09, s * 0.78, 1.18, -0.28); box(outer, chrome, 0.02, 0.025, 2.3, s * 0.8, 0.97, -0.3); }
    box(car, black, 1.78, 0.12, 4.2, 0, 0.32, 0); for (const s of [-1, 1]) box(car, black, 0.03, 0.09, 2.2, s * 0.885, 0.42, 0);
    box(car, black, 1.1, 0.14, 0.05, 0, 0.62, 2.25); box(car, black, 1.4, 0.13, 0.05, 0, 0.44, 2.22); for (let i = 0; i < 3; i++) box(car, silver, 1.06, 0.012, 0.06, 0, 0.58 + i * 0.04, 2.255);
    for (const s of [-1, 1]) { box(car, lampW, 0.26, 0.06, 0.06, s * 0.7, 0.68, 2.2, 0, s * 0.2); box(car, lampR, 0.42, 0.07, 0.05, s * 0.62, 0.8, -2.25); box(car, paint, 0.2, 0.13, 0.12, s * 0.98, 1.0, 0.72); }
    const plate = (z, ry) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.15), plateMat); p.position.set(0, z > 0 ? 0.44 : 0.62, z); p.rotation.y = ry; car.add(p); }; plate(2.27, 0); plate(-2.3, Math.PI);
    const wheels = [];
    for (const z of [1.33, -1.32]) for (const s of [-1, 1]) {
      const w = new THREE.Group(), t = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.21, 20), black); t.rotation.z = Math.PI / 2; w.add(t);
      for (let i = 0; i < 5; i++) { const sp = box(w, silver, 0.22, 0.05, 0.4, 0, 0, 0); sp.rotation.x = (i / 5) * Math.PI; }
      w.position.set(s * 0.8, 0.32, z); w.userData.isFront = z > 0; car.add(w); wheels.push(w);
    }

    // ---- Cabin (driver sits on the right: local -x) ----
    const DX = -0.37, EYE = new THREE.Vector3(DX, 1.17, -0.12);
    slab(cabin, paint, [[1.0, 0.5], [2.16, 0.5], [2.08, 0.78], [1.0, 0.92]], 1.7); // bonnet seen through the windscreen
    box(cabin, black, 1.7, 0.03, 0.5, 0, 0.34, -0.1); box(cabin, black, 1.5, 0.5, 0.05, 0, 0.6, 1.0);
    slab(cabin, dash, [[0.98, 0.94], [0.62, 0.96], [0.52, 0.86], [0.5, 0.5], [0.98, 0.5]], 1.5, 0.02);
    box(cabin, silver, 1.44, 0.03, 0.02, 0, 0.82, 0.485); box(cabin, beige, 1.44, 0.16, 0.02, 0, 0.71, 0.49);
    box(cabin, dash, 0.42, 0.02, 0.14, DX, 1.06, 0.61, 0.1);
    for (const x of [-0.68, 0.68, -0.09, 0.27]) { const v = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.01, 6, 16), chrome); v.position.set(x, 0.86, 0.48); cabin.add(v); }
    box(cabin, trim, 0.24, 0.32, 0.9, 0, 0.55, 0.1); box(cabin, silver, 0.04, 0.14, 0.04, 0, 0.78, 0.22, 0.2); box(cabin, black, 0.07, 0.07, 0.09, 0, 0.86, 0.23);
    for (const s of [-1, 1]) {
      box(cabin, trim, 0.045, 0.05, 0.95, s * 0.79, 1.19, 0.62, 0.57);           // A pillar
      box(cabin, trim, 0.06, 0.52, 0.12, s * 0.79, 1.18, -0.34);               // B pillar
      box(cabin, trim, 0.06, 0.45, 1.6, s * 0.83, 0.74, -0.15); box(cabin, beige, 0.08, 0.05, 1.1, s * 0.79, 0.86, -0.1); box(cabin, chrome, 0.03, 0.03, 0.16, s * 0.76, 0.8, 0.3);
      box(cabin, trim, 0.06, 0.06, 1.1, s * 0.74, 1.43, -0.3);
      box(cabin, beige, 0.5, 0.16, 0.5, s * 0.37, 0.55, -0.35); box(cabin, beige, 0.48, 0.66, 0.14, s * 0.37, 0.88, -0.68, -0.18); box(cabin, black, 0.26, 0.16, 0.1, s * 0.37, 1.27, -0.76, -0.1);
    }
    box(cabin, beige, 1.44, 0.03, 1.1, 0, 1.45, -0.3); box(cabin, trim, 1.4, 0.05, 0.1, 0, 1.42, 0.22);
    box(cabin, black, 0.24, 0.07, 0.03, 0, 1.37, 0.42); box(cabin, glass, 0.22, 0.055, 0.005, 0, 1.37, 0.403);
    // Steering wheel: rim, hub and a single crossbar, tilted toward the driver
    const tilt = new THREE.Group(), wheel = new THREE.Group(); tilt.position.set(DX, 0.85, 0.4); tilt.rotation.x = 0.34; tilt.add(wheel); cabin.add(tilt);
    wheel.add(new THREE.Mesh(new THREE.TorusGeometry(0.175, 0.015, 10, 36), black)); box(wheel, trim, 0.33, 0.045, 0.02, 0, -0.01, 0);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.035, 20), trim); hub.rotation.x = Math.PI / 2; wheel.add(hub); box(wheel, silver, 0.035, 0.12, 0.015, 0, -0.1, 0);
    // Live screens
    const screen = (w, h, pw, ph, x, y, z, rx) => { const c = document.createElement("canvas"); c.width = pw; c.height = ph; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
      const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, toneMapped: false, fog: false })); o.position.set(x, y, z); o.rotation.set(rx, Math.PI, 0, "YXZ"); cabin.add(o); return { c, t, g: c.getContext("2d") }; };
    const cluster = screen(0.34, 0.12, 512, 180, DX, 0.985, 0.6, 0.12), nav = screen(0.27, 0.17, 480, 300, 0.03, 0.95, 0.5, 0.1);
    box(cabin, black, 0.29, 0.19, 0.02, 0.03, 0.95, 0.515); box(cabin, black, 0.36, 0.14, 0.02, DX, 0.985, 0.615);

    const suvParts = playerMesh.children.filter((o) => o !== car && !keep.includes(o) && !o.userData.shared);
    let yaw = 0, pitch = 0, idle = 9, drag = null;
    const el = renderer.domElement;
    const turn = (dx, dy) => { yaw = Math.max(-2.4, Math.min(2.4, yaw - dx * 0.0028)); pitch = Math.max(-0.7, Math.min(0.6, pitch - dy * 0.0024)); idle = 0; };
    const api = { active: false, wheels, car, setActive, placeCamera, update, look: (y, p) => { yaw = y; pitch = p; idle = 0; } };
    let fpsOn = false;
    el.addEventListener("pointerdown", (e) => { if (fpsOn) drag = [e.clientX, e.clientY]; });
    window.addEventListener("pointermove", (e) => { if (!drag || !fpsOn) return; turn(e.clientX - drag[0], e.clientY - drag[1]); drag = [e.clientX, e.clientY]; });
    window.addEventListener("pointerup", () => { drag = null; }); window.addEventListener("pointercancel", () => { drag = null; });

    function setActive(on) { api.active = on; car.visible = on; suvParts.forEach((o) => { o.visible = !on; }); yaw = pitch = 0; }
    const dir = new THREE.Vector3(), pos = new THREE.Vector3(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, "YXZ");
    function placeCamera(dt, speed) {
      idle += dt; if (!drag && idle > 1.6 && speed > 3) { const k = Math.exp(-dt * 4); yaw *= k; pitch *= k; }
      playerMesh.updateMatrixWorld(); pos.copy(EYE); if (Math.abs(yaw) > 1.2) pos.x += Math.sign(yaw) * 0.05; camera.position.copy(playerMesh.localToWorld(pos));
      e.set(pitch - 0.07, Math.PI + yaw, 0); q.setFromEuler(e); camera.quaternion.copy(playerMesh.quaternion).multiply(q);
    }
    function update(fps, speed, steer, frame, street) {
      fpsOn = fps; if (!api.active) { if (camera.near !== 0.5) { camera.near = 0.5; camera.updateProjectionMatrix(); } return; }
      cabin.visible = fps; outer.visible = !fps;
      const near = fps ? 0.2 : 0.5; if (camera.near !== near) { camera.near = near; camera.updateProjectionMatrix(); }
      wheel.rotation.z = -steer * 3.2;
      if (!fps || frame % 4) return;
      const kmh = Math.round(speed * 3.4), g = cluster.g; g.fillStyle = "#07090d"; g.fillRect(0, 0, 512, 180);
      const dial = (x, f, big, small, color) => { g.lineWidth = 12; g.strokeStyle = "#252b35"; g.beginPath(); g.arc(x, 96, 68, 2.4, 7.02); g.stroke(); g.strokeStyle = color; g.beginPath(); g.arc(x, 96, 68, 2.4, 2.4 + 4.62 * Math.max(0.01, Math.min(1, f))); g.stroke();
        g.fillStyle = "#fff"; g.textAlign = "center"; g.font = "700 46px Arial"; g.fillText(big, x, 110); g.fillStyle = "#9fb0c3"; g.font = "600 17px Arial"; g.fillText(small, x, 138); };
      const gear = kmh < 1 ? "P" : `D${Math.min(6, 1 + Math.floor(kmh / 26))}`; dial(100, (kmh % 26) / 34 + 0.18, gear, "GEAR", "#fb923c"); dial(412, kmh / 200, String(kmh), "km/h", "#4ade80");
      const d = new Date(); g.fillStyle = "#dbe4ee"; g.font = "600 26px Arial"; g.fillText(`${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`, 256, 100); cluster.t.needsUpdate = true;
      const n = nav.g; n.fillStyle = "#0e1726"; n.fillRect(0, 0, 480, 300); n.drawImage(minimapCanvas, 0, 38, 196, 122, 0, 0, 480, 256); n.fillStyle = "#065f33"; n.fillRect(0, 252, 480, 48); n.fillStyle = "#fff"; n.font = "700 22px Arial"; n.textAlign = "center"; n.fillText(street.slice(0, 36), 240, 284); nav.t.needsUpdate = true;
    }
    return api;
  }
  window.SedanFPS = { install };
})();
