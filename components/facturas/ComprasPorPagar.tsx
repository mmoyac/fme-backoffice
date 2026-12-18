'use client';
// Pestaña "Compras por pagar" de /admin/facturas (change add-cuentas-por-pagar-compras).
import { useCallback, useEffect, useMemo, useState } from 'react';
import { getLocales, Local } from '@/lib/api/locales';
import { filtroInputCls, filtroFilaCls, limpiarFiltrosCls } from '@/components/ui/filtros';
import Link from 'next/link';
import DataList, { Columna } from '@/components/ui/DataList';
import {
  getComprasPorPagar,
  descargarComprasPorPagarExcel,
  getProveedores,
  CompraPorPagar,
  ComprasPorPagarResponse,
  EstadoPagoCompra,
  Proveedor,
} from '@/lib/api/compras';
import { EstadoPagoBadge } from '@/components/compras/BloquePagoCompra';
import RegistrarPagoModal from '@/components/compras/RegistrarPagoModal';

import { fechaCompraCL, fechaCompraISO } from '@/lib/fechaCompra';
const pesos = (n: number) => `$${Math.round(n).toLocaleString('es-CL')}`;
const fechaCL = fechaCompraCL;

const FILTROS_ESTADO: { value: '' | EstadoPagoCompra; label: string }[] = [
  { value: '', label: 'Con saldo pendiente' },
  { value: 'VENCIDA', label: 'Vencidas' },
  { value: 'PENDIENTE', label: 'Pendientes' },
  { value: 'PARCIAL', label: 'Pago parcial' },
  { value: 'PAGADA', label: 'Pagadas' },
  { value: 'PAGADA_HISTORICA', label: 'Pagadas (históricas)' },
];

type PlazoVencimiento = '' | 'HOY' | '7' | '30' | 'SIN_FECHA';
const FILTROS_PLAZO: { value: PlazoVencimiento; label: string }[] = [
  { value: '', label: 'Cualquier vencimiento' },
  { value: 'HOY', label: 'Vence hoy' },
  { value: '7', label: 'Vence en 7 días o menos' },
  { value: '30', label: 'Vence en 30 días o menos' },
  { value: 'SIN_FECHA', label: 'Sin fecha de vencimiento' },
];

function cumplePlazo(c: CompraPorPagar, plazo: PlazoVencimiento) {
  if (!plazo) return true;
  if (plazo === 'SIN_FECHA') return !c.fecha_vencimiento;
  if (c.dias_para_vencer == null || c.dias_para_vencer < 0) return false; // las vencidas se filtran por Estado
  if (plazo === 'HOY') return c.dias_para_vencer === 0;
  return c.dias_para_vencer <= Number(plazo);
}

function venceTexto(c: CompraPorPagar) {
  if (c.saldo <= 0 || c.dias_para_vencer == null) return null;
  if (c.dias_para_vencer < 0) return <span className="text-red-300">hace {-c.dias_para_vencer} d</span>;
  if (c.dias_para_vencer === 0) return <span className="text-amber-300">hoy</span>;
  return <span className={c.dias_para_vencer <= 7 ? 'text-amber-300' : 'text-gray-400'}>en {c.dias_para_vencer} d</span>;
}

