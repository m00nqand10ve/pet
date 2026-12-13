import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';

export async function cacheVersion(){
  const hash=createHash('sha256');
  for(const path of ['src/kitten.js','src/options.js','package-lock.json'])hash.update(await readFile(path));
  return hash.digest('hex').slice(0,16);
}
