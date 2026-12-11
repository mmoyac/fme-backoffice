'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import PageHeader from '@/components/ui/PageHeader';
import {
    getOrdenCompra, editarOrdenCompra, emitirOrdenCompra, eliminarOrdenCompra, cerrarOrdenCompra,
    anularOrdenCompra, pdfOrdenCompra, guardarArchivo, compartirOrdenCompraWhatsapp, OrdenCompra, OrdenCompraCreate,
} from '@/lib/api/ordenesCompra';
import OrdenCompraForm from '../OrdenCompraForm';
import { EstadoOCBadge, fechaCorta, clp, cantidad } from '../componentes';

const btn = 'px-4 py-2 rounded-lg font-semibold transition-colors disabled:opacity-50 text-center';

export default function DetalleOrdenCompraPage() {
    const { id } = useParams<{ id: string }>();
    const router = useRouter();
    const [oc, setOc] = useState<OrdenCompra | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [editando, setEditando] = useState(false);
    const [ocupado, setOcupado] = useState(false);

    const cargar = useCallback(() => {
        getOrdenCompra(Number(id)).then(setOc).catch(e => setError(e.message));
    }, [id]);
    useEffect(cargar, [cargar]);

    async function accion(fn: () => Promise<OrdenCompra | void>) {
        setOcupado(true);
        try {
            const r = await fn();
            if (r) setOc(r);
        } catch (e: any) {
            alert(e.message);
        } finally {
            setOcupado(false);
        }
    }

    function pedirMotivo(texto: string): string | null {
        const m = prompt(texto);
        if (m === null) return null;
        if (!m.trim()) { alert('Debes indicar un motivo'); return null; }
        return m.trim();
    }

    async function guardarEdicion(datos: OrdenCompraCreate, emitir: boolean) {
        await accion(async () => {
            let r = await editarOrdenCompra(oc!.id, datos);
            if (emitir) r = await emitirOrdenCompra(oc!.id);
            setEditando(false);
            return r;
        });
    }

    if (error) return <div className="p-8 text-red-400">{error}</div>;
    if (!oc) return <div className="p-8 text-gray-300">Cargando...</div>;

    if (editando) {
        return (
            <div>
                <PageHeader title={`Editar ${oc.codigo}`} />
                <OrdenCompraForm inicial={oc} guardando={ocupado} onGuardar={guardarEdicion} onCancelar={() => setEditando(false)} />
            </div>
        );
    }

    const confirmadas = oc.recepciones.filter(r => r.estado === 'CONFIRMADA');
    const enRevision = oc.recepciones.find(r => r.estado === 'EN_REVISION');
    const conPdf = !['BORRADOR', 'ANULADA'].includes(oc.estado);

    return (
        <div className="space-y-6">
            <PageHeader
                title={oc.codigo}
                actions={
                    <>
                        <Link href="/admin/compras/ordenes" className={`${btn} bg-slate-700 hover:bg-slate-600 text-white`}>Volver</Link>
                        {oc.estado === 'BORRADOR' && (
                            <>
                                <button disabled={ocupado} onClick={() => setEditando(true)} className={`${btn} bg-slate-600 hover:bg-slate-500 text-white`}>Editar</button>
                                <button disabled={ocupado} className={`${btn} bg-red-800 hover:bg-red-700 text-white`}
                                    onClick={() => confirm(`¿Eliminar el borrador ${oc.codigo}?`) && accion(async () => {
                                        await eliminarOrdenCompra(oc.id);
                                        router.push('/admin/compras/ordenes');
                                    })}>Eliminar</button>
                                <button disabled={ocupado} className={`${btn} bg-primary hover:bg-primary-dark text-slate-900`}
                                    onClick={() => confirm('Al emitir ya no se puede editar y queda disponible para recibir en el local. ¿Emitir?')
                                        && accion(() => emitirOrdenCompra(oc.id))}>Emitir</button>
                            </>
                        )}
                        {conPdf && (
                            <>
                                <button disabled={ocupado} className={`${btn} bg-slate-600 hover:bg-slate-500 text-white`}
                                    onClick={() => accion(async () => { const { blob, nombre } = await pdfOrdenCompra(oc.id); guardarArchivo(blob, nombre); })}>
                                    Descargar PDF
                                </button>
                                <button disabled={ocupado} className={`${btn} bg-emerald-600 hover:bg-emerald-700 text-white`}
                                    onClick={() => accion(async () => {
                                        const r = await compartirOrdenCompraWhatsapp(oc);
                                        if (r === 'descargado') alert('Se descargó el PDF y se abrió WhatsApp: adjunta el PDF en la conversación.');
                                    })}>
                                    Enviar por WhatsApp
                                </button>
                            </>
                        )}
                        {(oc.estado === 'EMITIDA' || oc.estado === 'RECIBIDA_PARCIAL') && (
                            <Link href={`/admin/compras/recepcion/${oc.id}`} className={`${btn} bg-primary hover:bg-primary-dark text-slate-900`}>
                                {enRevision ? 'Continuar recepción' : 'Recibir mercadería'}
                            </Link>
                        )}
                        {oc.estado === 'EMITIDA' && (
                            <button disabled={ocupado} className={`${btn} bg-red-800 hover:bg-red-700 text-white`}
                                onClick={() => { const m = pedirMotivo('Motivo de la anulación:'); if (m) accion(() => anularOrdenCompra(oc.id, m)); }}>
                                Anular
                            </button>
                        )}
                        {oc.estado === 'RECIBIDA_PARCIAL' && (
                            <button disabled={ocupado} className={`${btn} bg-purple-700 hover:bg-purple-600 text-white`}
                                onClick={() => { const m = pedirMotivo('El saldo pendiente no se recibirá. Motivo del cierre:'); if (m) accion(() => cerrarOrdenCompra(oc.id, m)); }}>
                                Cerrar con saldo
                            </button>
                        )}
                    </>
                }
            />

            <div className="bg-slate-800 rounded-xl p-4 md:p-6 grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
                <div>
                    <div className="text-gray-400">Proveedor</div>
                    <div className="text-white font-medium">{oc.proveedor_nombre}</div>
                    {oc.proveedor_telefono && <div className="text-gray-400">Tel. {oc.proveedor_telefono}</div>}
                </div>
                <div>
                    <div className="text-gray-400">Entregar en</div>
                    <div className="text-white font-medium">{oc.local_nombre}</div>
                    <div className="text-gray-400">Entrega esperada: {fechaCorta(oc.fecha_entrega_esperada)}</div>
                </div>
                <div className="space-y-1">
                    <div><EstadoOCBadge estado={oc.estado} /></div>
                    <div className="text-gray-400">Creada {fechaCorta(oc.created_at)}{oc.creado_por && ` por ${oc.creado_por}`}</div>
                    {oc.emitida_at && <div className="text-gray-400">Emitida {fechaCorta(oc.emitida_at)}</div>}
                    {oc.motivo_cierre && (
                        <div className="text-gray-300">{oc.estado === 'ANULADA' ? 'Anulada' : 'Cerrada'}: {oc.motivo_cierre}</div>
                    )}
                </div>
                {oc.notas && <div className="md:col-span-3 text-gray-300"><span className="text-gray-400">Observaciones:</span> {oc.notas}</div>}
            </div>

            {enRevision && (
                <div className="bg-yellow-900/40 border border-yellow-700 rounded-xl p-4 text-yellow-200 text-sm">
                    Hay una recepción en curso en el local (esperando el reconteo de la vendedora).
                </div>
            )}

            <div className="bg-slate-800 rounded-xl p-4 md:p-6">
                <h2 className="text-lg font-semibold text-white mb-3">
                    {confirmadas.length ? 'Pedido y recibido' : 'Productos'}
                </h2>
                <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                        <thead>
                            <tr className="text-gray-400 border-b border-slate-700">
                                <th className="text-left py-2 pr-3">Producto</th>
                                <th className="text-right px-2">Pedido</th>
                                {confirmadas.length > 0 && <>
                                    <th className="text-right px-2">Recibido</th>
                                    <th className="text-right px-2">Rechazado</th>
                                    <th className="text-right px-2">Aceptado</th>
                                    <th className="text-right px-2">Diferencia</th>
                                </>}
                                <th className="text-right px-2">Precio neto</th>
                                <th className="text-right pl-2">Subtotal</th>
                            </tr>
                        </thead>
                        <tbody>
                            {oc.lineas.map(l => {
                                const dif = confirmadas.length > 0 && Math.abs(l.diferencia) > 1e-9;
                                return (
                                    <tr key={l.id} className={`border-b border-slate-700/60 ${dif || l.rechazado > 0 ? 'bg-amber-900/20' : ''}`}>
                                        <td className="py-2 pr-3">
                                            <div className="text-white">{l.producto_nombre}</div>
                                            <div className="text-xs text-gray-400">{l.unidad_compra || 'Unidad'}{l.producto_sku && ` · SKU ${l.producto_sku}`}</div>
                                            {l.motivos_rechazo.length > 0 && (
                                                <div className="text-xs text-amber-300">Rechazo: {l.motivos_rechazo.join('; ')}</div>
                                            )}
                                        </td>
                                        <td className="text-right px-2 text-white">{cantidad(l.cantidad)}</td>
                                        {confirmadas.length > 0 && <>
                                            <td className="text-right px-2 text-gray-200">{cantidad(l.recibido)}</td>
                                            <td className={`text-right px-2 ${l.rechazado > 0 ? 'text-amber-300' : 'text-gray-400'}`}>{cantidad(l.rechazado)}</td>
                                            <td className="text-right px-2 text-white">{cantidad(l.aceptado)}</td>
                                            <td className={`text-right px-2 font-semibold ${l.diferencia < 0 ? 'text-red-400' : l.diferencia > 0 ? 'text-amber-300' : 'text-green-400'}`}>
                                                {l.diferencia === 0 ? 'OK' : `${l.diferencia > 0 ? '+' : ''}${cantidad(l.diferencia)} ${l.diferencia < 0 ? 'faltan' : 'de más'}`}
                                            </td>
                                        </>}
                                        <td className="text-right px-2 font-mono text-gray-200">{clp(l.precio_unitario)}</td>
                                        <td className="text-right pl-2 font-mono text-white">{clp(l.subtotal)}</td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
                <div className="flex justify-end gap-6 text-sm pt-3">
                    <span className="text-gray-300">Neto <b className="text-white font-mono">{clp(oc.monto_total)}</b></span>
                    <span className="text-gray-300">Con IVA <b className="text-white font-mono">{clp(oc.monto_total * 1.19)}</b></span>
                </div>
            </div>

            {oc.fuera_de_oc.length > 0 && (
                <div className="bg-slate-800 rounded-xl p-4 md:p-6">
                    <h2 className="text-lg font-semibold text-amber-300 mb-3">Recibido sin estar en la orden</h2>
                    <ul className="space-y-2 text-sm">
                        {oc.fuera_de_oc.map((f, i) => (
                            <li key={i} className="border-b border-slate-700/60 pb-2">
                                <div className="text-white">{f.producto_nombre} — aceptado {cantidad(f.aceptado)}{f.rechazado > 0 && ` (rechazado ${cantidad(f.rechazado)})`}</div>
                                <div className="text-gray-400">Motivo: {f.motivo}{f.motivo_rechazo && ` · Rechazo: ${f.motivo_rechazo}`}</div>
                                <div className="text-xs text-gray-500">Recibió {f.recibido_por || '-'} el {fechaCorta(f.fecha)}</div>
                            </li>
                        ))}
                    </ul>
                </div>
            )}

            {confirmadas.length > 0 && (
                <div className="bg-slate-800 rounded-xl p-4 md:p-6">
                    <h2 className="text-lg font-semibold text-white mb-3">Recepciones</h2>
                    <ul className="space-y-2 text-sm">
                        {confirmadas.map(r => (
                            <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-700/60 pb-2">
                                <span className="text-gray-200">
                                    {fechaCorta(r.fecha)} · {r.recibido_por || '-'} · {r.tipo_documento || '-'} {r.numero_documento || ''}
                                    {r.notas && <span className="text-gray-400"> · {r.notas}</span>}
                                </span>
                                {r.compra_id
                                    ? <Link href={`/admin/compras/${r.compra_id}/detalle`} className="text-primary hover:underline">Ver compra #{r.compra_id} y factura →</Link>
                                    : <span className="text-gray-400">Todo rechazado: no generó compra</span>}
                            </li>
                        ))}
                    </ul>
                </div>
            )}
        </div>
    );
}
