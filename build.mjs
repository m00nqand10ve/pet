// The published file works on file:// — all shaders, the worker and the UI are inline.
import { readFile, writeFile } from 'node:fs/promises';
import { build } from 'esbuild';
import {cacheVersion} from './version.mjs';

const read = path => readFile(path, 'utf8');
const opts = {
  write: false, bundle: true, minify: true, format: 'iife', target: 'es2022',
  legalComments: 'inline', charset: 'utf8', define: { 'import.meta.url': 'location.href' },
  plugins: [{
    name: 'only-cats',
    setup(ctx) {
      // This scene never renders other species. Omit the expensive scales, wet skin,
      // chitin, feather and fin paths (material IDs 6+), keeping the upstream fur shader.
      ctx.onLoad({ filter: /procedural-animals[\\/]src[\\/]core[\\/]render[\\/]coatMaterial\.js$/ }, async ({path}) => {
        const source = await read(path);
        const begin = source.indexOf('} else if (mat < 6.5)');
        const end = source.indexOf('if (gHair < 0.5) N =', begin);
        if (begin<0 || end<begin) throw Error('Check the coat branches after upgrading procedural-animals');
        const fur = source.slice(0,begin) + '}\n  ' + source.slice(end);
        // A cat's small nose needs just a fine grain, not the 27-cell leather relief.
        const grain = `float k=1400.0;
          float speck = hash13(floor(vRest*k)) - .5;
          alb = vTint.rgb * (1.0 + .09 * speck * detailFade(k));
          gRough=uNoseRough; gF0=vec3(.035); gWrap=.2; gSSS=vec3(.3,.1,.08);\n  `;
        return {contents: fur.replace(/\/\/ nose leather: pebbled[\s\S]*?(?=} else if \(mat < 2\.5\))/, grain), loader:'js'};
      });
      // Only include the cat loader from the pinned upstream species registry.
      ctx.onLoad({ filter: /procedural-animals[\\/]src[\\/]registry\.js$/ }, async ({path}) => {
        const registry = await read(path);
        const contents = registry.replace(/^  (?!cat:)\w+: \(\) => import\('\.\/species\/.*$/gm, '');
        if (!contents.includes('./species/cat/index.js')) throw Error('Cat loader is missing');
        return {contents, loader:'js'};
      });
    },
  }],
};
const worker = await build({...opts, entryPoints:['src/worker.js']});
const app = await build({...opts, entryPoints:['src/main.js'],
  define: {...opts.define, PET_WORKER: JSON.stringify(worker.outputFiles[0].text), PET_CACHE_VERSION:JSON.stringify(await cacheVersion())},
});
const licenses = await Promise.all(['three','procedural-animals'].map(p => read(`node_modules/${p}/LICENSE`)));
const html = (await read('src/page.html')).replace('/* styles */', await read('src/style.css'))
  .replace('/* bundle */', () => `/*!\n${licenses.join('\n')}*/\n` + app.outputFiles[0].text.replace(/<\/script/gi, '<\\/script'));
await writeFile('index.html', html);
console.log(`index.html  ${(Buffer.byteLength(html)/1048576).toFixed(2)} MiB`);
