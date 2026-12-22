/* Shared by the two-sided board games (Tic-Tac-Toe, Connect Four): the robot's brain,
   turns, rounds, avatars and "Play a friend". Load after common.js.
   A board is a flat array of null / 0 / 1. Side 0 is Calvin, side 1 is the robot or a friend. */
(() => {
const {ctx, pick, clamp, $} = R;
const D = window.Duel = {};
const FRIEND = 3;  // passed to R.start in place of a level

/* ---------- rules and robot ---------- */
D.lineOf = (b, lines) => lines.find(l => b[l[0]] != null && l.every(i => b[i] === b[l[0]]));

// How good the board looks for `me`: counts lines the other side hasn't blocked.
function judge(b, lines, me) {
  let s = 0;
  for (const l of lines) {
    let a = 0, o = 0;
    for (const i of l) { if (b[i] === me) a++; else if (b[i] != null) o++; }
    if (a && !o) s += a*a*a; else if (o && !a) s -= o*o*o;
  }
  return s;
}
function search(g, b, me, depth, lo, hi) {
  if (D.lineOf(b, g.lines)) return -10000 - depth;  // the side that just moved won
  const ms = g.moves(b);
  if (!ms.length) return 0;
  if (!depth) return judge(b, g.lines, me);
  for (const m of ms) {
    b[m] = me;
    const v = -search(g, b, 1 - me, depth - 1, -hi, -lo);
    b[m] = null;
    if (v > lo) lo = v;
    if (lo >= hi) break;
  }
  return lo;
}
/* skill: win / block = chance of spotting a finishing move, depth = moves looked ahead,
   slip = chance of just playing anywhere. Even Hard slips, so it can always be beaten. */
D.robotMove = (g, b, me, skill) => {
  const ms = g.moves(b);
  const finish = p => ms.find(m => { b[m] = p; const w = D.lineOf(b, g.lines); b[m] = null; return w; });
  const win = finish(me), block = finish(1 - me);
  if (win != null && Math.random() < skill.win) return win;
  if (block != null && Math.random() < skill.block) return block;
  if (!skill.depth || Math.random() < skill.slip) return pick(ms);
  let best = -Infinity, out = [];
  for (const m of ms) {
    b[m] = me;
    const v = -search(g, b, 1 - me, skill.depth - 1, -Infinity, Infinity);
    b[m] = null;
    if (v > best) { best = v; out = [m]; } else if (v === best) out.push(m);
  }
  return pick(out);
};

/* ---------- avatars ---------- */
const face = new Image(); face.src = '../assets/calvin-face.png';
function robot(x, y, r, c, mood, t) {
  const by = y + (mood === 'happy' ? -Math.abs(Math.sin(t*8))*r*.2 : 0), w = r*1.5, h = r*1.2;
  ctx.lineWidth = Math.max(2, r*.07); ctx.strokeStyle = c;
  ctx.beginPath(); ctx.moveTo(x, by - h/2); ctx.lineTo(x, by - h*.82); ctx.stroke();
  ctx.fillStyle = mood === 'think' && Math.sin(t*14) > 0 ? '#ffe600' : c;
  ctx.beginPath(); ctx.arc(x, by - h*.88, r*.13, 0, 6.283); ctx.fill();
  ctx.fillStyle = '#8f9bc9'; R.rr(x - w*.6, by - h*.2, w*1.2, h*.4, r*.1); ctx.fill();
  ctx.fillStyle = '#cdd6f7'; R.rr(x - w/2, by - h/2, w, h, r*.28); ctx.fill(); ctx.stroke();
  ctx.fillStyle = R.INK; R.rr(x - w*.4, by - h*.36, w*.8, h*.72, r*.18); ctx.fill();
  const look = mood === 'think' ? Math.sin(t*3)*r*.08 : 0;
  ctx.strokeStyle = ctx.fillStyle = c; ctx.lineCap = 'round'; ctx.lineWidth = r*.09;
  for (const s of [-1, 1]) {
    const ex = x + s*r*.28 + look, ey = by - r*.1;
    ctx.beginPath();
    if (mood === 'happy') { ctx.arc(ex, ey + r*.05, r*.12, Math.PI, 0); ctx.stroke(); }
    else { ctx.arc(ex, ey, r*.11, 0, 6.283); ctx.fill(); }
  }
  ctx.beginPath();
  if (mood === 'sad') ctx.arc(x, by + r*.36, r*.18, Math.PI*1.15, Math.PI*1.85);
  else ctx.arc(x, by + r*.1, r*.2, Math.PI*.15, Math.PI*.85);
  ctx.stroke();
}
function pal(x, y, r, c, mood, t) {
  const by = y + (mood === 'happy' ? -Math.abs(Math.sin(t*8))*r*.2 : 0);
  R.ball(x, by, r*.72, c);
  R.eye(x - r*.26, by - r*.1, r*.19); R.eye(x + r*.26, by - r*.1, r*.19);
  ctx.strokeStyle = R.INK; ctx.lineWidth = r*.08; ctx.lineCap = 'round'; ctx.beginPath();
  if (mood === 'sad') ctx.arc(x, by + r*.5, r*.2, Math.PI*1.15, Math.PI*1.85);
  else ctx.arc(x, by + r*.18, r*.26, Math.PI*.12, Math.PI*.88);
  ctx.stroke();
}
function calvin(x, y, r, mood, t) {
  if (!face.naturalWidth) return;
  const h = r*1.9, w = h*face.naturalWidth/face.naturalHeight;
  ctx.save();
  ctx.translate(x, y + h*.45 - (mood === 'happy' ? Math.abs(Math.sin(t*8))*r*.25 : 0));
  ctx.rotate(Math.sin(t*(mood === 'think' ? 3 : 1.6))*.07);
  ctx.drawImage(face, -w/2, -h*.95, w, h);
  ctx.restore();
}

/* ---------- the game ----------
   def: key, title, sub, art, winText, levels, wins (rounds needed per level), skills (robot per level),
        lines, moves(board), size (number of cells), colors [side0, side1],
        cell(x, y) -> move or null, draw(S, box, dt), piece(side, x, y, r), placed(move, side) */
D.game = def => {
  const S = {b: [], turn: 0, over: null, line: null, wait: 0, cheer: 0, rounds: 0, score: [0, 0], friend: false};
  let box = {x: 0, y: 0, s: 100}, spots = [], ar = 40;

  function layout() {
    const {W, H} = R, top = 96;
    if (W > H) {
      const s = Math.min(H - top - 16, W*.58);
      box = {x: W/2 - s/2, y: top + (H - top - 16 - s)/2, s};
      const side = box.x; ar = clamp(side*.3, 26, 80);
      spots = [[side/2, H*.5], [W - side/2, H*.5]];
    } else {
      ar = clamp(Math.min(W*.13, H*.07), 30, 80);
      const row = ar*2 + 44, s = Math.min(W - 24, H - top - row - 20), gap = Math.max(0, H - top - row - s - 20);
      const y = top + gap*.35;
      box = {x: W/2 - s/2, y: y + row, s};
      const dx = Math.min(W*.27, s*.32);
      spots = [[W/2 - dx, y + ar], [W/2 + dx, y + ar]];
    }
    S.box = box;
  }
  function hud() {
    if (S.friend) R.hud(S.score[0] + ' - ' + S.score[1]);
    else R.hud('Wins ' + R.count, ' of ' + R.goal, R.count/R.goal);
  }
  function round() {
    S.b = Array(def.size).fill(null); S.over = S.line = null; S.cheer = 0;
    // take turns going first, except on Easy where Calvin always does
    S.turn = !S.friend && R.lv === 0 ? 0 : S.rounds % 2;
    S.wait = S.turn && !S.friend ? 1.1 : 0;
    if (def.reset) def.reset();
    hud();
  }
  function play(m) {
    const side = S.turn;
    S.b[m] = side;
    def.placed(m, side);
    S.line = D.lineOf(S.b, def.lines);
    if (S.line) finish(side);
    else if (!def.moves(S.b).length) finish(-1);
    else { S.turn = 1 - side; S.wait = S.turn && !S.friend ? R.rand(.8, 1.3) : 0; }
  }
  function finish(who) {
    S.over = who; S.rounds++; S.wait = 2.6;
    if (who >= 0) S.score[who]++;
    S.cheer = .55;  // let the last piece land first
  }
  function cheer() {
    const who = S.over;
    if (who < 0) { R.sfx.boing(); R.banner("It's a tie!"); return; }
    if (S.friend || who === 0) for (const i of S.line) { const [x, y] = def.center(i); R.burst(x, y, def.colors[who], 12, .8, .7); }
    if (S.friend) { R.sfx.yay(); R.banner(who ? 'Friend wins!' : 'Calvin wins!'); hud(); }
    else if (who === 0) {
      R.sfx.yay(); R.add(1); hud();
      if (R.state === 'play') R.banner(pick(['You got it!', 'Nice one!', 'You win!']));
    } else { R.sfx.oops(); R.banner(pick(['Robot got it!', 'Beep boop! My point!'])); }
  }
  const myTurn = () => S.over == null && (S.friend || S.turn === 0) && S.wait <= 0;
  const tryMove = m => { if (m != null && def.moves(S.b).includes(m)) play(m); else R.sfx.boing(); };

  R.game({
    key: def.key, title: def.title, sub: def.sub, art: def.art, winText: def.winText, levels: def.levels,
    goal: lv => def.wins[lv] || 1,
    resize: layout,
    start(lv) {
      S.friend = lv === FRIEND; S.score = [0, 0]; S.rounds = 0;
      layout(); round();
      R.banner(S.friend ? 'Calvin goes first!' : 'Your turn!');
    },
    down(x, y) { if (myTurn()) { const m = def.cell(x, y, S); if (m !== undefined) tryMove(m); } },
    key_(e) {
      const n = +e.key; if (!n || e.repeat || !myTurn()) return false;
      const m = def.keyCell(n, S); if (m !== undefined) tryMove(m);
      return true;
    },
    frame(dt, t) {
      R.sky({sun: false});
      const live = R.state !== 'menu';
      if (!live) return;
      if (S.cheer > 0 && (S.cheer -= dt) <= 0) cheer();
      if (R.state === 'play' && S.wait > 0 && (S.wait -= dt) <= 0) {
        if (S.over != null) round();
        else play(D.robotMove(def, S.b, 1, def.skills[R.lv]));
      }
      const shown = S.over != null && !(S.cheer > 0);
      spots.forEach(([x, y], i) => {
        const c = def.colors[i], on = S.over == null && S.turn === i;
        const mood = shown && S.over >= 0 ? (S.over === i ? 'happy' : 'sad') : on ? 'think' : '';
        ctx.fillStyle = 'rgba(11,6,36,.8)'; ctx.beginPath(); ctx.arc(x, y, ar, 0, 6.283); ctx.fill();
        if (on) R.glow(c, 22);
        ctx.strokeStyle = c; ctx.globalAlpha = on || mood === 'happy' ? 1 : .4; ctx.lineWidth = on ? 5 : 3; ctx.stroke();
        R.noGlow(); ctx.globalAlpha = 1;
        if (i === 0) calvin(x, y, ar*.86, mood, t);
        else (S.friend ? pal : robot)(x, y + ar*.08, ar*.78, c, mood, t);
        const fs = clamp(ar*.42, 15, 26);
        R.text(i === 0 ? 'Calvin' : S.friend ? 'Friend' : 'Robot', x + fs*.6, y + ar + fs*.95, fs);
        def.piece(i, x - fs*1.75, y + ar + fs*.92, fs*.5);
      });
      def.draw(S, dt, t, myTurn());
    }
  });

  const b = document.createElement('button');
  b.className = 'btn'; b.id = 'friend'; b.textContent = 'Play a friend';
  b.style.cssText = 'font-size:20px;min-height:56px;padding:8px 24px;margin-top:14px';
  b.onclick = () => R.start(FRIEND, true);
  $('levels').after(b);
};
})();
