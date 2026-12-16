"""Generate editable diagrams.net sources and matching SVG without dependencies.

Run from any directory: python3 docs/design/scripts/diagrams.py
Coordinates and labels below are the common source for both output formats.
"""
from pathlib import Path
import html
import math
import textwrap
import xml.etree.ElementTree as ET

OUT = Path(__file__).resolve().parents[1] / 'diagrams'
OUT.mkdir(exist_ok=True)


class Diagram:
    def __init__(self, name, title, width=1000, height=650):
        self.name, self.title = name, title
        self.width, self.height = width, height
        self.nodes, self.edges = [], []

    def box(self, key, x, y, w, h, label, kind='box', fill='#edf4fa'):
        self.nodes.append(dict(key=key, x=x, y=y, w=w, h=h, label=label, kind=kind, fill=fill))
        return self

    def line(self, points, label='', dashed=False, arrow='block', label_at=None):
        self.edges.append(dict(points=points, label=label, dashed=dashed, arrow=arrow, label_at=label_at))
        return self

    def save(self):
        svg = [f'<svg xmlns="http://www.w3.org/2000/svg" width="{self.width}" height="{self.height}" viewBox="0 0 {self.width} {self.height}">',
               '<defs><marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M 0 0 L 10 5 L 0 10 z" fill="#34465a"/></marker><marker id="open" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto"><path d="M 0 0 L 10 5 L 0 10" fill="white" stroke="#34465a"/></marker></defs>',
               f'<rect width="{self.width}" height="{self.height}" fill="white"/>',
               f'<text x="24" y="28" font-family="Arial" font-size="19" font-weight="bold" fill="#182c40">{html.escape(self.title)}</text>']
        mx = ET.Element('mxfile', host='app.diagrams.net', version='24.7.17')
        dg = ET.SubElement(mx, 'diagram', name=self.title, id=self.name)
        model = ET.SubElement(dg, 'mxGraphModel', grid='1', page='1', pageWidth=str(self.width), pageHeight=str(self.height))
        root = ET.SubElement(model, 'root')
        ET.SubElement(root, 'mxCell', id='0')
        ET.SubElement(root, 'mxCell', id='1', parent='0')
        for n in self.nodes:
            x, y, w, h, kind = (n[k] for k in ['x', 'y', 'w', 'h', 'kind'])
            stroke = '#34465a'
            style = f'whiteSpace=wrap;html=0;fillColor={n["fill"]};strokeColor={stroke};fontFamily=Arial;fontSize=14;'
            common = f'fill="{n["fill"]}" stroke="{stroke}" stroke-width="1.5"'
            if kind in ['start', 'end']:
                svg.append(f'<ellipse cx="{x+w/2}" cy="{y+h/2}" rx="{w/2}" ry="{h/2}" {common}/>')
                style += 'ellipse;'
                if kind == 'end':
                    svg.append(f'<ellipse cx="{x+w/2}" cy="{y+h/2}" rx="{w/2-5}" ry="{h/2-5}" fill="none" stroke="{stroke}"/>')
            elif kind == 'diamond':
                svg.append(f'<polygon points="{x+w/2},{y} {x+w},{y+h/2} {x+w/2},{y+h} {x},{y+h/2}" {common}/>')
                style += 'rhombus;'
            elif kind == 'input':
                svg.append(f'<polygon points="{x+15},{y} {x+w},{y} {x+w-15},{y+h} {x},{y+h}" {common}/>')
                style += 'shape=parallelogram;'
            else:
                dashed = 'stroke-dasharray="6 4"' if kind == 'boundary' else ''
                rx = 12 if kind == 'state' else 0
                svg.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{rx}" {common} {dashed}/>')
                if kind == 'boundary':
                    style += 'dashed=1;verticalAlign=top;align=left;spacing=10;'
                if kind == 'state':
                    style += 'rounded=1;'
            rows = []
            for line in n['label'].split('\n'):
                rows.extend(textwrap.wrap(line, width=max(10, int(w / 7.5)), break_long_words=False) or [''])
            top = y + 22 if kind == 'boundary' else y + h/2 - (len(rows)-1)*9
            for i, row in enumerate(rows):
                if row == '---':
                    svg.append(f'<line x1="{x}" y1="{top+i*18-6}" x2="{x+w}" y2="{top+i*18-6}" stroke="{stroke}"/>')
                else:
                    anchor = 'start' if kind == 'boundary' else 'middle'
                    tx = x+10 if kind == 'boundary' else x+w/2
                    underline = 'text-decoration="underline"' if kind == 'object' and i == 0 else ''
                    svg.append(f'<text x="{tx}" y="{top+i*18}" text-anchor="{anchor}" font-family="Arial" font-size="14" fill="#182c40" {underline}>{html.escape(row)}</text>')
            cell = ET.SubElement(root, 'mxCell', id=n['key'], value=n['label'], style=style, vertex='1', parent='1')
            ET.SubElement(cell, 'mxGeometry', x=str(x), y=str(y), width=str(w), height=str(h), **{'as':'geometry'})
        for i, e in enumerate(self.edges):
            pts = e['points']
            dash = 'stroke-dasharray="6 4"' if e['dashed'] else ''
            svg.append(f'<polyline points="{" ".join(f"{x},{y}" for x,y in pts)}" fill="none" stroke="#34465a" stroke-width="1.5" {dash}/>')
            # Explicit arrow geometry survives PDF renderers that ignore SVG markers.
            if e['arrow'] != 'none':
                ax,ay=pts[-2]; bx,by=pts[-1]
                length=math.hypot(bx-ax,by-ay)
                if length:
                    ux,uy=(bx-ax)/length,(by-ay)/length
                    backx,backy=bx-9*ux,by-9*uy
                    left=(backx-4*uy,backy+4*ux)
                    right=(backx+4*uy,backy-4*ux)
                    fill='white' if e['arrow']=='open' else '#34465a'
                    svg.append(f'<polygon points="{bx},{by} {left[0]},{left[1]} {right[0]},{right[1]}" fill="{fill}" stroke="#34465a"/>')
            lx, ly = e['label_at'] or ((pts[0][0]+pts[-1][0])/2, (pts[0][1]+pts[-1][1])/2-8)
            for j, row in enumerate(e['label'].split('\n')):
                svg.append(f'<text x="{lx}" y="{ly+j*16}" text-anchor="middle" font-family="Arial" font-size="13" fill="#182c40" stroke="white" stroke-width="4" paint-order="stroke">{html.escape(row)}</text>')
            cell = ET.SubElement(root, 'mxCell', id=f'e{i}', value=e['label'], edge='1', parent='1', style=f'endArrow={e["arrow"]};html=0;fontFamily=Arial;fontSize=13;dashed={int(e["dashed"])};')
            geo = ET.SubElement(cell, 'mxGeometry', relative='1', **{'as':'geometry'})
            ET.SubElement(geo, 'mxPoint', x=str(pts[0][0]), y=str(pts[0][1]), **{'as':'sourcePoint'})
            ET.SubElement(geo, 'mxPoint', x=str(pts[-1][0]), y=str(pts[-1][1]), **{'as':'targetPoint'})
            if len(pts) > 2:
                arr = ET.SubElement(geo, 'Array', **{'as':'points'})
                for x,y in pts[1:-1]: ET.SubElement(arr, 'mxPoint', x=str(x), y=str(y))
        svg.append('</svg>')
        (OUT / f'{self.name}.svg').write_text('\n'.join(svg))
        ET.indent(mx)
        ET.ElementTree(mx).write(OUT / f'{self.name}.drawio', encoding='utf-8', xml_declaration=True)


