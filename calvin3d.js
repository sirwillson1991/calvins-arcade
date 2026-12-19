/* Calvin Stars 3D kit: a WebGL layer under the arcade canvas, the bobblehead Calvin, goofy aliens, neon sky.
   Needs three.js r128 (global THREE) and common.js (global R). */
(() => {
const T = THREE, K = window.K3 = {};
const FACE = '../assets/calvin-face.png';

/* ---------- renderer under the 2D effects canvas ---------- */
K.setup = (o = {}) => {
  const renderer = new T.WebGLRenderer({antialias: true, alpha: false, powerPreference: 'high-performance'});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputEncoding = T.sRGBEncoding;
  renderer.shadowMap.enabled = !!o.shadows;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  const el = renderer.domElement; el.id = 'gl';
  el.style.cssText = 'position:fixed;inset:0;display:block;pointer-events:none';
  document.body.insertBefore(el, R.cv);
  R.cv.style.background = 'transparent';
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(50, 1, .1, 400);
  K.renderer = renderer; K.scene = scene; K.camera = camera;
  K.resize = () => { renderer.setSize(innerWidth, innerHeight, false); el.style.width = innerWidth + 'px'; el.style.height = innerHeight + 'px'; camera.aspect = innerWidth/innerHeight; camera.updateProjectionMatrix(); };
  addEventListener('resize', K.resize); K.resize();
  return {renderer, scene, camera};
};
K.render = () => K.renderer.render(K.scene, K.camera);
const _v = new T.Vector3();
K.toScreen = (p) => { _v.copy(p).project(K.camera); return {x: (_v.x + 1)/2*innerWidth, y: (1 - _v.y)/2*innerHeight, behind: _v.z > 1}; };

/* ---------- helpers ---------- */
K.canvasTex = (w, h, draw) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 4; return t;
};
K.std = (color, o = {}) => new T.MeshStandardMaterial(Object.assign({color, roughness: .75, metalness: 0}, o));
K.glowMat = (color) => new T.MeshBasicMaterial({color, toneMapped: false});
K.mesh = (geo, mat, x = 0, y = 0, z = 0) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; return m; };
K.edges = (mesh, color, op = 1) => { const l = new T.LineSegments(new T.EdgesGeometry(mesh.geometry, 20), new T.LineBasicMaterial({color, transparent: op < 1, opacity: op})); mesh.add(l); return l; };

/* soft round glow sprite (for neon lights, eyes, the sun halo) */
let glowTex = null;
K.glow = (color, size = 1) => {
  glowTex = glowTex || K.canvasTex(128, 128, (g, w) => {
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.25, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, w);
  });
  const s = new T.Sprite(new T.SpriteMaterial({map: glowTex, color, transparent: true, depthWrite: false, blending: T.AdditiveBlending}));
  s.scale.set(size, size, 1); return s;
};

/* ---------- neon synthwave backdrop ---------- */
K.backdrop = (scene, o = {}) => {
  scene.background = K.canvasTex(16, 512, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#07031c'); gr.addColorStop(.45, '#1d0a4a'); gr.addColorStop(.62, '#5a1470'); gr.addColorStop(.7, '#3a0d52'); gr.addColorStop(1, '#12052e');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  });
  scene.fog = new T.Fog(o.fog || 0x2a0b52, o.near || 30, o.far || 140);
  const far = new T.Group(); scene.add(far);
  // stars
  const sg = new T.BufferGeometry(), pts = [];
  for (let i = 0; i < 400; i++) { const a = R.rand(-1.4, 1.4), e = R.rand(.08, .9), r = 190; pts.push(Math.sin(a)*r*Math.cos(e), Math.sin(e)*r, -Math.cos(a)*r*Math.cos(e)); }
  sg.setAttribute('position', new T.Float32BufferAttribute(pts, 3));
  const stars = new T.Points(sg, new T.PointsMaterial({color: 0xffffff, size: 1.4, sizeAttenuation: false, fog: false, transparent: true, opacity: .85}));
  far.add(stars);
  // striped sun
  const sunTex = K.canvasTex(512, 512, (g, w) => {
    const gr = g.createLinearGradient(0, 0, 0, w); gr.addColorStop(0, '#ffe600'); gr.addColorStop(.5, '#ff8a1f'); gr.addColorStop(1, '#ff2d75');
    g.fillStyle = gr; g.beginPath(); g.arc(w/2, w/2, w/2 - 4, 0, 7); g.fill();
    g.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 7; i++) { const y = w*.55 + i*i*4.2 + i*14, hh = 4 + i*3; g.fillRect(0, y, w, hh); }
  });
  const sun = new T.Mesh(new T.PlaneGeometry(70, 70), new T.MeshBasicMaterial({map: sunTex, transparent: true, fog: false, toneMapped: false, depthWrite: false}));
  sun.position.set(o.sunX || 0, o.sunY || 14, -180); far.add(sun);
  const halo = K.glow(0xff3bd4, 140); halo.material.fog = false; halo.material.opacity = .45; halo.position.set(sun.position.x, sun.position.y, -182); far.add(halo);
  // mountains: dark cones with cyan wire edges
  const mm = new T.MeshBasicMaterial({color: 0x150a36, fog: false});
  for (let i = 0; i < 18; i++) {
    const r = R.rand(10, 24), h = R.rand(8, 22), x = (i - 9)*16 + R.rand(-5, 5);
    const m = new T.Mesh(new T.ConeGeometry(r, h, 5 + (i % 3), 1), mm);
    m.position.set(x, h/2 - 1, -150 + R.rand(-12, 12)); m.rotation.y = R.rand(0, 6);
    K.edges(m, i % 2 ? 0x00e5ff : 0xa24bff).material.fog = false;
    far.add(m);
  }
  return {far, sun, stars};
};

