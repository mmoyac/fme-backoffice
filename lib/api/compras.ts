import { AuthService } from '../auth';
import { mensajeError } from './errores';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';

// ============================================================================
// Tipos de Proveedor
// ============================================================================

export interface TipoProveedor {
    id: number;
    codigo: string;
    nombre: string;
    descripcion?: string;
    activo: boolean;
}

export interface TipoProveedorCreate {
    codigo: string;
    nombre: string;
    descripcion?: string;
    activo?: boolean;
}

export async function getTiposProveedor(): Promise<TipoProveedor[]> {
    const response = await fetch(`${API_URL}/api/maestras/tipos-proveedor`, {
        headers: AuthService.getAuthHeaders(),
    });
    if (!response.ok) throw new Error('Error al cargar tipos de proveedor');
    return response.json();
}

export async function createTipoProveedor(tipo: TipoProveedorCreate): Promise<TipoProveedor> {
    const response = await fetch(`${API_URL}/api/maestras/tipos-proveedor`, {
        method: 'POST',
        headers: AuthService.getAuthHeaders(),
        body: JSON.stringify(tipo),
    });
    if (!response.ok) {
        const error = await response.json();
        throw new Error(mensajeError(error.detail, 'Error al crear tipo de proveedor'));
    }
    return response.json();
}

export async function updateTipoProveedor(id: number, tipo: Partial<TipoProveedorCreate>): Promise<TipoProveedor> {
    const response = await fetch(`${API_URL}/api/maestras/tipos-proveedor/${id}`, {
        method: 'PUT',
        headers: AuthService.getAuthHeaders(),
        body: JSON.stringify(tipo),
    });
    if (!response.ok) {
        const error = await response.json();
        throw new Error(mensajeError(error.detail, 'Error al actualizar tipo de proveedor'));
    }
    return response.json();
}

export async function deleteTipoProveedor(id: number): Promise<void> {
    const response = await fetch(`${API_URL}/api/maestras/tipos-proveedor/${id}`, {
        method: 'DELETE',
        headers: AuthService.getAuthHeaders(),
    });
    if (!response.ok) {
        const error = await response.json();
        throw new Error(mensajeError(error.detail, 'Error al eliminar tipo de proveedor'));
    }
}

// ============================================================================
// Proveedores
// ============================================================================

export interface Proveedor {
    id: number;
    nombre: string;
    rut?: string;
    contacto?: string;
    email?: string;
    telefono?: string;
    direccion?: string;
    tipo_proveedor_id?: number | null;
    tipo_proveedor?: TipoProveedor | null;
    activo: boolean;
    plazo_pago_dias?: number;
}

export interface ProveedorCreate {
    nombre: string;
    rut?: string;
    contacto?: string;
    email?: string;
    telefono?: string;
    direccion?: string;
    tipo_proveedor_id?: number | null;
    activo?: boolean;
    plazo_pago_dias?: number;
}

export async function getProveedores(): Promise<Proveedor[]> {
    const response = await fetch(`${API_URL}/api/compras/proveedores`, {
        headers: AuthService.getAuthHeaders(),
    });
    if (!response.ok) throw new Error('Error al cargar proveedores');
    return response.json();
}

export async function createProveedor(proveedor: ProveedorCreate): Promise<Proveedor> {
    const response = await fetch(`${API_URL}/api/compras/proveedores`, {
        method: 'POST',
        headers: AuthService.getAuthHeaders(),
        body: JSON.stringify(proveedor),
    });
    if (!response.ok) {
        const error = await response.json();
        throw new Error(mensajeError(error.detail, 'Error al crear proveedor'));
    }
    return response.json();
}

export async function updateProveedor(id: number, proveedor: Partial<ProveedorCreate>): Promise<Proveedor> {
    const response = await fetch(`${API_URL}/api/compras/proveedores/${id}`, {
        method: 'PUT',
        headers: AuthService.getAuthHeaders(),
        body: JSON.stringify(proveedor),
    });
    if (!response.ok) {
        const error = await response.json();
        throw new Error(mensajeError(error.detail, 'Error al actualizar proveedor'));
    }
    return response.json();
}

export async function deleteProveedor(id: number): Promise<void> {
    const response = await fetch(`${API_URL}/api/compras/proveedores/${id}`, {
        method: 'DELETE',
        headers: AuthService.getAuthHeaders(),
    });
    if (!response.ok) {
        const error = await response.json();
        throw new Error(mensajeError(error.detail, 'Error al eliminar proveedor'));
    }
}

