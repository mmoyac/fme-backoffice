// Órdenes de compra y recepción de mercadería a ciegas (add-ordenes-de-compra)
import { AuthService } from '../auth';
import { errorDeRespuesta } from './errores';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';

export type EstadoOC = 'BORRADOR' | 'EMITIDA' | 'RECIBIDA_PARCIAL' | 'RECIBIDA' | 'CERRADA' | 'ANULADA';

export const ETIQUETA_ESTADO_OC: Record<EstadoOC, string> = {
    BORRADOR: 'Borrador',
    EMITIDA: 'Emitida',
    RECIBIDA_PARCIAL: 'Recibida parcial',
    RECIBIDA: 'Recibida',
    CERRADA: 'Cerrada con saldo',
    ANULADA: 'Anulada',
};

export interface DetalleOCCreate {
    producto_id: number;
    cantidad: number;
    precio_unitario: number;
}

export interface OrdenCompraCreate {
    proveedor_id: number;
    local_id: number;
    fecha_entrega_esperada?: string | null;
    notas?: string | null;
    detalles: DetalleOCCreate[];
}

export interface OrdenCompraListItem {
    id: number;
    numero: number;
    codigo: string;
    proveedor_id: number;
    proveedor_nombre: string | null;
    local_id: number;
    local_nombre: string | null;
    estado: EstadoOC;
    fecha_entrega_esperada: string | null;
    created_at: string | null;
    emitida_at: string | null;
    monto_total: number;
    con_diferencias: boolean;
}

export interface LineaOC {
    id: number;
    producto_id: number;
    producto_nombre: string | null;
    producto_sku: string | null;
    unidad_compra: string | null;
    cantidad: number;
    precio_unitario: number;
    subtotal: number;
    recibido: number;
    rechazado: number;
    aceptado: number;
    diferencia: number;
    motivos_rechazo: string[];
}

export interface FueraDeOC {
    producto_id: number;
    producto_nombre: string | null;
    producto_sku: string | null;
    recibido: number;
    rechazado: number;
    aceptado: number;
    motivo: string | null;
    motivo_rechazo: string | null;
    recepcion_id: number;
    recibido_por: string | null;
    fecha: string | null;
}

export interface RecepcionResumen {
    id: number;
    estado: 'EN_REVISION' | 'CONFIRMADA';
    fecha: string | null;
    recibido_por: string | null;
    tipo_documento: string | null;
    numero_documento: string | null;
    compra_id: number | null;
    notas: string | null;
}

export interface OrdenCompra extends OrdenCompraListItem {
    notas: string | null;
    creado_por: string | null;
    proveedor_telefono: string | null;
    cerrada_at: string | null;
    motivo_cierre: string | null;
    lineas: LineaOC[];
    fuera_de_oc: FueraDeOC[];
    recepciones: RecepcionResumen[];
}

// --- Recepción (sin cantidades pedidas ni precios) ---

export interface RecepcionPendiente {
    orden_compra_id: number;
    codigo: string;
    proveedor_nombre: string | null;
    local_id: number;
    local_nombre: string | null;
    fecha_entrega_esperada: string | null;
    estado: EstadoOC;
    recepcion_en_revision_id: number | null;
}

export interface ProductoRecepcion {
    producto_id: number;
    nombre: string;
    sku: string | null;
    unidad_compra: string | null;
    factor_conversion: number;
    unidad_stock: string | null;
}

export interface LineaConteoVista {
    producto_id: number;
    cantidad_recibida: number;
    cantidad_rechazada: number;
    motivo_rechazo: string | null;
    fuera_de_oc: boolean;
    motivo_fuera_oc: string | null;
    marcado_reconteo: boolean;
}