export default function ComprasPorPagar() {
  const [data, setData] = useState<ComprasPorPagarResponse | null>(null);
  const [proveedores, setProveedores] = useState<Proveedor[]>([]);
  const [proveedorId, setProveedorId] = useState<number>(0);
  const [estado, setEstado] = useState<'' | EstadoPagoCompra>('');
  const [incluirPagadas, setIncluirPagadas] = useState(false);
  const [conNCPendiente, setConNCPendiente] = useState(false);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pagando, setPagando] = useState<CompraPorPagar | null>(null);
  const [locales, setLocales] = useState<Local[]>([]);
  const [exportando, setExportando] = useState(false);

  // Filtros en cliente (sobre lo que devuelve el backend con proveedor/estado)
  const [busqueda, setBusqueda] = useState('');
  const [localId, setLocalId] = useState('');
  const [tipoDoc, setTipoDoc] = useState('');
  const [plazo, setPlazo] = useState<PlazoVencimiento>('');
  const [fechaDesde, setFechaDesde] = useState('');
  const [fechaHasta, setFechaHasta] = useState('');

  const hayFiltros = !!(busqueda || proveedorId || estado || incluirPagadas || conNCPendiente || localId || tipoDoc || plazo || fechaDesde || fechaHasta);
  const limpiarFiltros = () => {
    setBusqueda(''); setProveedorId(0); setEstado(''); setIncluirPagadas(false); setConNCPendiente(false);
    setLocalId(''); setTipoDoc(''); setPlazo(''); setFechaDesde(''); setFechaHasta('');
  };

  const cargar = useCallback(async () => {
    setCargando(true);
    setError(null);
    try {
      setData(await getComprasPorPagar({
        proveedor_id: proveedorId || undefined,
        estado: estado || undefined,
        incluir_pagadas: incluirPagadas,
        con_nc_pendiente: conNCPendiente,
      }));
    } catch (err: any) {
      setError(err.message || 'Error al cargar');
    } finally {
      setCargando(false);
    }
  }, [proveedorId, estado, incluirPagadas, conNCPendiente]);

  useEffect(() => { cargar(); }, [cargar]);
  useEffect(() => {
    getProveedores().then(setProveedores).catch(() => {});
    getLocales().then(setLocales).catch(() => {});
  }, []);

  const doc = (c: CompraPorPagar) => `${c.tipo_documento_codigo === 'ND' ? 'ND' : 'Factura'} ${c.numero_documento || 's/n'}`;

  const todas = data?.items ?? [];
  const filtradas = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return todas.filter(c => {
      const fecha = fechaCompraISO(c.fecha_compra);
      if (localId && String(c.local_id) !== localId) return false;
      if (tipoDoc && (c.tipo_documento_codigo === 'ND' ? 'ND' : 'FAC') !== tipoDoc) return false;
      if (!cumplePlazo(c, plazo)) return false;
      if (fechaDesde && fecha < fechaDesde) return false;
      if (fechaHasta && fecha > fechaHasta) return false;
      if (q) {
        const texto = [`#${c.id}`, c.proveedor_nombre, c.numero_documento].filter(Boolean).join(' ').toLowerCase();
        if (!texto.includes(q)) return false;
      }
      return true;
    });
  }, [todas, busqueda, localId, tipoDoc, plazo, fechaDesde, fechaHasta]);
  const saldoFiltrado = filtradas.reduce((s, c) => s + (c.saldo || 0), 0);

  const exportar = async () => {
    try {
      setExportando(true);
      await descargarComprasPorPagarExcel(filtradas.map(c => c.id));
    } catch (err: any) {
      alert(err.message || 'Error al exportar');
    } finally {
      setExportando(false);
    }
  };

  const acciones = (c: CompraPorPagar) => (
    <div className="flex justify-end gap-2" onClick={e => e.stopPropagation()}>
      {c.saldo > 0 && c.estado_pago !== 'PAGADA_HISTORICA' && (
        <button type="button" onClick={() => setPagando(c)} className="px-2 py-1 rounded bg-teal-600 hover:bg-teal-700 text-white text-xs">Pagar</button>
      )}
      <Link href={`/admin/compras/${c.id}/detalle`} className="px-2 py-1 rounded bg-slate-700 hover:bg-slate-600 text-gray-200 text-xs">Ver</Link>
    </div>
  );

  const columnas: Columna<CompraPorPagar>[] = [
    { header: 'Proveedor', className: 'w-[20%]', cell: c => <span className="text-white" title={c.proveedor_nombre || ''}>{c.proveedor_nombre || '-'}</span> },
    { header: 'Documento', className: 'w-[13%]', cell: c => <span className="text-gray-300">{doc(c)}</span> },
    { header: 'Fecha', className: 'w-[9%]', cell: c => <span className="text-gray-300">{fechaCL(c.fecha_compra)}</span> },
    { header: 'Vence', className: 'w-[12%]', sinTruncar: true, cell: c => (
      <span className={c.estado_pago === 'VENCIDA' ? 'text-red-300 font-semibold' : 'text-gray-300'}>
        {fechaCL(c.fecha_vencimiento)} <span className="text-xs">{venceTexto(c)}</span>
      </span>
    ) },
    { header: 'Total', className: 'w-[10%] text-right', sinTruncar: true, cell: c => (
      <span className="font-mono text-gray-300">
        {pesos(c.total_documento)}
        {!!c.total_nc && <span className="block text-xs text-emerald-300" title="Notas de crédito registradas">− NC {pesos(c.total_nc)}</span>}
        {!!c.nc_pendientes && <span className="block text-xs text-amber-300" title="Nota de crédito pendiente de recibir (monto esperado)">NC pend. {pesos(c.monto_nc_pendiente ?? 0)}</span>}
      </span>
    ) },
    { header: 'Pagado', className: 'w-[9%] text-right', cell: c => <span className="font-mono text-gray-400">{pesos(c.monto_pagado)}</span> },
    { header: 'Saldo', className: 'w-[10%] text-right', cell: c => <span className="font-mono font-semibold text-amber-300">{pesos(c.saldo)}</span> },
    { header: 'Estado', className: 'w-[9%]', sinTruncar: true, cell: c => <EstadoPagoBadge estado={c.estado_pago} /> },
    { header: '', className: 'w-[8%] text-right', sinTruncar: true, cell: acciones },
  ];

  const card = (c: CompraPorPagar) => (
    <div className="space-y-1.5">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-white font-medium break-words">{c.proveedor_nombre || '-'}</p>
          <p className="text-xs text-gray-400">{doc(c)} · {fechaCL(c.fecha_compra)}</p>
        </div>
        <EstadoPagoBadge estado={c.estado_pago} />
      </div>
      <div className="flex flex-wrap justify-between gap-x-3 text-sm">
        <span className="text-gray-400">Vence {fechaCL(c.fecha_vencimiento)} <span className="text-xs">{venceTexto(c)}</span></span>
        <span className="text-gray-400">Saldo <span className="font-mono font-semibold text-amber-300">{pesos(c.saldo)}</span> / {pesos(c.total_documento)}</span>
      </div>
      {(!!c.total_nc || !!c.nc_pendientes || !!c.saldo_a_favor) && (
        <div className="flex flex-wrap gap-x-3 text-xs">
          {!!c.total_nc && <span className="text-emerald-300">NC registradas {pesos(c.total_nc)}</span>}
          {!!c.nc_pendientes && <span className="text-amber-300">NC pendiente {pesos(c.monto_nc_pendiente ?? 0)}</span>}
          {!!c.saldo_a_favor && <span className="text-sky-300">A favor {pesos(c.saldo_a_favor)}</span>}
        </div>
      )}
      {acciones(c)}
    </div>
  );

  const t = data?.totales;
  const select = filtroInputCls;

  return (
    <div className="md:p-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold text-white">Facturas de compra por pagar</h1>
          <p className="text-slate-400 text-sm mt-1">Deuda con proveedores por facturas y notas de débito</p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={exportar}
            disabled={exportando || filtradas.length === 0}
            className="bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white px-4 py-2 rounded-lg text-sm transition-colors"
          >
            {exportando ? 'Exportando...' : 'Exportar a Excel'}
          </button>
          <button onClick={cargar} className="bg-slate-700 hover:bg-slate-600 text-white px-4 py-2 rounded-lg text-sm transition-colors">Actualizar</button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3" data-testid="totales-por-pagar">
        <div className="bg-slate-800 rounded-lg p-3"><p className="text-xs text-slate-400">Total adeudado</p><p className="text-xl font-bold text-white">{t ? pesos(t.adeudado) : '-'}</p></div>
        <div className="bg-slate-800 rounded-lg p-3 border border-red-500/30"><p className="text-xs text-slate-400">Vencido</p><p className="text-xl font-bold text-red-300">{t ? pesos(t.vencido) : '-'}</p></div>
        <div className="bg-slate-800 rounded-lg p-3 border border-amber-500/30"><p className="text-xs text-slate-400">Vence en 7 días</p><p className="text-xl font-bold text-amber-300">{t ? pesos(t.por_vencer_7d) : '-'}</p></div>
        <div className="bg-slate-800 rounded-lg p-3"><p className="text-xs text-slate-400">Facturas</p><p className="text-xl font-bold text-white">{t?.cantidad ?? '-'}</p></div>
      </div>

      <div className={filtroFilaCls}>
        <input
          type="text"
          placeholder="Buscar por N°, proveedor o documento..."
          className={`${filtroInputCls} w-full sm:w-72`}
          value={busqueda}
          onChange={e => setBusqueda(e.target.value)}
        />
        <select aria-label="Proveedor" className={select} value={proveedorId} onChange={e => setProveedorId(Number(e.target.value))}>
          <option value={0}>Todos los proveedores</option>
          {proveedores.map(p => <option key={p.id} value={p.id}>{p.nombre}</option>)}
        </select>
        <select aria-label="Estado de pago" className={select} value={estado} onChange={e => setEstado(e.target.value as '' | EstadoPagoCompra)}>
          {FILTROS_ESTADO.map(f => <option key={f.value} value={f.value}>{f.label}</option>)}
        </select>
        {estado === '' && (
          <label className="flex items-center gap-2 text-sm text-gray-300">
            <input type="checkbox" checked={incluirPagadas} onChange={e => setIncluirPagadas(e.target.checked)} />
            Incluir pagadas
          </label>
        )}
        <label className="flex items-center gap-2 text-sm text-gray-300" title="Facturas que esperan una nota de crédito del proveedor (rechazos o devoluciones)">
          <input type="checkbox" checked={conNCPendiente} onChange={e => setConNCPendiente(e.target.checked)} />
          Con NC pendiente
        </label>
        <select aria-label="Local" className={select} value={localId} onChange={e => setLocalId(e.target.value)}>
          <option value="">Todos los locales</option>
          {locales.filter(l => l.activo !== false).map(l => <option key={l.id} value={l.id}>{l.nombre}</option>)}
        </select>
        <select aria-label="Tipo de documento" className={select} value={tipoDoc} onChange={e => setTipoDoc(e.target.value)}>
          <option value="">Facturas y notas de débito</option>
          <option value="FAC">Solo facturas</option>
          <option value="ND">Solo notas de débito</option>
        </select>
        <select aria-label="Vencimiento" className={select} value={plazo} onChange={e => setPlazo(e.target.value as PlazoVencimiento)}>
          {FILTROS_PLAZO.map(f => <option key={f.value} value={f.value}>{f.label}</option>)}
        </select>
        <label className="flex items-center gap-2 text-sm text-gray-400">
          Compra desde
          <input type="date" className={`${filtroInputCls} flex-1`} value={fechaDesde} onChange={e => setFechaDesde(e.target.value)} />
        </label>
        <label className="flex items-center gap-2 text-sm text-gray-400">
          Hasta
          <input type="date" className={`${filtroInputCls} flex-1`} value={fechaHasta} onChange={e => setFechaHasta(e.target.value)} />
        </label>
        {hayFiltros && (
          <button type="button" onClick={limpiarFiltros} className={limpiarFiltrosCls}>
            Limpiar filtros
          </button>
        )}
      </div>

      <div className="text-sm text-gray-400 -mt-3">
        {filtradas.length} de {todas.length} documentos · Saldo: <span className="text-amber-300 font-mono">{pesos(saldoFiltrado)}</span>
      </div>

      {error && <div className="rounded border border-red-500 bg-red-900/20 px-3 py-2 text-sm text-red-200">{error}</div>}

      <DataList
        items={filtradas}
        columns={columnas}
        card={card}
        getKey={c => c.id}
        loading={cargando}
        itemClassName={c => (c.estado_pago === 'VENCIDA' ? 'bg-red-900/10' : '')}
        empty={<p className="text-center text-gray-500 py-8">No hay facturas de compra por pagar con estos filtros.</p>}
      />

      {pagando && (
        <RegistrarPagoModal
          compraId={pagando.id}
          descripcion={`${pagando.proveedor_nombre || ''} · ${doc(pagando)}`}
          saldo={pagando.saldo}
          onCerrar={() => setPagando(null)}
          onRegistrado={() => { setPagando(null); cargar(); }}
        />
      )}
    </div>
  );
}
