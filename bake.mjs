// Optional offline acceleration. The HTML also works on its own, regenerating
// missing cats with exactly the same generator. Run `node bake.mjs` to refresh.
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {gzipSync} from 'node:zlib';
import {writeBake,buildAnimalData,clearBuildCache} from 'procedural-animals';
import kitten from './src/kitten.js';
import {options,modelKey} from './src/options.js';
import {coats} from './src/profile.js';
import {cacheVersion} from './version.mjs';

const version=await cacheVersion();
await mkdir('cache',{recursive:true});
const targets=process.argv.slice(2);
const selected=targets.length?targets:['ginger','siamese','british','siameseBlue','silver','calico'];
for(const age of ['juvenile','adult'])for(const variant of selected){
  if(!Object.hasOwn(coats,variant))throw Error(`Unknown coat ${variant}`);
  const lengths=variant==='ginger'||(targets.length&&!coats[variant][3])?['short','long']:['short'];
  for(const hair of lengths){
    const opts=options({variant,age,hair}), key=modelKey(opts);
    const file=`cache/${key}.js`;
    const old=await readFile(file,'utf8').catch(()=>null);
    if(old?.startsWith(`/*${version}*/`))continue;
    const data=await buildAnimalData(kitten,{...opts,worker:false});
    const buf=Buffer.from(writeBake(data));
    const gz=gzipSync(buf,{level:5});
    const payload=`/*${version}*/document.currentScript.model={version:'${version}',content:'${gz.toString('base64')}'};`;
    await writeFile(file,payload);
    clearBuildCache();
    console.log(key,data.nV,Math.round(payload.length/1024)+' KiB',data.stats.buildMs+'ms');
  }
}