// ============================================================================
// Compras
// ============================================================================

export interface DetalleCompra {
    producto_id: number;
    cantidad: number;
    precio_unitario: number;
}

export interface DetalleCompraRead extends DetalleCompra {
    id: number;
    producto_nombre?: string;
    /** Devuelto al proveedor, en unidad de compra (add-devolucion-nota-credito-proveedor) */
    cantidad_devuelta?: number;
}

export interface CompraCreate {
    proveedor_id: number;
    local_id: number;
    fecha_compra?: string;
    numero_documento?: string;
    tipo_documento_id: number;
    notas?: string;
    detalles: DetalleCompra[];
    /** Total de la factura con IVA (solo FAC/ND; si se omite = monto de la compra) */
    total_documento?: number | null;
    /** YYYY-MM-DD (solo FAC/ND; si se omite = fecha + plazo del proveedor) */
    fecha_vencimiento?: string | null;
}

// ---- Cuentas por pagar (add-cuentas-por-pagar-compras) ----

export type EstadoPagoCompra = 'PENDIENTE' | 'PARCIAL' | 'VENCIDA' | 'PAGADA' | 'PAGADA_HISTORICA' | 'NO_APLICA';

/** Documentos de compra que generan deuda con el proveedor. */
export const CODIGOS_DOC_CON_DEUDA = ['FAC', 'ND'];

export const ESTADO_PAGO_LABEL: Record<EstadoPagoCompra, string> = {
    PENDIENTE: 'Pendiente',
    PARCIAL: 'Pago parcial',
    VENCIDA: 'Vencida',
    PAGADA: 'Pagada',
    PAGADA_HISTORICA: 'Pagada (histórica)',
    NO_APLICA: 'No aplica',
};

export const ESTADO_PAGO_CLASE: Record<EstadoPagoCompra, string> = {
    PENDIENTE: 'bg-amber-900/40 text-amber-300 border-amber-500/40',
    PARCIAL: 'bg-sky-900/40 text-sky-300 border-sky-500/40',
    VENCIDA: 'bg-red-900/40 text-red-300 border-red-500/40',
    PAGADA: 'bg-emerald-900/40 text-emerald-300 border-emerald-500/40',
    PAGADA_HISTORICA: 'bg-slate-700 text-slate-300 border-slate-500',
    NO_APLICA: 'bg-slate-800 text-slate-500 border-slate-600',
};

export interface PagoCompraCreate {
    fecha: string;
    monto: number;
    medio_pago_id: number;
    referencia?: string;
    notas?: string;
}

export interface PagoCompra extends PagoCompraCreate {
    id: number;
    medio_pago_nombre?: string | null;
    anulado: boolean;
    anulado_at?: string | null;
    created_at?: string | null;
}

export interface CompraPorPagar {
    id: number;
    proveedor_id: number;
    proveedor_nombre?: string | null;
    local_id: number;
    tipo_documento_codigo?: string | null;
    numero_documento?: string | null;
    fecha_compra?: string | null;
    fecha_vencimiento?: string | null;
    dias_para_vencer?: number | null;
    estado: string;
    estado_pago: EstadoPagoCompra;
    /** Total de la factura */
    total_documento: number;
    monto_pagado: number;
    saldo: number;
    // Notas de crédito de proveedor (add-devolucion-nota-credito-proveedor)
    total_nc?: number;
    /** Factura − NC registradas */
    deuda?: number;
    saldo_a_favor?: number;
    nc_pendientes?: number;
    monto_nc_pendiente?: number;
}

export interface ComprasPorPagarResponse {
    items: CompraPorPagar[];
    totales: { adeudado: number; vencido: number; por_vencer_7d: number; cantidad: number };
}

