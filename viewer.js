/* ============================================================
   SONOVEX 3D PRODUCT STUDIO
   Three containers (250ml bottle, 1 Litre bottle, 5 Litre jerrycan) built in code, with blue gel
   inside and the real label artwork on the front and back. Drag or swipe to spin; the cursor
   turns it. Needs the importmap + <script type="module" src="viewer.js"> (see the chat) and must
   be opened through a server (Live Server, Vercel), not by double-clicking index.html.
   ============================================================ */
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

const CONFIG = {
  LABEL_FRONT: "images/Front.png",
  LABEL_BACK: "images/Back.png",
  START: "5l",
  SIZES: [["250ml", "250ml"], ["1l", "1 Litre"], ["5l", "5 Litres"]],   // ids must match script.js
  GEL: 0x27a9e8,
  MODELS: {}      // real models later, per size, e.g. { "5l": "images/sonovex-5l.glb" }
};

/* ---------- materials and small helpers ---------- */
const mats = () => ({
  gel: new THREE.MeshPhysicalMaterial({ color: CONFIG.GEL, roughness: 0.15, clearcoat: 1, clearcoatRoughness: 0.08, emissive: 0x0a5ea8, emissiveIntensity: 0.35 }),
  shell: new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.3, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05, depthWrite: false }),
  cap: new THREE.MeshPhysicalMaterial({ color: 0xf4f7fa, roughness: 0.45, clearcoat: 0.4 })
});
const labelMat = (t) => new THREE.MeshPhysicalMaterial({ map: t, color: t ? 0xffffff : 0xf4f7fa, roughness: 0.5, clearcoat: 0.2 });

function ribbed(geo, n = 28, amp = 0.035) {           // grip ridges around a cap
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    if (Math.hypot(x, z) < 1e-4) continue;
    const k = 1 + amp * Math.max(0, Math.sign(Math.sin(Math.atan2(x, z) * n)));
    p.setX(i, x * k); p.setZ(i, z * k);
  }
  geo.computeVertexNormals(); return geo;
}
function roundRect(p, x, y, w, h, r) {
  p.moveTo(x + r, y); p.lineTo(x + w - r, y); p.quadraticCurveTo(x + w, y, x + w, y + r);
  p.lineTo(x + w, y + h - r); p.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  p.lineTo(x + r, y + h); p.quadraticCurveTo(x, y + h, x, y + h - r);
  p.lineTo(x, y + r); p.quadraticCurveTo(x, y, x + r, y);
}
function centred(group) {                              // centre on the origin and report the height
  const box = new THREE.Box3().setFromObject(group), c = box.getCenter(new THREE.Vector3());
  const wrap = new THREE.Group(); group.position.sub(c); wrap.add(group);
  return { obj: wrap, h: box.getSize(new THREE.Vector3()).y };
}

/* ---------- 250ml and 1 Litre bottles ---------- */
const BOTTLES = {
  "250ml": { R: 0.5,  H: 1.0, neckR: 0.2,  neckH: 0.12, fill: 1.2,  labelH: 0.7,  labelY: 0.62 },
  "1l":    { R: 0.62, H: 1.5, neckR: 0.24, neckH: 0.14, fill: 1.72, labelH: 1.05, labelY: 0.88 }
};
function buildBottle(p, tex, m) {
  const g = new THREE.Group();
  const pts = [[0, 0], [p.R - 0.12, 0], [p.R - 0.02, 0.05], [p.R, 0.18], [p.R, p.H * 0.5], [p.R, p.H], [p.R - 0.1, p.H + 0.22], [p.neckR + 0.1, p.H + 0.38], [p.neckR, p.H + 0.46], [p.neckR, p.H + 0.46 + p.neckH]]
    .map(([x, y]) => new THREE.Vector2(x, y));
  const outer = new THREE.SplineCurve(pts).getPoints(100).map((v) => new THREE.Vector2(Math.max(v.x, 0.001), v.y));
  const shell = new THREE.Mesh(new THREE.LatheGeometry(outer, 96), m.shell); shell.renderOrder = 2; g.add(shell);

  const inner = outer.filter((v) => v.y > 0.04 && v.y <= p.fill).map((v) => new THREE.Vector2(Math.max(v.x - 0.04, 0.001), v.y));
  inner.unshift(new THREE.Vector2(0.001, 0.04)); inner.push(new THREE.Vector2(0.001, p.fill));
  g.add(new THREE.Mesh(new THREE.LatheGeometry(inner, 96), m.gel));

  const top = p.H + 0.46 + p.neckH, cap = new THREE.Mesh(ribbed(new THREE.CylinderGeometry(p.neckR + 0.05, p.neckR + 0.05, 0.3, 64)), m.cap);
  cap.position.y = top + 0.15; g.add(cap);

  const rl = p.R + 0.004, arc = p.labelH / rl;
  [[tex.front, 0], [tex.back, Math.PI]].forEach(([t, centre]) => {
    const l = new THREE.Mesh(new THREE.CylinderGeometry(rl, rl, p.labelH, 64, 1, true, centre - arc / 2, arc), labelMat(t));
    l.position.y = p.labelY; g.add(l);
  });
  return centred(g);
}

