// Cálculo de precio por volumen del POS (fuente única para panel, carrito y cobro).
//
// Cada precio del producto tiene una unidad de medida con `factor_conversion`
// (1 = unidad, 6 = media docena, 12 = docena...). `monto_precio` es el precio
// UNITARIO de ese tramo. Se aplica el tramo de mayor factor que la cantidad alcanza;
// si no alcanza ninguno, el de menor factor.

export interface PrecioTramo {
  unidad_medida_id: number;
  monto_precio: number;
}

export interface UnidadMedidaFactor {
  id: number;
  nombre?: string;
  factor_conversion?: number | null;
}

export interface PrecioCalculado {
  precioUnitario: number;
  factor: number;
  unidadMedidaId: number;
  nombreUnidad: string;
  subtotal: number;
}

export function calcularPrecioPorVolumen(
  precios: PrecioTramo[] | null | undefined,
  cantidad: number,
  unidadesMedida: UnidadMedidaFactor[] = [],
): PrecioCalculado | null {
  if (!precios || precios.length === 0) return null;

  const unidad = (id: number) => unidadesMedida.find(u => u.id === id);
  const factorDe = (id: number) => unidad(id)?.factor_conversion || 1;

  const ordenados = [...precios].sort(
    (a, b) => factorDe(b.unidad_medida_id) - factorDe(a.unidad_medida_id),
  );
  const tramo =
    ordenados.find(p => cantidad >= factorDe(p.unidad_medida_id)) ??
    ordenados[ordenados.length - 1];

  return {
    precioUnitario: tramo.monto_precio,
    factor: factorDe(tramo.unidad_medida_id),
    unidadMedidaId: tramo.unidad_medida_id,
    nombreUnidad: unidad(tramo.unidad_medida_id)?.nombre || 'Unidad',
    subtotal: Math.round(cantidad * tramo.monto_precio),
  };
}
