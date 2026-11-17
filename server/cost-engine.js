// Costeo futuro independiente de las fórmulas de Google Sheets.
import {recipeCost} from '../public/cost-policy.js';
// Usa la receta por unidad y las horas YA registradas en cada producto/variante.
const roundCLP = value => Math.round((value + Number.EPSILON) * 100) / 100;
function valid(value, label, {allowZero=false}={}) {
  if (value === '' || value === undefined || value === null) throw new Error(`Falta configurar ${label}.`);
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount < 0 || (!allowZero && amount === 0)) {
    throw new Error(`Valor inválido de ${label}.`);
  }
  return amount;
}

export function calculateElectricityCost({averageWatts, hours, clpPerKwh}) {
  const watts = valid(averageWatts, 'potencia promedio (W)');
  const duration = valid(hours, 'horas de impresión');
  const price = valid(clpPerKwh, 'tarifa de electricidad ($/kWh)');
  const consumptionKwh = watts / 1000 * duration;
  return {
    averageWatts: watts,
    hours: duration,
    clpPerKwh: price,
    consumptionKwh: Math.round(consumptionKwh * 1000000) / 1000000,
    costClp: roundCLP(consumptionKwh * price)
  };
}

// Una tarifa nunca se sobrescribe: se añade un registro con effectiveFrom.
// Las cotizaciones nuevas toman la última tarifa vigente en su fecha.
export function activeElectricityTariff(tariffs, at) {
  const timestamp = Date.parse(at);
  if (!Number.isFinite(timestamp)) throw new Error('Fecha de cotización inválida.');
  const matching = (tariffs || [])
    .filter(rate => Number.isFinite(Date.parse(rate.effectiveFrom)) && Date.parse(rate.effectiveFrom) <= timestamp)
    .sort((a,b) => Date.parse(b.effectiveFrom) - Date.parse(a.effectiveFrom));
  if (!matching.length) throw new Error('No hay una tarifa eléctrica vigente para esta fecha.');
  const active = matching[0];
  valid(active.clpPerKwh, 'tarifa de electricidad ($/kWh)');
  return active;
}

/**
 * Costo de fabricación por unidad = filamento + empaque + electricidad.
 * hours viene de product.hours; nunca se vuelve a solicitar aquí.
 * packagingLines son cantidades POR UNIDAD de producto, no por pedido completo.
 * Para colores libres, pasar el producto/variante ya resuelto con sus colores.
 *
 * Este resultado está pensado para guardarse como snapshot inmutable en cada pedido.
 */
export function calculateManufacturingCost({
  product, inventory, packagingLines=[], printer, tariff, quantity=1
}) {
  if (!product || typeof product !== 'object') throw new Error('Producto no válido.');
  const units = valid(quantity, 'cantidad de unidades');
  if (!Number.isInteger(units)) throw new Error('La cantidad debe ser entera.');
  if (!Array.isArray(product.colors) || !product.colors.length) throw new Error('Configura los gramos de filamento del producto.');
  const colors = product.colors.filter(part=>Number(part?.grams)>0);
  if (!colors.length) throw new Error('Configura los gramos de filamento del producto.');
  const materialLines = colors.map(part => {
    const inv = (inventory || []).find(x => x.color === part.color);
    if (!inv) throw new Error(`No hay filamento registrado para ${part.color || 'el color seleccionado'}.`);
    const grams = valid(part.grams, 'gramos de filamento');
    const unitPrice = valid(inv.costPerGram, `costo por gramo de ${part.color}`);
    return {color:part.color,grams,clpPerGram:unitPrice,costPerUnitClp:roundCLP(grams*unitPrice)};
  });
  const packages = packagingLines.map(line => {
    const count = valid(line.quantity, 'cantidad de empaque', {allowZero:true});
    if (line.kind==='insumo') {
      if (Math.abs(count*10000-Math.round(count*10000))>0.000001)
        throw new Error('El consumo de insumos admite cuatro decimales.');
    } else if (!Number.isInteger(count)) throw new Error('La cantidad de empaque debe ser entera.');
    const unitPrice = valid(line.unitCost, 'costo unitario de empaque');
    return {code:String(line.code||''),name:String(line.name||''),quantityPerUnit:count,unitCostClp:unitPrice,costPerUnitClp:roundCLP(count*unitPrice)};
  });
  const electricity = calculateElectricityCost({
    averageWatts:printer?.averageWatts,
    hours:product.hours,
    clpPerKwh:tariff?.clpPerKwh
  });
  // La misma política utilizada por Catálogo, Pedidos y Cotizaciones.
  const derived=recipeCost({
   ...product,defaultPackaging:null,
   fixedSupplies:packages.map(x=>({code:x.code,quantityPerUnit:x.quantityPerUnit}))
  },inventory,packages.map(x=>({code:x.code,name:x.name,unitCost:x.unitCostClp})),{
   averageWatts:printer?.averageWatts,clpPerKwh:tariff?.clpPerKwh
  });
  if(!derived.complete)throw new Error('Costos incompletos: '+derived.missing.join(', '));
  const filamentPerUnit=derived.filament;
  const packagingPerUnit=derived.packagingAndSupplies;
  const electricityPerUnit=derived.electricity;
  const unitTotal=derived.unitCost;
  return {
    schemaVersion:1,
    productCode:String(product.code||''),
    quantity:units,
    breakdownPerUnit:{
      filamentClp:filamentPerUnit,
      packagingClp:packagingPerUnit,
      electricityClp:electricityPerUnit,
      totalClp:unitTotal
    },
    totalClp:roundCLP(unitTotal*units),
    inputsSnapshot:{
      materialLines,
      packagingLines:packages,
      printer:{averageWatts:electricity.averageWatts},
      electricityTariff:{clpPerKwh:electricity.clpPerKwh,effectiveFrom:tariff.effectiveFrom||null},
      hoursPerUnit:electricity.hours,
      kwhPerUnit:electricity.consumptionKwh
    }
  };
}
