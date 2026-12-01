'use client';
// Pestaña "Compras por pagar" de /admin/facturas (change add-cuentas-por-pagar-compras).
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import DataList, { Columna } from '@/components/ui/DataList';
import {
  getComprasPorPagar,
  getProveedores,
  CompraPorPagar,
  ComprasPorPagarResponse,
  EstadoPagoCompra,
  Proveedor,
} from '@/lib/api/compras';
import { EstadoPagoBadge } from '@/components/compras/BloquePagoCompra';
import RegistrarPagoModal from '@/components/compras/RegistrarPagoModal';

const pesos = (n: number) => `$${Math.round(n).toLocaleString('es-CL')}`;
const fechaCL = (iso?: string | null) => (iso ? new Date(`${iso.slice(0, 10)}T12:00:00`).toLocaleDateString('es-CL') : '-');

const FILTROS_ESTADO: { value: '' | EstadoPagoCompra; label: string }[] = [
  { value: '', label: 'Con saldo pendiente' },
  { value: 'VENCIDA', label: 'Vencidas' },
  { value: 'PENDIENTE', label: 'Pendientes' },
  { value: 'PARCIAL', label: 'Pago parcial' },
  { value: 'PAGADA', label: 'Pagadas' },
  { value: 'PAGADA_HISTORICA', label: 'Pagadas (históricas)' },
];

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
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pagando, setPagando] = useState<CompraPorPagar | null>(null);

  const cargar = useCallback(async () => {
    setCargando(true);
    setError(null);
    try {
      setData(await getComprasPorPagar({
        proveedor_id: proveedorId || undefined,
        estado: estado || undefined,
        incluir_pagadas: incluirPagadas,
      }));
    } catch (err: any) {
      setError(err.message || 'Error al cargar');
    } finally {
      setCargando(false);
    }
  }, [proveedorId, estado, incluirPagadas]);

  useEffect(() => { cargar(); }, [cargar]);
  useEffect(() => { getProveedores().then(setProveedores).catch(() => {}); }, []);

  const doc = (c: CompraPorPagar) => `${c.tipo_documento_codigo === 'ND' ? 'ND' : 'Factura'} ${c.numero_documento || 's/n'}`;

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
    { header: 'Total', className: 'w-[10%] text-right', cell: c => <span className="font-mono text-gray-300">{pesos(c.total_documento)}</span> },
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
      {acciones(c)}
    </div>
  );

  const t = data?.totales;
  const select = 'bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-white text-sm';

  return (
    <div className="md:p-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold text-white">Facturas de compra por pagar</h1>
          <p className="text-slate-400 text-sm mt-1">Deuda con proveedores por facturas y notas de débito</p>
        </div>
        <button onClick={cargar} className="bg-slate-700 hover:bg-slate-600 text-white px-4 py-2 rounded-lg text-sm transition-colors">Actualizar</button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3" data-testid="totales-por-pagar">
        <div className="bg-slate-800 rounded-lg p-3"><p className="text-xs text-slate-400">Total adeudado</p><p className="text-xl font-bold text-white">{t ? pesos(t.adeudado) : '-'}</p></div>
        <div className="bg-slate-800 rounded-lg p-3 border border-red-500/30"><p className="text-xs text-slate-400">Vencido</p><p className="text-xl font-bold text-red-300">{t ? pesos(t.vencido) : '-'}</p></div>
        <div className="bg-slate-800 rounded-lg p-3 border border-amber-500/30"><p className="text-xs text-slate-400">Vence en 7 días</p><p className="text-xl font-bold text-amber-300">{t ? pesos(t.por_vencer_7d) : '-'}</p></div>
        <div className="bg-slate-800 rounded-lg p-3"><p className="text-xs text-slate-400">Facturas</p><p className="text-xl font-bold text-white">{t?.cantidad ?? '-'}</p></div>
      </div>

      <div className="flex flex-col sm:flex-row flex-wrap gap-3">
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
      </div>

      {error && <div className="rounded border border-red-500 bg-red-900/20 px-3 py-2 text-sm text-red-200">{error}</div>}

      <DataList
        items={data?.items ?? []}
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
