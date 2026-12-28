/* Saddle Up Drinks: 3D lineup showcase.
   Skills: 3d-product-showcase (pedestals + scroll camera), scroll-color-themes (each stop takes its
   photo's color, contrast checked in code), label-to-3d-wrap (Saddle Up logo wrapped on a cup).
   Falls back to plain stacked cards with no WebGL, reduced motion, weak phones, or under 24 fps.
   All words stay in HTML; buttons are the page's own quote buttons, so the form, tray and GA4 keep working. */
const sec = document.getElementById('showcase');
if (sec) boot();

function boot() {
  const stops = Array.from(sec.querySelectorAll('.sx-stop'));
  const N = stops.length;
  const TEXT = [255, 248, 238];                       /* --on-dark */
  const DEF = theme(200, 0.32);                        /* navy until photos load */

  /* ---------- color: themes from photos, contrast checked ---------- */
  function hsl2rgb(h, s, l) {
    h = ((h % 360) + 360) % 360 / 360;
    const f = (n) => { const k = (n + h * 12) % 12, a = s * Math.min(l, 1 - l); return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); };
    return [f(0) * 255, f(8) * 255, f(4) * 255].map(Math.round);
  }
  function lum(c) { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); }
  function ratio(a, b) { const A = lum(a), B = lum(b); return (Math.max(A, B) + 0.05) / (Math.min(A, B) + 0.05); }
  function theme(h, s) {
    s = Math.min(0.55, Math.max(0.30, s));
    let L = 0.17, bg = hsl2rgb(h, s, L);
    while (ratio(TEXT, bg) < 7 && L > 0.05) { L -= 0.01; bg = hsl2rgb(h, s, L); }      /* body text >= 7:1 */
    const bg2 = hsl2rgb(h, s, L + 0.07);
    let AL = 0.7, ac = hsl2rgb(h, Math.min(0.75, Math.max(0.6, s + 0.2)), AL);
    while (ratio(ac, bg) < 4.5 && AL < 0.9) { AL += 0.02; ac = hsl2rgb(h, Math.min(0.75, Math.max(0.6, s + 0.2)), AL); }  /* accent >= 4.5:1 */
    return { bg, bg2, ac };
  }
  function sample(img) {
    try {
      const c = document.createElement('canvas'); c.width = c.height = 32;
      const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, 32, 32);
      const d = x.getImageData(0, 0, 32, 32).data; let r = 0, g = 0, b = 0, w = 0;
      for (let i = 0; i < d.length; i += 4) {
        const R = d[i] / 255, G = d[i + 1] / 255, B = d[i + 2] / 255, mx = Math.max(R, G, B), mn = Math.min(R, G, B), l = (mx + mn) / 2;
        if (l > 0.92 || l < 0.06) continue;                                  /* skip white walls and black */
        const sat = mx === mn ? 0 : (mx - mn) / (1 - Math.abs(2 * l - 1)), k = sat + 0.1;
        r += R * k; g += G * k; b += B * k; w += k;
      }
      if (!w) return theme(35, 0.45);
      r /= w; g /= w; b /= w;
      const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, dd = mx - mn;
      const s = dd ? dd / (1 - Math.abs(2 * l - 1)) : 0;
      let h = 0;
      if (dd) h = mx === r ? 60 * (((g - b) / dd) % 6) : mx === g ? 60 * ((b - r) / dd + 2) : 60 * ((r - g) / dd + 4);
      return s < 0.08 ? theme(35, 0.45) : theme(h, s);                     /* gray photo: brand brass hue */
    } catch (e) { return DEF; }
  }
  const css = (c, a) => a == null ? `rgb(${c[0]},${c[1]},${c[2]})` : `rgba(${c[0]},${c[1]},${c[2]},${a})`;
  function paint(el, t) {
    el.style.setProperty('--th-bg', css(t.bg)); el.style.setProperty('--th-bg2', css(t.bg2));
    el.style.setProperty('--th-accent', css(t.ac)); el.style.setProperty('--th-glow', css(t.ac, 0.35));
  }
  const themes = stops.map(() => DEF);

  /* ---------- flat mode ---------- */
  function flat() {
    sec.classList.remove('is-3d'); sec.classList.add('is-flat');
    stops.forEach((st, i) => {
      st.classList.add('on'); st.inert = false;
      const im = st.querySelector('.sx-ph');
      const go = () => { themes[i] = sample(im); paint(st, themes[i]); };
      if (im.complete && im.naturalWidth) go(); else im.addEventListener('load', go, { once: true });
    });
  }

  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const weak = (navigator.deviceMemory && navigator.deviceMemory <= 2) || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2);
  let glOk = false;
  try { const t = document.createElement('canvas'); glOk = !!(t.getContext('webgl2') || t.getContext('webgl')); } catch (e) {}
  const force = /[?&]3d=1/.test(location.search);                                  /* testing: skip the weak-device checks */
  if (!glOk || /[?&]flat=1/.test(location.search) || (!force && (reduce || weak))) { flat(); return; }

  sec.classList.remove('is-flat'); sec.classList.add('is-3d');
  stops.forEach((st, i) => { st.inert = i !== 0; st.classList.toggle('on', i === 0); });

  const track = document.getElementById('sx-track');
  const stage = document.getElementById('sx-stage');
  const canvas = document.getElementById('sx-canvas');
  const num = document.getElementById('sx-num'), bar = document.getElementById('sx-bar');
  const phone = matchMedia('(max-width: 760px)');

  /* scroll progress -> float stop index, with a dwell at each stop */
  function target() {
    const r = track.getBoundingClientRect(), span = r.height - innerHeight;
    const p = span > 0 ? Math.min(1, Math.max(0, -r.top / span)) : 0;
    const t = p * (N - 1), i = Math.floor(t), f = t - i;
    let g = f < 0.18 ? 0 : f > 0.82 ? 1 : (f - 0.18) / 0.64; g = g * g * (3 - 2 * g);
    return { t: Math.min(N - 1, i + g), p };
  }

  let started = false;
  const io = new IntersectionObserver((es) => {
    if (es.some((e) => e.isIntersecting) && !started) { started = true; io.disconnect(); start(); }
  }, { rootMargin: '900px 0px' });
  io.observe(track);

  async function start() {
    if (document.readyState !== 'complete') await new Promise((r) => addEventListener('load', r, { once: true }));
    await new Promise((r) => (window.requestIdleCallback || setTimeout)(r, { timeout: 600 }));
    let THREE;
    try { THREE = await import('/vendor/three.module.min.js'); } catch (e) { flat(); return; }
    try { run(THREE); } catch (e) { flat(); }                              /* any 3D failure -> plain cards */
  }

  function run(THREE) {
    const isPhone = () => phone.matches;
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: !isPhone(), powerPreference: 'high-performance' });
    } catch (e) { flat(); return; }
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    const shadows = !isPhone();
    renderer.shadowMap.enabled = shadows;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const scene = new THREE.Scene();
    const WHITE = new THREE.Color(0xffffff), bgCol = new THREE.Color(), tmpA = new THREE.Color(), tmpB = new THREE.Color();
    scene.background = bgCol;
    scene.fog = new THREE.Fog(bgCol, 14, 40);
    const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 80);
    const GAP = 6.2;

    const hemi = new THREE.HemisphereLight(0xffffff, 0x222222, 0.9); scene.add(hemi);
    const key = new THREE.DirectionalLight(0xfff3e2, 0.7); key.position.set(-4, 8, 6); scene.add(key);
    const spot = new THREE.SpotLight(0xffffff, 90, 16, 0.5, 0.65, 1.6);
    spot.position.set(0, 7.5, 2.2); scene.add(spot); scene.add(spot.target);
    if (shadows) { spot.castShadow = true; spot.shadow.mapSize.set(1024, 1024); spot.shadow.bias = -0.0004; }

    const floorMat = new THREE.MeshStandardMaterial({ color: 0x1a2a30, roughness: 0.92, metalness: 0 });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(220, 60), floorMat);
    floor.rotation.x = -Math.PI / 2; floor.position.set(GAP * (N - 1) / 2, 0, 0); floor.receiveShadow = true; scene.add(floor);

    const brass = new THREE.MeshStandardMaterial({ color: 0xE0A458, metalness: 0.9, roughness: 0.32 });
    const stoneGeo = new THREE.CylinderGeometry(1.15, 1.32, 1.6, 56);
    const rimGeo = new THREE.TorusGeometry(1.16, 0.045, 12, 72);
    const ringGeo = new THREE.RingGeometry(0.82, 1.08, 64);
    const coneGeo = new THREE.ConeGeometry(1.7, 6, 40, 1, true);
    const loader = new THREE.TextureLoader();
    const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());

    const items = stops.map((st, i) => {
      const g = new THREE.Group(); g.position.x = i * GAP; scene.add(g);
      const stone = new THREE.Mesh(stoneGeo, new THREE.MeshStandardMaterial({ color: 0x1d2327, roughness: 0.5, metalness: 0.25 }));
      stone.position.y = 0.8; stone.castShadow = stone.receiveShadow = true; g.add(stone);
      const rim = new THREE.Mesh(rimGeo, brass); rim.rotation.x = -Math.PI / 2; rim.position.y = 1.6; g.add(rim);
      const ringMat = new THREE.MeshBasicMaterial({ color: 0xF3C48A, transparent: true, opacity: 0.55, side: THREE.DoubleSide });
      const ring = new THREE.Mesh(ringGeo, ringMat); ring.rotation.x = -Math.PI / 2; ring.position.y = 1.606; g.add(ring);
      const coneMat = new THREE.MeshBasicMaterial({ color: 0xF3C48A, transparent: true, opacity: 0.07, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
      const cone = new THREE.Mesh(coneGeo, coneMat); cone.position.y = 1.6 + 3; g.add(cone);

      const cup = st.hasAttribute('data-cup');
      const aspect = (+st.dataset.w || 4) / (+st.dataset.h || 3);
      let H = 2.7, W = H * aspect; if (W > 3.5) { W = 3.5; H = W / aspect; }      /* full photo, never cropped */
      if (cup) { W *= 0.78; H *= 0.78; }
      const frame = new THREE.Group();
      const fbox = new THREE.Mesh(new THREE.BoxGeometry(W + 0.14, H + 0.14, 0.09), brass); fbox.castShadow = true; frame.add(fbox);
      const photoMat = new THREE.MeshBasicMaterial({ color: 0x2a3438, toneMapped: false, fog: false });   /* true photo colors */
      const photo = new THREE.Mesh(new THREE.PlaneGeometry(W, H), photoMat); photo.position.z = 0.047; frame.add(photo);
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.34, 0.12), brass); post.position.y = -H / 2 - 0.17; frame.add(post);
      frame.position.set(0, 1.6 + 0.34 + 0.07 + H / 2, cup ? -0.75 : 0);
      if (cup) frame.position.y += 0.05;
      g.add(frame);

      loader.load(st.dataset.img, (tx) => {
        tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = maxAniso;
        photoMat.map = tx; photoMat.color.set(0xffffff); photoMat.needsUpdate = true;
        themes[i] = sample(tx.image);
        ringMat.color.setRGB(...themes[i].ac.map((v) => v / 255), THREE.SRGBColorSpace);
        coneMat.color.copy(ringMat.color);
      });

      let cupMesh = null;
      if (cup) cupMesh = makeCup(THREE, g, maxAniso, shadows);
      return { g, frame, cupMesh };
    });

    /* ---------- resize ---------- */
    function size() {
      const w = stage.clientWidth, h = stage.clientHeight;
      renderer.setPixelRatio(Math.min(devicePixelRatio || 1, isPhone() ? 1.25 : 1.5));
      renderer.setSize(w, h, false);
      camera.aspect = w / h; camera.fov = isPhone() ? 50 : 36; camera.updateProjectionMatrix();
    }
    size(); addEventListener('resize', size);

    /* ---------- loop: only while on screen ---------- */
    let cur = target().t, active = -1, visible = false, raf = 0, last = performance.now();
    let fpsT0 = 0, fpsN = 0, fpsDone = /[?&]3d=1/.test(location.search);
    const lastTheme = { bg: [0, 0, 0], ac: [0, 0, 0] };
    const vis = new IntersectionObserver((es) => { visible = es.some((e) => e.isIntersecting); if (visible && !raf) { last = performance.now(); raf = requestAnimationFrame(tick); } }, { rootMargin: '200px 0px' });
    vis.observe(track);
    document.addEventListener('visibilitychange', () => { if (!document.hidden && visible && !raf) { last = performance.now(); raf = requestAnimationFrame(tick); } });

    function mix(a, b, f) { return [0, 1, 2].map((k) => a[k] + (b[k] - a[k]) * f); }

    function tick(now) { try { frame(now); } catch (e) { teardown(); } }
    function frame(now) {
      raf = 0;
      if (!visible || document.hidden) return;
      const dt = Math.min(0.05, (now - last) / 1000); last = now;

      /* frame-rate guard (real time, not capped dt): under 24 fps over the first 2 seconds -> flat cards */
      if (!fpsDone) {
        if (!fpsT0) fpsT0 = now; else fpsN++;
        const el = (now - fpsT0) / 1000;
        if (el >= 2 || (el > 0.5 && fpsN / el < 12)) { fpsDone = true; if (fpsN / el < 24) { teardown(); return; } }
      }

      const tg = target();
      cur += (tg.t - cur) * Math.min(1, dt * 5.2);
      const i0 = Math.floor(cur), i1 = Math.min(N - 1, i0 + 1), fr = cur - i0;

      /* theme blend across stops */
      const A = themes[i0], B = themes[i1];
      const bg = mix(A.bg, B.bg, fr), ac = mix(A.ac, B.ac, fr), bg2 = mix(A.bg2, B.bg2, fr);
      bgCol.setRGB(bg[0] / 255, bg[1] / 255, bg[2] / 255, THREE.SRGBColorSpace);
      tmpA.setRGB(bg2[0] / 255, bg2[1] / 255, bg2[2] / 255, THREE.SRGBColorSpace); floorMat.color.copy(tmpA);
      tmpB.setRGB(ac[0] / 255, ac[1] / 255, ac[2] / 255, THREE.SRGBColorSpace);
      spot.color.copy(tmpB).lerp(WHITE, 0.55); hemi.groundColor.copy(bgCol);
      if (Math.abs(bg[0] - lastTheme.bg[0]) + Math.abs(bg[1] - lastTheme.bg[1]) + Math.abs(bg[2] - lastTheme.bg[2]) + Math.abs(ac[0] - lastTheme.ac[0]) > 1.5) {
        paint(sec, { bg: bg.map(Math.round), bg2: bg2.map(Math.round), ac: ac.map(Math.round) });
        lastTheme.bg = bg; lastTheme.ac = ac;
      }

      /* camera dolly + gentle orbit; phones look lower so the pedestal sits above the card */
      const ph = isPhone(), x = cur * GAP, tm = now / 1000;
      camera.position.set(x + (ph ? 0 : -1.9) + Math.sin(tm * 0.25) * 0.18, ph ? 3.4 : 3.0, ph ? 11 : 8.6);
      camera.lookAt(x + (ph ? 0 : -1.9), ph ? 0.9 : 2.4, 0);
      spot.position.set(x, 7.5, 2.4); spot.target.position.set(x, 1.8, 0);

      items.forEach((it, k) => {
        const d = Math.abs(k - cur);
        it.frame.rotation.y = (k - cur) * -0.22 + Math.sin(tm * 0.6 + k) * 0.025;
        it.g.position.y = Math.max(0, 1 - d) * 0.12;
        if (it.cupMesh) it.cupMesh.rotation.y += dt * 0.35;
      });

      const a = Math.round(cur);
      if (a !== active) {
        active = a;
        stops.forEach((st, k) => { const on = k === a; st.classList.toggle('on', on); st.inert = !on; });
        num.textContent = String(a + 1).padStart(2, '0');
      }
      bar.style.width = ((cur / (N - 1)) * 100).toFixed(1) + '%';

      renderer.render(scene, camera);
      raf = requestAnimationFrame(tick);
    }

    function teardown() {
      vis.disconnect(); removeEventListener('resize', size);
      try { renderer.dispose(); renderer.forceContextLoss(); } catch (e) {}
      flat();
    }
  }

  /* ---------- label-to-3d-wrap: Saddle Up logo on a branded cup ---------- */
  function makeCup(THREE, g, aniso, shadows) {
    const pts = [];
    const rB = 0.42, rT = 0.56, hgt = 1.35;
    pts.push(new THREE.Vector2(0, 0.02), new THREE.Vector2(rB - 0.04, 0), new THREE.Vector2(rB, 0.04));
    for (let k = 1; k <= 12; k++) { const v = k / 12; pts.push(new THREE.Vector2(rB + (rT - rB) * v, 0.04 + v * (hgt - 0.04))); }
    pts.push(new THREE.Vector2(rT + 0.025, hgt + 0.02), new THREE.Vector2(rT - 0.01, hgt + 0.035));
    const geo = new THREE.LatheGeometry(pts, 72);

    /* texture px per world unit: U = 1024 / circumference, V = 512 / profile length */
    /* LatheGeometry sets V by point index; along the wall (points 2..14) height is linear in V */
    const len = (hgt - 0.04) / (12 / (pts.length - 1));                  /* world height per 1.0 of V */
    const circ = 2 * Math.PI * ((rB + rT) / 2);
    const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 512;
    const x = cv.getContext('2d');
    x.fillStyle = '#EDE6DA'; x.fillRect(0, 0, 1024, 512);                 /* frosted cup */
    const v0 = 0.28, v1 = 0.82;                                             /* label band (V from bottom) */
    const yTop = (1 - v1) * 512, yBot = (1 - v0) * 512;
    x.fillStyle = '#F6EFE3'; x.fillRect(0, yTop, 1024, yBot - yTop);       /* --cream label */
    x.fillStyle = '#E0A458'; x.fillRect(0, yTop - 6, 1024, 6); x.fillRect(0, yBot, 1024, 6);  /* brass trims */
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = aniso; tex.wrapS = THREE.RepeatWrapping;
    const logo = new Image();
    logo.onload = () => {
      const bandWorld = (v1 - v0) * len * 0.86;                             /* logo height in world units */
      const hPx = bandWorld * 512 / len, wPx = bandWorld * (logo.naturalWidth / logo.naturalHeight) * (1024 / circ);
      const cy = (yTop + yBot) / 2;
      [0.25, 0.75].forEach((u) => x.drawImage(logo, u * 1024 - wPx / 2, cy - hPx / 2, wPx, hPx));  /* twice around */
      tex.needsUpdate = true;
    };
    logo.src = '/saddle-up-drinks-logo.webp?v=40';
    const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.42, metalness: 0.02, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(0.15, 1.61, 0.55); mesh.castShadow = shadows; mesh.scale.setScalar(1.05);
    tex.offset.x = 0.0;
    g.add(mesh);
    return mesh;
  }
}
