'use client';

import { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { getCompras, Compra, deleteCompra, recibirCompra, descargarComprasExcel } from '@/lib/api/compras';
import { getProveedores, Proveedor } from '@/lib/api/compras';
import { getLocales, Local } from '@/lib/api/locales';
import DataList, { type Columna } from '@/components/ui/DataList';
import PageHeader from '@/components/ui/PageHeader';
import { useAuth } from '@/lib/AuthProvider';
import { esAdmin } from '@/lib/alcanceLocal';
import { filtroInputCls } from '@/components/ui/filtros';
import { ConciliacionBadge } from '@/components/compras/BloqueConciliacionOC';
import { CajaChicaBadge } from '@/components/compras/CajaChicaBadge';

import { fechaCompraCL, fechaCompraISO } from '@/lib/fechaCompra';
const inputCls = filtroInputCls;

export default function ComprasPage() {
    const [compras, setCompras] = useState<Compra[]>([]);
    const [proveedores, setProveedores] = useState<Record<number, string>>({});
    const [locales, setLocales] = useState<Record<number, string>>({});
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    // Filtros (en cliente: el listado ya trae todas las compras del tenant)
    const [busqueda, setBusqueda] = useState('');
    const [filtroProveedor, setFiltroProveedor] = useState('');
    const [filtroLocal, setFiltroLocal] = useState('');
    const [filtroEstado, setFiltroEstado] = useState('');
    const [fechaDesde, setFechaDesde] = useState('');
    const [fechaHasta, setFechaHasta] = useState('');

    const { user } = useAuth();
    const puedeCorregirRecibidas = esAdmin(user);

    const hayFiltros =!!(busqueda || filtroProveedor || filtroLocal || filtroEstado || fechaDesde || fechaHasta);
    const limpiarFiltros = () => {
        setBusqueda(''); setFiltroProveedor(''); setFiltroLocal('');
        setFiltroEstado(''); setFechaDesde(''); setFechaHasta('');
    };

    const comprasFiltradas = useMemo(() => {
        const q = busqueda.trim().toLowerCase();
        return compras.filter(c => {
            const fecha = fechaCompraISO(c.fecha_compra);
            if (filtroProveedor && String(c.proveedor_id) !== filtroProveedor) return false;
            if (filtroLocal && String(c.local_id) !== filtroLocal) return false;
            if (filtroEstado && c.estado !== filtroEstado) return false;
            if (fechaDesde && fecha < fechaDesde) return false;
            if (fechaHasta && fecha > fechaHasta) return false;
            if (q) {
                const texto = [
                    `#${c.id}`,
                    proveedores[c.proveedor_id],
                    c.tipo_documento_nombre,
                    c.numero_documento,
                ].filter(Boolean).join(' ').toLowerCase();
                if (!texto.includes(q)) return false;
            }
            return true;
        });
    }, [compras, proveedores, busqueda, filtroProveedor, filtroLocal, filtroEstado, fechaDesde, fechaHasta]);

    const estadosDisponibles = useMemo(
        () => Array.from(new Set(compras.map(c => c.estado))).sort(),
        [compras]
    );
    const totalFiltrado = comprasFiltradas.reduce((s, c) => s + (c.monto_total || 0), 0);

    const [exportando, setExportando] = useState(false);
    const handleExportar = async () => {
        setExportando(true);
        try {
            await descargarComprasExcel(comprasFiltradas.map(c => c.id));
        } catch (err: any) {
            alert(err.message || 'Error al exportar');
        } finally {
            setExportando(false);
        }
    };

    useEffect(() => {
        loadData();
    }, []);

    async function loadData() {
        try {
            setLoading(true);
            const [comprasData, proveedoresData, localesData] = await Promise.all([
                getCompras(),
                getProveedores(),
                getLocales()
            ]);

            setCompras(comprasData);

            const provMap: Record<number, string> = {};
            proveedoresData.forEach(p => provMap[p.id] = p.nombre);
            setProveedores(provMap);

            const locMap: Record<number, string> = {};
            localesData.forEach(l => locMap[l.id] = l.nombre);
            setLocales(locMap);

            setError(null);
        } catch (err: any) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }

    const handleRecibir = async (id: number) => {
        if (!confirm('¿Confirma la recepción de la mercadería? Esto sumará el stock de los productos.')) return;
        try {
            await recibirCompra(id);
            // Recargar datos para asegurar consistencia o actualizar estado localmente
            setCompras(prev => prev.map(c => c.id === id ? { ...c, estado: 'RECIBIDA' } : c));
        } catch (err: any) {
            alert(err.message);
        }
    };

    const handleDelete = async (id: number) => {
        if (!confirm('¿Seguro que desea eliminar esta compra?')) return;
        try {
            await deleteCompra(id);
            setCompras(prev => prev.filter(c => c.id !== id));
        } catch (err: any) {
            alert(err.message);
        }
    };

    if (loading) {
        return (
            <div className="flex items-center justify-center h-64">
                <div className="text-gray-400">Cargando compras...</div>
            </div>
        );
    }

    if (error) {
        return (
            <div className="bg-red-900/20 border border-red-500 text-red-200 px-4 py-3 rounded">
                {error}
            </div>
        );
    }

    const estadoBadge = (estado: string) => (
        <span className={`px-2 py-1 rounded text-xs font-bold ${estado === 'RECIBIDA' ? 'bg-green-900 text-green-300' :
            estado === 'PENDIENTE' ? 'bg-yellow-900 text-yellow-300' :
                'bg-gray-700 text-gray-400'
            }`}>
            {estado}
        </span>
    );

    const acciones = (compra: Compra) => (
        <div className="flex flex-wrap gap-x-3 gap-y-1 md:justify-end" onClick={(e) => e.stopPropagation()}>
            <Link
                href={`/admin/compras/${compra.id}/detalle`}
                className="text-gray-300 hover:text-white font-medium text-sm transition-colors whitespace-nowrap"
                title="Ver Detalle"
            >
                👁️ Ver
            </Link>
            {!compra.caja_chica_id && (
                <Link
                    href={`/admin/compras/nuevo?copiar=${compra.id}`}
                    className="text-cyan-400 hover:text-cyan-300 font-medium text-sm transition-colors whitespace-nowrap"
                    title="Crear una nueva compra a partir de esta"
                >
                    📋 Copiar
                </Link>
            )}
            {compra.estado === 'PENDIENTE' && (
                <>
                    <button
                        onClick={() => handleRecibir(compra.id)}
                        className="text-blue-400 hover:text-blue-300 font-medium text-sm transition-colors whitespace-nowrap"
                        title="Recibir Mercadería"
                    >
                        📥 Recibir
                    </button>
                    <Link
                        href={`/admin/compras/${compra.id}`}
                        className="text-yellow-400 hover:text-yellow-300 font-medium text-sm transition-colors whitespace-nowrap"
                        title="Editar"
                    >
                        ✏️ Editar
                    </Link>
                    <button
                        onClick={() => handleDelete(compra.id)}
                        className="text-red-400 hover:text-red-300 font-medium text-sm transition-colors whitespace-nowrap"
                        title="Eliminar"
                    >
                        🗑️ Borrar
                    </button>
                </>
            )}
            {compra.estado === 'RECIBIDA' && puedeCorregirRecibidas && (
                <Link
                    href={`/admin/compras/${compra.id}`}
                    className="text-yellow-400 hover:text-yellow-300 font-medium text-sm transition-colors whitespace-nowrap"
                    title="Corregir cantidades (ajusta el stock por la diferencia)"
                >
                    ✏️ Corregir cantidades
                </Link>
            )}
        </div>
    );

    const nombreProveedor = (c: Compra) => proveedores[c.proveedor_id] || `Prov #${c.proveedor_id}`;
    const nombreLocal = (c: Compra) => locales[c.local_id] || `Local #${c.local_id}`;
    const documento = (c: Compra) => `${c.tipo_documento_nombre || '-'} ${c.numero_documento || '-'}`;

    const columnas: Columna<Compra>[] = [
        { header: 'ID', className: 'w-[7%]', cell: (c) => <span className="text-gray-300">#{c.id}</span> },
        { header: 'Fecha', className: 'w-[10%]', cell: (c) => <span className="text-gray-300">{fechaCompraCL(c.fecha_compra)}</span> },
        { header: 'Proveedor', className: 'w-[18%]', cell: (c) => <span className="text-white font-medium" title={nombreProveedor(c)}>{nombreProveedor(c)}</span> },
        { header: 'Local', className: 'w-[11%]', cell: (c) => <span className="text-gray-300">{nombreLocal(c)}</span> },
        { header: 'Documento', className: 'w-[14%]', cell: (c) => (
            <div className="min-w-0">
                <span className="text-gray-300 block truncate" title={documento(c)}>{documento(c)}</span>
                {c.orden_compra_codigo && (
                    <Link href={`/admin/compras/ordenes/${c.orden_compra_id}`} className="text-xs text-primary hover:underline">{c.orden_compra_codigo}</Link>
                )}
                <CajaChicaBadge compra={c} />
            </div>
        ) },
        { header: 'Monto Total', className: 'w-[11%] text-right', sinTruncar: true, cell: (c) => <span className="text-white font-mono">${c.monto_total.toLocaleString('es-CL')}</span> },
        { header: 'Estado', className: 'w-[10%] text-center', sinTruncar: true, cell: (c) => (
            <div className="flex flex-col items-center gap-1">
                {estadoBadge(c.estado)}
                <ConciliacionBadge estado={c.estado_conciliacion} diferencia={c.diferencia_oc} />
            </div>
        ) },
        { header: 'Acciones', className: 'w-[19%] text-right', sinTruncar: true, cell: acciones },
    ];

    return (
        <div>
            <PageHeader
                title="Compras"
                actions={
                    <>
                        <button
                            onClick={handleExportar}
                            disabled={exportando || comprasFiltradas.length === 0}
                            className="bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-semibold px-6 py-2 rounded-lg transition-colors text-center"
                            title="Exporta las compras que se ven con los filtros actuales, con su detalle de productos"
                        >
                            {exportando ? 'Exportando...' : 'Exportar a Excel'}
                        </button>
                        <Link
                            href="/admin/compras/ordenes"
                            className="bg-slate-700 hover:bg-slate-600 text-white font-semibold px-6 py-2 rounded-lg transition-colors text-center"
                        >
                            Órdenes de compra
                        </Link>
                        <Link
                            href="/admin/compras/proveedores"
                            className="bg-slate-700 hover:bg-slate-600 text-white font-semibold px-6 py-2 rounded-lg transition-colors text-center"
                        >
                            Proveedores
                        </Link>
                        <Link
                            href="/admin/compras/boleta"
                            className="bg-slate-700 hover:bg-slate-600 text-white font-semibold px-6 py-2 rounded-lg transition-colors text-center"
                            title="Compra de urgencia (supermercado) pagada con la caja chica del local"
                        >
                            🧾 Compra con boleta
                        </Link>
                        <Link
                            href="/admin/compras/nuevo"
                            className="bg-primary hover:bg-primary-dark text-slate-900 font-semibold px-6 py-2 rounded-lg transition-colors text-center"
                        >
                            + Compra sin OC
                        </Link>
                    </>
                }
                filtros={
                    <>
                        <input
                            type="text"
                            placeholder="Buscar por N°, proveedor o documento..."
                            className={`${inputCls} w-full sm:w-72`}
                            value={busqueda}
                            onChange={e => setBusqueda(e.target.value)}
                        />
                        <select className={inputCls} value={filtroProveedor} onChange={e => setFiltroProveedor(e.target.value)}>
                            <option value="">Todos los proveedores</option>
                            {Object.entries(proveedores)
                                .sort((a, b) => a[1].localeCompare(b[1]))
                                .map(([id, nombre]) => <option key={id} value={id}>{nombre}</option>)}
                        </select>
                        <select className={inputCls} value={filtroLocal} onChange={e => setFiltroLocal(e.target.value)}>
                            <option value="">Todos los locales</option>
                            {Object.entries(locales)
                                .sort((a, b) => a[1].localeCompare(b[1]))
                                .map(([id, nombre]) => <option key={id} value={id}>{nombre}</option>)}
                        </select>
                        <select className={inputCls} value={filtroEstado} onChange={e => setFiltroEstado(e.target.value)}>
                            <option value="">Todos los estados</option>
                            {estadosDisponibles.map(e => <option key={e} value={e}>{e}</option>)}
                        </select>
                        <label className="flex items-center gap-2 text-sm text-gray-400">
                            Desde
                            <input type="date" className={`${inputCls} flex-1`} value={fechaDesde} onChange={e => setFechaDesde(e.target.value)} />
                        </label>
                        <label className="flex items-center gap-2 text-sm text-gray-400">
                            Hasta
                            <input type="date" className={`${inputCls} flex-1`} value={fechaHasta} onChange={e => setFechaHasta(e.target.value)} />
                        </label>
                        {hayFiltros && (
                            <button onClick={limpiarFiltros} className="text-sm text-gray-300 hover:text-white underline">
                                Limpiar filtros
                            </button>
                        )}
                    </>
                }
            />

            <div className="mb-3 text-sm text-gray-400">
                {comprasFiltradas.length} de {compras.length} compras · Total: <span className="text-white font-mono">${totalFiltrado.toLocaleString('es-CL')}</span>
            </div>

            <DataList
                items={comprasFiltradas}
                getKey={(c) => c.id}
                columns={columnas}
                empty={hayFiltros ? 'No hay compras que coincidan con los filtros.' : 'No hay compras registradas.'}
                card={(c) => (
                    <div className="space-y-2">
                        <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                                <div className="text-white font-medium break-words">{nombreProveedor(c)}</div>
                                <div className="text-xs text-gray-400">
                                    #{c.id} · {fechaCompraCL(c.fecha_compra)} · {nombreLocal(c)}
                                </div>
                                <div className="text-xs text-gray-400 break-words">{documento(c)}</div>
                            </div>
                            <div className="text-right shrink-0 space-y-1">
                                <div className="text-lg font-bold text-white font-mono">${c.monto_total.toLocaleString('es-CL')}</div>
                                {estadoBadge(c.estado)}
                                <div><ConciliacionBadge estado={c.estado_conciliacion} diferencia={c.diferencia_oc} /></div>
                                {c.orden_compra_codigo && <div className="text-xs text-primary">{c.orden_compra_codigo}</div>}
                                <CajaChicaBadge compra={c} />
                            </div>
                        </div>
                        <div className="pt-2 border-t border-slate-700">{acciones(c)}</div>
                    </div>
                )}
            />
        </div>
    );
}
