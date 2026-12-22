// Hero: a 3D ball joint (rotil) that assembles itself, then slowly turns while its stud swivels.
// Drag to turn it; the button takes it apart and puts it back. Falls back to the SVG drawing
// when WebGL is not available. Bundled with esbuild into dist/assets/hero3d.js.
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, MeshStandardMaterial, MeshBasicMaterial,
  CylinderGeometry, SphereGeometry, LatheGeometry, TorusGeometry, ExtrudeGeometry, TubeGeometry,
  PlaneGeometry, CanvasTexture, Shape, Path, Vector2, Vector3, Curve, DirectionalLight,
  PMREMGenerator, ACESFilmicToneMapping, SRGBColorSpace, DoubleSide
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

const host = document.querySelector('[data-hero3d]');
if (host) init(host);

function init(host) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const canvas = document.createElement('canvas');
  canvas.className = 'hero3d-canvas';
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', 'Salıncak rotilinin üç boyutlu modeli: gövde, küresel mafsal, toz körüğü, konik pim ve somun');
  let renderer;
  try {
    renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    if (!renderer.getContext()) throw new Error('no context');
  } catch {
    return; // the SVG drawing stays
  }
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.outputColorSpace = SRGBColorSpace;

  const scene = new Scene();
  const pmrem = new PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  const key = new DirectionalLight(0xffffff, 1.4);
  key.position.set(4, 7, 5);
  scene.add(key);
  const camera = new PerspectiveCamera(28, 1, 0.1, 100);
  camera.position.set(4.6, 2.4, 7.4);

  // ---------- materials ----------
  const steel = new MeshStandardMaterial({ color: 0xc4c9cf, metalness: 0.95, roughness: 0.28 });
  const forged = new MeshStandardMaterial({ color: 0x4a5058, metalness: 0.8, roughness: 0.48 });
  const rubber = new MeshStandardMaterial({ color: 0x1c1e20, metalness: 0.0, roughness: 0.82 });
  const zinc = new MeshStandardMaterial({ color: 0xd8c27a, metalness: 0.9, roughness: 0.32 }); // yellow-zinc nut
  const polished = new MeshStandardMaterial({ color: 0xe6e9ec, metalness: 1.0, roughness: 0.12 });
  const paint = new MeshStandardMaterial({ color: 0x1d4a39, metalness: 0.3, roughness: 0.55 }); // brand green dot

  // ---------- parts (stud axis = Y) ----------
  const parts = {};

  // 1. Housing: a forged cup with a three-bolt flange.
  const housing = new Group();
  const cupProfile = [
    [0.0, -1.18], [0.42, -1.18], [0.62, -1.1], [0.78, -0.92], [0.86, -0.6], [0.86, -0.12], [0.9, -0.08], [0.9, 0.0]
  ].map(([x, y]) => new Vector2(x, y));
  housing.add(new Mesh(new LatheGeometry(cupProfile, 64), forged));
  const plate = new Shape();
  const R = 1.55, lobe = 0.42;
  for (let i = 0; i <= 96; i++) {
    const a = (i / 96) * Math.PI * 2;
    const r = 1.02 + lobe * Math.pow(Math.max(0, Math.cos(1.5 * a)), 6) * (R / 1.55);
    const x = Math.cos(a) * r, y = Math.sin(a) * r;
    i ? plate.lineTo(x, y) : plate.moveTo(x, y);
  }
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2;
    const hole = new Path();
    hole.absarc(Math.cos(a) * 1.2, Math.sin(a) * 1.2, 0.13, 0, Math.PI * 2, true);
    plate.holes.push(hole);
  }
  const centre = new Path();
  centre.absarc(0, 0, 0.62, 0, Math.PI * 2, true);
  plate.holes.push(centre);
  const flange = new Mesh(new ExtrudeGeometry(plate, { depth: 0.16, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.025, bevelSegments: 2, curveSegments: 48 }), forged);
  flange.rotation.x = -Math.PI / 2;
  flange.position.y = -0.16;
  housing.add(flange);
  const dot = new Mesh(new CylinderGeometry(0.07, 0.07, 0.02, 24), paint); // the inspection paint mark
  dot.position.set(-0.75, 0.02, 0.45);
  housing.add(dot);
  parts.housing = housing;

  // 2. The ball, mostly inside the cup when assembled.
  const ball = new Mesh(new SphereGeometry(0.56, 48, 32), polished);
  ball.position.y = -0.38;
  parts.ball = ball;

  // 3. Rubber dust boot with folds.
  const bootPts = [];
  for (let i = 0; i <= 40; i++) {
    const t = i / 40;
    const y = 0.02 + t * 0.72;
    const r = 0.78 - 0.46 * t + 0.05 * Math.sin(t * Math.PI * 5) * (1 - t * 0.6);
    bootPts.push(new Vector2(r, y));
  }
  const boot = new Mesh(new LatheGeometry(bootPts, 64), rubber);
  boot.material.side = DoubleSide;
  const ring = new Mesh(new TorusGeometry(0.78, 0.035, 12, 64), steel); // retaining clip
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.06;
  const bootGroup = new Group();
  bootGroup.add(boot, ring);
  parts.boot = bootGroup;

  // 4. Stud: taper, neck and a real helical thread.
  const stud = new Group();
  const taper = new Mesh(new CylinderGeometry(0.24, 0.34, 1.05, 48), steel);
  taper.position.y = 0.42;
  const neck = new Mesh(new CylinderGeometry(0.34, 0.34, 0.12, 48), steel);
  neck.position.y = -0.12;
  const core = new Mesh(new CylinderGeometry(0.19, 0.19, 0.95, 32), steel);
  core.position.y = 1.42;
  class Helix extends Curve {
    getPoint(t, target = new Vector3()) {
      const turns = 11, a = t * turns * Math.PI * 2;
      return target.set(Math.cos(a) * 0.2, 0.98 + t * 0.86, Math.sin(a) * 0.2);
    }
  }
  const thread = new Mesh(new TubeGeometry(new Helix(), 440, 0.032, 6, false), steel);
  const tip = new Mesh(new CylinderGeometry(0.15, 0.19, 0.08, 32), steel);
  tip.position.y = 1.93;
  stud.add(taper, neck, core, thread, tip);
  parts.stud = stud;

  // 5. Washer and hex nut.
  const washer = new Mesh(new CylinderGeometry(0.4, 0.4, 0.05, 48, 1, true), zinc);
  const washerTop = new Mesh(new TorusGeometry(0.31, 0.09, 8, 48), zinc);
  washerTop.rotation.x = Math.PI / 2;
  washerTop.scale.z = 0.3;
  const washerGroup = new Group();
  washerGroup.add(washer, washerTop);
  washerGroup.position.y = 1.02;
  parts.washer = washerGroup;
  const nut = new Group();
  const hex = new Mesh(new CylinderGeometry(0.4, 0.4, 0.3, 6), zinc);
  const chamfer = new Mesh(new CylinderGeometry(0.36, 0.4, 0.04, 6), zinc);
  chamfer.position.y = 0.17;
  nut.add(hex, chamfer);
  nut.position.y = 1.22;
  parts.nut = nut;

  // Assembly tree: everything that swivels hangs from `swing`, pivoting on the ball centre.
  const model = new Group();
  const swing = new Group();
  swing.position.y = -0.38;
  const swingInner = new Group();
  swingInner.position.y = 0.38;
  swing.add(swingInner);
  swingInner.add(stud, washerGroup, nut);
  model.add(housing, ball, bootGroup, swing);
  model.scale.setScalar(1.0);
  const pivot = new Group();
  pivot.add(model);
  pivot.position.y = -0.25;
  scene.add(pivot);

  // Soft contact shadow.
  const sc = document.createElement('canvas');
  sc.width = sc.height = 128;
  const g = sc.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(22,24,26,0.32)');
  grad.addColorStop(1, 'rgba(22,24,26,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const shadow = new Mesh(new PlaneGeometry(4.6, 4.6), new MeshBasicMaterial({ map: new CanvasTexture(sc), transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = -1.72;
  scene.add(shadow);

  // Where each part sits when taken apart (added to its assembled position).
  const base = {
    housing: housing.position.clone(), ball: ball.position.clone(), boot: bootGroup.position.clone(),
    stud: stud.position.clone(), washer: washerGroup.position.clone(), nut: nut.position.clone()
  };
  const apart = { housing: -0.7, ball: 0.25, boot: 0.95, stud: 1.95, washer: 2.55, nut: 2.95 };

  let explode = reduce ? 0 : 1;     // 1 = apart, 0 = assembled
  let target = 0;
  let nutSpin = 0;
  const setExplode = (e) => {
    housing.position.y = base.housing.y + apart.housing * e;
    ball.position.y = base.ball.y + apart.ball * e;
    bootGroup.position.y = base.boot.y + apart.boot * e;
    bootGroup.scale.set(1, 1 + 0.08 * e, 1);
    stud.position.y = base.stud.y + apart.stud * e;
    washerGroup.position.y = base.washer.y + apart.washer * e;
    nut.position.y = base.nut.y + apart.nut * e;
    nut.rotation.y = nutSpin + e * Math.PI * 5; // the nut screws down as it comes in
  };
  setExplode(explode);

  // ---------- camera control ----------
  host.appendChild(canvas);
  host.classList.add('is-3d');
  const controls = new OrbitControls(camera, canvas);
  controls.enableZoom = false;
  controls.enablePan = false;
  controls.enableDamping = !reduce;
  controls.dampingFactor = 0.08;
  controls.minPolarAngle = Math.PI * 0.2;
  controls.maxPolarAngle = Math.PI * 0.62;
  controls.target.set(0, 0.15, 0);
  controls.autoRotate = !reduce;
  controls.autoRotateSpeed = 1.1;
  controls.addEventListener('start', () => { controls.autoRotate = false; host.dataset.user = '1'; });

  let baseDist = 8.9;
  function resize() {
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    baseDist = w / h < 0.95 ? 10.2 : 8.9;
    frameCamera();
    camera.updateProjectionMatrix();
  }
  // Pull back and look higher while the parts are spread out, so the nut never leaves the frame.
  function frameCamera() {
    const e = typeof explode === 'number' ? explode : 0;
    controls.target.set(0, 0.15 + 0.95 * e, 0);
    const dir = camera.position.clone().sub(controls.target).normalize();
    camera.position.copy(controls.target).addScaledVector(dir, baseDist * (1 + 0.42 * e));
  }
  resize();
  new ResizeObserver(resize).observe(host);

  // ---------- take apart / assemble ----------
  const btn = document.querySelector('[data-hero3d-toggle]');
  const legend = document.querySelector('[data-hero3d-legend]');
  const syncUi = () => {
    const isApart = target === 1;
    host.dataset.state = isApart ? 'apart' : 'assembled';
    if (btn) { btn.textContent = isApart ? 'Birleştir' : 'Parçalarına ayır'; btn.setAttribute('aria-pressed', String(isApart)); }
    if (legend) legend.classList.toggle('on', isApart);
  };
  if (btn) {
    btn.hidden = false;
    btn.addEventListener('click', () => { target = target === 1 ? 0 : 1; syncUi(); if (reduce) { explode = target; setExplode(explode); frameCamera(); render(); } });
  }
  syncUi();

  // ---------- numbered markers that follow each part when taken apart ----------
  const markerParts = [housing, ball, bootGroup, stud, nut];
  const markerOffset = [new Vector3(1.1, -0.55, 0.9), new Vector3(0.62, 0.1, 0.3), new Vector3(0.9, 0.25, 0.3), new Vector3(0.45, 0.4, 0.2), new Vector3(0.6, 0.05, 0.2)];
  const markers = markerParts.map((_, i) => {
    const m = document.createElement('span');
    m.className = 'hero3d-marker';
    m.textContent = String(i + 1);
    m.setAttribute('aria-hidden', 'true');
    host.appendChild(m);
    return m;
  });
  const tmp = new Vector3();
  function placeMarkers() {
    const show = explode > 0.6 && target === 1;
    markers.forEach((m, i) => {
      m.style.opacity = show ? String(Math.min(1, (explode - 0.6) / 0.3)) : '0';
      if (!show) return;
      markerParts[i].getWorldPosition(tmp);
      tmp.add(markerOffset[i]).project(camera);
      m.style.transform = `translate(${((tmp.x + 1) / 2) * host.clientWidth}px, ${((1 - tmp.y) / 2) * host.clientHeight}px)`;
    });
  }

  // ---------- loop (only while on screen) ----------
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  let introT = reduce ? 1 : 0, last = performance.now(), raf = 0, visible = true, time = 0;
  function render(dt) { controls.update(dt); renderer.render(scene, camera); placeMarkers(); }
  function frame(now) {
    raf = 0;
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    time += dt;
    if (introT < 1) {
      // Intro: hold apart for a beat, then assemble in 2.2 s.
      introT = Math.min(1, introT + dt / 2.8);
      const k = Math.max(0, (introT - 0.2) / 0.8);
      explode = 1 - ease(k);
      if (introT === 1) host.dataset.intro = 'done';
    } else {
      explode += (target - explode) * Math.min(1, dt * 4.5);
      if (Math.abs(target - explode) < 0.001) explode = target;
    }
    setExplode(explode);
    frameCamera();
    // Swivel: the stud traces a small cone around the ball when assembled, like on the car.
    const s = reduce ? 0 : (1 - explode);
    swing.rotation.x = 0.2 * Math.sin(time * 0.9) * s;
    swing.rotation.z = 0.2 * Math.cos(time * 0.9) * s;
    bootGroup.rotation.x = swing.rotation.x * 0.45;
    bootGroup.rotation.z = swing.rotation.z * 0.45;
    render(dt);
    if (visible && !reduce && !manual) raf = requestAnimationFrame(frame);
  }
  new IntersectionObserver((entries) => {
    visible = entries[0].isIntersecting;
    if (visible && !raf && !reduce && !manual) { last = performance.now(); raf = requestAnimationFrame(frame); }
  }).observe(host);
  // ?frames=1 hands the clock to a recorder: it calls step(dt) per frame, so a slow software
  // renderer still makes a smooth video. Not used by visitors.
  const manual = new URLSearchParams(location.search).has('frames');
  if (manual) {
    window.__rotil3dStep = (dt) => { last = performance.now() - dt * 1000; frame(performance.now()); };
  } else if (reduce) {
    host.dataset.intro = 'done';
    controls.addEventListener('change', () => { renderer.render(scene, camera); placeMarkers(); });
    render();
  } else {
    raf = requestAnimationFrame(frame);
  }
  window.__rotil3d = { get explode() { return explode; }, get target() { return target; } };
}
