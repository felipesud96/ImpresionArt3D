import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
test('El registro de material admite centésimas como 6.86 gramos',()=>{
 const app=readFileSync(new URL('../public/app.js',import.meta.url),'utf8');
 assert.ok(app.includes("numberField('Gramos gastados','grams',{min:.01,step:.01,"));
 const input=6.86, min=0.01, step=0.01;
 const steps=(input-min)/step;
 assert.ok(Math.abs(steps-Math.round(steps))<1e-8);
});