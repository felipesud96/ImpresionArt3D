// Solo cerrar un formulario cuando el servidor confirmó la escritura.
// La recarga de datos no debe bloquear el cierre ni convertir un guardado
// exitoso en un mensaje de error si falla la actualización de la vista.
export async function saveAndRefresh({save,close,refresh,onSuccess=()=>{},onRefreshError=()=>{}}){
 const result=await save();
 close();
 onSuccess(result);
 try{await refresh()}
 catch(error){onRefreshError(error)}
 return result;
}