def idef(prefix, future):
    suffix = 'после внедрения' if future else 'до внедрения'
    d = Diagram(prefix+'-context', f'IDEF0 A-0: {suffix}', 1000, 420)
    d.box('a0', 330, 130, 340, 140, 'Спроектировать и проверить\nтеррасу в учебной задаче\nA0', fill='#e7f2ef')
    d.line([(30,200),(330,200)], 'I: карта, заказ, исходные данные', label_at=(170,180))
    d.line([(670,200),(970,200)], 'O: проект, оценка и вывод', label_at=(825,180))
    d.line([(500,55),(500,130)], 'C: методы, ограничения, правила приёмки', label_at=(500,48))
    mech = 'M: игрок, браузер, ОПТИМА' if future else 'M: студент, преподаватель, таблицы'
    d.line([(500,375),(500,270)], mech, label_at=(500,400))
    d.save()
    d = Diagram(prefix+'-decomposition', f'IDEF0 A0: {suffix}', 1000, 450)
    labels = ['Изучить заказ', 'Выполнить расчёты', 'Проверить проект', 'Разобрать результат']
    if future: labels[1] = 'Применить 4 метода'
    for i, label in enumerate(labels):
        x,y = 95+i*220, 110+i*40
        d.box(f'a{i+1}',x,y,180,65, f'{label}\nA{i+1}',fill='#e7f2ef')
        d.line([(x+90,65),(x+90,y)], 'C: регламент' if i == 0 else 'C', label_at=(x+90,53))
        d.line([(x+90,355),(x+90,y+65)], 'M',label_at=(x+90,375))
        if i < 3:
            nx,ny = x+220,y+40
            d.line([(x+180,y+32),(x+200,y+32),(x+200,ny+32),(nx,ny+32)], ['Постановка','Проект','Оценка'][i],label_at=(x+197,y-7))
    d.line([(20,142),(95,142)], 'I',label_at=(40,125))
    d.line([(935,262),(985,262)],'O',label_at=(968,245))
    d.box('legend',65,390,870,48,'I: заказ и данные; O: проект и учебный вывод; C: методы и критерии\nM: '+('игрок, ОПТИМА, браузер; преподаватель при разборе' if future else 'студент, преподаватель, калькулятор / таблицы'),fill='#ffffff')
    d.save()


