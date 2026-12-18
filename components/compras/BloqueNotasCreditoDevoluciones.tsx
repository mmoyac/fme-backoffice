'use client';

// Notas de crédito del proveedor y devoluciones de una compra (add-devolucion-nota-credito-proveedor).
// La NC la emite el proveedor; aquí solo se registra. Las registradas descuentan la deuda.
import { useState } from 'react';
import {
    Compra, NotaCreditoProveedor, ORIGEN_NC_LABEL, CODIGOS_DOC_CON_DEUDA,
    crearNotaCreditoProveedor, registrarNotaCreditoPendiente, descartarNotaCredito,
    crearDevolucionProveedor, anularDevolucionProveedor,
} from '@/lib/api/compras';
import { Producto } from '@/lib/api/productos';
import { useAuth } from '@/lib/AuthProvider';
import { esAdmin } from '@/lib/alcanceLocal';

const clp = (v: number | null | undefined) => `$${Math.round(v || 0).toLocaleString('es-CL')}`;
const cant = (v: number | null | undefined) => (v ?? 0).toLocaleString('es-CL', { maximumFractionDigits: 3 });
const fecha = (f?: string | null) => (f ? new Date(f).toLocaleDateString('es-CL') : '');
const inputCls = 'w-full bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-white';
const btn = 'px-3 py-1.5 rounded text-sm font-semibold disabled:opacity-50';
const num = (v: string) => { const n = parseFloat(v.replace(/\./g, '').replace(',', '.')); return isNaN(n) ? 0 : n; };
const numDec = (v: string) => { const n = parseFloat(v.replace(',', '.')); return isNaN(n) ? 0 : n; };

const ESTADO_NC: Record<string, { texto: string; cls: string }> = {
    PENDIENTE: { texto: 'Pendiente', cls: 'bg-amber-900/60 text-amber-300' },
    REGISTRADA: { texto: 'Registrada', cls: 'bg-emerald-900/60 text-emerald-300' },
    DESCARTADA: { texto: 'Descartada', cls: 'bg-slate-700 text-slate-400' },
};

interface Props {
    compra: Compra;
    productos: Record<number, Producto>;
    onActualizada: (c: Compra) => void;
}

