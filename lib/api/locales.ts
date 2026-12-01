import { AuthService } from '../auth';
import { errorDeRespuesta } from './errores';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';

export interface Local {
  id: number;
  codigo: string;
  nombre: string;
  direccion?: string;
  activo?: boolean;
  es_local_fabricacion?: boolean;
  /** null = acepta todos los medios activos; lista = solo esos (add-medios-pago-por-local) */
  medios_pago_ids?: number[] | null;
}

export interface LocalCreate {
  nombre: string;
  direccion?: string;
  activo?: boolean;
  es_local_fabricacion?: boolean;
  medios_pago_ids?: number[] | null;
}

export interface LocalUpdate {
  nombre?: string;
  direccion?: string;
  activo?: boolean;
  es_local_fabricacion?: boolean;
  medios_pago_ids?: number[] | null;
}

/** Medios de pago que acepta el local (activos ∩ permitidos). Mismo formato que /api/config/medios-pago. */
export async function getMediosPagoLocal(localId: number): Promise<any[]> {
  const response = await fetch(`${API_URL}/api/locales/${localId}/medios-pago`, {
    headers: AuthService.getAuthHeaders(),
  });
  if (!response.ok) throw await errorDeRespuesta(response, 'Error al obtener medios de pago del local');
  return response.json();
}

export async function getLocales(): Promise<Local[]> {
  const response = await fetch(`${API_URL}/api/locales/`, {
    headers: AuthService.getAuthHeaders(),
  });
  if (!response.ok) throw new Error('Error al obtener locales');
  return response.json();
}

export async function getLocal(id: number): Promise<Local> {
  const response = await fetch(`${API_URL}/api/locales/${id}`, {
    headers: AuthService.getAuthHeaders(),
  });
  if (!response.ok) throw new Error('Error al obtener local');
  return response.json();
}

export async function createLocal(data: LocalCreate): Promise<Local> {
  const response = await fetch(`${API_URL}/api/locales/`, {
    method: 'POST',
    headers: AuthService.getAuthHeaders(),
    body: JSON.stringify(data),
  });
  if (!response.ok) throw await errorDeRespuesta(response, 'Error al crear local');
  return response.json();
}

export async function updateLocal(id: number, data: LocalUpdate): Promise<Local> {
  const response = await fetch(`${API_URL}/api/locales/${id}`, {
    method: 'PUT',
    headers: AuthService.getAuthHeaders(),
    body: JSON.stringify(data),
  });
  if (!response.ok) throw await errorDeRespuesta(response, 'Error al actualizar local');
  return response.json();
}

export async function deleteLocal(id: number): Promise<void> {
  const response = await fetch(`${API_URL}/api/locales/${id}`, {
    method: 'DELETE',
    headers: AuthService.getAuthHeaders(),
  });
  if (!response.ok) throw await errorDeRespuesta(response, 'Error al eliminar local');
}