export interface Compra {
    id: number;
    proveedor_id: number;
    local_id: number;
    fecha_compra: string;
    numero_documento?: string;
    tipo_documento_id: number;
    tipo_documento_nombre?: string; // Para mostrar en UI si el backend lo incluye (requiere update en backend schema response si queremos nombre)
    monto_total: number;
    estado: string;
    notas?: string;
    detalles: DetalleCompraRead[];
    total_documento?: number | null;
    fecha_vencimiento?: string | null;
    proveedor_nombre?: string | null;
    tipo_documento_codigo?: string | null;
    pago_historico?: boolean;
    estado_pago: EstadoPagoCompra;
    monto_pagado: number;
    saldo: number;
    pagos: PagoCompra[];
    // Orden de compra de origen y conciliación de la factura (add-ordenes-de-compra)
    orden_compra_id?: number | null;
    orden_compra_codigo?: string | null;
    estado_conciliacion?: 'PENDIENTE_FACTURA' | 'CON_DIFERENCIA' | 'CONCILIADA' | null;
    diferencia_oc?: number | null;
    /** Aceptado a precio de la OC con IVA, menos lo devuelto */
    total_esperado_oc?: number | null;
    factura_registrada_at?: string | null;
    conciliacion_nota?: string | null;
    conciliada_at?: string | null;
    // Compra con boleta pagada con caja chica (add-compras-boleta-caja-chica)
    caja_chica_id?: number | null;
    caja_chica_nombre?: string | null;
    precios_con_iva?: boolean;
    // Notas de crédito y devoluciones a proveedor (add-devolucion-nota-credito-proveedor)
    total_factura?: number;
    total_nc?: number;
    saldo_a_favor?: number;
    nc_pendientes?: number;
    monto_nc_pendiente?: number;
    notas_credito_proveedor?: NotaCreditoProveedor[];
    devoluciones_proveedor?: DevolucionProveedor[];
}

// Compra con boleta pagada con la caja chica del local: precios CON IVA (ese es el costo).
// Queda recibida al instante, suma al stock y descuenta la caja chica.
export interface CompraBoletaCreate {
    proveedor_id: number;
    local_id: number;
    fecha_compra?: string;
    numero_documento?: string;
    notas?: string;
    detalles: { producto_id: number; cantidad: number; precio_unitario: number }[];
}

export async function registrarCompraBoleta(compra: CompraBoletaCreate): Promise<Compra> {
    const response = await fetch(`${API_URL}/api/compras/boleta`, {
        method: 'POST',
        headers: { ...AuthService.getAuthHeaders(), 'Content-Type': 'application/json' },
        body: JSON.stringify(compra),
    });
    return jsonOError(response, 'Error al registrar la compra con boleta');
}

export async function getCompras(): Promise<Compra[]> {
    const response = await fetch(`${API_URL}/api/compras/`, {
        headers: AuthService.getAuthHeaders(),
    });
    if (!response.ok) throw new Error('Error al cargar compras');
    return response.json();
}

export async function createCompra(compra: CompraCreate): Promise<Compra> {
    const response = await fetch(`${API_URL}/api/compras/`, {
        method: 'POST',
        headers: AuthService.getAuthHeaders(),
        body: JSON.stringify(compra),
    });
    if (!response.ok) {
        const error = await response.json();
        throw new Error(mensajeError(error.detail, 'Error al registrar compra'));
    }
    return response.json();
}

export async function getCompra(id: number): Promise<Compra> {
    const response = await fetch(`${API_URL}/api/compras/${id}`, {
        headers: AuthService.getAuthHeaders(),
    });
    if (!response.ok) throw new Error('Error al obtener compra');
    return response.json();
}

export async function updateCompra(id: number, compra: CompraCreate): Promise<Compra> {
    const response = await fetch(`${API_URL}/api/compras/${id}`, {
        method: 'PUT',
        headers: AuthService.getAuthHeaders(),
        body: JSON.stringify(compra),
    });
    if (!response.ok) {
        const error = await response.json();
        throw new Error(mensajeError(error.detail, 'Error al actualizar compra'));
    }
    return response.json();
}

export async function deleteCompra(id: number): Promise<void> {
    const response = await fetch(`${API_URL}/api/compras/${id}`, {
        method: 'DELETE',
        headers: AuthService.getAuthHeaders(),
    });
    if (!response.ok) {
        const error = await response.json();
        throw new Error(mensajeError(error.detail, 'Error al eliminar compra'));
    }
}

async function jsonOError<T>(response: Response, mensaje: string): Promise<T> {
    if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(mensajeError(error.detail, mensaje));
    }
    return response.json();
}

