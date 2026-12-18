'use client';

import { useEffect, useMemo, useState } from 'react';
import { getProveedores, Proveedor } from '@/lib/api/compras';
import { getLocales, Local } from '@/lib/api/locales';
import { getProductos, Producto } from '@/lib/api/productos';
import { getTipos } from '@/lib/api/maestras';
import { useAuth } from '@/lib/AuthProvider';
import { DetalleOCCreate, OrdenCompra, OrdenCompraCreate } from '@/lib/api/ordenesCompra';
import ProductoAutocomplete from '../../cotizaciones/components/ProductoAutocomplete';
import { cantidad, clp } from './componentes';

interface Props {
    inicial?: OrdenCompra | null;
    guardando: boolean;
    onGuardar: (datos: OrdenCompraCreate, emitir: boolean) => void;
    onCancelar: () => void;
}

const inputCls = 'w-full bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-white';
const inputLineaCls = 'w-24 bg-slate-700 border border-slate-600 rounded px-2 py-1 text-white text-right text-sm';

export default function OrdenCompraForm({ inicial, guardando, onGuardar, onCancelar }: Props) {
    const { user } = useAuth();
    const [proveedores, setProveedores] = useState<Proveedor[]>([]);
    const [locales, setLocales] = useState<Local[]>([]);
    const [productos, setProductos] = useState<Producto[]>([]);
    const [cargando, setCargando] = useState(true);

    const [proveedorId, setProveedorId] = useState(inicial?.proveedor_id || 0);
    const [localId, setLocalId] = useState(inicial?.local_id || 0);
    const [fechaEntrega, setFechaEntrega] = useState(inicial?.fecha_entrega_esperada || '');
    const [notas, setNotas] = useState(inicial?.notas || '');
    const [lineas, setLineas] = useState<DetalleOCCreate[]>(
        inicial?.lineas.map(l => ({ producto_id: l.producto_id, cantidad: l.cantidad, precio_unitario: l.precio_unitario })) || []
    );
    const [productoSel, setProductoSel] = useState(0);

    useEffect(() => {
        (async () => {
            try {
                const [provs, locs, prods, tipos] = await Promise.all([getProveedores(), getLocales(), getProductos(), getTipos()]);
                // Solo productos que manejan stock: los operacionales (arriendo, luz, HH) se compran directo
                const conStock = new Set(tipos.filter(t => t.afecta_inventario).map(t => t.id));
                setProveedores(provs.filter(p => p.activo));
                setLocales(locs.filter(l => l.activo));
                setProductos(prods.filter(p => p.activo && conStock.has(p.tipo_producto_id)));
            } catch (e: any) {
                alert(e.message || 'Error al cargar catálogos');
            } finally {
                setCargando(false);
            }
        })();
    }, []);

    const porId = useMemo(() => new Map(productos.map(p => [p.id, p])), [productos]);
    const total = lineas.reduce((s, l) => s + (l.cantidad || 0) * (l.precio_unitario || 0), 0);

    function agregar(id: number) {
        setProductoSel(0);
        if (!id) return;
        if (lineas.some(l => l.producto_id === id)) {
            alert('Este producto ya está en la orden');
            return;
        }
        const p = porId.get(id);
        setLineas(prev => [...prev, { producto_id: id, cantidad: 1, precio_unitario: Number(p?.precio_compra) || 0 }]);
    }

    function cambiar(i: number, campo: 'cantidad' | 'precio_unitario', valor: string) {
        const n = parseFloat(valor.replace(',', '.'));
        setLineas(prev => prev.map((l, j) => j === i ? { ...l, [campo]: isNaN(n) ? 0 : n } : l));
    }

    function enviar(emitir: boolean) {
        if (!proveedorId || !localId) return alert('Selecciona proveedor y local de entrega');
        if (lineas.length === 0) return alert('Agrega al menos un producto');
        if (lineas.some(l => !(l.cantidad > 0))) return alert('Todas las cantidades deben ser mayores a 0');
        if (lineas.some(l => l.precio_unitario < 0)) return alert('Los precios no pueden ser negativos');
        if (emitir && !confirm('Al emitir la orden ya no se puede editar y queda disponible para recibir en el local. ¿Emitir?')) return;
        onGuardar({
            proveedor_id: proveedorId,
            local_id: localId,
            fecha_entrega_esperada: fechaEntrega || null,
            notas: notas.trim() || null,
            detalles: lineas,
        }, emitir);
    }

    if (cargando) return <div className="p-6 text-gray-300">Cargando...</div>;

    return (
        <div className="space-y-6">
            <div className="bg-slate-800 rounded-xl p-4 md:p-6 grid grid-cols-1 md:grid-cols-2 gap-4">
                <label className="block">
                    <span className="text-sm text-gray-300">Proveedor *</span>
                    <select className={inputCls} value={proveedorId} onChange={e => setProveedorId(Number(e.target.value))}>
                        <option value={0}>Selecciona...</option>
                        {proveedores.map(p => <option key={p.id} value={p.id}>{p.nombre}</option>)}
                    </select>
                </label>
                <label className="block">
                    <span className="text-sm text-gray-300">Entregar en (local) *</span>
                    <select className={inputCls} value={localId} onChange={e => setLocalId(Number(e.target.value))}>
                        <option value={0}>Selecciona...</option>
                        {locales.map(l => <option key={l.id} value={l.id}>{l.nombre}</option>)}
                    </select>
                </label>
                <label className="block">
                    <span className="text-sm text-gray-300">Fecha de entrega esperada</span>
                    <input type="date" className={inputCls} value={fechaEntrega} onChange={e => setFechaEntrega(e.target.value)} />
                </label>
                <label className="block">
                    <span className="text-sm text-gray-300">Observaciones para el proveedor</span>
                    <input className={inputCls} value={notas} onChange={e => setNotas(e.target.value)} placeholder="Ej: entregar antes de las 10:00" />
                </label>
            </div>

            <div className="bg-slate-800 rounded-xl p-4 md:p-6 space-y-4">
                <h2 className="text-lg font-semibold text-white">Productos</h2>
                <p className="text-xs text-gray-400">
                    Cantidades en la unidad de compra del producto (ej. sacos) y precios netos. Solo aparecen productos que manejan stock.
                </p>
                <ProductoAutocomplete
                    productos={productos}
                    value={productoSel}
                    accessToken={user?.access_token ?? undefined}
                    onSelect={id => agregar(id)}
                    placeholder="Buscar producto para agregar..."
                />

                {lineas.length === 0 ? (
                    <p className="text-gray-400 text-sm">Aún no hay productos en la orden.</p>
                ) : (
                    <div className="divide-y divide-slate-700">
                        {lineas.map((l, i) => {
                            const p = porId.get(l.producto_id);
                            const nombre = p?.nombre || inicial?.lineas.find(x => x.producto_id === l.producto_id)?.producto_nombre || `Producto #${l.producto_id}`;
                            return (
                                <div key={l.producto_id} className="py-3 flex flex-col md:flex-row md:items-center gap-2 md:gap-4">
                                    <div className="flex-1 min-w-0">
                                        <div className="text-white font-medium break-words">{nombre}</div>
                                        <div className="text-xs text-gray-400">
                                            {p?.sku && `SKU ${p.sku} · `}Se compra por {p?.unidad_compra_descripcion || p?.unidad_medida_simbolo || 'unidad'}
                                        </div>
                                        {p && (
                                            <div className="text-xs text-emerald-400">
                                                = {cantidad((l.cantidad || 0) * (Number(p.factor_conversion_compra) || 1))}{' '}
                                                {p.unidad_medida_simbolo || 'u.'} al stock
                                                {(Number(p.factor_conversion_compra) || 1) !== 1 &&
                                                    ` (1 ${p.unidad_compra_descripcion || 'unidad'} = ${cantidad(Number(p.factor_conversion_compra))} ${p.unidad_medida_simbolo || 'u.'})`}
                                            </div>
                                        )}
                                    </div>
                                    <div className="flex items-center gap-3 flex-wrap">
                                        <label className="text-xs text-gray-400 flex items-center gap-1">
                                            Cant.
                                            <input inputMode="decimal" className={inputLineaCls} value={l.cantidad}
                                                onChange={e => cambiar(i, 'cantidad', e.target.value)} />
                                        </label>
                                        <label className="text-xs text-gray-400 flex items-center gap-1">
                                            Precio neto
                                            <input inputMode="decimal" className={inputLineaCls} value={l.precio_unitario}
                                                onChange={e => cambiar(i, 'precio_unitario', e.target.value)} />
                                        </label>
                                        <span className="w-28 text-right font-mono text-white">{clp(l.cantidad * l.precio_unitario)}</span>
                                        <button onClick={() => setLineas(prev => prev.filter((_, j) => j !== i))}
                                            className="text-red-400 hover:text-red-300 text-sm" title="Quitar">✕</button>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
                <div className="flex justify-end gap-6 text-sm border-t border-slate-700 pt-3">
                    <span className="text-gray-300">Neto <b className="text-white font-mono">{clp(total)}</b></span>
                    <span className="text-gray-300">Total con IVA <b className="text-white font-mono">{clp(total * 1.19)}</b></span>
                </div>
            </div>

            <div className="flex flex-col sm:flex-row justify-end gap-3">
                <button onClick={onCancelar} className="bg-slate-700 hover:bg-slate-600 text-white px-6 py-2 rounded-lg">Cancelar</button>
                <button onClick={() => enviar(false)} disabled={guardando}
                    className="bg-slate-600 hover:bg-slate-500 disabled:opacity-50 text-white font-semibold px-6 py-2 rounded-lg">
                    Guardar borrador
                </button>
                <button onClick={() => enviar(true)} disabled={guardando}
                    className="bg-primary hover:bg-primary-dark disabled:opacity-50 text-slate-900 font-semibold px-6 py-2 rounded-lg">
                    {guardando ? 'Guardando...' : 'Guardar y emitir'}
                </button>
            </div>
        </div>
    );
}