/* ---------- 5 Litre jerrycan ---------- */
function buildJerry(tex, m) {
  const g = new THREE.Group(), W = 1.45, H = 2.0, D = 0.95;
  const shell = new THREE.Mesh(new RoundedBoxGeometry(W, H, D, 8, 0.2), m.shell); shell.position.y = H / 2; shell.renderOrder = 2; g.add(shell);
  const gel = new THREE.Mesh(new RoundedBoxGeometry(W - 0.1, 1.62, D - 0.1, 8, 0.16), m.gel); gel.position.y = 0.86; g.add(gel);

  const s = new THREE.Shape(); roundRect(s, -0.42, -0.3, 0.84, 0.6, 0.16);
  const hole = new THREE.Path(); roundRect(hole, -0.27, -0.12, 0.54, 0.24, 0.1); s.holes.push(hole);
  const handle = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.5, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 4, curveSegments: 16 }), m.shell);
  handle.position.set(-0.3, H + 0.12, -0.25); handle.renderOrder = 2; g.add(handle);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.22, 48), m.shell); neck.position.set(0.42, H + 0.1, 0); neck.renderOrder = 2; g.add(neck);
  const cap = new THREE.Mesh(ribbed(new THREE.CylinderGeometry(0.25, 0.25, 0.24, 64)), m.cap); cap.position.set(0.42, H + 0.32, 0); g.add(cap);

  [[tex.front, 1], [tex.back, -1]].forEach(([t, side]) => {
    const l = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.95), labelMat(t));
    l.position.set(0, 0.8, side * (D / 2 + 0.003)); if (side < 0) l.rotation.y = Math.PI; g.add(l);
  });
  return centred(g);
}
export function buildModel(id, tex, m = mats()) { return id === "5l" ? buildJerry(tex, m) : buildBottle(BOTTLES[id], tex, m); }

/* ---------- the studio ---------- */
const card = document.querySelector(".stage-card");
if (card) start(card).catch((err) => console.warn("3D studio not started:", err));

