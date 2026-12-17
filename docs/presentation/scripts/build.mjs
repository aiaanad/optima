import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const modules = process.env.RUNTIME_NODE_MODULES;
const skill = process.env.PRESENTATION_SKILL_DIR;
const python = process.env.RUNTIME_PYTHON;
if (!modules || !skill || !python) throw new Error('Set RUNTIME_NODE_MODULES, PRESENTATION_SKILL_DIR and RUNTIME_PYTHON to the installed presentation runtime');
const { Presentation, PresentationFile } = await import(pathToFileURL(path.join(modules, '@oai/artifact-tool/dist/artifact_tool.mjs')));
const { defineLayoutSlot, fillLayoutSlot, addSlideNumber } = await import(pathToFileURL(path.join(skill, 'container_tools/native_layout_slots.mjs')));
const { makeSpeakerNotesParagraphs, resolvePresentationFont, finalizePresentation } = await import(pathToFileURL(path.join(skill, 'container_tools/artifact_tool_utils.mjs')));

const build = path.join(root, '.cache/optima-presentation-build');
const out = path.join(root, 'docs/presentation/output');
await fs.mkdir(build, { recursive: true });
await fs.mkdir(out, { recursive: true });
const FONT = resolvePresentationFont({ sourceFont: 'Arial' });
const C = { ink:'#292721', muted:'#6F746D', paper:'#FAFAF6', teal:'#16796F', mint:'#D7E9DE', sand:'#EFDFB8', amber:'#97682A', red:'#B85041', pale:'#ECEEE8', line:'#C7CFC4', dark:'#171B17', cream:'#F5EEDC' };
const presentation = Presentation.create({slideSize:{width:1280,height:720}});
const master = presentation.masters.add('Body master');
const layout = presentation.layouts.add('Algorithm explanation');
layout.setParentLayoutId(master.id);
const titleSlot = defineLayoutSlot(layout,{name:'Title',type:'title',index:0,position:{left:60,top:44,width:1160,height:62},style:{typeface:FONT,fontSize:'32pt',bold:true,color:C.ink,insets:0}});
const subSlot = defineLayoutSlot(layout,{name:'Subtitle',type:'subtitle',index:1,position:{left:60,top:118,width:1150,height:64},style:{typeface:FONT,fontSize:'19pt',color:C.muted,insets:0}});
addSlideNumber(master,{position:{left:1170,top:675,width:50,height:25},style:{typeface:FONT,fontSize:'11pt',color:C.muted,alignment:'right',insets:0}});

const script=[];
const headingRecords=[];
const sources={
 task:'ОПТИМА: release/docs/GDD.md; release/src/state/expedition.ts, validate; релиз 1f851fd',
 chain:'ОПТИМА: release/src/state/expedition.ts; release/src/core/route.ts, profile.ts и board.ts',
 map:'ОПТИМА: release/src/core/cartographer.ts и route.ts; prototype/src/core/aco.ts; release/docs/ALGORITHMS.md',
 geo:'ОПТИМА: release/src/core/profile.ts; prototype/src/core/geologist.ts, computeIntervalsState; release/docs/ALGORITHMS.md; учебный материал «Метод Пиявского (1).pdf», с. 3–6',
 anneal:'ОПТИМА: release/src/core/board.ts; prototype/src/core/annealing.ts; release/src/core/criteria.ts',
 tests:'ОПТИМА: release/test/, prototype/test/; release/docs/METRICS.md; 53 теста из 11 файлов на 1f851fd',
 limits:'ОПТИМА: release/src/core/profile.ts (L=1.6, profile, audit); release/src/core/criteria.ts; release/docs/METRICS.md',
};

