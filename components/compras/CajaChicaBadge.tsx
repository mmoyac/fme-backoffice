// Etiqueta de compra con boleta pagada con caja chica (add-compras-boleta-caja-chica):
// sus precios incluyen IVA y ese monto es el costo.
import type { Compra } from '@/lib/api/compras';

export function CajaChicaBadge({ compra }: { compra: Pick<Compra, 'caja_chica_id' | 'caja_chica_nombre' | 'precios_con_iva'> }) {
    if (!compra.caja_chica_id && !compra.precios_con_iva) return null;
    return (
        <div className="flex flex-wrap gap-1 mt-1">
            {compra.caja_chica_id && (
                <span className="text-xs bg-amber-800/60 text-amber-100 px-2 py-0.5 rounded" title={compra.caja_chica_nombre || undefined}>
                    💵 Caja chica
                </span>
            )}
            {compra.precios_con_iva && (
                <span className="text-xs bg-slate-600 text-gray-100 px-2 py-0.5 rounded">Precios con IVA</span>
            )}
        </div>
    );
}