export interface RecepcionVista {
    orden_compra_id: number;
    codigo: string;
    proveedor_nombre: string | null;
    local_nombre: string | null;
    fecha_entrega_esperada: string | null;
    productos: ProductoRecepcion[];
    recepcion_en_revision: {
        id: number;
        reconteo_usado: boolean;
        tipo_documento_id: number;
        numero_documento: string | null;
        notas: string | null;
        lineas: LineaConteoVista[];
        productos_a_revisar: ProductoRecepcion[];
    } | null;
    /** Solo viene cuando quien recibe es administrador; las vendedoras reciben a ciegas. */
    pedidos_admin?: { producto_id: number; pedido: number; pendiente: number }[] | null;
}

export interface LineaConteo {
    producto_id: number;
    cantidad_recibida: number;
    cantidad_rechazada?: number;
    motivo_rechazo?: string | null;
    motivo_fuera_oc?: string | null;
}

export interface ConteoCreate {
    tipo_documento_id: number;
    numero_documento?: string | null;
    notas?: string | null;
    lineas: LineaConteo[];
}

export interface ResultadoConteo {
    recepcion_id: number;
    estado: 'EN_REVISION' | 'CONFIRMADA';
    productos_a_revisar: ProductoRecepcion[];
    mensaje: string;
}

// --- Utilidades ---

async function pedir<T>(ruta: string, opciones: RequestInit, porDefecto: string): Promise<T> {
    const res = await fetch(`${API_URL}/api${ruta}`, {
        ...opciones,
        headers: { ...AuthService.getAuthHeaders(), 'Content-Type': 'application/json', ...(opciones.headers || {}) },
    });
    if (!res.ok) throw await errorDeRespuesta(res, porDefecto);
    if (res.status === 204) return undefined as T;
    return res.json();
}

async function descargarBlob(ruta: string, opciones: RequestInit, porDefecto: string): Promise<{ blob: Blob; nombre: string }> {
    const res = await fetch(`${API_URL}/api${ruta}`, {
        ...opciones,
        headers: { ...AuthService.getAuthHeaders(), 'Content-Type': 'application/json' },
    });
    if (!res.ok) throw await errorDeRespuesta(res, porDefecto);
    const disp = res.headers.get('Content-Disposition') || '';
    const nombre = /filename="?([^"]+)"?/.exec(disp)?.[1] || 'archivo';
    return { blob: await res.blob(), nombre };
}

export function guardarArchivo(blob: Blob, nombre: string) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = nombre;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// --- Órdenes de compra (admin) ---

export const getOrdenesCompra = () =>
    pedir<OrdenCompraListItem[]>('/ordenes-compra/', {}, 'Error al cargar órdenes de compra');

export const getOrdenCompra = (id: number) =>
    pedir<OrdenCompra>(`/ordenes-compra/${id}`, {}, 'Error al cargar la orden de compra');

export const crearOrdenCompra = (datos: OrdenCompraCreate) =>
    pedir<OrdenCompra>('/ordenes-compra/', { method: 'POST', body: JSON.stringify(datos) }, 'Error al crear la orden de compra');

export const editarOrdenCompra = (id: number, datos: OrdenCompraCreate) =>
    pedir<OrdenCompra>(`/ordenes-compra/${id}`, { method: 'PUT', body: JSON.stringify(datos) }, 'Error al guardar la orden de compra');

export const eliminarOrdenCompra = (id: number) =>
    pedir<void>(`/ordenes-compra/${id}`, { method: 'DELETE' }, 'Error al eliminar la orden de compra');

export const emitirOrdenCompra = (id: number) =>
    pedir<OrdenCompra>(`/ordenes-compra/${id}/emitir`, { method: 'POST' }, 'Error al emitir la orden de compra');

export const cerrarOrdenCompra = (id: number, motivo: string) =>
    pedir<OrdenCompra>(`/ordenes-compra/${id}/cerrar`, { method: 'POST', body: JSON.stringify({ motivo }) }, 'Error al cerrar la orden de compra');

export const anularOrdenCompra = (id: number, motivo: string) =>
    pedir<OrdenCompra>(`/ordenes-compra/${id}/anular`, { method: 'POST', body: JSON.stringify({ motivo }) }, 'Error al anular la orden de compra');

export const pdfOrdenCompra = (id: number) =>
    descargarBlob(`/ordenes-compra/${id}/pdf`, {}, 'Error al generar el PDF');

