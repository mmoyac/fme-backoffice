'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import DataList, { type Columna } from '@/components/ui/DataList';
import PageHeader from '@/components/ui/PageHeader';
import { filtroInputCls } from '@/components/ui/filtros';
import {
    getOrdenesCompra, descargarOrdenesCompraExcel, OrdenCompraListItem, EstadoOC, ETIQUETA_ESTADO_OC,
} from '@/lib/api/ordenesCompra';
import { EstadoOCBadge, fechaCorta, clp } from './componentes';

const inputCls = filtroInputCls;

export default function OrdenesCompraPage() {
    const [ordenes, setOrdenes] = useState<OrdenCompraListItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [exportando, setExportando] = useState(false);

    const [busqueda, setBusqueda] = useState('');
    const [filtroProveedor, setFiltroProveedor] = useState('');
    const [filtroLocal, setFiltroLocal] = useState('');
    const [filtroEstado, setFiltroEstado] = useState('');
    const [soloDiferencias, setSoloDiferencias] = useState(false);
    const [fechaDesde, setFechaDesde] = useState('');
    const [fechaHasta, setFechaHasta] = useState('');

    useEffect(() => {
        getOrdenesCompra()
            .then(setOrdenes)
            .catch(e => setError(e.message))
            .finally(() => setLoading(false));
    }, []);

    const proveedores = useMemo(() => {
        const m = new Map<number, string>();
        ordenes.forEach(o => m.set(o.proveedor_id, o.proveedor_nombre || `#${o.proveedor_id}`));
        return Array.from(m.entries()).sort((a, b) => a[1].localeCompare(b[1]));
    }, [ordenes]);
    const locales = useMemo(() => {
        const m = new Map<number, string>();
        ordenes.forEach(o => m.set(o.local_id, o.local_nombre || `#${o.local_id}`));
        return Array.from(m.entries()).sort((a, b) => a[1].localeCompare(b[1]));
    }, [ordenes]);

    const hayFiltros = !!(busqueda || filtroProveedor || filtroLocal || filtroEstado || soloDiferencias || fechaDesde || fechaHasta);
    const limpiar = () => {
        setBusqueda(''); setFiltroProveedor(''); setFiltroLocal(''); setFiltroEstado('');
        setSoloDiferencias(false); setFechaDesde(''); setFechaHasta('');
    };

    const filtradas = useMemo(() => {
        const q = busqueda.trim().toLowerCase();
        return ordenes.filter(o => {
            const fecha = (o.created_at || '').slice(0, 10);
            if (filtroProveedor && String(o.proveedor_id) !== filtroProveedor) return false;
            if (filtroLocal && String(o.local_id) !== filtroLocal) return false;
            if (filtroEstado && o.estado !== filtroEstado) return false;
            if (soloDiferencias && !o.con_diferencias) return false;
            if (fechaDesde && fecha < fechaDesde) return false;
            if (fechaHasta && fecha > fechaHasta) return false;
            if (q && ![o.codigo, o.proveedor_nombre, o.local_nombre].filter(Boolean).join(' ').toLowerCase().includes(q)) return false;
            return true;
        });
    }, [ordenes, busqueda, filtroProveedor, filtroLocal, filtroEstado, soloDiferencias, fechaDesde, fechaHasta]);

    const exportar = async () => {
        setExportando(true);
        try {
            await descargarOrdenesCompraExcel(filtradas.map(o => o.id));
        } catch (e: any) {
            alert(e.message || 'Error al exportar');
        } finally {
            setExportando(false);
        }
    };

    if (loading) return <div className="p-8 text-gray-300">Cargando órdenes de compra...</div>;
    if (error) return <div className="p-8 text-red-400">{error}</div>;

    const diferencias = (o: OrdenCompraListItem) => o.con_diferencias
        ? <span className="text-xs font-semibold text-amber-300" title="Hubo faltantes, sobrantes, rechazos o productos no pedidos">⚠ Diferencias</span>
        : null;

    const columnas: Columna<OrdenCompraListItem>[] = [
        { header: 'N°', className: 'w-[11%]', cell: o => <Link href={`/admin/compras/ordenes/${o.id}`} className="text-primary font-semibold hover:underline">{o.codigo}</Link> },
        { header: 'Creada', className: 'w-[10%]', cell: o => <span className="text-gray-300">{fechaCorta(o.created_at)}</span> },
        { header: 'Proveedor', className: 'w-[22%]', cell: o => <span className="text-white font-medium" title={o.proveedor_nombre || ''}>{o.proveedor_nombre}</span> },
        { header: 'Entregar en', className: 'w-[13%]', cell: o => <span className="text-gray-300">{o.local_nombre}</span> },
        { header: 'Entrega esperada', className: 'w-[12%]', cell: o => <span className="text-gray-300">{fechaCorta(o.fecha_entrega_esperada)}</span> },
        { header: 'Neto', className: 'w-[11%] text-right', sinTruncar: true, cell: o => <span className="text-white font-mono">{clp(o.monto_total)}</span> },
        { header: 'Estado', className: 'w-[21%] text-center', sinTruncar: true, cell: o => (
            <div className="flex flex-col items-center gap-1">
                <EstadoOCBadge estado={o.estado} />
                {diferencias(o)}
                {(o.estado === 'EMITIDA' || o.estado === 'RECIBIDA_PARCIAL') && (
                    <Link href={`/admin/compras/recepcion/${o.id}`} className="text-xs text-primary hover:underline">Recibir →</Link>
                )}
            </div>
        ) },
    ];

    return (
        <div>
            <PageHeader
                title="Órdenes de compra"
                actions={
                    <>
                        <button
                            onClick={exportar}
                            disabled={exportando || filtradas.length === 0}
                            className="bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-semibold px-6 py-2 rounded-lg transition-colors"
                        >
                            {exportando ? 'Exportando...' : 'Exportar a Excel'}
                        </button>
                        <Link href="/admin/compras" className="bg-slate-700 hover:bg-slate-600 text-white font-semibold px-6 py-2 rounded-lg transition-colors text-center">
                            Compras
                        </Link>
                        <Link href="/admin/compras/ordenes/nueva" className="bg-primary hover:bg-primary-dark text-slate-900 font-semibold px-6 py-2 rounded-lg transition-colors text-center">
                            + Nueva orden de compra
                        </Link>
                    </>
                }
                filtros={
                    <>
                        <input type="text" placeholder="Buscar por N°, proveedor o local..." className={`${inputCls} w-full sm:w-72`}
                            value={busqueda} onChange={e => setBusqueda(e.target.value)} />
                        <select className={inputCls} value={filtroProveedor} onChange={e => setFiltroProveedor(e.target.value)}>
                            <option value="">Todos los proveedores</option>
                            {proveedores.map(([id, n]) => <option key={id} value={id}>{n}</option>)}
                        </select>
                        <select className={inputCls} value={filtroLocal} onChange={e => setFiltroLocal(e.target.value)}>
                            <option value="">Todos los locales</option>
                            {locales.map(([id, n]) => <option key={id} value={id}>{n}</option>)}
                        </select>
                        <select className={inputCls} value={filtroEstado} onChange={e => setFiltroEstado(e.target.value)}>
                            <option value="">Todos los estados</option>
                            {(Object.keys(ETIQUETA_ESTADO_OC) as EstadoOC[]).map(e => <option key={e} value={e}>{ETIQUETA_ESTADO_OC[e]}</option>)}
                        </select>
                        <label className="flex items-center gap-2 text-sm text-gray-300">
                            <input type="checkbox" checked={soloDiferencias} onChange={e => setSoloDiferencias(e.target.checked)} />
                            Solo con diferencias
                        </label>
                        <label className="flex items-center gap-2 text-sm text-gray-400">
                            Desde
                            <input type="date" className={`${inputCls} flex-1`} value={fechaDesde} onChange={e => setFechaDesde(e.target.value)} />
                        </label>
                        <label className="flex items-center gap-2 text-sm text-gray-400">
                            Hasta
                            <input type="date" className={`${inputCls} flex-1`} value={fechaHasta} onChange={e => setFechaHasta(e.target.value)} />
                        </label>
                        {hayFiltros && (
                            <button onClick={limpiar} className="text-sm text-gray-300 hover:text-white underline">Limpiar filtros</button>
                        )}
                    </>
                }
            />

            <div className="mb-3 text-sm text-gray-400">{filtradas.length} de {ordenes.length} órdenes</div>

            <DataList
                items={filtradas}
                getKey={o => o.id}
                columns={columnas}
                empty={hayFiltros ? 'No hay órdenes que coincidan con los filtros.' : 'Aún no hay órdenes de compra.'}
                card={o => (
                    <Link href={`/admin/compras/ordenes/${o.id}`} className="block space-y-1">
                        <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                                <div className="text-primary font-semibold">{o.codigo}</div>
                                <div className="text-white font-medium break-words">{o.proveedor_nombre}</div>
                                <div className="text-xs text-gray-400">
                                    {fechaCorta(o.created_at)} · {o.local_nombre}
                                    {o.fecha_entrega_esperada && ` · entrega ${fechaCorta(o.fecha_entrega_esperada)}`}
                                </div>
                            </div>
                            <div className="text-right shrink-0 space-y-1">
                                <div className="text-lg font-bold text-white font-mono">{clp(o.monto_total)}</div>
                                <EstadoOCBadge estado={o.estado} />
                                <div>{diferencias(o)}</div>
                            </div>
                        </div>
                    </Link>
                )}
            />
        </div>
    );
}
