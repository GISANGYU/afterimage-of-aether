// 그림이 고운 가루로 부서져 흩날리며 사라지는 칸.
// 부서지는 앞끝은 스크롤을 따라가고, 떨어져 나온 가루는 스크롤을 멈춰도 바람에 날려 간다. 위로 올리면 되돌아온다.
// <div class="vanish" data-full="있음" data-line="선" data-area="범위" data-box="x0,y0,x1,y1" data-grain="가루" data-from="x,y" data-stretch="가로,세로" data-end="0.3" data-wind="0.3,-0.16"><img src="없음"></div>
// 스크립트가 없거나 '움직임 줄이기'면 사라진 뒤의 그림과 선이 보인다.
(() => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const cl = v => Math.max(0, Math.min(1, v)), sm = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); };
  let seed = 11; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const G = Float32Array.from({ length: 4096 }, rnd), g = (a, b) => G[(b & 63) * 64 + (a & 63)];
  const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = sm(0, 1, x - i), v = sm(0, 1, y - j); return (g(i, j) * (1 - u) + g(i + 1, j) * u) * (1 - v) + (g(i, j + 1) * (1 - u) + g(i + 1, j + 1) * u) * v; };
  const mk = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
  const nums = s => s.split(',').map(Number);
  const load = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
  const start = async box => {
    const d = box.dataset, [f, l] = await Promise.all([load(d.full), load(d.line)]);
    const cw = Math.min(800, f.naturalWidth), ch = Math.round(cw * f.naturalHeight / f.naturalWidth), W = Math.round(cw / 2.5), H = Math.round(ch / 2.5), asp = ch / cw;
    const [x0, y0, x1, y1] = nums(d.box), [ox, oy] = nums(d.from), [sx, sy] = nums(d.stretch || '1,1'), [wx, wy] = nums(d.wind || '.46,-.3'), end = +(d.end || .3);
    const bw = x1 - x0, bh = (y1 - y0) * asp, size = Math.max(bw * sx, bh * sy);
    const at = (u, v) => Math.hypot((u - ox) * sx, (v - oy) * asp * sy) + (noise(u * 8 + 3, v * asp * 8) * .5 + noise(u * 22, v * asp * 22 + 7) * .32 + noise(u * 70, v * asp * 70) * .18) * .42 * size;
    // 자리마다 부서지는 때. 앞끝 가까이에서 알갱이처럼 듬성듬성 뜯겨 나간다
    const map = new Float32Array(W * H).fill(9); let lo = 99, hi = -99;
    const X0 = Math.max(0, Math.floor(x0 * W) - 2), X1 = Math.min(W, Math.ceil(x1 * W) + 2), Y0 = Math.max(0, Math.floor(y0 * H) - 2), Y1 = Math.min(H, Math.ceil(y1 * H) + 2);
    for (let y = Y0; y < Y1; y++) for (let x = X0; x < X1; x++) { const k = map[y * W + x] = at((x + .5) / W, (y + .5) / H); lo = Math.min(lo, k); hi = Math.max(hi, k); }
    for (let y = Y0; y < Y1; y++) for (let x = X0; x < X1; x++) { const i = y * W + x, r = rnd(); map[i] = (map[i] - lo) / (hi - lo) + (r * r) * .13; }
    // 가루: 그림에서 뽑은 색 그대로. 한 자리에서 세 알씩
    const bin = atob(d.grain), n = bin.length / 5, N = n * 3, px = new Float32Array(N), py = new Float32Array(N), pk = new Float32Array(N), pc = new Uint32Array(N), ps = new Float32Array(N), pa = new Float32Array(N), pw = new Float32Array(N), born = new Float64Array(N);
    for (let i = 0; i < n; i++) {
      const b = j => bin.charCodeAt(i * 5 + j), x = (b(0) << 4 | b(1) >> 4) / 4095, y = ((b(1) & 15) << 8 | b(2)) / 4095, c = b(3) << 8 | b(4), R = (c >> 11) << 3 | 4, Gr = (c >> 5 & 63) << 2 | 2, B = (c & 31) << 3 | 4;
      for (let q = 0; q < 3; q++) {
        const o = i * 3 + q, u = x + (rnd() - .5) * .008, v = y + (rnd() - .5) * .008 / asp, s = .95 + rnd() * .4;
        px[o] = u * cw; py[o] = v * ch; pk[o] = (at(u, v) - lo) / (hi - lo) + rnd() * .1; ps[o] = .55 + rnd() * .9; pa[o] = rnd() * 2 - 1;
        pc[o] = Math.min(255, B * s) << 16 | Math.min(255, Gr * s) << 8 | Math.min(255, R * s);
      }
    }
    const cv = mk(cw, ch), c = cv.getContext('2d'), t1 = mk(cw, ch), c1 = t1.getContext('2d'), base = mk(cw, ch), bx = base.getContext('2d');
    const RW = X1 - X0, RH = Y1 - Y0, keep = mk(RW, RH), kx = keep.getContext('2d'), ki = kx.createImageData(RW, RH), LW = Math.round(cw / 5), LH = Math.round(ch / 5), lit = mk(LW, LH), lx = lit.getContext('2d'), li = lx.createImageData(LW, LH);
    // 가루는 이 네모 안에서만 그린다
    const mg = .34 * Math.max(bw, .4), DX = Math.max(0, Math.floor((x0 - (wx < 0 ? mg * 1.4 : .06)) * cw)), DY = Math.max(0, Math.floor(y0 * ch - (wy < 0 ? mg : .06) * cw)), DW = Math.min(cw, Math.ceil((x1 + (wx > 0 ? mg * 1.4 : .06)) * cw)) - DX, DH = Math.min(ch, Math.ceil(y1 * ch + (wy > 0 ? mg : .08) * cw)) - DY;
    const dust = mk(DW, DH), dx = dust.getContext('2d'), di = dx.createImageData(DW, DH), dp = new Uint32Array(di.data.buffer);
    const kp = new Uint32Array(ki.data.buffer), lp = new Uint32Array(li.data.buffer), lk = new Float32Array(LW * LH), ln = new Float32Array(LW * LH), say = box.parentElement.querySelector('.after-vanish');
    for (let y = 0; y < LH; y++) for (let x = 0, i = y * LW; x < LW; x++, i++) { const u = (x + .5) / LW, v = (y + .5) / LH; lk[i] = (at(u, v) - lo) / (hi - lo); ln[i] = noise(u * 46, v * asp * 46); }
    for (let i = 0; i < N; i++) pw[i] = (noise(px[i] / cw * 6, py[i] / cw * 6) - .5) * 5;
    cv.setAttribute('aria-hidden', 'true');
    const LIFE = 2700; let t = -1, e = -1, running = false, first = true;
    const front = () => {
      e = t * 1.5 - .05;
      for (let y = 0, o = 0; y < RH; y++) for (let x = 0, i = (y + Y0) * W + X0; x < RW; x++, i++, o++) { const k = e - map[i]; kp[o] = k < 0 ? 0xff000000 : k < .02 ? (255 * (1 - k / .02)) << 24 : 0; }
      // 선은 부서진 자리에 실금처럼 드러났다가 군데군데 끊긴다
      for (let i = 0; i < lp.length; i++) { const k = e - lk[i], old = sm(.1, .45, k); lp[i] = k < -.03 ? 0 : (255 * sm(-.03, .04, k) * (1 - (1 - end) * old) * (ln[i] < old * .5 ? .18 : 1)) << 24; }
      kx.putImageData(ki, 0, 0); lx.putImageData(li, 0, 0);
      bx.clearRect(0, 0, cw, ch);
      const mask = (img, m, smooth, ...r) => { c1.globalCompositeOperation = 'copy'; c1.imageSmoothingEnabled = smooth; c1.drawImage(m, ...r); c1.globalCompositeOperation = 'source-in'; c1.drawImage(img, 0, 0, cw, ch); bx.drawImage(t1, 0, 0); };
      if (e > -.03) mask(l, lit, true, 0, 0, cw, ch);
      if (e < 1.15) mask(f, keep, false, X0 / W * cw, Y0 / H * ch, RW / W * cw, RH / H * ch);
      if (say) say.style.opacity = sm(.6, .78, t);
      box.dataset.t = t.toFixed(3);
    };
    const paint = now => {
      c.globalCompositeOperation = 'copy'; c.drawImage(base, 0, 0); c.globalCompositeOperation = 'source-over';
      dp.fill(0); let alive = 0;
      for (let i = 0; i < N; i++) {
        if (e < pk[i]) { born[i] = 0; continue; }
        if (!born[i]) born[i] = first ? 1 : now + ps[i] * 140;
        const q = (now - born[i]) / (LIFE * ps[i]); if (q >= 1) continue; alive++; if (q < 0) continue;
        const w = q * q * (1.7 - .7 * q), sw = Math.sin(pw[i] + q * 4 + ps[i]) - Math.sin(pw[i] + ps[i]);   // 스르르 떨어지다가 바람에 실린다
        const X = (px[i] - DX + (wx * w * (.35 + ps[i] * .75) + sw * .022 + pa[i] * .02 * q) * cw) | 0, Y = (py[i] - DY + (wy * w * (.3 + ps[i] * .8) + .06 * q * (1 - q) + sw * .014 - pa[i] * .012 * q) * cw) | 0;
        if (X < 0 || Y < 0 || X >= DW - 1 || Y >= DH - 1) continue;
        const v = ((245 * Math.min(1, (1 - q) * 2.2)) << 24 | pc[i]) >>> 0, o = Y * DW + X; dp[o] = v;
        if (q < .8 || i % 3 === 0) { dp[o + 1] = v; if (q < .5) { dp[o + DW] = v; dp[o + DW + 1] = v; } }
      }
      first = false;
      if (alive) { dx.putImageData(di, 0, 0); c.drawImage(dust, DX, DY); }
      return alive;
    };
    const cy = (y0 + y1) / 2, span = y1 - y0;
    const goal = () => { const r = box.getBoundingClientRect(), v = innerHeight, m = r.top + r.height * cy; return cl((v * (d.at || .66) - m) / (v * .42 + r.height * span * .25)); };
    const step = now => {
      const z = goal() - t, move = Math.abs(z) > .0015; if (move) { t += z * .12; front(); }
      const alive = paint(now); if (move || alive) requestAnimationFrame(step); else running = false;
    };
    const kick = () => { const r = box.getBoundingClientRect(); if (!running && r.bottom > -innerHeight && r.top < innerHeight * 1.5 && Math.abs(goal() - t) > .0015) { running = true; requestAnimationFrame(step); } };
    t = goal(); front(); paint(performance.now() + 1e5); box.append(cv); box.classList.add('ready');
    addEventListener('scroll', kick, { passive: true }); addEventListener('resize', kick);
  };
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { io.unobserve(e.target); start(e.target).catch(() => {}); } }), { rootMargin: '1800px 0px' });
  document.querySelectorAll('.vanish').forEach(b => io.observe(b));
})();