/* neon grid floor: a big plane with a repeating grid texture; scroll its offset to move */
K.grid = (o = {}) => {
  const tex = K.canvasTex(256, 256, (g, w) => {
    g.fillStyle = o.fill || '#12052e'; g.fillRect(0, 0, w, w);
    g.strokeStyle = o.line || '#ff3bd4'; g.lineWidth = 6; g.shadowColor = o.line || '#ff3bd4'; g.shadowBlur = 10;
    g.strokeRect(0, 0, w, w);
  });
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  const size = o.size || 300, cell = o.cell || 4;
  tex.repeat.set(size/cell, size/cell);
  const m = new T.Mesh(new T.PlaneGeometry(size, size), new T.MeshStandardMaterial({map: tex, roughness: .55, metalness: .2, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: .55}));
  m.rotation.x = -Math.PI/2; m.receiveShadow = true;
  m.userData.tex = tex; m.userData.cell = cell;
  return m;
};

/* ---------- the face texture ---------- */
let faceTex = null;
K.faceTex = () => {
  if (!faceTex) { faceTex = new T.TextureLoader().load(FACE); faceTex.encoding = T.sRGBEncoding; faceTex.anisotropy = 4; }
  return faceTex;
};

/* ---------- bobblehead Calvin ----------
   Built facing +x. Parts: legs, arms (pivot at hip/shoulder, swing about z), torso, hood, big face sprite.
   c.pose: call c.update(dt) after setting c.legL.rotation.z etc, or use c.run(phase). */
