// Hero 3D house: a hand-written WebGL renderer for the low-poly model that build.mjs embeds as JSON.
// States on #stage (data-state): fallback (SVG shown: no WebGL or no JS), animating, paused (offscreen or tab hidden),
// still (prefers-reduced-motion: one rendered frame, no animation loop).
// Camera and light numbers match src/house-model.mjs so the SVG fallback shows the same view.
(function () {
  'use strict';
  const stage = document.getElementById('stage');
  const canvas = document.getElementById('stage-canvas');
  const geoEl = document.getElementById('house-geo');
  if (!stage || !canvas || !geoEl) return;

  const CAM = { yaw: -0.62, pitch: 0.42, dist: 7.6, targetY: 0.62, fov: 30 };
  const L = (function () { const v = [-0.45, 0.85, 0.55], l = Math.hypot(v[0], v[1], v[2]); return v.map((x) => x / l); })();
  stage.frames = 0;

  let gl = null;
  try { gl = canvas.getContext('webgl', { antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: 'low-power' }); } catch (e) { gl = null; }
  if (!gl) return; // SVG fallback stays visible

  const vs = `attribute vec3 aPos; attribute vec3 aNor; attribute vec4 aCol;
uniform mat4 uMVP; uniform mat3 uNM; uniform vec3 uLight; varying vec3 vCol;
void main() {
  vec3 n = normalize(uNM * aNor);
  float k = aCol.a > 0.5 ? 1.0 : min(1.05, 0.52 + 0.58 * max(dot(n, uLight), 0.0));
  vCol = aCol.rgb * k;
  gl_Position = uMVP * vec4(aPos, 1.0);
}`;
  const fs = `precision mediump float; varying vec3 vCol; void main() { gl_FragColor = vec4(vCol, 1.0); }`;
  function shader(type, src) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null; }
  const v = shader(gl.VERTEX_SHADER, vs), f = shader(gl.FRAGMENT_SHADER, fs);
  if (!v || !f) return;
  const prog = gl.createProgram();
  gl.attachShader(prog, v); gl.attachShader(prog, f); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
  gl.useProgram(prog);

  const geo = JSON.parse(geoEl.textContent);
  const count = geo.p.length / 3;
  function attrib(name, arr, size) {
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(arr), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, name);
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
  }
  attrib('aPos', geo.p, 3); attrib('aNor', geo.n, 3); attrib('aCol', geo.c, 4);
  const uMVP = gl.getUniformLocation(prog, 'uMVP'), uNM = gl.getUniformLocation(prog, 'uNM');
  gl.uniform3fv(gl.getUniformLocation(prog, 'uLight'), L);
  gl.enable(gl.DEPTH_TEST);
  gl.clearColor(0, 0, 0, 0);

  // ---- tiny column-major matrix helpers ----
  function mul(a, b) {
    const o = new Float32Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
      o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    }
    return o;
  }
  const rotY = (t) => { const c = Math.cos(t), s = Math.sin(t); return new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]); };
  const rotX = (t) => { const c = Math.cos(t), s = Math.sin(t); return new Float32Array([1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]); };
  const trans = (x, y, z) => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]);
  function persp(fovDeg, aspect, near, far) {
    const f = 1 / Math.tan((fovDeg * Math.PI) / 360), nf = 1 / (near - far);
    return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * nf, -1, 0, 0, 2 * far * near * nf, 0]);
  }

  let width = 0, height = 0;
  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.round(canvas.clientWidth * dpr)), h = Math.max(1, Math.round(canvas.clientHeight * dpr));
    if (w !== width || h !== height) { width = canvas.width = w; height = canvas.height = h; gl.viewport(0, 0, w, h); }
  }

  let yaw = CAM.yaw, pitchOffset = 0, pointerX = 0, pointerY = 0, easedX = 0, easedY = 0;
  function draw() {
    resize();
    easedX += (pointerX - easedX) * 0.06; easedY += (pointerY - easedY) * 0.06;
    const model = rotY(yaw + easedX * 0.35);
    const view = mul(trans(0, 0, -CAM.dist), mul(rotX(CAM.pitch + pitchOffset + easedY * 0.08), trans(0, -CAM.targetY, 0)));
    const mv = mul(view, model);
    gl.uniformMatrix4fv(uMVP, false, mul(persp(CAM.fov, width / height, 0.1, 50), mv));
    gl.uniformMatrix3fv(uNM, false, new Float32Array([mv[0], mv[1], mv[2], mv[4], mv[5], mv[6], mv[8], mv[9], mv[10]]));
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLES, 0, count);
    stage.frames++;
  }

  // ---- animation control: offscreen, hidden tab and reduced motion all stop the loop ----
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  let raf = 0, last = 0, visible = true;
  function loop(t) {
    const dt = last ? Math.min(64, t - last) : 16; last = t;
    yaw += dt * 0.00022; // about one turn every 28 seconds
    draw();
    raf = requestAnimationFrame(loop);
  }
  function update() {
    const shouldRun = !reduce.matches && visible && !document.hidden;
    if (shouldRun && !raf) { last = 0; raf = requestAnimationFrame(loop); stage.dataset.state = 'animating'; }
    if (!shouldRun) {
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
      if (reduce.matches) { yaw = CAM.yaw; easedX = easedY = pointerX = pointerY = 0; draw(); stage.dataset.state = 'still'; }
      else stage.dataset.state = 'paused';
    }
  }
  draw(); // first frame before showing the canvas, so the swap from SVG is seamless
  stage.classList.add('has-webgl');
  stage.dataset.state = 'still';
  if ('IntersectionObserver' in window) {
    new IntersectionObserver((entries) => { visible = entries[entries.length - 1].isIntersecting; update(); }, { threshold: 0.01 }).observe(stage);
  }
  document.addEventListener('visibilitychange', update);
  if (reduce.addEventListener) reduce.addEventListener('change', update);
  window.addEventListener('resize', () => { if (!raf) draw(); });
  stage.parentElement.addEventListener('pointermove', (e) => {
    if (reduce.matches) return;
    const r = stage.getBoundingClientRect();
    pointerX = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width) * 2 - 1));
    pointerY = Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height) * 2 - 1));
  });
  stage.parentElement.addEventListener('pointerleave', () => { pointerX = pointerY = 0; });
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); if (raf) cancelAnimationFrame(raf); raf = 0; stage.classList.remove('has-webgl'); stage.dataset.state = 'fallback'; });
  update();
})();