async function start(card) {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const canvas = document.createElement("canvas");
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" }); }
  catch (e) { return; }                                         // no WebGL: the flat image stays

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 50);
  camera.position.set(0, 1.35, 7.2); camera.lookAt(0, 1.2, 0);
  const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(3, 5, 4); scene.add(key);
  const rim = new THREE.DirectionalLight(0x9ec8ff, 1.1); rim.position.set(-4, 3, -3); scene.add(rim);

  const sc = document.createElement("canvas"); sc.width = sc.height = 128;
  const sx = sc.getContext("2d"), gr = sx.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, "rgba(11,42,91,0.38)"); gr.addColorStop(1, "rgba(11,42,91,0)");
  sx.fillStyle = gr; sx.fillRect(0, 0, 128, 128);
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sc), transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2; scene.add(shadow);
  const pivot = new THREE.Group(); pivot.position.y = 1.25; scene.add(pivot);

  // label artwork, then one model per size
  const loader = new THREE.TextureLoader(), aniso = renderer.capabilities.getMaxAnisotropy();
  const load = (u) => loader.loadAsync(u).then((t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; return t; }).catch(() => null);
  const tex = { front: await load(CONFIG.LABEL_FRONT), back: await load(CONFIG.LABEL_BACK) };
  const m = mats(), models = {};
  for (const [id] of CONFIG.SIZES) {
    let built = null;
    if (CONFIG.MODELS[id]) {
      try {
        const { GLTFLoader } = await import("three/addons/loaders/GLTFLoader.js");
        const obj = (await new GLTFLoader().loadAsync(CONFIG.MODELS[id])).scene, box = new THREE.Box3().setFromObject(obj);
        const size = box.getSize(new THREE.Vector3()), mid = box.getCenter(new THREE.Vector3()), k = 2.5 / size.y;
        obj.scale.setScalar(k); obj.position.set(-mid.x * k, -mid.y * k, -mid.z * k);
        const wrap = new THREE.Group(); wrap.add(obj); built = { obj: wrap, h: 2.5 };
      } catch (e) { console.warn("Model failed for " + id, e); }
    }
    models[id] = built || buildModel(id, tex, m);
  }

  // ---------- state ----------
  const TAU = Math.PI * 2;
  let ready = false, rw = 0, rh = 0, current = null, currentId = null, pop = 1;
  let yaw = reduce ? -0.35 : -0.35 - TAU * 1.1, target = -0.35, pitch = 0, vel = 0, hx = 0, hy = 0, tx = 0, ty = 0;
  let dragging = false, lastX = 0, lastY = 0, lastT = 0, last = performance.now(), visible = true;
  const chips = document.createElement("div"), hint = document.createElement("div");

  const resize = (force) => {
    if (!ready) return;
    const w = card.clientWidth, h = card.clientHeight;
    if (!w || !h || (!force && w === rw && h === rh)) return;
    rw = w; rh = h; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  };
  function setSize(id, instant) {
    if (id === currentId || !models[id]) return;
    if (current) pivot.remove(current.obj);
    current = models[id]; currentId = id; pivot.add(current.obj);
    shadow.position.y = pivot.position.y - current.h / 2 + 0.004;
    shadow.scale.setScalar(id === "5l" ? 1.2 : id === "1l" ? 1 : 0.8);
    pop = instant ? 1 : 0; if (!instant) vel += 5.5;
    chips.querySelectorAll(".chip").forEach((c) => c.classList.toggle("on", c.dataset.id === id));
  }
  function snapshot(px, yawVal) {                                // transparent PNG of the current size
    const pr = renderer.getPixelRatio(), ry = pivot.rotation.y, rx = pivot.rotation.x, sc0 = current.obj.scale.x;
    renderer.setPixelRatio(1); renderer.setSize(px, px, false); camera.aspect = 1; camera.updateProjectionMatrix();
    pivot.rotation.set(0, yawVal, 0); current.obj.scale.setScalar(1);
    renderer.render(scene, camera);
    const url = canvas.toDataURL("image/png");
    pivot.rotation.set(rx, ry, 0); current.obj.scale.setScalar(sc0);
    renderer.setPixelRatio(pr); resize(true);
    return url;
  }

  // small pictures for the size rows in the order form
  const thumbs = {};
  for (const [id] of CONFIG.SIZES) { setSize(id, true); thumbs[id] = snapshot(320, -0.5); }
  const decorate = () => document.querySelectorAll("#sizes .prod").forEach((row) => {
    const id = row.querySelector("button[data-id]")?.dataset.id;
    if (id && thumbs[id] && !row.querySelector(".prod-img")) { const i = new Image(); i.className = "prod-img"; i.alt = ""; i.src = thumbs[id]; row.prepend(i); }
  });
  const sizesEl = document.getElementById("sizes");
  if (sizesEl) {
    new MutationObserver(decorate).observe(sizesEl, { childList: true }); decorate();
    sizesEl.addEventListener("click", (e) => { const b = e.target.closest("button[data-id]"); if (b && b.dataset.d === "1") setSize(b.dataset.id); });
  }

  // size chips and hint
  chips.className = "size-chips"; chips.setAttribute("role", "group"); chips.setAttribute("aria-label", "Product size");
  CONFIG.SIZES.forEach(([id, label]) => { const b = document.createElement("button"); b.type = "button"; b.className = "chip"; b.dataset.id = id; b.textContent = label; chips.append(b); });
  chips.addEventListener("click", (e) => { const b = e.target.closest(".chip"); if (b) setSize(b.dataset.id); });
  const thumbsRow = document.querySelector(".thumbs"); thumbsRow ? thumbsRow.before(chips) : card.after(chips);
  hint.className = "stage-hint"; hint.textContent = "Drag to rotate";

  canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block;";
  setSize(CONFIG.START, true); pop = reduce ? 1 : 0;
  ready = true; card.classList.add("has-3d"); card.append(canvas, hint);
  card.tabIndex = 0; card.setAttribute("role", "img"); card.setAttribute("aria-label", "3D view of Sonovex Ultrasound Gel. Drag or use the arrow keys to rotate.");
  new ResizeObserver(() => resize()).observe(card); resize(true);

  // ---------- interaction ----------
  const pxPerRad = () => (card.clientHeight / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.position.z)) * 0.64;
  const dismiss = () => hint.classList.add("gone");
  card.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    dragging = true; target = null; vel = 0; lastX = e.clientX; lastY = e.clientY; lastT = performance.now();
    card.setPointerCapture(e.pointerId); card.classList.add("dragging"); dismiss();
  });
  card.addEventListener("pointermove", (e) => {
    if (dragging) {
      const k = pxPerRad(), now = performance.now(), dt = (now - lastT) / 1000, dyaw = (e.clientX - lastX) / k;
      yaw += dyaw; pitch = THREE.MathUtils.clamp(pitch + ((e.clientY - lastY) / k) * 0.5, -0.5, 0.5);
      if (dt > 0) vel = THREE.MathUtils.clamp(0.6 * vel + 0.4 * (dyaw / dt), -14, 14);
      lastX = e.clientX; lastY = e.clientY; lastT = now;
    } else if (e.pointerType === "mouse" && !reduce) {
      const r = card.getBoundingClientRect();
      tx = ((e.clientX - r.left) / r.width - 0.5) * 0.9; ty = ((e.clientY - r.top) / r.height - 0.5) * 0.4;
    }
  });
  const release = () => { if (!dragging) return; dragging = false; card.classList.remove("dragging"); if (performance.now() - lastT > 90 || reduce) vel = 0; };
  card.addEventListener("pointerup", release); card.addEventListener("pointercancel", release);
  card.addEventListener("pointerleave", () => { tx = ty = 0; });
  card.addEventListener("keydown", (e) => {
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") { target = (target ?? yaw) + (e.key === "ArrowLeft" ? -0.5 : 0.5); vel = 0; dismiss(); e.preventDefault(); }
  });
  document.querySelectorAll(".thumb").forEach((b) => b.addEventListener("click", () => {
    const back = /back/i.test(b.dataset.src || "");
    target = back ? Math.round((yaw - Math.PI) / TAU) * TAU + Math.PI : Math.round(yaw / TAU) * TAU; vel = 0; dismiss();
  }));
  new IntersectionObserver((en) => (visible = en[0].isIntersecting), { threshold: 0.01 }).observe(card);

  // HD exports: in the browser console run  sonovexExport()  (or sonovexExport(3000))
  window.sonovexExport = (px = 2048) => {
    const keep = currentId, size = Math.min(px, renderer.capabilities.maxTextureSize);
    CONFIG.SIZES.forEach(([id]) => { setSize(id, true); const a = document.createElement("a"); a.href = snapshot(size, -0.35); a.download = `sonovex-${id}.png`; a.click(); });
    setSize(keep, true);
  };

  // ---------- render loop ----------
  const ease = (rate, dt) => 1 - Math.exp(-rate * dt);
  (function frame(now) {
    requestAnimationFrame(frame);
    if (!visible || document.hidden) { last = now; return; }
    const dt = Math.min((now - last) / 1000, 0.05); last = now;
    if (pop < 1) { pop = Math.min(1, pop + dt * 2.2); current.obj.scale.setScalar(0.8 + 0.2 * (1 - Math.pow(1 - pop, 3))); }
    if (!dragging) {
      if (target !== null) { yaw += (target - yaw) * ease(reduce ? 30 : 5, dt); if (Math.abs(target - yaw) < 0.0008) { yaw = target; target = null; } }
      else if (Math.abs(vel) > 0.004) { yaw += vel * dt; vel *= Math.exp(-3.2 * dt); }
      pitch += (0 - pitch) * ease(3, dt);
    }
    hx += (tx - hx) * ease(7, dt); hy += (ty - hy) * ease(7, dt);
    pivot.rotation.y = yaw + hx; pivot.rotation.x = pitch + hy;
    renderer.render(scene, camera);
  })(performance.now());
}
