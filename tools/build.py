"""새판 폴더의 웹툰을 깃허브용으로 줄여 옮긴다. 실행: python -X utf8 tools/build.py [화 번호 ...]"""
import re, sys, shutil, pathlib, hashlib
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = ROOT.parent / '스토리보드/에테르의잔상_웹툰/새판'
# 번호: (원본 화면, 제목, 표지로 쓸 그림, 표지에서 보여 줄 세로 위치)
EPS = {
    1: ('01_저녁종/index_v2.html', '저녁종', 'C42', '45%'),
    2: ('02_이따가/index.html', '이따가', 'C24', '60%'),
    3: ('03_약속/index.html', '약속', 'C33', '35%'),
    4: ('04_하얀사람/index_v2.html', '하얀 사람', 'C19', '25%'),
    5: ('05_열한칸/index_v2.html', '열한 칸', 'C18', '35%'),
}
REDRAW = set()   # 다시 그리는 중인 화
FONTS = '<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@400;500;700;800&family=Noto+Serif+KR:wght@500;600;700&display=swap">'

def mark(p): return hashlib.md5(pathlib.Path(p).read_bytes()).hexdigest()[:6]   # 내용이 바뀌면 이름도 바뀌어, 브라우저에 남은 옛 그림이 나오지 않는다

def webp(job):
    src, dst = job
    im = Image.open(src); im = im.convert('RGBA' if 'A' in im.getbands() else 'RGB')
    if im.width > 1080: im = im.resize((1080, round(im.height * 1080 / im.width)), Image.LANCZOS)
    im.save(dst, 'WEBP', quality=84, method=4)

def episode(n):
    page, title, *_ = EPS[n]; src = SRC / page; out = ROOT / f'ep{n:02d}'
    if out.exists(): shutil.rmtree(out)
    (out / 'images').mkdir(parents=True)
    s = re.sub(r'<!--.*?-->', '', src.read_text(encoding='utf-8'), flags=re.S)
    names = {}
    def swap(m):
        kind, rel = m[1], m[2]; names.setdefault(rel, f'{len(names)+1:02d}-{mark(src.parent / rel)}.webp')
        attr = kind if len(names) <= 3 or kind.startswith('data-') else {'href': 'data-href', 'src': 'loading="lazy" src'}[kind]   # 첫 세 장만 바로 받고 나머지는 가까워지면 받는다
        size = ' width="%d" height="%d"' % Image.open(src.parent / rel).size if kind == 'src' else ''   # 자리를 미리 잡아 화면이 밀리지 않게 한다
        return f'{attr}="images/{names[rel]}"{size}'
    s = re.sub(r'(?<![\w-])(href|src|data-dark|data-full|data-line|data-area)="(images[^"]*\.(?:png|webp|jpg))"', swap, s)
    one = lambda rel: 'images/' + names.setdefault(rel, f'{len(names)+1:02d}-{mark(src.parent / rel)}.webp')
    s = re.sub(r'data-(pics|masks)="([^"]+)"', lambda m: f'data-{m[1]}="' + '|'.join(map(one, m[2].split('|'))) + '"', s)   # 가루가 흐르는 칸
    assert '.png' not in s, f'{n}화에 바꾸지 못한 그림이 있다'
    with ThreadPoolExecutor(8) as ex: list(ex.map(webp, [(src.parent / a, out / 'images' / b) for a, b in names.items()]))
    for js in re.findall(r'<script src="([^"]+)"', s):   # 움직이는 칸의 스크립트
        shutil.copy2(src.parent / js, out / pathlib.Path(js).name); s = s.replace(f'src="{js}"', f'src="{pathlib.Path(js).name}?v={mark(src.parent / js)}"')
    s = re.sub(r'<title>.*?</title>', f'<title>{n}화 {title} · 에테르의 잔상</title>', s, count=1)
    s = s.replace('</head>', FONTS + f'<link rel="stylesheet" href="../reader.css?v={mark(ROOT / "reader.css")}"></head>', 1)
    prev = f'<a href="../ep{n-1:02d}/">이전 화</a>' if n > 1 else '<span></span>'
    nxt = f'<a href="../ep{n+1:02d}/">다음 화</a>' if n < len(EPS) else '<span></span>'
    s = re.sub(r'(<body[^>]*>)', rf'\1<nav class="bar" aria-label="웹툰 이동"><a href="../">목록</a><strong>{n}화 {title}</strong></nav>', s, count=1)
    s = s.replace('</body>', f'<nav class="next" aria-label="다른 화">{prev}<a href="../">목록</a>{nxt}</nav><script src="../reader.js?v={mark(ROOT / "reader.js")}"></script></body>', 1)
    (out / 'index.html').write_text(s, encoding='utf-8')
    size = sum(f.stat().st_size for f in out.rglob('*') if f.is_file()) / 1e6
    print(f'{n}화 그림 {len(names)}장 {size:.1f}MB')

def home():
    (ROOT / 'covers').mkdir(exist_ok=True); rows = ''
    for n, (page, title, cover, pos) in EPS.items():
        im = Image.open(next((SRC / page).parent.glob(f'images{"_v2" if "v2" in page else ""}/{cover}.png'))).convert('RGB')
        im = im.resize((720, round(im.height * 720 / im.width)), Image.LANCZOS); im.save(ROOT / f'covers/{n:02d}.webp', 'WEBP', quality=84)
        note = '<small>끝부분 고치는 중</small>' if n in REDRAW else ''
        rows += f'<li><a href="ep{n:02d}/"><img src="covers/{n:02d}.webp?v={mark(ROOT / f"covers/{n:02d}.webp")}" alt="" style="object-position:50% {pos}"{" loading=lazy" if n > 2 else ""}><span><b>{n}화</b><strong>{title}</strong>{note}</span></a></li>\n'
    (ROOT / 'index.html').write_text(f'''<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#120e1b">
<title>에테르의 잔상</title><meta name="description" content="웹툰 에테르의 잔상">{FONTS}<link rel="stylesheet" href="home.css?v={mark(ROOT / "home.css")}"></head>
<body><header><h1>에테르의 잔상</h1><p lang="en">Afterimage of Aether</p><a href="ep01/">1화부터 읽기</a></header>
<main><ol>
{rows}</ol></main></body></html>
''', encoding='utf-8')

for n in [int(a) for a in sys.argv[1:]] or EPS: episode(n)
home()
