/**
 * POS: el producto seleccionado y su panel de cantidad quedan visibles, y el foco queda listo
 * para sumar (change improve-pos-usabilidad).
 *
 * Mismos requisitos que ancho.spec.ts: backoffice corriendo y un JWT de la API local con un
 * usuario que tenga local por defecto y productos en ese local.
 *   E2E_TOKEN=<jwt> npx playwright test e2e/pos-usabilidad.spec.ts
 */
import { expect, test } from '@playwright/test';

const TOKEN = process.env.E2E_TOKEN;

test('POS · último producto: panel visible y foco listo para sumar', async ({ page, context }) => {
  test.skip(!TOKEN, 'Definir E2E_TOKEN con un JWT de la API local');
  await context.addInitScript((t) => localStorage.setItem('fme_auth_token', t), TOKEN as string);

  await page.goto('/admin/pedidos/pos');
  const tarjetas = page.locator('[data-producto-id]');
  await tarjetas.first().waitFor({ timeout: 60_000 }).catch(() => {});
  const total = await tarjetas.count();
  test.skip(total === 0, 'El local por defecto no tiene productos');

  const ultima = tarjetas.nth(total - 1);
  await ultima.scrollIntoViewIfNeeded();
  await ultima.click();

  // El botón de agregar (y por lo tanto el panel) queda a la vista sin desplazarse a mano
  const agregar = page.locator('[data-pos-foco="agregar"]');
  await expect(agregar).toBeInViewport({ timeout: 5_000 });
  // La tarjeta seleccionada sigue visible
  await expect(ultima).toBeInViewport();

  // El foco quedó en un control del panel (+, campo de peso o Agregar si no hay stock para sumar)
  const foco = await page.evaluate(() => (document.activeElement as HTMLElement | null)?.dataset?.posFoco ?? null);
  expect(['mas', 'cantidad', 'agregar']).toContain(foco);

  // Si quedó en +, cada Enter suma una unidad (parte en 1)
  if (foco === 'mas') {
    const cantidad = page.locator('[data-pos-foco="cantidad"]');
    await expect(cantidad).toHaveValue('1');
    const mas = page.locator('[data-pos-foco="mas"]');
    if (await mas.isEnabled()) {
      await page.keyboard.press('Enter');
      await expect(cantidad).toHaveValue('2');
    }
    // Clic de nuevo en la card del producto seleccionado: suma 1
    const antes = Number(await cantidad.inputValue());
    if (await mas.isEnabled()) {
      await ultima.click();
      await expect(cantidad).toHaveValue(String(antes + 1));
    }
  }
});
