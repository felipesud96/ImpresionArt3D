// Conserva identificadores históricos al editar; solo valida formato en productos NUEVOS.
import {ensureText} from './schema.js';
const isId=code=>/^[A-Za-z0-9_-]{2,42}$/.test(code);
const fail=(message,status=400)=>{throw Object.assign(new Error(message),{status});};
export function validateProductCode(input,products,editingCode=null){
 if(editingCode!==null && editingCode!==undefined){
  // El código es una clave estable de pedidos, variantes y Google Sheets.
  const existing=String(editingCode);
  if(String(input??'').trim().toUpperCase()!==existing.trim().toUpperCase())
   fail('No se puede cambiar el código de un producto existente.');
  if(products.some(p=>String(p.code||'').toUpperCase()===existing.toUpperCase()&&p.code!==editingCode))
   fail('Ese código ya existe.',409);
  return existing;
 }
 const code=ensureText(input,'código',42).toUpperCase();
 if(!isId(code))fail('El código solo admite letras, números y guiones; de 2 a 42 caracteres.');
 if(products.some(p=>String(p.code||'').toUpperCase()===code))
  fail('Ese código ya existe.',409);
 return code;
}
