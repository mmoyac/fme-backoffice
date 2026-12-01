import { useEffect, useState } from "react";
import { AuthService } from "@/lib/auth";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

/**
 * Stock de cada producto en el local origen de la solicitud.
 *
 * Trae el inventario completo del local en UNA llamada (`/api/inventario/?local_id=`) y solo
 * vuelve a pedirlo si cambia el local. Antes se hacía una llamada por producto y se repetía
 * en cada cambio de `items` (incluido escribir una cantidad aprobada): ~25 requests por
 * tecla en una solicitud de 25 productos, y el stock tardaba segundos en aparecer.
 * Los productos sin registro de inventario en el local quedan con stock 0.
 */
export function useStockEdicionSolicitud(items: { producto_id: number }[], localOrigenId: number) {
  const [stockLocal, setStockLocal] = useState<Record<number, number> | null>(null);

  useEffect(() => {
    setStockLocal(null);
    if (!localOrigenId) return;
    let cancelado = false;
    fetch(`${API_URL}/api/inventario/?local_id=${localOrigenId}&limit=10000`, {
      headers: AuthService.getAuthHeaders(),
    })
      .then(r => (r.ok ? r.json() : []))
      .then((inv: { producto_id: number; cantidad_stock: number | string }[]) => {
        if (cancelado) return;
        const map: Record<number, number> = {};
        for (const i of inv) map[i.producto_id] = (map[i.producto_id] ?? 0) + (Number(i.cantidad_stock) || 0);
        setStockLocal(map);
      })
      .catch(() => { if (!cancelado) setStockLocal({}); });
    return () => { cancelado = true; };
  }, [localOrigenId]);

  // Mismo contrato que antes: { producto_id: stock } para los productos de la solicitud
  const stockMap: Record<number, number> = {};
  if (stockLocal) {
    for (const item of items) {
      if (item.producto_id > 0) stockMap[item.producto_id] = stockLocal[item.producto_id] ?? 0;
    }
  }
  return stockMap;
}
