'use client';

// Pre-venta a clientes (change OpenSpec fme-backend: add-preventa-clientes-masas).
// El local toma la venta con fecha y hora comprometida; la central la produce según el plan de producción
// y al entregarse se convierte en pedido (descuenta stock del local de producción y exige saldo 0).

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
    ConfigPreventa, Modalidad, Preventa, abrirComprobantePreventa, cancelarPreventa, crearPreventa,
    entregarPreventa, getConfigPreventa, getPreciosLocal, guardarConfigPreventa, getPreventas, marcarPreventaLista, registrarPagoPreventa, getOpcionesEntrega, OpcionesEntrega,
} from '@/lib/api/preventaClientes';
import { getClientes, Cliente } from '@/lib/api/clientes';
import { getProductos, Producto } from '@/lib/api/productos';
import { getLocales, getMediosPagoLocal, Local } from '@/lib/api/locales';
import { getLocalesCliente } from '@/lib/api/localesCliente';
import { getStockProductoLocal } from '@/lib/api/inventario';
import { DireccionAutocomplete } from '@/components/ui/DireccionAutocomplete';
import { useAuth } from '@/lib/AuthProvider';
import { esAdmin } from '@/lib/alcanceLocal';

const TZ = 'America/Santiago';
/** 'Ñuñoa ' y 'nunoa' son la misma comuna (misma regla que el backend y la tienda). */
const normalizarComuna = (nombre?: string | null) =>
    (nombre || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim().replace(/\s+/g, ' ');
const pesos = (n: number) => (n < 0 ? '-$' : '$') + Math.abs(Math.round(n)).toLocaleString('es-CL');
const hoyCL = () => new Date().toLocaleDateString('en-CA', { timeZone: TZ });
const sumarDias = (f: string, d: number) => { const x = new Date(f + 'T12:00:00'); x.setDate(x.getDate() + d); return x.toLocaleDateString('en-CA'); };
const fechaHora = (iso: string) => new Date(iso).toLocaleString('es-CL', { timeZone: TZ, day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const inputCls = 'w-full bg-slate-700 border border-slate-600 rounded px-3 py-2 text-white';
const btn = 'px-3 py-2 rounded text-sm font-semibold disabled:opacity-50';
const COLOR_ESTADO: Record<string, string> = {
    PREVENTA: 'bg-purple-700', EN_PREPARACION: 'bg-blue-700', LISTO: 'bg-teal-700',
    EN_RUTA: 'bg-amber-700', ENTREGADO: 'bg-green-700', CANCELADO: 'bg-red-800',
};
const ESTADOS = [
    ['ABIERTAS', 'Abiertas'], ['PREVENTA', 'Pre-venta'], ['EN_PREPARACION', 'En preparación'], ['LISTO', 'Lista'],
    ['EN_RUTA', 'En ruta'], ['ENTREGADO', 'Entregadas'], ['POR_COBRAR', 'Entregadas con saldo'], ['CANCELADO', 'Canceladas'], ['', 'Todas'],
];

interface MedioPago { id: number; nombre: string; plazo_dias?: number; permite_cheque?: boolean }
/** Medio a plazo (p. ej. 'Transferencia a 30 días'): solo para clientes con crédito (misma regla que el backend). */
const esCredito = (m?: MedioPago) => !!m && (m.plazo_dias ?? 0) > 0 && !m.permite_cheque;

export default function PreventasPage() {
    const { user } = useAuth();
    const admin = esAdmin(user);
    const [config, setConfig] = useState<ConfigPreventa | null>(null);
    const [locales, setLocales] = useState<Local[]>([]);
    const [lista, setLista] = useState<Preventa[]>([]);
    const [sel, setSel] = useState<Preventa | null>(null);
    const [nueva, setNueva] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [aviso, setAviso] = useState<string | null>(null);
    const [cargando, setCargando] = useState(true);
    const [f, setF] = useState({ desde: hoyCL(), hasta: sumarDias(hoyCL(), 7), local_id: 0, estado: 'ABIERTAS', q: '' });

    useEffect(() => {
        Promise.all([getConfigPreventa(), getLocales()])
            .then(([c, ls]) => {
                setConfig(c);
                const activos = ls.filter(l => l.activo !== false);
                setLocales(activos);
                if (!admin && user?.local_defecto_id) setF(x => ({ ...x, local_id: user.local_defecto_id as number }));
            })
            .catch(e => setError(e.message));
    }, [admin, user?.local_defecto_id]);

    const cargar = useCallback(async () => {
        setCargando(true);
        try {
            const ps = await getPreventas({
                fecha_desde: f.desde || undefined, fecha_hasta: f.hasta || undefined,
                local_id: f.local_id || undefined, estado: f.estado || undefined, q: f.q || undefined,
            });
            setLista(ps);
            setSel(prev => (prev ? ps.find(p => p.id === prev.id) ?? prev : null));
        } catch (e) {
            setError(e instanceof Error ? e.message : 'Error al cargar');
        } finally {
            setCargando(false);
        }
    }, [f]);

    useEffect(() => { cargar(); }, [cargar]);

    const totales = useMemo(() => ({
        total: lista.reduce((a, p) => a + (p.estado === 'CANCELADO' ? 0 : p.total_a_pagar), 0),
        saldo: lista.reduce((a, p) => a + (p.estado === 'CANCELADO' ? 0 : p.saldo), 0),
    }), [lista]);

    function elegir(p: Preventa) {
        setSel(p);
        setNueva(false);
        setAviso(null);
        if (window.innerWidth < 1024) setTimeout(() => document.getElementById('detalle-preventa')?.scrollIntoView({ behavior: 'smooth' }), 50);
    }

    function alActualizar(p: Preventa, msg?: string) {
        setSel(p);
        setLista(ls => ls.some(x => x.id === p.id) ? ls.map(x => (x.id === p.id ? p : x)) : [p, ...ls]);
        if (msg) setAviso(msg);
    }

    return (
        <div className="max-w-7xl space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                    <h1 className="text-2xl md:text-3xl font-bold text-white">Pre-ventas</h1>
                    {config && (
                        <p className="text-sm text-gray-400">
                            Hora de corte {config.hora_corte} (día anterior a la entrega) · Producción en {config.local_produccion_nombre ?? <b className="text-amber-300">sin configurar</b>}
                            {' · '}Primera fecha disponible: <b className="text-gray-200">{config.primera_fecha_abierta.split('-').reverse().join('-')}</b>
                        </p>
                    )}
                </div>
                <div className="flex gap-2">
                    {admin && <Link href="/admin/produccion/plan" className={`${btn} bg-slate-700 hover:bg-slate-600 text-white`}>📊 Plan de producción</Link>}
                    <button type="button" onClick={() => { setNueva(true); setSel(null); setAviso(null); }} className={`${btn} bg-primary hover:bg-primary-dark text-slate-900`}>
                        + Nueva pre-venta
                    </button>
                </div>
            </div>

            {error && <div className="bg-red-900/40 border border-red-600 text-red-100 rounded p-3 text-sm whitespace-pre-line flex justify-between gap-2"><span>{error}</span><button onClick={() => setError(null)}>✕</button></div>}
            {aviso && <div className="bg-green-900/40 border border-green-600 text-green-100 rounded p-3 text-sm flex justify-between gap-2"><span>{aviso}</span><button onClick={() => setAviso(null)}>✕</button></div>}

            {admin && config && <ConfigCorte config={config} locales={locales} onGuardado={setConfig} onError={setError} />}

            {nueva && config && (
                <NuevaPreventa config={config} locales={locales} localPorDefecto={admin ? 0 : (user?.local_defecto_id ?? 0)}
                    onCancelar={() => setNueva(false)} onError={setError}
                    onCreada={p => { setNueva(false); alActualizar(p, `Pre-venta ${p.numero_pedido} creada`); }} />
            )}

            <div className="bg-slate-800 rounded-lg p-3 grid grid-cols-2 md:grid-cols-6 gap-2 items-end">
                <div><label className="block text-xs text-gray-400 mb-1">Entrega desde</label>
                    <input type="date" className={inputCls} value={f.desde} onChange={e => setF({ ...f, desde: e.target.value })} /></div>
                <div><label className="block text-xs text-gray-400 mb-1">Hasta</label>
                    <input type="date" className={inputCls} value={f.hasta} onChange={e => setF({ ...f, hasta: e.target.value })} /></div>
                <div><label className="block text-xs text-gray-400 mb-1">Local</label>
                    <select className={inputCls} value={f.local_id} onChange={e => setF({ ...f, local_id: Number(e.target.value) })}>
                        <option value={0}>Todos</option>
                        {locales.map(l => <option key={l.id} value={l.id}>{l.nombre}</option>)}
                    </select></div>
                <div><label className="block text-xs text-gray-400 mb-1">Estado</label>
                    <select className={inputCls} value={f.estado} onChange={e => setF({ ...f, estado: e.target.value })}>
                        {ESTADOS.map(([v, n]) => <option key={v} value={v}>{n}</option>)}
                    </select></div>
                <div className="col-span-2"><label className="block text-xs text-gray-400 mb-1">Buscar (número o cliente)</label>
                    <input className={inputCls} value={f.q} onChange={e => setF({ ...f, q: e.target.value })} placeholder="Ej: Pérez" /></div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
                <div className="lg:col-span-3 bg-slate-800 rounded-lg overflow-hidden">
                    <div className="px-3 py-2 text-xs text-gray-400 flex justify-between">
                        <span>{cargando ? 'Cargando...' : `${lista.length} pre-ventas`}</span>
                        <span>Total {pesos(totales.total)} · Saldo por cobrar <b className="text-amber-300">{pesos(totales.saldo)}</b></span>
                    </div>
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead className="bg-slate-700 text-gray-300 text-left">
                                <tr><th className="p-2">Entrega</th><th className="p-2">Cliente</th><th className="p-2 text-right">Total · Saldo</th></tr>
                            </thead>
                            <tbody>
                                {lista.map(p => (
                                    <tr key={p.id} onClick={() => elegir(p)}
                                        className={`border-t border-slate-700 cursor-pointer align-top ${sel?.id === p.id ? 'bg-slate-700' : 'hover:bg-slate-700/60'}`}>
                                        <td className="p-2 text-white">{fechaHora(p.fecha_compromiso)}
                                            <div className="text-xs text-gray-400 break-all">{p.numero_pedido}</div></td>
                                        <td className="p-2 text-gray-200">{p.cliente_nombre}
                                            <div className="text-xs text-gray-400">{p.modalidad_entrega === 'DESPACHO' ? '🚚 Despacho' : '🏪 Retiro'} · {p.local_nombre}</div></td>
                                        <td className="p-2 text-right">
                                            <div className="font-mono text-gray-200">{pesos(p.total_a_pagar)}</div>
                                            <div className={`font-mono text-xs ${p.saldo > 0 ? 'text-amber-300' : 'text-green-300'}`}>saldo {pesos(p.saldo)}</div>
                                            <span className={`inline-block mt-1 text-xs text-white px-2 py-0.5 rounded ${COLOR_ESTADO[p.estado] ?? 'bg-slate-600'}`}>{p.estado_nombre}</span>
                                        </td>
                                    </tr>
                                ))}
                                {!cargando && lista.length === 0 && <tr><td colSpan={3} className="p-4 text-center text-gray-400">Sin pre-ventas con estos filtros</td></tr>}
                            </tbody>
                        </table>
                    </div>
                </div>
                <div className="lg:col-span-2" id="detalle-preventa">
                    {sel
                        ? <DetallePreventa key={sel.id} p={sel} admin={admin} onCambio={alActualizar} onError={setError} />
                        : <div className="bg-slate-800 rounded-lg p-6 text-gray-400 text-sm">Selecciona una pre-venta para ver su detalle, registrar pagos o entregarla.</div>}
                </div>
            </div>
        </div>
    );
}

function ConfigCorte({ config, locales, onGuardado, onError }: {
    config: ConfigPreventa; locales: Local[]; onGuardado: (c: ConfigPreventa) => void; onError: (m: string | null) => void;
}) {
    const [abierto, setAbierto] = useState(!config.local_produccion_id);
    const [hora, setHora] = useState(config.hora_corte);
    const [local, setLocal] = useState(config.local_produccion_id ?? 0);
    const [ocupado, setOcupado] = useState(false);
    if (!abierto) {
        return <button type="button" onClick={() => setAbierto(true)} className="text-xs text-gray-400 hover:text-white underline">⚙️ Configurar hora de corte y local de producción</button>;
    }
    async function guardar() {
        onError(null);
        setOcupado(true);
        try {
            onGuardado(await guardarConfigPreventa({ hora_corte: hora, local_produccion_id: local || undefined }));
            setAbierto(false);
        } catch (e) {
            onError(e instanceof Error ? e.message : 'Error al guardar');
        } finally {
            setOcupado(false);
        }
    }
    return (
        <div className="bg-slate-800 rounded-lg p-3 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end border border-slate-600">
            <div><label className="block text-xs text-gray-400 mb-1">Hora de corte (día anterior)</label>
                <input type="time" className={inputCls} value={hora} onChange={e => setHora(e.target.value)} /></div>
            <div><label className="block text-xs text-gray-400 mb-1">Local de producción</label>
                <select className={inputCls} value={local} onChange={e => setLocal(Number(e.target.value))}>
                    <option value={0}>Seleccione...</option>
                    {locales.map(l => <option key={l.id} value={l.id}>{l.nombre}</option>)}
                </select></div>
            <button type="button" disabled={ocupado} onClick={guardar} className={`${btn} bg-blue-600 hover:bg-blue-500 text-white`}>Guardar</button>
            <button type="button" onClick={() => setAbierto(false)} className={`${btn} bg-slate-700 text-gray-200`}>Cerrar</button>
        </div>
    );
}

function NuevaPreventa({ config, locales, localPorDefecto, onCancelar, onCreada, onError }: {
    config: ConfigPreventa; locales: Local[]; localPorDefecto: number;
    onCancelar: () => void; onCreada: (p: Preventa) => void; onError: (m: string | null) => void;
}) {
    const [clientes, setClientes] = useState<Cliente[]>([]);
    const [productos, setProductos] = useState<Producto[]>([]);
    const [precios, setPrecios] = useState<Record<number, number>>({});
    const [medios, setMedios] = useState<MedioPago[]>([]);
    const [buscaCliente, setBuscaCliente] = useState('');
    const [buscaProd, setBuscaProd] = useState('');
    const [ocupado, setOcupado] = useState(false);
    const [form, setForm] = useState({
        cliente_id: 0, local_id: localPorDefecto, modalidad: 'RETIRO' as Modalidad,
        fecha: config.primera_fecha_abierta, hora: '10:00', notas: '', direccion: '', comuna: '',
        abono: '', medio_pago_id: 0,
    });
    const [items, setItems] = useState<{ producto_id: number; cantidad: string }[]>([]);
    // Despacho: mismas reglas que el checkout de la tienda. Solo a comunas con tarifa activa; la dirección
    // elegida de Mapbox en esa comuna queda verificada, si no, hay que confirmar la comuna a mano.
    const [entrega, setEntrega] = useState<OpcionesEntrega>({ comunas: [], monto_minimo_gratis: null });
    // Comuna que Mapbox dio para la última dirección elegida de las sugerencias.
    const [ubicada, setUbicada] = useState<{ direccion: string; comuna: string } | null>(null);
    const [confirmaComuna, setConfirmaComuna] = useState(false);
    useEffect(() => {
        getOpcionesEntrega().then(setEntrega).catch(e => onError(e.message));
    }, [onError]);
    const tarifaDe = (comuna?: string | null) =>
        entrega.comunas.find(t => normalizarComuna(t.comuna) === normalizarComuna(comuna));
    const hayDespacho = entrega.comunas.length > 0;
    /** Cualquier cambio de dirección o comuna anula la verificación previa. */
    const reiniciarVerificacion = () => setConfirmaComuna(false);

    const [direcciones, setDirecciones] = useState<{ etiqueta: string; direccion: string; comuna?: string }[]>([]);
    /** Comuna con despacho que corresponde a la de la ficha ('' si no tiene o no hay tarifa ahí). */
    const comunaConDespacho = (comuna?: string | null) => tarifaDe(comuna)?.comuna ?? '';

    // Direcciones del cliente para despacho: la de su ficha + sus locales de despacho registrados.
    useEffect(() => {
        if (form.modalidad !== 'DESPACHO' || !form.cliente_id) { setDirecciones([]); return; }
        const c = clientes.find(x => x.id === form.cliente_id);
        const principal = c?.direccion?.trim() ? [{ etiqueta: 'Dirección del cliente', direccion: c.direccion.trim(), comuna: c.comuna }] : [];
        getLocalesCliente(form.cliente_id)
            .then(ls => ls.filter(l => l.activo !== false && l.direccion?.trim()).map(l => ({ etiqueta: l.nombre, direccion: l.direccion.trim(), comuna: undefined as string | undefined })))
            .catch(() => [])
            .then(otros => {
                const todas = [...principal, ...otros];
                setDirecciones(todas);
                if (todas.length) setForm(f => {
                    if (f.direccion) return f;
                    reiniciarVerificacion();
                    return { ...f, direccion: todas[0].direccion, comuna: comunaConDespacho(todas[0].comuna) };
                });
            });
    }, [form.modalidad, form.cliente_id, clientes]);

    /** Al elegir despacho o cambiar de cliente, trae la dirección del cliente (sin verificar: hay que confirmar la comuna). */
    function conDatosDespacho(f: typeof form, clienteId = f.cliente_id, forzar = false): typeof form {
        if (f.modalidad !== 'DESPACHO') return f;
        const c = clientes.find(x => x.id === clienteId);
        if (!(forzar || !f.direccion)) return f;
        reiniciarVerificacion();
        return { ...f, direccion: c?.direccion ?? f.direccion ?? '', comuna: c?.direccion ? comunaConDespacho(c.comuna) : f.comuna };
    }

    useEffect(() => {
        Promise.all([getClientes(), getProductos()])
            .then(([cs, ps]) => { setClientes(cs); setProductos(ps.filter(p => p.activo && p.es_vendible)); })
            .catch(e => onError(e.message));
    }, [onError]);

    useEffect(() => {
        if (!form.local_id) { setPrecios({}); setMedios([]); return; }
        Promise.all([getPreciosLocal(form.local_id), getMediosPagoLocal(form.local_id)])
            .then(([pr, ms]) => { setPrecios(pr); setMedios(ms); })
            .catch(e => onError(e.message));
    }, [form.local_id, onError]);

    const clientesFiltrados = useMemo(() => {
        const q = buscaCliente.trim().toLowerCase();
        const base = q ? clientes.filter(c => `${c.nombre} ${c.apellido ?? ''} ${c.rut ?? ''} ${c.telefono ?? ''}`.toLowerCase().includes(q)) : clientes;
        return base.slice(0, 50);
    }, [clientes, buscaCliente]);

    const productosFiltrados = useMemo(() => {
        const q = buscaProd.trim().toLowerCase();
        return productos.filter(p => precios[p.id] !== undefined && !items.some(i => i.producto_id === p.id)
            && (!q || `${p.nombre} ${p.sku}`.toLowerCase().includes(q))).slice(0, 30);
    }, [productos, precios, buscaProd, items]);

    // Stock actual de cada producto agregado, en el local elegido y en el de producción (de ahí se descuenta al entregar).
    const [stock, setStock] = useState<Record<string, number | null>>({});
    const localProd = config.local_produccion_id;
    useEffect(() => {
        const locs = [form.local_id, localProd].filter((l, i, a): l is number => !!l && a.indexOf(l) === i);
        const faltantes = items.flatMap(i => locs.map(l => [l, i.producto_id] as const)).filter(([l, pid]) => !(`${l}-${pid}` in stock));
        if (!faltantes.length) return;
        faltantes.forEach(([l, pid]) => {
            setStock(s => ({ ...s, [`${l}-${pid}`]: null }));
            getStockProductoLocal(pid, l).then(n => setStock(s => ({ ...s, [`${l}-${pid}`]: n }))).catch(() => {});
        });
    }, [items, form.local_id, localProd, stock]);
    const nombreLocal = (id: number) => locales.find(l => l.id === id)?.nombre ?? `#${id}`;
    const verStock = (l: number, pid: number) => {
        const n = stock[`${l}-${pid}`];
        return n === undefined || n === null ? '…' : n.toLocaleString('es-CL', { maximumFractionDigits: 2 });
    };

    const nombreProd = (id: number) => productos.find(p => p.id === id)?.nombre ?? `#${id}`;
    const cliente = clientes.find(c => c.id === form.cliente_id);
    const creditoDisponible = Math.max(0, (cliente?.limite_credito ?? 0) - (cliente?.credito_usado ?? 0));
    const conCredito = (cliente?.limite_credito ?? 0) > 0;
    const mediosVisibles = medios.filter(m => !esCredito(m) || conCredito);
    const medioSel = medios.find(m => m.id === form.medio_pago_id);
    const aCredito = esCredito(medioSel);
    // Si cambia el cliente y ya no tiene crédito, se quita el medio a plazo elegido.
    useEffect(() => {
        if (aCredito && !conCredito) setForm(f => ({ ...f, medio_pago_id: 0 }));
    }, [aCredito, conCredito]);
    const subtotal = items.reduce((a, i) => a + Math.round((precios[i.producto_id] ?? 0) * (Number(i.cantidad) || 0)), 0);
    const tarifa = form.modalidad === 'DESPACHO' ? tarifaDe(form.comuna) : undefined;
    const despachoGratis = entrega.monto_minimo_gratis != null && subtotal >= entrega.monto_minimo_gratis;
    const costoDespacho = tarifa ? (despachoGratis ? 0 : tarifa.costo) : 0;
    // La verificación se recalcula sola: vale mientras la dirección sea la elegida en Mapbox,
    // y queda verificada si la comuna elegida es la misma que dio Mapbox (aunque se haya corregido después).
    const comunaMapbox = ubicada && ubicada.direccion === form.direccion ? ubicada.comuna : null;
    const verificada = !!tarifa && !!comunaMapbox && normalizarComuna(comunaMapbox) === normalizarComuna(tarifa.comuna);
    const comunaNoCoincide = !!tarifa && !!comunaMapbox && !verificada;
    const comunaMapboxSinDespacho = !!comunaMapbox && !tarifaDe(comunaMapbox);
    const total = subtotal + costoDespacho;
    const cerrada = !config.es_admin && form.fecha < config.primera_fecha_abierta;
    // Admin puede saltarse el corte, pero se le avisa (producción podría no alcanzar a incluirla).
    const cerradaAdmin = config.es_admin && form.fecha < config.primera_fecha_abierta;
    const ahoraHM = new Date().toLocaleTimeString('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit' });
    const horaPasada = form.fecha < hoyCL() || (form.fecha === hoyCL() && form.hora <= ahoraHM);
    const despacho = form.modalidad === 'DESPACHO';
    const faltan = [
        !form.cliente_id && 'cliente',
        !form.local_id && 'local',
        items.length === 0 && 'agregar al menos un producto',
        items.some(i => !(Number(i.cantidad) > 0)) && 'cantidades mayores que 0',
        despacho && form.direccion.trim().length < 5 && 'dirección',
        despacho && !tarifa && 'comuna con despacho',
        despacho && comunaNoCoincide && 'comuna que coincida con la dirección',
        despacho && !!tarifa && !comunaMapbox && !confirmaComuna && `confirmar que la dirección está en ${tarifa.comuna}`,
        horaPasada && 'una fecha y hora futura',
        cerrada && 'una fecha abierta',
        !form.medio_pago_id && 'medio de pago',
        aCredito && total > creditoDisponible && `crédito suficiente (disponible ${pesos(creditoDisponible)})`,
    ].filter(Boolean) as string[];

    async function guardar(e: React.FormEvent) {
        e.preventDefault();
        onError(null);
        const abono = aCredito ? 0 : Number(form.abono) || 0;
        if (!form.medio_pago_id) { onError('Indica el medio de pago de la pre-venta'); return; }
        setOcupado(true);
        try {
            const p = await crearPreventa({
                cliente_id: form.cliente_id, local_id: form.local_id, medio_pago_id: form.medio_pago_id, modalidad_entrega: form.modalidad,
                fecha_compromiso: `${form.fecha}T${form.hora}:00`,
                items: items.map(i => ({ producto_id: i.producto_id, cantidad: Number(i.cantidad) })).filter(i => i.cantidad > 0),
                notas: form.notas || undefined,
                direccion_entrega: form.modalidad === 'DESPACHO' ? form.direccion : undefined,
                comuna_entrega: form.modalidad === 'DESPACHO' ? form.comuna : undefined,
                confirma_comuna: form.modalidad === 'DESPACHO' ? (verificada || confirmaComuna) : undefined,
                abono: abono > 0 ? { monto: abono, medio_pago_id: form.medio_pago_id, tipo: abono >= total ? 'SALDO' : 'ABONO' } : undefined,
            });
            onCreada(p);
        } catch (err) {
            onError(err instanceof Error ? err.message : 'Error al crear');
        } finally {
            setOcupado(false);
        }
    }

    return (
        <form onSubmit={guardar} className="bg-slate-800 rounded-lg p-4 space-y-4 border border-primary/50">
            <h2 className="text-lg font-bold text-white">Nueva pre-venta</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                    <label className="block text-sm text-gray-300 mb-1">Cliente</label>
                    <input className={inputCls + ' mb-1'} placeholder="Buscar por nombre, RUT o teléfono" value={buscaCliente} onChange={e => setBuscaCliente(e.target.value)} />
                    <select className={inputCls} value={form.cliente_id} onChange={e => { const id = Number(e.target.value); setForm(conDatosDespacho({ ...form, cliente_id: id }, id, true)); }} required>
                        <option value={0}>Seleccione...</option>
                        {clientesFiltrados.map(c => <option key={c.id} value={c.id}>{c.nombre} {c.apellido ?? ''}{c.telefono ? ` · ${c.telefono}` : ''}</option>)}
                    </select>
                </div>
                <div>
                    <label className="block text-sm text-gray-300 mb-1">Local (toma y retiro)</label>
                    <select className={inputCls} value={form.local_id} onChange={e => { setForm({ ...form, local_id: Number(e.target.value), medio_pago_id: 0 }); setItems([]); }} required>
                        <option value={0}>Seleccione...</option>
                        {locales.map(l => <option key={l.id} value={l.id}>{l.nombre}</option>)}
                    </select>
                    <div className="flex gap-4 mt-2 text-sm text-gray-200">
                        {(['RETIRO', 'DESPACHO'] as Modalidad[]).map(m => (
                            <label key={m} className={`flex items-center gap-1 ${m === 'DESPACHO' && !hayDespacho ? 'opacity-50' : ''}`}>
                                <input type="radio" checked={form.modalidad === m} disabled={m === 'DESPACHO' && !hayDespacho}
                                    onChange={() => setForm(conDatosDespacho({ ...form, modalidad: m }))} />
                                {m === 'RETIRO' ? 'Retiro en local' : 'Despacho'}</label>
                        ))}
                    </div>
                    {!hayDespacho && <p className="text-xs text-gray-500 mt-1">No hay comunas con despacho configuradas: solo retiro en tienda.</p>}
                </div>
                <div>
                    <label className="block text-sm text-gray-300 mb-1">Fecha y hora comprometida</label>
                    <div className="grid grid-cols-2 gap-2">
                        <input type="date" className={inputCls} value={form.fecha} min={config.es_admin ? hoyCL() : config.primera_fecha_abierta}
                            onChange={e => setForm({ ...form, fecha: e.target.value })} required />
                        <input type="time" className={inputCls} value={form.hora} onChange={e => setForm({ ...form, hora: e.target.value })} required />
                    </div>
                    {cerrada && <p className="text-xs text-red-300 mt-1">Ese día ya cerró por hora de corte. Primera fecha disponible: {config.primera_fecha_abierta.split('-').reverse().join('-')}</p>}
                    {horaPasada && <p className="text-xs text-red-300 mt-1">Esa fecha y hora ya pasaron: elige una hora posterior.</p>}
                    {cerradaAdmin && !horaPasada && (
                        <p className="text-xs text-amber-300 mt-1">⚠️ Este día ya cerró por hora de corte. Como administrador puedes ingresarla,
                            pero producción podría no alcanzar a incluirla: revisa el plan de producción de esa fecha
                            {form.fecha === hoyCL() ? ' y confirma que hay stock en la central' : ''}.</p>
                    )}
                </div>
            </div>

            {form.modalidad === 'DESPACHO' && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    {form.cliente_id > 0 && direcciones.length > 1 && (
                        <div className="md:col-span-3"><label className="block text-sm text-gray-300 mb-1">Direcciones del cliente</label>
                            <select className={inputCls} value={direcciones.findIndex(d => d.direccion === form.direccion)}
                                onChange={e => { const d = direcciones[Number(e.target.value)]; if (d) { reiniciarVerificacion(); setForm({ ...form, direccion: d.direccion, comuna: d.comuna ? comunaConDespacho(d.comuna) : form.comuna }); } }}>
                                <option value={-1}>Otra dirección (escribir abajo)</option>
                                {direcciones.map((d, i) => <option key={i} value={i}>{d.etiqueta} · {d.direccion}</option>)}
                            </select></div>
                    )}
                    {form.cliente_id > 0 && direcciones.length === 0 && (
                        <p className="md:col-span-3 text-xs text-amber-300">El cliente no tiene dirección registrada: escríbela aquí (no se guarda en su ficha).</p>
                    )}
                    <div className="md:col-span-1"><label className="block text-sm text-gray-300 mb-1">Dirección</label>
                        <DireccionAutocomplete value={form.direccion} required placeholder="Escribe y elige la dirección"
                            onChange={v => { reiniciarVerificacion(); setForm(f => ({ ...f, direccion: v })); }}
                            onSeleccion={d => {
                                const t = tarifaDe(d.comuna);
                                setForm(f => ({ ...f, direccion: d.direccion, comuna: t ? t.comuna : '' }));
                                setConfirmaComuna(false);
                                setUbicada(d.comuna ? { direccion: d.direccion, comuna: d.comuna } : null);
                            }} /></div>
                    <div><label className="block text-sm text-gray-300 mb-1">Comuna</label>
                        <select className={inputCls} value={tarifa?.comuna ?? ''} required
                            onChange={e => { reiniciarVerificacion(); setForm({ ...form, comuna: e.target.value }); }}>
                            <option value="">Seleccione...</option>
                            {entrega.comunas.map(t => <option key={t.comuna} value={t.comuna}>{t.comuna} — {pesos(t.costo)}</option>)}
                        </select></div>
                    <div><label className="block text-sm text-gray-300 mb-1">Costo despacho</label>
                        <div className="px-3 py-2 text-gray-200">{tarifa ? (costoDespacho === 0 ? 'Gratis' : pesos(costoDespacho)) : '—'}
                            {tarifa && despachoGratis && <span className="block text-xs text-gray-500">Gratis desde {pesos(entrega.monto_minimo_gratis ?? 0)}</span>}</div></div>
                    {comunaMapboxSinDespacho && <p className="md:col-span-3 text-xs text-red-300">Esa dirección está en {comunaMapbox} y no hay despacho ahí: solo retiro en tienda.</p>}
                    {comunaNoCoincide && !comunaMapboxSinDespacho && (
                        <p className="md:col-span-3 text-xs text-red-300">La dirección está en {comunaMapbox}, no en {tarifa?.comuna}: elige {comunaMapbox} en la comuna.</p>
                    )}
                    {verificada && <p className="md:col-span-3 text-xs text-emerald-300">✓ Dirección verificada en {tarifa?.comuna}.</p>}
                    {tarifa && !comunaMapbox && (
                        <label className="md:col-span-3 flex items-start gap-2 text-sm text-amber-200">
                            <input type="checkbox" className="mt-1" checked={confirmaComuna} onChange={e => setConfirmaComuna(e.target.checked)} />
                            <span>Confirmo que la dirección está en {tarifa.comuna}. (Elige la dirección de las sugerencias para verificarla automáticamente.)</span>
                        </label>
                    )}
                </div>
            )}

            <div>
                <label className="block text-sm text-gray-300 mb-1">Productos {form.local_id ? '' : '(elige primero el local)'}</label>
                {form.local_id > 0 && (
                    <div className="relative">
                        <input className={inputCls} placeholder="Buscar producto por nombre o SKU" value={buscaProd} onChange={e => setBuscaProd(e.target.value)} />
                        {buscaProd && productosFiltrados.length > 0 && (
                            <div className="absolute z-10 mt-1 w-full max-h-60 overflow-auto bg-slate-700 border border-slate-600 rounded shadow-lg">
                                {productosFiltrados.map(p => (
                                    <button type="button" key={p.id} className="w-full text-left px-3 py-2 text-sm text-gray-100 hover:bg-slate-600 flex justify-between"
                                        onClick={() => { setItems([...items, { producto_id: p.id, cantidad: '1' }]); setBuscaProd(''); }}>
                                        <span>{p.nombre} <span className="text-gray-400">{p.sku}</span></span><span className="font-mono">{pesos(precios[p.id])}</span>
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>
                )}
                {items.length > 0 && (
                    <table className="w-full text-sm mt-2">
                        <tbody>
                            {items.map((i, k) => (
                                <tr key={i.producto_id} className="border-t border-slate-700">
                                    <td className="py-1 text-gray-200">{nombreProd(i.producto_id)}
                                        {productos.find(x => x.id === i.producto_id)?.sku && <span className="ml-2 text-xs font-mono text-gray-400">{productos.find(x => x.id === i.producto_id)?.sku}</span>}
                                        <div className="text-xs text-gray-400">Stock {nombreLocal(form.local_id)}: <span className="font-mono">{verStock(form.local_id, i.producto_id)}</span>
                                            {localProd && localProd !== form.local_id && <> · Producción ({nombreLocal(localProd)}): <span className="font-mono">{verStock(localProd, i.producto_id)}</span></>}
                                        </div></td>
                                    <td className="py-1 w-24"><input type="number" min="0" step="any" className={inputCls + ' py-1'} value={i.cantidad}
                                        onChange={e => setItems(items.map((x, j) => (j === k ? { ...x, cantidad: e.target.value } : x)))} /></td>
                                    <td className="py-1 text-right font-mono text-gray-300 w-28">{pesos((precios[i.producto_id] ?? 0) * (Number(i.cantidad) || 0))}</td>
                                    <td className="py-1 w-8 text-right"><button type="button" className="text-red-300" onClick={() => setItems(items.filter((_, j) => j !== k))}>✕</button></td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
                <div className="md:col-span-2"><label className="block text-sm text-gray-300 mb-1">Notas</label>
                    <input className={inputCls} value={form.notas} onChange={e => setForm({ ...form, notas: e.target.value })} /></div>
                {aCredito ? (
                    <div className="text-sm text-gray-300 pb-2">A crédito ({medioSel?.plazo_dias} días): no lleva abono.
                        <span className={`block text-xs ${total > creditoDisponible ? 'text-red-300' : 'text-gray-400'}`}>Crédito disponible {pesos(creditoDisponible)}</span></div>
                ) : (
                <div><label className="block text-sm text-gray-300 mb-1">Abono ahora (opcional)</label>
                    <input type="number" min="0" className={inputCls} value={form.abono} placeholder="0 = paga al retirar"
                        onChange={e => setForm({ ...form, abono: e.target.value })} />
                    <button type="button" className="text-xs text-blue-300 underline mt-1" onClick={() => setForm({ ...form, abono: String(total) })}>Pagar todo</button></div>
                )}
                <div><label className="block text-sm text-gray-300 mb-1">Medio de pago</label>
                    <select className={inputCls} value={form.medio_pago_id} required onChange={e => setForm({ ...form, medio_pago_id: Number(e.target.value) })}>
                        <option value={0}>Seleccione...</option>
                        {mediosVisibles.map(m => <option key={m.id} value={m.id}>{m.nombre}{esCredito(m) ? ' (crédito)' : ''}</option>)}
                    </select></div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-slate-700 pt-3">
                <div className="text-white">Total <b className="font-mono text-xl">{pesos(total)}</b>
                    <span className="text-sm text-gray-400 ml-3">{aCredito ? `Queda por cobrar a ${medioSel?.plazo_dias} días`
                        : `Saldo al retirar ${pesos(Math.max(0, total - (Number(form.abono) || 0)))}`}</span></div>
                <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                    {faltan.length > 0 && <span className="text-xs text-amber-300 sm:text-right">Para guardar falta: {faltan.join(', ')}</span>}
                    <div className="flex gap-2 justify-end">
                    <button type="button" onClick={onCancelar} className={`${btn} bg-slate-700 text-gray-200`}>Cancelar</button>
                    <button type="submit" disabled={ocupado || faltan.length > 0}
                        className={`${btn} bg-primary hover:bg-primary-dark text-slate-900`}>Guardar pre-venta</button>
                </div>
                </div>
            </div>
        </form>
    );
}

function DetallePreventa({ p, admin, onCambio, onError }: {
    p: Preventa; admin: boolean; onCambio: (p: Preventa, msg?: string) => void; onError: (m: string | null) => void;
}) {
    const [medios, setMedios] = useState<MedioPago[]>([]);
    const medioInicial = p.a_credito ? 0 : p.medio_pago_id ?? 0;
    const [pago, setPago] = useState({ monto: '', medio: medioInicial });
    const [retira, setRetira] = useState({ nombre: '', rut: '' });
    const [cancelar, setCancelar] = useState<{ abierto: boolean; motivo: string; devolver: boolean }>({ abierto: false, motivo: '', devolver: true });
    const [ocupado, setOcupado] = useState(false);

    useEffect(() => { getMediosPagoLocal(p.local_id).then(setMedios).catch(() => setMedios([])); }, [p.local_id]);

    const abierta = ['PREVENTA', 'EN_PREPARACION', 'LISTO', 'EN_RUTA'].includes(p.estado);
    // El despacho va por hoja de ruta (módulo Despacho); aquí solo se entrega el retiro en local.
    const esDespacho = p.modalidad_entrega === 'DESPACHO';
    // Excepción: pre-venta que salió En ruta sin hoja de ruta (despachada antes de esta regla).
    const enRutaSinHoja = esDespacho && p.estado === 'EN_RUTA' && !p.hoja_ruta_id;
    const entregable = (!esDespacho && p.estado === 'LISTO') || enRutaSinHoja;
    const saleARuta = false;
    const cancelable = p.estado === 'PREVENTA' || (admin && ['EN_PREPARACION', 'LISTO'].includes(p.estado));

    async function ejecutar(fn: () => Promise<Preventa>, msg: string) {
        onError(null);
        setOcupado(true);
        try {
            const actualizada = await fn();
            setPago({ monto: '', medio: actualizada.a_credito ? 0 : actualizada.medio_pago_id ?? 0 });
            setCancelar(c => ({ ...c, abierto: false, motivo: '' }));
            onCambio(actualizada, msg);
        } catch (e) {
            onError(e instanceof Error ? e.message : 'Error');
        } finally {
            setOcupado(false);
        }
    }

    const montoPago = Number(pago.monto) || 0;

    return (
        <div className="bg-slate-800 rounded-lg p-4 space-y-4">
            <div className="flex justify-between items-start gap-2">
                <div>
                    <div className="text-lg font-bold text-white break-all">{p.numero_pedido}</div>
                    <div className="text-sm text-gray-300">{p.cliente_nombre}{p.cliente_telefono ? ` · ${p.cliente_telefono}` : ''}</div>
                </div>
                <span className={`text-xs text-white px-2 py-1 rounded ${COLOR_ESTADO[p.estado] ?? 'bg-slate-600'}`}>{p.estado_nombre}</span>
            </div>
            <div className="text-sm text-gray-300 space-y-1">
                <div>📅 <b className="text-white">{fechaHora(p.fecha_compromiso)}</b></div>
                <div>{p.modalidad_entrega === 'DESPACHO' ? `🚚 Despacho a ${p.direccion_entrega ?? ''}${p.comuna_entrega ? `, ${p.comuna_entrega}` : ''}` : `🏪 Retiro en ${p.local_nombre}`}</div>
                {p.medio_pago_nombre && <div>💳 Medio de pago: {p.medio_pago_nombre}</div>}
                {p.notas && <div>📝 {p.notas}</div>}
                {p.fecha_entrega && <div>✅ Entregada {fechaHora(p.fecha_entrega)}</div>}
            </div>

            <table className="w-full text-sm">
                <tbody>
                    {p.items.map(i => (
                        <tr key={`${i.producto_id}`} className="border-t border-slate-700">
                            <td className="py-1 text-gray-200">{i.producto_nombre}</td>
                            <td className="py-1 text-right text-gray-300">{i.cantidad}</td>
                            <td className="py-1 text-right font-mono text-gray-300">{pesos(i.subtotal)}</td>
                        </tr>
                    ))}
                    {p.costo_delivery && p.modalidad_entrega === 'DESPACHO' ? (
                        <tr className="border-t border-slate-700"><td className="py-1 text-gray-400" colSpan={2}>Despacho</td><td className="py-1 text-right font-mono text-gray-300">{pesos(p.costo_delivery)}</td></tr>
                    ) : null}
                    <tr className="border-t border-slate-600 font-bold text-white"><td className="py-1" colSpan={2}>Total</td><td className="py-1 text-right font-mono">{pesos(p.total_a_pagar)}</td></tr>
                    <tr className="text-gray-300"><td className="py-1" colSpan={2}>Pagado</td><td className="py-1 text-right font-mono">{pesos(p.pagado)}</td></tr>
                    <tr className={`font-bold ${p.saldo > 0 ? 'text-amber-300' : 'text-green-300'}`}><td className="py-1" colSpan={2}>Saldo</td><td className="py-1 text-right font-mono">{pesos(p.saldo)}</td></tr>
                </tbody>
            </table>

            {p.pagos.length > 0 && (
                <div>
                    <div className="text-xs text-gray-400 mb-1">Pagos</div>
                    {p.pagos.map(pg => (
                        <div key={pg.id} className="text-xs text-gray-300 flex justify-between border-t border-slate-700 py-1">
                            <span>{fechaHora(pg.fecha)} · {pg.tipo === 'ABONO' ? 'Abono' : pg.tipo === 'SALDO' ? 'Saldo' : 'Devolución'} · {pg.medio_pago_nombre}{pg.en_caja ? '' : ' (sin caja)'}</span>
                            <span className={`font-mono ${pg.monto < 0 ? 'text-red-300' : ''}`}>{pesos(pg.monto)}</span>
                        </div>
                    ))}
                </div>
            )}

            {p.a_credito && p.saldo > 0 && (
                <p className="text-xs text-sky-300">💳 A crédito: al {p.modalidad_entrega === 'DESPACHO' ? 'despachar' : 'entregar'} el saldo de {pesos(p.saldo)} pasa a cobro pendiente del cliente.</p>
            )}
            {esDespacho && ['LISTO', 'EN_RUTA'].includes(p.estado) && !enRutaSinHoja && (
                <p className="text-xs text-sky-300 border-t border-slate-700 pt-3">
                    🚚 {p.hoja_ruta_id
                        ? <>Va en la <Link href={`/admin/despacho/${p.hoja_ruta_id}`} className="underline">hoja de ruta #{p.hoja_ruta_id}</Link>. El chofer la marca entregada.</>
                        : <>Lista para despachar: asígnala a una hoja de ruta en <Link href="/admin/despacho" className="underline">Despacho</Link>.</>}
                    {p.saldo > 0 && !p.a_credito && <> El chofer cobra {pesos(p.saldo)}; si no, queda por cobrar aquí después de la entrega.</>}
                </p>
            )}
            {(abierta || p.estado === 'ENTREGADO') && p.saldo > 0 && !p.a_credito && (
                <div className="grid grid-cols-3 gap-2 items-end">
                    <div><label className="block text-xs text-gray-400 mb-1">Monto</label>
                        <input type="number" min="0" className={inputCls} value={pago.monto} placeholder={String(p.saldo)} onChange={e => setPago({ ...pago, monto: e.target.value })} /></div>
                    <div><label className="block text-xs text-gray-400 mb-1">Medio</label>
                        <select className={inputCls} value={pago.medio} onChange={e => setPago({ ...pago, medio: Number(e.target.value) })}>
                            <option value={0}>...</option>
                            {medios.filter(m => !esCredito(m)).map(m => <option key={m.id} value={m.id}>{m.nombre}</option>)}
                        </select></div>
                    <button type="button" disabled={ocupado || !montoPago || !pago.medio}
                        onClick={() => ejecutar(() => registrarPagoPreventa(p.id, { monto: montoPago, medio_pago_id: pago.medio, tipo: montoPago >= p.saldo ? 'SALDO' : 'ABONO' }), 'Pago registrado')}
                        className={`${btn} bg-blue-600 hover:bg-blue-500 text-white`}>Registrar pago</button>
                </div>
            )}

            {entregable && (
                <div className="border-t border-slate-700 pt-3 space-y-2">
                    {!saleARuta && (
                        <div className="grid grid-cols-2 gap-2">
                            <input className={inputCls} placeholder="Retira (nombre)" value={retira.nombre} onChange={e => setRetira({ ...retira, nombre: e.target.value })} />
                            <input className={inputCls} placeholder="RUT (opcional)" value={retira.rut} onChange={e => setRetira({ ...retira, rut: e.target.value })} />
                        </div>
                    )}
                    {!saleARuta && p.saldo > 0 && !p.a_credito && <p className="text-xs text-amber-300">Para entregar, el saldo debe quedar en $0: ingresa el monto y medio arriba; se registrará al entregar.</p>}
                    <button type="button" disabled={ocupado || (!saleARuta && p.saldo > 0 && !p.a_credito && (montoPago < p.saldo || !pago.medio))}
                        onClick={() => ejecutar(() => entregarPreventa(p.id, {
                            pago_saldo: !saleARuta && p.saldo > 0 && !p.a_credito ? { monto: montoPago, medio_pago_id: pago.medio, tipo: 'SALDO' } : undefined,
                            retirado_por_nombre: retira.nombre || undefined, retirado_por_rut: retira.rut || undefined,
                        }), saleARuta ? 'Pre-venta despachada (en ruta)' : 'Pre-venta entregada')}
                        className={`${btn} w-full bg-green-600 hover:bg-green-500 text-white`}>
                        {saleARuta ? '🚚 Despachar (sale de la central)' : p.saldo > 0 && !p.a_credito ? `✅ Cobrar ${pesos(p.saldo)} y entregar` : '✅ Entregar'}
                    </button>
                </div>
            )}

            <div className="flex flex-wrap gap-2 border-t border-slate-700 pt-3">
                <button type="button" onClick={() => abrirComprobantePreventa(p.id).catch(e => onError(e.message))} className={`${btn} bg-slate-700 hover:bg-slate-600 text-white`}>🖨️ Comprobante</button>
                {admin && ['PREVENTA', 'EN_PREPARACION'].includes(p.estado) && (
                    <button type="button" disabled={ocupado} onClick={() => ejecutar(() => marcarPreventaLista(p.id), 'Marcada como lista')} className={`${btn} bg-teal-700 hover:bg-teal-600 text-white`}>Marcar lista</button>
                )}
                {cancelable && !cancelar.abierto && (
                    <button type="button" onClick={() => setCancelar({ ...cancelar, abierto: true })} className={`${btn} bg-red-800 hover:bg-red-700 text-white`}>Cancelar pre-venta</button>
                )}
            </div>

            {cancelar.abierto && cancelable && (
                <div className="bg-red-950/40 border border-red-800 rounded p-3 space-y-2">
                    <input className={inputCls} placeholder="Motivo (obligatorio)" value={cancelar.motivo} onChange={e => setCancelar({ ...cancelar, motivo: e.target.value })} />
                    {p.pagado > 0 && (
                        <label className="flex items-center gap-2 text-sm text-gray-200">
                            <input type="checkbox" checked={cancelar.devolver} onChange={e => setCancelar({ ...cancelar, devolver: e.target.checked })} />
                            Devolver lo pagado ({pesos(p.pagado)})
                        </label>
                    )}
                    <div className="flex gap-2">
                        <button type="button" disabled={ocupado || cancelar.motivo.trim().length < 3}
                            onClick={() => ejecutar(() => cancelarPreventa(p.id, { motivo: cancelar.motivo.trim(), devolver: cancelar.devolver && p.pagado > 0 }), 'Pre-venta cancelada')}
                            className={`${btn} bg-red-700 hover:bg-red-600 text-white`}>Confirmar cancelación</button>
                        <button type="button" onClick={() => setCancelar({ ...cancelar, abierto: false })} className={`${btn} bg-slate-700 text-gray-200`}>Volver</button>
                    </div>
                </div>
            )}
        </div>
    );
}
