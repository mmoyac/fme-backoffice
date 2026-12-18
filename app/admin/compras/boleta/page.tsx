'use client';

// Compra con boleta pagada con caja chica (change OpenSpec fme-backend: add-compras-boleta-caja-chica).
// Compras de urgencia (supermercado): precios CON IVA tal como vienen en la boleta (ese es el costo),
// la compra queda recibida al instante, suma al stock y se descuenta de la caja chica del local.

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { getProveedores, createProveedor, registrarCompraBoleta, Proveedor } from '@/lib/api/compras';
import { getCajaChicaDelLocal, CajaChica } from '@/lib/api/cajasChicas';
import { getLocales, Local } from '@/lib/api/locales';
import { getProductos, Producto } from '@/lib/api/productos';
import { useAuth } from '@/lib/AuthProvider';
import { localDeAlcance } from '@/lib/alcanceLocal';
import ProductoAutocomplete from '../../cotizaciones/components/ProductoAutocomplete';

interface Linea { producto_id: number; cantidad: number; precio_unitario: number }

const pesos = (n: number) => '$' + Math.round(n).toLocaleString('es-CL');
const normalizar = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase();
const inputCls = 'w-full bg-slate-700 border border-slate-600 rounded px-3 py-2 text-white';
const inputLineaCls = 'w-24 bg-slate-700 border border-slate-600 rounded px-2 py-1 text-white text-right text-sm';

