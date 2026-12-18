// Pre-venta a clientes y plan de producción (change OpenSpec fme-backend: add-preventa-clientes-masas).
// La pre-venta es un pedido con fecha comprometida; no descuenta stock hasta entregarse.
import { AuthService } from '../auth';
import { mensajeError } from './errores';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';

export type EstadoPreventa = 'PREVENTA' | 'EN_PREPARACION' | 'LISTO' | 'EN_RUTA' | 'ENTREGADO' | 'CANCELADO';
export type Modalidad = 'RETIRO' | 'DESPACHO';

export interface ItemPreventa {
    id: number | null;
    producto_id: number;
    producto_nombre: string | null;
    sku: string | null;
    cantidad: number;
    precio_unitario_venta: number;
    subtotal: number;
}

export interface PagoPreventa {
    id: number;
    tipo: 'ABONO' | 'SALDO' | 'DEVOLUCION';
    monto: number;
    medio_pago_id: number;
    medio_pago_nombre: string | null;
    fecha: string;
    en_caja: boolean;
    observaciones: string | null;
}

export interface Preventa {
    id: number;
    numero_pedido: string;
    estado: EstadoPreventa;
    estado_nombre: string | null;
    cliente_id: number;
    cliente_nombre: string | null;
    cliente_telefono: string | null;
    local_id: number;
    local_nombre: string | null;
    modalidad_entrega: Modalidad;
    fecha_pedido: string;
    fecha_compromiso: string;
    fecha_entrega: string | null;
    comuna_entrega: string | null;
    direccion_entrega: string | null;
    costo_delivery: number | null;
    notas: string | null;
    notas_admin: string | null;
    monto_total: number;
    total_a_pagar: number;
    pagado: number;
    saldo: number;
    es_pagado: boolean;
    medio_pago_id: number | null;
    medio_pago_nombre: string | null;
    a_credito: boolean; // medio a plazo: el saldo pasa a cobro pendiente al entregar
    hoja_ruta_id: number | null; // hoja de ruta en que va (solo despacho)
    items: ItemPreventa[];
    pagos: PagoPreventa[];
}

export interface ConfigPreventa {
    hora_corte: string;
    local_produccion_id: number | null;
    local_produccion_nombre: string | null;
    local_produccion_configurado: number | null;
    primera_fecha_abierta: string;
    es_admin: boolean;
}

export interface PagoIn { monto: number; medio_pago_id: number; tipo?: 'ABONO' | 'SALDO'; observaciones?: string }

export interface PreventaCreate {
    cliente_id: number;
    local_id: number;
    medio_pago_id: number; // forma de pago acordada (obligatoria)
    modalidad_entrega: Modalidad;
    fecha_compromiso: string; // ISO con zona
    items: { producto_id: number; cantidad: number }[];
    notas?: string;
    direccion_entrega?: string;
    comuna_entrega?: string;
    confirma_comuna?: boolean; // Mapbox no verificó la dirección: el usuario confirma la comuna
    abono?: PagoIn;
}

/** Comunas con despacho (tarifas activas). Sin comunas, solo retiro en tienda. */
export interface OpcionesEntrega {
    comunas: { comuna: string; costo: number }[];
    monto_minimo_gratis: number | null;
}

export interface LineaPlan {
    producto_id: number;
    nombre: string;
    sku: string | null;
    unidad_medida_id: number | null;
    demanda: number;
    stock: number;
    sugerido: number;
    cubierto: boolean;
    tiene_receta: boolean;
    por_local: { local_id: number; local_nombre: string | null; cantidad: number }[];
}

export interface InsumoPlan {
    producto_id: number;
    nombre: string;
    sku: string | null;
    unidad: string | null;
    requerido: number;
    disponible: number;
    faltante: number;
    por_unidad: Record<string, number>; // consumo por unidad de cada producto (id → cantidad)
}

export interface PlanProduccion {
    fecha: string;
    local_produccion_id: number;
    local_produccion_nombre: string;
    hora_corte: string;
    corte_pasado: boolean;
    pedido_ids: number[];
    cantidad_preventas: number;
    lineas: LineaPlan[];
    insumos: InsumoPlan[];
    ordenes_generadas: { id: number; estado: string; fecha_programada: string }[];
}

async function pedir<T>(ruta: string, init: RequestInit, mensaje: string): Promise<T> {
    const res = await fetch(`${API_URL}/api${ruta}`, {
        ...init,
        headers: { ...AuthService.getAuthHeaders(), 'Content-Type': 'application/json', ...(init.headers || {}) },
    });
    if (!res.ok) {
        const error = await res.json().catch(() => ({}));
        throw new Error(mensajeError(error.detail, mensaje));
    }
    return res.json();
}

