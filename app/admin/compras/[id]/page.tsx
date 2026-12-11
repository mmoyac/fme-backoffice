'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { getProveedores, Proveedor, updateCompra, getCompra, DetalleCompra } from '@/lib/api/compras';
import { getLocales, Local } from '@/lib/api/locales';
import { getProductos, Producto } from '@/lib/api/productos';
import { getTiposDocumento, TipoDocumento } from '@/lib/api/maestras';
import { useCuentaPorPagarForm, CuentaPorPagarCampos } from '@/components/compras/CuentaPorPagarCampos';
import { useAuth } from '@/lib/AuthProvider';
import { esAdmin } from '@/lib/alcanceLocal';
import ProductoAutocomplete from '../../cotizaciones/components/ProductoAutocomplete';

export default function EditarCompraPage({ params }: { params: { id: string } }) {
    const router = useRouter();
    const { user } = useAuth();
    const id = Number(params.id);

    const [proveedores, setProveedores] = useState<Proveedor[]>([]);
    const [locales, setLocales] = useState<Local[]>([]);
    const [productos, setProductos] = useState<Producto[]>([]);
    const [tiposDocumento, setTiposDocumento] = useState<TipoDocumento[]>([]);
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);

    // Form state
    const [proveedorId, setProveedorId] = useState<number>(0);
    const [localId, setLocalId] = useState<number>(0);
    const [fechaCompra, setFechaCompra] = useState('');
    const [tipoDocumentoId, setTipoDocumentoId] = useState<number>(0);
    const [numeroDocumento, setNumeroDocumento] = useState('');
    const [notas, setNotas] = useState('');
    const [detalles, setDetalles] = useState<DetalleCompra[]>([]);
    const [cxpInicial, setCxpInicial] = useState<{ total?: number | null; vencimiento?: string | null }>({});
    // Compra RECIBIDA: solo un admin puede corregir cantidades; el backend ajusta el stock por la diferencia
    const [recibida, setRecibida] = useState(false);
    const [cantidadesOriginales, setCantidadesOriginales] = useState<Record<number, number>>({});

    // Current line being added
    const [selectedProducto, setSelectedProducto] = useState<number>(0);
    const [cantidad, setCantidad] = useState('');
    const [precioUnitario, setPrecioUnitario] = useState('');

    useEffect(() => {
        loadData();
    }, []);

    async function loadData() {
        try {
            setLoading(true);
            await loadCatalogs();
            await loadCompra();
        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    }

    async function loadCatalogs() {
        try {
            const [provs, locs, prods, tipos] = await Promise.all([
                getProveedores(),
                getLocales(),
                getProductos(),
                getTiposDocumento()
            ]);

            setProveedores(provs.filter(p => p.activo));
            setLocales(locs.filter(l => l.activo));
            setProductos(prods.filter(p => p.activo));
            setTiposDocumento(tipos.filter(t => t.activo));
        } catch (err) {
            console.error('Error cargando catálogos:', err);
            alert('Error al cargar datos maestros');
        }
    }

    async function loadCompra() {
        try {
            const data = await getCompra(id);
            setRecibida(data.estado === 'RECIBIDA');
            setCantidadesOriginales(Object.fromEntries(data.detalles.map(d => [d.producto_id, Number(d.cantidad)])));

            setProveedorId(data.proveedor_id);
            setLocalId(data.local_id);
            // Handle date format safely
            const fecha = new Date(data.fecha_compra);
            setFechaCompra(fecha.toISOString().split('T')[0]);

            setTipoDocumentoId(data.tipo_documento_id);
            setNumeroDocumento(data.numero_documento || '');
            setNotas(data.notas || '');
            setCxpInicial({ total: data.total_documento ?? null, vencimiento: data.fecha_vencimiento ?? null });

            const detallesMapped: DetalleCompra[] = data.detalles.map(d => ({
                producto_id: d.producto_id,
                cantidad: Number(d.cantidad),
                precio_unitario: Number(d.precio_unitario)
            }));
            setDetalles(detallesMapped);

        } catch (err: any) {
            console.error(err);
            alert('Error al cargar la compra');
            router.push('/admin/compras');
        }
    }

    function agregarDetalle() {
        if (!selectedProducto || !cantidad || !precioUnitario) {
            alert('Complete todos los campos del detalle');
            return;
        }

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

        setSelectedProducto(0);
        setCantidad('');
        setPrecioUnitario('');
    }

    function eliminarDetalle(index: number) {
        setDetalles(detalles.filter((_, i) => i !== index));
    }

    function cambiarCantidad(index: number, valor: string) {
        setDetalles(detalles.map((d, i) => i === index ? { ...d, cantidad: valor === '' ? 0 : parseFloat(valor) } : d));
    }

    const cantidadEditable = (det: DetalleCompra, idx: number, className: string) => (
        <input
            type="number"
            step="0.01"
            min="0.01"
            required
            className={className}
            value={det.cantidad || ''}
            onChange={(e) => cambiarCantidad(idx, e.target.value)}
        />
    );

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

        const errorCxp = cxpForm.error();
        if (errorCxp) {
            alert(errorCxp);
            return;
        }

        if (recibida) {
            if (detalles.some(d => !(d.cantidad > 0))) {
                alert('Las cantidades deben ser mayores que cero');
                return;
            }
            const cambios = detalles
                .filter(d => d.cantidad !== cantidadesOriginales[d.producto_id])
                .map(d => `• ${productos.find(p => p.id === d.producto_id)?.nombre ?? `Producto #${d.producto_id}`}: ${cantidadesOriginales[d.producto_id]} → ${d.cantidad}`);
            if (cambios.length === 0) {
                alert('No cambiaste ninguna cantidad');
                return;
            }
            if (!confirm(`La compra ya fue recibida. Se ajustará el stock del local por la diferencia:\n\n${cambios.join('\n')}\n\n¿Continuar?`)) return;
        }

        try {
            setSubmitting(true);
            await updateCompra(id, {
                proveedor_id: proveedorId,
                local_id: localId,
                fecha_compra: fechaCompra,
                tipo_documento_id: tipoDocumentoId,
                numero_documento: numeroDocumento,
                notas: notas,
                detalles: detalles,
                ...cxpForm.payload(),
            });
            alert('Compra actualizada exitosamente');
            router.push('/admin/compras');
        } catch (err: any) {
            alert(err.message || 'Error al actualizar compra');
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
        inicial: cxpInicial,
    });

    if (loading) {
        return (
            <div className="flex items-center justify-center h-64">
                <div className="text-gray-400">Cargando...</div>
            </div>
        );
    }

    if (recibida && !esAdmin(user)) {
        return (
            <div className="max-w-5xl space-y-4">
                <h1 className="text-2xl md:text-3xl font-bold text-white">Compra #{id}</h1>
                <div className="bg-slate-800 rounded-lg p-4 text-gray-300">
                    Esta compra ya fue recibida. Solo un administrador puede corregir sus cantidades.
                </div>
                <button type="button" onClick={() => router.push('/admin/compras')} className="px-6 py-2 rounded text-gray-300 hover:bg-slate-700">
                    Volver
                </button>
            </div>
        );
    }

    return (
        <div className="max-w-5xl">
            <h1 className="text-2xl md:text-3xl font-bold text-white mb-6">
                {recibida ? `Corregir cantidades · Compra #${id}` : `Editar Compra #${id}`}
            </h1>
            {recibida && (
                <div className="bg-yellow-900/30 border border-yellow-600 text-yellow-200 rounded-lg px-4 py-3 mb-6 text-sm">
                    Esta compra ya fue <b>recibida</b>. Solo se pueden cambiar las cantidades: el stock del local se ajusta
                    por la diferencia y queda registrado en el historial de inventario. El resto de los datos no se puede modificar.
                </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-6">
                {/* Cabecera */}
                <div className="bg-slate-800 rounded-lg p-4 md:p-6">
                    <h2 className="text-xl font-bold text-white mb-4">Información General</h2>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <fieldset disabled={recibida} className="contents disabled:[&_*]:opacity-60">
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
                        </fieldset>
                        <CuentaPorPagarCampos form={cxpForm} />
                    </div>
                </div>

                {/* Agregar Productos (no en una compra recibida: solo se corrigen cantidades) */}
                {!recibida && (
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
                            <label className="block text-sm text-gray-300 mb-1">Cantidad</label>
                            <input
                                type="number"
                                step="0.01"
                                className="w-full bg-slate-700 border border-slate-600 rounded px-3 py-2 text-white"
                                value={cantidad}
                                onChange={(e) => setCantidad(e.target.value)}
                            />
                        </div>
                        <div>
                            <label className="block text-sm text-gray-300 mb-1">Precio Unit.</label>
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
                )}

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
                                                {recibida
                                                    ? cantidadEditable(det, idx, 'w-28 bg-slate-700 border border-yellow-600 rounded px-2 py-1 text-white text-right')
                                                    : det.cantidad}
                                            </td>
                                            <td className="px-4 py-2 text-sm text-gray-300 text-right font-mono">
                                                ${det.precio_unitario.toLocaleString('es-CL')}
                                            </td>
                                            <td className="px-4 py-2 text-sm text-white text-right font-mono">
                                                ${subtotal.toLocaleString('es-CL')}
                                            </td>
                                            <td className="px-4 py-2 text-center">
                                                {!recibida && (
                                                <button
                                                    type="button"
                                                    onClick={() => eliminarDetalle(idx)}
                                                    className="text-red-400 hover:text-red-300"
                                                >
                                                    🗑️
                                                </button>
                                                )}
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
                                            {!recibida && (
                                            <button
                                                type="button"
                                                onClick={() => eliminarDetalle(idx)}
                                                className="text-red-400 hover:text-red-300 shrink-0"
                                            >
                                                🗑️
                                            </button>
                                            )}
                                        </div>
                                        <div className="text-sm text-gray-300 flex items-center gap-2">
                                            Cantidad: {recibida
                                                ? cantidadEditable(det, idx, 'w-28 bg-slate-700 border border-yellow-600 rounded px-2 py-1 text-white text-right')
                                                : det.cantidad}
                                        </div>
                                        <div className="flex justify-between text-sm">
                                            <span className="text-gray-400">Precio unit.: <span className="font-mono text-gray-300">${det.precio_unitario.toLocaleString('es-CL')}</span></span>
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
                        {submitting ? 'Guardando...' : recibida ? 'Guardar corrección' : 'Actualizar Compra'}
                    </button>
                </div>
            </form>
        </div>
    );
}
