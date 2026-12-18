/**
 * Fecha de una compra para mostrar o filtrar.
 *
 * Las compras ingresadas con solo fecha se guardan a medianoche UTC (2026-12-15T00:00:00Z):
 * convertidas a hora de Chile caerían el día anterior, así que se toma la fecha tal cual.
 * Las que traen hora real (registradas "ahora") se llevan a la fecha de Chile.
 */
const TZ = 'America/Santiago';

/** 'YYYY-MM-DD' de la compra, o '' si no hay fecha. */
export function fechaCompraISO(valor?: string | null): string {
    if (!valor) return '';
    const soloFecha = valor.length === 10 || /T00:00:00(\.0+)?(Z|[+-]00:?00)?$/.test(valor);
    if (soloFecha) return valor.slice(0, 10);
    const d = new Date(valor);
    return isNaN(d.getTime()) ? valor.slice(0, 10) : d.toLocaleDateString('en-CA', { timeZone: TZ });
}

/** 'dd-mm-aaaa' de la compra, o '-' si no hay fecha. */
export function fechaCompraCL(valor?: string | null): string {
    const iso = fechaCompraISO(valor);
    return iso ? iso.split('-').reverse().join('-') : '-';
}
