// Tabla de solicitudes con filtros, paginación y acciones CRUD

"use client";
import React, { useEffect, useState } from "react";
import {
  getSolicitudes,
  createSolicitud,
  updateSolicitud,
  deleteSolicitud
} from "@/lib/api/solicitudes";
import { SolicitudTransferencia, SolicitudTransferenciaCreate, SolicitudTransferenciaUpdate } from "@/types/solicitud";


import SolicitudForm from "./SolicitudForm";
import SolicitudDetalleModal from "./SolicitudDetalleModal";
import { generarPDFSolicitudHTML, generarPDFSolicitudBlob } from "./generarPDFSolicitudHTML";
import SolicitudPDFResumen from "./SolicitudPDFResumen";
import { useAuth } from "@/lib/AuthProvider";
import { useLocalesMap } from "./useLocalesMap";
import { useEstadosEnrolamientoMap } from "./useEstadosEnrolamientoMap";
import { useProductosMap } from "./useProductosMap";
import { filtroInputCls, filtroFilaCls, limpiarFiltrosCls } from "@/components/ui/filtros";

type EditRecibidas = {
  [solicitudId: number]: {
    [itemId: number]: number;
  };
};

export default function SolicitudesTable() {
  const [solicitudes, setSolicitudes] = useState<SolicitudTransferencia[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<SolicitudTransferencia | null>(null);
  const [detalleOpen, setDetalleOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filtroEstado, setFiltroEstado] = useState<string>("no_finalizado");
  const [busqueda, setBusqueda] = useState('');
  const [filtroOrigen, setFiltroOrigen] = useState('');
  const [filtroDestino, setFiltroDestino] = useState('');
  const [filtroRecepcion, setFiltroRecepcion] = useState<'' | 'PENDIENTE' | 'RECIBIDA'>('');
  const [filtroDelivery, setFiltroDelivery] = useState<'' | 'SI' | 'NO'>('');
  const [fechaDesde, setFechaDesde] = useState('');
  const [fechaHasta, setFechaHasta] = useState('');
  const [pdfModalUrl, setPdfModalUrl] = useState<string | null>(null);
  const [pdfModalBlob, setPdfModalBlob] = useState<Blob | null>(null);
  const [pdfModalSolicitudId, setPdfModalSolicitudId] = useState<number | null>(null);
  const [shareModalSolicitud, setShareModalSolicitud] = useState<SolicitudTransferencia | null>(null);
  const localesMap = useLocalesMap();
  const estadosMap = useEstadosEnrolamientoMap();
  const productosMap = useProductosMap();
  const { user } = useAuth();

  useEffect(() => {
    fetchSolicitudes();
  }, []);

  const canNativeShare = () => {
    try {
      return !!navigator.canShare && navigator.canShare({ files: [new File([''], 'test.pdf', { type: 'application/pdf' })] });
    } catch {
      return false;
    }
  };

  const handleShareClick = (e: React.MouseEvent, s: SolicitudTransferencia) => {
    e.stopPropagation();
    if (canNativeShare()) {
      handleShareTo(s, 'native');
    } else {
      setShareModalSolicitud(s);
    }
  };

  const fetchSolicitudes = async () => {
    setLoading(true);
    try {
      const data = await getSolicitudes();
      setSolicitudes(data);
    } catch (e) {
      setError("Error al cargar solicitudes");
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = async (data: SolicitudTransferenciaCreate) => {
    try {
      await createSolicitud(data);
      setModalOpen(false);
      fetchSolicitudes();
    } catch (e) {
      setError("Error al crear solicitud");
    }
  };

  const handleEdit = (solicitud: SolicitudTransferencia) => {
    setEditing(solicitud);
    setModalOpen(true);
  };
  const handleDetalle = (solicitud: SolicitudTransferencia) => {
    setEditing(solicitud);
    setDetalleOpen(true);
  };

  const handleUpdate = async (id: number, data: SolicitudTransferenciaUpdate) => {
    try {
      await updateSolicitud(id, data);
      setModalOpen(false);
      setEditing(null);
      fetchSolicitudes();
    } catch (e: any) {
      const msg = e?.message || "Error al actualizar solicitud";
      setError(msg);
      // El error de la tabla queda tapado por el modal: avisar también aquí
      alert(msg);
    }
  };

  const handleVerPDF = async (s: SolicitudTransferencia) => {
    const tempDiv = document.createElement('div');
    tempDiv.style.cssText = 'position:fixed;left:-9999px;top:0;background:#fff;width:700px;padding:32px;z-index:99999';
    document.body.appendChild(tempDiv);
    try {
      const ReactDOM = await import('react-dom');
      ReactDOM.render(
        <SolicitudPDFResumen solicitud={s} localesMap={localesMap} productosMap={productosMap} />,
        tempDiv
      );
      await new Promise(r => setTimeout(r, 200));
      const blob = await generarPDFSolicitudBlob(tempDiv);
      ReactDOM.unmountComponentAtNode(tempDiv);
      const url = URL.createObjectURL(blob);
      setPdfModalBlob(blob);
      setPdfModalUrl(url);
      setPdfModalSolicitudId(s.solicitud_id);
    } finally {
      document.body.removeChild(tempDiv);
    }
  };

  const handleClosePdfModal = () => {
    if (pdfModalUrl) URL.revokeObjectURL(pdfModalUrl);
    setPdfModalUrl(null);
    setPdfModalBlob(null);
    setPdfModalSolicitudId(null);
  };

  const handleDownloadPDF = () => {
    if (!pdfModalBlob || !pdfModalSolicitudId) return;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(pdfModalBlob);
    a.download = `solicitud_${pdfModalSolicitudId}.pdf`;
    a.click();
  };

  const handleShareTo = async (s: SolicitudTransferencia, canal: 'whatsapp' | 'telegram' | 'email' | 'native') => {
    setShareModalSolicitud(null);
    const origen = localesMap[s.local_origen_id]?.nombre || s.local_origen_id;
    const destino = localesMap[s.local_destino_id]?.nombre || s.local_destino_id;
    const estado = estadosMap[s.estado_id]?.nombre || '';
    const texto = `📦 Solicitud de Transferencia #${s.solicitud_id}\nOrigen: ${origen} → Destino: ${destino}\nEstado: ${estado}\nFecha: ${new Date(s.fecha_creacion).toLocaleString('es-CL')}\n\n⚠️ Favor gestionar en el sistema.`;
    const textoEnc = encodeURIComponent(texto);

    if (canal === 'native') {
      if (typeof navigator.canShare === 'function' && navigator.canShare({ text: texto })) {
        await navigator.share({ title: `Solicitud #${s.solicitud_id}`, text: texto });
      }
      return;
    }

    if (canal === 'whatsapp') {
      window.open(`whatsapp://send?text=${textoEnc}`, '_blank');
    } else if (canal === 'telegram') {
      window.open(`https://t.me/share/url?url=&text=${textoEnc}`, '_blank');
    } else if (canal === 'email') {
      const asunto = encodeURIComponent(`Solicitud de Transferencia #${s.solicitud_id}`);
      window.open(`mailto:?subject=${asunto}&body=${textoEnc}`, '_blank');
    }
  };

  const handleDelete = async (id: number) => {
    if (!window.confirm("¿Eliminar esta solicitud?")) return;
    try {
      await deleteSolicitud(id);
      fetchSolicitudes();
    } catch (e) {
      setError("Error al eliminar solicitud");
    }
  };



  // "Activas" es el filtro por defecto: no cuenta como filtro aplicado para "Limpiar"
  const hayFiltros = !!(busqueda || filtroEstado !== 'no_finalizado' || filtroOrigen || filtroDestino ||
    filtroRecepcion || filtroDelivery || fechaDesde || fechaHasta);
  const limpiarFiltros = () => {
    setBusqueda(''); setFiltroEstado('no_finalizado'); setFiltroOrigen(''); setFiltroDestino('');
    setFiltroRecepcion(''); setFiltroDelivery(''); setFechaDesde(''); setFechaHasta('');
  };
  const fechaLocal = (iso: string) => {
    const d = new Date(iso);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };

  const solicitudesFiltradas = solicitudes.filter(s => {
    const codigo = estadosMap[s.estado_id]?.codigo ?? '';
    if (filtroEstado === 'no_finalizado') {
      // Finalizada pero pendiente de recepción por el destino: sigue activa para ese local
      if (codigo === 'FINALIZADO' && !(!s.recibido && s.local_destino_id === user?.local_defecto_id)) return false;
    } else if (filtroEstado !== '' && codigo !== filtroEstado) {
      return false;
    }
    if (filtroOrigen && String(s.local_origen_id) !== filtroOrigen) return false;
    if (filtroDestino && String(s.local_destino_id) !== filtroDestino) return false;
    if (filtroRecepcion === 'PENDIENTE' && !(codigo === 'FINALIZADO' && !s.recibido)) return false;
    if (filtroRecepcion === 'RECIBIDA' && !s.recibido) return false;
    if (filtroDelivery === 'SI' && !s.requiere_delivery) return false;
    if (filtroDelivery === 'NO' && s.requiere_delivery) return false;
    if (fechaDesde || fechaHasta) {
      const f = fechaLocal(s.fecha_creacion);
      if (fechaDesde && f < fechaDesde) return false;
      if (fechaHasta && f > fechaHasta) return false;
    }
    if (busqueda.trim()) {
      const q = busqueda.trim().toLowerCase();
      const texto = [
        `#${s.solicitud_id}`, s.nota,
        ...s.items.map(i => `${productosMap[i.producto_id]?.nombre ?? ''} ${(productosMap[i.producto_id] as any)?.sku ?? ''}`),
      ].filter(Boolean).join(' ').toLowerCase();
      if (!texto.includes(q)) return false;
    }
    return true;
  });

  const localesOrdenados = Object.values(localesMap as Record<number, any>)
    .sort((a: any, b: any) => String(a.nombre).localeCompare(String(b.nombre)));

  return (
    <div>
      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3 mb-4">
        <h1 className="text-3xl font-bold text-white">Solicitudes</h1>
        <button
          onClick={() => { setEditing(null); setModalOpen(true); }}
          className="bg-primary hover:bg-primary-dark text-slate-900 font-semibold px-6 py-2 rounded-lg transition-colors"
        >
          + Nueva Solicitud
        </button>
      </div>

      {/* Filtros (mismo estándar que Compras) */}
      <div className={`mb-3 ${filtroFilaCls}`}>
        <input
          type="text"
          placeholder="Buscar por N°, producto o nota..."
          className={`${filtroInputCls} w-full sm:w-72`}
          value={busqueda}
          onChange={e => setBusqueda(e.target.value)}
        />
        <select aria-label="Estado" value={filtroEstado} onChange={e => setFiltroEstado(e.target.value)} className={filtroInputCls}>
          <option value="no_finalizado">Activas (sin finalizadas)</option>
          <option value="">Todos los estados</option>
          {Object.values(estadosMap).map((e: any) => (
            <option key={e.id} value={e.codigo}>{e.nombre}</option>
          ))}
        </select>
        <select aria-label="Local origen" value={filtroOrigen} onChange={e => setFiltroOrigen(e.target.value)} className={filtroInputCls}>
          <option value="">Todos los orígenes</option>
          {localesOrdenados.map((l: any) => <option key={l.id} value={l.id}>Desde {l.nombre}</option>)}
        </select>
        <select aria-label="Local destino" value={filtroDestino} onChange={e => setFiltroDestino(e.target.value)} className={filtroInputCls}>
          <option value="">Todos los destinos</option>
          {localesOrdenados.map((l: any) => <option key={l.id} value={l.id}>Hacia {l.nombre}</option>)}
        </select>
        <select aria-label="Recepción" value={filtroRecepcion} onChange={e => setFiltroRecepcion(e.target.value as typeof filtroRecepcion)} className={filtroInputCls}>
          <option value="">Recibidas y por recibir</option>
          <option value="PENDIENTE">Finalizadas sin recibir</option>
          <option value="RECIBIDA">Recibidas</option>
        </select>
        <select aria-label="Delivery" value={filtroDelivery} onChange={e => setFiltroDelivery(e.target.value as typeof filtroDelivery)} className={filtroInputCls}>
          <option value="">Con y sin delivery</option>
          <option value="SI">Requiere delivery</option>
          <option value="NO">Sin delivery</option>
        </select>
        <label className="flex items-center gap-2 text-sm text-gray-400">
          Desde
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
      {!loading && (
        <div className="mb-4 text-sm text-gray-400">{solicitudesFiltradas.length} de {solicitudes.length} solicitudes</div>
      )}

      {error && <div className="text-red-500 mb-2">{error}</div>}

      {loading ? (
        <div className="text-center py-4 text-gray-400">Cargando...</div>
      ) : solicitudesFiltradas.length === 0 ? (
        <div className="text-center py-8 text-gray-400">
          {solicitudes.length === 0 ? 'No hay solicitudes registradas' : 'No hay solicitudes que coincidan con los filtros'}
        </div>
      ) : (
        <>
          {/* Vista Mobile: Cards */}
          <div className="lg:hidden space-y-4">
            {solicitudesFiltradas.map((s) => (
              <div key={s.solicitud_id} className="bg-slate-700 rounded-lg p-4 space-y-3">
                <div className="flex justify-between items-start">
                  <span className="text-xs font-mono text-gray-400">#{s.solicitud_id}</span>
                  <span className="text-xs bg-slate-600 text-gray-300 px-2 py-0.5 rounded-full">
                    {estadosMap[s.estado_id]?.nombre || s.estado_id}
                  </span>
                </div>
                <div className="text-sm text-gray-300 space-y-1">
                  <div><span className="text-gray-500">Origen:</span> {localesMap[s.local_origen_id]?.nombre || s.local_origen_id}</div>
                  <div><span className="text-gray-500">Destino:</span> {localesMap[s.local_destino_id]?.nombre || s.local_destino_id}</div>
                  <div><span className="text-gray-500">Fecha:</span> {new Date(s.fecha_creacion).toLocaleString()}</div>
                </div>
                <ul className="text-sm text-gray-300 space-y-0.5">
                  {s.items.map(item => (
                    <li key={item.solicitud_item_id} className="flex gap-1">
                      <span>{productosMap[item.producto_id]?.nombre || item.producto_id}</span>
                      <span className="text-gray-400">x {item.cantidad_solicitada}</span>
                    </li>
                  ))}
                </ul>
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    className="bg-slate-600 text-primary px-3 py-1.5 rounded text-sm hover:bg-slate-500"
                    onClick={() => { handleDetalle(s); }}
                  >👁️ Ver</button>
                  <button
                    className="bg-slate-600 text-green-400 px-3 py-1.5 rounded text-sm hover:bg-slate-500"
                    onClick={() => handleVerPDF(s)}
                  >📄 PDF</button>
                  <button
                    className="bg-slate-600 text-blue-400 px-3 py-1.5 rounded text-sm hover:bg-slate-500"
                    onClick={(e) => handleShareClick(e, s)}
                  >📤 Compartir</button>
                  {user?.local_defecto_id === s.local_origen_id && estadosMap[s.estado_id]?.codigo === "PENDIENTE" && (
                    <button
                      className="bg-primary text-slate-900 font-semibold px-3 py-1.5 rounded text-sm hover:bg-primary-dark"
                      onClick={async () => {
                        await handleUpdate(s.solicitud_id, { estado_id: Object.values(estadosMap).find((e: any) => e.codigo === "EN_PROCESO")?.id });
                      }}
                    >Comenzar atención</button>
                  )}
                  {(
                    (user?.local_defecto_id === s.local_destino_id && estadosMap[s.estado_id]?.codigo === "PENDIENTE") ||
                    (user?.local_defecto_id === s.local_origen_id && estadosMap[s.estado_id]?.codigo === "EN_PROCESO")
                  ) && (
                    <button
                      onClick={() => handleEdit(s)}
                      className="text-primary hover:text-primary-dark font-medium text-sm px-3 py-1.5"
                    >Editar</button>
                  )}
                  <button
                    onClick={() => handleDelete(s.solicitud_id)}
                    className="text-red-400 hover:text-red-300 font-medium text-sm px-3 py-1.5"
                  >Eliminar</button>
                </div>
              </div>
            ))}
          </div>

          {/* Vista Desktop: Tabla */}
          <div className="hidden lg:block overflow-x-auto bg-slate-700 rounded-lg">
            <table className="min-w-full divide-y divide-slate-600">
              <thead className="bg-slate-600">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-300 uppercase tracking-wider">ID</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-300 uppercase tracking-wider">Local Origen</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-300 uppercase tracking-wider">Local Destino</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-300 uppercase tracking-wider">Productos Solicitados</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-300 uppercase tracking-wider">Estado</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-300 uppercase tracking-wider">Fecha</th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-gray-300 uppercase tracking-wider">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-600">
                {solicitudesFiltradas.map((s) => (
                  <tr key={s.solicitud_id} className="hover:bg-slate-600/50">
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-mono text-gray-300">{s.solicitud_id}</td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-300">
                      {localesMap[s.local_origen_id]?.nombre || s.local_origen_id}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-300">
                      {localesMap[s.local_destino_id]?.nombre || s.local_destino_id}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-300">
                      <ul className="list-disc ml-4">
                        {s.items.map(item => (
                          <li key={item.solicitud_item_id}>
                            {productosMap[item.producto_id]?.nombre || item.producto_id}
                            <span className="text-xs text-gray-400"> x {item.cantidad_solicitada}</span>
                          </li>
                        ))}
                      </ul>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-300">
                      {estadosMap[s.estado_id]?.nombre || s.estado_id}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-300">{new Date(s.fecha_creacion).toLocaleString()}</td>
                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm space-x-2">
                      <button
                        className="bg-slate-700 text-primary px-2 py-1 rounded text-xs mr-2 hover:bg-slate-600"
                        title="Ver detalle"
                        onClick={() => { handleDetalle(s); }}
                      >
                        <span role="img" aria-label="ver">👁️</span>
                      </button>
                      <button
                        className="bg-slate-700 text-green-400 px-2 py-1 rounded text-xs mr-2 hover:bg-slate-600"
                        title="Ver PDF"
                        onClick={() => handleVerPDF(s)}
                      >
                        <span role="img" aria-label="pdf">📄</span>
                      </button>
                      <button
                        className="bg-slate-700 text-blue-400 px-2 py-1 rounded text-xs mr-2 hover:bg-slate-600"
                        title="Compartir PDF"
                        onClick={(e) => handleShareClick(e, s)}
                      >
                        <span role="img" aria-label="compartir">📤</span>
                      </button>
                      {user?.local_defecto_id === s.local_origen_id && estadosMap[s.estado_id]?.codigo === "PENDIENTE" && (
                        <button
                          className="bg-primary text-slate-900 font-semibold px-3 py-1 rounded hover:bg-primary-dark mr-2"
                          onClick={async () => {
                            await handleUpdate(s.solicitud_id, { estado_id: Object.values(estadosMap).find((e: any) => e.codigo === "EN_PROCESO")?.id });
                          }}
                        >
                          Comenzar atención
                        </button>
                      )}
                      {(
                        (user?.local_defecto_id === s.local_destino_id && estadosMap[s.estado_id]?.codigo === "PENDIENTE") ||
                        (user?.local_defecto_id === s.local_origen_id && estadosMap[s.estado_id]?.codigo === "EN_PROCESO")
                      ) && (
                        <button
                          onClick={() => handleEdit(s)}
                          className="text-primary hover:text-primary-dark font-medium"
                        >
                          Editar
                        </button>
                      )}
                      <button
                        onClick={() => handleDelete(s.solicitud_id)}
                        className="text-red-400 hover:text-red-300 font-medium"
                      >
                        Eliminar
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* Modal de edición */}
      {modalOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-2 sm:p-4 z-50">
          {/* Alto máximo + scroll interno: con muchos productos el título y los botones siguen visibles */}
          <div className={`bg-slate-800 rounded-lg w-full shadow-xl border border-slate-700 relative flex flex-col max-h-[92vh] ${editing ? 'max-w-3xl' : 'max-w-lg'}`}>
            <div className="flex items-center justify-between gap-3 px-4 sm:px-6 pt-4 pb-3 border-b border-slate-700 shrink-0">
              <h2 className="text-xl font-bold text-white">
                {editing ? `Editar Solicitud #${editing.solicitud_id}` : 'Nueva Solicitud'}
              </h2>
              <button aria-label="Cerrar" className="text-gray-400 hover:text-white text-lg px-2" onClick={() => { setModalOpen(false); setEditing(null); }}>✕</button>
            </div>
            {/* El padding superior va dentro del contenido para que el encabezado fijo de la tabla quede pegado arriba */}
            <div className="overflow-y-auto px-4 sm:px-6" data-testid="modal-solicitud-scroll">
              <div className="pt-4">
                <SolicitudForm
                  solicitud={editing}
                  onSubmit={editing ? (data) => handleUpdate(editing.solicitud_id, data) : handleCreate}
                  onCancel={() => { setModalOpen(false); setEditing(null); }}
                />
              </div>
            </div>
          </div>
        </div>
      )}
      {/* Modal de detalle solo lectura */}
      {detalleOpen && editing && (
        <SolicitudDetalleModal
          solicitud={editing}
          localesMap={localesMap}
          productosMap={productosMap}
          estadosMap={estadosMap}
          onClose={() => { setDetalleOpen(false); setEditing(null); fetchSolicitudes(); }}
          onRecibir={() => fetchSolicitudes()}
        />
      )}

      {/* Modal compartir */}
      {shareModalSolicitud && (
        <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-50 p-4" onClick={() => setShareModalSolicitud(null)}>
          <div className="bg-slate-800 border border-slate-700 rounded-xl shadow-2xl w-full max-w-xs p-6" onClick={e => e.stopPropagation()}>
            <div className="flex justify-between items-center mb-5">
              <h3 className="text-white font-semibold text-lg">Compartir Solicitud #{shareModalSolicitud.solicitud_id}</h3>
              <button className="text-gray-400 hover:text-white text-xl" onClick={() => setShareModalSolicitud(null)}>✕</button>
            </div>
            <p className="text-gray-400 text-sm mb-5">Se enviará un mensaje notificando que hay una solicitud pendiente de gestión.</p>
            <div className="space-y-3">
              <button
                className="flex items-center gap-3 w-full bg-green-600 hover:bg-green-700 text-white font-semibold px-4 py-3 rounded-lg transition-colors"
                onClick={() => { setShareModalSolicitud(null); handleShareTo(shareModalSolicitud, 'whatsapp'); }}
              >
                <span className="text-xl">💬</span> WhatsApp
              </button>
              <button
                className="flex items-center gap-3 w-full bg-blue-500 hover:bg-blue-600 text-white font-semibold px-4 py-3 rounded-lg transition-colors"
                onClick={() => { setShareModalSolicitud(null); handleShareTo(shareModalSolicitud, 'telegram'); }}
              >
                <span className="text-xl">✈️</span> Telegram
              </button>
              <button
                className="flex items-center gap-3 w-full bg-slate-600 hover:bg-slate-500 text-white font-semibold px-4 py-3 rounded-lg transition-colors"
                onClick={() => { setShareModalSolicitud(null); handleShareTo(shareModalSolicitud, 'email'); }}
              >
                <span className="text-xl">📧</span> Correo electrónico
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal preview PDF */}
      {pdfModalUrl && (
        <div className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center z-50 p-4">
          <div className="bg-slate-800 rounded-lg shadow-xl w-full max-w-4xl h-[90vh] flex flex-col">
            <div className="flex justify-between items-center px-4 py-3 border-b border-slate-700">
              <span className="text-white font-semibold">Solicitud #{pdfModalSolicitudId}</span>
              <div className="flex gap-2">
                <button
                  onClick={handleDownloadPDF}
                  className="bg-primary text-slate-900 font-semibold px-4 py-1.5 rounded text-sm hover:bg-primary-dark"
                >
                  Descargar
                </button>
                <button
                  onClick={handleClosePdfModal}
                  className="text-gray-400 hover:text-white text-xl leading-none px-2"
                >
                  ✕
                </button>
              </div>
            </div>
            <iframe src={pdfModalUrl} className="flex-1 w-full rounded-b-lg" />
          </div>
        </div>
      )}
    </div>
  );
}

// Componente auxiliar para mostrar productos solicitados con stock
import { useStockProductosLocal } from "./useStockProductosLocal";

function ProductosSolicitadosConStock({ items, localOrigenId, productosMap }: { items: any[], localOrigenId: number, productosMap: Record<number, { id: number; nombre: string }> }) {
  const stockMap = useStockProductosLocal(items, localOrigenId);
  return (
    <ul className="list-disc ml-4">
      {items?.map((item) => (
        <li key={item.solicitud_item_id}>
          {productosMap[item.producto_id]?.nombre || item.producto_id}
          <span className="text-xs text-gray-400"> x {item.cantidad_solicitada}</span>
          {typeof stockMap[item.producto_id] === 'number' && (
            <span className="ml-2 text-xs text-blue-300">[Stock: {stockMap[item.producto_id]}]</span>
          )}
        </li>
      ))}
    </ul>
  );
}
