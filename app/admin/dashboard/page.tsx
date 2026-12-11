'use client';

import { useRouter } from 'next/navigation';
import { useState, useEffect } from 'react';
import { getEstadisticasDashboard, getMetricasCaja, getPorEntregar, PorEntregar, getKpisClientes, KpisClientes } from '@/lib/api/dashboard';
import { listarFacturas } from '@/lib/api/facturas';
import { listarHojasRuta } from '@/lib/api/hojas_ruta';
import { getSolicitudes } from '@/lib/api/solicitudes';
import { getProductos } from '@/lib/api/productos';
import { getEstadosEnrolamiento } from '@/lib/api/recepcion';
import { getResumenCobranza, type ResumenCobranza } from '@/lib/api/cobranza';

export default function DashboardPage() {
  const router = useRouter();
  const [ventas, setVentas] = useState<any>(null);
  const [cajas, setCajas] = useState<any>(null);
  const [facturacionData, setFacturacionData] = useState<any>(null);
  const [rutasData, setRutasData] = useState<any>(null);
  const [solicitudesData, setSolicitudesData] = useState<any>(null);
  const [stockData, setStockData] = useState<any>(null);
  const [porEntregar, setPorEntregar] = useState<PorEntregar | null>(null);
  const [cobranza, setCobranza] = useState<ResumenCobranza | null>(null);
  const [kpisClientes, setKpisClientes] = useState<KpisClientes | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    cargarResumenes();
  }, []);

  const cargarResumenes = async () => {
    try {
      setLoading(true);
      getPorEntregar().then(setPorEntregar).catch(() => null);
      getResumenCobranza().then(setCobranza).catch(() => null);
      getKpisClientes(30).then(setKpisClientes).catch(() => null);
      const [ventasData, cajasData, facturasArr, hojasArr, solicitudesArr, productosArr, estadosArr] = await Promise.all([
        getEstadisticasDashboard().catch(() => null),
        getMetricasCaja().catch(() => null),
        listarFacturas().catch(() => [] as any[]),
        listarHojasRuta().catch(() => [] as any[]),
        getSolicitudes().catch(() => [] as any[]),
        getProductos().catch(() => [] as any[]),
        getEstadosEnrolamiento().catch(() => [] as any[]),
      ]);
      setVentas(ventasData);
      setCajas(cajasData);

      // Métricas de solicitudes
      const estadosMap: Record<number, any> = {};
      (estadosArr as any[]).forEach((e: any) => { estadosMap[e.id] = e; });
      const solPendientes = (solicitudesArr as any[]).filter((s: any) => estadosMap[s.estado_id]?.codigo === 'PENDIENTE').length;
      const solEnProceso = (solicitudesArr as any[]).filter((s: any) => estadosMap[s.estado_id]?.codigo === 'EN_PROCESO').length;
      setSolicitudesData({
        pendientes: solPendientes,
        enProceso: solEnProceso,
        total: (solicitudesArr as any[]).length,
      });

      // Métricas de stock (basado en stock_actual total del producto)
      const prods = productosArr as any[];
      const stockCritico = prods.filter((p: any) => p.activo && (p.stock_minimo > 0 || p.stock_critico > 0) && p.stock_actual <= p.stock_critico).length;
      const stockMinimo = prods.filter((p: any) => p.activo && (p.stock_minimo > 0 || p.stock_critico > 0) && p.stock_actual > p.stock_critico && p.stock_actual <= p.stock_minimo).length;
      setStockData({ criticos: stockCritico, minimos: stockMinimo });
      // Cálculos rápidos de facturación
      const activas = facturasArr.filter((f: any) => f.estado !== 'CANCELADO' && (f.total ?? 0) > 0);
      setFacturacionData({
        totalFacturado: activas.reduce((s: number, f: any) => s + (f.total ?? 0), 0),
        porCobrar: activas.filter((f: any) => !f.pagado).reduce((s: number, f: any) => s + (f.total ?? 0), 0),
        cantPorCobrar: activas.filter((f: any) => !f.pagado).length,
        sinFolio: activas.filter((f: any) => !f.folio_sii).length,
      });
      // Métricas de rutas
      const hojas = hojasArr as any[];
      setRutasData({
        enRuta: hojas.filter((h: any) => h.estado === 'EN_RUTA').length,
        pendientes: hojas.filter((h: any) => h.estado === 'PENDIENTE').length,
        completadasHoy: hojas.filter((h: any) => {
          if (h.estado !== 'COMPLETADA' || !h.fecha_retorno) return false;
          return new Date(h.fecha_retorno).toDateString() === new Date().toDateString();
        }).length,
        pedidosPendientes: hojas
          .filter((h: any) => h.estado !== 'COMPLETADA')
          .reduce((s: number, h: any) => s + (h.total_pedidos - h.pedidos_entregados), 0),
      });
    } catch (err) {
      console.error('Error cargando resúmenes:', err);
    } finally {
      setLoading(false);
    }
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('es-CL', {
      style: 'currency',
      currency: 'CLP'
    }).format(amount);
  };

  type Metrica = { label: string; valor: string; icon: string; ruta?: string; alerta?: boolean };
  type Tablero = { id: string; titulo: string; descripcion: string; icono: string; ruta: string; color: string; metricas: Metrica[] };

  const tableros: Tablero[] = [
    {
      id: 'por_entregar',
      titulo: 'Por Entregar',
      descripcion: 'Pedidos confirmados que aún no se entregan, y pagos en línea que requieren confirmación',
      icono: '📦',
      ruta: '/admin/pedidos?estado=CONFIRMADO',
      color: 'from-teal-500 to-cyan-500',
      metricas: porEntregar ? [
        { label: 'Confirmados', valor: porEntregar.confirmados.cantidad.toString(), icon: '✅', ruta: '/admin/pedidos?estado=CONFIRMADO' },
        { label: 'En Preparación', valor: porEntregar.en_preparacion.cantidad.toString(), icon: '👨‍🍳', ruta: '/admin/pedidos?estado=EN_PREPARACION' },
        { label: 'En Ruta', valor: porEntregar.en_ruta.cantidad.toString(), icon: '🚚', ruta: '/admin/pedidos?estado=EN_RUTA' },
        { label: 'Pagados sin confirmar', valor: porEntregar.pagados_sin_confirmar.toString(), icon: '⚠️', ruta: '/admin/pedidos?estado=PENDIENTE&pagado=si', alerta: porEntregar.pagados_sin_confirmar > 0 },
      ] : []
    },
    {
      id: 'clientes',
      titulo: 'Clientes',
      descripcion: 'Últimos 30 días: quiénes compran, recurrencia y clientes que estamos perdiendo',
      icono: '👥',
      ruta: '/admin/dashboard/clientes',
      color: 'from-sky-500 to-indigo-500',
      metricas: kpisClientes ? [
        { label: 'Clientes activos', valor: kpisClientes.actual.clientes_activos.toString(), icon: '🧑‍🤝‍🧑' },
        { label: 'Nuevos', valor: kpisClientes.actual.clientes_nuevos.toString(), icon: '✨' },
        { label: 'Recurrencia', valor: `${kpisClientes.actual.tasa_recurrencia}%`, icon: '🔁' },
        { label: 'En riesgo', valor: kpisClientes.clientes_en_riesgo.toString(), icon: '⚠️', ruta: '/admin/dashboard/clientes#en-riesgo', alerta: kpisClientes.clientes_en_riesgo > 0 },
      ] : []
    },
    {
      id: 'ventas',
      titulo: 'Tablero de Ventas',
      descripcion: 'Análisis de ventas, pedidos, productos y clientes',
      icono: '📊',
      ruta: '/admin/dashboard/ventas',
      color: 'from-blue-500 to-cyan-500',
      metricas: ventas ? [
        { label: 'Ventas Hoy', valor: formatCurrency(ventas.ventas.hoy), icon: '💰' },
        { label: 'Ventas Mes', valor: formatCurrency(ventas.ventas.mes), icon: '📈' },
        { label: 'Pedidos Totales', valor: ventas.pedidos.total.toString(), icon: '📦' },
        { label: 'Por Cobrar', valor: formatCurrency(ventas.por_cobrar.monto), icon: '⏰', alerta: ventas.por_cobrar.monto > 0 }
      ] : []
    },
    {
      id: 'cajas',
      titulo: 'Tablero de Cajas',
      descripcion: 'Estado de cajas, turnos y operaciones de todos los locales',
      icono: '💰',
      ruta: '/admin/dashboard/cajas',
      color: 'from-green-500 to-emerald-500',
      metricas: cajas ? [
        { label: 'Turnos Abiertos', valor: cajas.turnos_abiertos.total.toString(), icon: '🔓' },
        { label: 'Vendedores Activos', valor: cajas.ventas_por_vendedor_hoy.total_vendedores_activos.toString(), icon: '👥' },
        { label: 'Diferencias Pendientes', valor: cajas.diferencias_cuadre_recientes.total_con_diferencia.toString(), icon: '⚠️', alerta: cajas.diferencias_cuadre_recientes.total_con_diferencia > 0 },
        { label: 'Operaciones (30d)', valor: cajas.resumen_operaciones_30d.total_operaciones.toString(), icon: '🔄' }
      ] : []
    },
    {
      id: 'rutas',
      titulo: 'Tablero de Rutas',
      descripcion: 'Hojas de ruta, despachos, vehículos y seguimiento de entregas',
      icono: '🚚',
      ruta: '/admin/despacho/tablero',
      color: 'from-purple-500 to-violet-500',
      metricas: rutasData ? [
        { label: 'En Ruta Ahora', valor: rutasData.enRuta.toString(), icon: '🚛' },
        { label: 'Pendientes de Salir', valor: rutasData.pendientes.toString(), icon: '⏳', alerta: rutasData.pendientes > 0 },
        { label: 'Completadas Hoy', valor: rutasData.completadasHoy.toString(), icon: '✅' },
        { label: 'Pedidos por Entregar', valor: rutasData.pedidosPendientes.toString(), icon: '📦' },
      ] : []
    },
    {
      id: 'cobranza',
      titulo: 'Cobranza',
      descripcion: 'Cheques y transferencias pendientes de cobro (mismos datos que el módulo Cobranza)',
      icono: '💳',
      ruta: '/admin/cobranza',
      color: 'from-amber-500 to-orange-500',
      metricas: cobranza ? [
        { label: 'Total por cobrar', valor: formatCurrency(cobranza.total_por_cobrar), icon: '💰', ruta: '/admin/cobranza' },
        { label: 'Vencido', valor: formatCurrency(cobranza.total_vencido), icon: '🔴', ruta: '/admin/cobranza', alerta: cobranza.total_vencido > 0 },
        { label: `Cheques (${cobranza.cheques.cantidad_pedidos} pedidos)`, valor: formatCurrency(cobranza.cheques.monto_pendiente), icon: '📝', ruta: '/admin/cobranza?tipo=CHEQUE' },
        { label: `Transferencias (${cobranza.transferencias.cantidad_cobros + cobranza.transferencias.cantidad_vencidos})`, valor: formatCurrency(cobranza.transferencias.monto_pendiente + cobranza.transferencias.monto_vencido), icon: '🏦', ruta: '/admin/cobranza?tipo=TRANSFERENCIA' },
      ] : []
    },
    {
      id: 'facturacion',
      titulo: 'Tablero de Facturación',
      descripcion: 'Ventas por cobrar, compras por pagar, estado SII y clientes deudores',
      icono: '🧾',
      ruta: '/admin/dashboard/facturacion',
      color: 'from-orange-500 to-yellow-500',
      metricas: facturacionData ? [
        { label: 'Total facturado', valor: `$${Math.round(facturacionData.totalFacturado).toLocaleString('es-CL')}`, icon: '💵' },
        { label: 'Por cobrar', valor: `$${Math.round(facturacionData.porCobrar).toLocaleString('es-CL')}`, icon: '⏳' },
        { label: 'Facturas pendientes', valor: facturacionData.cantPorCobrar.toString(), icon: '📋' },
        { label: 'Sin folio SII', valor: facturacionData.sinFolio.toString(), icon: '⚠️', alerta: facturacionData.sinFolio > 0 },
      ] : []
    },
    {
      id: 'solicitudes',
      titulo: 'Tablero de Solicitudes',
      descripcion: 'Solicitudes de transferencia de productos entre locales',
      icono: '🔁',
      ruta: '/admin/dashboard/solicitudes',
      color: 'from-indigo-500 to-purple-500',
      metricas: solicitudesData ? [
        { label: 'Pendientes', valor: solicitudesData.pendientes.toString(), icon: '⏳', alerta: solicitudesData.pendientes > 0 },
        { label: 'En Proceso', valor: solicitudesData.enProceso.toString(), icon: '🔄' },
        { label: 'Total activas', valor: (solicitudesData.pendientes + solicitudesData.enProceso).toString(), icon: '📋' },
        { label: 'Total registradas', valor: solicitudesData.total.toString(), icon: '📄' },
      ] : []
    },
    {
      id: 'stock',
      titulo: 'Alertas de Stock',
      descripcion: 'Productos bajo niveles minimos y criticos en todos los locales',
      icono: '⚠️',
      ruta: '/admin/dashboard/stock-alertas',
      color: 'from-red-500 to-orange-500',
      metricas: stockData ? [
        { label: 'Nivel critico', valor: stockData.criticos.toString(), icon: '🔴', alerta: stockData.criticos > 0 },
        { label: 'Nivel minimo', valor: stockData.minimos.toString(), icon: '🟡', alerta: stockData.minimos > 0 },
        { label: 'Total con alerta', valor: (stockData.criticos + stockData.minimos).toString(), icon: '⚠️', alerta: stockData.criticos + stockData.minimos > 0 },
        { label: 'Estado', valor: stockData.criticos === 0 ? 'Sin criticos' : 'Requiere atencion', icon: '📊', alerta: stockData.criticos > 0 },
      ] : []
    },
  ];

  return (
    <div className="min-h-screen bg-slate-900 text-white p-6">
      <div className="max-w-7xl mx-auto">
        <div className="mb-8">
          <h1 className="text-4xl font-bold text-transparent bg-gradient-to-r from-teal-300 to-cyan-300 bg-clip-text mb-2">
            Dashboard Principal
          </h1>
          <p className="text-slate-400 text-lg">
            Selecciona el tablero que deseas consultar
          </p>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {[1, 2, 3].map((i) => (
              <div key={i} className="bg-slate-800 rounded-xl p-8 animate-pulse">
                <div className="h-6 bg-slate-700 rounded mb-4"></div>
                <div className="h-4 bg-slate-700 rounded mb-6 w-3/4"></div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="h-16 bg-slate-700 rounded"></div>
                  <div className="h-16 bg-slate-700 rounded"></div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {tableros.map((tablero) => (
              <div
                key={tablero.id}
                onClick={() => router.push(tablero.ruta)}
                className="bg-slate-800 rounded-xl p-8 cursor-pointer transform transition-all duration-200 hover:scale-105 hover:bg-slate-750 group"
              >
                {/* Header */}
                <div className="flex items-center justify-between mb-6">
                  <div className="flex items-center space-x-4">
                    <div className={`text-4xl p-3 rounded-lg bg-gradient-to-r ${tablero.color} bg-opacity-20`}>
                      {tablero.icono}
                    </div>
                    <div>
                      <h2 className="text-2xl font-bold text-white group-hover:text-transparent group-hover:bg-gradient-to-r group-hover:from-teal-300 group-hover:to-cyan-300 group-hover:bg-clip-text transition-all">
                        {tablero.titulo}
                      </h2>
                      <p className="text-slate-400">
                        {tablero.descripcion}
                      </p>
                    </div>
                  </div>
                  <div className="text-slate-400 group-hover:text-teal-400 transition-colors">
                    →
                  </div>
                </div>

                {/* Métricas Rápidas */}
                {tablero.metricas.length > 0 ? (
                  <div className="grid grid-cols-2 gap-4">
                    {tablero.metricas.slice(0, 4).map((metrica, idx) => (
                      <div
                        key={idx}
                        onClick={metrica.ruta ? (e) => { e.stopPropagation(); router.push(metrica.ruta!); } : undefined}
                        className={`rounded-lg p-4 ${metrica.alerta ? 'bg-amber-900/50 ring-1 ring-amber-500' : 'bg-slate-700'} ${metrica.ruta ? 'hover:bg-slate-600' : ''}`}
                      >
                        <div className="flex items-center space-x-2 mb-2">
                          <span className="text-lg">{metrica.icon}</span>
                          <span className="text-slate-300 text-sm">{metrica.label}</span>
                        </div>
                        <div className="text-white font-bold text-lg">
                          {metrica.valor}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="bg-slate-700 rounded-lg p-4 text-center">
                    <span className="text-slate-400">Cargando métricas...</span>
                  </div>
                )}

                {/* Footer */}
                <div className="mt-6 pt-4 border-t border-slate-700">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400 text-sm">
                      Haz clic para ver el tablero completo
                    </span>
                    <div className="bg-teal-600 group-hover:bg-teal-500 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors">
                      Abrir
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Acciones Rápidas */}
        <div className="mt-8 bg-slate-800 rounded-xl p-6">
          <h3 className="text-xl font-bold text-cyan-300 mb-4">Acciones Rápidas</h3>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <button
              onClick={() => router.push('/admin/pedidos')}
              className="bg-slate-700 hover:bg-slate-600 p-4 rounded-lg transition-colors text-left"
            >
              <div className="text-2xl mb-2">📦</div>
              <div className="font-semibold">Pedidos</div>
              <div className="text-slate-400 text-sm">Gestionar órdenes</div>
            </button>
            
            <button
              onClick={() => router.push('/admin/caja')}
              className="bg-slate-700 hover:bg-slate-600 p-4 rounded-lg transition-colors text-left"
            >
              <div className="text-2xl mb-2">🏪</div>
              <div className="font-semibold">Caja</div>
              <div className="text-slate-400 text-sm">Abrir turno</div>
            </button>
            
            <button
              onClick={() => router.push('/admin/productos')}
              className="bg-slate-700 hover:bg-slate-600 p-4 rounded-lg transition-colors text-left"
            >
              <div className="text-2xl mb-2">🍞</div>
              <div className="font-semibold">Productos</div>
              <div className="text-slate-400 text-sm">Catálogo</div>
            </button>
            
            <button
              onClick={() => router.push('/admin/facturas')}
              className="bg-slate-700 hover:bg-slate-600 p-4 rounded-lg transition-colors text-left"
            >
              <div className="text-2xl mb-2">🧾</div>
              <div className="font-semibold">Facturas</div>
              <div className="text-slate-400 text-sm">Cobranza y SII</div>
            </button>

            <button
              onClick={() => router.push('/admin/clientes')}
              className="bg-slate-700 hover:bg-slate-600 p-4 rounded-lg transition-colors text-left"
            >
              <div className="text-2xl mb-2">👥</div>
              <div className="font-semibold">Clientes</div>
              <div className="text-slate-400 text-sm">Base de datos</div>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
