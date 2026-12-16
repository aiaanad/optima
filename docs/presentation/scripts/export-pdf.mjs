import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';

const root=fileURLToPath(new URL('../../../',import.meta.url));
const python=process.env.RUNTIME_PYTHON;
const binaries=process.env.RUNTIME_BIN_DIR;
if(!binaries||!python)throw new Error('Set RUNTIME_BIN_DIR and RUNTIME_PYTHON');
const input=path.resolve(process.argv[2]??path.join(root,'docs/presentation/output/optima-optimization.pptx'));
const build=path.join(root,'.cache/optima-presentation-build');
const conversion=path.join(build,'pdf');
const profile=path.join(build,'libreoffice-profile');
const fontCache=path.join(build,'font-cache');
await fs.mkdir(conversion,{recursive:true});
await fs.mkdir(fontCache,{recursive:true});
const all=path.join(conversion,`${path.basename(input,'.pptx')}.pdf`);
const output=path.resolve(process.argv[3]??path.join(root,'docs/presentation/output/optima-optimization.pdf'));
const converted=spawnSync(path.join(binaries,'soffice'),[
 `-env:UserInstallation=${pathToFileURL(profile).href}`,'--headless','--convert-to','pdf','--outdir',conversion,input,
],{encoding:'utf8',timeout:60000,env:{...process.env,XDG_CACHE_HOME:fontCache}});
if(converted.status!==0)throw new Error(converted.stderr||converted.stdout);
const result=spawnSync(python,['-c',`
import sys
from pypdf import PdfReader, PdfWriter
r=PdfReader(sys.argv[1]); w=PdfWriter()
assert 8 <= len(r.pages) <= 10, len(r.pages)
for p in r.pages[:8]: w.add_page(p)
w.add_metadata({'/Title':'ОПТИМА // ТЕТИС-7. Методы оптимизации','/Author':'Данилова Айаана Васильевна; Чуприн Сергей Александрович'})
with open(sys.argv[2],'wb') as f: w.write(f)
result=PdfReader(sys.argv[2])
assert len(result.pages)==8
assert all(len(p.extract_text())>70 for p in result.pages)
print('PDF: 8 main slides, text extractable')
`,all,output],{encoding:'utf8'});
if(result.status!==0)throw new Error(result.stderr||result.stdout);
console.log(result.stdout.trim());