idef('02-before',False)
idef('03-after',True)

d = Diagram('01-solution','Связь этапов оптимизации',1000,450)
for i,(label,sub) in enumerate([('Картограф','Клетки + площадка'),('ACO','Трасса + стоимость'),('Пиявский','Опора + бюджет'),('Отжиг','Раскладка + энергия')]):
    d.box(str(i),30+i*245,100,200,105,label+'\n'+sub)
    if i<3:d.line([(230+i*245,152),(275+i*245,152)])
d.box('v',330,300,340,85,'Валидация: бюджет, точность,\nсреда, охлаждённая терраса',fill='#e7f2ef')
d.line([(865,205),(865,342),(670,342)],'Результат',label_at=(810,326))
d.line([(130,205),(130,342),(330,342)],'Данные всех этапов',label_at=(208,326))
d.save()

d = Diagram('04-c4-context','C4 L1 — контекст системы',1000,400)
d.box('p',30,140,200,100,'Игрок\nСтудент')
d.box('s',370,110,280,150,'ОПТИМА // ТЕТИС-7\nИгровая обучающая система',fill='#dcefe9')
d.box('t',770,50,200,110,'Преподаватель\nРучной разбор в браузере')
d.box('h',770,280,200,100,'GitHub Pages\nСтатическая публикация')
d.line([(230,190),(370,190)],'Решения и отклик\nHTML / SVG',label_at=(300,165))
d.line([(770,105),(650,140)],'Демонстрация\nHTML',label_at=(705,80))
d.line([(770,325),(650,230)],'Загрузка сайта\nHTTPS',label_at=(730,260))
d.box('n',35,295,605,75,'Граница: локальная одиночная игра.\nКабинет преподавателя и сервер рейтинга — план развития.',fill='#fff5df')
d.save()

