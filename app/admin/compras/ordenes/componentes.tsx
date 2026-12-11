'use client';

import { EstadoOC, ETIQUETA_ESTADO_OC } from '@/lib/api/ordenesCompra';

const COLOR_ESTADO: Record<EstadoOC, string> = {
    BORRADOR: 'bg-slate-700 text-slate-200',
    EMITIDA: 'bg-blue-900 text-blue-300',
    RECIBIDA_PARCIAL: 'bg-yellow-900 text-yellow-300',
    RECIBIDA: 'bg-green-900 text-green-300',
    CERRADA: 'bg-purple-900 text-purple-300',
    ANULADA: 'bg-red-900 text-red-300',
};

export function EstadoOCBadge({ estado }: { estado: EstadoOC }) {
    return (
        <span className={`px-2 py-1 rounded text-xs font-bold whitespace-nowrap ${COLOR_ESTADO[estado] || 'bg-slate-700 text-white'}`}>
            {ETIQUETA_ESTADO_OC[estado] || estado}
        </span>
    );
}

export function fechaCorta(valor: string | null | undefined): string {
    if (!valor) return '-';
    // Fechas sin hora (AAAA-MM-DD) se muestran tal cual, sin correr por zona horaria
    if (/^\d{4}-\d{2}-\d{2}$/.test(valor)) {
        const [a, m, d] = valor.split('-');
        return `${d}-${m}-${a}`;
    }
    return new Date(valor).toLocaleDateString('es-CL');
}

export function clp(valor: number | null | undefined): string {
    return `$${Math.round(valor || 0).toLocaleString('es-CL')}`;
}

export function cantidad(valor: number | null | undefined): string {
    return (valor ?? 0).toLocaleString('es-CL', { maximumFractionDigits: 3 });
}
