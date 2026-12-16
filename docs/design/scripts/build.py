"""Render design-document.md to HTML and a paginated A4 PDF; audit local links.

Install the documentation-only packages from requirements.txt first.
No application files or dependencies are changed by this script.
"""
from pathlib import Path
import html
import io
import os
import re
import sys
import xml.etree.ElementTree as ET

import markdown
from pypdf import PdfReader
from reportlab.lib import colors
from reportlab.lib.enums import TA_LEFT
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen.canvas import Canvas
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle,
    PageBreak, KeepInFrame,
)
from svglib.svglib import svg2rlg

BASE = Path(__file__).resolve().parents[1]
ROOT = BASE.parents[1]
SOURCE = BASE / 'design-document.md'
FONT_CANDIDATES = [
    (Path('/System/Library/Fonts/Supplemental/Arial.ttf'), Path('/System/Library/Fonts/Supplemental/Arial Bold.ttf')),
    (Path('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'), Path('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf')),
]
if os.environ.get('DESIGN_FONT_REGULAR') and os.environ.get('DESIGN_FONT_BOLD'):
    FONT_CANDIDATES.insert(0, (Path(os.environ['DESIGN_FONT_REGULAR']), Path(os.environ['DESIGN_FONT_BOLD'])))
for regular, bold in FONT_CANDIDATES:
    if regular.is_file() and bold.is_file():
        break
else:
    sys.exit('Set DESIGN_FONT_REGULAR and DESIGN_FONT_BOLD to Cyrillic-capable TTF fonts')
pdfmetrics.registerFont(TTFont('Arial', str(regular)))
pdfmetrics.registerFont(TTFont('Arial-Bold', str(bold)))
pdfmetrics.registerFontFamily('Arial', normal='Arial', bold='Arial-Bold', italic='Arial', boldItalic='Arial-Bold')


def audit_links():
    checked = 0
    for folder in [BASE, ROOT / 'docs/optimization']:
        for path in folder.glob('*.md'):
            for match in re.finditer(r'!?\[[^\]]*\]\(([^)]+)\)', path.read_text()):
                target = match.group(1).split('#', 1)[0]
                if not target or re.match(r'^\w+://', target):
                    continue
                # The verification file is written after the first rendering.
                dest = (path.parent / target).resolve()
                if dest.name == 'verification.md' and not dest.exists():
                    continue
                if dest.name in ['design-document.pdf', 'design-document.html'] and not dest.exists():
                    continue
                if not dest.exists():
                    raise ValueError(f'Broken local link: {path.relative_to(ROOT)} -> {target}')
                checked += 1
    return checked


BODY = ParagraphStyle('body',fontName='Arial',fontSize=10.1,leading=13.7,spaceAfter=7,textColor=colors.HexColor('#1e2936'),allowWidows=0,allowOrphans=0)
SMALL = ParagraphStyle('small',parent=BODY,fontSize=8.1,leading=10.8,spaceAfter=0,wordWrap='CJK')
CODE = ParagraphStyle('code',parent=BODY,fontSize=8.7,leading=11,backColor=colors.HexColor('#f2f5f8'),leftIndent=8,rightIndent=8,spaceBefore=3,spaceAfter=8)
HEADINGS = {
    'h1': ParagraphStyle('h1',parent=BODY,fontName='Arial-Bold',fontSize=22,leading=27,spaceAfter=16),
    'h2': ParagraphStyle('h2',parent=BODY,fontName='Arial-Bold',fontSize=17,leading=22,spaceAfter=13),
    'h3': ParagraphStyle('h3',parent=BODY,fontName='Arial-Bold',fontSize=13,leading=17,spaceBefore=6,spaceAfter=10),
}
WIDTH, HEIGHT = 595.2756, 841.8898
CONTENT_W, CONTENT_H = WIDTH-100, HEIGHT-100


