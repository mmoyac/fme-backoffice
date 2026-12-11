'use client';
// Tablero de Clientes para gerencia: quiénes compran, dónde, cómo pagan y a quién estamos perdiendo.
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { getKpisClientes, KpisClientes, FilaDistribucion } from '@/lib/api/dashboard';
import { filtroInputCls, filtroFilaCls } from '@/components/ui/filtros';

const PERIODOS = [
  { dias: 7, label: 'Últimos 7 días' },
  { dias: 30, label: 'Últimos 30 días' },
  { dias: 90, label: 'Últimos 90 días' },
  { dias: 365, label: 'Último año' },
];

const pesos = (n: number) => `$${Math.round(n).toLocaleString('es-CL')}`;
const num = (n: number) => n.toLocaleString('es-CL');
const fechaCL = (iso?: string | null) => (iso ? new Date(`${iso}T12:00:00`).toLocaleDateString('es-CL') : '-');

/** Variación contra el período anterior. `mejorSiSube=false` para métricas donde subir es malo. */
function Variacion({ actual, anterior, mejorSiSube = true, puntos = false }: { actual: number; anterior: number; mejorSiSube?: boolean; puntos?: boolean }) {
  if (!anterior && !actual) return <span className="text-xs text-slate-500">Sin movimiento</span>;
  if (!anterior) return <span className="text-xs text-slate-500">Sin datos del período anterior</span>;
  const delta = puntos ? actual - anterior : ((actual - anterior) / anterior) * 100;
  if (Math.abs(delta) < 0.05) return <span className="text-xs text-slate-400">= igual que el período anterior</span>;
  const sube = delta > 0;
  const bueno = sube === mejorSiSube;
  return (
    <span className={`text-xs ${bueno ? 'text-green-400' : 'text-red-400'}`}>
      {sube ? '▲' : '▼'} {Math.abs(delta).toFixed(1)}{puntos ? ' pts' : '%'} <span className="text-slate-400">vs período anterior</span>
    </span>
  );
}

function Kpi({ titulo, valor, ayuda, alerta, children }: { titulo: string; valor: string; ayuda: string; alerta?: boolean; children?: React.ReactNode }) {
  return (
    <div className={`rounded-lg p-4 ${alerta ? 'bg-amber-900/50 ring-1 ring-amber-500' : 'bg-slate-800'}`} title={ayuda}>
      <p className="text-sm text-slate-300">{titulo}</p>
      <p className="text-2xl font-bold text-white mt-1">{valor}</p>
      <div className="mt-1 min-h-[1rem]">{children}</div>
      <p className="text-xs text-slate-500 mt-2">{ayuda}</p>
    </div>
  );
}

/** Barras horizontales ordenadas (una sola serie, un solo color): participación en las ventas. */
function Distribucion({ titulo, filas, vacio = 'Sin ventas en el período' }: { titulo: string; filas: FilaDistribucion[]; vacio?: string }) {
  const max = Math.max(0, ...filas.map(f => f.ventas));
  return (
    <div className="bg-slate-800 rounded-lg p-5">
      <h3 className="text-white font-semibold mb-4">{titulo}</h3>
      {filas.length === 0 ? (
        <p className="text-sm text-slate-500">{vacio}</p>
      ) : (
        <ul className="space-y-3">
          {filas.slice(0, 8).map(f => (
            <li
              key={f.nombre}
              className="group"
              title={`${f.nombre}\nVentas: ${pesos(f.ventas)} (${f.porcentaje}%)\nPedidos: ${num(f.pedidos)} · Clientes: ${num(f.clientes)}`}
            >
              <div className="flex justify-between gap-3 text-sm mb-1">
                <span className="text-slate-200 truncate">{f.nombre}</span>
                <span className="text-slate-300 font-mono whitespace-nowrap">
                  {pesos(f.ventas)} <span className="text-slate-500">· {f.porcentaje}%</span>
                </span>
              </div>
              <div className="h-2.5 rounded-r bg-slate-700/60">
                <div
                  className="h-2.5 rounded-r bg-teal-500 group-hover:bg-teal-400 transition-colors"
                  style={{ width: `${max > 0 ? Math.max(1.5, (f.ventas / max) * 100) : 0}%` }}
                />
              </div>
              <p className="text-xs text-slate-500 mt-0.5">{num(f.pedidos)} pedidos · {num(f.clientes)} clientes</p>
            </li>
          ))}
          {filas.length > 8 && <li className="text-xs text-slate-500">y {filas.length - 8} más…</li>}
        </ul>
      )}
    </div>
  );
}

