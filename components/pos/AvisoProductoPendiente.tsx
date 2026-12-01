// Aviso al abandonar un producto seleccionado que no se agregó al carrito.
// Agregar = opción por defecto (Enter), Descartar, Esc = cancelar.
import { useEffect, useRef } from 'react';
import { ExclamationTriangleIcon } from '@heroicons/react/24/outline';

interface AvisoProductoPendienteProps {
  nombre: string;
  cantidad: string;
  esPeso: boolean;
  /** Nombre del producto que se quiere seleccionar; null si se va al carrito */
  destino: string | null;
  puedeAgregar: boolean;
  procesando: boolean;
  onAgregar: () => void;
  onDescartar: () => void;
  onCancelar: () => void;
}

export function AvisoProductoPendiente({
  nombre,
  cantidad,
  esPeso,
  destino,
  puedeAgregar,
  procesando,
  onAgregar,
  onDescartar,
  onCancelar,
}: AvisoProductoPendienteProps) {
  const agregarRef = useRef<HTMLButtonElement>(null);
  const descartarRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    (puedeAgregar ? agregarRef.current : descartarRef.current)?.focus();
  }, [puedeAgregar]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onCancelar();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onCancelar]);

  const cantidadTexto = esPeso ? `${cantidad} kg` : `${cantidad} unid.`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="aviso-pendiente-titulo"
    >
      <div className="w-full max-w-md rounded-lg border border-amber-500/40 bg-slate-800 p-5 shadow-xl">
        <div className="mb-3 flex items-center gap-2 text-amber-300">
          <ExclamationTriangleIcon className="h-6 w-6" />
          <h3 id="aviso-pendiente-titulo" className="text-lg font-bold">Producto sin agregar</h3>
        </div>
        <p className="text-slate-200">
          <span className="font-semibold text-white">{nombre}</span> ({cantidadTexto}) no se ha agregado al carrito.
        </p>
        <p className="mt-1 text-sm text-slate-400">
          {destino ? `¿Qué hacemos antes de pasar a "${destino}"?` : '¿Qué hacemos antes de ir al carrito?'}
        </p>

        <div className="mt-5 flex flex-col gap-2 sm:flex-row-reverse">
          <button
            ref={agregarRef}
            type="button"
            onClick={onAgregar}
            disabled={!puedeAgregar || procesando}
            className="flex-1 rounded-lg bg-teal-600 px-4 py-3 font-medium text-white hover:bg-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-300 disabled:cursor-not-allowed disabled:bg-slate-600 disabled:text-slate-400"
          >
            {procesando ? 'Agregando…' : 'Agregar al carrito (Enter)'}
          </button>
          <button
            ref={descartarRef}
            type="button"
            onClick={onDescartar}
            disabled={procesando}
            className="flex-1 rounded-lg bg-slate-700 px-4 py-3 font-medium text-slate-200 hover:bg-slate-600 focus:outline-none focus:ring-2 focus:ring-slate-400"
          >
            Descartar
          </button>
        </div>
        <button
          type="button"
          onClick={onCancelar}
          disabled={procesando}
          className="mt-3 w-full text-center text-sm text-slate-400 hover:text-slate-200"
        >
          Cancelar (Esc) y seguir con {nombre}
        </button>
        {!puedeAgregar && (
          <p className="mt-2 text-center text-xs text-red-400">Caja cerrada: no se puede agregar al carrito.</p>
        )}
      </div>
    </div>
  );
}
