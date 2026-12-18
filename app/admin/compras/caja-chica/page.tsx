'use client';

// Caja chica por local (change OpenSpec fme-backend: add-compras-boleta-caja-chica).
// Saldo = cargas y ajustes vigentes − compras con boleta pagadas con la caja. Solo administradores.

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
    CajaChica, MovimientoCajaChica, Rendicion, TipoMovimientoCajaChica,
    anularMovimientoCajaChica, crearCajaChica, descargarRendicionExcel, editarCajaChica,
    getCajasChicas, getMovimientosCajaChica, getRendicion, registrarMovimientoCajaChica,
} from '@/lib/api/cajasChicas';
import { getLocales, Local } from '@/lib/api/locales';
import { useAuth } from '@/lib/AuthProvider';
import { esAdmin } from '@/lib/alcanceLocal';

const pesos = (n: number) => (n < 0 ? '-$' : '$') + Math.abs(Math.round(n)).toLocaleString('es-CL');
const hoy = () => new Date().toLocaleDateString('en-CA');
const inicioMes = () => hoy().slice(0, 8) + '01';
const fechaCL = (iso: string) => iso.slice(0, 10).split('-').reverse().join('-');
const inputCls = 'w-full bg-slate-700 border border-slate-600 rounded px-3 py-2 text-white';
const TIPO_LABEL: Record<string, string> = { CARGA: 'Carga', AJUSTE: 'Ajuste', COMPRA: 'Compra' };

export default function CajaChicaPage() {
    const { user } = useAuth();
    const [cajas, setCajas] = useState<CajaChica[]>([]);
    const [locales, setLocales] = useState<Local[]>([]);
    const [sel, setSel] = useState<CajaChica | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [cargando, setCargando] = useState(true);

    const [nueva, setNueva] = useState({ local_id: 0, nombre: '', fondo: '' });

    const cargar = useCallback(async () => {
        try {
            const [cs, ls] = await Promise.all([getCajasChicas(), getLocales()]);
            setCajas(cs);
            setLocales(ls.filter(l => l.activo));
            setSel(prev => (prev ? cs.find(c => c.id === prev.id) ?? null : null));
        } catch (e) {
            setError(e instanceof Error ? e.message : 'Error al cargar');
        } finally {
            setCargando(false);
        }
    }, []);

    useEffect(() => { cargar(); }, [cargar]);

    if (user && !esAdmin(user)) {
        return <div className="text-gray-300">Solo un administrador puede gestionar la caja chica.</div>;
    }

    async function crear(e: React.FormEvent) {
        e.preventDefault();
        setError(null);
        try {
            const local = locales.find(l => l.id === nueva.local_id);
            await crearCajaChica({
                local_id: nueva.local_id,
                nombre: nueva.nombre.trim() || `Caja chica ${local?.nombre ?? ''}`.trim(),
                fondo_asignado: Number(nueva.fondo) || 0,
            });
            setNueva({ local_id: 0, nombre: '', fondo: '' });
            await cargar();
        } catch (e) {
            setError(e instanceof Error ? e.message : 'Error al crear la caja chica');
        }
    }

    const sinCaja = locales.filter(l => !cajas.some(c => c.local_id === l.id));

    return (
        <div className="max-w-6xl space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <h1 className="text-2xl md:text-3xl font-bold text-white">Caja chica</h1>
                <Link href="/admin/compras/boleta" className="bg-primary hover:bg-primary-dark text-slate-900 font-bold px-4 py-2 rounded text-center">
                    🧾 Registrar compra con boleta
                </Link>
            </div>
            {error && <div className="bg-red-900/40 border border-red-600 text-red-100 rounded p-3 text-sm">{error}</div>}
            {cargando && <div className="text-gray-400">Cargando...</div>}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {cajas.map(c => (
                    <button key={c.id} type="button" onClick={() => setSel(c)}
                        className={`text-left rounded-lg p-4 border transition ${sel?.id === c.id ? 'border-primary bg-slate-700' : 'border-slate-700 bg-slate-800 hover:bg-slate-700'} ${c.activa ? '' : 'opacity-60'}`}>
                        <div className="flex justify-between items-start gap-2">
                            <div>
                                <div className="text-white font-semibold">{c.nombre}</div>
                                <div className="text-xs text-gray-400">{c.local_nombre}{!c.activa && ' · desactivada'}</div>
                            </div>
                            {c.saldo_negativo && <span className="text-xs bg-red-700 text-white px-2 py-0.5 rounded">Saldo negativo</span>}
                        </div>
                        <div className={`text-2xl font-mono mt-2 ${c.saldo < 0 ? 'text-red-300' : 'text-green-300'}`}>{pesos(c.saldo)}</div>
                        <div className="text-xs text-gray-400 mt-1">Fondo {pesos(c.fondo_asignado)} · Por reponer <b className="text-amber-300">{pesos(c.por_reponer)}</b></div>
                    </button>
                ))}
            </div>

            {sinCaja.length > 0 && (
                <form onSubmit={crear} className="bg-slate-800 rounded-lg p-4 grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
                    <div>
                        <label className="block text-sm text-gray-300 mb-1">Local sin caja chica</label>
                        <select className={inputCls} value={nueva.local_id} onChange={e => setNueva({ ...nueva, local_id: Number(e.target.value) })}>
                            <option value={0}>Seleccione...</option>
                            {sinCaja.map(l => <option key={l.id} value={l.id}>{l.nombre}</option>)}
                        </select>
                    </div>
                    <div>
                        <label className="block text-sm text-gray-300 mb-1">Nombre</label>
                        <input className={inputCls}
                            placeholder={`Caja chica ${locales.find(l => l.id === nueva.local_id)?.nombre ?? '(nombre del local)'}`}
                            value={nueva.nombre}
                            onChange={e => setNueva({ ...nueva, nombre: e.target.value })} />
                    </div>
                    <div>
                        <label className="block text-sm text-gray-300 mb-1">Fondo asignado</label>
                        <input type="number" min="0" className={inputCls} placeholder="Ej: 100000" value={nueva.fondo}
                            onChange={e => setNueva({ ...nueva, fondo: e.target.value })} />
                    </div>
                    <button type="submit" disabled={!nueva.local_id} className="bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white px-4 py-2 rounded">
                        + Crear caja chica
                    </button>
                </form>
            )}

            {sel && <DetalleCaja key={sel.id} caja={sel} onCambio={cargar} onError={setError} />}
        </div>
    );
}