K.calvin = (o = {}) => {
  const g = new T.Group();
  const hoodie = K.std(o.hoodie ?? 0xd8cbb0, {roughness: o.shiny ? .45 : .95, metalness: o.shiny ? .2 : 0}), hoodie2 = K.std(o.hoodie2 ?? 0xbfae8e, {roughness: .95});
  const skin = K.std(0xf4c9a8, {roughness: .7}), pants = K.std(o.pants ?? 0x23232e, {roughness: o.shiny ? .45 : .9}), shoe = K.std(o.shoe ?? 0x1d2b5c, {roughness: .6}), sole = K.std(o.sole ?? 0xffffff, {roughness: .6});
  const body = new T.Group(); g.add(body); // everything above the hips moves with body
  body.position.y = .78;
  // legs
  const mkLeg = (z) => {
    const p = new T.Group(); p.position.set(0, .78, z);
    const leg = K.mesh(new T.CylinderGeometry(.13, .11, .62, 12), pants, 0, -.31, 0); p.add(leg);
    const knee = new T.Group(); knee.position.set(0, -.36, 0); p.add(knee);
    const sh = K.mesh(new T.BoxGeometry(.36, .14, .2), shoe, .07, -.33, 0); knee.add(sh);
    const so = K.mesh(new T.BoxGeometry(.38, .05, .22), sole, .07, -.39, 0); knee.add(so);
    leg.geometry.translate(0, 0, 0);
    g.add(p); p.userData.knee = knee; return p;
  };
  const legL = mkLeg(.15), legR = mkLeg(-.15);
  // move shoes into the knee pivot visually: knee only bends the shoe a little
  // torso
  const torso = K.mesh(new T.CylinderGeometry(.3, .35, .66, 18), hoodie, 0, .33, 0); body.add(torso);
  const hem = K.mesh(new T.CylinderGeometry(.36, .36, .08, 18), hoodie2, 0, .03, 0); body.add(hem);
  const pocket = K.mesh(new T.BoxGeometry(.06, .16, .38), hoodie2, .33, .14, 0); body.add(pocket);
  // original emblem: a glowing orange star on the chest
  const emTex = K.canvasTex(128, 128, (c) => {
    c.translate(64, 64); c.fillStyle = '#ff8a1f'; c.strokeStyle = '#ffe600'; c.lineWidth = 7; c.shadowColor = '#ff8a1f'; c.shadowBlur = 14;
    c.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 22 : 52, a = -Math.PI/2 + i*Math.PI/5; c.lineTo(Math.cos(a)*r, Math.sin(a)*r); } c.closePath(); c.fill(); c.stroke();
  });
  const em = new T.Mesh(new T.PlaneGeometry(.3, .3), new T.MeshBasicMaterial({map: emTex, transparent: true, toneMapped: false}));
  em.position.set(.25, .4, .2); em.rotation.y = .9; body.add(em);
  // hood bunched behind the neck
  const hood = null;
  const neck = K.mesh(new T.CylinderGeometry(.1, .11, .14, 10), skin, 0, .72, 0); body.add(neck);
  // arms
  const mkArm = (z) => {
    const p = new T.Group(); p.position.set(0, .58, z);
    const a = K.mesh(new T.CylinderGeometry(.1, .09, .46, 10), hoodie, 0, -.23, 0); p.add(a);
    const cuff = K.mesh(new T.CylinderGeometry(.095, .095, .06, 10), hoodie2, 0, -.46, 0); p.add(cuff);
    const hand = K.mesh(new T.SphereGeometry(.09, 12, 10), skin, 0, -.53, 0); p.add(hand);
    p.userData.hand = hand;
    body.add(p); return p;
  };
  const armL = mkArm(.4), armR = mkArm(-.4);
  // head: a sprite of his face that always looks at the camera, bobbling on a spring
  const headMat = new T.SpriteMaterial({map: K.faceTex(), transparent: true, alphaTest: .04, depthTest: !o.onTop});
  const head = new T.Sprite(headMat);
  const HS = o.head || 1.3;
  head.scale.set(HS*357/512, HS, 1);
  head.center.set(.5, .1);
  if (o.onTop) head.renderOrder = 10;
  g.add(head);
  let helmet = null;
  if (o.helmet) {
    const ht = K.canvasTex(357, 512, (c, w, h) => {
      const col = o.helmet;
      c.fillStyle = col; c.beginPath(); c.ellipse(w/2, h*.36, w*.56, h*.36, 0, Math.PI*1.02, Math.PI*1.98); c.lineTo(w*1.02, h*.42); c.quadraticCurveTo(w/2, h*.3, -w*.02, h*.42); c.closePath(); c.fill();
      const gr = c.createLinearGradient(0, 0, 0, h*.4); gr.addColorStop(0, 'rgba(255,255,255,.45)'); gr.addColorStop(.5, 'rgba(255,255,255,0)');
      c.fillStyle = gr; c.fill();
      c.fillStyle = 'rgba(0,0,0,.35)'; for (let i = 0; i < 4; i++) { c.beginPath(); c.ellipse(w*(.3 + i*.13), h*.13 + Math.abs(i - 1.5)*h*.025, w*.035, h*.06, 0, 0, 7); c.fill(); }
      c.strokeStyle = 'rgba(0,0,0,.3)'; c.lineWidth = 8; c.beginPath(); c.moveTo(w*.02, h*.42); c.quadraticCurveTo(w/2, h*.3, w*.98, h*.42); c.stroke();
      // chin strap
      c.strokeStyle = '#222'; c.lineWidth = 7; c.beginPath(); c.moveTo(w*.06, h*.45); c.quadraticCurveTo(w*.2, h*.95, w/2, h*1.0); c.quadraticCurveTo(w*.8, h*.95, w*.94, h*.45); c.stroke();
    });
    helmet = new T.Sprite(new T.SpriteMaterial({map: ht, transparent: true, depthTest: !o.onTop})); if (o.onTop) helmet.renderOrder = 11;
    helmet.scale.copy(head.scale); helmet.scale.multiplyScalar(1.08); helmet.center.set(.5, .1); g.add(helmet);
  }
  let cape = null;
  if (o.cape) {
    const cg = new T.PlaneGeometry(.6, 1.05, 4, 10); cg.translate(0, -.52, 0);
    const pos = cg.attributes.position; cg.userData.base = Float32Array.from(pos.array);
    cape = new T.Mesh(cg, new T.MeshStandardMaterial({color: o.cape, emissive: o.cape, emissiveIntensity: .25, side: T.DoubleSide, roughness: .6}));
    cape.position.set(-.18, .66, -.05); cape.rotation.y = Math.PI/2*.15; body.add(cape);
  }
  const shadow = new T.Mesh(new T.CircleGeometry(.5, 24), new T.MeshBasicMaterial({color: 0x000000, transparent: true, opacity: .35, depthWrite: false}));
  shadow.rotation.x = -Math.PI/2; shadow.position.y = .01; shadow.scale.set(1.2, .7, 1);
  g.add(shadow);

  const c = {group: g, body, legL, legR, armL, armR, head, torso, shadow, hood, em, helmet, cape,
    bob: {x: 0, y: 0, vx: 0, vy: 0, rot: 0, vr: 0}, lift: 0, ground: 0};
  const neckW = new T.Vector3(), toCam = new T.Vector3();
  // head spring: kick(x,y) shoves the head, it wobbles back
  c.kick = (x = 0, y = 0, r = 0) => { c.bob.vx += x; c.bob.vy += y; c.bob.vr += r; };
  c.update = (dt, cam) => {
    const b = c.bob, k = 140, d = 9;
    b.vx += (-k*b.x - d*b.vx)*dt; b.vy += (-k*b.y - d*b.vy)*dt; b.vr += (-k*b.rot - d*b.vr)*dt;
    b.x += b.vx*dt; b.y += b.vy*dt; b.rot += b.vr*dt;
    // neck in world space, then nudge the face toward the camera so the body never covers the chin
    body.updateMatrixWorld(true);
    neckW.set(0, .7, 0); body.localToWorld(neckW);
    toCam.copy(cam.position).sub(neckW); toCam.y = 0; toCam.normalize().multiplyScalar(.36);
    neckW.add(toCam);
    g.worldToLocal(neckW);
    head.position.set(neckW.x + b.x, neckW.y + b.y - .05, neckW.z);
    headMat.rotation = b.rot - body.rotation.z*.6;
    if (helmet) { helmet.position.copy(head.position); helmet.position.y += head.scale.y*.03; helmet.material.rotation = headMat.rotation; helmet.position.add(toCam.multiplyScalar(.12)); }
    shadow.position.y = .02 - g.position.y + c.ground;
    const s = 1/(1 + Math.max(0, g.position.y - c.ground)*.5);
    shadow.scale.set(1.2*s, .7*s, 1); shadow.material.opacity = .35*s;
  };
  // cape flutter: trail is the angle the cape should stream at (0 = hanging down), flap 0..1
  c.capeFlap = (t, trail = 0, flap = .5) => {
    if (!cape) return;
    cape.rotation.z = -trail;
    const pa = cape.geometry.attributes.position, b0 = cape.geometry.userData.base;
    for (let i = 0; i < pa.count; i++) {
      const y = b0[i*3 + 1], x = b0[i*3], k = -y/1.25;
      pa.array[i*3] = x*(1 - k*.25) + Math.sin(t*14 - k*5)*.08*k*flap - k*k*.15*flap;
      pa.array[i*3 + 2] = Math.sin(t*11 - k*4 + x*3)*.12*k*flap;
    }
    pa.needsUpdate = true; cape.geometry.computeVertexNormals();
  };
  // running cycle
  c.run = (ph, amt = 1) => {
    const s = Math.sin(ph), s2 = Math.sin(ph + Math.PI);
    legL.rotation.z = s*.9*amt; legR.rotation.z = s2*.9*amt;
    legL.userData.knee.rotation.z = Math.max(0, -Math.cos(ph))*-.6*amt; legR.userData.knee.rotation.z = Math.max(0, Math.cos(ph))*-.6*amt;
    armL.rotation.z = s2*1.1*amt; armR.rotation.z = s*1.1*amt;
    armL.rotation.x = .15; armR.rotation.x = -.15;
    body.position.y = .78 + Math.abs(Math.cos(ph))*.08*amt;
    body.rotation.z = -.14*amt;
  };
  c.rest = () => {
    for (const p of [legL, legR, armL, armR]) { p.rotation.set(0, 0, 0); }
    legL.userData.knee.rotation.z = legR.userData.knee.rotation.z = 0;
    armL.rotation.x = .12; armR.rotation.x = -.12;
    body.position.y = .78; body.rotation.set(0, 0, 0);
  };
  c.wave = (t) => {
    c.rest();
    armL.rotation.x = 2.5 + Math.sin(t*9)*.35;
    body.rotation.x = Math.sin(t*2)*.04;
    body.position.y = .78 + Math.abs(Math.sin(t*3))*.03;
  };
  c.rest();
  return c;
};

