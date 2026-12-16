"""Render actual LaTeX to high-resolution PNG assets for the presentation.

Uses the installed runtime's tectonic, pdftoppm, Python and Pillow.
No application dependencies are installed or changed.
"""
from pathlib import Path
import json
import os
import subprocess
from PIL import Image, ImageChops

ROOT = Path(__file__).resolve().parents[3]
ASSETS = ROOT / 'docs/presentation/assets/formulas'
BUILD = ROOT / '.cache/optima-formulas'
BIN = Path(os.environ['RUNTIME_BIN_DIR'])
ASSETS.mkdir(parents=True, exist_ok=True)
BUILD.mkdir(parents=True, exist_ok=True)

FORMULAS = [
    ('piyavskii-bound', r'R_i=\frac{f(a_i)+f(b_i)-L(b_i-a_i)}{2}', '292721'),
    ('piyavskii-point', r's_i^{*}=\frac{a_i+b_i}{2}+\frac{f(a_i)-f(b_i)}{2L}', '292721'),
    ('sample-point', r's^{*}=6', 'B85041'),
    ('lower-bound', r'R=2', '16796F'),
    ('known-inputs', r'\begin{aligned}a&=0,\qquad b=10,\\f(a)&=8,\qquad f(b)=6,\qquad L=1\end{aligned}', '292721'),
    ('profile', r'f(s)=\lvert s-6\rvert+2', '6F746D'),
    ('metropolis', r'p=\exp\!\left(-\frac{\Delta E}{T}\right),\qquad \Delta E>0', '16796F'),
    ('hot', r'\Delta E=6,\quad T=12:\quad p\approx61\%', '292721'),
    ('cold', r'\Delta E=6,\quad T=2:\quad p\approx5\%', '292721'),
    ('savings', r'\Delta E_{\text{бюджет}}=-0.35\max\!\left(0,\;B_{\text{ост}}-C_{\text{переплата}}-F_{\text{монтаж}}\right)', '292721'),
    ('acceptance', r'E\le E_{\text{цель}},\qquad T\le8', '292721'),
    ('aco-probability', r'P(u\to v)=\frac{\tau_{uv}^{\alpha}\,\eta_{uv}^{\beta}}{\displaystyle\sum_{w\in\mathcal{N}(u)}\tau_{uw}^{\alpha}\,\eta_{uw}^{\beta}}', '292721'),
    ('path-profile', r'D_j,\qquad f(s)', '16796F'),
]

header = r'''\documentclass{article}
\usepackage[paperwidth=360mm,paperheight=90mm,margin=8mm]{geometry}
\usepackage{amsmath,amssymb,xcolor,fontspec}
\setmainfont{Arial}
\pagestyle{empty}
\pagecolor[HTML]{FAFAF6}
\begin{document}
\fontsize{28}{36}\selectfont
'''
pages=[]
for name, latex, color in FORMULAS:
    pages.append(f'% {name}\n\\vspace*{{\\fill}}\n{{\\color[HTML]{{{color}}}\n\\[\\displaystyle {latex}\\]}}\n\\vfill\n')
tex=header+'\n\\newpage\n'.join(pages)+'\n\\end{document}\n'
source=ASSETS / 'formulas.tex'
source.write_text(tex)
env={**os.environ,'TECTONIC_CACHE_DIR':str(BUILD/'tex-cache'),'XDG_CACHE_HOME':str(BUILD/'cache')}
def run(args):
    completed=subprocess.run([str(x) for x in args],env=env,capture_output=True,text=True,timeout=180)
    if completed.returncode:
        raise RuntimeError(completed.stdout+'\n'+completed.stderr)
run([BIN/'tectonic','--untrusted','--keep-logs','--reruns','0','--outdir',BUILD,source])
run([BIN/'pdftoppm','-r','360','-png',BUILD/'formulas.pdf',BUILD/'formula-page'])
images=sorted(BUILD.glob('formula-page-*.png'),key=lambda p:int(p.stem.rsplit('-',1)[1]))
assert len(images)==len(FORMULAS),(len(images),len(FORMULAS))
manifest={}
for (name,latex,color),page in zip(FORMULAS,images):
    im=Image.open(page).convert('RGB')
    background=Image.new('RGB',im.size,(250,250,246))
    difference=ImageChops.difference(im,background).convert('L')
    # Ignore tiny renderer variations in the uniform background.
    mask=difference.point(lambda v:255 if v>12 else 0)
    bounds=mask.getbbox()
    assert bounds,name
    pad=16
    crop=(max(0,bounds[0]-pad),max(0,bounds[1]-pad),min(im.width,bounds[2]+pad),min(im.height,bounds[3]+pad))
    image=im.crop(crop)
    filename=f'{name}.png'
    image.save(ASSETS/filename,optimize=True)
    manifest[name]={'file':filename,'latex':latex,'color':color,'width':image.width,'height':image.height,'dpi':360}
(ASSETS/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n')
print(f'Actual LaTeX rendered: {len(manifest)} PNG formulas at 360 dpi; source: {source.relative_to(ROOT)}')
