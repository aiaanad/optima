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
// Update the imported deck in place; keep all formula PNGs and native diagrams.
const {makeSpeakerNotesParagraphs}=await import(pathToFileURL(path.join(skill,'container_tools/artifact_tool_utils.mjs')));
const content=JSON.parse(await fs.readFile(path.join(root,'.cache/optima-presentation-build/script.json'),'utf8'));
for(let i=0;i<10;i++){
 const s=slide(i+1),n=content[i];
 s.speakerNotes.text=makeSpeakerNotesParagraphs({cues:[...(n.seconds?[`Ориентир: ${n.seconds} секунд`]:[]),n.speech,...(n.extra?[n.extra]:[])],sources:n.sources});
}
shape(slide(5),'Figure qualification').text='Учебный пример: L = 1. В релизе L = 1,6; нижняя оценка относится к сохранённым интервалам';
shape(slide(6),'Figure qualification').text='Учебный расчёт. Сдача — после полного цикла; в №09–15 требуется устойчивость соседства';
shape(slide(8),'Criterion detail 1').text='Допуск, склон; в №06–15 — разрыв оценки';
shape(slide(8),'Verification scope').text='53 теста / 11 файлов · контрольные маршруты на 19 сценариях';
shape(slide(8),'Figure qualification').text='Для террасы также нужны полный цикл и, в №09–15, устойчивость соседства. Учебный эффект ещё не измерен';
const last=slide(10);
last.shapes.items.filter(x=>x.name==='Panel heading')[3].text='Пиявский в релизе';
shape(last,'Limitation 3').text='L = 1,6 обоснована; оценка только на оставленных интервалах';

for(const number of [...changed].sort((a,b)=>a-b)){
 const s=p.slides.items[number-1];
 const image=await p.export({slide:s,format:'png',scale:1});
 await fs.writeFile(path.join(build,`slide-${number}.png`),new Uint8Array(await image.arrayBuffer()));
}
await fs.writeFile(path.join(build,'after.json'),JSON.stringify(p.toProto()));
const candidate=path.join(build,'candidate-release.pptx');
await (await PresentationFile.exportPptx(p)).save(candidate);
const filename=process.env.FINAL_FILENAME??'optima-optimization-release-review.pptx';
const finalPath=path.join(root,'docs/presentation/output',filename);
const result=await finalizePresentation({workspaceDir:root,candidatePath:candidate,finalPath,pythonExecutable:python,
 sourcePresentationPath:backup,
 integrityValidatorPath:path.join(skill,'container_tools/inspect_presentation_package_integrity.py'),
 layoutValidatorPath:path.join(skill,'container_tools/inspect_presentation_layout_geometry.py'),
 layoutArgs:['--expected-slide-size-emu','12192000,6858000','--validate-bullet-geometry','--cover-role','preserve'],
 fontPolicy:{basis:'reference',families:['Arial'],referencePath:backup,referenceSha256:sourceHash},verifyArtifactToolImport:true,
 receiptPath:path.join(build,`${filename}.validation.json`)});
console.log(JSON.stringify({finalPath,slides:p.slides.items.length,changed:[...changed],validated:result.packageIntegrity.status==='pass'}));
