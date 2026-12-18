'use client';
// Bloque "Pago" del detalle de una compra (change add-cuentas-por-pagar-compras):
// estado, total, pagado, saldo, historial de pagos y acciones.
import { useState } from 'react';
import {
  Compra,
  ESTADO_PAGO_CLASE,
  ESTADO_PAGO_LABEL,
  anularPagoCompra,
  reabrirPagoCompra,
  actualizarCuentaPorPagar,
} from '@/lib/api/compras';
import RegistrarPagoModal from './RegistrarPagoModal';

const pesos = (n: number) => `$${Math.round(n).toLocaleString('es-CL')}`;
const fechaCL = (iso?: string | null) => (iso ? new Date(`${iso.slice(0, 10)}T12:00:00`).toLocaleDateString('es-CL') : '-');

export function EstadoPagoBadge({ estado }: { estado: Compra['estado_pago'] }) {
  return (
    <span className={`inline-block rounded border px-2 py-0.5 text-xs font-semibold ${ESTADO_PAGO_CLASE[estado] ?? ''}`}>
      {ESTADO_PAGO_LABEL[estado] ?? estado}
    </span>
  );
}

export default function BloquePagoCompra({ compra, descripcion, onActualizada }: {
  compra: Compra;
  descripcion: string;
  onActualizada: (c: Compra) => void;
}) {
  const [modalPago, setModalPago] = useState(false);
  const [editando, setEditando] = useState(false);
  const [total, setTotal] = useState(String(Math.round(compra.total_documento ?? compra.monto_total)));
  const [venc, setVenc] = useState((compra.fecha_vencimiento ?? '').slice(0, 10));
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (compra.estado_pago === 'NO_APLICA') return null;

  const historica = compra.estado_pago === 'PAGADA_HISTORICA';

  async function ejecutar(fn: () => Promise<Compra>) {
    setOcupado(true);
    setError(null);
    try {
      onActualizada(await fn());
      return true;
    } catch (err: any) {
      setError(err.message || 'Error');
      return false;
    } finally {
      setOcupado(false);
    }
  }

  return (
    <div className="bg-slate-800 rounded-lg p-4 md:p-6 mb-6" data-testid="bloque-pago-compra">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <h2 className="text-xl font-bold text-white">Pago al proveedor</h2>
        <EstadoPagoBadge estado={compra.estado_pago} />
      </div>

      {!editando ? (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm mb-4">
          <div>
            <span className="block text-gray-400">Total factura</span>
            <span className="text-white font-mono">{pesos(compra.total_documento ?? compra.monto_total)}</span>
            {!!compra.total_nc && (
              <span className="block text-xs text-emerald-300" title="Notas de crédito registradas: descuentan la deuda">
                − NC {pesos(compra.total_nc)}
              </span>
            )}
          </div>
          <div><span className="block text-gray-400">Pagado</span><span className="text-white font-mono">{pesos(compra.monto_pagado)}</span></div>
          <div>
            <span className="block text-gray-400">Saldo</span>
            <span className={`font-mono font-bold ${compra.saldo > 0 ? 'text-amber-300' : 'text-emerald-300'}`}>{pesos(compra.saldo)}</span>
            {!!compra.saldo_a_favor && (
              <span className="block text-xs text-sky-300" title="Se pagó más que la deuda tras registrar una nota de crédito">
                A favor {pesos(compra.saldo_a_favor)}
              </span>
            )}
          </div>
          <div>
            <span className="block text-gray-400">Vence</span>
            <span className={compra.estado_pago === 'VENCIDA' ? 'text-red-300 font-semibold' : 'text-white'}>{fechaCL(compra.fecha_vencimiento)}</span>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm mb-4 items-end">
          <div>
            <label htmlFor="edit-total" className="block text-gray-400 mb-1">Total factura (con IVA)</label>
            <input id="edit-total" type="number" min={1} className="w-full bg-slate-700 border border-slate-600 rounded px-3 py-2 text-white" value={total} onChange={e => setTotal(e.target.value)} />
          </div>
          <div>
            <label htmlFor="edit-venc" className="block text-gray-400 mb-1">Vence</label>
            <input id="edit-venc" type="date" className="w-full bg-slate-700 border border-slate-600 rounded px-3 py-2 text-white" value={venc} onChange={e => setVenc(e.target.value)} />
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={ocupado || !(Number(total) > 0) || !venc}
              onClick={async () => {
                if (await ejecutar(() => actualizarCuentaPorPagar(compra.id, { total_documento: Number(total), fecha_vencimiento: venc }))) setEditando(false);
              }}
              className="px-4 py-2 rounded bg-teal-600 hover:bg-teal-700 disabled:bg-slate-600 text-white"
            >Guardar</button>
            <button type="button" onClick={() => { setEditando(false); setError(null); }} className="px-4 py-2 rounded text-gray-300 hover:bg-slate-700">Cancelar</button>
          </div>
        </div>
      )}

      {historica && (
        <p className="text-sm text-gray-400 mb-4">
          Factura registrada antes del control de pagos; se considera pagada. Si en realidad está pendiente, reábrela para registrar sus pagos.
        </p>
      )}

      <div className="flex flex-wrap gap-2 mb-4">
        {!historica && compra.saldo > 0 && (
          <button type="button" onClick={() => setModalPago(true)} disabled={ocupado} className="px-4 py-2 rounded bg-teal-600 hover:bg-teal-700 text-white font-medium">
            Registrar pago
          </button>
        )}
        {!historica && !editando && (
          <button type="button" onClick={() => setEditando(true)} disabled={ocupado} className="px-4 py-2 rounded bg-slate-700 hover:bg-slate-600 text-gray-200">
            Editar total / vencimiento
          </button>
        )}
        {historica && (
          <button
            type="button"
            disabled={ocupado}
            onClick={() => { if (confirm('¿Reabrir esta factura para controlar su pago? Quedará con saldo pendiente.')) ejecutar(() => reabrirPagoCompra(compra.id)); }}
            className="px-4 py-2 rounded bg-amber-700 hover:bg-amber-600 text-white"
          >Reabrir para registrar pagos</button>
        )}
      </div>

      {error && <div className="rounded border border-red-500 bg-red-900/20 px-3 py-2 text-sm text-red-200 mb-4">{error}</div>}

      {compra.pagos.length > 0 ? (
        <ul className="divide-y divide-slate-700 text-sm">
          {compra.pagos.map(p => (
            <li key={p.id} className={`flex flex-wrap items-center justify-between gap-2 py-2 ${p.anulado ? 'opacity-50' : ''}`}>
              <div className={p.anulado ? 'line-through' : ''}>
                <span className="text-white font-mono">{pesos(p.monto)}</span>
                <span className="text-gray-400"> · {fechaCL(p.fecha)} · {p.medio_pago_nombre || '-'}</span>
                {p.referencia && <span className="text-gray-400"> · Ref. {p.referencia}</span>}
                {p.notas && <span className="block text-xs text-gray-500">{p.notas}</span>}
              </div>
              {p.anulado ? (
                <span className="text-xs text-red-300">Anulado</span>
              ) : (
                <button
                  type="button"
                  disabled={ocupado}
                  onClick={() => { if (confirm(`¿Anular el pago de ${pesos(p.monto)}?`)) ejecutar(() => anularPagoCompra(compra.id, p.id)); }}
                  className="text-xs text-red-400 hover:text-red-300"
                >Anular</button>
              )}
            </li>
          ))}
        </ul>
      ) : (
        !historica && <p className="text-sm text-gray-500">Sin pagos registrados.</p>
      )}

      {modalPago && (
        <RegistrarPagoModal
          compraId={compra.id}
          descripcion={descripcion}
          saldo={compra.saldo}
          onCerrar={() => setModalPago(false)}
          onRegistrado={(c) => { setModalPago(false); onActualizada(c); }}
        />
      )}
    </div>
  );
}
