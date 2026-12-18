'use client';

// Factura real del proveedor vs lo recibido a precio de la orden de compra (add-ordenes-de-compra)
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Compra } from '@/lib/api/compras';
import { getTiposDocumento, TipoDocumento } from '@/lib/api/maestras';
import { registrarFacturaCompra, conciliarCompra } from '@/lib/api/ordenesCompra';
import { useAuth } from '@/lib/AuthProvider';
import { esAdmin } from '@/lib/alcanceLocal';

const clp = (v: number | null | undefined) => `$${Math.round(v || 0).toLocaleString('es-CL')}`;
const inputCls = 'w-full bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-white';

export const ETIQUETA_CONCILIACION: Record<string, { texto: string; cls: string }> = {
    PENDIENTE_FACTURA: { texto: 'Falta factura', cls: 'bg-slate-700 text-slate-200' },
    CON_DIFERENCIA: { texto: 'Con diferencia', cls: 'bg-red-900 text-red-300' },
    CONCILIADA: { texto: 'Conciliada', cls: 'bg-green-900 text-green-300' },
};

export function ConciliacionBadge({ estado, diferencia }: { estado?: string | null; diferencia?: number | null }) {
    if (!estado) return null;
    const e = ETIQUETA_CONCILIACION[estado];
    if (!e) return null;
    return (
        <span className={`px-2 py-1 rounded text-xs font-bold whitespace-nowrap ${e.cls}`}
            title={diferencia ? `Factura vs OC: ${diferencia > 0 ? '+' : ''}${clp(diferencia)}` : undefined}>
            {e.texto}{estado === 'CON_DIFERENCIA' && diferencia ? ` ${diferencia > 0 ? '+' : ''}${clp(diferencia)}` : ''}
        </span>
    );
}

