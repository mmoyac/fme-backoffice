'use client';
// Modal para registrar un pago (abono) a proveedor de una compra con factura
// (change add-cuentas-por-pagar-compras). Los pagos no afectan la caja.
import { useEffect, useState } from 'react';
import { registrarPagoCompra, Compra } from '@/lib/api/compras';
import { obtenerMediosPago } from '@/lib/api/configuracion';

interface Props {
  compraId: number;
  /** Texto para identificar la factura en el título (proveedor + documento) */
  descripcion: string;
  saldo: number;
  onCerrar: () => void;
  onRegistrado: (compra: Compra) => void;
}

const hoyISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export default function RegistrarPagoModal({ compraId, descripcion, saldo, onCerrar, onRegistrado }: Props) {
  const [medios, setMedios] = useState<{ id: number; nombre: string }[]>([]);
  const [fecha, setFecha] = useState(hoyISO());
  const [monto, setMonto] = useState(String(Math.round(saldo)));
  const [medioId, setMedioId] = useState<number>(0);
  const [referencia, setReferencia] = useState('');
  const [notas, setNotas] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    obtenerMediosPago(true)
      .then((m: any[]) => {
        setMedios(m);
        // Por defecto la transferencia "normal" (no las de plazo, ej. "Transferencia a 30 días")
        const transferencia = m.find(x => /transfer/i.test(x.nombre) && !/\d/.test(x.nombre))
          ?? m.find(x => /transfer/i.test(x.nombre));
        setMedioId((transferencia ?? m[0])?.id ?? 0);
      })
      .catch(() => setError('No se pudieron cargar los medios de pago'));
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !guardando) onCerrar(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onCerrar, guardando]);

  const montoNum = Number(monto);
  const montoInvalido = !(montoNum > 0) || montoNum > saldo;

  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    if (montoInvalido || !medioId) return;
    setGuardando(true);
    setError(null);
    try {
      const compra = await registrarPagoCompra(compraId, {
        fecha,
        monto: montoNum,
        medio_pago_id: medioId,
        referencia: referencia.trim() || undefined,
        notas: notas.trim() || undefined,
      });
      onRegistrado(compra);
    } catch (err: any) {
      setError(err.message || 'Error al registrar el pago');
    } finally {
      setGuardando(false);
    }
  }

  const input = 'w-full bg-slate-700 border border-slate-600 rounded px-3 py-2 text-white';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" role="dialog" aria-modal="true" aria-labelledby="titulo-pago">
      <form onSubmit={guardar} className="w-full max-w-md rounded-lg bg-slate-800 border border-slate-600 p-5 space-y-4 shadow-xl">
        <div>
          <h3 id="titulo-pago" className="text-lg font-bold text-white">Registrar pago</h3>
          <p className="text-sm text-gray-400 break-words">{descripcion}</p>
          <p className="text-sm text-gray-300 mt-1">Saldo pendiente: <span className="font-semibold text-amber-300">${Math.round(saldo).toLocaleString('es-CL')}</span></p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="pago-fecha" className="block text-sm text-gray-300 mb-1">Fecha *</label>
            <input id="pago-fecha" type="date" required className={input} value={fecha} onChange={e => setFecha(e.target.value)} />
          </div>
          <div>
            <label htmlFor="pago-monto" className="block text-sm text-gray-300 mb-1">Monto *</label>
            <input id="pago-monto" type="number" min={1} max={saldo} step="1" required className={input} value={monto} onChange={e => setMonto(e.target.value)} />
            {montoNum > saldo && <p className="text-xs text-red-400 mt-1">Supera el saldo pendiente.</p>}
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="pago-medio" className="block text-sm text-gray-300 mb-1">Medio de pago *</label>
            <select id="pago-medio" required className={input} value={medioId} onChange={e => setMedioId(Number(e.target.value))}>
              <option value={0}>Seleccione...</option>
              {medios.map(m => <option key={m.id} value={m.id}>{m.nombre}</option>)}
            </select>
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="pago-ref" className="block text-sm text-gray-300 mb-1">Referencia</label>
            <input id="pago-ref" type="text" placeholder="N° transferencia, cheque..." className={input} value={referencia} onChange={e => setReferencia(e.target.value)} />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="pago-notas" className="block text-sm text-gray-300 mb-1">Notas</label>
            <input id="pago-notas" type="text" className={input} value={notas} onChange={e => setNotas(e.target.value)} />
          </div>
        </div>

        {error && <div className="rounded border border-red-500 bg-red-900/20 px-3 py-2 text-sm text-red-200">{error}</div>}

        <div className="flex justify-end gap-3">
          <button type="button" onClick={onCerrar} disabled={guardando} className="px-4 py-2 rounded text-gray-300 hover:bg-slate-700">Cancelar</button>
          <button type="submit" disabled={guardando || montoInvalido || !medioId} className="px-4 py-2 rounded bg-teal-600 hover:bg-teal-700 disabled:bg-slate-600 disabled:text-slate-400 text-white font-medium">
            {guardando ? 'Guardando…' : 'Registrar pago'}
          </button>
        </div>
      </form>
    </div>
  );
}