export async function getComprasPorPagar(params: {
    proveedor_id?: number;
    estado?: EstadoPagoCompra;
    incluir_pagadas?: boolean;
    con_nc_pendiente?: boolean;
} = {}): Promise<ComprasPorPagarResponse> {
    const qs = new URLSearchParams();
    if (params.proveedor_id) qs.set('proveedor_id', String(params.proveedor_id));
    if (params.estado) qs.set('estado', params.estado);
    if (params.incluir_pagadas) qs.set('incluir_pagadas', 'true');
    if (params.con_nc_pendiente) qs.set('con_nc_pendiente', 'true');
    const response = await fetch(`${API_URL}/api/compras/por-pagar${qs.toString() ? `?${qs}` : ''}`, {
        headers: AuthService.getAuthHeaders(),
    });
    return jsonOError(response, 'Error al cargar compras por pagar');
}

// Exportar a Excel las compras por pagar que se ven en pantalla (ids ya filtrados en el backoffice)
export async function descargarComprasPorPagarExcel(ids: number[]): Promise<void> {
    const res = await fetch(`${API_URL}/api/compras/por-pagar/excel`, {
        method: 'POST',
        headers: { ...AuthService.getAuthHeaders(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids }),
    });
    if (!res.ok) throw new Error('Error al exportar compras por pagar a Excel');
    const disp = res.headers.get('Content-Disposition') || '';
    const nombre = /filename="?([^"]+)"?/.exec(disp)?.[1] || 'compras_por_pagar.xlsx';
    const url = URL.createObjectURL(await res.blob());
    const a = document.createElement('a');
    a.href = url;
    a.download = nombre;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
}

// Exportar a Excel las compras que se ven en pantalla (ids ya filtrados en el backoffice):
// hoja "Compras" (cabeceras) y hoja "Detalle" (productos)
export async function descargarComprasExcel(ids: number[]): Promise<void> {
    const res = await fetch(`${API_URL}/api/compras/excel`, {
        method: 'POST',
        headers: { ...AuthService.getAuthHeaders(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids }),
    });
    if (!res.ok) throw new Error('Error al exportar compras a Excel');
    const disp = res.headers.get('Content-Disposition') || '';
    const nombre = /filename="?([^"]+)"?/.exec(disp)?.[1] || 'compras.xlsx';
    const url = URL.createObjectURL(await res.blob());
    const a = document.createElement('a');
    a.href = url;
    a.download = nombre;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
}

export async function registrarPagoCompra(compraId: number, pago: PagoCompraCreate): Promise<Compra> {
    const response = await fetch(`${API_URL}/api/compras/${compraId}/pagos`, {
        method: 'POST',
        headers: AuthService.getAuthHeaders(),
        body: JSON.stringify(pago),
    });
    return jsonOError(response, 'Error al registrar el pago');
}

export async function anularPagoCompra(compraId: number, pagoId: number): Promise<Compra> {
    const response = await fetch(`${API_URL}/api/compras/${compraId}/pagos/${pagoId}`, {
        method: 'DELETE',
        headers: AuthService.getAuthHeaders(),
    });
    return jsonOError(response, 'Error al anular el pago');
}

export async function reabrirPagoCompra(compraId: number): Promise<Compra> {
    const response = await fetch(`${API_URL}/api/compras/${compraId}/reabrir-pago`, {
        method: 'POST',
        headers: AuthService.getAuthHeaders(),
    });
    return jsonOError(response, 'Error al reabrir la compra');
}

export async function actualizarCuentaPorPagar(
    compraId: number,
    datos: { total_documento?: number; fecha_vencimiento?: string },
): Promise<Compra> {
    const response = await fetch(`${API_URL}/api/compras/${compraId}/cuenta-por-pagar`, {
        method: 'PATCH',
        headers: AuthService.getAuthHeaders(),
        body: JSON.stringify(datos),
    });
    return jsonOError(response, 'Error al actualizar la cuenta por pagar');
}

/** Fecha local YYYY-MM-DD + días (para proponer vencimientos). */
export function sumarDias(fechaISO: string, dias: number): string {
    const [y, m, d] = fechaISO.slice(0, 10).split('-').map(Number);
    const f = new Date(y, m - 1, d + dias);
    return `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, '0')}-${String(f.getDate()).padStart(2, '0')}`;
}

export async function recibirCompra(id: number): Promise<Compra> {
    const response = await fetch(`${API_URL}/api/compras/${id}/recibir`, {
        method: 'POST',
        headers: AuthService.getAuthHeaders(),
    });
    if (!response.ok) {
        const error = await response.json();
        throw new Error(mensajeError(error.detail, 'Error al recibir compra'));
    }
    return response.json();
}