d=Diagram('05-c4-containers','C4 L2 — контейнеры и технологии',1000,460)
d.box('b',30,75,940,340,'Компьютер игрока / браузер',kind='boundary',fill='#ffffff')
d.box('app',100,155,360,135,'Веб-приложение ОПТИМА\nTypeScript → JavaScript\nHTML + SVG + CSS\nUI, состояние, вычисления в одном процессе',fill='#dcefe9')
d.box('ls',660,155,245,135,'Локальное хранилище\nWeb Storage / JSON\nМета-прогресс')
d.line([(460,220),(660,220)],'Чтение / запись JSON\nlocalStorage API',label_at=(560,195))
d.box('host',100,325,360,65,'GitHub Pages: файлы dist/',fill='#fff5df')
d.line([(280,325),(280,290)],'HTTPS GET',label_at=(355,313))
d.save()

d=Diagram('06-c4-components','C4 L3 — компоненты веб-приложения',1000,620)
d.box('bound',20,50,960,545,'Контейнер: веб-приложение ОПТИМА',kind='boundary',fill='#ffffff')
for key,x,y,w,h,label in [
 ('ui',50,110,230,110,'UI\nApp, screens, SVG\nui/**'),('store',390,110,230,110,'GameStore\nОркестрация действий\nstate/store.ts'),('pers',735,110,215,110,'Persistence\nJSON / Web Storage\nstate/persistence.ts'),
 ('terrain',50,360,230,110,'Terrain + orders\nГенерация seed\ncore/terrain.ts, orders.ts'),('methods',390,360,230,140,'Методы\ncartographer.ts, aco.ts\ngeologist.ts, annealing.ts'),('validation',735,360,215,140,'Validation + economy\nprogression\ncore/**')]: d.box(key,x,y,w,h,label)
d.line([(280,145),(390,145)],'Действия / TS',label_at=(335,128))
d.line([(390,195),(280,195)],'UiSnapshot / TS',label_at=(335,180))
d.line([(620,165),(735,165)],'Мета-прогресс / TS',label_at=(680,145))
d.line([(430,220),(430,280),(165,280),(165,360)],'Генерация / TS',label_at=(270,270))
d.line([(505,220),(505,360)],'Шаги / TS',label_at=(555,295))
d.line([(580,220),(580,280),(840,280),(840,360)],'Приёмка / TS',label_at=(760,270))
d.save()

d=Diagram('07-uml-classes','UML — классы и типы предметной области',1000,760)
d.box('game',340,70,320,165,'GameStore\n---\n- state: GameState\n+ getSnapshot(): UiSnapshot\n+ drillAt(s): void\n+ finishAnnealing(): void',fill='#dcefe9')
for key,x,y,w,h,label in [
 ('state',340,330,320,160,'«interface» GameState\n---\nscreen: Screen\nactiveOrder: OrderPublicState | null\ntruth: OrderGroundTruth | null\nknown: KnownPoint[]'),
 ('order',20,535,275,145,'«interface» OrderPublicState\n---\nseed: number; tier: Tier\nB, F, L, W: number\nzone; targetEnergy'),
 ('truth',365,555,270,150,'«interface» OrderGroundTruth\n---\ncostField: number[][]\npathCurve: Point2D[]\ns_true, f_min, L_path'),
 ('ann',710,535,270,145,'«interface» AnnealingState\n---\nmodules: PlacedModule[]\ntemperature: number\ncurrentEnergy: number'),
 ('snap',710,85,270,140,'«interface» UiSnapshot\n---\nGameState без truth\ntruth: null до проверки')]:d.box(key,x,y,w,h,label)
d.line([(500,235),(500,330)],'1 хранит 1')
d.line([(660,145),(710,145)],'возвращает')
d.line([(340,430),(155,430),(155,535)],'1 → 0..1',label_at=(230,412))
d.line([(500,490),(500,555)],'1 → 0..1')
d.line([(660,430),(845,430),(845,535)],'1 → 0..1',label_at=(780,412))
d.save()