export default function CompraBoletaPage() {
    const router = useRouter();
    const { user } = useAuth();
    const localFijo = localDeAlcance(user);

    const [proveedores, setProveedores] = useState<Proveedor[]>([]);
    const [locales, setLocales] = useState<Local[]>([]);
    const [productos, setProductos] = useState<Producto[]>([]);
    const [loading, setLoading] = useState(true);
    const [enviando, setEnviando] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const [localId, setLocalId] = useState(0);
    const [caja, setCaja] = useState<CajaChica | null | undefined>(undefined); // undefined = cargando
    const [proveedorId, setProveedorId] = useState(0);
    const [nuevoProveedor, setNuevoProveedor] = useState('');
    const [fecha, setFecha] = useState(new Date().toLocaleDateString('en-CA'));
    const [numero, setNumero] = useState('');
    const [notas, setNotas] = useState('');
    const [lineas, setLineas] = useState<Linea[]>([]);

    const [productoSel, setProductoSel] = useState(0);
    const [cantidad, setCantidad] = useState('');
    const [precio, setPrecio] = useState('');

    useEffect(() => {
        (async () => {
            try {
                const [provs, locs, prods] = await Promise.all([getProveedores(), getLocales(), getProductos()]);
                setProveedores(provs.filter(p => p.activo));
                const activos = locs.filter(l => l.activo);
                setLocales(localFijo ? activos.filter(l => l.id === localFijo) : activos);
                setProductos(prods.filter(p => p.activo));
                if (localFijo) setLocalId(localFijo);
                else if (activos.length === 1) setLocalId(activos[0].id);
            } catch (e) {
                setError(e instanceof Error ? e.message : 'Error al cargar datos');
            } finally {
                setLoading(false);
            }
        })();
    }, [localFijo]);

    useEffect(() => {
        if (!localId) { setCaja(undefined); return; }
        setCaja(undefined);
        getCajaChicaDelLocal(localId).then(setCaja).catch(() => setCaja(null));
    }, [localId]);

    const total = useMemo(() => lineas.reduce((s, l) => s + l.cantidad * l.precio_unitario, 0), [lineas]);
    const saldoDespues = caja ? caja.saldo - total : null;

    function agregar() {
        const c = parseFloat(cantidad), p = parseFloat(precio);
        if (!productoSel || !(c > 0) || !(p >= 0) || precio === '') {
            alert('Elige el producto e ingresa cantidad y precio con IVA');
            return;
        }
        if (lineas.some(l => l.producto_id === productoSel)) {
            alert('Este producto ya está en la lista');
            return;
        }
        setLineas([...lineas, { producto_id: productoSel, cantidad: c, precio_unitario: p }]);
        setProductoSel(0); setCantidad(''); setPrecio('');
    }

    function actualizar(i: number, campo: 'cantidad' | 'precio_unitario', valor: string) {
        const n = parseFloat(valor);
        setLineas(prev => prev.map((l, j) => j === i ? { ...l, [campo]: isNaN(n) ? 0 : n } : l));
    }

    async function crearProveedorRapido() {
        const nombre = nuevoProveedor.trim();
        if (!nombre) return;
        const existente = proveedores.find(p => normalizar(p.nombre) === normalizar(nombre));
        if (existente) {
            setProveedorId(existente.id);
            setNuevoProveedor('');
            alert(`Ya existe el proveedor "${existente.nombre}": quedó seleccionado.`);
            return;
        }
        const parecidos = proveedores.filter(p => normalizar(p.nombre).includes(normalizar(nombre)) || normalizar(nombre).includes(normalizar(p.nombre)));
        if (parecidos.length && !confirm(`Hay proveedores parecidos: ${parecidos.map(p => p.nombre).join(', ')}.\n¿Crear "${nombre}" de todos modos?`)) return;
        try {
            const p = await createProveedor({ nombre, activo: true, plazo_pago_dias: 0 });
            setProveedores(prev => [...prev, p].sort((a, b) => a.nombre.localeCompare(b.nombre)));
            setProveedorId(p.id);
            setNuevoProveedor('');
        } catch (e) {
            alert(e instanceof Error ? e.message : 'No se pudo crear el proveedor');
        }
    }

    async function guardar(e: React.FormEvent) {
        e.preventDefault();
        setError(null);
        if (!localId || !proveedorId) { setError('Elige el local y el proveedor'); return; }
        if (!caja) { setError('El local no tiene una caja chica activa'); return; }
        if (!lineas.length) { setError('Agrega al menos un producto'); return; }
        if (lineas.some(l => !(l.cantidad > 0) || l.precio_unitario < 0)) { setError('Revisa cantidades y precios'); return; }
        if (saldoDespues !== null && saldoDespues < 0 &&
            !confirm(`La caja chica quedará con saldo negativo (${pesos(saldoDespues)}). ¿Registrar igual?`)) return;
        try {
            setEnviando(true);
            const compra = await registrarCompraBoleta({
                proveedor_id: proveedorId, local_id: localId, fecha_compra: fecha,
                numero_documento: numero || undefined, notas: notas || undefined, detalles: lineas,
            });
            alert(`Compra #${compra.id} registrada: ${pesos(compra.monto_total)} descontados de la caja chica.`);
            router.push('/admin/compras');
        } catch (e) {
            setError(e instanceof Error ? e.message : 'Error al registrar la compra');
        } finally {
            setEnviando(false);
        }
    }

    if (loading) return <div className="flex items-center justify-center h-64 text-gray-400">Cargando...</div>;

    const prodSel = productos.find(p => p.id === productoSel);
    const unidad = (p?: Producto) => p?.unidad_compra_descripcion || p?.unidad_medida_simbolo || 'unidad';

    return (
        <div className="max-w-4xl">
            <h1 className="text-2xl md:text-3xl font-bold text-white mb-4">Compra con boleta (caja chica)</h1>
            <div className="bg-blue-900/30 border border-blue-700 text-blue-100 rounded-lg p-3 mb-6 text-sm space-y-1">
                <p>Para compras de urgencia (supermercado) pagadas con la caja chica del local.</p>
                <p>Ingresa los precios <b>con IVA, tal como aparecen en la boleta</b>: ese es el costo. La compra entra al stock al guardar.</p>
            </div>

            {error && <div className="mb-4 bg-red-900/40 border border-red-600 text-red-100 rounded p-3 text-sm">{error}</div>}

            <form onSubmit={guardar} className="space-y-6">
                <div className="bg-slate-800 rounded-lg p-4 md:p-6 grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                        <label className="block text-sm text-gray-300 mb-1">Local *</label>
                        <select className={inputCls} value={localId} disabled={!!localFijo}
                            onChange={e => setLocalId(Number(e.target.value))}>
                            <option value={0}>Seleccione...</option>
                            {locales.map(l => <option key={l.id} value={l.id}>{l.nombre}</option>)}
                        </select>
                        {localId > 0 && caja === null && (
                            <p className="text-sm text-amber-300 mt-1">Este local no tiene una caja chica activa. Pide a un administrador que la cree.</p>
                        )}
                        {caja && (
                            <p className={`text-sm mt-1 ${caja.saldo < 0 ? 'text-red-300' : 'text-green-300'}`}>
                                {caja.nombre}: saldo {pesos(caja.saldo)}
                                {lineas.length > 0 && saldoDespues !== null && <> → después de esta compra <b>{pesos(saldoDespues)}</b></>}
                            </p>
                        )}
                    </div>
                    <div>
                        <label className="block text-sm text-gray-300 mb-1">Fecha de la boleta</label>
                        <input type="date" className={inputCls} value={fecha} onChange={e => setFecha(e.target.value)} />
                    </div>
                    <div>
                        <label className="block text-sm text-gray-300 mb-1">Proveedor *</label>
                        <select className={inputCls} value={proveedorId} onChange={e => setProveedorId(Number(e.target.value))}>
                            <option value={0}>Seleccione...</option>
                            {proveedores.map(p => <option key={p.id} value={p.id}>{p.nombre}</option>)}
                        </select>
                        <div className="flex gap-2 mt-2">
                            <input className={inputCls} placeholder="¿No está? Escribe el nombre (ej: Supermercado Lider)"
                                value={nuevoProveedor} onChange={e => setNuevoProveedor(e.target.value)} />
                            <button type="button" onClick={crearProveedorRapido} disabled={!nuevoProveedor.trim()}
                                className="shrink-0 bg-slate-600 hover:bg-slate-500 disabled:opacity-50 text-white px-3 rounded">Crear</button>
                        </div>
                    </div>
                    <div>
                        <label className="block text-sm text-gray-300 mb-1">N° boleta</label>
                        <input className={inputCls} value={numero} onChange={e => setNumero(e.target.value)} />
                        <label className="block text-sm text-gray-300 mb-1 mt-3">Notas</label>
                        <input className={inputCls} value={notas} onChange={e => setNotas(e.target.value)} />
                    </div>
                </div>

                <div className="bg-slate-800 rounded-lg p-4 md:p-6">
                    <h2 className="text-xl font-bold text-white mb-4">Productos</h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-end">
                        <div className="sm:col-span-2">
                            <label className="block text-sm text-gray-300 mb-1">Producto</label>
                            <ProductoAutocomplete productos={productos} value={productoSel}
                                accessToken={user?.access_token ?? undefined} onSelect={id => setProductoSel(id)} />
                        </div>
                        <div>
                            <label className="block text-sm text-gray-300 mb-1">Cantidad <span className="text-yellow-400">({unidad(prodSel)})</span></label>
                            <input type="number" step="any" min="0" className={inputCls} value={cantidad} onChange={e => setCantidad(e.target.value)} />
                        </div>
                        <div>
                            <label className="block text-sm text-gray-300 mb-1">Precio c/IVA <span className="text-yellow-400">/ {unidad(prodSel)}</span></label>
                            <input type="number" step="any" min="0" className={inputCls} value={precio} onChange={e => setPrecio(e.target.value)} />
                        </div>
                    </div>
                    <button type="button" onClick={agregar} className="mt-4 bg-blue-600 hover:bg-blue-500 text-white px-4 py-2 rounded">+ Agregar</button>

                    {lineas.length > 0 && (
                        <ul className="mt-6 divide-y divide-slate-700">
                            {lineas.map((l, i) => {
                                const p = productos.find(x => x.id === l.producto_id);
                                return (
                                    <li key={l.producto_id} className="py-3 flex flex-col md:flex-row md:items-center gap-2">
                                        <div className="flex-1 min-w-0 text-white break-words">
                                            {p?.nombre}
                                            {p?.unidad_compra_descripcion && p?.factor_conversion_compra ? (
                                                <span className="block text-xs text-green-400">
                                                    → {(l.cantidad * p.factor_conversion_compra).toLocaleString('es-CL', { maximumFractionDigits: 3 })} {p.unidad_medida_simbolo || 'u.'} al stock
                                                </span>
                                            ) : null}
                                        </div>
                                        <div className="flex items-center gap-2 text-sm text-gray-300 flex-wrap">
                                            <input type="number" step="any" min="0" className={inputLineaCls} value={l.cantidad || ''}
                                                onChange={e => actualizar(i, 'cantidad', e.target.value)} aria-label="Cantidad" />
                                            <span>× $</span>
                                            <input type="number" step="any" min="0" className={inputLineaCls} value={l.precio_unitario || ''}
                                                onChange={e => actualizar(i, 'precio_unitario', e.target.value)} aria-label="Precio con IVA" />
                                            <span className="w-24 text-right font-mono text-white">{pesos(l.cantidad * l.precio_unitario)}</span>
                                            <button type="button" onClick={() => setLineas(lineas.filter((_, j) => j !== i))}
                                                className="text-red-400 hover:text-red-300" aria-label="Quitar">🗑️</button>
                                        </div>
                                    </li>
                                );
                            })}
                            <li className="pt-3 flex justify-between text-white font-bold">
                                <span>Total boleta (con IVA)</span><span className="font-mono text-lg">{pesos(total)}</span>
                            </li>
                        </ul>
                    )}
                </div>

                <div className="flex flex-col sm:flex-row gap-3 justify-end">
                    <Link href="/admin/compras" className="px-6 py-2 rounded bg-slate-600 hover:bg-slate-500 text-white text-center">Cancelar</Link>
                    <button type="submit" disabled={enviando || !caja || !lineas.length}
                        className="px-6 py-2 rounded bg-primary hover:bg-primary-dark text-slate-900 font-bold disabled:opacity-50 disabled:cursor-not-allowed">
                        {enviando ? 'Guardando...' : 'Registrar compra'}
                    </button>
                </div>
            </form>
        </div>
    );
}