// ============================================================================
// Notas de crédito y devoluciones a proveedor (add-devolucion-nota-credito-proveedor)
// ============================================================================

export type EstadoNCProveedor = 'PENDIENTE' | 'REGISTRADA' | 'DESCARTADA';
export type OrigenNCProveedor = 'RECHAZO_RECEPCION' | 'DEVOLUCION' | 'OTRO';

export const ORIGEN_NC_LABEL: Record<OrigenNCProveedor, string> = {
    RECHAZO_RECEPCION: 'Rechazo en recepción',
    DEVOLUCION: 'Devolución',
    OTRO: 'Otro',
};

export interface NotaCreditoProveedor {
    id: number;
    compra_id: number;
    proveedor_id: number;
    proveedor_nombre?: string | null;
    compra_numero_documento?: string | null;
    devolucion_id?: number | null;
    recepcion_oc_id?: number | null;
    origen: OrigenNCProveedor;
    estado: EstadoNCProveedor;
    monto_esperado?: number | null;
    /** Monto real con IVA (null mientras está pendiente) */
    monto_total?: number | null;
    numero_documento?: string | null;
    fecha_emision?: string | null;
    motivo?: string | null;
    motivo_descarte?: string | null;
    created_at?: string | null;
    registrada_at?: string | null;
    descartada_at?: string | null;
}

export interface DetalleDevolucionProveedor {
    id: number;
    producto_id: number;
    producto_nombre?: string | null;
    /** En unidad de compra */
    cantidad: number;
    precio_unitario: number;
    /** cantidad × factor de conversión */
    cantidad_inventario: number;
}

export interface DevolucionProveedor {
    id: number;
    compra_id: number;
    local_id: number;
    estado: 'REGISTRADA' | 'ANULADA';
    motivo: string;
    motivo_anulacion?: string | null;
    created_at?: string | null;
    creado_por_nombre?: string | null;
    anulada_at?: string | null;
    detalles: DetalleDevolucionProveedor[];
}

export interface DatosNotaCredito {
    numero_documento: string;
    fecha_emision?: string;
    monto_total: number;
}

function postJson(url: string, body: unknown) {
    return fetch(`${API_URL}${url}`, {
        method: 'POST',
        headers: AuthService.getAuthHeaders(),
        body: JSON.stringify(body),
    });
}

/** NC manual sobre la factura de la compra: queda registrada. */
export async function crearNotaCreditoProveedor(compraId: number, datos: DatosNotaCredito & { motivo?: string }): Promise<Compra> {
    return jsonOError(await postJson(`/api/compras/${compraId}/notas-credito`, datos), 'Error al registrar la nota de crédito');
}

/** Completa una NC pendiente con los datos del documento del proveedor. */
export async function registrarNotaCreditoPendiente(ncId: number, datos: DatosNotaCredito): Promise<Compra> {
    return jsonOError(await postJson(`/api/compras/notas-credito/${ncId}/registrar`, datos), 'Error al registrar la nota de crédito');
}

/** Descarta una NC pendiente o anula una registrada. */
export async function descartarNotaCredito(ncId: number, motivo: string): Promise<Compra> {
    return jsonOError(await postJson(`/api/compras/notas-credito/${ncId}/descartar`, { motivo }), 'Error al descartar la nota de crédito');
}

export async function getNotasCreditoProveedor(params: {
    estado?: EstadoNCProveedor; proveedor_id?: number; desde?: string; hasta?: string;
} = {}): Promise<NotaCreditoProveedor[]> {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => { if (v) qs.set(k, String(v)); });
    const response = await fetch(`${API_URL}/api/compras/notas-credito${qs.toString() ? `?${qs}` : ''}`, {
        headers: AuthService.getAuthHeaders(),
    });
    return jsonOError(response, 'Error al cargar las notas de crédito');
}

/** Devuelve al proveedor mercadería de una compra recibida (cantidades en unidad de compra). */
export async function crearDevolucionProveedor(
    compraId: number, datos: { motivo: string; lineas: { producto_id: number; cantidad: number }[] },
): Promise<Compra> {
    return jsonOError(await postJson(`/api/compras/${compraId}/devoluciones`, datos), 'Error al registrar la devolución');
}

export async function anularDevolucionProveedor(devolucionId: number, motivo: string): Promise<Compra> {
    return jsonOError(await postJson(`/api/compras/devoluciones/${devolucionId}/anular`, { motivo }), 'Error al anular la devolución');
}
