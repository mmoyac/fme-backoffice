// Tema visual del backoffice (oscuro por defecto, claro opcional).
// La preferencia vive solo en este navegador (localStorage). Ver openspec change add-tema-claro-backoffice.

export type Tema = 'oscuro' | 'claro';

export const CLAVE_TEMA = 'fme-tema';

// La clase `dark` de <html> se mantiene siempre: todas las pantallas están escritas para fondo
// oscuro (incluidas las variantes dark:) y el tema claro invierte las paletas neutras con `light`.

/** Script inline para <head>: aplica el tema guardado antes de la primera pintura (sin parpadeo). */
export const SCRIPT_TEMA_INICIAL = `(function(){try{if(localStorage.getItem('${CLAVE_TEMA}')==='claro'){document.documentElement.classList.add('light');}}catch(e){}})();`;

export function temaActual(): Tema {
  if (typeof document === 'undefined') return 'oscuro';
  return document.documentElement.classList.contains('light') ? 'claro' : 'oscuro';
}

export function aplicarTema(tema: Tema): void {
  document.documentElement.classList.toggle('light', tema === 'claro');
  try {
    localStorage.setItem(CLAVE_TEMA, tema);
  } catch {
    // Almacenamiento bloqueado: el tema se mantiene solo durante esta visita.
  }
}

export function alternarTema(): Tema {
  const nuevo: Tema = temaActual() === 'claro' ? 'oscuro' : 'claro';
  aplicarTema(nuevo);
  return nuevo;
}
