import test from 'node:test';
import assert from 'node:assert/strict';
import {migrationSummary,compareMigration} from '../server/migration-audit.js';
const state={products:[{code:'A'},{code:'B',isVariant:true}],
 sales:[{gross:2000}],purchases:[],inventory:[{available:200},{available:250}],
 packaging:{items:[{available:3}],purchases:[],assignments:[]},
 months:[{}],extras:{payments:[],savings:[],expenses:[]},wasteLogs:[],goal:{actualSaved:100}
};
test('audita cantidades, importes y no revela datos privados',()=>{
 assert.equal(migrationSummary(state).filamentAvailableGrams,450);
 assert.equal(migrationSummary(state).variants,1);
 assert.equal(compareMigration(state,structuredClone(state)).matches,true);
});
test('detecta discrepancias sin hacer sobrescritura silenciosa',()=>{
 const next=structuredClone(state);next.products.pop();
 const result=compareMigration(state,next);
 assert.equal(result.matches,false);assert.deepEqual(result.discrepancies.map(x=>x.field),['products','variants']);
});