/* ---------- goofy alien ---------- */
const ALIEN_COLS = [0x2bff88, 0xa6ff00, 0xa24bff, 0x00e5ff, 0xff3bd4];
K.alien = (col = R.pick(ALIEN_COLS), eyes = R.pick([1, 2, 3])) => {
  const g = new T.Group();
  const skin = new T.MeshStandardMaterial({color: col, emissive: col, emissiveIntensity: .08, roughness: .45});
  skin.color.multiplyScalar(.75);
  const bod = K.mesh(new T.SphereGeometry(.6, 24, 18), skin, 0, .62, 0); bod.scale.set(1, .9, .9); g.add(bod);
  const belly = K.mesh(new T.SphereGeometry(.42, 18, 14), new T.MeshToonMaterial({color: 0xffffff, emissive: col, emissiveIntensity: .3, transparent: true, opacity: .35}), .3, .5, 0); g.add(belly);
  const white = new T.MeshStandardMaterial({color: 0xdddddd, roughness: .3}), black = new T.MeshBasicMaterial({color: 0x150a36});
  const eyeList = [];
  for (let i = 0; i < eyes; i++) {
    const z = eyes === 1 ? 0 : (i - (eyes - 1)/2)*.34, big = eyes === 1 ? .28 : .17;
    const stalk = new T.Group(); stalk.position.set(.18, 1.05, z); g.add(stalk);
    const st = K.mesh(new T.CylinderGeometry(.035, .045, .35, 8), skin, 0, .17, 0); stalk.add(st);
    const e = K.mesh(new T.SphereGeometry(big, 16, 12), white, 0, .36 + big*.5, 0); stalk.add(e);
    const p = K.mesh(new T.SphereGeometry(big*.5, 12, 10), black, big*.62, 0, 0); e.add(p);
    stalk.rotation.z = -.25 + R.rand(-.15, .15); stalk.rotation.x = z*.8;
    eyeList.push({stalk, e, p, ph: R.rand(0, 6)});
  }
  // big goofy grin
  const mouth = K.mesh(new T.TorusGeometry(.2, .045, 8, 16, Math.PI), black, .52, .62, 0);
  mouth.rotation.y = Math.PI/2; mouth.rotation.z = Math.PI; g.add(mouth);
  const tongue = K.mesh(new T.SphereGeometry(.08, 10, 8), new T.MeshToonMaterial({color: 0xff2d75}), .55, .48, .05); tongue.scale.set(.6, 1, 1.2); g.add(tongue);
  // antennae with glowing balls
  for (const z of [-.22, .22]) {
    const a = K.mesh(new T.CylinderGeometry(.02, .02, .4, 6), skin, -.12, 1.12, z); a.rotation.x = z*1.4; a.rotation.z = .3; g.add(a);
    const ball = K.mesh(new T.SphereGeometry(.07, 10, 8), K.glowMat(0xffe600), -.18, 1.32, z*1.6); g.add(ball);
  }
  // stubby feet
  const feet = [];
  for (const z of [-.25, .25]) { const f = K.mesh(new T.SphereGeometry(.16, 12, 8), skin, .08, .1, z); f.scale.set(1.5, .6, 1); g.add(f); feet.push(f); }
  const a = {group: g, bod, eyes: eyeList, feet, mouth, ph: R.rand(0, 6), hop: 0};
  a.update = (dt, t, speed = 1) => {
    a.ph += dt*speed*9;
    const h = Math.abs(Math.sin(a.ph))*.45;
    bod.position.y = .62 + h; bod.scale.set(1 + (h < .05 ? .12 : 0), .9 - (h < .05 ? .12 : 0), .9);
    for (const e of eyeList) { e.stalk.rotation.z = -.25 + Math.sin(t*5 + e.ph)*.25; e.e.position.y = .36 + Math.sin(t*7 + e.ph)*.03 + h*.2; }
    mouth.position.y = .62 + h; tongue.position.y = .48 + h + Math.sin(t*12 + a.ph)*.03;
    g.children.forEach(ch => { if (ch !== bod && ch !== mouth && !feet.includes(ch) && ch !== tongue) ch.position.y = (ch.userData.y0 ??= ch.position.y) + h; });
    feet[0].position.x = .08 + Math.sin(a.ph)*.12; feet[1].position.x = .08 - Math.sin(a.ph)*.12;
  };
  const tongue_ = tongue; a.tongue = tongue_;
  return a;
};

