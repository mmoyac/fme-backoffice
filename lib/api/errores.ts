/**
 * Convierte el `detail` de un error de FastAPI en un texto legible.
 * FastAPI devuelve `detail` como string (HTTPException) o como lista de
 * errores de validación (422: [{ loc, msg, type }]). Sin esto, la lista
 * termina mostrándose como "[object Object]".
 */
export function mensajeError(detail: unknown, porDefecto: string): string {
    if (typeof detail === 'string' && detail.trim()) return detail;
    if (Array.isArray(detail)) {
        const lineas = detail
            .map((d: any) => {
                const campo = (d?.loc || []).filter((p: any) => p !== 'body').join('.');
                return campo ? `${campo}: ${d?.msg}` : d?.msg;
            })
            .filter(Boolean);
        if (lineas.length) return lineas.join('\n');
    }
    if (detail && typeof detail === 'object' && typeof (detail as any).message === 'string') {
        return (detail as any).message;
    }
    if (detail && typeof detail === 'object' && typeof (detail as any).mensaje === 'string') {
        return (detail as any).mensaje;
    }
    return porDefecto;
}

/**
 * Construye un Error a partir de una respuesta HTTP fallida, usando el
 * motivo que envía el backend (`detail`) o el mensaje por defecto.
 */
export async function errorDeRespuesta(response: Response, porDefecto: string): Promise<Error> {
    const body = await response.json().catch(() => null);
    return new Error(mensajeError(body?.detail, porDefecto));
}
