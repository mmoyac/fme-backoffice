'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import PageHeader from '@/components/ui/PageHeader';
import { getRecepcionesPendientes, RecepcionPendiente } from '@/lib/api/ordenesCompra';
import { fechaCorta } from '../ordenes/componentes';

export default function RecepcionMercaderiaPage() {
    const [pendientes, setPendientes] = useState<RecepcionPendiente[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        getRecepcionesPendientes().then(setPendientes).catch(e => setError(e.message)).finally(() => setLoading(false));
    }, []);

    return (
        <div>
            <PageHeader title="Recepción de mercadería" />
            <p className="text-sm text-gray-400 mb-4">
                Elige la orden de compra del proveedor que llegó y cuenta lo que trae. Solo entra al stock lo que registres como recibido.
            </p>
            {loading && <div className="text-gray-300">Cargando...</div>}
            {error && <div className="text-red-400">{error}</div>}
            {!loading && !error && pendientes.length === 0 && (
                <div className="bg-slate-800 rounded-xl p-6 text-gray-300">
                    No hay órdenes de compra pendientes de recibir en tu local. Si llegó un proveedor sin orden, avisa al administrador antes de recibir.
                </div>
            )}
            <div className="grid gap-3 md:grid-cols-2">
                {pendientes.map(p => (
                    <Link key={p.orden_compra_id} href={`/admin/compras/recepcion/${p.orden_compra_id}`}
                        className="block bg-slate-800 hover:bg-slate-700 rounded-xl p-4 border border-slate-700 transition-colors">
                        <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                                <div className="text-white text-lg font-semibold break-words">{p.proveedor_nombre}</div>
                                <div className="text-primary font-semibold">{p.codigo}</div>
                                <div className="text-sm text-gray-400">
                                    {p.local_nombre} · entrega {fechaCorta(p.fecha_entrega_esperada)}
                                </div>
                            </div>
                            <div className="text-right shrink-0 space-y-1">
                                {p.recepcion_en_revision_id
                                    ? <span className="px-2 py-1 rounded text-xs font-bold bg-yellow-900 text-yellow-300">Reconteo pendiente</span>
                                    : p.estado === 'RECIBIDA_PARCIAL'
                                        ? <span className="px-2 py-1 rounded text-xs font-bold bg-blue-900 text-blue-300">Recibida en parte</span>
                                        : null}
                                <div className="text-primary text-sm">Recibir →</div>
                            </div>
                        </div>
                    </Link>
                ))}
            </div>
        </div>
    );
}
