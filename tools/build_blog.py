# Публикует выпуски, у которых подошла дата в drafts/schedule.json, и собирает страницы блога.
# Время публикации: 19:00 по Бишкеку. Запуск: python tools/build_blog.py
import datetime, glob, html, json, os, re, shutil
import markdown
root = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')); os.chdir(root)
URL = 'https://novell779.github.io/er-toshtuk/'
CSS = '''*{box-sizing:border-box}body{margin:0;background:#0b0910;color:#f3eadb;font:18px/1.65 Manrope,system-ui,sans-serif}a{color:#f5b83d}main{max-width:760px;margin:0 auto;padding:24px 20px 80px}
nav{max-width:760px;margin:0 auto;padding:18px 20px 0;display:flex;gap:20px;flex-wrap:wrap;font-size:16px}nav a{text-decoration:none}nav .l{margin-left:auto}
h1,h2{font-family:Forum,'Times New Roman',serif;font-weight:400;line-height:1.15;text-wrap:balance}h1{font-size:clamp(32px,6vw,50px);margin:20px 0 26px}h2{font-size:28px;margin:42px 0 10px;color:#ffe2b0}
img{width:100%;height:auto;border-radius:10px;display:block;margin:22px 0}blockquote{margin:0 0 22px;padding:12px 18px;background:#1c1624;border-radius:8px}blockquote p{margin:0}
.t{overflow-x:auto}table{border-collapse:collapse;font-size:16px;min-width:520px;width:100%}td,th{text-align:left;vertical-align:top;padding:10px 12px 10px 0;border-bottom:1px solid #3a3044}
.pn{display:flex;justify-content:space-between;gap:24px;margin-top:56px;padding-top:20px;border-top:1px solid #3a3044;font-size:16px}
.list{list-style:none;padding:0}.list a{display:grid;grid-template-columns:200px 1fr;gap:20px;align-items:center;padding:16px 0;border-bottom:1px solid #3a3044;text-decoration:none;color:#f3eadb;font:24px/1.2 Forum,serif}.list a:hover{color:#f5b83d}.list img{margin:0;aspect-ratio:16/9;object-fit:cover}@media(max-width:560px){.list a{grid-template-columns:110px 1fr;font-size:20px;gap:14px}}'''
T = {'ru': dict(play='▶ Играть', all='Все выпуски', other='English', h='Belgi: выпуски', d='Игры, мифы и история Средней Азии. Каждый выпуск есть и на английском.', idx='index.html'),
     'en': dict(play='▶ Play', all='All posts', other='Русский', h='Belgi: posts', d='Games, myths and history of Central Asia. Every post is also available in Russian.', idx='en.html')}
def page(lang, title, desc, body, up, other, path, img):
    t = T[lang]; e = html.escape
    return f'''<!doctype html>
<html lang="{lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>{e(title)}</title>
<meta name="description" content="{e(desc)}"><meta property="og:type" content="article"><meta property="og:title" content="{e(title)}"><meta property="og:description" content="{e(desc)}"><meta property="og:url" content="{URL}blog/{path}"><meta property="og:image" content="{URL}{img}"><meta name="twitter:card" content="summary_large_image">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Forum&family=Manrope:wght@500;700&display=swap"><style>{CSS}</style></head>
<body><nav><a href="{up}../">{t['play']}</a><a href="{up}{t['idx']}">{t['all']}</a><a class="l" href="{other}">{t['other']}</a></nav><main>{body}</main></body></html>'''
num = lambda f: int(re.match(r'\d+', os.path.basename(f)).group())
name = lambda f: os.path.basename(f)[:-3]
read = lambda f: open(f, encoding='utf8').read()
def write(f, s): open(f, 'w', encoding='utf8', newline='\n').write(s)

now = datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=6)))
plan = json.loads(read('drafts/schedule.json')) if os.path.exists('drafts/schedule.json') else {}
for slug, day in list(plan.items()):
    if now >= datetime.datetime.fromisoformat(day + 'T19:00:00+06:00'):
        for l in T:
            if os.path.exists(f'drafts/{l}/{slug}.md'): shutil.move(f'drafts/{l}/{slug}.md', f'posts/{l}/{slug}.md')
        del plan[slug]; print('опубликован', slug)
        write('drafts/schedule.json', json.dumps(plan, indent=2) + '\n')

P = {l: sorted(glob.glob(f'posts/{l}/*.md'), key=num) for l in T}; info = {}
assert [num(f) for f in P['ru']] == [num(f) for f in P['en']], 'у выпуска нет пары на втором языке'
for l in T:
    shutil.rmtree(f'blog/{l}', ignore_errors=True); os.makedirs(f'blog/{l}')
    for f in P[l]:
        s = read(f); pic = re.search(r'\.\./\.\./((?:assets|blog)/[^)]+)', s); info[f] = (re.search(r'^# (.+)', s, re.M).group(1), pic.group(1) if pic else 'assets/keyart.jpg', s)
for l, o in (('ru', 'en'), ('en', 'ru')):
    for i, f in enumerate(P[l]):
        ti, img, s = info[f]
        b = markdown.markdown(re.sub(r'\]\((\d[^)/]*)\.md\)', r'](\1.html)', s), extensions=['tables', 'sane_lists'])
        b = b.replace('<table>', '<div class="t"><table>').replace('</table>', '</table></div>')
        pv = f'<a href="{name(P[l][i-1])}.html">← {info[P[l][i-1]][0]}</a>' if i else '<span></span>'; nx = f'<a href="{name(P[l][i+1])}.html">{info[P[l][i+1]][0]} →</a>' if i + 1 < len(P[l]) else ''
        para = [p for p in s.split('\n\n')[1:] if p.strip() and (p[0] not in '!>#|-*' or p.startswith('**'))][0]; d = re.sub(r'\[([^\]]+)\]\([^)]*\)|\*\*', lambda m: m.group(1) or '', para)[:180]
        write(f'blog/{l}/{name(f)}.html', page(l, ti, d, b + f'<div class="pn">{pv}{nx}</div>', '../', f'../{o}/{name(P[o][i])}.html', f'{l}/{name(f)}.html', img))
    b = f"<h1>{T[l]['h']}</h1><p>{T[l]['d']}</p><ul class='list'>" + ''.join(f'<li><a href="{l}/{name(f)}.html"><img src="../{info[f][1]}" alt="" loading="lazy">{html.escape(info[f][0])}</a></li>' for f in reversed(P[l])) + '</ul>'
    write(f"blog/{T[l]['idx']}", page(l, T[l]['h'], T[l]['d'], b, '', T[o]['idx'], '' if l == 'ru' else 'en.html', 'assets/keyart.jpg'))
for f, l in (('README.md', 'ru'), ('README.en.md', 'en')):
    items = '\n'.join(f'{i}. [{info[p][0]}]({p.replace(os.sep, "/")})' for i, p in enumerate(P[l], 1))
    write(f, re.sub(r'<!--posts-->.*?<!--/posts-->', lambda m: f'<!--posts-->\n\n{items}\n\n<!--/posts-->', read(f), flags=re.S))
print('выпусков:', len(P['ru']), 'ждут:', len(plan))