/* little flying saucer */
K.saucer = () => {
  const g = new T.Group();
  const disc = K.mesh(new T.SphereGeometry(1, 28, 12), K.std(0xb9c3e8, {metalness: .7, roughness: .3}), 0, 0, 0); disc.scale.set(1.4, .28, 1.4); g.add(disc);
  const dome = K.mesh(new T.SphereGeometry(.6, 20, 12, 0, Math.PI*2, 0, Math.PI/2), new T.MeshStandardMaterial({color: 0x00e5ff, transparent: true, opacity: .55, emissive: 0x00e5ff, emissiveIntensity: .4}), 0, .15, 0); g.add(dome);
  const lights = [];
  for (let i = 0; i < 8; i++) { const a = i/8*Math.PI*2; const l = K.mesh(new T.SphereGeometry(.09, 8, 6), K.glowMat(R.pick([0xff3bd4, 0xffe600, 0x2bff88])), Math.cos(a)*1.25, -.02, Math.sin(a)*1.25); g.add(l); lights.push(l); }
  const beam = new T.Mesh(new T.ConeGeometry(1.1, 3, 20, 1, true), new T.MeshBasicMaterial({color: 0xa6ff00, transparent: true, opacity: .18, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending}));
  beam.position.y = -1.5; g.add(beam);
  return {group: g, lights, beam, update(t) { g.rotation.y = t*1.5; lights.forEach((l, i) => l.material.color.setHex([0xff3bd4, 0xffe600, 0x2bff88][(i + (t*6 | 0)) % 3])); beam.material.opacity = .12 + Math.sin(t*8)*.05; }};
};

