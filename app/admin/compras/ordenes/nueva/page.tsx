'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import PageHeader from '@/components/ui/PageHeader';
import { crearOrdenCompra, emitirOrdenCompra, OrdenCompraCreate } from '@/lib/api/ordenesCompra';
import OrdenCompraForm from '../OrdenCompraForm';

export default function NuevaOrdenCompraPage() {
    const router = useRouter();
    const [guardando, setGuardando] = useState(false);

    async function guardar(datos: OrdenCompraCreate, emitir: boolean) {
        setGuardando(true);
        try {
            const oc = await crearOrdenCompra(datos);
            if (emitir) await emitirOrdenCompra(oc.id);
            router.push(`/admin/compras/ordenes/${oc.id}`);
        } catch (e: any) {
            alert(e.message);
            setGuardando(false);
        }
    }

    return (
        <div>
            <PageHeader title="Nueva orden de compra" />
            <OrdenCompraForm guardando={guardando} onGuardar={guardar} onCancelar={() => router.push('/admin/compras/ordenes')} />
        </div>
    );
}
