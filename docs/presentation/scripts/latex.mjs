// Focused edit of the existing deck: preserve slides, notes and layouts.
// Render assets with render-formulas.py first. Final output is a new validated
// file so that the original can be replaced only after visual review.
import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath,pathToFileURL } from 'node:url';

const root=fileURLToPath(new URL('../../../',import.meta.url));
const modules=process.env.RUNTIME_NODE_MODULES;
const skill=process.env.PRESENTATION_SKILL_DIR;
const python=process.env.RUNTIME_PYTHON;
if(!modules||!skill||!python)throw new Error('Set the installed presentation runtime environment variables');
const {FileBlob,PresentationFile}=await import(pathToFileURL(path.join(modules,'@oai/artifact-tool/dist/artifact_tool.mjs')));
const {finalizePresentation}=await import(pathToFileURL(path.join(skill,'container_tools/artifact_tool_utils.mjs')));
const source=path.resolve(process.argv[2]??path.join(root,'docs/presentation/output/optima-optimization.pptx'));
const build=path.join(root,'.cache/optima-formulas');
const assets=path.join(root,'docs/presentation/assets/formulas');
const metadata=JSON.parse(await fs.readFile(path.join(assets,'manifest.json'),'utf8'));
await fs.mkdir(build,{recursive:true});
const sourceBytes=await fs.readFile(source);
const sourceHash=createHash('sha256').update(sourceBytes).digest('hex');
const backup=path.join(build,`source-${sourceHash.slice(0,12)}.pptx`);
await fs.writeFile(backup,sourceBytes);
const p=await PresentationFile.importPptx(await FileBlob.load(backup));
if(p.slides.items.length!==10)throw new Error('Expected the existing 10-slide presentation');
await fs.writeFile(path.join(build,'before.json'),JSON.stringify(p.toProto()));
const changed=new Set();
function slide(number){changed.add(number);return p.slides.items[number-1];}
function shape(s,name){const result=s.shapes.items.find(x=>x.name===name);if(!result)throw new Error(`Missing source object: ${name}`);return result;}
function remove(s,...names){for(const name of names)shape(s,name).delete();}
function text(s,name,value,x,y,w,h,size=22,color='#292721',bold=false){
 const t=s.shapes.add({name,geometry:'textbox',position:{left:x,top:y,width:w,height:h},fill:'none',line:{fill:'none',width:0}});
 t.text=value;t.text.style={typeface:'Arial',fontSize:`${size}pt`,color,bold,insets:0,verticalAlignment:'top',autoFit:'none'};
 return t;
}
async function math(s,key,x,y,maxW,maxH){
 const m=metadata[key];if(!m)throw new Error(`Missing formula ${key}`);
 const scale=Math.min(maxW/m.width,maxH/m.height);
 const bytes=await fs.readFile(path.join(assets,m.file));
 s.images.add({name:`LaTeX ${key}`,blob:bytes,contentType:'image/png',alt:`LaTeX: ${m.latex}`,fit:'contain',position:{left:x,top:y,width:m.width*scale,height:m.height*scale}});
}

{
 const s=slide(5);
 remove(s,'Formula R','Formula point','Next sample label','Lower bound label','Known inputs');
 await math(s,'piyavskii-bound',695,225,530,88);
 await math(s,'piyavskii-point',695,345,530,88);
 await math(s,'sample-point',340,473,150,38);
 await math(s,'lower-bound',110,405,115,35);
 text(s,'LaTeX example heading','Пример',700,447,500,35,22,'#6F746D');
 await math(s,'known-inputs',700,491,520,80);
 await math(s,'profile',60,586,280,31);
 shape(s,'Figure qualification').text='Учебный пример. Теоретическая нижняя оценка требует корректной константы L';
}
{
 const s=slide(6);
 remove(s,'Metropolis formula','Hot example','Cold example');
 shape(s,'Uphill rule').text='Вероятность принятия ухудшения';
 await math(s,'metropolis',540,346,660,88);
 await math(s,'hot',540,450,650,48);
 await math(s,'cold',540,516,650,48);
 text(s,'Acceptance introduction','Для сдачи:',540,583,160,40,20,'#6F746D');
 await math(s,'acceptance',710,578,470,40);
 shape(s,'Figure qualification').text='Иллюстративная раскладка и учебный расчёт вероятностей';
}
{
 const s=slide(7);
 shape(s,'Coupling input 1').text='Ширина интервалов';
 shape(s,'Coupling output 0').text='Задают интервалы и профиль';
 await math(s,'path-profile',665,258,245,33);
 remove(s,'Savings contribution');
 text(s,'Savings introduction','Вклад экономии',60,588,255,42,20,'#6F746D');
 await math(s,'savings',315,579,900,58);
}
{
 const s=slide(8);
 remove(s,'Criterion detail 3');
 await math(s,'acceptance',460,460,710,50);
}
{
 const s=slide(9);
 remove(s,'ACO probability');
 await math(s,'aco-probability',60,300,550,220);
 shape(s,'Parameter explanation').position={left:680,top:305,width:540,height:250};
}

for(const number of [...changed].sort((a,b)=>a-b)){
 const s=p.slides.items[number-1];
 const image=await p.export({slide:s,format:'png',scale:1});
 await fs.writeFile(path.join(build,`slide-${number}.png`),new Uint8Array(await image.arrayBuffer()));
}
await fs.writeFile(path.join(build,'after.json'),JSON.stringify(p.toProto()));
const candidate=path.join(build,'candidate-latex.pptx');
await (await PresentationFile.exportPptx(p)).save(candidate);
const filename=process.env.FINAL_FILENAME??'optima-optimization-latex.pptx';
const finalPath=path.join(root,'docs/presentation/output',filename);
const result=await finalizePresentation({workspaceDir:root,candidatePath:candidate,finalPath,pythonExecutable:python,
 sourcePresentationPath:backup,
 integrityValidatorPath:path.join(skill,'container_tools/inspect_presentation_package_integrity.py'),
 layoutValidatorPath:path.join(skill,'container_tools/inspect_presentation_layout_geometry.py'),
 layoutArgs:['--expected-slide-size-emu','12192000,6858000','--validate-bullet-geometry','--cover-role','preserve'],
 fontPolicy:{basis:'reference',families:['Arial'],referencePath:backup,referenceSha256:sourceHash},verifyArtifactToolImport:true,
 receiptPath:path.join(build,`${filename}.validation.json`)});
console.log(JSON.stringify({finalPath,slides:p.slides.items.length,changed:[...changed],validated:result.packageIntegrity.status==='pass'}));