function DetalleCaja({ caja, onCambio, onError }: { caja: CajaChica; onCambio: () => Promise<void>; onError: (m: string | null) => void }) {
    const [movs, setMovs] = useState<MovimientoCajaChica[]>([]);
    const [form, setForm] = useState<{ tipo: TipoMovimientoCajaChica; fecha: string; monto: string; descripcion: string }>(
        { tipo: 'CARGA', fecha: hoy(), monto: '', descripcion: '' });
    const [edicion, setEdicion] = useState({ nombre: caja.nombre, fondo: String(caja.fondo_asignado) });
    const [desde, setDesde] = useState(inicioMes());
    const [hasta, setHasta] = useState(hoy());
    const [rend, setRend] = useState<Rendicion | null>(null);
    const [ocupado, setOcupado] = useState(false);

    const cargarMovs = useCallback(() => getMovimientosCajaChica(caja.id).then(setMovs).catch(e => onError(e.message)), [caja.id, onError]);
    useEffect(() => { cargarMovs(); }, [cargarMovs]);

    async function ejecutar(fn: () => Promise<unknown>) {
        onError(null);
        setOcupado(true);
        try {
            await fn();
            await Promise.all([cargarMovs(), onCambio()]);
            if (rend) setRend(await getRendicion(caja.id, desde, hasta));
            return true;
        } catch (e) {
            onError(e instanceof Error ? e.message : 'Error');
            return false;
        } finally {
            setOcupado(false);
        }
    }

    async function registrar(e: React.FormEvent) {
        e.preventDefault();
        const ok = await ejecutar(() => registrarMovimientoCajaChica(caja.id, {
            tipo: form.tipo, fecha: form.fecha, monto: Number(form.monto), descripcion: form.descripcion,
        }));
        if (ok) setForm({ ...form, monto: '', descripcion: '' });
    }

    async function anular(m: MovimientoCajaChica) {
        const motivo = prompt(`Motivo para anular ${TIPO_LABEL[m.tipo].toLowerCase()} de ${pesos(m.monto)}:`);
        if (motivo === null) return;
        await ejecutar(() => anularMovimientoCajaChica(caja.id, m.id, motivo));
    }

    async function verRendicion() {
        onError(null);
        try { setRend(await getRendicion(caja.id, desde, hasta)); } catch (e) { onError(e instanceof Error ? e.message : 'Error'); }
    }

    return (
        <div className="space-y-6">
            <div className="bg-slate-800 rounded-lg p-4 md:p-6 space-y-4">
                <h2 className="text-xl font-bold text-white">{caja.nombre}</h2>
                <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
                    <div>
                        <label className="block text-sm text-gray-300 mb-1">Nombre</label>
                        <input className={inputCls} value={edicion.nombre} onChange={e => setEdicion({ ...edicion, nombre: e.target.value })} />
                    </div>
                    <div>
                        <label className="block text-sm text-gray-300 mb-1">Fondo asignado</label>
                        <input type="number" min="0" className={inputCls} value={edicion.fondo} onChange={e => setEdicion({ ...edicion, fondo: e.target.value })} />
                    </div>
                    <button type="button" disabled={ocupado} className="bg-slate-600 hover:bg-slate-500 text-white px-4 py-2 rounded"
                        onClick={() => ejecutar(() => editarCajaChica(caja.id, { nombre: edicion.nombre, fondo_asignado: Number(edicion.fondo) || 0 }))}>
                        Guardar
                    </button>
                    <button type="button" disabled={ocupado}
                        className={`${caja.activa ? 'bg-red-800 hover:bg-red-700' : 'bg-green-700 hover:bg-green-600'} text-white px-4 py-2 rounded`}
                        onClick={() => (caja.activa ? confirm('¿Desactivar la caja chica? No aceptará cargas ni compras; el historial se conserva.') : true)
                            && ejecutar(() => editarCajaChica(caja.id, { activa: !caja.activa }))}>
                        {caja.activa ? 'Desactivar' : 'Activar'}
                    </button>
                </div>
            </div>

            {caja.activa && (
                <form onSubmit={registrar} className="bg-slate-800 rounded-lg p-4 md:p-6 grid grid-cols-1 md:grid-cols-5 gap-3 items-end">
                    <div>
                        <label className="block text-sm text-gray-300 mb-1">Tipo</label>
                        <select className={inputCls} value={form.tipo} onChange={e => setForm({ ...form, tipo: e.target.value as TipoMovimientoCajaChica })}>
                            <option value="CARGA">Carga / reposición</option>
                            <option value="AJUSTE">Ajuste (+ o −)</option>
                        </select>
                    </div>
                    <div>
                        <label className="block text-sm text-gray-300 mb-1">Fecha</label>
                        <input type="date" className={inputCls} value={form.fecha} onChange={e => setForm({ ...form, fecha: e.target.value })} />
                    </div>
                    <div>
                        <label className="block text-sm text-gray-300 mb-1">Monto{form.tipo === 'AJUSTE' && ' (negativo resta)'}</label>
                        <input type="number" step="any" className={inputCls} value={form.monto} onChange={e => setForm({ ...form, monto: e.target.value })} />
                    </div>
                    <div>
                        <label className="block text-sm text-gray-300 mb-1">{form.tipo === 'AJUSTE' ? 'Motivo *' : 'Descripción'}</label>
                        <input className={inputCls} placeholder={form.tipo === 'CARGA' ? 'Reposición rendición 1-15 dic' : 'Diferencia de arqueo'}
                            value={form.descripcion} onChange={e => setForm({ ...form, descripcion: e.target.value })} />
                    </div>
                    <button type="submit" disabled={ocupado || !form.monto} className="bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white px-4 py-2 rounded">
                        Registrar
                    </button>
                </form>
            )}

            <div className="bg-slate-800 rounded-lg p-4 md:p-6">
                <h3 className="text-lg font-bold text-white mb-3">Cargas y ajustes</h3>
                {movs.length === 0 ? <p className="text-gray-400 text-sm">Sin movimientos.</p> : (
                    <ul className="divide-y divide-slate-700">
                        {movs.map(m => (
                            <li key={m.id} className={`py-2 flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-3 text-sm ${m.anulado ? 'opacity-60' : ''}`}>
                                <span className="text-gray-400 w-24">{fechaCL(m.fecha)}</span>
                                <span className="text-gray-300 w-16">{TIPO_LABEL[m.tipo]}</span>
                                <span className="flex-1 text-white break-words">
                                    {m.descripcion}
                                    {m.anulado && <span className="block text-xs text-red-300">Anulado: {m.anulado_motivo}</span>}
                                </span>
                                <span className={`font-mono w-28 sm:text-right ${m.anulado ? 'line-through' : ''} ${m.monto < 0 ? 'text-red-300' : 'text-green-300'}`}>{pesos(m.monto)}</span>
                                {!m.anulado && <button type="button" onClick={() => anular(m)} disabled={ocupado} className="text-red-400 hover:text-red-300 text-xs sm:w-14">Anular</button>}
                            </li>
                        ))}
                    </ul>
                )}
            </div>

            <div className="bg-slate-800 rounded-lg p-4 md:p-6 space-y-4">
                <h3 className="text-lg font-bold text-white">Rendición</h3>
                <div className="flex flex-col sm:flex-row gap-3 sm:items-end">
                    <div>
                        <label className="block text-sm text-gray-300 mb-1">Desde</label>
                        <input type="date" className={inputCls} value={desde} onChange={e => setDesde(e.target.value)} />
                    </div>
                    <div>
                        <label className="block text-sm text-gray-300 mb-1">Hasta</label>
                        <input type="date" className={inputCls} value={hasta} onChange={e => setHasta(e.target.value)} />
                    </div>
                    <button type="button" onClick={verRendicion} className="bg-blue-600 hover:bg-blue-500 text-white px-4 py-2 rounded">Ver</button>
                    <button type="button" className="bg-green-700 hover:bg-green-600 text-white px-4 py-2 rounded"
                        onClick={() => descargarRendicionExcel(caja.id, desde, hasta).catch(e => onError(e.message))}>
                        Exportar a Excel
                    </button>
                </div>
                {rend && (
                    <div className="space-y-3 text-sm">
                        <div className="grid grid-cols-2 md:grid-cols-5 gap-2">
                            {[['Saldo inicial', rend.saldo_inicial], ['Cargas', rend.total_cargas], ['Ajustes', rend.total_ajustes],
                              ['Compras', -rend.total_compras], ['Saldo final', rend.saldo_final]].map(([t, v]) => (
                                <div key={t as string} className="bg-slate-700 rounded p-2">
                                    <div className="text-xs text-gray-400">{t}</div>
                                    <div className={`font-mono ${(v as number) < 0 ? 'text-red-300' : 'text-white'}`}>{pesos(v as number)}</div>
                                </div>
                            ))}
                        </div>
                        {rend.lineas.length === 0 ? <p className="text-gray-400">Sin movimientos en el período.</p> : (
                            <ul className="divide-y divide-slate-700">
                                {rend.lineas.map((l, i) => (
                                    <li key={i} className={`py-2 flex flex-col sm:flex-row gap-1 sm:gap-3 ${l.anulado ? 'opacity-60' : ''}`}>
                                        <span className="text-gray-400 w-24">{fechaCL(l.fecha)}</span>
                                        <span className="text-gray-300 w-16">{TIPO_LABEL[l.tipo]}</span>
                                        <span className="flex-1 text-white break-words">
                                            {l.compra_id ? (
                                                <Link href={`/admin/compras/${l.compra_id}/detalle`} className="underline">
                                                    Compra #{l.compra_id}</Link>
                                            ) : l.descripcion}
                                            {l.proveedor && <> · {l.proveedor}</>}
                                            {l.numero_documento && <> · boleta {l.numero_documento}</>}
                                            {l.anulado && <span className="text-red-300"> (anulado)</span>}
                                        </span>
                                        <span className={`font-mono sm:w-28 sm:text-right ${l.anulado ? 'line-through' : ''} ${l.monto < 0 ? 'text-red-300' : 'text-green-300'}`}>{pesos(l.monto)}</span>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
}