function box(s,name,x,y,w,h,fill='none',line=C.line,geometry='rect') {
 return s.shapes.add({name,geometry,position:{left:x,top:y,width:w,height:h},fill,line:{fill:line,width:line==='none'?0:1.5}});
}
function text(s,name,value,x,y,w,h,size=22,color=C.ink,bold=false,align='left') {
 const t=box(s,name,x,y,w,h,'none','none','textbox');
 t.text=value;
 t.text.style={typeface:FONT,fontSize:`${size}pt`,color,bold,alignment:align,verticalAlignment:'top',insets:0,autoFit:'none',wrap:'square'};
 if (/^(Title|Subtitle|Panel heading)/.test(name)) headingRecords.push({name,text:value});
 return t;
}
function line(s,name,pts,color=C.ink,width=2,dashed=false,arrow=false) {
 const xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]);
 const x=Math.min(...xs),y=Math.min(...ys),w=Math.max(1,Math.max(...xs)-x),h=Math.max(1,Math.max(...ys)-y);
 const commands=pts.map((p,i)=>({[i?'lineTo':'moveTo']:{x:p[0]-x,y:p[1]-y}}));
 s.shapes.add({name,geometry:'custom',position:{left:x,top:y,width:w,height:h},fill:'none',line:{fill:color,width,style:dashed?'dash':'solid'},customPaths:[{width:w,height:h,commands}]});
 if (arrow) {
  const [a,b]=pts.slice(-2);const dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy),ux=dx/l,uy=dy/l;
  const p1=[b[0]-12*ux-5*uy,b[1]-12*uy+5*ux],p2=[b[0]-12*ux+5*uy,b[1]-12*uy-5*ux];
  const ax=Math.min(b[0],p1[0],p2[0]),ay=Math.min(b[1],p1[1],p2[1]),aw=Math.max(1,Math.max(b[0],p1[0],p2[0])-ax),ah=Math.max(1,Math.max(b[1],p1[1],p2[1])-ay);
  s.shapes.add({name:`${name} arrow`,geometry:'custom',position:{left:ax,top:ay,width:aw,height:ah},fill:color,line:{fill:color,width:0},customPaths:[{width:aw,height:ah,commands:[{moveTo:{x:b[0]-ax,y:b[1]-ay}},{lineTo:{x:p1[0]-ax,y:p1[1]-ay}},{lineTo:{x:p2[0]-ax,y:p2[1]-ay}},{close:{}}]}]});
 }
}
function dot(s,name,x,y,r=6,color=C.teal){return box(s,name,x-r,y-r,r*2,r*2,color,'none','ellipse');}
function body(title,subtitle=''){
 const s=presentation.slides.add({layoutId:layout.id});s.background.fill=C.paper;
 fillLayoutSlot(s,titleSlot,title);headingRecords.push({name:'Title',text:title});
 if(subtitle){fillLayoutSlot(s,subSlot,subtitle);headingRecords.push({name:'Subtitle',text:subtitle});}
 return s;
}
function notes(s,title,seconds,speech,refs,extra=''){
 s.speakerNotes.text=makeSpeakerNotesParagraphs({cues:[...(seconds?[`Ориентир: ${seconds} секунд`]:[]),speech,...(extra?[extra]:[])],sources:refs});
 script.push({slide:script.length+1,title,seconds,speech,extra,sources:refs});
}
function caption(s,t){text(s,'Figure qualification',t,60,625,1140,35,13,C.muted);}

