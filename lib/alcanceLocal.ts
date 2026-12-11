import type { User } from './auth';

/**
 * Regla de alcance por local del módulo Inventario (change OpenSpec fme-backend: add-inventario-alcance-por-local).
 * Debe coincidir con `utils/alcance_local.py` del backend.
 *
 * Devuelve null si el usuario tiene alcance total (superadmin, rol admin o sin local asignado);
 * si no, el id del único local sobre el que puede operar.
 */
/** Superadmin o rol "admin". Debe coincidir con `es_admin` de `utils/alcance_local.py`. */
export function esAdmin(user: User | null | undefined): boolean {
  return !!user && (!!user.is_superadmin || user.role?.nombre?.toLowerCase() === 'admin');
}

export function localDeAlcance(user: User | null | undefined): number | null {
  if (!user) return null;
  if (esAdmin(user) || !user.local_defecto_id) return null;
  return user.local_defecto_id;
}
