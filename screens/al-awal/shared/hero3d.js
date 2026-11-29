// الأول في الرياضيات · the landing hero's 3D board (adapted from the Stitch source).
// A saddle surface z = (x² − y²) / 6.5 with its tangent plane and normal at P(1.2, 0.9), drag to turn, wheel to zoom.
// Additions over Stitch: a still fallback when WebGL is unavailable, no idle spin under reduced motion,
// rendering pauses while the board is off screen.
(function () {
  const container = document.getElementById('threejs-surface-container');
  const wrapper = document.getElementById('threejs-canvas-wrapper');
  const hud = document.getElementById('hud-coordinates');
  const fail = () => document.documentElement.classList.add('no-webgl');
  if (!container || !wrapper) return;
  if (typeof THREE === 'undefined') return fail();
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); } catch (e) { return fail(); }

  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const w = container.clientWidth || 460, h = container.clientHeight || 380;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x07262e);
  const camera = new THREE.PerspectiveCamera(45, w / h, 0.1, 100);
  renderer.setSize(w, h);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  container.appendChild(renderer.domElement);

  scene.add(new THREE.AmbientLight(0xffffff, 0.7));
  const l1 = new THREE.DirectionalLight(0xfff7ed, 1.2); l1.position.set(12, 16, 10); scene.add(l1);
  const l2 = new THREE.DirectionalLight(0x38bdf8, 0.6); l2.position.set(-10, -5, -10); scene.add(l2);

  const root = new THREE.Group(); scene.add(root);
  const grid = new THREE.GridHelper(10, 16, 0x195361, 0x0f3944); grid.position.y = -3.2; root.add(grid);

  const surfGeo = new THREE.PlaneGeometry(6, 6, 36, 36);
  const p = surfGeo.attributes.position;
  for (let i = 0; i < p.count; i++) { const u = p.getX(i), v = p.getY(i); p.setZ(i, (u * u - v * v) / 6.5); }
  surfGeo.computeVertexNormals();
  const surf = new THREE.Group(); surf.rotation.x = -Math.PI / 2; root.add(surf);
  surf.add(new THREE.Mesh(surfGeo, new THREE.MeshPhongMaterial({ color: 0x0e4754, emissive: 0x052028, specular: 0x5eead4, shininess: 45, side: THREE.DoubleSide, transparent: true, opacity: 0.88 })));
  surf.add(new THREE.Mesh(surfGeo, new THREE.MeshBasicMaterial({ color: 0xd97706, wireframe: true, transparent: true, opacity: 0.38 })));

  const px = 1.2, py = 0.9, pz = (px * px - py * py) / 6.5, dx = (2 * px) / 6.5, dy = (-2 * py) / 6.5;
  const planeGeo = new THREE.PlaneGeometry(2.4, 2.4, 6, 6);
  const pp = planeGeo.attributes.position;
  for (let i = 0; i < pp.count; i++) pp.setZ(i, dx * pp.getX(i) + dy * pp.getY(i));
  planeGeo.computeVertexNormals();
  const wirePlane = new THREE.Mesh(planeGeo, new THREE.MeshBasicMaterial({ color: 0x38bdf8, wireframe: true, transparent: true, opacity: 0.75, side: THREE.DoubleSide }));
  wirePlane.position.set(px, py, pz + 0.02); surf.add(wirePlane);
  const sheet = new THREE.Mesh(planeGeo, new THREE.MeshBasicMaterial({ color: 0x0284c7, transparent: true, opacity: 0.22, side: THREE.DoubleSide }));
  sheet.position.set(px, py, pz + 0.015); surf.add(sheet);
  const dot = new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 16), new THREE.MeshBasicMaterial({ color: 0xfe932c }));
  dot.position.set(px, py, pz); surf.add(dot);
  surf.add(new THREE.ArrowHelper(new THREE.Vector3(-dx, -dy, 1).normalize(), new THREE.Vector3(px, py, pz), 1.9, 0x38bdf8, 0.35, 0.2));

  let dragging = false, lastX = 0, lastY = 0, tRX = 0.35, tRY = 0.55, rX = tRX, rY = tRY, zoom = 14, tZoom = 14, touched = Date.now();
  const xy = e => (e.touches ? [e.touches[0].clientX, e.touches[0].clientY] : [e.clientX, e.clientY]);
  const down = e => { dragging = true; [lastX, lastY] = xy(e); touched = Date.now(); };
  const move = e => {
    if (!dragging) return;
    const [x, y] = xy(e);
    tRY += (x - lastX) * 0.009; tRX = Math.max(-Math.PI / 2.6, Math.min(Math.PI / 2.6, tRX + (y - lastY) * 0.009));
    lastX = x; lastY = y; touched = Date.now();
  };
  wrapper.addEventListener('mousedown', down); window.addEventListener('mousemove', move); window.addEventListener('mouseup', () => (dragging = false));
  wrapper.addEventListener('touchstart', down, { passive: true }); window.addEventListener('touchmove', move, { passive: true }); window.addEventListener('touchend', () => (dragging = false));
  wrapper.addEventListener('wheel', e => { e.preventDefault(); tZoom = Math.max(7, Math.min(22, tZoom + e.deltaY * 0.012)); touched = Date.now(); }, { passive: false });
  window.addEventListener('resize', () => {
    const nw = container.clientWidth, nh = container.clientHeight;
    if (nw > 0 && nh > 0) { camera.aspect = nw / nh; camera.updateProjectionMatrix(); renderer.setSize(nw, nh); }
  });

  const ar = s => String(s).replace(/-/g, '−').replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]).replace(/\./g, '٫');
  let visible = true;
  new IntersectionObserver(es => { visible = es[0].isIntersecting; }).observe(wrapper);
  const clock = new THREE.Clock();
  (function frame() {
    requestAnimationFrame(frame);
    if (!visible) return;
    const t = clock.getElapsedTime();
    if (!reduce && !dragging && Date.now() - touched > 2500) tRY += 0.004;
    rX += (tRX - rX) * 0.08; rY += (tRY - rY) * 0.08; zoom += (tZoom - zoom) * 0.08;
    root.rotation.x = rX; root.rotation.y = rY;
    camera.position.set(0, 1.5, zoom); camera.lookAt(0, 0, 0);
    if (!reduce) { const s = 1 + 0.15 * Math.sin(t * 4); dot.scale.set(s, s, s); }
    if (hud && Math.floor(t * 10) % 3 === 0) {
      const lx = px + Math.sin(t * 0.6) * 0.8, ly = py + Math.cos(t * 0.6) * 0.8, lz = (lx * lx - ly * ly) / 6.5;
      hud.textContent = `س: ${ar(lx.toFixed(2))}   ص: ${ar(ly.toFixed(2))}   ع: ${ar(lz.toFixed(2))}`;
    }
    renderer.render(scene, camera);
  })();
})();