d=Diagram('08-uml-objects','UML — пример объектов перед бурением',1000,590)
d.box('g',35,95,280,155,'store : GameStore\n---\nstate = session\nscreen = GEOLOGIST',kind='object',fill='#dcefe9')
d.box('s',385,95,280,170,'session : GameState\n---\nB_rem = 90\nboreholes = 2\ns_best = 35; f_best = 18\nkeptD_j = [segment]',kind='object')
d.box('o',730,95,240,170,'order : OrderPublicState\n---\nW = 100; L = 2\nB = 152; F = 30\ntier = 1',kind='object')
d.box('iv',385,380,280,125,'segment : Interval\n---\nx0 = 25; x1 = 60',kind='object')
d.box('snap',35,385,280,120,'view : UiSnapshot\n---\ntruth = null\nscreen = GEOLOGIST',kind='object')
d.line([(315,175),(385,175)],'state',arrow='none')
d.line([(665,175),(730,175)],'activeOrder',arrow='none')
d.line([(525,265),(525,380)],'keptD_j[0]',arrow='none')
d.line([(175,250),(175,385)],'getSnapshot()')
d.box('note',730,390,240,115,'Учебный пример значений;\nне результат конкретного seed.',fill='#fff5df')
d.save()

d=Diagram('09-uml-sequence','UML — последовательность полного заказа',1000,840)
xs=[90,280,500,710,910]
for i,label in enumerate(['Игрок','UI','GameStore','core','Persistence']):
    d.box(str(i),xs[i]-75,55,150,55,label)
    d.line([(xs[i],110),(xs[i],810)],dashed=True,arrow='none')
messages=[(0,1,'Выбрать контракт'),(1,2,'selectOrder(id)'),(2,3,'generateOrderPair(seed, tier)'),(3,2,'publicOrder + truth'),(0,1,'Зонды, области, маяки'),(1,2,'Действия Картографа / ACO'),(2,3,'playerNarrow / stepAco'),(2,3,'unrollPathTo1D → D_j, f(s)'),(0,1,'Участки и точки бурения'),(1,2,'proceedToGeologist / drillAt'),(2,3,'seedEndpoints / playerDrill'),(0,1,'Температура, LOCK, шаг'),(1,2,'runAnnealStep / finishAnnealing'),(2,3,'annealStep / validateOrder'),(3,2,'ValidationResult'),(0,1,'Зафиксировать результат'),(1,2,'confirmValidationResult'),(2,4,'savePersistedMeta(JSON)'),(2,1,'UiSnapshot: RESULT')]
for k,(a,b,label) in enumerate(messages):
    y=145+k*34
    d.line([(xs[a],y),(xs[b],y)],label,dashed=(a==3 or (a==2 and b==1)),label_at=((xs[a]+xs[b])/2,y-7))
d.save()

d=Diagram('10-uml-states','UML — состояния игрового заказа',1000,740)
d.box('start',35,80,24,24,'',kind='start',fill='#34465a')
states=[('work',110,65,'WORKSHOP'),('order',430,65,'ORDER_CARD'),('cart',750,65,'CARTOGRAPHER'),('prune',750,275,'PRUNE'),('geo',430,275,'GEOLOGIST'),('ann',110,275,'ANNEALING'),('val',110,510,'VALIDATION'),('result',430,510,'RESULT')]
for key,x,y,label in states:d.box(key,x,y,200,80,label,kind='state')
d.line([(59,92),(110,105)])
d.line([(310,105),(430,105)],'selectOrder')
d.line([(630,105),(750,105)],'startOrderExpedition')
d.line([(850,145),(850,275)],'finishCartographer\n[трасса и D_j есть]',label_at=(815,205))
d.line([(750,315),(630,315)],'proceedToGeologist',label_at=(690,300))
d.line([(430,315),(310,315)],'finishGeologist',label_at=(370,300))
d.line([(210,355),(210,510)],'finishAnnealing\n/ validateOrder',label_at=(300,425))
d.line([(310,550),(430,550)],'confirmValidationResult',label_at=(375,535))
d.line([(530,590),(530,690),(65,690),(65,170),(210,170),(210,145)],'finishResultToWorkshop',label_at=(300,680))
d.line([(110,550),(70,550),(70,460),(530,460),(530,355)],'retryFromValidation(GEOLOGIST)\n[апгрейд, провал, !retryUsed]',dashed=True,label_at=(560,430))
d.line([(110,530),(90,530),(90,370),(130,370),(130,355)],'retry ANNEALING',dashed=True,label_at=(98,395))
d.box('note',665,505,300,115,'Зонды, бурение и шаги отжига —\nдействия внутри состояния.\nВозврат в мастерскую доступен\nиз экспедиции; попытка сбрасывается.',fill='#fff5df')
d.save()