export default function BloqueConciliacionOC({ compra, onActualizada }: { compra: Compra; onActualizada: (c: Compra) => void }) {
    const { user } = useAuth();
    const admin = esAdmin(user);
    const [tipos, setTipos] = useState<TipoDocumento[]>([]);
    const [tipoId, setTipoId] = useState(0);
    const [numero, setNumero] = useState('');
    const [total, setTotal] = useState('');
    const [nota, setNota] = useState('');
    const [editando, setEditando] = useState(false);
    const [ocupado, setOcupado] = useState(false);

    // Lo calcula el backend: aceptado a precio OC con IVA, menos lo devuelto al proveedor
    const esperado = compra.total_esperado_oc ?? Math.round((compra.monto_total || 0) * 1.19);

    useEffect(() => {
        getTiposDocumento().then(t => {
            const conDeuda = t.filter(x => x.activo && ['FAC', 'ND'].includes(x.codigo));
            setTipos(conDeuda);
            const actual = conDeuda.find(x => x.id === compra.tipo_documento_id) || conDeuda.find(x => x.codigo === 'FAC');
            if (actual) setTipoId(actual.id);
        }).catch(() => undefined);
    }, [compra.tipo_documento_id]);

    useEffect(() => {
        const yaFactura = compra.tipo_documento_codigo === 'FAC' || compra.tipo_documento_codigo === 'ND';
        setNumero(yaFactura ? compra.numero_documento || '' : '');
        setTotal(compra.factura_registrada_at && compra.total_documento ? String(Math.round(compra.total_documento)) : '');
    }, [compra]);

    if (!compra.orden_compra_id) return null;

    async function registrar() {
        const t = parseFloat(total.replace(/\./g, '').replace(',', '.'));
        if (!tipoId) return alert('Indica el tipo de documento');
        if (!numero.trim()) return alert('Indica el número de la factura');
        if (!(t > 0)) return alert('Indica el total de la factura (con IVA)');
        setOcupado(true);
        try {
            onActualizada(await registrarFacturaCompra(compra.id, { tipo_documento_id: tipoId, numero_documento: numero.trim(), total_documento: t }));
            setEditando(false);
        } catch (e: any) {
            alert(e.message);
        } finally {
            setOcupado(false);
        }
    }

    async function conciliar() {
        if (!nota.trim()) return alert('Indica cómo se resolvió la diferencia (ej: el proveedor emitirá nota de crédito)');
        setOcupado(true);
        try {
            onActualizada(await conciliarCompra(compra.id, nota.trim()));
            setNota('');
        } catch (e: any) {
            alert(e.message);
        } finally {
            setOcupado(false);
        }
    }

    const mostrarFormulario = admin && (!compra.factura_registrada_at || editando);

    return (
        <div className="bg-slate-800 rounded-lg p-4 md:p-6 mb-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-xl font-bold text-white">Factura vs orden de compra</h2>
                <ConciliacionBadge estado={compra.estado_conciliacion} diferencia={compra.diferencia_oc} />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
                <div>
                    <span className="block text-gray-400">Orden de compra</span>
                    <Link href={`/admin/compras/ordenes/${compra.orden_compra_id}`} className="text-primary hover:underline">
                        {compra.orden_compra_codigo} →
                    </Link>
                </div>
                <div>
                    <span className="block text-gray-400">Esperado según OC (con IVA)</span>
                    <span className="text-white font-mono">{clp(esperado)}</span>
                </div>
                <div>
                    <span className="block text-gray-400">Facturado{compra.total_nc ? ' − notas de crédito' : ''}</span>
                    <span className="text-white font-mono">{compra.factura_registrada_at ? clp(compra.total_documento) : '—'}</span>
                    {compra.factura_registrada_at && compra.total_nc ? (
                        <span className="text-emerald-300 font-mono"> − {clp(compra.total_nc)}</span>
                    ) : null}
                    {compra.diferencia_oc ? (
                        <span className={`ml-2 font-semibold ${compra.diferencia_oc > 0 ? 'text-red-400' : 'text-amber-300'}`}>
                            ({compra.diferencia_oc > 0 ? '+' : ''}{clp(compra.diferencia_oc)})
                        </span>
                    ) : null}
                </div>
            </div>

            {compra.conciliacion_nota && (
                <div className="text-sm text-gray-300">
                    <span className="text-gray-400">Conciliación:</span> {compra.conciliacion_nota}
                    {compra.conciliada_at && <span className="text-gray-500"> · {new Date(compra.conciliada_at).toLocaleDateString('es-CL')}</span>}
                </div>
            )}

            {mostrarFormulario && (
                <div className="border-t border-slate-700 pt-4 grid gap-3 sm:grid-cols-4 items-end">
                    <label className="block">
                        <span className="text-sm text-gray-300">Documento</span>
                        <select className={inputCls} value={tipoId} onChange={e => setTipoId(Number(e.target.value))}>
                            {tipos.map(t => <option key={t.id} value={t.id}>{t.nombre}</option>)}
                        </select>
                    </label>
                    <label className="block">
                        <span className="text-sm text-gray-300">N° factura</span>
                        <input className={inputCls} value={numero} onChange={e => setNumero(e.target.value)} />
                    </label>
                    <label className="block">
                        <span className="text-sm text-gray-300">Total facturado (con IVA)</span>
                        <input className={inputCls} inputMode="numeric" value={total} placeholder={String(esperado)} onChange={e => setTotal(e.target.value)} />
                    </label>
                    <div className="flex gap-2">
                        <button onClick={registrar} disabled={ocupado} className="flex-1 bg-primary hover:bg-primary-dark disabled:opacity-50 text-slate-900 font-semibold px-4 py-2 rounded-lg">
                            Registrar factura
                        </button>
                        {editando && <button onClick={() => setEditando(false)} className="text-gray-400 text-sm">Cancelar</button>}
                    </div>
                </div>
            )}

            {admin && compra.factura_registrada_at && !editando && (
                <div className="flex flex-col sm:flex-row gap-2 border-t border-slate-700 pt-4">
                    {compra.estado_conciliacion === 'CON_DIFERENCIA' && (
                        <>
                            <input className={inputCls} value={nota} onChange={e => setNota(e.target.value)}
                                placeholder="¿Cómo se resolvió? Ej: proveedor emitirá nota de crédito" />
                            <button onClick={conciliar} disabled={ocupado} className="bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-semibold px-4 py-2 rounded-lg whitespace-nowrap">
                                Marcar conciliada
                            </button>
                        </>
                    )}
                    <button onClick={() => setEditando(true)} className="text-sm text-gray-300 underline whitespace-nowrap">Corregir factura</button>
                </div>
            )}
        </div>
    );
}