def inline(el):
    result = html.escape(el.text or '')
    for child in el:
        value = inline(child)
        if child.tag == 'strong': value = '<b>'+value+'</b>'
        elif child.tag == 'em': value = '<i>'+value+'</i>'
        elif child.tag == 'br': value = '<br/>'
        elif child.tag == 'code': value = '<font color="#28506b">'+value+'</font>'
        elif child.tag == 'a' and child.attrib.get('href','').startswith('https://'):
            value = '<link href="'+html.escape(child.attrib['href'],quote=True)+'" color="#28506b">'+value+'</link>'
        elif child.tag == 'img': value = ''
        result += value + html.escape(child.tail or '')
    return result


def flows(root):
    result=[]
    for el in root:
        if el.tag in HEADINGS:
            result.append(Paragraph(inline(el), HEADINGS[el.tag]))
        elif el.tag == 'p':
            imgs=list(el.iter('img'))
            if imgs:
                for img in imgs:
                    drawing=svg2rlg(str((BASE/img.attrib['src']).resolve()))
                    max_h=430
                    if img.attrib['src'].endswith('11-ui-wireframes.svg'):
                        max_h=280
                    if sum(1 for _ in root.iter('img')) > 1:
                        max_h=190
                    scale=min(CONTENT_W/drawing.width, max_h/drawing.height)
                    drawing.width*=scale
                    drawing.height*=scale
                    drawing.scale(scale,scale)
                    result.extend([drawing,Spacer(1,6)])
            else:
                result.append(Paragraph(inline(el),BODY))
        elif el.tag in ['ol','ul']:
            for i,li in enumerate(el.findall('li')):
                prefix=f'{i+1}. ' if el.tag == 'ol' else '• '
                result.append(Paragraph(prefix+inline(li),BODY))
        elif el.tag == 'pre':
            text=''.join(el.itertext())
            result.append(Paragraph(html.escape(text).replace(' ','&#160;').replace('\n','<br/>'),CODE))
        elif el.tag == 'table':
            rows=[]
            for tr in el.iter('tr'):
                rows.append([Paragraph(inline(td),SMALL) for td in tr])
            n=len(rows[0])
            header=' '.join(''.join(td.itertext()) for td in next(el.iter('tr')))
            if 'Приоритет' in header and n==4: fractions=[0.10,0.60,0.12,0.18]
            elif 'Элемент схемы' in header and n==4: fractions=[0.17,0.13,0.43,0.27]
            elif header.startswith('ID') and n==3: fractions=[0.12,0.60,0.28]
            elif n==4: fractions=[0.17,0.21,0.39,0.23]
            elif n==3: fractions=[0.23,0.40,0.37]
            elif n==5: fractions=[0.14,0.17,0.24,0.25,0.20]
            elif n==2: fractions=[0.26,0.74]
            else:fractions=[1/n]*n
            t=Table(rows,colWidths=[CONTENT_W*x for x in fractions],hAlign='LEFT')
            t.setStyle(TableStyle([
                ('BACKGROUND',(0,0),(-1,0),colors.HexColor('#e8eff5')),
                ('ROWBACKGROUNDS',(0,1),(-1,-1),[colors.white,colors.HexColor('#f8fafc')]),
                ('GRID',(0,0),(-1,-1),0.4,colors.HexColor('#c7d1dc')),
                ('VALIGN',(0,0),(-1,-1),'TOP'),
                ('LEFTPADDING',(0,0),(-1,-1),5),('RIGHTPADDING',(0,0),(-1,-1),5),
                ('TOPPADDING',(0,0),(-1,-1),5),('BOTTOMPADDING',(0,0),(-1,-1),5),
            ]))
            result.extend([t,Spacer(1,9)])
    return result


def footer(canvas,doc):
    canvas.saveState()
    canvas.setStrokeColor(colors.HexColor('#cad4de'))
    canvas.line(44,37,WIDTH-44,37)
    canvas.setFont('Arial',8)
    canvas.setFillColor(colors.HexColor('#566879'))
    canvas.drawString(44,24,'ОПТИМА // ТЕТИС-7 · Дизайн-документ 1.0 · 17.12.2026')
    canvas.drawRightString(WIDTH-44,24,str(doc.page))
    canvas.restoreState()


