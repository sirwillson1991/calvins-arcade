/* Shared engine for Calvin's arcade: canvas, sky, sounds, confetti, menus, saving. */
(() => {
const R = window.R = {};
const $ = id => document.getElementById(id);
R.$ = $;
const COLORS = R.COLORS = ['#ff2d75','#ff8a1f','#ffe600','#2bff88','#00e5ff','#3d6bff','#a24bff','#ff3bd4'];
R.INK = '#150a36'; R.GOLD = '#ffc531';
const rand = R.rand = (a, b) => a + Math.random()*(b - a);
const pick = R.pick = a => a[Math.random()*a.length | 0];
const clamp = R.clamp = (v, a, b) => Math.max(a, Math.min(b, v));
R.shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.random()*(i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const hex = h => [1,3,5].map(i => parseInt(h.slice(i, i + 2), 16));
R.mix = (a, b, t) => { const A = hex(a), B = hex(b); return 'rgb(' + A.map((v, i) => Math.round(v + (B[i] - v)*t)).join(',') + ')'; };
const shades = {};
R.shade = c => shades[c] || (shades[c] = {light: R.mix(c, '#ffffff', .5), dark: R.mix(c, '#1d2b53', .28)});
const fmt = R.fmt = n => Math.round(n).toLocaleString('en-US');
R.FONT = '"Chakra Petch", "Trebuchet MS", sans-serif';
R.PIX = 'Silkscreen, "Courier New", monospace';
R.load = (k, d) => { try { const v = localStorage.getItem('calvin-arcade-' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
R.save = (k, v) => { try { localStorage.setItem('calvin-arcade-' + k, JSON.stringify(v)); } catch (e) {} };

const LV = R.LV = [
  {name:'Easy', c:'#a6ff00'},
  {name:'Medium', c:'#00e5ff'},
  {name:'Hard', c:'#ff3bd4'}
];

const HOUSE = '<svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 3 2.5 11.2h2.8V21h5v-6h3.4v6h5v-9.8h2.8z"/></svg>';
const BACK = '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 4l-8 8 8 8"/></svg>';
const STAR = '<svg viewBox="0 0 150 120" aria-hidden="true"><polygon points="75,8 89,40 124,43 97,65 106,100 75,81 44,100 53,65 26,43 61,40" fill="rgba(255,230,0,.15)" stroke="#ffe600" stroke-width="6" stroke-linejoin="round"/></svg>';

document.body.insertAdjacentHTML('afterbegin',
  '<canvas id="c"></canvas>' +
  '<div id="hud" hidden><div class="pill"><div id="num">0<small id="goal"></small></div><div class="bar" id="barw"><i id="bar"></i></div></div></div>' +
  '<button class="rb" id="home"></button><button class="rb" id="snd"></button><div id="banner"></div>' +
  '<div class="ov" id="start"><div class="card"><div id="art"></div><h1 id="ttl"></h1><p id="sub"></p><div class="lv" id="levels"></div><button class="btn" id="play" hidden>Play</button><button class="link" id="reset" hidden>Start over</button><button class="link" id="toarc">Back to the arcade</button></div></div>' +
  '<div class="ov" id="end" hidden><div class="card">' + STAR + '<h1 id="endh">You did it!</h1><p id="endtxt"></p><button class="btn" id="again">Play again</button><button class="link" id="pickagain">Pick another level</button></div></div>');

const cv = $('c'), ctx = R.ctx = cv.getContext('2d');
R.cv = cv;
let G = null;
R.state = 'menu'; R.time = 0; R.lv = 0; R.count = 0; R.goal = 10;

/* ---------- canvas ---------- */
function resize() {
  const DPR = Math.min(window.devicePixelRatio || 1, 2);
  R.W = innerWidth; R.H = innerHeight; R.S = Math.min(R.W, R.H);
  cv.width = R.W*DPR; cv.height = R.H*DPR;
  cv.style.width = R.W + 'px'; cv.style.height = R.H + 'px';
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (G && G.resize) G.resize();
}
addEventListener('resize', resize);
resize();

/* ---------- neon night sky ---------- */
const clouds = [];
for (let i = 0; i < 5; i++) clouds.push({x: rand(0, 1), y: rand(.08, .45), s: rand(.6, 1.3), v: rand(.006, .016)});
const skyStars = [];
for (let i = 0; i < 90; i++) skyStars.push({x: Math.random(), y: Math.random()*.7, z: rand(.4, 1.6), tw: rand(0, 6)});
const mtn = [];
for (let i = 0; i <= 16; i++) mtn.push(i % 2 ? rand(.35, 1) : rand(.05, .3));
R.glow = (c, b = 12) => { ctx.shadowColor = c; ctx.shadowBlur = b; };
R.noGlow = () => { ctx.shadowBlur = 0; };
R.cloud = (x, y, s, a = 1) => {
  const u = clamp(R.S*.065, 28, 54)*s;
  const puffs = [[0,0,1],[.9,-.35,.85],[1.75,0,.9],[.85,.2,.9],[-.75,.15,.7],[2.5,.2,.6]];
  ctx.globalAlpha = a*.55;
  ctx.fillStyle = 'rgba(120,60,200,.35)'; ctx.beginPath();
  for (const [px, py, pr] of puffs) { ctx.moveTo(x + px*u + pr*u, y + py*u); ctx.arc(x + px*u, y + py*u, pr*u, 0, 6.283); }
  ctx.fill();
  ctx.globalAlpha = 1;
};
// grid floor from horizon y0 to the bottom, scrolling toward the viewer
R.grid = (y0, col = '#ff3bd4', speed = 1, fill = '#12052e') => {
  const {W, H} = R;
  const g = ctx.createLinearGradient(0, y0, 0, H);
  g.addColorStop(0, '#2a0a52'); g.addColorStop(1, fill);
  ctx.fillStyle = g; ctx.fillRect(0, y0, W, H - y0);
  ctx.save(); ctx.beginPath(); ctx.rect(0, y0, W, H - y0); ctx.clip();
  ctx.strokeStyle = col; ctx.lineWidth = 1.5; ctx.globalAlpha = .75;
  const depth = H - y0, ph = (R.time*speed*.5) % 1;
  for (let i = 0; i < 14; i++) {
    const k = (i + ph)/14, y = y0 + depth*k*k;
    ctx.globalAlpha = .2 + .6*k; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
  }
  ctx.globalAlpha = .55;
  for (let i = -12; i <= 12; i++) { ctx.beginPath(); ctx.moveTo(W/2 + i*W*.04, y0); ctx.lineTo(W/2 + i*W*.32, H + depth*.2); ctx.stroke(); }
  ctx.restore();
  ctx.globalAlpha = 1;
  R.glow(col, 14); ctx.strokeStyle = col; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(0, y0); ctx.lineTo(W, y0); ctx.stroke(); R.noGlow();
};
R.sky = (o = {}) => {
  const {W, H, S} = R;
  const hz = o.horizon ?? H*.78;
  const g = ctx.createLinearGradient(0, 0, 0, hz);
  g.addColorStop(0, o.top || '#07031c'); g.addColorStop(.6, o.mid || '#1d0a4a'); g.addColorStop(1, o.bot || '#5a1470');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  for (const s of skyStars) {
    ctx.globalAlpha = .3 + .7*Math.abs(Math.sin(R.time*1.2 + s.tw));
    ctx.fillStyle = '#fff'; ctx.fillRect(s.x*W, s.y*hz, s.z, s.z);
  }
  ctx.globalAlpha = 1;
  if (o.sun !== false) {
    const sr = clamp(S*.17, 60, 150), sx = o.sunX ?? W*.5, sy = hz - sr*.45;
    const hg = ctx.createRadialGradient(sx, sy, sr*.8, sx, sy, sr*2.2);
    hg.addColorStop(0, 'rgba(255,60,180,.35)'); hg.addColorStop(1, 'rgba(255,60,180,0)');
    ctx.fillStyle = hg; ctx.fillRect(sx - sr*2.2, sy - sr*2.2, sr*4.4, sr*4.4);
    ctx.save(); ctx.beginPath(); ctx.arc(sx, sy, sr, 0, 6.283); ctx.clip();
    const sg = ctx.createLinearGradient(0, sy - sr, 0, sy + sr);
    sg.addColorStop(0, '#ffe600'); sg.addColorStop(.55, '#ff8a1f'); sg.addColorStop(1, '#ff2d95');
    ctx.fillStyle = sg; ctx.fillRect(sx - sr, sy - sr, sr*2, sr*2);
    ctx.fillStyle = o.mid || '#3a0f5e';
    for (let i = 0; i < 6; i++) { const yy = sy + sr*(.05 + i*.17), hh = 2 + i*2.2; ctx.fillRect(sx - sr, yy, sr*2, hh); }
    ctx.restore();
  }
  if (o.clouds !== false) for (const c of clouds) {
    c.x += c.v*R.dt*(o.cloudSpeed || 1);
    if (c.x > 1.25) { c.x = -.35; c.y = rand(.08, .45); }
    R.cloud(c.x*W, c.y*hz, c.s);
  }
  if (o.mountains !== false) R.hill(0, hz);
  if (o.hills !== false) R.grid(hz);
};
// i = 0: neon mountains standing on the line `base`; i = 1: a strip of grid floor at the bottom
R.hill = (i, base) => {
  const {W, H} = R;
  if (i) return R.grid(base ?? H - clamp(H*.1, 50, 100), '#00e5ff');
  const b = base ?? H*.78, mh = clamp(H*.12, 50, 120);
  ctx.beginPath(); ctx.moveTo(0, b);
  mtn.forEach((v, k) => ctx.lineTo(k/16*W, b - v*mh));
  ctx.lineTo(W, b); ctx.closePath();
  ctx.fillStyle = '#1a0838'; ctx.fill();
  R.glow('#00e5ff', 10); ctx.strokeStyle = '#00e5ff'; ctx.lineWidth = 2; ctx.stroke(); R.noGlow();
};

/* ---------- drawing helpers ---------- */
R.star = (x, y, r, a = 0, pts = 5, inner = .45) => {
  ctx.beginPath();
  for (let i = 0; i < pts*2; i++) {
    const rr = i % 2 ? r*inner : r, an = a - Math.PI/2 + i*Math.PI/pts;
    ctx.lineTo(x + Math.cos(an)*rr, y + Math.sin(an)*rr);
  }
  ctx.closePath();
};
R.rr = (x, y, w, h, r) => { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); };
R.ball = (x, y, r, c) => {
  const p = R.shade(c);
  const g = ctx.createRadialGradient(x - r*.35, y - r*.4, r*.1, x, y, r*1.1);
  g.addColorStop(0, p.light); g.addColorStop(.45, c); g.addColorStop(1, p.dark);
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.beginPath(); ctx.ellipse(x - r*.38, y - r*.4, r*.18, r*.3, .7, 0, 6.283); ctx.fill();
};
R.text = (txt, x, y, size, fill = '#fff', stroke = R.INK, lw) => {
  ctx.font = '700 ' + size + 'px ' + R.FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  if (stroke) { ctx.lineWidth = lw || Math.max(4, size*.2); ctx.strokeStyle = stroke; ctx.strokeText(txt, x, y); }
  ctx.fillStyle = fill; ctx.fillText(txt, x, y);
};
R.eye = (x, y, r, lookX = 0, lookY = 0, blink = 0) => {
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(x, y, r, r*(1 - blink*.9), 0, 0, 6.283); ctx.fill();
  ctx.strokeStyle = R.INK; ctx.lineWidth = Math.max(1.5, r*.12); ctx.stroke();
  if (blink > .6) return;
  ctx.fillStyle = R.INK; ctx.beginPath(); ctx.arc(x + lookX*r*.35, y + lookY*r*.35, r*.48, 0, 6.283); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x + lookX*r*.35 - r*.16, y + lookY*r*.35 - r*.18, r*.16, 0, 6.283); ctx.fill();
};

/* ---------- sound ---------- */
let ac = null, master = null, noiseBuf = null;
let muted = R.load('mute', false);
R.audio = () => {
  if (ac) { if (ac.state === 'suspended') ac.resume().catch(() => {}); return; }
  try {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    master = ac.createGain(); master.gain.value = .6; master.connect(ac.destination);
    noiseBuf = ac.createBuffer(1, ac.sampleRate*1.5 | 0, ac.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random()*2 - 1;
  } catch (e) { ac = null; }
};
const on = () => ac && !muted;
R.tone = (f, dur = .3, o = {}) => {
  if (!on()) return;
  const t = ac.currentTime + (o.delay || 0), vol = o.vol || .2;
  const osc = ac.createOscillator(); osc.type = o.type || 'triangle';
  osc.frequency.setValueAtTime(f, t);
  if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + dur);
  const g = ac.createGain();
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + (o.attack || .015)); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  let out = g;
  if (o.lp) { const f2 = ac.createBiquadFilter(); f2.type = 'lowpass'; f2.frequency.value = o.lp; g.connect(f2); out = f2; }
  if (o.vib) {
    const l = ac.createOscillator(), lg = ac.createGain();
    l.frequency.value = o.vib; lg.gain.value = o.vibAmt || f*.15; l.connect(lg); lg.connect(osc.frequency); l.start(t); l.stop(t + dur + .05);
  }
  osc.connect(g); out.connect(master); osc.start(t); osc.stop(t + dur + .05);
};
R.tones = (fs, step = .09, vol = .2, dur = .4, type = 'triangle') => fs.forEach((f, i) => R.tone(f, dur, {delay: i*step, vol, type}));
R.noise = (dur = .15, o = {}) => {
  if (!on()) return;
  const t = ac.currentTime + (o.delay || 0);
  const n = ac.createBufferSource(); n.buffer = noiseBuf;
  const f = ac.createBiquadFilter(); f.type = o.type || 'bandpass'; f.frequency.setValueAtTime(o.f || 1500, t); f.Q.value = o.q || .8;
  if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, t + dur);
  const g = ac.createGain(); g.gain.setValueAtTime(o.vol || .8, t); g.gain.exponentialRampToValueAtTime(.001, t + dur);
  n.connect(f); f.connect(g); g.connect(master); n.start(t, rand(0, .5)); n.stop(t + dur + .05);
};
R.sfx = {
  pop: (p = 1) => { R.noise(.13, {f: 1500*p, vol: 1}); R.tone(560*p, .12, {to: 130*p, type: 'sine', vol: .4}); },
  good: () => R.tones([659, 784, 1047], .07, .2, .35),
  yay: () => R.tones([523, 659, 784, 1047], .09, .2, .45),
  boing: () => R.tone(330, .35, {to: 160, type: 'sine', vol: .3, vib: 18, vibAmt: 40}),
  oops: () => R.tones([392, 330], .12, .16, .3, 'sine'),
  click: () => R.tone(880, .06, {type: 'sine', vol: .15}),
  whoosh: () => R.noise(.35, {f: 400, to: 2500, q: 1.2, vol: .5}),
  coin: () => { R.tone(988, .08, {type: 'square', vol: .08}); R.tone(1319, .25, {type: 'square', vol: .08, delay: .07}); },
  win: () => { R.tones([523, 659, 784, 1047, 784, 1047, 1319], .12, .24, .5); setTimeout(() => R.tones([523, 659, 784, 1047], 0, .14, 1.4, 'sine'), 900); }
};

/* ---------- effects ---------- */
const parts = [], rings = [], texts = [];
R.burst = (x, y, col, n = 20, speed = 1, grav = 1.1) => {
  if (parts.length > 600) n = Math.min(n, 8);
  for (let i = 0; i < n; i++) {
    const a = rand(0, 6.283), sp = R.S*speed*rand(.35, 1);
    parts.push({x, y, vx: Math.cos(a)*sp, vy: Math.sin(a)*sp - R.S*.25, g: R.S*grav, age: 0, life: rand(.9, 1.6),
      w: rand(5, 9), h: rand(8, 13), rot: rand(0, 6), vr: rand(-9, 9), c: col && Math.random() < .45 ? col : pick(COLORS), round: Math.random() < .3});
  }
};
R.splat = (x, y, col, n = 10, r = 6) => {
  for (let i = 0; i < n; i++) {
    const a = rand(0, 6.283), sp = R.S*rand(.3, .9);
    parts.push({x, y, vx: Math.cos(a)*sp, vy: Math.sin(a)*sp - R.S*.2, g: R.S*1.6, age: 0, life: rand(.4, .8), w: rand(r*.5, r), h: 0, rot: 0, vr: 0, c: col, round: true});
  }
};
R.ring = (x, y, r, max, c = '#fff') => rings.push({x, y, r, max, age: 0, c});
R.float = (x, y, txt, o = {}) => texts.push({x, y, txt, age: 0, size: o.size || 30, c: o.c || '#fff'});
R.banner = txt => { const el = $('banner'); el.textContent = txt; el.classList.remove('go'); void el.offsetWidth; el.classList.add('go'); };
R.clearFx = () => { parts.length = rings.length = texts.length = 0; };
function drawFx(dt) {
  for (let i = rings.length - 1; i >= 0; i--) {
    const r = rings[i]; r.age += dt;
    const k = r.age/.35; if (k >= 1) { rings.splice(i, 1); continue; }
    ctx.strokeStyle = r.c; ctx.globalAlpha = 1 - k; ctx.lineWidth = 4*(1 - k) + 1;
    ctx.beginPath(); ctx.arc(r.x, r.y, r.r + (r.max - r.r)*(1 - (1 - k)**3), 0, 6.283); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i]; p.age += dt;
    if (p.age > p.life || p.y > R.H + 30) { parts.splice(i, 1); continue; }
    p.vx *= .975; p.vy = p.vy*.975 + p.g*dt;
    p.x += p.vx*dt + Math.sin(p.age*7 + p.rot)*.6; p.y += p.vy*dt; p.rot += p.vr*dt;
    ctx.globalAlpha = clamp((p.life - p.age)/.3, 0, 1);
    ctx.fillStyle = p.c;
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
    if (p.round) { ctx.beginPath(); ctx.arc(0, 0, p.w*.55, 0, 6.283); ctx.fill(); }
    else { ctx.scale(1, Math.cos(p.age*9 + p.rot)); ctx.fillRect(-p.w/2, -p.h/2, p.w, p.h); }
    ctx.restore();
  }
  ctx.globalAlpha = 1;
  for (let i = texts.length - 1; i >= 0; i--) {
    const t = texts[i]; t.age += dt;
    if (t.age > 1) { texts.splice(i, 1); continue; }
    ctx.globalAlpha = clamp((1 - t.age)/.3, 0, 1);
    R.text(t.txt, t.x, t.y - t.age*60, t.size*(t.age < .12 ? .6 + t.age/.12*.4 : 1), t.c);
  }
  ctx.globalAlpha = 1;
}

/* ---------- hud ---------- */
R.hud = (main, small = '', frac = null) => {
  $('hud').hidden = false;
  $('num').firstChild.nodeValue = main;
  $('goal').textContent = small;
  $('barw').hidden = frac == null;
  if (frac != null) $('bar').style.width = clamp(frac, 0, 1)*100 + '%';
};
R.hideHud = () => { $('hud').hidden = true; };
const progKey = () => G.key + '-prog-' + R.lv;
const showCount = () => R.hud(fmt(R.count), ' / ' + fmt(R.goal), R.count/R.goal);

/* Adds to the score; handles saving, halfway banner and the win. */
R.add = (n = 1) => {
  if (R.state !== 'play') return;
  const before = R.count;
  R.count = clamp(R.count + n, 0, R.goal);
  R.save(progKey(), R.count >= R.goal ? 0 : R.count);
  showCount();
  if (R.count >= R.goal) return R.win();
  if (before < R.goal/2 && R.count >= R.goal/2) { R.banner('Halfway!'); R.sfx.yay(); }
  else if (R.goal >= 8 && before < R.goal - 2 && R.count >= R.goal - 2) R.banner('Almost there!');
};

/* ---------- flow ---------- */
let fw = 0;
R.win = (txt) => {
  if (R.state !== 'play') return;
  R.state = 'won'; fw = 0;
  R.save(progKey(), 0);
  R.save(G.key + '-won-' + R.lv, true);
  R.banner(G.winBanner || 'Hooray!');
  R.sfx.win();
  $('endtxt').textContent = txt || (G.winText ? G.winText(R.lv) : 'Amazing job!');
  $('pickagain').textContent = G.levels ? 'Pick another level' : 'Back to the arcade';
  if (G.onWin) G.onWin();
  setTimeout(() => { if (R.state === 'won') { $('end').hidden = false; $('again').focus(); } }, 2200);
};
R.exit = () => {
  try { if (window.parent !== window) { window.parent.postMessage({arcade: 'home'}, '*'); return; } } catch (e) {}
  location.href = '../index.html';
};
R.menu = () => {
  R.state = 'menu'; R.hideHud();
  $('end').hidden = true; $('start').hidden = false;
  $('home').innerHTML = BACK; $('home').setAttribute('aria-label', 'Back to the arcade');
  if (G.onMenu) G.onMenu();
  if (G.levels) {
    let any = false;
    $('levels').innerHTML = LV.map((l, i) => {
      const p = G.goal ? R.load(G.key + '-prog-' + i, 0) : 0;
      if (p) any = true;
      const tag = p ? fmt(p) + ' of ' + fmt(G.goal(i)) : G.levels[i];
      return '<button data-i="' + i + '" style="--c:' + l.c + '"><b>' + l.name + '</b><span>' + tag + '</span></button>';
    }).join('');
    $('reset').hidden = !any;
  }
};
R.start = (lv, fresh) => {
  R.audio();
  R.lv = lv;
  R.state = 'play';
  $('start').hidden = true; $('end').hidden = true;
  $('home').innerHTML = HOUSE; $('home').setAttribute('aria-label', G.levels ? 'Pick a level' : 'Menu');
  if (G.goal) {
    R.goal = G.goal(lv);
    R.count = fresh ? 0 : clamp(R.load(progKey(), 0), 0, R.goal - 1);
    showCount();
  } else R.hideHud();
  G.start(lv, fresh);
};

R.game = def => {
  G = def;
  document.title = def.title;
  $('ttl').textContent = def.title;
  $('sub').textContent = def.sub;
  $('art').innerHTML = def.art || '';
  $('levels').hidden = !def.levels;
  $('play').hidden = !!def.levels;
  $('levels').onclick = e => { const b = e.target.closest('button'); if (b) R.start(+b.dataset.i, false); };
  $('play').onclick = () => R.start(0, false);
  $('reset').onclick = () => { for (let i = 0; i < 3; i++) R.save(def.key + '-prog-' + i, 0); R.sfx.click(); R.menu(); };
  $('toarc').onclick = R.exit;
  $('again').onclick = () => R.start(R.lv, true);
  $('pickagain').onclick = () => G.levels ? R.menu() : R.exit();
  $('home').onclick = () => { R.sfx.click(); R.state === 'play' ? R.menu() : R.exit(); };
  if (G.resize) G.resize();
  R.menu();
  if (G.init) G.init();
  requestAnimationFrame(loop);
};

const sndIcon = () => {
  $('snd').innerHTML = muted
    ? '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><path d="M17 9l5 6M22 9l-5 6"/></svg>'
    : '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/></svg>';
  $('snd').setAttribute('aria-label', muted ? 'Sound off' : 'Sound on');
};
$('snd').onclick = () => { muted = !muted; R.audio(); sndIcon(); R.save('mute', muted); };
sndIcon();

/* ---------- input ---------- */
R.down = false;
cv.addEventListener('pointerdown', e => {
  e.preventDefault(); R.audio();
  try { cv.setPointerCapture(e.pointerId); } catch (er) {}
  R.down = true; R.px = e.clientX; R.py = e.clientY;
  if (R.state === 'play' && G.down) G.down(e.clientX, e.clientY, e);
});
cv.addEventListener('pointermove', e => {
  R.px = e.clientX; R.py = e.clientY;
  if (R.state === 'play' && G.move) G.move(e.clientX, e.clientY, e);
});
const up = e => { R.down = false; if (R.state === 'play' && G.up) G.up(e.clientX, e.clientY, e); };
cv.addEventListener('pointerup', up);
cv.addEventListener('pointercancel', up);
addEventListener('keydown', e => { if (R.state === 'play' && G.key_ && G.key_(e)) e.preventDefault(); });
addEventListener('keyup', e => { if (R.state === 'play' && G.keyup) G.keyup(e); });

/* ---------- loop ---------- */
let last = performance.now();
function loop(now) {
  const dt = R.dt = Math.min(.05, (now - last)/1000); last = now;
  R.time += dt;
  ctx.setTransform(cv.width/R.W, 0, 0, cv.height/R.H, 0, 0);
  G.frame(dt, R.time);
  if (R.state === 'won') {
    fw -= dt;
    if (fw <= 0) {
      fw = $('end').hidden ? .25 : .7;
      const x = rand(R.W*.12, R.W*.88), y = rand(R.H*.12, R.H*.45);
      R.burst(x, y, pick(COLORS), 40, 1.5, .6); R.ring(x, y, 10, R.S*.18);
      if ($('end').hidden) R.sfx.pop(rand(.6, .9));
    }
  }
  drawFx(dt);
  requestAnimationFrame(loop);
}
document.addEventListener('visibilitychange', () => { last = performance.now(); });
})();
