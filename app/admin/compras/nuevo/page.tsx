'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { getProveedores, Proveedor, createCompra, DetalleCompra, getCompra } from '@/lib/api/compras';
import { getLocales, Local } from '@/lib/api/locales';
import { getProductos, Producto } from '@/lib/api/productos';
import { getTiposDocumento, TipoDocumento, getTipos } from '@/lib/api/maestras';
import Link from 'next/link';
import { useCuentaPorPagarForm, CuentaPorPagarCampos } from '@/components/compras/CuentaPorPagarCampos';
import { useAuth } from '@/lib/AuthProvider';
import ProductoAutocomplete from '../../cotizaciones/components/ProductoAutocomplete';

export default function NuevaCompraPage() {
    const router = useRouter();
    const { user } = useAuth();
    const [proveedores, setProveedores] = useState<Proveedor[]>([]);
    const [locales, setLocales] = useState<Local[]>([]);
    const [productos, setProductos] = useState<Producto[]>([]);
    const [tiposDocumento, setTiposDocumento] = useState<TipoDocumento[]>([]);
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);

    // Form state
    const [proveedorId, setProveedorId] = useState<number>(0);
    const [localId, setLocalId] = useState<number>(0);
    const [fechaCompra, setFechaCompra] = useState(new Date().toISOString().split('T')[0]);
    const [tipoDocumentoId, setTipoDocumentoId] = useState<number>(0);
    const [numeroDocumento, setNumeroDocumento] = useState('');
    const [notas, setNotas] = useState('');
    const [detalles, setDetalles] = useState<DetalleCompra[]>([]);

    // Current line being added
    const [selectedProducto, setSelectedProducto] = useState<number>(0);
    const [cantidad, setCantidad] = useState('');
    const [precioUnitario, setPrecioUnitario] = useState('');
    const [compraOrigenId, setCompraOrigenId] = useState<number | null>(null);

    useEffect(() => {
        loadCatalogs();
    }, []);

    async function loadCatalogs() {
        try {
            setLoading(true);

            // Cargar cada catálogo por separado para mejor debugging
            let provs: Proveedor[] = [];
            let locs: Local[] = [];
            let prods: Producto[] = [];
            let tipos: TipoDocumento[] = [];

            try {
                provs = await getProveedores();
                console.log('Proveedores cargados:', provs.length);
            } catch (err) {
                console.error('Error cargando proveedores:', err);
                alert('Error al cargar proveedores');
            }

            try {
                locs = await getLocales();
                console.log('Locales cargados:', locs.length);
            } catch (err) {
                console.error('Error cargando locales:', err);
                alert('Error al cargar locales. Verifica tu conexión.');
            }

            try {
                tipos = await getTiposDocumento();
                console.log('Tipos Documento cargados:', tipos.length);
            } catch (err) {
                console.error('Error cargando tipos documento:', err);
                // No alert, allow load without types mostly (though submit will check)
            }

            try {
                prods = await getProductos();
                console.log('Productos cargados:', prods.length);
            } catch (err) {
                console.error('Error cargando productos:', err);
                alert('Error al cargar productos');
            }

            // Los productos que manejan stock solo se compran con una orden de compra
            // (add-ordenes-de-compra): aquí solo quedan los operacionales (arriendo, luz, HH...)
            let tiposSinStock = new Set<number>();
            try {
                tiposSinStock = new Set((await getTipos()).filter(t => !t.afecta_inventario).map(t => t.id));
            } catch (err) {
                console.error('Error cargando tipos de producto:', err);
            }
            const prodsActivos = prods.filter(p => p.activo && tiposSinStock.has(p.tipo_producto_id));
            setProveedores(provs.filter(p => p.activo));
            setLocales(locs.filter(l => l.activo));
            setProductos(prodsActivos);
            setTiposDocumento(tipos.filter(t => t.activo));

            // Copiar una compra anterior (?copiar=ID): se precargan cabecera y productos
            // para ajustar cantidades/precios; fecha queda hoy y N° de documento vacío.
            const copiarId = Number(new URLSearchParams(window.location.search).get('copiar'));
            if (copiarId) {
                try {
                    const original = await getCompra(copiarId);
                    setCompraOrigenId(original.id);
                    setProveedorId(original.proveedor_id);
                    setLocalId(original.local_id);
                    setTipoDocumentoId(original.tipo_documento_id);
                    setNotas(original.notas || '');
                    const idsActivos = new Set(prodsActivos.map(p => p.id));
                    const copiados = original.detalles.filter(d => idsActivos.has(d.producto_id));
                    setDetalles(copiados.map(d => ({
                        producto_id: d.producto_id,
                        cantidad: d.cantidad,
                        precio_unitario: d.precio_unitario,
                    })));
                    const omitidos = original.detalles.length - copiados.length;
                    if (omitidos > 0) {
                        alert(`${omitidos} producto(s) de la compra original no se copiaron: ya no están activos o manejan stock (esos se compran con una orden de compra).`);
                    }
                } catch (err) {
                    console.error('Error copiando compra:', err);
                    alert('No se pudo cargar la compra a copiar');
                }
            }
        } catch (err) {
            console.error('Error general:', err);
        } finally {
            setLoading(false);
        }
    }

    function agregarDetalle() {
        if (!selectedProducto || !cantidad || !precioUnitario) {
            alert('Complete todos los campos del detalle');
            return;
        }

        // Check if product already exists
        if (detalles.some(d => d.producto_id === selectedProducto)) {
            alert('Este producto ya está en la lista');
            return;
        }

        const nuevoDetalle: DetalleCompra = {
            producto_id: selectedProducto,
            cantidad: parseFloat(cantidad),
            precio_unitario: parseFloat(precioUnitario)
        };

        setDetalles([...detalles, nuevoDetalle]);

        // Reset form
        setSelectedProducto(0);
        setCantidad('');
        setPrecioUnitario('');
    }

    function eliminarDetalle(index: number) {
        setDetalles(detalles.filter((_, i) => i !== index));
    }

    function actualizarDetalle(index: number, campo: 'cantidad' | 'precio_unitario', valor: string) {
        const num = parseFloat(valor);
        setDetalles(prev => prev.map((d, i) => i === index ? { ...d, [campo]: isNaN(num) ? 0 : num } : d));
    }

    const inputDetalleCls = 'w-28 bg-slate-700 border border-slate-600 rounded px-2 py-1 text-white text-right text-sm';

    async function handleSubmit(e: React.FormEvent) {
        e.preventDefault();

        if (!proveedorId || !localId || !tipoDocumentoId) {
            alert('Seleccione proveedor, local y tipo de documento');
            return;
        }

        if (detalles.length === 0) {
            alert('Agregue al menos un producto');
            return;
        }

        if (detalles.some(d => !(d.cantidad > 0) || !(d.precio_unitario > 0))) {
            alert('Todos los productos deben tener cantidad y precio mayores a 0');
            return;
        }

        const errorCxp = cxpForm.error();
        if (errorCxp) {
            alert(errorCxp);
            return;
        }

        try {
            setSubmitting(true);
            await createCompra({
                proveedor_id: proveedorId,
                local_id: localId,
                fecha_compra: fechaCompra,
                tipo_documento_id: tipoDocumentoId,
                numero_documento: numeroDocumento,
                notas: notas,
                detalles: detalles,
                ...cxpForm.payload(),
            });
            alert('Compra registrada exitosamente');
            router.push('/admin/compras');
        } catch (err: any) {
            alert(err.message || 'Error al registrar compra');
        } finally {
            setSubmitting(false);
        }
    }

    const montoTotal = detalles.reduce((sum, d) => sum + (d.cantidad * d.precio_unitario), 0);
    const cxpForm = useCuentaPorPagarForm({
        tipoCodigo: tiposDocumento.find(t => t.id === tipoDocumentoId)?.codigo,
        montoNeto: montoTotal,
        fechaCompra,
        plazoDias: proveedores.find(p => p.id === proveedorId)?.plazo_pago_dias,
    });

    if (loading) {
        return (
            <div className="flex items-center justify-center h-64">
                <div className="text-gray-400">Cargando...</div>
            </div>
        );
    }

    return (
        <div className="max-w-5xl">
            <h1 className="text-2xl md:text-3xl font-bold text-white mb-4">Compra sin orden de compra</h1>
            <div className="bg-blue-900/30 border border-blue-700 text-blue-100 rounded-lg p-3 mb-6 text-sm">
                Aquí solo se registran compras de productos que no manejan stock (arriendo, electricidad, servicios...).
                La mercadería e insumos se piden con una{' '}
                <Link href="/admin/compras/ordenes/nueva" className="underline font-semibold">orden de compra</Link>
                {' '}y entran al stock cuando el local la recibe.
            </div>
            {compraOrigenId && (
                <div className="mb-6 bg-blue-900/30 border border-blue-500 text-blue-200 px-4 py-3 rounded text-sm">
                    📋 Copiada de la compra #{compraOrigenId}. Revise fecha, N° de documento, cantidades y precios antes de guardar.
                </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-6">
                {/* Cabecera */}
                <div className="bg-slate-800 rounded-lg p-4 md:p-6">
                    <h2 className="text-xl font-bold text-white mb-4">Información General</h2>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                            <label className="block text-sm text-gray-300 mb-1">Proveedor *</label>
                            <select
                                required
                                className="w-full bg-slate-700 border border-slate-600 rounded px-3 py-2 text-white"
                                value={proveedorId}
                                onChange={(e) => setProveedorId(Number(e.target.value))}
                            >
                                <option value={0}>Seleccione...</option>
                                {proveedores.map(p => (
                                    <option key={p.id} value={p.id}>{p.nombre}</option>
                                ))}
                            </select>
                        </div>
                        <div>
                            <label className="block text-sm text-gray-300 mb-1">Local Destino *</label>
                            <select
                                required
                                className="w-full bg-slate-700 border border-slate-600 rounded px-3 py-2 text-white"
                                value={localId}
                                onChange={(e) => setLocalId(Number(e.target.value))}
                            >
                                <option value={0}>Seleccione...</option>
                                {locales.map(l => (
                                    <option key={l.id} value={l.id}>{l.nombre}</option>
                                ))}
                            </select>
                        </div>
                        <div>
                            <label className="block text-sm text-gray-300 mb-1">Fecha Compra</label>
                            <input
                                type="date"
                                className="w-full bg-slate-700 border border-slate-600 rounded px-3 py-2 text-white"
                                value={fechaCompra}
                                onChange={(e) => setFechaCompra(e.target.value)}
                            />
                        </div>
                        <div>
                            <label className="block text-sm text-gray-300 mb-1">Tipo Documento *</label>
                            <select
                                required
                                className="w-full bg-slate-700 border border-slate-600 rounded px-3 py-2 text-white"
                                value={tipoDocumentoId}
                                onChange={(e) => setTipoDocumentoId(Number(e.target.value))}
                            >
                                <option value={0}>Seleccione...</option>
                                {tiposDocumento.map(t => (
                                    <option key={t.id} value={t.id}>{t.nombre}</option>
                                ))}
                            </select>
                        </div>
                        <div>
                            <label className="block text-sm text-gray-300 mb-1">N° Documento</label>
                            <input
                                type="text"
                                className="w-full bg-slate-700 border border-slate-600 rounded px-3 py-2 text-white"
                                value={numeroDocumento}
                                onChange={(e) => setNumeroDocumento(e.target.value)}
                            />
                        </div>
                        <div>
                            <label className="block text-sm text-gray-300 mb-1">Notas</label>
                            <input
                                type="text"
                                className="w-full bg-slate-700 border border-slate-600 rounded px-3 py-2 text-white"
                                value={notas}
                                onChange={(e) => setNotas(e.target.value)}
                            />
                        </div>
                        <CuentaPorPagarCampos form={cxpForm} />
                    </div>
                </div>

                {/* Agregar Productos */}
                <div className="bg-slate-800 rounded-lg p-4 md:p-6">
                    <h2 className="text-xl font-bold text-white mb-4">Agregar Productos</h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-end">
                        <div className="sm:col-span-2">
                            <label className="block text-sm text-gray-300 mb-1">Producto</label>
                            <ProductoAutocomplete
                                productos={productos}
                                value={selectedProducto}
                                accessToken={user?.access_token ?? undefined}
                                onSelect={(id) => setSelectedProducto(id)}
                            />
                        </div>
                        <div>
                            {(() => {
                                const prod = productos.find(p => p.id === selectedProducto);
                                const unidadLabel = prod?.unidad_compra_descripcion || prod?.unidad_medida_simbolo || 'unidad';
                                return (
                                    <label className="block text-sm text-gray-300 mb-1">
                                        Cantidad{' '}
                                        <span className="text-yellow-400 font-semibold">({unidadLabel})</span>
                                    </label>
                                );
                            })()}
                            <input
                                type="number"
                                step="0.01"
                                className="w-full bg-slate-700 border border-slate-600 rounded px-3 py-2 text-white"
                                value={cantidad}
                                onChange={(e) => setCantidad(e.target.value)}
                            />
                            {(() => {
                                const prod = productos.find(p => p.id === selectedProducto);
                                if (!prod?.unidad_compra_descripcion || !prod?.factor_conversion_compra || !cantidad) return null;
                                const cantNum = parseFloat(cantidad);
                                if (isNaN(cantNum) || cantNum <= 0) return null;
                                const enInventario = cantNum * prod.factor_conversion_compra;
                                return (
                                    <p className="text-xs text-green-400 mt-1">
                                        → Ingresa {enInventario.toLocaleString('es-CL', { maximumFractionDigits: 3 })} {prod.unidad_medida_simbolo || ''} al stock
                                    </p>
                                );
                            })()}
                        </div>
                        <div>
                            {(() => {
                                const prod = productos.find(p => p.id === selectedProducto);
                                const unidadLabel = prod?.unidad_compra_descripcion || prod?.unidad_medida_simbolo || 'unidad';
                                return (
                                    <label className="block text-sm text-gray-300 mb-1">
                                        Precio Unit. <span className="text-yellow-400">/ {unidadLabel}</span>
                                    </label>
                                );
                            })()}
                            <input
                                type="number"
                                step="0.01"
                                className="w-full bg-slate-700 border border-slate-600 rounded px-3 py-2 text-white"
                                value={precioUnitario}
                                onChange={(e) => setPrecioUnitario(e.target.value)}
                            />
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={agregarDetalle}
                        className="mt-4 bg-blue-600 hover:bg-blue-500 text-white px-4 py-2 rounded"
                    >
                        + Agregar
                    </button>
                </div>

                {/* Lista de Productos */}
                {detalles.length > 0 && (
                    <div className="bg-slate-800 rounded-lg p-4 md:p-6">
                        <h2 className="text-xl font-bold text-white mb-4">Detalle de Compra</h2>
                        <div className="hidden lg:block overflow-x-auto">
                        <table className="w-full">
                            <thead className="bg-slate-700">
                                <tr>
                                    <th className="px-4 py-2 text-left text-sm font-semibold text-gray-300">Producto</th>
                                    <th className="px-4 py-2 text-right text-sm font-semibold text-gray-300">Cantidad</th>
                                    <th className="px-4 py-2 text-right text-sm font-semibold text-gray-300">Precio Unit.</th>
                                    <th className="px-4 py-2 text-right text-sm font-semibold text-gray-300">Subtotal</th>
                                    <th className="px-4 py-2 text-center text-sm font-semibold text-gray-300">Acción</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-700">
                                {detalles.map((det, idx) => {
                                    const producto = productos.find(p => p.id === det.producto_id);
                                    const subtotal = det.cantidad * det.precio_unitario;
                                    return (
                                        <tr key={idx}>
                                            <td className="px-4 py-2 text-sm text-white">{producto?.nombre}</td>
                                            <td className="px-4 py-2 text-sm text-gray-300 text-right">
                                                <input
                                                    type="number" step="any" min="0"
                                                    className={inputDetalleCls}
                                                    value={det.cantidad || ''}
                                                    onChange={(e) => actualizarDetalle(idx, 'cantidad', e.target.value)}
                                                /> {producto?.unidad_compra_descripcion || ''}
                                                {producto?.unidad_compra_descripcion && producto?.factor_conversion_compra && (
                                                    <span className="block text-xs text-green-400">
                                                        → {(det.cantidad * producto.factor_conversion_compra).toLocaleString('es-CL', { maximumFractionDigits: 3 })} {producto.unidad_medida_simbolo || 'u.'} en stock
                                                    </span>
                                                )}
                                            </td>
                                            <td className="px-4 py-2 text-sm text-gray-300 text-right font-mono">
                                                <input
                                                    type="number" step="any" min="0"
                                                    className={inputDetalleCls}
                                                    value={det.precio_unitario || ''}
                                                    onChange={(e) => actualizarDetalle(idx, 'precio_unitario', e.target.value)}
                                                />
                                            </td>
                                            <td className="px-4 py-2 text-sm text-white text-right font-mono">
                                                ${subtotal.toLocaleString('es-CL')}
                                            </td>
                                            <td className="px-4 py-2 text-center">
                                                <button
                                                    type="button"
                                                    onClick={() => eliminarDetalle(idx)}
                                                    className="text-red-400 hover:text-red-300"
                                                >
                                                    🗑️
                                                </button>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                            <tfoot>
                                <tr className="bg-slate-700">
                                    <td colSpan={3} className="px-4 py-3 text-right text-white font-bold">TOTAL:</td>
                                    <td className="px-4 py-3 text-right text-white font-bold font-mono text-lg">
                                        ${montoTotal.toLocaleString('es-CL')}
                                    </td>
                                    <td></td>
                                </tr>
                            </tfoot>
                        </table>
                        </div>
                        {/* Móvil: una tarjeta por producto, con el mismo botón de eliminar */}
                        <ul className="lg:hidden space-y-3">
                            {detalles.map((det, idx) => {
                                const producto = productos.find(p => p.id === det.producto_id);
                                const subtotal = det.cantidad * det.precio_unitario;
                                return (
                                    <li key={idx} className="bg-slate-700/60 rounded-lg p-3 space-y-1">
                                        <div className="flex items-start justify-between gap-3">
                                            <div className="text-white font-medium break-words min-w-0">{producto?.nombre}</div>
                                            <button
                                                type="button"
                                                onClick={() => eliminarDetalle(idx)}
                                                className="text-red-400 hover:text-red-300 shrink-0"
                                            >
                                                🗑️
                                            </button>
                                        </div>
                                        <div className="text-sm text-gray-300">
                                            Cantidad:{' '}
                                            <input
                                                type="number" step="any" min="0"
                                                className={inputDetalleCls}
                                                value={det.cantidad || ''}
                                                onChange={(e) => actualizarDetalle(idx, 'cantidad', e.target.value)}
                                            /> {producto?.unidad_compra_descripcion || ''}
                                            {producto?.unidad_compra_descripcion && producto?.factor_conversion_compra && (
                                                <span className="block text-xs text-green-400">
                                                    → {(det.cantidad * producto.factor_conversion_compra).toLocaleString('es-CL', { maximumFractionDigits: 3 })} {producto.unidad_medida_simbolo || 'u.'} en stock
                                                </span>
                                            )}
                                        </div>
                                        <div className="flex justify-between items-center text-sm gap-2">
                                            <span className="text-gray-400">Precio unit.:{' '}
                                                <input
                                                    type="number" step="any" min="0"
                                                    className={inputDetalleCls}
                                                    value={det.precio_unitario || ''}
                                                    onChange={(e) => actualizarDetalle(idx, 'precio_unitario', e.target.value)}
                                                />
                                            </span>
                                            <span className="text-white font-mono">${subtotal.toLocaleString('es-CL')}</span>
                                        </div>
                                    </li>
                                );
                            })}
                            <li className="flex justify-between bg-slate-700 rounded-lg px-3 py-2 text-white font-bold">
                                <span>TOTAL:</span>
                                <span className="font-mono">${montoTotal.toLocaleString('es-CL')}</span>
                            </li>
                        </ul>
                    </div>
                )}

                {/* Botones */}
                <div className="flex justify-end gap-3">
                    <button
                        type="button"
                        onClick={() => router.back()}
                        className="px-6 py-2 rounded text-gray-300 hover:bg-slate-700"
                    >
                        Cancelar
                    </button>
                    <button
                        type="submit"
                        disabled={submitting || detalles.length === 0}
                        className="px-6 py-2 rounded bg-primary hover:bg-primary-dark text-slate-900 font-bold disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                        {submitting ? 'Guardando...' : 'Registrar Compra'}
                    </button>
                </div>
            </form>
        </div>
    );
}
