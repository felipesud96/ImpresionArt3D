import test from 'node:test';
import assert from 'node:assert/strict';
import {explainSupabaseAuthError} from '../server/postgres-storage.js';

test('Se reconoce 401 por clave inválida y NO muestra el secreto',()=>{
 const secret='sb_secret_NO_PUBLICAR_123';
 const text=explainSupabaseAuthError(401,JSON.stringify({message:'Invalid API key',provided:secret}));
 assert.match(text,/clave API no válida/);
 assert.doesNotMatch(text,/NO_PUBLICAR/);
});
test('Se reconoce un JWT inválido sin mostrar detalles originales',()=>{
 const msg=explainSupabaseAuthError(401,JSON.stringify({message:'Invalid JWT: secretstuff'}));
 assert.match(msg,/JWT inválido/);
 assert.doesNotMatch(msg,/secretstuff/);
});
test('Se diferencia permisos de tabla de autenticación de la clave',()=>{
 const msg=explainSupabaseAuthError(403,JSON.stringify({code:'42501',message:'permission denied for pive_state'}));
 assert.match(msg,/no tiene autorización para escribir/);
});
test('Desconocidos son mensajes seguros y no incluyen respuestas remotas',()=>{
 const msg=explainSupabaseAuthError(401,'Cuenta no autorizada para sb_secret_SENSIBLE');
 assert.match(msg,/Supabase 401/);
 assert.doesNotMatch(msg,/SENSIBLE/);
});
