'use client';

// Plan de producción desde pre-ventas a clientes (change OpenSpec fme-backend: add-preventa-clientes-masas).
// Suma lo comprometido para una fecha, descuenta el stock del local de producción, muestra el faltante
// de insumos según recetas y genera la orden de producción.

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { PlanProduccion, generarOpsPlan, getPlanProduccion } from '@/lib/api/preventaClientes';
import { useAuth } from '@/lib/AuthProvider';
import { esAdmin } from '@/lib/alcanceLocal';

const TZ = 'America/Santiago';
const hoyCL = () => new Date().toLocaleDateString('en-CA', { timeZone: TZ });
const sumarDias = (f: string, d: number) => { const x = new Date(f + 'T12:00:00'); x.setDate(x.getDate() + d); return x.toLocaleDateString('en-CA'); };
const num = (n: number) => n.toLocaleString('es-CL', { maximumFractionDigits: 3 });
const inputCls = 'w-full bg-slate-700 border border-slate-600 rounded px-3 py-2 text-white';
const btn = 'px-3 py-2 rounded text-sm font-semibold disabled:opacity-50';

export default function PlanProduccionPage() {
    const { user } = useAuth();
    const admin = esAdmin(user);
    const [fecha, setFecha] = useState(sumarDias(hoyCL(), 1));
    const [plan, setPlan] = useState<PlanProduccion | null>(null);
    const [cant, setCant] = useState<Record<number, string>>({});
    const [abiertos, setAbiertos] = useState<Record<number, boolean>>({});
    const [error, setError] = useState<string | null>(null);
    const [aviso, setAviso] = useState<string | null>(null);
    const [cargando, setCargando] = useState(false);
    const [ocupado, setOcupado] = useState(false);

    const cargar = useCallback(async () => {
        setCargando(true);
        setError(null);
        try {
            const p = await getPlanProduccion(fecha);
            setPlan(p);
            setCant(Object.fromEntries(p.lineas.map(l => [l.producto_id, String(l.sugerido)])));
        } catch (e) {
            setPlan(null);
            setError(e instanceof Error ? e.message : 'Error al cargar el plan');
        } finally {
            setCargando(false);
        }
    }, [fecha]);

    useEffect(() => { cargar(); }, [cargar]);

    const aProducir = useMemo(() => (plan?.lineas ?? [])
        .filter(l => l.tiene_receta)
        .map(l => ({ producto_id: l.producto_id, cantidad: Number(cant[l.producto_id]) || 0 }))
        .filter(l => l.cantidad > 0), [plan, cant]);

    // Insumos recalculados con lo que dice "A producir" en este momento.
    const insumos = useMemo(() => (plan?.insumos ?? []).map(i => {
        const requerido = Object.entries(i.por_unidad ?? {})
            .reduce((a, [pid, u]) => a + u * Math.max(0, Number(cant[Number(pid)]) || 0), 0);
        return { ...i, requerido, faltante: Math.max(0, requerido - i.disponible) };
    }).filter(i => i.requerido > 0).sort((a, b) => b.faltante - a.faltante || a.nombre.localeCompare(b.nombre)), [plan, cant]);
    const faltantes = insumos.filter(i => i.faltante > 0).length;

    async function generar() {
        if (!plan) return;
        const msg = aProducir.length
            ? `Se creará una orden de producción con ${aProducir.length} producto(s) y ${plan.cantidad_preventas} pre-venta(s) pasarán a "En preparación".`
            : `No hay nada que producir: las ${plan.cantidad_preventas} pre-venta(s) quedan cubiertas con stock y pasarán a "Lista".`;
        if (!window.confirm(msg + (faltantes ? `\n\nOjo: faltan ${faltantes} insumo(s); la orden no se podrá finalizar sin ellos.` : '') + '\n\n¿Continuar?')) return;
        setOcupado(true);
        setError(null);
        try {
            const r = await generarOpsPlan({ fecha, lineas: aProducir, pedido_ids: plan.pedido_ids });
            setAviso(r.orden_id ? `Orden de producción #${r.orden_id} creada; ${r.preventas} pre-ventas en preparación.` : `${r.preventas} pre-ventas cubiertas con stock, quedaron listas.`);
            await cargar();
        } catch (e) {
            setError(e instanceof Error ? e.message : 'Error al generar');
        } finally {
            setOcupado(false);
        }
    }

    return (
        <div className="max-w-6xl space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                <div>
                    <h1 className="text-2xl md:text-3xl font-bold text-white">Plan de producción</h1>
                    <p className="text-sm text-gray-400">Lo comprometido en pre-ventas a clientes para la fecha, menos el stock del local de producción.</p>
                </div>
                <div className="flex gap-2 items-end">
                    <div><label className="block text-xs text-gray-400 mb-1">Fecha de entrega</label>
                        <input type="date" className={inputCls} value={fecha} onChange={e => setFecha(e.target.value)} /></div>
                    <button type="button" onClick={() => setFecha(sumarDias(hoyCL(), 1))} className={`${btn} bg-slate-700 text-gray-200`}>Mañana</button>
                    <Link href="/admin/preventas" className={`${btn} bg-slate-700 hover:bg-slate-600 text-white`}>🗓️ Pre-ventas</Link>
                </div>
            </div>

            {error && <div className="bg-red-900/40 border border-red-600 text-red-100 rounded p-3 text-sm whitespace-pre-line">{error}</div>}
            {aviso && <div className="bg-green-900/40 border border-green-600 text-green-100 rounded p-3 text-sm flex justify-between"><span>{aviso}</span><button onClick={() => setAviso(null)}>✕</button></div>}
            {cargando && <div className="text-gray-400">Cargando...</div>}

            {plan && (
                <>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                        <Tarjeta titulo="Pre-ventas pendientes" valor={String(plan.cantidad_preventas)} />
                        <Tarjeta titulo="Productos a producir" valor={String(aProducir.length)} />
                        <Tarjeta titulo="Insumos con faltante" valor={String(faltantes)} alerta={faltantes > 0} />
                        <Tarjeta titulo={plan.corte_pasado ? 'Corte (cerrado)' : 'Corte'} valor={plan.hora_corte} sub={plan.local_produccion_nombre} />
                    </div>

                    {!plan.corte_pasado && plan.cantidad_preventas > 0 && (
                        <div className="bg-amber-900/30 border border-amber-700 text-amber-100 rounded p-3 text-sm">
                            Aún no pasa la hora de corte: los locales pueden seguir agregando pre-ventas para esta fecha. Si generas la orden ahora, lo que entre después aparecerá como demanda adicional.
                        </div>
                    )}

                    {plan.ordenes_generadas.length > 0 && (
                        <div className="text-sm text-gray-300">
                            Órdenes ya generadas para esta fecha:{' '}
                            {plan.ordenes_generadas.map(o => (
                                <Link key={o.id} href={`/admin/produccion/${o.id}`} className="underline text-blue-300 mr-2">#{o.id} ({o.estado.toLowerCase()})</Link>
                            ))}
                        </div>
                    )}

                    <div className="bg-slate-800 rounded-lg overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead className="bg-slate-700 text-gray-300 text-left">
                                <tr><th className="p-2">Producto</th><th className="p-2 text-right">Pedido</th><th className="p-2 text-right">Stock central</th>
                                    <th className="p-2 text-right w-32">A producir</th></tr>
                            </thead>
                            <tbody>
                                {plan.lineas.map(l => (
                                    <FilaProducto key={l.producto_id} l={l} valor={cant[l.producto_id] ?? ''} editable={admin && l.tiene_receta}
                                        abierto={!!abiertos[l.producto_id]} onToggle={() => setAbiertos({ ...abiertos, [l.producto_id]: !abiertos[l.producto_id] })}
                                        onChange={v => setCant({ ...cant, [l.producto_id]: v })} />
                                ))}
                                {plan.lineas.length === 0 && (
                                    <tr><td colSpan={4} className="p-4 text-center text-gray-400">
                                        {plan.ordenes_generadas.length ? 'Todas las pre-ventas de esta fecha ya están en producción.' : 'No hay pre-ventas pendientes para esta fecha.'}
                                    </td></tr>
                                )}
                            </tbody>
                        </table>
                    </div>

                    {insumos.length > 0 && (
                        <div className="bg-slate-800 rounded-lg overflow-x-auto">
                            <div className="px-3 py-2 text-white font-semibold">Insumos necesarios (según recetas, en {plan.local_produccion_nombre})</div>
                            <table className="w-full text-sm">
                                <thead className="bg-slate-700 text-gray-300 text-left">
                                    <tr><th className="p-2">Insumo</th><th className="p-2 text-right">Requerido</th><th className="p-2 text-right">Disponible</th><th className="p-2 text-right">Faltante</th></tr>
                                </thead>
                                <tbody>
                                    {insumos.map(i => (
                                        <tr key={i.producto_id} className={`border-t border-slate-700 ${i.faltante > 0 ? 'bg-red-950/40' : ''}`}>
                                            <td className="p-2 text-gray-200">{i.nombre} <span className="text-xs text-gray-500">{i.sku}</span></td>
                                            <td className="p-2 text-right font-mono text-gray-300">{num(i.requerido)} {i.unidad}</td>
                                            <td className="p-2 text-right font-mono text-gray-300">{num(i.disponible)}</td>
                                            <td className={`p-2 text-right font-mono ${i.faltante > 0 ? 'text-red-300 font-bold' : 'text-green-300'}`}>{i.faltante > 0 ? num(i.faltante) : '✓'}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                            <p className="px-3 py-2 text-xs text-gray-500">Los insumos se recalculan con lo que pongas en la columna &quot;A producir&quot;.</p>
                        </div>
                    )}

                    {admin && plan.cantidad_preventas > 0 && (
                        <div className="flex justify-end">
                            <button type="button" disabled={ocupado} onClick={generar} className={`${btn} bg-primary hover:bg-primary-dark text-slate-900 text-base px-5`}>
                                🏭 {aProducir.length ? 'Generar orden de producción' : 'Marcar pre-ventas como listas'}
                            </button>
                        </div>
                    )}
                </>
            )}
        </div>
    );
}

function Tarjeta({ titulo, valor, sub, alerta }: { titulo: string; valor: string; sub?: string; alerta?: boolean }) {
    return (
        <div className={`rounded-lg p-3 ${alerta ? 'bg-red-900/40 border border-red-700' : 'bg-slate-800'}`}>
            <div className="text-xs text-gray-400">{titulo}</div>
            <div className="text-xl font-bold text-white">{valor}</div>
            {sub && <div className="text-xs text-gray-400">{sub}</div>}
        </div>
    );
}

function FilaProducto({ l, valor, editable, abierto, onToggle, onChange }: {
    l: PlanProduccion['lineas'][number]; valor: string; editable: boolean; abierto: boolean; onToggle: () => void; onChange: (v: string) => void;
}) {
    return (
        <>
            <tr className="border-t border-slate-700">
                <td className="p-2 text-gray-200">
                    <button type="button" onClick={onToggle} className="text-left">
                        <span className="text-gray-500 mr-1">{abierto ? '▾' : '▸'}</span>{l.nombre} <span className="text-xs text-gray-500">{l.sku}</span>
                    </button>
                    {!l.tiene_receta && <div className="text-xs text-amber-300">⚠️ Sin receta activa: no se incluye en la orden</div>}
                    {l.cubierto && l.tiene_receta && <div className="text-xs text-green-300">Cubierto con stock</div>}
                </td>
                <td className="p-2 text-right font-mono text-white">{num(l.demanda)}</td>
                <td className="p-2 text-right font-mono text-gray-300">{num(l.stock)}</td>
                <td className="p-2 text-right">
                    {editable
                        ? <input type="number" min="0" step="any" className={inputCls + ' py-1 text-right'} value={valor} onChange={e => onChange(e.target.value)} />
                        : <span className="font-mono text-gray-300">{num(l.sugerido)}</span>}
                </td>
            </tr>
            {abierto && l.por_local.map(pl => (
                <tr key={pl.local_id} className="text-xs text-gray-400">
                    <td className="pl-8 py-1">{pl.local_nombre}</td><td className="py-1 text-right pr-2 font-mono">{num(pl.cantidad)}</td><td colSpan={2} />
                </tr>
            ))}
        </>
    );
}
