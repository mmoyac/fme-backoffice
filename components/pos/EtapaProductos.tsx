// Componentes de las etapas del POS
import { useState, useEffect, useRef } from 'react';
import Image from 'next/image';
import { PlusIcon, MinusIcon, XMarkIcon, ShoppingCartIcon } from '@heroicons/react/24/outline';
import { getPrecioProductoLocal } from '@/lib/api/precios';
import { calcularPrecioPorVolumen } from '@/lib/pos/precios';
import { AvisoProductoPendiente } from './AvisoProductoPendiente';

// ============= ETAPA 1: SELECCIÓN DE PRODUCTOS =============

interface EtapaProductosProps {
  productos: any[];
  productoSeleccionado: any;
  setProductoSeleccionado: (producto: any) => void;
  cantidadInput: string;
  setCantidadInput: (cantidad: string) => void;
  agregarAlCarrito: () => Promise<boolean>;
  carrito: any[];
  onSiguiente: () => void;
  localId: number | null;
  loadingProductos?: boolean;
  cajaAbierta?: boolean;
  unidadesMedida?: any[];
}

export function EtapaProductos({
  productos,
  productoSeleccionado,
  setProductoSeleccionado,
  cantidadInput,
  setCantidadInput,
  agregarAlCarrito,
  carrito,
  onSiguiente,
  localId,
  loadingProductos = false,
  cajaAbierta = true,
  unidadesMedida = []
}: EtapaProductosProps) {
  const [filtroCategoria, setFiltroCategoria] = useState<string>('');
  const [busqueda, setBusqueda] = useState<string>('');
  const [preciosProducto, setPreciosProducto] = useState<any[]>([]);
  const [loadingPrecios, setLoadingPrecios] = useState(false);
  
  // ---- Selección de producto, foco y escáner (improve-pos-usabilidad) ----
  const [scanFeedback, setScanFeedback] = useState<{ tipo: 'ok' | 'error'; texto: string } | null>(null);
  const scanBufferRef = useRef('');
  const scanTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const feedbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Valor del campo de peso antes de que la pistola escribiera en él
  const valorAntesDeEscaneoRef = useRef<string | null>(null);

  const botonMasRef = useRef<HTMLButtonElement>(null);
  const botonAgregarRef = useRef<HTMLButtonElement>(null);
  const inputPesoRef = useRef<HTMLInputElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const tarjetasRef = useRef<Map<number, HTMLDivElement>>(new Map());
  const [focoToken, setFocoToken] = useState(0);

  // Acción que quedó en espera porque hay un producto pendiente sin agregar
  const [accionPendiente, setAccionPendiente] = useState<
    { tipo: 'producto'; producto: any; origen: 'click' | 'scan' } | { tipo: 'siguiente' } | null
  >(null);
  const [procesandoAviso, setProcesandoAviso] = useState(false);

  const esPesoSuelto = (p: any) => p?.tipo_venta_codigo === 'PESO_SUELTO';
  const stockDe = (p: any): number => p?.stock_local ?? p?.stock_total ?? Infinity;
  const hayPendiente = !!productoSeleccionado && (parseFloat(cantidadInput) || 0) > 0;

  const mostrarFeedback = (tipo: 'ok' | 'error', texto: string) => {
    setScanFeedback({ tipo, texto });
    if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current);
    feedbackTimerRef.current = setTimeout(() => setScanFeedback(null), 2000);
  };

  const pedirFoco = () => setFocoToken(t => t + 1);

  const llevarTarjetaALaVista = (productoId: number) => {
    const el = tarjetasRef.current.get(productoId);
    if (!el) return;
    const r = el.getBoundingClientRect();
    if (r.top < 0 || r.bottom > window.innerHeight) {
      el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  };

  const aplicarSeleccion = (producto: any, origen: 'click' | 'scan') => {
    setProductoSeleccionado(producto);
    // La cantidad nunca se hereda del producto anterior
    setCantidadInput(esPesoSuelto(producto) ? '' : (stockDe(producto) >= 1 ? '1' : '0'));
    if (origen === 'scan') {
      setBusqueda('');
      llevarTarjetaALaVista(producto.id);
    }
    pedirFoco();
  };

  const seleccionarProducto = (producto: any, origen: 'click' | 'scan') => {
    if (accionPendiente) return;

    // Mismo producto: volver a escanearlo o a hacer clic en su tarjeta suma 1 (unitarios)
    if (productoSeleccionado?.id === producto.id) {
      if (!esPesoSuelto(producto)) {
        const actual = parseFloat(cantidadInput) || 0;
        const stock = stockDe(producto);
        if (actual + 1 > stock) {
          mostrarFeedback('error', `Stock máximo alcanzado (${stock}) para ${producto.nombre}`);
        } else {
          setCantidadInput(String(actual + 1));
          mostrarFeedback('ok', `✓ ${producto.nombre} × ${actual + 1}`);
        }
      }
      pedirFoco();
      return;
    }

    if (hayPendiente) {
      setAccionPendiente({ tipo: 'producto', producto, origen });
      return;
    }
    aplicarSeleccion(producto, origen);
    if (origen === 'scan') mostrarFeedback('ok', `✓ ${producto.nombre}`);
  };

  const irAlCarrito = () => {
    if (hayPendiente) {
      setAccionPendiente({ tipo: 'siguiente' });
      return;
    }
    onSiguiente();
  };

  const continuarAccion = (accion: NonNullable<typeof accionPendiente>) => {
    if (accion.tipo === 'producto') {
      aplicarSeleccion(accion.producto, accion.origen);
    } else {
      onSiguiente();
    }
  };

  const avisoAgregar = async () => {
    if (!accionPendiente || procesandoAviso) return;
    const accion = accionPendiente;
    setProcesandoAviso(true);
    const ok = await agregarAlCarrito();
    setProcesandoAviso(false);
    setAccionPendiente(null);
    if (ok) {
      continuarAccion(accion);
    } else {
      pedirFoco();
    }
  };

  const avisoDescartar = () => {
    if (!accionPendiente || procesandoAviso) return;
    const accion = accionPendiente;
    setAccionPendiente(null);
    setProductoSeleccionado(null);
    setCantidadInput('');
    continuarAccion(accion);
  };

  const avisoCancelar = () => {
    if (procesandoAviso) return;
    setAccionPendiente(null);
    pedirFoco();
  };

  const procesarCodigoBarra = (codigo: string) => {
    const trimmed = codigo.trim();
    if (!trimmed) return;
    // Buscar por codigo_barra primero, luego por SKU
    const encontrado = productos.find(
      p => p.codigo_barra === trimmed || p.sku === trimmed
    );
    if (encontrado) {
      seleccionarProducto(encontrado, 'scan');
    } else {
      mostrarFeedback('error', `Sin resultado: "${trimmed}"`);
    }
  };

  // El listener global se registra una vez; lee siempre la versión más reciente
  const procesarCodigoBarraRef = useRef(procesarCodigoBarra);
  procesarCodigoBarraRef.current = procesarCodigoBarra;
  const estadoEscanerRef = useRef({ avisoAbierto: false, cantidadInput });
  estadoEscanerRef.current = { avisoAbierto: !!accionPendiente, cantidadInput };

  useEffect(() => {
    const LARGO_MINIMO_CODIGO = 3;
    const handleKeyDown = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      const tag = el?.tagName;
      // Inputs normales (búsqueda, selects...) escriben libremente.
      // El campo de peso (data-escaneo="permitir") sí escucha la pistola.
      const permiteEscaneo = el?.dataset?.escaneo === 'permitir';
      if ((tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') && !permiteEscaneo) return;

      if (e.key === 'Enter') {
        const codigo = scanBufferRef.current;
        scanBufferRef.current = '';
        if (codigo.length < LARGO_MINIMO_CODIGO) {
          valorAntesDeEscaneoRef.current = null;
          return; // Enter manual: comportamiento normal (ej. clic en +)
        }
        // Es una lectura de la pistola: que su Enter no active el botón enfocado
        e.preventDefault();
        e.stopPropagation();
        if (permiteEscaneo && valorAntesDeEscaneoRef.current !== null) {
          setCantidadInput(valorAntesDeEscaneoRef.current);
        }
        valorAntesDeEscaneoRef.current = null;
        if (estadoEscanerRef.current.avisoAbierto) return; // con el aviso abierto se ignora
        procesarCodigoBarraRef.current(codigo);
        return;
      }
      if (e.key.length === 1) {
        if (scanBufferRef.current === '') {
          valorAntesDeEscaneoRef.current = estadoEscanerRef.current.cantidadInput;
        }
        scanBufferRef.current += e.key;
        if (scanTimerRef.current) clearTimeout(scanTimerRef.current);
        // Si no llega Enter en 100ms, limpiar buffer (tecleo manual)
        scanTimerRef.current = setTimeout(() => {
          scanBufferRef.current = '';
          valorAntesDeEscaneoRef.current = null;
        }, 100);
      }
    };
    // Fase de captura: corre antes de que el Enter "clickee" el botón enfocado
    window.addEventListener('keydown', handleKeyDown, true);
    return () => {
      window.removeEventListener('keydown', handleKeyDown, true);
      if (scanTimerRef.current) clearTimeout(scanTimerRef.current);
      if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current);
    };
  }, [setCantidadInput]);

  // Foco tras seleccionar / re-escanear: + (unitarios) o campo de peso
  useEffect(() => {
    if (focoToken === 0 || !productoSeleccionado || accionPendiente) return;
    const esPantallaAncha = window.matchMedia('(min-width: 1024px)').matches;
    if (!esPantallaAncha) {
      panelRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
    const destino = esPesoSuelto(productoSeleccionado)
      ? inputPesoRef.current
      : (botonMasRef.current && !botonMasRef.current.disabled ? botonMasRef.current : botonAgregarRef.current);
    destino?.focus({ preventScroll: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focoToken]);
  
  // Cargar precios cuando se selecciona un producto
  useEffect(() => {
    if (productoSeleccionado && localId) {
      cargarPreciosProducto();
    } else {
      setPreciosProducto([]);
    }
  }, [productoSeleccionado?.id, localId]);
  
  const cargarPreciosProducto = async () => {
    if (!productoSeleccionado || !localId) return;
    
    setLoadingPrecios(true);
    try {
      const precios = await getPrecioProductoLocal(productoSeleccionado.id, localId);
      setPreciosProducto(precios || []);
    } catch (error) {
      console.error('Error cargando precios:', error);
      setPreciosProducto([]);
    } finally {
      setLoadingPrecios(false);
    }
  };
  
  // Obtener nombre de unidad
  const getNombreUnidad = (unidadId: number) => {
    const unidad = unidadesMedida.find(u => u.id === unidadId);
    return unidad?.nombre || 'Unidad';
  };
  
  // Obtener factor de unidad
  const getFactorUnidad = (unidadId: number) => {
    const unidad = unidadesMedida.find(u => u.id === unidadId);
    return unidad?.factor_conversion || 1;
  };
  
  // Calcular precio y subtotal según cantidad
  const calcularPrecioYSubtotal = (cantidad: number) => {
    const calc = cantidad > 0 ? calcularPrecioPorVolumen(preciosProducto, cantidad, unidadesMedida) : null;
    if (!calc) {
      return { precioUnitario: productoSeleccionado?.precio_local || 0, subtotal: 0, nombreUnidad: 'unidad', factor: 1 };
    }
    return calc;
  };
  
  // Obtener categorías únicas
  const categorias = Array.from(new Set(productos.map(p => p.categoria_nombre).filter(Boolean)));
  
  // Filtrar productos
  const productosFiltrados = productos.filter(producto => {
    const cumpleBusqueda = !busqueda || 
      producto.nombre.toLowerCase().includes(busqueda.toLowerCase()) ||
      producto.sku.toLowerCase().includes(busqueda.toLowerCase());
    
    const cumpleCategoria = !filtroCategoria || producto.categoria_nombre === filtroCategoria;
    
    return cumpleBusqueda && cumpleCategoria;
  });
  
  // Incrementar/decrementar cantidad
  const incrementarCantidad = () => {
    const actual = parseFloat(cantidadInput) || 0;
    const incremento = productoSeleccionado?.tipo_venta_codigo === 'PESO_SUELTO' ? 0.1 : 1;
    const stockDisponible = productoSeleccionado?.stock_local ?? productoSeleccionado?.stock_total ?? Infinity;
    if (actual + incremento > stockDisponible) return;
    setCantidadInput((actual + incremento).toString());
    // Al llegar al stock el + se deshabilita: pasar el foco a "Agregar al carrito"
    if (actual + 2 * incremento > stockDisponible) {
      setTimeout(() => botonAgregarRef.current?.focus({ preventScroll: true }), 0);
    }
  };
  
  const decrementarCantidad = () => {
    const actual = parseFloat(cantidadInput) || 0;
    const decremento = productoSeleccionado?.tipo_venta_codigo === 'PESO_SUELTO' ? 0.1 : 1;
    if (actual > 0) {
      setCantidadInput(Math.max(0, actual - decremento).toString());
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* Panel izquierdo: Filtros y productos */}
      <div className="lg:col-span-2 space-y-4">

        {/* Indicador de escaneo */}
        <div className={`rounded-lg px-4 py-2 text-sm font-medium flex items-center gap-2 transition-all duration-300 ${
          scanFeedback
            ? scanFeedback.tipo === 'ok'
              ? 'bg-green-900/40 border border-green-500/50 text-green-300'
              : 'bg-red-900/40 border border-red-500/50 text-red-300'
            : 'bg-slate-800 border border-slate-700 text-slate-500'
        }`}>
          <span className="text-base">📷</span>
          <span>{scanFeedback ? scanFeedback.texto : 'Listo para escanear código de barras'}</span>
        </div>

        {/* Filtros */}
        <div className="bg-slate-800 rounded-lg shadow-sm p-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Búsqueda */}
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">
                Buscar producto
              </label>
              <input
                type="text"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                placeholder="Nombre o SKU..."
                className="w-full p-3 bg-slate-700 border border-slate-600 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent text-lg text-white placeholder-slate-400"
              />
            </div>
            
            {/* Filtro por categoría */}
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">
                Categoría
              </label>
              <select
                value={filtroCategoria}
                onChange={(e) => setFiltroCategoria(e.target.value)}
                className="w-full p-3 bg-slate-700 border border-slate-600 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent text-lg text-white"
              >
                <option value="">Todas las categorías</option>
                {categorias.map(categoria => (
                  <option key={categoria} value={categoria}>{categoria}</option>
                ))}
              </select>
            </div>
          </div>
        </div>
        
        {/* Grid de productos */}
        {loadingProductos ? (
          <div className="flex items-center justify-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-teal-500 mr-3"></div>
            <span className="text-slate-400">Actualizando productos...</span>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">{productosFiltrados.map(producto => (
            <div
              key={producto.id}
              ref={(el) => {
                if (el) tarjetasRef.current.set(producto.id, el);
                else tarjetasRef.current.delete(producto.id);
              }}
              data-producto-id={producto.id}
              onClick={() => seleccionarProducto(producto, 'click')}
              className={`bg-slate-800 rounded-lg shadow-sm border-2 cursor-pointer transition-all transform hover:scale-105 ${
                productoSeleccionado?.id === producto.id
                  ? 'border-teal-500 bg-teal-900/20'
                  : 'border-slate-600 hover:border-teal-400'
              }`}
            >
              <div className="p-3">
                {/* Imagen del producto */}
                <div className="aspect-square bg-slate-700 rounded-lg mb-2 flex items-center justify-center">
                  {producto.imagen_url ? (
                    <Image
                      src={`${process.env.NEXT_PUBLIC_API_URL}${producto.imagen_url}?t=${Date.now()}`}
                      alt={producto.nombre}
                      width={80}
                      height={80}
                      className="w-full h-full object-cover rounded-lg"
                      onError={(e) => {
                        // Si la imagen falla, ocultar el elemento Image y mostrar placeholder
                        e.currentTarget.style.display = 'none';
                        if (e.currentTarget.nextElementSibling) {
                          (e.currentTarget.nextElementSibling as HTMLElement).style.display = 'block';
                        }
                      }}
                    />
                  ) : (
                    <div className="text-slate-500 text-xs text-center">
                      Sin imagen
                    </div>
                  )}
                  
                  {/* Placeholder de respaldo (oculto inicialmente) */}
                  {producto.imagen_url && (
                    <div className="text-slate-500 text-xs text-center hidden">
                      Sin imagen
                    </div>
                  )}
                </div>
                
                {/* Información del producto */}
                <div className="text-center">
                  <h3 className="font-medium text-white text-sm mb-1 line-clamp-2">
                    {producto.nombre}
                  </h3>
                  
                  <p className="text-xs text-slate-400 mb-1">
                    SKU: {producto.sku}
                  </p>
                  
                  {/* Precio y tipo de venta */}
                  <div className="space-y-1">
                    <p className="text-lg font-bold text-teal-400">
                      {producto.precio_local > 0 
                        ? `$${producto.precio_local.toLocaleString()}${producto.tipo_venta_codigo === 'PESO_SUELTO' ? '/kg' : ''}`
                        : 'Sin precio'
                      }
                    </p>
                    
                    <p className="text-xs text-slate-400">
                      {producto.tipo_venta_codigo === 'PESO_SUELTO' ? 'Por kg' : 'Por unidad'}
                    </p>
                    
                    {/* Stock disponible del local específico */}
                    <p className={`text-xs ${(producto.stock_local || 0) > 0 ? 'text-green-400' : 'text-red-400'}`}>
                      Stock local: {producto.stock_local || 0}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
        )}
      </div>
      
      {/* Panel derecho: Producto seleccionado y cantidad (fijo en pantallas anchas) */}
      <div
        ref={panelRef}
        className="space-y-4 lg:sticky lg:top-4 lg:self-start lg:max-h-[calc(100vh-2rem)] lg:overflow-y-auto"
      >
        {/* Producto seleccionado */}
        {productoSeleccionado && (
          <div className="bg-slate-800 rounded-lg shadow-sm p-4">
            <h3 className="font-bold text-lg text-white mb-4">Producto Seleccionado</h3>
            
            <div className="space-y-4">
              {/* Información del producto */}
              <div className="border-b border-slate-700 pb-4">
                <h4 className="font-medium text-white">{productoSeleccionado.nombre}</h4>
                <p className="text-sm text-slate-400">SKU: {productoSeleccionado.sku}</p>
                <p className="text-lg font-bold text-teal-400">
                  ${productoSeleccionado.precio_local?.toLocaleString() || 'Sin precio'} 
                  <span className="text-sm font-normal text-slate-400">
                    /{productoSeleccionado.tipo_venta_codigo === 'PESO_SUELTO' ? 'kg' : 'unidad'}
                  </span>
                </p>
                <p className="text-xs text-slate-400">
                  Stock disponible: {productoSeleccionado.stock_local || 0}
                </p>
              </div>
              
              {/* Rangos de precios por cantidad (si aplica) */}
              {productoSeleccionado.tipo_venta_codigo !== 'PESO_SUELTO' && preciosProducto.length > 0 && (
                <div className="bg-blue-900/20 border border-blue-700/30 rounded-lg p-3">
                  <h5 className="text-sm font-semibold text-blue-400 mb-2">💰 Precios por volumen</h5>
                  {loadingPrecios ? (
                    <p className="text-xs text-slate-400">Cargando precios...</p>
                  ) : (
                    <>
                      <div className="space-y-2 text-xs">
                        {preciosProducto
                          .sort((a, b) => getFactorUnidad(a.unidad_medida_id) - getFactorUnidad(b.unidad_medida_id))
                          .map((precio, index, array) => {
                            const factor = Math.round(getFactorUnidad(precio.unidad_medida_id));
                            const nombreUnidad = getNombreUnidad(precio.unidad_medida_id);
                            const precioUnitario = precio.monto_precio; // Ahora es precio por unidad
                            
                            // Determinar el rango
                            let rangoTexto = '';
                            if (factor === 1) {
                              // Primera opción: desde 1 hasta antes del siguiente factor
                              const nextFactor = index < array.length - 1 
                                ? Math.round(getFactorUnidad(array[index + 1].unidad_medida_id))
                                : null;
                              const hasta = nextFactor ? nextFactor - 1 : 5;
                              rangoTexto = `1-${hasta} unidades:`;
                            } else {
                              // Otras opciones: desde el factor en adelante
                              rangoTexto = `${factor}+ unidades (${nombreUnidad}):`;
                            }
                            
                            return (
                              <div key={precio.id} className="flex justify-between items-center">
                                <span className="text-slate-300">{rangoTexto}</span>
                                <span className={`font-bold ${
                                  factor === 1 ? 'text-white' : 
                                  factor === 6 ? 'text-emerald-400' : 
                                  'text-amber-400'
                                }`}>
                                  ${Math.round(precioUnitario).toLocaleString()} c/u
                                </span>
                              </div>
                            );
                          })}
                      </div>
                      <p className="text-xs text-blue-300 mt-2 italic">
                        💡 El precio se ajusta automáticamente según la cantidad
                      </p>
                    </>
                  )}
                </div>
              )}
              
              {/* Input de cantidad/peso */}
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-2">
                  {productoSeleccionado.tipo_venta_codigo === 'PESO_SUELTO' ? 'Peso (kg)' : 'Cantidad'}
                </label>
                
                <div className="flex items-center space-x-2">
                  <button
                    onClick={decrementarCantidad}
                    className="w-10 h-10 bg-slate-700 hover:bg-slate-600 text-white rounded-lg flex items-center justify-center"
                    type="button"
                  >
                    <MinusIcon className="w-5 h-5" />
                  </button>
                  
                  <input
                    ref={inputPesoRef}
                    data-escaneo="permitir"
                    data-pos-foco="cantidad"
                    aria-label="Cantidad"
                    type="number"
                    value={cantidadInput}
                    onChange={(e) => {
                      const val = parseFloat(e.target.value) || 0;
                      const stock = productoSeleccionado.stock_local ?? productoSeleccionado.stock_total ?? Infinity;
                      setCantidadInput(Math.min(val, stock).toString());
                    }}
                    placeholder="0"
                    min="0"
                    step={productoSeleccionado.tipo_venta_codigo === 'PESO_SUELTO' ? '0.1' : '1'}
                    className="flex-1 text-center text-xl font-bold p-3 bg-slate-700 border border-slate-600 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent text-white"
                  />
                  
                  <button
                    ref={botonMasRef}
                    data-pos-foco="mas"
                    aria-label="Sumar uno"
                    onClick={incrementarCantidad}
                    disabled={(parseFloat(cantidadInput) || 0) >= (productoSeleccionado.stock_local ?? productoSeleccionado.stock_total ?? Infinity)}
                    className="w-10 h-10 bg-slate-700 hover:bg-slate-600 disabled:opacity-40 disabled:cursor-not-allowed text-white rounded-lg flex items-center justify-center"
                    type="button"
                  >
                    <PlusIcon className="w-5 h-5" />
                  </button>
                </div>
                
                {/* Subtotal */}
                {cantidadInput && parseFloat(cantidadInput) > 0 && (() => {
                  const cantidad = parseFloat(cantidadInput);
                  const { subtotal, precioUnitario, factor, nombreUnidad } = calcularPrecioYSubtotal(cantidad);
                  
                  if (subtotal === 0) return null;
                  
                  return (
                    <div className="mt-3 p-3 bg-teal-900/20 border border-teal-500/30 rounded-lg">
                      <p className="text-sm text-slate-400">Subtotal:</p>
                      <p className="text-xl font-bold text-teal-400">
                        ${subtotal.toLocaleString()}
                      </p>
                      <p className="text-xs text-slate-400">
                        {factor > 1 ? (
                          `${cantidad} unid × $${precioUnitario.toLocaleString()} (precio ${nombreUnidad})`
                        ) : (
                          `${cantidad} unid × $${precioUnitario.toLocaleString()}`
                        )}
                      </p>
                    </div>
                  );
                })()}
                
                {cantidadInput && parseFloat(cantidadInput) > 0 && (!productoSeleccionado.precio_local || productoSeleccionado.precio_local === 0) && (
                  <div className="mt-3 p-3 bg-red-900/20 border border-red-500/30 rounded-lg">
                    <p className="text-sm text-red-400">Sin precio configurado para este local</p>
                  </div>
                )}
              </div>
              
              {/* Botón agregar al carrito */}
              <button
                ref={botonAgregarRef}
                data-pos-foco="agregar"
                onClick={() => { agregarAlCarrito(); }}
                disabled={!cajaAbierta || !cantidadInput || parseFloat(cantidadInput) <= 0}
                className="w-full bg-teal-600 hover:bg-teal-700 disabled:bg-slate-600 disabled:text-slate-400 disabled:cursor-not-allowed text-white font-medium py-3 px-4 rounded-lg transition-colors flex items-center justify-center space-x-2"
                title={!cajaAbierta ? 'Caja no abierta - No se pueden crear pedidos' : ''}
              >
                <PlusIcon className="w-5 h-5" />
                <span>{!cajaAbierta ? '🔒 Caja Cerrada' : 'Agregar al Carrito'}</span>
              </button>
              
              {!cajaAbierta && (
                <p className="text-xs text-red-400 text-center mt-2">
                  ⚠️ Debes abrir un turno de caja antes de agregar productos
                </p>
              )}
            </div>
          </div>
        )}
        
        {/* Resumen del carrito y botón siguiente */}
        <div className="bg-slate-800 rounded-lg shadow-sm p-4">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-bold text-lg text-white">Carrito</h3>
            <div className="flex items-center space-x-2 text-teal-400">
              <ShoppingCartIcon className="w-5 h-5" />
              <span className="font-medium">{carrito.length} items</span>
            </div>
          </div>
          
          {carrito.length > 0 ? (
            <>
              {/* Lista resumida del carrito */}
              <div className="space-y-2 mb-4">
                {carrito.slice(0, 3).map(item => (
                  <div key={item.id} className="flex justify-between text-sm">
                    <span className="truncate text-slate-300">{item.nombre}</span>
                    <span className="font-medium text-white">${item.subtotal.toLocaleString()}</span>
                  </div>
                ))}
                {carrito.length > 3 && (
                  <p className="text-xs text-slate-500 text-center">
                    +{carrito.length - 3} productos más...
                  </p>
                )}
              </div>
              
              {/* Total */}
              <div className="border-t border-slate-700 pt-3 mb-4">
                <div className="flex justify-between font-bold text-lg">
                  <span className="text-white">Total:</span>
                  <span className="text-teal-400">
                    ${carrito.reduce((total, item) => total + item.subtotal, 0).toLocaleString()}
                  </span>
                </div>
              </div>
              
              {/* Botón siguiente */}
              <button
                onClick={irAlCarrito}
                className="w-full bg-blue-600 hover:bg-blue-700 text-white font-medium py-3 px-4 rounded-lg transition-colors"
              >
                Ver Carrito Completo →
              </button>
            </>
          ) : (
            <div className="text-center py-8 text-slate-500">
              <ShoppingCartIcon className="w-12 h-12 mx-auto mb-2 opacity-50" />
              <p>Carrito vacío</p>
              <p className="text-sm">Selecciona productos para agregar</p>
            </div>
          )}
        </div>
      </div>

      {accionPendiente && productoSeleccionado && (
        <AvisoProductoPendiente
          nombre={productoSeleccionado.nombre}
          cantidad={cantidadInput}
          esPeso={esPesoSuelto(productoSeleccionado)}
          destino={accionPendiente.tipo === 'producto' ? accionPendiente.producto.nombre : null}
          puedeAgregar={cajaAbierta}
          procesando={procesandoAviso}
          onAgregar={avisoAgregar}
          onDescartar={avisoDescartar}
          onCancelar={avisoCancelar}
        />
      )}
    </div>
  );
}

// Los componentes EtapaCarrito y EtapaFinalizacion se crearán en el siguiente archivo...