// 1. Academic title page. The mathematical talk uses a plain editable cover.
{
 const s=presentation.slides.add();s.background.fill=C.dark;
 text(s,'Title','ОПТИМА // ТЕТИС-7',60,155,1160,100,51,C.cream,true);
 text(s,'Subtitle','Четыре метода в проекте террасы',64,275,1110,70,29,'#7ED8C4');
 text(s,'Academic context','Проект по методам оптимизации',64,365,1100,45,20,C.cream);
 text(s,'Authors','Данилова Айаана Васильевна\nЧуприн Сергей Александрович',64,480,1120,85,21,C.cream);
 const d=text(s,'Date','17 декабря 2026 года',64,630,900,35,16,'#B6BDB0');d.text.style={typeface:FONT,fontSize:'16pt',italic:true,color:'#B6BDB0',insets:0};
 notes(s,'ОПТИМА // ТЕТИС-7',15,'Мы разработали ОПТИМУ, браузерную обучающую игру о строительстве террас на планете Тетис-7. В релизе пятнадцать заказов и четыре испытания. В каждом игрок применяет четыре метода оптимизации. Покажем, какую задачу решает каждый метод и как результаты одного этапа меняют условия следующего.',[sources.task]);
}
// 2. Coupled decision problem, not an asserted global optimum.
{
 const s=body('Нужно построить допустимую террасу','Площадка, трасса трубы, опора и размещение модулей связаны общим бюджетом');
 text(s,'Objective','Игрок выбирает',60,225,475,48,27,C.teal,true);
 text(s,'Decision variables','P: площадку\nγ: путь трубы\ns: точку опоры на пути\nM: раскладку модулей',60,295,540,230,25);
 text(s,'Constraint heading','Заказ принимается при выполнении ограничений',690,225,520,80,25,C.ink,true);
 text(s,'Constraints','Хватает на монтаж\nГрунт и опора допустимы\nРаскладка достигла цели',690,340,520,165,25);
 text(s,'Sequential nature','Последовательный поиск допустимого проекта',60,565,1120,50,24,C.teal,true);
 notes(s,'Постановка задачи',25,'В заказе нужно выбрать площадку, провести к ней воду, найти надёжную опору вдоль трубы и разместить модули террасы. Мы ищем допустимый проект при ограниченном бюджете. У него несколько связанных критериев: пригодность грунта, стоимость пути, качество опоры и энергия раскладки. Более удачное решение одного этапа сохраняет ресурсы и улучшает условия остальных.',[sources.task,sources.chain]);
}
// 3. Native editable process diagram.
{
 const s=body('Результат каждого метода задаёт следующий этап','Связь проходит через данные задачи и остаток бюджета');
 const stages=[['Сужение сетки','Области\nи площадка'],['Муравьиный\nалгоритм','Путь γ\nи стоимость'],['Метод\nПиявского','Опора s\nи лучший замер'],['Имитация\nотжига','Раскладка M\nи энергия E']];
 stages.forEach((v,i)=>{
  const x=60+i*300;
  const b=box(s,`Stage ${i+1}`,x,245,250,130,'#F1F4ED',C.teal);
  text(s,'Panel heading',v[0],x+16,267,218,90,25,C.ink,true,'center');
  text(s,`Stage ${i+1} output`,v[1],x,410,250,100,23,C.teal,false,'center');
  if(i<3)line(s,`Stage ${i+1} to ${i+2}`,[[x+255,310],[x+290,310]],C.teal,3,false,true);
 });
 text(s,'Coupling explanation','Трасса превращает карту в одномерный профиль f(s)',60,555,1160,45,24,C.ink);
 notes(s,'Связь методов',30,'Сначала сужение сетки оставляет перспективные области и площадку. Муравьиный алгоритм строит трассу. Затем мы разворачиваем её в одномерную координату: получается профиль стоимости опоры и набор разрешённых интервалов. По этому профилю работает Пиявский. Его лучшая точка, состояние грунта и оставшиеся деньги входят в задачу отжига. Поэтому методы обмениваются результатами внутри вычислений, а не только встречаются на итоговом экране.',[sources.chain,sources.map]);
}
// 4. Two method-specific visual explanations.
{
 const s=body('Карта и ACO определяют область поиска опоры');
 text(s,'Panel heading','Сужение сетки',60,175,500,45,26,C.teal,true);
 text(s,'Panel heading','Муравьиный алгоритм',690,175,520,45,26,C.teal,true);
 const x=70,y=255,z=71;
 const colors=[C.sand,C.mint,C.pale,C.pale,C.pale,C.mint,C.sand,C.pale,C.pale,C.sand,C.mint,C.pale,C.pale,C.pale,C.pale,C.pale];
 for(let r=0;r<4;r++)for(let c=0;c<4;c++)box(s,`Map cell ${r}-${c}`,x+c*z,y+r*z,z-3,z-3,colors[r*4+c],C.line);
 box(s,'Retained region',x+z,y+z,z-3,z-3,'none',C.teal);
 for(let r=0;r<2;r++)for(let c=0;c<2;c++)box(s,`Independent child ${r}-${c}`,430+c*66,330+r*66,62,62,r===0&&c===1?C.mint:C.sand,C.line);
 line(s,'Narrowing',[[360,360],[414,360]],C.teal,3,false,true);
 text(s,'2x2 label','2×2',405,270,150,40,23,C.teal,true,'center');
 text(s,'Map explanation','Сохраняем до K областей\nКаждую делим независимо',60,555,560,70,21);
 const gx=705,gy=260,cell=47;
 for(let r=0;r<5;r++)for(let c=0;c<9;c++)box(s,`ACO terrain ${r}-${c}`,gx+c*cell,gy+r*cell,cell-2,cell-2,r>0&&r<4&&c>1&&c<7?C.sand:'#F0F3EB',C.line);
 line(s,'Viscous shortcut',[[gx+22,gy+117],[gx+398,gy+117]],C.red,4,true,true);
 line(s,'Clean bypass',[[gx+22,gy+117],[gx+22,gy+22],[gx+398,gy+22],[gx+398,gy+117]],C.teal,5,false,true);
 dot(s,'Source',gx+22,gy+117,8,C.ink);dot(s,'Terrace pad',gx+398,gy+117,8,C.teal);
 text(s,'Source label','S',gx-2,gy+137,45,30,18,C.ink,true);
 text(s,'Pad label','P',gx+385,gy+137,45,30,18,C.ink,true);
 text(s,'Bog label','Вязкий грунт',gx+110,gy+165,230,35,18,C.amber,true);
 text(s,'ACO explanation','Маяк и режим разведки\nпомогают уйти с дорогого пути',690,555,540,70,21);
 caption(s,'Схематический пример карты и маршрутов, без численных результатов заказа');
 notes(s,'Сужение сетки и ACO',50,'Картограф исследует грунт и сохраняет до K перспективных областей. Каждая область делится на четыре части и остаётся независимой. Так можно отделить чистый карман от скрытой скалы. Следом ACO ищет путь по графу проходимых клеток. Муравьи учитывают феромон и оценку стоимости перехода. Геометрически короткая дорога через вязкий ил может стоить дороже обхода. Игрок ставит маяк и включает разведку, чтобы ослабить старый след. Выбранная трасса определяет профиль опоры, а оставленные области задают допустимые интервалы для следующего этапа.',[sources.map,sources.chain], 'Слева и справа учебные схемы. Не выдавать рисунки за снимок конкретного seed.');
}
// 5. Exact toy example of Piyavskii, separate from the release landscape.
{
 const s=body('Пиявский выбирает пробу по нижней оценке','Для каждого интервала считаем R и исследуем интервал с минимальным R');
 const X=v=>85+v*52,Y=v=>520-v*35;
 line(s,'s axis',[[85,540],[650,540]],C.ink,2,false,true);
 line(s,'f axis',[[85,540],[85,220]],C.ink,2,false,true);
 text(s,'s label','s',640,550,40,35,19);
 text(s,'f label','f',62,212,30,35,19);
 line(s,'Lower envelope',[[X(0),Y(8)],[X(6),Y(2)],[X(10),Y(6)]],C.teal,4);
 for(const [a,b,name] of [[0,8,'a'],[10,6,'b']]){dot(s,`${name} sample`,X(a),Y(b),7,C.ink);text(s,`${name} endpoint`,`(${a}; ${b})`,X(a)-25,Y(b)-43,115,35,18);}
 line(s,'Lower bound guide',[[85,Y(2)],[X(6),Y(2)]],C.line,1.5,true);
 dot(s,'Next sample',X(6),Y(2),9,C.red);
 text(s,'Next sample label','s* = 6',X(6)-57,Y(2)+22,155,40,24,C.red,true);
 text(s,'Lower bound label','R = 2',115,Y(2)-45,155,35,21,C.teal,true);
 text(s,'Formula R','R = (f(a) + f(b) − L(b−a)) / 2',700,235,520,70,23,C.ink);
 text(s,'Formula point','s* = (a+b)/2 + (f(a)−f(b))/(2L)',700,340,520,85,23,C.ink);
 text(s,'Known inputs','Пример: a = 0, b = 10\nf(a) = 8, f(b) = 6, L = 1',700,450,520,90,22,C.muted);
 caption(s,'Учебный пример f(s) = |s−6| + 2. Теоретическая нижняя оценка требует корректной L');
 notes(s,'Метод Пиявского',55,'Пиявский работает с функцией стоимости опоры вдоль трассы. По двум соседним измерениям и константе Липшица строится нижняя оценка. Мы выбираем интервал с наименьшим R и измеряем функцию в точке пересечения двух прямых. Здесь приведён отдельный простой пример: значения на концах равны восьми и шести, длина интервала десять, L равна единице. Получаем R равное двум и следующую пробу в точке шесть. После нового измерения оценки пересчитываются. В игре игрок сам выбирает точку, а близость к рекомендации даёт скидку на бурение. Теоретическая гарантия требует корректной L. В релизе профиль построен из сглаженных конусов с обоснованной L, равной 1,6. Оценка действует на оставленных интервалах; отброшенные участки она не покрывает.',[sources.geo,sources.limits,'Учебный пример рассчитан аналитически: (8+6−10)/2=2; (0+10)/2+(8−6)/(2×1)=6']);
}
// 6. Native discrete layout plus analytically verified acceptance example.
{
 const s=body('Отжиг ищет раскладку модулей с меньшей энергией','Игрок меняет температуру и фиксирует удачные модули через LOCK');
 const x=75,y=230,z=66;
 for(let r=0;r<5;r++)for(let c=0;c<5;c++)box(s,`Terrace cell ${r}-${c}`,x+c*z,y+r*z,z-3,z-3,'#F0F3EB',C.line);
 const ms=[['В',0,2,C.sand],['Т',1,1,C.mint],['О',2,1,'#C9DEE5'],['С',1,3,'#EEDD9E'],['Х',3,2,'#DACDDC']];
 for(const [label,c,r,fill]of ms){box(s,`Module ${label}`,x+c*z+3,y+r*z+3,z-9,z-9,fill,C.teal);text(s,`Module ${label} label`,label,x+c*z+17,y+r*z+14,40,40,25,C.ink,true);}
 text(s,'Lock label','LOCK',x+z+3,y+z-22,100,30,14,C.teal,true);
 text(s,'Terrace illustration label','Схема 5×5',75,580,420,40,22,C.teal,true);
 text(s,'Energy rule','Улучшение принимаем',540,220,650,45,27,C.ink,true);
 text(s,'Uphill rule','Ухудшение при ΔE > 0:',540,295,650,45,25,C.ink);
 text(s,'Metropolis formula','p = exp(−ΔE / T)',540,350,650,60,31,C.teal,true);
 text(s,'Hot example','ΔE = 6, T = 12:  p ≈ 61%',540,445,650,45,25,C.ink);
 text(s,'Cold example','ΔE = 6, T = 2:    p ≈ 5%',540,505,650,45,25,C.ink);
 caption(s,'Иллюстративная раскладка и учебный расчёт вероятностей. При сдаче нужны E ≤ Eцель и T ≤ 8');
 notes(s,'Имитация отжига',45,'Последний метод решает дискретную задачу: размещает модули террасы на поле пять на пять. Энергия учитывает полезность модулей, их соседство и условия предыдущих этапов. Алгоритм предлагает перестановки. Улучшение принимается, а ухудшение может приниматься с вероятностью экспонента от минус дельта E, делённой на температуру. Для ухудшения на шесть единиц при температуре двенадцать вероятность около шестидесяти одного процента, а при температуре два около пяти. Так нагрев помогает выходить из локальных минимумов. Один игровой цикл содержит пять попыток. Для сдачи нужен завершённый цикл, энергетическая цель и температура не выше восьми; в поздних заказах — ещё устойчивое соседство модулей.',[sources.anneal,'Аналитический расчёт: exp(−6/12)=0.60653066; exp(−6/2)=0.04978707. Округление до целого процента.']);
}
// 7. Mathematical dependencies that change later optimization tasks.
{
 const s=body('Ранние решения меняют затраты и энергию террасы','Связь методов сохраняется на каждом шаге расчёта');
 const rows=[['Области и трасса','Задают D_j и профиль f(s)'],['Ширина оставленных D_j','Влияет на цену каждой скважины'],['Опора и стоимость трассы','Входят в контекст энергии E'],['Экономия бюджета','Уменьшает энергию раскладки']];
 rows.forEach(([a,b],i)=>{const y=215+i*90;text(s,`Coupling input ${i}`,a,60,y,495,60,24,C.ink,true);line(s,`Dependency ${i}`,[[570,y+20],[635,y+20]],C.teal,2.5,false,true);text(s,`Coupling output ${i}`,b,665,y,550,70,24,C.teal);});
 text(s,'Savings contribution','Вклад экономии:  −0.35 × max(0, Bостаток − переплата − монтаж)',60,600,1150,40,20,C.muted);
 notes(s,'Как связаны критерии',35,'Связь можно проследить и в формулах. Если оставить слишком много интервалов, каждое бурение становится дороже. Если трасса проходит через ил, появляется переплата за трубу. Эти расходы уменьшают экономию, которая снижает энергию раскладки. Качество опоры и стоимость трассы тоже входят в контекст отжига. Поэтому хороший поиск на последнем этапе не отменяет последствий плохой карты или маршрута. При этом последовательное улучшение ещё не доказывает оптимальность всего сочетания решений.',[sources.chain,'ОПТИМА: release/src/core/profile.ts, price; release/src/state/expedition.ts, remaining и context; prototype/src/core/annealing.ts, evaluateTerraceEnergy']);
}
// 8. Close with the actual acceptance conditions and evidence scope.
{
 const s=body('Результат проверяем по четырём критериям');
 const labels=[['Бюджет','Хватает на монтаж после переплаты'],['Точность опоры','Допуск, склон; в №06–15 — разрыв оценки'],['Среда','Чистая площадка и допустимая трасса'],['Терраса','E ≤ Eцель и T ≤ 8']];
 labels.forEach(([a,b],i)=>{const y=185+i*92;dot(s,`Criterion ${i}`,78,y+18,7,C.teal);text(s,'Panel heading',a,110,y,310,45,26,C.ink,true);text(s,`Criterion detail ${i}`,b,460,y,730,60,23);});
 text(s,'Verification scope','53 теста / 11 файлов · контрольные маршруты на 19 сценариях',60,585,1160,43,21,C.teal,true);
 caption(s,'Для террасы также нужны полный цикл и, в №09–15, устойчивость соседства. Учебный эффект ещё не измерен');
 notes(s,'Результат и проверка',25,'Релиз содержит пятнадцать заказов и четыре испытания. Приёмка проверяет бюджет, опору, среду и террасу. В поздних заказах добавляются ограничение разрыва оценки и устойчивое соседство модулей. Проходят пятьдесят три теста из одиннадцати файлов, включая контрольные маршруты на девятнадцати сценариях. Это подтверждает поведение модели; глобальная оптимальность проекта и учебный эффект пока не доказаны.',[sources.task,sources.tests,sources.limits]);
}
// 9. Hidden reference slide, omitted from the timed talk and from its PDF.
{
 const s=body('Вероятности переходов в ACO','Феромонный след и эвристика задают выбор следующего ребра');s.hidden=true;
 text(s,'Panel heading','Вероятность перехода',60,220,1100,45,28,C.teal,true);
 text(s,'ACO probability','P(u,v) = τ(u,v)^α × η(u,v)^β / Σ τ(u,w)^α × η(u,w)^β',60,300,1160,70,25);
 text(s,'Parameter explanation','τ: феромонный след\nη: эвристическая привлекательность перехода\nα и β: вклад памяти и эвристики',60,405,1150,150,24);
 caption(s,'Сумма берётся по допустимым соседям w. Стоимость ребра учитывает пригодность и вязкость грунта');
 notes(s,'Дополнение: ACO',0,'Муравей выбирает следующее ребро вероятностно. Феромон отражает накопленный опыт, а эвристика учитывает стоимость перехода и направление. После волны феромон испаряется и пополняется на найденных путях. Игровые режимы меняют параметры исследования и закрепления. Маяк направляет поиск, но не гарантирует кратчайший маршрут.',[sources.map]);
}
// 10. Hidden reference slide on guarantees and the numerical implementation.
{
 const s=body('Границы гарантий методов','Отделяем свойства математического метода от текущей игровой реализации');s.hidden=true;
 const rows=[['Сужение','Перспективная область может быть отброшена'],['ACO и отжиг','Конечный стохастический поиск без гарантии оптимума'],['Пиявский в теории','Требует корректной константы Липшица'],['Пиявский в релизе','L = 1,6 обоснована; оценка только на D_kept']];
 rows.forEach(([a,b],i)=>{const y=220+i*94;text(s,'Panel heading',a,60,y,365,65,24,C.ink,true);text(s,`Limitation ${i}`,b,470,y,740,75,24,C.teal);});
 notes(s,'Дополнение: гарантии',0,'В релизе стоимость — нижняя огибающая сглаженных конусов. Их наклон ограничен 1,6, и параметр s — длина вдоль ломаной трассы, поэтому та же константа Липшица подходит для профиля. Эталон на исходных интервалах вычисляется по концам и проекциям центров впадин на звенья. Нижняя оценка Пиявского относится только к сохранённым интервалам. Малый разрыв не доказывает, что в отброшенной области нет лучшей опоры; итоговая проверка отдельно учитывает точность и склон.',[sources.limits,sources.geo]);
}