const post = (ruta: string, body: unknown, mensaje: string) =>
    pedir<Preventa>(ruta, { method: 'POST', body: JSON.stringify(body) }, mensaje);

export const getOpcionesEntrega = () => pedir<OpcionesEntrega>('/preventa-clientes/opciones-entrega', {}, 'Error al cargar las comunas con despacho');
export const getConfigPreventa = () => pedir<ConfigPreventa>('/preventa-clientes/config', {}, 'Error al cargar la configuración');

export const guardarConfigPreventa = (datos: { hora_corte?: string; local_produccion_id?: number }) =>
    pedir<ConfigPreventa>('/preventa-clientes/config', { method: 'PUT', body: JSON.stringify(datos) }, 'Error al guardar la configuración');

export function getPreventas(f: { fecha_desde?: string; fecha_hasta?: string; local_id?: number; estado?: string; q?: string } = {}) {
    const qs = new URLSearchParams();
    Object.entries(f).forEach(([k, v]) => { if (v !== undefined && v !== '' && v !== null) qs.set(k, String(v)); });
    return pedir<Preventa[]>(`/preventa-clientes/?${qs}`, {}, 'Error al cargar las pre-ventas');
}

export const getPreventa = (id: number) => pedir<Preventa>(`/preventa-clientes/${id}`, {}, 'Error al cargar la pre-venta');

export const crearPreventa = (datos: PreventaCreate) => post('/preventa-clientes/', datos, 'Error al crear la pre-venta');

export const editarPreventa = (id: number, datos: Partial<Omit<PreventaCreate, 'cliente_id' | 'local_id' | 'abono'>>) =>
    pedir<Preventa>(`/preventa-clientes/${id}`, { method: 'PUT', body: JSON.stringify(datos) }, 'Error al editar la pre-venta');

export const registrarPagoPreventa = (id: number, pago: PagoIn) =>
    post(`/preventa-clientes/${id}/pagos`, pago, 'Error al registrar el pago');

export const marcarPreventaLista = (id: number) => post(`/preventa-clientes/${id}/listo`, {}, 'Error al marcar como lista');

export const entregarPreventa = (id: number, datos: { pago_saldo?: PagoIn; retirado_por_nombre?: string; retirado_por_rut?: string; nota?: string }) =>
    post(`/preventa-clientes/${id}/entregar`, datos, 'Error al entregar la pre-venta');

export const cancelarPreventa = (id: number, datos: { motivo: string; devolver: boolean; medio_pago_id?: number }) =>
    post(`/preventa-clientes/${id}/cancelar`, datos, 'Error al cancelar la pre-venta');

/** Abre el comprobante imprimible en una ventana nueva (el HTML se pide con el token). */
export async function abrirComprobantePreventa(id: number): Promise<void> {
    const ventana = window.open('', '_blank');
    const res = await fetch(`${API_URL}/api/preventa-clientes/${id}/comprobante`, { headers: AuthService.getAuthHeaders() });
    if (!res.ok) {
        ventana?.close();
        const error = await res.json().catch(() => ({}));
        throw new Error(mensajeError(error.detail, 'Error al generar el comprobante'));
    }
    const html = await res.text();
    if (ventana) {
        ventana.document.open();
        ventana.document.write(html);
        ventana.document.close();
    }
}

/** Precio vigente por producto en un local (el backend recalcula el total al guardar). */
export async function getPreciosLocal(localId: number): Promise<Record<number, number>> {
    const lista = await pedir<{ producto_id: number; monto_precio: number; fecha_vigencia: string }[]>(
        `/precios/?local_id=${localId}`, {}, 'Error al cargar los precios del local');
    const out: Record<number, { p: number; f: string }> = {};
    for (const pr of lista) {
        if (!out[pr.producto_id] || (pr.fecha_vigencia || '') >= out[pr.producto_id].f) out[pr.producto_id] = { p: pr.monto_precio, f: pr.fecha_vigencia || '' };
    }
    return Object.fromEntries(Object.entries(out).map(([k, v]) => [Number(k), v.p]));
}

export const getPlanProduccion = (fecha: string) =>
    pedir<PlanProduccion>(`/plan-produccion/?fecha=${fecha}`, {}, 'Error al cargar el plan de producción');

export const generarOpsPlan = (datos: { fecha: string; lineas: { producto_id: number; cantidad: number }[]; pedido_ids: number[]; notas?: string }) =>
    pedir<{ orden_id: number | null; preventas: number; estado_preventas: string }>(
        '/plan-produccion/generar', { method: 'POST', body: JSON.stringify(datos) }, 'Error al generar la orden de producción');