export async function descargarOrdenesCompraExcel(ids: number[]): Promise<void> {
    const { blob, nombre } = await descargarBlob('/ordenes-compra/excel', { method: 'POST', body: JSON.stringify({ ids }) },
        'Error al exportar órdenes de compra a Excel');
    guardarArchivo(blob, nombre || 'ordenes_compra.xlsx');
}

/** Teléfono chileno a formato wa.me (569XXXXXXXX). Devuelve null si no parece un celular. */
export function telefonoWhatsapp(telefono: string | null | undefined): string | null {
    const d = (telefono || '').replace(/\D/g, '');
    if (d.length === 9 && d.startsWith('9')) return `56${d}`;
    if (d.length === 11 && d.startsWith('569')) return d;
    if (d.length === 8) return `569${d}`;
    return null;
}

/**
 * Comparte el PDF por WhatsApp. En el celular abre el menú de compartir con el PDF adjunto;
 * si el dispositivo no permite compartir archivos, descarga el PDF y abre WhatsApp con el mensaje.
 */
export async function compartirOrdenCompraWhatsapp(oc: OrdenCompra): Promise<'compartido' | 'descargado' | 'cancelado'> {
    const { blob, nombre } = await pdfOrdenCompra(oc.id);
    const texto = `Hola, te enviamos la orden de compra ${oc.codigo}` +
        (oc.local_nombre ? ` para entregar en ${oc.local_nombre}` : '') +
        '. Por favor haz referencia a este número en tu factura o guía.';
    const archivo = new File([blob], nombre, { type: 'application/pdf' });
    const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
    if (nav.share && nav.canShare?.({ files: [archivo] })) {
        try {
            await nav.share({ files: [archivo], title: oc.codigo, text: texto });
            return 'compartido';
        } catch (e: any) {
            if (e?.name === 'AbortError') return 'cancelado';
            // Si falla el compartir nativo, seguimos con el respaldo
        }
    }
    guardarArchivo(blob, nombre);
    const tel = telefonoWhatsapp(oc.proveedor_telefono);
    const url = `https://wa.me/${tel ?? ''}?text=${encodeURIComponent(texto + ' (adjunto el PDF)')}`;
    window.open(url, '_blank', 'noopener');
    return 'descargado';
}

// --- Recepción de mercadería ---

export const getRecepcionesPendientes = () =>
    pedir<RecepcionPendiente[]>('/recepciones-oc/pendientes', {}, 'Error al cargar las órdenes por recibir');

export const getVistaRecepcion = (ocId: number) =>
    pedir<RecepcionVista>(`/ordenes-compra/${ocId}/recepcion`, {}, 'Error al cargar la recepción');

export const registrarConteo = (ocId: number, datos: ConteoCreate) =>
    pedir<ResultadoConteo>(`/ordenes-compra/${ocId}/recepciones`, { method: 'POST', body: JSON.stringify(datos) }, 'Error al registrar el conteo');

export const confirmarRecepcion = (recepcionId: number, lineas: LineaConteo[]) =>
    pedir<ResultadoConteo>(`/recepciones-oc/${recepcionId}/confirmar`, { method: 'POST', body: JSON.stringify({ lineas }) }, 'Error al confirmar la recepción');

export const cancelarRecepcion = (recepcionId: number) =>
    pedir<void>(`/recepciones-oc/${recepcionId}`, { method: 'DELETE' }, 'Error al cancelar la recepción');

// --- Factura y conciliación de compras con OC ---

export const registrarFacturaCompra = (compraId: number, datos: { tipo_documento_id?: number; numero_documento: string; total_documento: number }) =>
    pedir<any>(`/compras/${compraId}/factura`, { method: 'PATCH', body: JSON.stringify(datos) }, 'Error al registrar la factura');

export const conciliarCompra = (compraId: number, motivo: string) =>
    pedir<any>(`/compras/${compraId}/conciliar`, { method: 'POST', body: JSON.stringify({ motivo }) }, 'Error al conciliar la compra');