for(const h of headingRecords)if(h.text.endsWith('.'))throw new Error(`Heading ends in period: ${h.text}`);
await fs.writeFile(path.join(build,'script.json'),JSON.stringify(script,null,2));
const markdown=['# Текст выступления: ОПТИМА // ТЕТИС-7','',
'Основной рассказ: **4 минуты 40 секунд**, 8 слайдов. Слайды 9–10 запасные и скрыты в режиме показа PowerPoint. Тайминг ориентировочный: перед защитой прочитайте текст вслух с секундомером.','',
'Участники: Данилова Айаана Васильевна, Чуприн Сергей Александрович. Текст можно произносить одному человеку или разделить при репетиции. Распределение работы над проектом не предполагается.','',
'| Слайд | Тема | Время |','|---|---|---|',...script.slice(0,8).map(x=>`| ${x.slide} | ${x.title} | ${x.seconds} с |`),'',
...script.flatMap(x=>[`## Слайд ${x.slide}. ${x.title}`, '',x.speech,'',...(x.extra?[`*Подсказка докладчику: ${x.extra}*`,'']:[])])].join('\n');
await fs.writeFile(path.join(root,'docs/presentation/speaker-notes.md'),markdown.trimEnd()+'\n');

if(process.env.CONTENT_ONLY==='1')process.exit(0);
const candidate=path.join(build,'candidate.pptx');
await (await PresentationFile.exportPptx(presentation)).save(candidate);
await fs.writeFile(path.join(build,'presentation.json'),JSON.stringify(presentation.toProto()));
for (let i=0;i<presentation.slides.items.length;i++){
 const slide=presentation.slides.items[i];
 const png=await presentation.export({slide,format:'png',scale:1});
 await fs.writeFile(path.join(build,`slide-${i+1}.png`),new Uint8Array(await png.arrayBuffer()));
 const l=await slide.export({format:'layout'});await fs.writeFile(path.join(build,`slide-${i+1}.layout.json`),await l.text());
}
const finalPath=path.join(out,process.env.FINAL_FILENAME ?? 'optima-optimization.pptx');
const result=await finalizePresentation({workspaceDir:root,candidatePath:candidate,finalPath,pythonExecutable:python,
 integrityValidatorPath:path.join(skill,'container_tools/inspect_presentation_package_integrity.py'),
 layoutValidatorPath:path.join(skill,'container_tools/inspect_presentation_layout_geometry.py'),
 layoutArgs:['--expected-slide-size-emu','12192000,6858000','--validate-bullet-geometry'],
 fontPolicy:{basis:'design',families:[FONT]},verifyArtifactToolImport:true,receiptPath:path.join(build,`${path.basename(finalPath)}.validation.json`)});
console.log(JSON.stringify({finalPath,validated:result.packageIntegrity.status==='pass',mainSlides:8,backupSlides:2,speechSeconds:script.slice(0,8).reduce((a,b)=>a+b.seconds,0)}));