export default function BloqueNotasCreditoDevoluciones({ compra, productos, onActualizada }: Props) {
    const { user } = useAuth();
    const admin = esAdmin(user);
    const [ocupado, setOcupado] = useState(false);
    const [completando, setCompletando] = useState<number | null>(null); // id de NC pendiente en edición
    const [nueva, setNueva] = useState(false);
    const [form, setForm] = useState({ numero: '', fecha: '', monto: '', motivo: '' });
    const [devolviendo, setDevolviendo] = useState(false);

    const conDeuda = CODIGOS_DOC_CON_DEUDA.includes(compra.tipo_documento_codigo || '');
    const ncs = compra.notas_credito_proveedor || [];
    const devoluciones = compra.devoluciones_proveedor || [];
    const puedeDevolver = admin && compra.estado === 'RECIBIDA' && !compra.caja_chica_id;
    if (!conDeuda && !devoluciones.length && !puedeDevolver) return null;

    async function ejecutar(fn: () => Promise<Compra>) {
        setOcupado(true);
        try {
            onActualizada(await fn());
            return true;
        } catch (e: any) {
            alert(e.message);
            return false;
        } finally {
            setOcupado(false);
        }
    }

    function abrirFormulario(nc?: NotaCreditoProveedor) {
        setForm({ numero: '', fecha: '', monto: nc?.monto_esperado ? String(Math.round(nc.monto_esperado)) : '', motivo: '' });
        setCompletando(nc ? nc.id : null);
        setNueva(!nc);
    }

    async function guardarNC() {
        const datos = { numero_documento: form.numero.trim(), fecha_emision: form.fecha || undefined, monto_total: num(form.monto) };
        if (!datos.numero_documento) return alert('Indica el número de la nota de crédito');
        if (!(datos.monto_total > 0)) return alert('Indica el monto de la nota de crédito (con IVA)');
        const ok = completando
            ? await ejecutar(() => registrarNotaCreditoPendiente(completando, datos))
            : await ejecutar(() => crearNotaCreditoProveedor(compra.id, { ...datos, motivo: form.motivo.trim() || undefined }));
        if (ok) { setCompletando(null); setNueva(false); }
    }

    function descartar(nc: NotaCreditoProveedor) {
        const pregunta = nc.estado === 'REGISTRADA'
            ? '¿Por qué anulas esta nota de crédito? La deuda vuelve a subir.'
            : '¿Por qué descartas esta nota de crédito pendiente? (ej: la factura ya viene por lo aceptado)';
        const motivo = prompt(pregunta);
        if (motivo === null) return;
        if (!motivo.trim()) return alert('El motivo es obligatorio');
        ejecutar(() => descartarNotaCredito(nc.id, motivo.trim()));
    }

    function anularDevolucion(id: number) {
        const motivo = prompt('¿Por qué anulas la devolución? La mercadería vuelve al stock del local.');
        if (motivo === null) return;
        if (!motivo.trim()) return alert('El motivo es obligatorio');
        ejecutar(() => anularDevolucionProveedor(id, motivo.trim()));
    }

    const formularioNC = (
        <div className="bg-slate-900/60 rounded-lg p-3 grid grid-cols-1 sm:grid-cols-4 gap-3 text-sm">
            <label className="text-gray-400">N.º nota de crédito
                <input className={inputCls} value={form.numero} onChange={e => setForm({ ...form, numero: e.target.value })} />
            </label>
            <label className="text-gray-400">Fecha emisión
                <input type="date" className={inputCls} value={form.fecha} onChange={e => setForm({ ...form, fecha: e.target.value })} />
            </label>
            <label className="text-gray-400">Monto total (con IVA)
                <input inputMode="numeric" className={inputCls} value={form.monto} onChange={e => setForm({ ...form, monto: e.target.value })} />
            </label>
            {nueva ? (
                <label className="text-gray-400">Motivo
                    <input className={inputCls} value={form.motivo} placeholder="ej: descuento comercial" onChange={e => setForm({ ...form, motivo: e.target.value })} />
                </label>
            ) : <div />}
            <div className="sm:col-span-4 flex justify-end gap-2">
                <button className={`${btn} text-gray-300 hover:bg-slate-700`} onClick={() => { setCompletando(null); setNueva(false); }}>Cancelar</button>
                <button className={`${btn} bg-primary text-slate-900`} disabled={ocupado} onClick={guardarNC}>Registrar nota de crédito</button>
            </div>
        </div>
    );

    return (
        <div className="bg-slate-800 rounded-lg p-4 md:p-6 mb-6 space-y-5" data-testid="bloque-nc-devoluciones">
            {conDeuda && (
                <section className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <h2 className="text-xl font-bold text-white">Notas de crédito del proveedor</h2>
                        {admin && !nueva && completando === null && (
                            <button className={`${btn} bg-slate-700 text-white hover:bg-slate-600`} onClick={() => abrirFormulario()}>+ Agregar nota de crédito</button>
                        )}
                    </div>
                    <p className="text-xs text-gray-400">
                        Las emite el proveedor sobre esta factura. Las registradas descuentan la deuda; el total de la factura no cambia.
                    </p>
                    {nueva && formularioNC}
                    {!ncs.length && !nueva && <p className="text-sm text-gray-500">Sin notas de crédito.</p>}
                    <ul className="space-y-2">
                        {ncs.map(nc => {
                            const e = ESTADO_NC[nc.estado];
                            return (
                                <li key={nc.id} className={`rounded-lg border p-3 text-sm ${nc.estado === 'PENDIENTE' ? 'border-amber-600/60' : 'border-slate-700'} ${nc.estado === 'DESCARTADA' ? 'opacity-60' : ''}`}>
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <span className={`px-2 py-0.5 rounded text-xs font-bold ${e?.cls}`}>{e?.texto}</span>
                                            <span className="text-white font-medium">
                                                {nc.numero_documento ? `NC n.º ${nc.numero_documento}` : 'Esperando nota de crédito'}
                                            </span>
                                            <span className="text-gray-400">· {ORIGEN_NC_LABEL[nc.origen] || nc.origen}</span>
                                        </div>
                                        <div className="font-mono text-white">
                                            {nc.estado === 'REGISTRADA' ? clp(nc.monto_total) : `esperado ${clp(nc.monto_esperado)}`}
                                        </div>
                                    </div>
                                    {nc.motivo && <div className="text-gray-300 mt-1">{nc.motivo}</div>}
                                    <div className="text-xs text-gray-500 mt-1">
                                        Creada {fecha(nc.created_at)}
                                        {nc.fecha_emision && ` · emitida ${fecha(nc.fecha_emision)}`}
                                        {nc.estado === 'REGISTRADA' && nc.monto_esperado && Math.round(nc.monto_esperado) !== Math.round(nc.monto_total || 0) && ` · esperado ${clp(nc.monto_esperado)}`}
                                        {nc.motivo_descarte && ` · descartada: ${nc.motivo_descarte}`}
                                    </div>
                                    {admin && nc.estado !== 'DESCARTADA' && completando !== nc.id && (
                                        <div className="flex justify-end gap-2 mt-2">
                                            {nc.estado === 'PENDIENTE' && (
                                                <button className={`${btn} bg-primary text-slate-900`} disabled={ocupado} onClick={() => abrirFormulario(nc)}>Registrar</button>
                                            )}
                                            <button className={`${btn} text-red-300 hover:bg-red-900/30`} disabled={ocupado} onClick={() => descartar(nc)}>
                                                {nc.estado === 'PENDIENTE' ? 'Descartar' : 'Anular'}
                                            </button>
                                        </div>
                                    )}
                                    {completando === nc.id && <div className="mt-2">{formularioNC}</div>}
                                </li>
                            );
                        })}
                    </ul>
                </section>
            )}

            {(devoluciones.length > 0 || puedeDevolver) && (
                <section className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <h2 className="text-xl font-bold text-white">Devoluciones al proveedor</h2>
                        {puedeDevolver && (
                            <button className={`${btn} bg-amber-600 text-white hover:bg-amber-500`} onClick={() => setDevolviendo(true)}>Devolver al proveedor</button>
                        )}
                    </div>
                    {!devoluciones.length && <p className="text-sm text-gray-500">Sin devoluciones.</p>}
                    <ul className="space-y-2">
                        {devoluciones.map(dv => (
                            <li key={dv.id} className={`rounded-lg border border-slate-700 p-3 text-sm ${dv.estado === 'ANULADA' ? 'opacity-60' : ''}`}>
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <span className="text-white font-medium">Devolución #{dv.id} · {fecha(dv.created_at)}{dv.creado_por_nombre ? ` · ${dv.creado_por_nombre}` : ''}</span>
                                    {dv.estado === 'ANULADA'
                                        ? <span className="px-2 py-0.5 rounded text-xs font-bold bg-slate-700 text-slate-400">Anulada</span>
                                        : admin && <button className={`${btn} text-red-300 hover:bg-red-900/30`} disabled={ocupado} onClick={() => anularDevolucion(dv.id)}>Anular</button>}
                                </div>
                                <div className="text-gray-300 mt-1">Motivo: {dv.motivo}</div>
                                <ul className="mt-1 text-gray-400">
                                    {dv.detalles.map(d => {
                                        const p = productos[d.producto_id];
                                        const unidad = p?.unidad_medida_simbolo || 'u.';
                                        return (
                                            <li key={d.id}>
                                                {d.producto_nombre || p?.nombre}: {cant(d.cantidad)} {p?.unidad_compra_descripcion || unidad}
                                                {Number(d.cantidad_inventario) !== Number(d.cantidad) && ` (= ${cant(d.cantidad_inventario)} ${unidad})`}
                                            </li>
                                        );
                                    })}
                                </ul>
                                {dv.motivo_anulacion && <div className="text-xs text-gray-500 mt-1">Anulada: {dv.motivo_anulacion}</div>}
                            </li>
                        ))}
                    </ul>
                </section>
            )}

            {devolviendo && (
                <ModalDevolucion
                    compra={compra}
                    productos={productos}
                    conDeuda={conDeuda}
                    ocupado={ocupado}
                    onCerrar={() => setDevolviendo(false)}
                    onConfirmar={async (motivo, lineas) => {
                        if (await ejecutar(() => crearDevolucionProveedor(compra.id, { motivo, lineas }))) setDevolviendo(false);
                    }}
                />
            )}
        </div>
    );
}

