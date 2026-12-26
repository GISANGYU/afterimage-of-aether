// 금색 실로 풀려 사라지는 칸. 스크롤한 만큼 진행하고 위로 올리면 되돌아온다.
// <div class="vanish" data-full="있음" data-line="선" data-area="범위" data-box="x0,y0,x1,y1" data-dust="x,y x,y …" data-from="x,y" data-stretch="가로,세로" data-end="0.35"><img src="없음"></div>
// data-from: 풀리기 시작하는 자리. data-stretch: 0이면 그 방향은 무시(계단처럼 한쪽으로만 번질 때). data-end: 끝에 남는 선의 밝기.
// 스크립트가 없거나 '움직임 줄이기'면 사라진 뒤의 그림과 선이 보인다.
(() => {
  const W = 96, still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const cl = v => Math.max(0, Math.min(1, v)), sm = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); };
  let seed = 11; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const G = Float32Array.from({ length: 4096 }, rnd), g = (a, b) => G[(b & 63) * 64 + (a & 63)];
  const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = sm(0, 1, x - i), v = sm(0, 1, y - j); return (g(i, j) * (1 - u) + g(i + 1, j) * u) * (1 - v) + (g(i, j + 1) * (1 - u) + g(i + 1, j + 1) * u) * v; };
  const mk = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
  const nums = s => s.split(',').map(Number);
  const load = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
  const start = async box => {
    const d = box.dataset, [f, l, a] = await Promise.all([load(d.full), load(d.line), load(d.area)]);
    const cw = Math.min(900, f.naturalWidth), ch = Math.round(cw * f.naturalHeight / f.naturalWidth), H = Math.round(W * ch / cw);
    const [x0, y0, x1, y1] = nums(d.box), [ox, oy] = nums(d.from), [sx, sy] = nums(d.stretch || '1,1'), end = +(d.end || .35), asp = ch / cw;
    const map = new Float32Array(W * H); let lo = 99, hi = -99;
    const at = (u, v) => Math.hypot((u - ox) * sx, (v - oy) * asp * sy) + (noise(u * 9 + 3, v * asp * 9) * .6 + noise(u * 24, v * asp * 24 + 7) * .4) * .3 * Math.max((x1 - x0) * sx, (y1 - y0) * asp * sy);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const u = (x + .5) / W, v = (y + .5) / H, k = map[y * W + x] = at(u, v); if (u >= x0 && u <= x1 && v >= y0 && v <= y1) { lo = Math.min(lo, k); hi = Math.max(hi, k); } }
    for (let i = 0; i < map.length; i++) map[i] = (map[i] - lo) / (hi - lo);
    const dust = (d.dust || '').split(' ').filter(Boolean).map(s => { const [x, y] = nums(s); return { x, y, k: (at(x, y) - lo) / (hi - lo), r: .8 + rnd() * 2, dx: (rnd() - .35) * .14, dy: -.05 - rnd() * .16, w: rnd() * 6 }; });
    const cv = mk(cw, ch), c = cv.getContext('2d'), t1 = mk(cw, ch), c1 = t1.getContext('2d');
    const layer = () => { const m = mk(W, H), x = m.getContext('2d'); return { m, x, i: x.createImageData(W, H) }; }, keep = layer(), rim = layer(), lit = layer();
    cv.setAttribute('aria-hidden', 'true'); c.imageSmoothingQuality = c1.imageSmoothingQuality = 'high';
    const masked = (img, m) => { c1.globalCompositeOperation = 'source-over'; c1.clearRect(0, 0, cw, ch); c1.drawImage(m, 0, 0, cw, ch); c1.globalCompositeOperation = 'source-in'; c1.drawImage(img, 0, 0, cw, ch); };
    const say = box.parentElement.querySelector('.after-vanish');
    let t = -1, running = false;
    const paint = () => {
      const e = t * 1.55 - .08;                      // 앞끝이 다 지나간 뒤 선이 천천히 식는다
      for (let i = 0; i < map.length; i++) {
        const k = e - map[i], o = i * 4;
        keep.i.data[o + 3] = 255 * (1 - sm(.02, .09, k));
        rim.i.data[o] = 255; rim.i.data[o + 1] = 190; rim.i.data[o + 2] = 80; rim.i.data[o + 3] = 235 * Math.exp(-(((k - .045) / .04) ** 2));
        lit.i.data[o + 3] = 255 * sm(-.07, .03, k) * (end + (1 - end) * (1 - sm(.12, .5, k)));
      }
      for (const p of [keep, rim, lit]) p.x.putImageData(p.i, 0, 0);
      c.globalCompositeOperation = 'source-over'; c.clearRect(0, 0, cw, ch);
      masked(f, keep.m); c.drawImage(t1, 0, 0);
      masked(a, rim.m); c1.globalCompositeOperation = 'source-in'; c1.fillStyle = '#ffc45c'; c1.fillRect(0, 0, cw, ch);
      c.globalCompositeOperation = 'lighter'; c.globalAlpha = .8; c.drawImage(t1, 0, 0); c.globalAlpha = 1;
      masked(l, lit.m); c.globalCompositeOperation = 'source-over'; c.drawImage(t1, 0, 0);
      if (e < 1.5) { c.globalCompositeOperation = 'lighter'; c.filter = 'none'; }
      for (const p of dust) {                        // 풀려 날리는 금가루
        const q = (e - p.k) / .42; if (q <= 0 || q >= 1) continue;
        const X = (p.x + p.dx * q + Math.sin(q * 5 + p.w) * .008) * cw, Y = (p.y * asp + p.dy * q) * cw, al = Math.sin(Math.PI * Math.sqrt(q)), R = p.r * cw / 420;
        c.fillStyle = `rgba(255,205,110,${.22 * al})`; c.beginPath(); c.arc(X, Y, R * 3, 0, 7); c.fill();
        c.fillStyle = `rgba(255,236,180,${.95 * al})`; c.beginPath(); c.arc(X, Y, R, 0, 7); c.fill();
      }
      if (say) say.style.opacity = sm(.62, .8, t);
      box.dataset.t = t.toFixed(3);
    };
    const cy = (y0 + y1) / 2, span = y1 - y0;
    const goal = () => { if (still) return 1; const r = box.getBoundingClientRect(), v = innerHeight, m = r.top + r.height * cy; return cl((v * .66 - m) / (v * .42 + r.height * span * .25)); };
    const step = () => { const q = goal(), z = q - t; if (Math.abs(z) < .0015) { if (t !== q) { t = q; paint(); } running = false; return; } t += z * .15; paint(); requestAnimationFrame(step); };
    const kick = () => { const r = box.getBoundingClientRect(); if (!running && r.bottom > -innerHeight && r.top < innerHeight * 2) { running = true; requestAnimationFrame(step); } };
    t = goal(); paint(); box.append(cv); box.classList.add('ready');
    addEventListener('scroll', kick, { passive: true }); addEventListener('resize', kick);
  };
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { io.unobserve(e.target); start(e.target).catch(() => {}); } }), { rootMargin: '1800px 0px' });
  document.querySelectorAll('.vanish').forEach(b => io.observe(b));
})();