d=Diagram('11-ui-wireframes','Схематические макеты экранов',1000,650)
for j,title in enumerate(['Картограф + ACO','Геолог','Терраса 5×5']):
    x=20+j*330
    d.box(f'frame{j}',x,70,310,505,title,kind='boundary',fill='#ffffff')
    d.box(f'top{j}',x+15,115,280,50,'Заказ | бюджет | режим')
    d.box(f'view{j}',x+15,185,170,225,['Карта SVG\nКлетки\nМаяки\nТрасса','Профиль SVG\nПробы\nМиноранта\nИнтервалы','Сетка SVG\nМодули\nСвязи\nLOCK'][j],fill='#dcefe9')
    d.box(f'controls{j}',x+195,185,100,225,['Зонд\nСужение\nРежим роя','Бурение\nЦена\nРазрыв','Нагрев\nШаг\nЖурнал'][j])
    d.box(f'console{j}',x+15,435,280,65,'ОПТИМА: результат действия')
    d.box(f'next{j}',x+15,515,280,40,'Переход к следующему этапу')
d.save()

d=Diagram('12-game-loop','Игровой и учебный цикл',1000,560)
for key,x,y,label in [('w',30,95,'Заказ и цель'),('a',375,95,'Решение игрока'),('f',720,95,'Измерение и отклик'),('v',720,355,'Проверка 4 критериев'),('r',375,355,'Разбор ошибок'),('p',30,355,'XP, улучшения, новый тир')]:d.box(key,x,y,250,95,label,fill='#dcefe9')
for pts,label in [([(280,142),(375,142)],''), ([(625,142),(720,142)],''), ([(845,190),(845,355)],'Все этапы'), ([(720,403),(625,403)],''), ([(375,403),(280,403)],''), ([(155,355),(155,190)],'Следующий заказ'), ([(845,95),(845,50),(500,50),(500,95)],'Новое действие')]:d.line(pts,label)
d.save()

for num,label,action,decision in [
 ('13','Картограф','Измерить / выбрать области;\nразделить каждую на 2×2','Чистая площадка?'),
 ('14','ACO','Вычислить вероятности;\nпостроить пути; обновить феромон','Волны исчерпаны?'),
 ('15','Пиявский','Найти min R; выбрать x*;\nизмерить f; обновить пробы','Разрыв ≤ 1.25\nили нет бюджета?'),
 ('16','Отжиг','Обменять модули; принять\nпо ΔE и exp(−ΔE/T); остудить','Достигнут лимит\nшагов?')]:
    d=Diagram(num+'-algorithm',f'Блок-схема метода: {label}',800,760)
    d.box('start',310,55,180,45,'Начало',kind='state')
    d.box('input',225,140,350,70,'Вход: данные этапа,\nпараметры, состояние',kind='input')
    d.box('step',225,260,350,90,action)
    d.box('check',260,400,280,120,decision,kind='diamond',fill='#fff5df')
    d.box('out',225,590,350,65,'Выход: решение и метрики',kind='input')
    d.box('end',310,690,180,45,'Конец',kind='state')
    for a,b in [((400,100),(400,140)),((400,210),(400,260)),((400,350),(400,400)),((400,655),(400,690))]: d.line([a,b])
    d.line([(400,520),(400,590)],'Да',label_at=(425,560))
    d.line([(260,460),(100,460),(100,305),(225,305)],'Нет',label_at=(130,440))
    d.save()

print(f'Generated {len(list(OUT.glob("*.svg")))} SVG and drawio pairs')
