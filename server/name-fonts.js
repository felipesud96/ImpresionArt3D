// Lee en el servidor las fuentes del nombre en relieve (una sola vez cada una).
import {readFileSync} from 'node:fs';
import {parseFont} from '../public/name-relief.js';
import {fontById,DEFAULT_FONT} from '../public/name-fonts.js';
const cache=new Map();
export function serverFont(id){
  const f=fontById(id)||fontById(DEFAULT_FONT);
  if(!cache.has(f.id)){const b=readFileSync(new URL('../public/fonts/'+f.file,import.meta.url));cache.set(f.id,parseFont(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)))}
  return cache.get(f.id);
}