source=SOURCE.read_text()
chunks=source.split('<!-- pagebreak -->')
html_pages=[]
story=[]
for i,chunk in enumerate(chunks):
    body=markdown.markdown(chunk,extensions=['tables','fenced_code'])
    root=ET.fromstring('<root>'+body+'</root>')
    page_flows=flows(root)
    # Refuse overflow: one source page must fit one physical page, without shrinking.
    estimated = 0
    scratch = Canvas(io.BytesIO())
    for flow in page_flows:
        _, h = flow.wrapOn(scratch, CONTENT_W, 100000)
        estimated += h + flow.getSpaceBefore() + flow.getSpaceAfter()
    print(f'Source page {i+1}: {estimated:.1f} pt')
    story.append(KeepInFrame(CONTENT_W,CONTENT_H-2,page_flows,mode='error',hAlign='LEFT',vAlign='TOP'))
    if i<len(chunks)-1:story.append(PageBreak())
    def embed(m):
        svg=(BASE/m.group(1)).read_text()
        tree=ET.fromstring(svg)
        max_h=280 if m.group(1).endswith('11-ui-wireframes.svg') else 430
        if sum(1 for _ in root.iter('img')) > 1:
            max_h=190
        h=min(CONTENT_W*float(tree.attrib['height'])/float(tree.attrib['width']),max_h)
        return f'<figure style="height:{h:.2f}pt">'+svg+'</figure>'
    body=re.sub(r'<img alt="[^"]*" src="([^"]+)"\s*/>',embed,body)
    html_pages.append(f'<section class="sheet">{body}<footer>ОПТИМА // ТЕТИС-7 · 1.0 <span>{i+1}</span></footer></section>')

css='''@page {size:A4;margin:0} *{box-sizing:border-box} body{margin:0;background:#e8edf2;color:#1e2936;font:10.1pt/1.4 Arial,sans-serif} .sheet{background:white;width:210mm;min-height:297mm;margin:8mm auto;padding:15.5mm;position:relative;page-break-after:always} h1{font-size:22pt;line-height:1.2} h2{font-size:17pt} h3{font-size:13pt} p{margin:0 0 8pt} table{width:100%;border-collapse:collapse;font-size:8.1pt;margin-bottom:9pt} td,th{border:1px solid #c7d1dc;padding:5pt;vertical-align:top;text-align:left} th{background:#e8eff5} tr:nth-child(even){background:#f8fafc} a{color:#28506b} code{color:#28506b;overflow-wrap:anywhere} pre{padding:8pt;background:#f2f5f8} figure{margin:0 0 6pt;text-align:center} svg{width:100%;height:auto;max-height:151mm} footer{font-size:8pt;color:#566879;border-top:1px solid #cad4de;margin-top:12pt;padding-top:5pt} footer span{float:right} @media print{body{background:white}.sheet{margin:0;width:210mm;min-height:297mm}.sheet:last-child{page-break-after:auto}a{text-decoration:none}}'''
css+='figure svg{height:100%;max-height:none}'
output='<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Дизайн-документ ОПТИМА</title><style>'+css+'</style></head><body>'+''.join(html_pages)+'</body></html>'
(BASE/'design-document.html').write_text(output)
pdf_path=BASE/'design-document.pdf'
doc=SimpleDocTemplate(str(pdf_path),pagesize=(WIDTH,HEIGHT),leftMargin=44,rightMargin=44,topMargin=40,bottomMargin=48,title='ОПТИМА // ТЕТИС-7 — Дизайн-документ',author='Данилова Айаана Васильевна; Чуприн Сергей Александрович')
doc.build(story,onFirstPage=footer,onLaterPages=footer)
reader=PdfReader(str(pdf_path))
assert len(reader.pages)==len(chunks), (len(reader.pages),len(chunks))
assert 15<=len(reader.pages)<=25, len(reader.pages)
assert all(len(p.extract_text())>150 for p in reader.pages), 'Empty PDF page'
assert 'Данилова' in reader.pages[0].extract_text()
assert len(list((BASE/'diagrams').glob('*.svg')))==18
for svg in (BASE/'diagrams').glob('*.svg'):
    ET.parse(svg)
    ET.parse(svg.with_suffix('.drawio'))
print(f'PDF: {len(reader.pages)} pages; 18 SVG/drawio pairs; local links checked: {audit_links()}')
