'use client';

// Recepción a ciegas: quien recibe NO ve cantidades pedidas ni precios; el backend tampoco los envía.
import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import PageHeader from '@/components/ui/PageHeader';
import { getTiposDocumento, TipoDocumento } from '@/lib/api/maestras';
import { getProductos, Producto } from '@/lib/api/productos';
import { useAuth } from '@/lib/AuthProvider';
import {
    getVistaRecepcion, registrarConteo, confirmarRecepcion, cancelarRecepcion,
    RecepcionVista, ResultadoConteo, LineaConteo, ProductoRecepcion,
} from '@/lib/api/ordenesCompra';
import ProductoAutocomplete from '../../../cotizaciones/components/ProductoAutocomplete';

interface Fila {
    producto_id: number;
    nombre: string;
    detalle: string;
    unidadCompra: string;
    factor: number;
    unidadStock: string;
    recibida: string;
    rechaza: boolean;
    rechazada: string;
    motivoRechazo: string;
    fueraDeOC: boolean;
    motivoFuera: string;
}

const DOCS_RECEPCION = ['GUI', 'FAC', 'BOL'];
const inputCls = 'w-full bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-white';
const numCls = 'w-28 bg-slate-700 border border-slate-600 rounded-lg px-3 py-3 text-white text-right text-lg';

const num = (v: string) => { const n = parseFloat(v.replace(',', '.')); return isNaN(n) ? NaN : n; };
const detalleProducto = (p: ProductoRecepcion) =>
    [`Se recibe por ${p.unidad_compra || p.unidad_stock || 'unidad'}`, p.sku && `SKU ${p.sku}`].filter(Boolean).join(' · ');

function filaVacia(p: ProductoRecepcion, fueraDeOC = false): Fila {
    return {
        producto_id: p.producto_id, nombre: p.nombre, detalle: detalleProducto(p),
        unidadCompra: p.unidad_compra || p.unidad_stock || 'unidad', factor: Number(p.factor_conversion) || 1, unidadStock: p.unidad_stock || 'u.',
        recibida: '', rechaza: false,
        rechazada: '', motivoRechazo: '', fueraDeOC, motivoFuera: '',
    };
}

