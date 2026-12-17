// Fuente única para convertir un mes del informe en su clave 'AAAA-MM'.
// El informe de Sheets parte en noviembre de 2026 (índice 0). Los meses creados
// después (PostgreSQL) guardan su clave real en monthId, que siempre tiene prioridad:
// el índice solo es confiable para los 12 meses originales.
const BASE_YEAR=2026,BASE_MONTH0=10; // noviembre de 2026
export function monthKeyOfIndex(index){
  return new Date(Date.UTC(BASE_YEAR,BASE_MONTH0+Number(index),1)).toISOString().slice(0,7);
}
export function monthKeyOf(month){
  if(month&&/^\d{4}-\d{2}$/.test(String(month.monthId||'')))return month.monthId;
  return Number.isInteger(month?.index)&&month.index>=0?monthKeyOfIndex(month.index):'';
}