function ModalDevolucion({ compra, productos, conDeuda, ocupado, onCerrar, onConfirmar }: {
    compra: Compra;
    productos: Record<number, Producto>;
    conDeuda: boolean;
    ocupado: boolean;
    onCerrar: () => void;
    onConfirmar: (motivo: string, lineas: { producto_id: number; cantidad: number }[]) => void;
}) {
    const [cantidades, setCantidades] = useState<Record<number, string>>({});
    const [motivo, setMotivo] = useState('');

    const lineas = compra.detalles
        .map(d => ({ d, cantidad: numDec(cantidades[d.producto_id] || '') }))
        .filter(x => x.cantidad > 0);
    const neto = lineas.reduce((s, x) => s + x.cantidad * Number(x.d.precio_unitario), 0);

    function confirmar() {
        if (!lineas.length) return alert('Indica la cantidad a devolver de al menos un producto');
        for (const { d, cantidad } of lineas) {
            const max = Number(d.cantidad) - Number(d.cantidad_devuelta || 0);
            if (cantidad > max + 1e-9) {
                const nombre = productos[d.producto_id]?.nombre || `Producto #${d.producto_id}`;
                return alert(`${nombre}: se pueden devolver como máximo ${cant(max)}`);
            }
        }
        if (!motivo.trim()) return alert('Indica el motivo de la devolución');
        onConfirmar(motivo.trim(), lineas.map(x => ({ producto_id: x.d.producto_id, cantidad: x.cantidad })));
    }

    return (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4" role="dialog" aria-modal="true">
            <div className="bg-slate-800 rounded-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto p-5 space-y-4">
                <h3 className="text-lg font-bold text-white">Devolver al proveedor · Compra #{compra.id}</h3>
                <p className="text-sm text-gray-400">
                    Cantidades en la unidad de compra. La mercadería sale del stock del local y la compra no cambia
                    (sigue coincidiendo con la factura).
                </p>
                <ul className="divide-y divide-slate-700">
                    {compra.detalles.map(d => {
                        const p = productos[d.producto_id];
                        const factor = Number(p?.factor_conversion_compra) || 1;
                        const unidadStock = p?.unidad_medida_simbolo || 'u.';
                        const unidadCompra = p?.unidad_compra_descripcion || unidadStock;
                        const devuelto = Number(d.cantidad_devuelta || 0);
                        const max = Number(d.cantidad) - devuelto;
                        const valor = numDec(cantidades[d.producto_id] || '');
                        return (
                            <li key={d.id} className="py-3 flex flex-col sm:flex-row sm:items-center gap-2">
                                <div className="flex-1 min-w-0">
                                    <div className="text-white font-medium break-words">{p?.nombre || `Producto #${d.producto_id}`}</div>
                                    <div className="text-xs text-gray-400">
                                        Comprado {cant(Number(d.cantidad))} · {devuelto ? `ya devuelto ${cant(devuelto)} · ` : ''}máx. {cant(max)} · por {unidadCompra}
                                    </div>
                                    {valor > 0 && (
                                        <div className="text-xs text-amber-300">= {cant(valor * factor)} {unidadStock} salen del stock</div>
                                    )}
                                </div>
                                <input inputMode="decimal" disabled={max <= 0} placeholder="0"
                                    className="w-28 bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-white text-right disabled:opacity-40"
                                    value={cantidades[d.producto_id] || ''}
                                    onChange={e => setCantidades({ ...cantidades, [d.producto_id]: e.target.value })} />
                            </li>
                        );
                    })}
                </ul>
                <label className="block text-sm text-gray-400">Motivo (obligatorio)
                    <input className={inputCls} value={motivo} placeholder="ej: 5 kg en mal estado" onChange={e => setMotivo(e.target.value)} />
                </label>
                {conDeuda && neto > 0 && (
                    <div className="text-sm text-amber-200 bg-amber-900/20 border border-amber-700/50 rounded-lg p-3">
                        Quedará una nota de crédito pendiente por aprox. {clp(Math.round(neto * 1.19))} (neto {clp(neto)} + IVA).
                        Pídela al proveedor y regístrala cuando llegue.
                    </div>
                )}
                <div className="flex justify-end gap-2">
                    <button className={`${btn} text-gray-300 hover:bg-slate-700`} onClick={onCerrar}>Cancelar</button>
                    <button className={`${btn} bg-amber-600 text-white`} disabled={ocupado} onClick={confirmar}>Registrar devolución</button>
                </div>
            </div>
        </div>
    );
}