export default function RecibirOrdenPage() {
    const { id } = useParams<{ id: string }>();
    const { user } = useAuth();
    const [vista, setVista] = useState<RecepcionVista | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [tipos, setTipos] = useState<TipoDocumento[]>([]);
    const [catalogo, setCatalogo] = useState<Producto[]>([]);
    const [tipoDoc, setTipoDoc] = useState(0);
    const [numeroDoc, setNumeroDoc] = useState('');
    const [notas, setNotas] = useState('');
    const [filas, setFilas] = useState<Fila[]>([]);
    const [agregando, setAgregando] = useState(false);
    const [enviando, setEnviando] = useState(false);
    // Paso de reconteo
    const [recepcionId, setRecepcionId] = useState<number | null>(null);
    const [aRevisar, setARevisar] = useState<Fila[]>([]);
    const [mensaje, setMensaje] = useState('');
    const [terminado, setTerminado] = useState<ResultadoConteo | null>(null);

    const cargar = useCallback(async () => {
        try {
            const v = await getVistaRecepcion(Number(id));
            setVista(v);
            const rev = v.recepcion_en_revision;
            if (rev) {
                // Retomar el reconteo pendiente con lo que la propia vendedora había contado
                setRecepcionId(rev.id);
                setMensaje(`Revisa nuevamente: ${rev.productos_a_revisar.map(p => p.nombre).join(', ')}.`);
                setARevisar(rev.productos_a_revisar.map(p => {
                    const l = rev.lineas.find(x => x.producto_id === p.producto_id);
                    return {
                        ...filaVacia(p), recibida: l ? String(l.cantidad_recibida) : '',
                        rechaza: !!l && l.cantidad_rechazada > 0, rechazada: l && l.cantidad_rechazada ? String(l.cantidad_rechazada) : '',
                        motivoRechazo: l?.motivo_rechazo || '',
                    };
                }));
            } else {
                setFilas(v.productos.map(p => filaVacia(p)));
            }
        } catch (e: any) {
            setError(e.message);
        }
    }, [id]);

    useEffect(() => {
        cargar();
        getTiposDocumento().then(t => {
            const utiles = t.filter(x => x.activo && DOCS_RECEPCION.includes(x.codigo));
            setTipos(utiles.length ? utiles : t.filter(x => x.activo));
        }).catch(() => undefined);
    }, [cargar]);

    const idsEnLista = useMemo(() => new Set(filas.map(f => f.producto_id)), [filas]);
    const pedidoAdmin = useMemo(
        () => new Map((vista?.pedidos_admin || []).map(p => [p.producto_id, p])),
        [vista],
    );
    const fmt = (n: number) => n.toLocaleString('es-CL', { maximumFractionDigits: 3 });

    async function abrirAgregar() {
        setAgregando(true);
        if (catalogo.length === 0) {
            try { setCatalogo((await getProductos()).filter(p => p.activo)); } catch (e: any) { alert(e.message); }
        }
    }

    function agregarFueraDeOC(pid: number) {
        if (!pid) return;
        if (idsEnLista.has(pid)) { alert('Ese producto ya está en la lista'); return; }
        const p = catalogo.find(x => x.id === pid);
        if (!p) return;
        setFilas(prev => [...prev, filaVacia({
            producto_id: p.id, nombre: p.nombre, sku: p.sku, unidad_compra: p.unidad_compra_descripcion,
            factor_conversion: Number(p.factor_conversion_compra) || 1, unidad_stock: p.unidad_medida_simbolo,
        }, true)]);
        setAgregando(false);
    }

    const editar = (setter: typeof setFilas, i: number, cambios: Partial<Fila>) =>
        setter(prev => prev.map((f, j) => j === i ? { ...f, ...cambios } : f));

    function validar(lista: Fila[]): string | null {
        for (const f of lista) {
            const r = num(f.recibida);
            if (isNaN(r) || r < 0) return `${f.nombre}: anota cuánto llegó (0 si no llegó)`;
            if (f.rechaza) {
                const x = num(f.rechazada);
                if (isNaN(x) || x <= 0) return `${f.nombre}: anota cuánto rechazas`;
                if (x > r) return `${f.nombre}: lo rechazado no puede ser mayor que lo que llegó`;
                if (!f.motivoRechazo.trim()) return `${f.nombre}: indica por qué rechazas`;
            }
            if (f.fueraDeOC) {
                if (!(r > 0)) return `${f.nombre}: anota cuánto llegó`;
                if (!f.motivoFuera.trim()) return `${f.nombre}: indica por qué recibes un producto que no está en la orden`;
            }
        }
        return null;
    }

    const aLinea = (f: Fila): LineaConteo => ({
        producto_id: f.producto_id,
        cantidad_recibida: num(f.recibida),
        cantidad_rechazada: f.rechaza ? num(f.rechazada) : 0,
        motivo_rechazo: f.rechaza ? f.motivoRechazo.trim() : null,
        motivo_fuera_oc: f.fueraDeOC ? f.motivoFuera.trim() : null,
    });

    async function enviarConteo() {
        if (!tipoDoc) return alert('Indica el documento que trae el proveedor (guía, factura o boleta)');
        const err = validar(filas);
        if (err) return alert(err);
        setEnviando(true);
        try {
            const r = await registrarConteo(Number(id), {
                tipo_documento_id: tipoDoc, numero_documento: numeroDoc.trim() || null, notas: notas.trim() || null,
                lineas: filas.map(aLinea),
            });
            if (r.estado === 'CONFIRMADA') {
                setTerminado(r);
            } else {
                setRecepcionId(r.recepcion_id);
                setMensaje(r.mensaje);
                setARevisar(r.productos_a_revisar.map(p => {
                    const f = filas.find(x => x.producto_id === p.producto_id);
                    return f ? { ...f } : filaVacia(p);
                }));
                window.scrollTo({ top: 0, behavior: 'smooth' });
            }
        } catch (e: any) {
            alert(e.message);
        } finally {
            setEnviando(false);
        }
    }

    async function enviarReconteo() {
        const err = validar(aRevisar);
        if (err) return alert(err);
        setEnviando(true);
        try {
            setTerminado(await confirmarRecepcion(recepcionId!, aRevisar.map(aLinea)));
        } catch (e: any) {
            alert(e.message);
        } finally {
            setEnviando(false);
        }
    }

    async function empezarDeNuevo() {
        if (!confirm('Se descarta el conteo anterior y empiezas a contar desde cero. ¿Continuar?')) return;
        try {
            await cancelarRecepcion(recepcionId!);
            setRecepcionId(null); setARevisar([]); setMensaje('');
            await cargar();
        } catch (e: any) {
            alert(e.message);
        }
    }

    if (error) return <div className="p-6 text-red-400">{error} <Link href="/admin/compras/recepcion" className="underline">Volver</Link></div>;
    if (!vista) return <div className="p-6 text-gray-300">Cargando...</div>;

    if (terminado) {
        return (
            <div className="max-w-xl mx-auto bg-slate-800 rounded-xl p-6 text-center space-y-4">
                <div className="text-5xl">✅</div>
                <div className="text-white text-lg font-semibold">{vista.codigo} recibida</div>
                <p className="text-gray-300">{terminado.mensaje}</p>
                <Link href="/admin/compras/recepcion" className="inline-block bg-primary text-slate-900 font-semibold px-6 py-3 rounded-lg">Volver a recepciones</Link>
            </div>
        );
    }

    const tarjeta = (f: Fila, i: number, setter: typeof setFilas, quitable: boolean) => (
        <div key={f.producto_id} className={`rounded-xl p-4 border ${f.fueraDeOC ? 'border-amber-600 bg-amber-900/20' : 'border-slate-700 bg-slate-800'}`}>
            <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                    <div className="text-white font-semibold text-base break-words">{f.nombre}</div>
                    <div className="text-xs text-gray-400">{f.detalle}</div>
                    {(() => {
                        // Lo que entra al stock: lo que llegó menos lo rechazado, por el factor de la unidad de compra
                        const llego = num(f.recibida) || 0;
                        const rechazo = f.rechaza ? (num(f.rechazada) || 0) : 0;
                        const alStock = Math.max(llego - rechazo, 0) * f.factor;
                        return (
                            <div className="text-xs text-emerald-400">
                                = {fmt(alStock)} {f.unidadStock} al stock
                                {f.factor !== 1 && ` (1 ${f.unidadCompra} = ${fmt(f.factor)} ${f.unidadStock})`}
                            </div>
                        );
                    })()}
                    {f.fueraDeOC && <div className="text-xs text-amber-300 mt-1">No está en la orden</div>}
                    {pedidoAdmin.has(f.producto_id) && (() => {
                        const p = pedidoAdmin.get(f.producto_id)!;
                        return (
                            <div className="text-xs text-blue-300 mt-1" title="Solo lo ven los administradores">
                                Pedido {fmt(p.pedido)}{p.pendiente !== p.pedido && ` · falta recibir ${fmt(p.pendiente)}`}
                            </div>
                        );
                    })()}
                </div>
                <label className="flex flex-col items-end text-xs text-gray-400 shrink-0">
                    Llegó
                    <input inputMode="decimal" className={numCls} value={f.recibida} placeholder="0"
                        onChange={e => editar(setter, i, { recibida: e.target.value })} />
                </label>
            </div>
            {f.fueraDeOC && (
                <input className={`${inputCls} mt-3`} placeholder="¿Por qué lo recibes? (obligatorio)" value={f.motivoFuera}
                    onChange={e => editar(setter, i, { motivoFuera: e.target.value })} />
            )}
            <div className="mt-3 flex flex-wrap items-center gap-3">
                <label className="flex items-center gap-2 text-sm text-gray-300">
                    <input type="checkbox" className="w-5 h-5" checked={f.rechaza}
                        onChange={e => editar(setter, i, { rechaza: e.target.checked })} />
                    Rechazar una parte (mal estado, vencido...)
                </label>
                {quitable && (
                    <button onClick={() => setter(prev => prev.filter((_, j) => j !== i))} className="ml-auto text-red-400 text-sm">Quitar</button>
                )}
            </div>
            {f.rechaza && (
                <div className="mt-2 flex flex-col sm:flex-row gap-2">
                    <input inputMode="decimal" className={`${inputCls} sm:w-32`} placeholder="Cantidad" value={f.rechazada}
                        onChange={e => editar(setter, i, { rechazada: e.target.value })} />
                    <input className={inputCls} placeholder="Motivo del rechazo (obligatorio)" value={f.motivoRechazo}
                        onChange={e => editar(setter, i, { motivoRechazo: e.target.value })} />
                </div>
            )}
        </div>
    );

    const cabecera = (
        <div className="bg-slate-800 rounded-xl p-4 mb-4">
            <div className="text-white text-lg font-semibold">{vista.proveedor_nombre}</div>
            <div className="text-sm text-gray-400">{vista.codigo} · {vista.local_nombre}</div>
        </div>
    );

    if (recepcionId) {
        return (
            <div className="max-w-2xl mx-auto">
                <PageHeader title="Revisa nuevamente" />
                {cabecera}
                <div className="bg-yellow-900/40 border border-yellow-700 rounded-xl p-4 text-yellow-100 mb-4">
                    <p className="font-semibold">{mensaje}</p>
                    <p className="text-sm mt-1">Estos productos no cuadran con la orden. Vuelve a contarlos con el proveedor presente y corrige si hace falta.
                        Si el conteo está bien, confírmalo igual: el administrador verá la diferencia.</p>
                </div>
                <div className="space-y-3">{aRevisar.map((f, i) => tarjeta(f, i, setARevisar, false))}</div>
                <div className="sticky bottom-0 bg-slate-900/95 py-3 mt-4 flex flex-col gap-2">
                    <button onClick={enviarReconteo} disabled={enviando}
                        className="w-full bg-primary hover:bg-primary-dark disabled:opacity-50 text-slate-900 font-bold py-4 rounded-xl text-lg">
                        {enviando ? 'Confirmando...' : 'Confirmar recepción'}
                    </button>
                    <button onClick={empezarDeNuevo} className="text-sm text-gray-400 underline">Empezar el conteo de nuevo</button>
                </div>
            </div>
        );
    }

    return (
        <div className="max-w-2xl mx-auto">
            <PageHeader title="Recibir mercadería" />
            {cabecera}
            <div className="bg-slate-800 rounded-xl p-4 mb-4 grid gap-3 sm:grid-cols-2">
                <label className="block">
                    <span className="text-sm text-gray-300">Documento que trae *</span>
                    <select className={inputCls} value={tipoDoc} onChange={e => setTipoDoc(Number(e.target.value))}>
                        <option value={0}>Selecciona...</option>
                        {tipos.map(t => <option key={t.id} value={t.id}>{t.nombre}</option>)}
                    </select>
                </label>
                <label className="block">
                    <span className="text-sm text-gray-300">N° del documento</span>
                    <input className={inputCls} value={numeroDoc} onChange={e => setNumeroDoc(e.target.value)} inputMode="numeric" />
                </label>
            </div>
            <p className="text-sm text-gray-400 mb-3">Cuenta cada producto y anota cuánto llegó, en la unidad indicada. Si no llegó, anota 0.</p>
            <div className="space-y-3">
                {filas.map((f, i) => tarjeta(f, i, setFilas, f.fueraDeOC))}
            </div>

            <div className="mt-4">
                {agregando ? (
                    <div className="bg-slate-800 rounded-xl p-4 space-y-2">
                        <div className="text-sm text-amber-300">Agregar un producto que llegó pero no está en la orden</div>
                        <ProductoAutocomplete productos={catalogo.filter(p => !idsEnLista.has(p.id))} value={0}
                            accessToken={user?.access_token ?? undefined} onSelect={agregarFueraDeOC} placeholder="Buscar producto..." />
                        <button onClick={() => setAgregando(false)} className="text-sm text-gray-400 underline">Cancelar</button>
                    </div>
                ) : (
                    <button onClick={abrirAgregar} className="w-full border border-dashed border-slate-600 text-gray-300 rounded-xl py-3">
                        + Llegó un producto que no está en la orden
                    </button>
                )}
            </div>

            <label className="block mt-4">
                <span className="text-sm text-gray-300">Observaciones</span>
                <input className={inputCls} value={notas} onChange={e => setNotas(e.target.value)} placeholder="Opcional" />
            </label>

            <div className="sticky bottom-0 bg-slate-900/95 py-3 mt-4">
                <button onClick={enviarConteo} disabled={enviando}
                    className="w-full bg-primary hover:bg-primary-dark disabled:opacity-50 text-slate-900 font-bold py-4 rounded-xl text-lg">
                    {enviando ? 'Enviando...' : 'Enviar conteo'}
                </button>
            </div>
        </div>
    );
}
