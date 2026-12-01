'use client';
// Campos "Total factura (con IVA)" y "Vence" de una compra con factura/ND
// (change add-cuentas-por-pagar-compras). Compartido por compra nueva y edición.
import { useState } from 'react';
import { CODIGOS_DOC_CON_DEUDA, sumarDias } from '@/lib/api/compras';

const IVA = 0.19;

interface Opciones {
  /** Código del tipo de documento elegido (FAC, BOL, ...) */
  tipoCodigo?: string | null;
  /** Suma de cantidad × precio de las líneas */
  montoNeto: number;
  /** YYYY-MM-DD */
  fechaCompra: string;
  plazoDias?: number | null;
  /** Valores guardados (edición): se respetan hasta que el usuario los cambie */
  inicial?: { total?: number | null; vencimiento?: string | null };
}

export function useCuentaPorPagarForm({ tipoCodigo, montoNeto, fechaCompra, plazoDias, inicial }: Opciones) {
  const generaDeuda = CODIGOS_DOC_CON_DEUDA.includes((tipoCodigo || '').toUpperCase());
  const [totalManual, setTotalManual] = useState<string | null>(null);
  const [vencManual, setVencManual] = useState<string | null>(null);

  const totalSugerido = Math.round(montoNeto * (1 + IVA));
  const vencSugerido = fechaCompra ? sumarDias(fechaCompra, plazoDias ?? 30) : '';

  const total = totalManual ?? (inicial?.total != null ? String(Math.round(inicial.total)) : String(totalSugerido));
  const vencimiento = vencManual ?? (inicial?.vencimiento ? inicial.vencimiento.slice(0, 10) : vencSugerido);

  return {
    generaDeuda,
    total,
    vencimiento,
    totalSugerido,
    vencSugerido,
    plazoDias: plazoDias ?? 30,
    totalEsManual: totalManual !== null || inicial?.total != null,
    setTotal: (v: string) => setTotalManual(v),
    setVencimiento: (v: string) => setVencManual(v),
    usarTotalSugerido: () => setTotalManual(String(totalSugerido)),
    usarVencSugerido: () => setVencManual(vencSugerido),
    /** Mensaje de error de validación, o null */
    error(): string | null {
      if (!generaDeuda) return null;
      if (!(Number(total) > 0)) return 'Ingrese el total de la factura (mayor a 0).';
      if (!vencimiento) return 'Ingrese la fecha de vencimiento de la factura.';
      return null;
    },
    /** Campos a enviar en createCompra/updateCompra */
    payload(): { total_documento?: number; fecha_vencimiento?: string } {
      if (!generaDeuda) return {};
      return { total_documento: Number(total), fecha_vencimiento: vencimiento };
    },
  };
}

export type CuentaPorPagarForm = ReturnType<typeof useCuentaPorPagarForm>;

export function CuentaPorPagarCampos({ form }: { form: CuentaPorPagarForm }) {
  if (!form.generaDeuda) return null;
  const difiere = Number(form.total) !== form.totalSugerido;
  return (
    <div className="md:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-lg border border-amber-500/30 bg-amber-900/10 p-3">
      <div>
        <label htmlFor="total_documento" className="block text-sm text-gray-300 mb-1">Total factura (con IVA) *</label>
        <input
          id="total_documento"
          type="number"
          min={1}
          step="1"
          required
          className="w-full bg-slate-700 border border-slate-600 rounded px-3 py-2 text-white"
          value={form.total}
          onChange={(e) => form.setTotal(e.target.value)}
        />
        <p className="text-xs text-gray-500 mt-1">
          Debe calzar con el documento.
          {difiere && (
            <button type="button" onClick={form.usarTotalSugerido} className="ml-1 text-sky-400 hover:underline">
              Usar neto + 19% (${form.totalSugerido.toLocaleString('es-CL')})
            </button>
          )}
        </p>
      </div>
      <div>
        <label htmlFor="fecha_vencimiento" className="block text-sm text-gray-300 mb-1">Vence *</label>
        <input
          id="fecha_vencimiento"
          type="date"
          required
          className="w-full bg-slate-700 border border-slate-600 rounded px-3 py-2 text-white"
          value={form.vencimiento}
          onChange={(e) => form.setVencimiento(e.target.value)}
        />
        <p className="text-xs text-gray-500 mt-1">
          Plazo del proveedor: {form.plazoDias} días.
          {form.vencSugerido && form.vencimiento !== form.vencSugerido && (
            <button type="button" onClick={form.usarVencSugerido} className="ml-1 text-sky-400 hover:underline">
              Usar {form.vencSugerido}
            </button>
          )}
        </p>
      </div>
    </div>
  );
}
