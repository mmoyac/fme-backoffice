import { AuthService } from '../auth';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';

export interface EstadisticasDashboard {
  ventas: {
    hoy: number;
    mes: number;
  };
  pedidos: {
    total: number;
    por_estado: {
      PENDIENTE: number;
      CONFIRMADO: number;
      EN_PREPARACION: number;
      ENTREGADO: number;
      CANCELADO: number;
    };
    por_canal: {
      web: {
        cantidad: number;
        ventas: number;
      };
      tienda: {
        cantidad: number;
        ventas: number;
        locales_detalle: Array<{
          local_id: number;
          nombre: string;
          codigo: string;
          cantidad_pedidos: number;
          total_ventas: number;
        }>;
      };
    };
  };
  por_cobrar: {
    monto: number;
    cantidad: number;
  };
  ticket_promedio: number;
  top_productos: Array<{
    nombre: string;
    sku: string;
    cantidad_vendida: number;
  }>;
  stock_bajo: Array<{
    nombre: string;
    sku: string;
    stock: number;
  }>;
  total_clientes: number;
  ventas_por_dia: Array<{
    fecha: string;
    dia: string;
    ventas: number;
  }>;
  ventas_por_vendedor: Array<{
    usuario_id: number;
    nombre: string;
    email: string;
    cantidad_pedidos: number;
    total_ventas: number;
  }>;
  ventas_por_medio_pago: Array<{
    medio_pago_id: number;
    nombre: string;
    codigo: string;
    cantidad_pedidos: number;
    total_ventas: number;
  }>;
  ultimos_pedidos: Array<{
    id: number;
    numero_pedido: string;
    cliente: string;
    monto: number;
    estado: string;
    fecha: string;
  }>;
  caja: {
    turnos_abiertos: number;
    ventas_hoy: number;
    diferencias_pendientes: number;
  };
}

export interface MetricasCaja {
  fecha_consulta: string;
  turnos_abiertos: {
    total: number;
    detalle: Array<{
      turno_id: number;
      local_id: number;
      local_nombre: string;
      vendedor_id: number;
      vendedor_nombre: string;
      fecha_apertura: string;
      monto_inicial: number;
      ventas_acumuladas: number;
      efectivo_esperado: number;
    }>;
  };
  ventas_por_vendedor_hoy: {
    total_vendedores_activos: number;
    detalle: Array<{
      vendedor_id: number;
      vendedor_nombre: string;
      num_ventas: number;
      total_ventas: number;
    }>;
  };
  diferencias_cuadre_recientes: {
    total_con_diferencia: number;
    detalle: Array<{
      turno_id: number;
      fecha_cierre: string;
      local_nombre: string;
      vendedor_nombre: string;
      efectivo_esperado: number;
      efectivo_real: number;
      diferencia: number;
      tipo_diferencia: string;
    }>;
  };
  resumen_operaciones_30d: {
    por_tipo: Array<{
      tipo: string;
      cantidad: number;
      total_monto: number;
    }>;
    total_operaciones: number;
  };
}

export async function getEstadisticasDashboard(): Promise<EstadisticasDashboard> {
  const response = await fetch(`${API_URL}/api/dashboard/estadisticas`, {
    headers: AuthService.getAuthHeaders(),
  });
  if (!response.ok) throw new Error('Error al obtener estadísticas');
  return response.json();
}

export async function getMetricasCaja(): Promise<MetricasCaja> {
  const response = await fetch(`${API_URL}/api/dashboard/metricas-caja`, {
    headers: AuthService.getAuthHeaders(),
  });
  if (!response.ok) throw new Error('Error al obtener métricas de caja');
  return response.json();
}

// Pedidos aún no entregados (tarjeta "Por entregar" del dashboard; change add-pasarelas-pago)
export interface PorEntregar {
  confirmados: { cantidad: number; monto: number };
  en_preparacion: { cantidad: number; monto: number };
  en_ruta: { cantidad: number; monto: number };
  pagados_sin_confirmar: number;
  total: number;
}

export async function getPorEntregar(): Promise<PorEntregar> {
  const response = await fetch(`${API_URL}/api/dashboard/por-entregar`, {
    headers: AuthService.getAuthHeaders(),
  });
  if (!response.ok) throw new Error('Error al obtener pedidos por entregar');
  return response.json();
}

// KPIs de clientes para gerencia (GET /api/dashboard/clientes?dias=N)
export interface ResumenClientesPeriodo {
  clientes_activos: number;
  clientes_nuevos: number;
  clientes_recurrentes: number;
  pedidos: number;
  ventas: number;
  ticket_promedio: number;
  ventas_por_cliente: number;
  pedidos_por_cliente: number;
  tasa_recurrencia: number;
}

export interface FilaDistribucion {
  nombre: string;
  pedidos: number;
  ventas: number;
  clientes: number;
  porcentaje: number;
}

export interface ClienteKpi {
  id: number;
  nombre: string;
  es_empresa?: boolean;
  email?: string | null;
  telefono?: string | null;
}

export interface KpisClientes {
  periodo: { dias: number; desde: string; hasta: string };
  actual: ResumenClientesPeriodo;
  anterior: ResumenClientesPeriodo;
  concentracion_top10: number;
  clientes_en_riesgo: number;
  distribucion: {
    canal: FilaDistribucion[];
    medio_pago: FilaDistribucion[];
    local: FilaDistribucion[];
    modalidad: FilaDistribucion[];
    comuna_despacho: FilaDistribucion[];
    tipo_cliente: FilaDistribucion[];
  };
  top_clientes: (ClienteKpi & { pedidos: number; ventas: number; participacion: number; ultima_compra: string | null })[];
  en_riesgo: (ClienteKpi & { ultima_compra: string | null; dias_sin_comprar: number; pedidos_historicos: number; ventas_historicas: number })[];
}

export async function getKpisClientes(dias = 30): Promise<KpisClientes> {
  const response = await fetch(`${API_URL}/api/dashboard/clientes?dias=${dias}`, {
    headers: AuthService.getAuthHeaders(),
  });
  if (!response.ok) throw new Error('Error al obtener KPIs de clientes');
  return response.json();
}