export default function TableroClientesPage() {
  const [dias, setDias] = useState(30);
  const [data, setData] = useState<KpisClientes | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setCargando(true);
    setError('');
    getKpisClientes(dias)
      .then(setData)
      .catch((e) => setError(e.message || 'Error al cargar'))
      .finally(() => setCargando(false));
  }, [dias]);

  const a = data?.actual;
  const p = data?.anterior;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
        <div>
          <Link href="/admin/dashboard" className="text-sm text-slate-400 hover:text-white">← Dashboard</Link>
          <h1 className="text-2xl md:text-3xl font-bold text-white mt-1">Tablero de Clientes</h1>
          <p className="text-slate-400 mt-1">Quiénes compran, dónde, cómo pagan y a quién estamos perdiendo</p>
        </div>
      </div>

      <div className={filtroFilaCls}>
        <select aria-label="Período" className={filtroInputCls} value={dias} onChange={e => setDias(Number(e.target.value))}>
          {PERIODOS.map(x => <option key={x.dias} value={x.dias}>{x.label}</option>)}
        </select>
        {data && (
          <span className="text-sm text-slate-400">
            {fechaCL(data.periodo.desde)} al {fechaCL(data.periodo.hasta)} · comparado con los {data.periodo.dias} días anteriores
          </span>
        )}
      </div>

      {error && <div className="bg-red-500/10 border border-red-500 text-red-400 px-4 py-3 rounded-lg">{error}</div>}

      {cargando && !data ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => <div key={i} className="h-32 bg-slate-800 rounded-lg animate-pulse" />)}
        </div>
      ) : data && a && p ? (
        <div className={`space-y-6 ${cargando ? 'opacity-60' : ''}`}>
          {/* KPIs principales */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Kpi titulo="Clientes activos" valor={num(a.clientes_activos)} ayuda="Clientes que compraron en el período">
              <Variacion actual={a.clientes_activos} anterior={p.clientes_activos} />
            </Kpi>
            <Kpi titulo="Clientes nuevos" valor={num(a.clientes_nuevos)} ayuda="Su primera compra fue en este período">
              <Variacion actual={a.clientes_nuevos} anterior={p.clientes_nuevos} />
            </Kpi>
            <Kpi titulo="Recurrencia" valor={`${a.tasa_recurrencia}%`} ayuda="Clientes activos que ya habían comprado antes">
              <Variacion actual={a.tasa_recurrencia} anterior={p.tasa_recurrencia} puntos />
            </Kpi>
            <Kpi
              titulo="Clientes en riesgo"
              valor={num(data.clientes_en_riesgo)}
              ayuda="Compraban y no lo hacen hace 60 a 180 días"
              alerta={data.clientes_en_riesgo > 0}
            >
              {data.clientes_en_riesgo > 0 && <a href="#en-riesgo" className="text-xs text-amber-300 hover:underline">Ver quiénes ↓</a>}
            </Kpi>
            <Kpi titulo="Ventas del período" valor={pesos(a.ventas)} ayuda="Neto de notas de crédito, sin cancelados">
              <Variacion actual={a.ventas} anterior={p.ventas} />
            </Kpi>
            <Kpi titulo="Ticket promedio" valor={pesos(a.ticket_promedio)} ayuda="Venta promedio por pedido">
              <Variacion actual={a.ticket_promedio} anterior={p.ticket_promedio} />
            </Kpi>
            <Kpi titulo="Venta por cliente" valor={pesos(a.ventas_por_cliente)} ayuda={`${a.pedidos_por_cliente.toLocaleString('es-CL')} pedidos por cliente en promedio`}>
              <Variacion actual={a.ventas_por_cliente} anterior={p.ventas_por_cliente} />
            </Kpi>
            <Kpi
              titulo="Concentración top 10"
              valor={`${data.concentracion_top10}%`}
              ayuda="Parte de las ventas que hacen los 10 mejores clientes"
              alerta={data.concentracion_top10 >= 60 && a.clientes_activos > 10}
            >
              <span className="text-xs text-slate-400">
                {data.concentracion_top10 >= 60 ? 'Alta dependencia de pocos clientes' : 'Ventas repartidas'}
              </span>
            </Kpi>
          </div>

          {/* Dónde y cómo compran */}
          <div>
            <h2 className="text-xl font-bold text-white mb-3">Dónde y cómo compran</h2>
            <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-4">
              <Distribucion titulo="Canal de venta" filas={data.distribucion.canal} />
              <Distribucion titulo="Medio de pago" filas={data.distribucion.medio_pago} />
              <Distribucion titulo="Local" filas={data.distribucion.local} />
              <Distribucion titulo="Retiro o despacho" filas={data.distribucion.modalidad} />
              <Distribucion titulo="Comuna de despacho" filas={data.distribucion.comuna_despacho} />
              <Distribucion titulo="Personas vs empresas" filas={data.distribucion.tipo_cliente} />
            </div>
          </div>

          {/* Top clientes */}
          <div className="bg-slate-800 rounded-lg p-5">
            <h2 className="text-xl font-bold text-white mb-1">Mejores clientes del período</h2>
            <p className="text-sm text-slate-400 mb-4">Los 10 que más compraron y cuánto pesan en las ventas</p>
            {data.top_clientes.length === 0 ? (
              <p className="text-sm text-slate-500">Sin ventas en el período</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="text-slate-400 border-b border-slate-700">
                    <tr>
                      <th className="text-left py-2 pr-3">#</th>
                      <th className="text-left py-2 pr-3">Cliente</th>
                      <th className="text-right py-2 pr-3">Pedidos</th>
                      <th className="text-right py-2 pr-3">Ventas</th>
                      <th className="text-right py-2 pr-3">% de las ventas</th>
                      <th className="text-right py-2">Última compra</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-700/60">
                    {data.top_clientes.map((c, i) => (
                      <tr key={c.id}>
                        <td className="py-2 pr-3 text-slate-500">{i + 1}</td>
                        <td className="py-2 pr-3">
                          <Link href={`/admin/clientes/${c.id}`} className="text-white hover:text-teal-300">{c.nombre}</Link>
                          {c.es_empresa && <span className="ml-2 text-xs text-slate-400">Empresa</span>}
                        </td>
                        <td className="py-2 pr-3 text-right text-slate-300">{num(c.pedidos)}</td>
                        <td className="py-2 pr-3 text-right text-white font-mono">{pesos(c.ventas)}</td>
                        <td className="py-2 pr-3 text-right text-slate-300">{c.participacion}%</td>
                        <td className="py-2 text-right text-slate-400">{fechaCL(c.ultima_compra)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* En riesgo */}
          <div id="en-riesgo" className="bg-slate-800 rounded-lg p-5">
            <h2 className="text-xl font-bold text-white mb-1">Clientes en riesgo</h2>
            <p className="text-sm text-slate-400 mb-4">
              Compraban y no lo hacen hace 60 a 180 días. Ordenados por lo que han comprado históricamente: los primeros son los que más conviene contactar.
            </p>
            {data.en_riesgo.length === 0 ? (
              <p className="text-sm text-green-400">✓ No hay clientes en riesgo</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="text-slate-400 border-b border-slate-700">
                    <tr>
                      <th className="text-left py-2 pr-3">Cliente</th>
                      <th className="text-left py-2 pr-3">Contacto</th>
                      <th className="text-right py-2 pr-3">Última compra</th>
                      <th className="text-right py-2 pr-3">Días sin comprar</th>
                      <th className="text-right py-2 pr-3">Pedidos históricos</th>
                      <th className="text-right py-2">Compras históricas</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-700/60">
                    {data.en_riesgo.map(c => (
                      <tr key={c.id}>
                        <td className="py-2 pr-3">
                          <Link href={`/admin/clientes/${c.id}`} className="text-white hover:text-teal-300">{c.nombre}</Link>
                        </td>
                        <td className="py-2 pr-3 text-slate-400">{[c.telefono, c.email].filter(Boolean).join(' · ') || '-'}</td>
                        <td className="py-2 pr-3 text-right text-slate-400">{fechaCL(c.ultima_compra)}</td>
                        <td className="py-2 pr-3 text-right text-amber-300">{num(c.dias_sin_comprar)}</td>
                        <td className="py-2 pr-3 text-right text-slate-300">{num(c.pedidos_historicos)}</td>
                        <td className="py-2 text-right text-white font-mono">{pesos(c.ventas_historicas)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
