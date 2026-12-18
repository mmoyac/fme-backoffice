// Caja chica por local (add-compras-boleta-caja-chica).
// Saldo = cargas y ajustes vigentes − compras con boleta pagadas con la caja (lo calcula el backend).
import { AuthService } from '../auth';
import { mensajeError } from './errores';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';

export interface CajaChica {
    id: number;
    local_id: number;
    local_nombre?: string | null;
    nombre: string;
    fondo_asignado: number;
    activa: boolean;
    saldo: number;
    por_reponer: number;
    saldo_negativo: boolean;
}

export type TipoMovimientoCajaChica = 'CARGA' | 'AJUSTE';

export interface MovimientoCajaChica {
    id: number;
    tipo: TipoMovimientoCajaChica;
    fecha: string;
    monto: number;
    descripcion: string;
    anulado: boolean;
    anulado_motivo?: string | null;
    anulado_at?: string | null;
    created_at?: string | null;
}

export interface LineaRendicion {
    fecha: string;
    tipo: TipoMovimientoCajaChica | 'COMPRA';
    descripcion: string;
    monto: number; // con signo: las compras restan
    anulado: boolean;
    compra_id?: number | null;
    movimiento_id?: number | null;
    proveedor?: string | null;
    numero_documento?: string | null;
}

export interface Rendicion {
    caja: CajaChica;
    desde: string;
    hasta: string;
    saldo_inicial: number;
    lineas: LineaRendicion[];
    total_cargas: number;
    total_ajustes: number;
    total_compras: number;
    saldo_final: number;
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

export const getCajasChicas = () => pedir<CajaChica[]>('/cajas-chicas/', {}, 'Error al cargar las cajas chicas');

export const getCajaChicaDelLocal = (localId: number) =>
    pedir<CajaChica | null>(`/cajas-chicas/por-local/${localId}`, {}, 'Error al cargar la caja chica del local');

export const crearCajaChica = (datos: { local_id: number; nombre: string; fondo_asignado: number }) =>
    pedir<CajaChica>('/cajas-chicas/', { method: 'POST', body: JSON.stringify(datos) }, 'Error al crear la caja chica');

export const editarCajaChica = (id: number, datos: Partial<Pick<CajaChica, 'nombre' | 'fondo_asignado' | 'activa'>>) =>
    pedir<CajaChica>(`/cajas-chicas/${id}`, { method: 'PUT', body: JSON.stringify(datos) }, 'Error al guardar la caja chica');

export const getMovimientosCajaChica = (id: number) =>
    pedir<MovimientoCajaChica[]>(`/cajas-chicas/${id}/movimientos`, {}, 'Error al cargar los movimientos');

export const registrarMovimientoCajaChica = (
    id: number, datos: { tipo: TipoMovimientoCajaChica; fecha: string; monto: number; descripcion: string },
) => pedir<MovimientoCajaChica>(`/cajas-chicas/${id}/movimientos`, { method: 'POST', body: JSON.stringify(datos) },
    'Error al registrar el movimiento');

export const anularMovimientoCajaChica = (id: number, movId: number, motivo: string) =>
    pedir<MovimientoCajaChica>(`/cajas-chicas/${id}/movimientos/${movId}/anular`,
        { method: 'POST', body: JSON.stringify({ motivo }) }, 'Error al anular el movimiento');

export const getRendicion = (id: number, desde: string, hasta: string) =>
    pedir<Rendicion>(`/cajas-chicas/${id}/rendicion?desde=${desde}&hasta=${hasta}`, {}, 'Error al cargar la rendición');

export async function descargarRendicionExcel(id: number, desde: string, hasta: string): Promise<void> {
    const res = await fetch(`${API_URL}/api/cajas-chicas/${id}/rendicion/excel?desde=${desde}&hasta=${hasta}`, {
        headers: AuthService.getAuthHeaders(),
    });
    if (!res.ok) {
        const error = await res.json().catch(() => ({}));
        throw new Error(mensajeError(error.detail, 'Error al exportar la rendición'));
    }
    const disp = res.headers.get('Content-Disposition') || '';
    const nombre = /filename="?([^"]+)"?/.exec(disp)?.[1] || 'rendicion_caja_chica.xlsx';
    const url = URL.createObjectURL(await res.blob());
    const a = document.createElement('a');
    a.href = url;
    a.download = nombre;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}