/* gold star pickup */
K.starMesh = () => {
  const sh = new T.Shape();
  for (let i = 0; i < 10; i++) { const r = i % 2 ? .17 : .4, a = Math.PI/2 + i*Math.PI/5; i ? sh.lineTo(Math.cos(a)*r, Math.sin(a)*r) : sh.moveTo(Math.cos(a)*r, Math.sin(a)*r); }
  const geo = new T.ExtrudeGeometry(sh, {depth: .12, bevelEnabled: true, bevelSize: .04, bevelThickness: .04, bevelSegments: 2});
  geo.center();
  const m = new T.Mesh(geo, new T.MeshStandardMaterial({color: 0xffe600, emissive: 0xff8a1f, emissiveIntensity: .6, metalness: .5, roughness: .3}));
  const gl = K.glow(0xffe600, 1.6); gl.material.opacity = .7; m.add(gl);
  return m;
};

K.lights = (scene) => {
  scene.add(new T.HemisphereLight(0xb9a8ff, 0x3a0d52, .75));
  const sun = new T.DirectionalLight(0xffe2f4, .85); sun.position.set(6, 12, 10); scene.add(sun);
  const rim = new T.DirectionalLight(0x00e5ff, .7); rim.position.set(-8, 5, -6); scene.add(rim);
  const pink = new T.PointLight(0xff3bd4, .8, 30); pink.position.set(4, 3, 5); scene.add(pink);
  return {sun, rim, pink};
};
})();
