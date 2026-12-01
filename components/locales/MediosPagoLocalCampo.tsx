'use client';
// Selector "Medios de pago aceptados" de un local (change add-medios-pago-por-local).
// value: null = acepta todos los medios activos; lista = solo esos (no puede quedar vacía).
import { useEffect, useState } from 'react';
import { obtenerMediosPago } from '@/lib/api/configuracion';

export function mediosPagoLocalInvalido(value: number[] | null | undefined): boolean {
  return Array.isArray(value) && value.length === 0;
}

export default function MediosPagoLocalCampo({
  value,
  onChange,
}: {
  value: number[] | null | undefined;
  onChange: (v: number[] | null) => void;
}) {
  const [medios, setMedios] = useState<{ id: number; nombre: string }[]>([]);
  const [error, setError] = useState<string | null>(null);
  const restringido = Array.isArray(value);

  useEffect(() => {
    obtenerMediosPago(true)
      .then((m: any[]) => setMedios(m))
      .catch(() => setError('No se pudieron cargar los medios de pago'));
  }, []);

  const alternar = (id: number) => {
    const actual = value ?? [];
    onChange(actual.includes(id) ? actual.filter(x => x !== id) : [...actual, id].sort((a, b) => a - b));
  };

  return (
    <fieldset className="rounded-lg border border-slate-600 p-3 space-y-2" data-testid="medios-pago-local">
      <legend className="px-1 text-sm font-medium text-gray-300">Medios de pago aceptados</legend>
      <div className="flex flex-wrap gap-4 text-sm">
        <label className="flex items-center gap-2 text-gray-200 cursor-pointer">
          <input type="radio" name="medios-pago-modo" checked={!restringido} onChange={() => onChange(null)} />
          Todos
        </label>
        <label className="flex items-center gap-2 text-gray-200 cursor-pointer">
          <input
            type="radio"
            name="medios-pago-modo"
            checked={restringido}
            onChange={() => onChange(medios.map(m => m.id))}
          />
          Solo los seleccionados
        </label>
      </div>

      {restringido && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1 pt-1">
          {medios.map(m => (
            <label key={m.id} className="flex items-center gap-2 text-sm text-gray-300 cursor-pointer">
              <input type="checkbox" checked={value!.includes(m.id)} onChange={() => alternar(m.id)} />
              {m.nombre}
            </label>
          ))}
        </div>
      )}

      {mediosPagoLocalInvalido(value) && (
        <p className="text-xs text-red-400">Marca al menos un medio de pago o elige &quot;Todos&quot;.</p>
      )}
      {error && <p className="text-xs text-red-400">{error}</p>}
      <p className="text-xs text-gray-500">
        {restringido
          ? 'El POS de este local solo ofrecerá los medios marcados. Un medio de pago nuevo no se agrega solo a los locales restringidos.'
          : 'El POS de este local ofrece todos los medios de pago activos.'}
      </p>
    </fieldset>
  );
}
