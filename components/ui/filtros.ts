/**
 * Estándar de filtros de listados (referencia: /admin/compras).
 * Fila alineada a la izquierda: búsqueda primero (`w-full sm:w-72`), luego selectores,
 * casillas y al final "Limpiar filtros" (solo si hay alguno activo).
 */
export const filtroInputCls = 'bg-slate-800 border border-slate-600 rounded px-3 py-2 text-white text-sm';

/** Contenedor de la fila de filtros cuando no se usa `PageHeader`. */
export const filtroFilaCls = 'flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center';

export const limpiarFiltrosCls = 'text-sm text-gray-300 hover:text-white underline';
