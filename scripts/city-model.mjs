// The same city the browser assembles, for the generators and the tests.
import fs from 'node:fs';
import {model27,localGeometry} from '../public/geometry27.js';
import {prepareCity} from '../public/architecture.js';
import {regionalModels} from '../public/region-model.js';
import {addUrban} from '../public/urban.js';
import {townCentre} from '../public/territory.js';
const raw=f=>fs.readFileSync(new URL('../public/data/'+f,import.meta.url)),json=f=>JSON.parse(raw(f));
export function cityModel(c){
 const origin=c==='vg'?{x:0,z:0}:townCentre(c);
 if(c==='vg'){const city=json('city.json');prepareCity(city);return {city:addUrban(city,json('urban-vg.json')),origin}}
 const b=raw('model-'+c+'.bin'),city=localGeometry(model27(b.buffer.slice(b.byteOffset,b.byteOffset+b.length)),origin);
 city.bounds=[-1,-1,1,1];regionalModels(city,c,origin);
 return {city:addUrban(city,json('urban-'+c+'.json'),origin),origin}
}
