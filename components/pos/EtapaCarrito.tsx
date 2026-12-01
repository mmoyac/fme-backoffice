// Componente para la etapa de revisión del carrito
import { useEffect, useRef, useState } from 'react';
import { XMarkIcon, PencilIcon, ArrowLeftIcon, ArrowRightIcon, PlusIcon, MinusIcon, CheckIcon, ArrowUturnLeftIcon } from '@heroicons/react/24/outline';
import { calcularPrecioPorVolumen } from '@/lib/pos/precios';

interface EtapaCarritoProps {
  carrito: any[];
  eliminarDelCarrito: (itemId: string) => void;
  actualizarCantidadItem: (itemId: string, cantidad: number) => void;
  totalCarrito: number;
  onAnterior: () => void;
  onSiguiente: () => void;
  unidadesMedida?: any[];
}

export function EtapaCarrito({
  carrito,
  eliminarDelCarrito,
  actualizarCantidadItem,
  totalCarrito,
  onAnterior,
  onSiguiente,
  unidadesMedida = []
}: EtapaCarritoProps) {
  // Edición de cantidad: una línea a la vez, sin llamar a la API
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [cantidadEdit, setCantidadEdit] = useState('');
  const inputEditRef = useRef<HTMLInputElement>(null);

  const itemEditando = carrito.find(i => i.id === editandoId) || null;
  const esPeso = (item: any) => item?.tipo_venta_codigo === 'PESO_SUELTO';
  const stockItem = (item: any): number => item?.stock_disponible ?? Infinity;
  const paso = (item: any) => (esPeso(item) ? 0.1 : 1);
  const redondear = (item: any, v: number) => (esPeso(item) ? Math.round(v * 1000) / 1000 : Math.round(v));
  const cantidadValida = (item: any) => {
    const v = parseFloat(cantidadEdit);
    return Number.isFinite(v) && redondear(item, v) > 0;
  };

  useEffect(() => {
    if (editandoId) inputEditRef.current?.select();
  }, [editandoId]);

  const iniciarEdicion = (item: any) => {
    setEditandoId(item.id);
    setCantidadEdit(String(item.cantidad));
  };
  const cancelarEdicion = () => {
    setEditandoId(null);
    setCantidadEdit('');
  };
  const guardarEdicion = () => {
    if (!itemEditando || !cantidadValida(itemEditando)) return;
    actualizarCantidadItem(itemEditando.id, redondear(itemEditando, parseFloat(cantidadEdit)));
    cancelarEdicion();
  };
  const ajustar = (item: any, delta: number) => {
    const actual = parseFloat(cantidadEdit) || 0;
    const nuevo = redondear(item, Math.min(Math.max(0, actual + delta), stockItem(item)));
    setCantidadEdit(String(nuevo));
  };
  const escribir = (item: any, texto: string) => {
    if (texto === '') { setCantidadEdit(''); return; }
    const v = parseFloat(texto);
    if (!Number.isFinite(v)) return;
    setCantidadEdit(v > stockItem(item) ? String(stockItem(item)) : texto);
  };
  // Vista previa del precio por volumen para la cantidad en edición
  const preview = (item: any) => {
    const v = parseFloat(cantidadEdit);
    if (!Number.isFinite(v) || v <= 0) return null;
    const cant = redondear(item, v);
    const calc = calcularPrecioPorVolumen(item.precios, cant, unidadesMedida);
    const pu = calc ? calc.precioUnitario : item.precio_unitario;
    return { precioUnitario: pu, subtotal: Math.round(cant * pu) };
  };

  return (
    <div className="max-w-4xl mx-auto">
      {/* Header */}
      <div className="bg-slate-800 rounded-lg shadow-sm p-6 mb-6">
        <h2 className="text-2xl font-bold text-white mb-2">Revisar Carrito</h2>
        <p className="text-slate-400">Verifica los productos y cantidades antes de continuar</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Lista de productos en el carrito */}
        <div className="lg:col-span-2 space-y-4">
          {carrito.length > 0 ? (
            carrito.map((item) => (
              <div key={item.id} className="bg-slate-800 rounded-lg shadow-sm p-4">
                <div className="flex items-center justify-between">
                  {/* Información del producto */}
                  <div className="flex-1">
                    <h3 className="font-medium text-white mb-1">{item.nombre}</h3>
                    <p className="text-sm text-slate-400 mb-2">SKU: {item.sku}</p>
                    
                    {editandoId === item.id ? (
                      <div
                        className="flex flex-wrap items-center gap-2"
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') { e.preventDefault(); guardarEdicion(); }
                          if (e.key === 'Escape') { e.preventDefault(); cancelarEdicion(); }
                        }}
                      >
                        <button
                          type="button"
                          onClick={() => ajustar(item, -paso(item))}
                          disabled={(parseFloat(cantidadEdit) || 0) <= paso(item)}
                          className="w-9 h-9 bg-slate-700 hover:bg-slate-600 disabled:opacity-40 text-white rounded-lg flex items-center justify-center"
                          title="Restar"
                        >
                          <MinusIcon className="w-4 h-4" />
                        </button>
                        <input
                          ref={inputEditRef}
                          type="number"
                          value={cantidadEdit}
                          onChange={(e) => escribir(item, e.target.value)}
                          min="0"
                          step={esPeso(item) ? '0.1' : '1'}
                          className="w-24 text-center font-bold p-2 bg-slate-700 border border-slate-600 rounded-lg focus:ring-2 focus:ring-teal-500 text-white"
                          aria-label="Nueva cantidad"
                        />
                        <button
                          type="button"
                          onClick={() => ajustar(item, paso(item))}
                          disabled={(parseFloat(cantidadEdit) || 0) + paso(item) > stockItem(item)}
                          className="w-9 h-9 bg-slate-700 hover:bg-slate-600 disabled:opacity-40 disabled:cursor-not-allowed text-white rounded-lg flex items-center justify-center"
                          title="Sumar"
                        >
                          <PlusIcon className="w-4 h-4" />
                        </button>
                        <span className="text-xs text-slate-400">
                          {esPeso(item) ? 'kg' : 'unid.'}
                          {Number.isFinite(stockItem(item)) && ` · stock ${stockItem(item)}`}
                        </span>
                        {(() => {
                          const pv = preview(item);
                          return pv ? (
                            <span className="text-xs text-slate-300 w-full">
                              ${pv.precioUnitario.toLocaleString()} c/u → <span className="font-semibold text-teal-400">${pv.subtotal.toLocaleString()}</span>
                            </span>
                          ) : (
                            <span className="text-xs text-red-400 w-full">La cantidad debe ser mayor que 0 (para quitarlo usa ✕)</span>
                          );
                        })()}
                      </div>
                    ) : (
                    <div className="flex items-center space-x-4 text-sm">
                      <span className="text-slate-300">
                        {item.tipo_venta_codigo === 'PESO_SUELTO' ? 'Peso:' : 'Cantidad:'} 
                        <span className="font-medium ml-1">
                          {item.cantidad} {item.tipo_venta_codigo === 'PESO_SUELTO' ? 'kg' : 'unid.'}
                        </span>
                      </span>
                      
                      <span className="text-slate-300">
                        Precio: <span className="font-medium">${item.precio_unitario.toLocaleString()}</span>
                      </span>
                    </div>
                    )}
                  </div>
                  
                  {/* Subtotal y acciones */}
                  <div className="flex items-center space-x-4">
                    <div className="text-right">
                      <p className="text-lg font-bold text-teal-400">
                        ${item.subtotal.toLocaleString()}
                      </p>
                    </div>
                    
                    {/* Botones de acción */}
                    <div className="flex items-center space-x-2">
                      {editandoId === item.id ? (
                        <>
                          <button
                            onClick={guardarEdicion}
                            disabled={!cantidadValida(item)}
                            className="p-2 text-teal-400 hover:text-teal-300 hover:bg-teal-900/20 disabled:opacity-40 disabled:cursor-not-allowed rounded-lg transition-colors"
                            title="Guardar (Enter)"
                          >
                            <CheckIcon className="w-5 h-5" />
                          </button>
                          <button
                            onClick={cancelarEdicion}
                            className="p-2 text-slate-400 hover:text-slate-200 hover:bg-slate-700 rounded-lg transition-colors"
                            title="Cancelar (Esc)"
                          >
                            <ArrowUturnLeftIcon className="w-5 h-5" />
                          </button>
                        </>
                      ) : (
                      <button
                        onClick={() => iniciarEdicion(item)}
                        disabled={editandoId !== null}
                        className="p-2 text-slate-400 hover:text-slate-200 hover:bg-slate-700 disabled:opacity-30 disabled:cursor-not-allowed rounded-lg transition-colors"
                        title="Modificar cantidad"
                      >
                        <PencilIcon className="w-5 h-5" />
                      </button>
                      )}
                      
                      <button
                        onClick={() => { if (editandoId === item.id) cancelarEdicion(); eliminarDelCarrito(item.id); }}
                        className="p-2 text-red-400 hover:text-red-300 hover:bg-red-900/20 rounded-lg transition-colors"
                        title="Eliminar producto"
                      >
                        <XMarkIcon className="w-5 h-5" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))
          ) : (
            <div className="bg-slate-800 rounded-lg shadow-sm p-8 text-center">
              <p className="text-slate-400 text-lg">El carrito está vacío</p>
              <p className="text-slate-500 text-sm mt-2">Agrega productos desde la etapa anterior</p>
            </div>
          )}
        </div>
        
        {/* Panel lateral: Resumen y navegación */}
        <div className="space-y-4">
          {/* Resumen del pedido */}
          <div className="bg-slate-800 rounded-lg shadow-sm p-6">
            <h3 className="font-bold text-lg text-white mb-4">Resumen del Pedido</h3>
            
            <div className="space-y-3">
              <div className="flex justify-between text-sm">
                <span className="text-slate-400">Productos:</span>
                <span className="font-medium text-white">{carrito.length} items</span>
              </div>
              
              <div className="flex justify-between text-sm">
                <span className="text-slate-400">Subtotal:</span>
                <span className="font-medium text-white">${totalCarrito.toLocaleString()}</span>
              </div>
              
              <div className="border-t border-slate-700 pt-3">
                <div className="flex justify-between font-bold text-lg">
                  <span className="text-white">Total:</span>
                  <span className="text-teal-400">${totalCarrito.toLocaleString()}</span>
                </div>
              </div>
            </div>
          </div>
          
          {/* Botones de navegación */}
          <div className="space-y-3">
            <button
              onClick={onAnterior}
              className="w-full bg-slate-700 hover:bg-slate-600 text-slate-300 font-medium py-3 px-4 rounded-lg transition-colors flex items-center justify-center space-x-2"
            >
              <ArrowLeftIcon className="w-5 h-5" />
              <span>← Volver a Productos</span>
            </button>
            
            <button
              onClick={onSiguiente}
              disabled={carrito.length === 0 || editandoId !== null}
              title={editandoId !== null ? 'Guarda o cancela la edición antes de continuar' : undefined}
              className="w-full bg-teal-600 hover:bg-teal-700 disabled:bg-slate-600 disabled:cursor-not-allowed text-white font-medium py-3 px-4 rounded-lg transition-colors flex items-center justify-center space-x-2"
            >
              <span>Finalizar Pedido</span>
              <ArrowRightIcon className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}