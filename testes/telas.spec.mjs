// Abre o app como pessoas diferentes (admin, membro, criança), com um servidor falso,
// passa por todas as abas e falha se aparecer qualquer erro de JavaScript. Roda no GitHub antes de publicar.
import { test, expect } from '@playwright/test';
import { servidorFalso, PESSOAS } from './falso.mjs';

const desconhecidas = new Set();

async function preparar(page, pessoa) {
  const erros = [];
  page.on('pageerror', (e) => erros.push(String(e && e.stack || e).split('\n').slice(0, 3).join(' | ')));
  page.on('console', (m) => { if (m.type() === 'error' && /(TypeError|ReferenceError|SyntaxError|is not defined|is not a function|Cannot read)/.test(m.text())) erros.push('console: ' + m.text().slice(0, 300)); });
  page.on('dialog', (d) => d.dismiss().catch(() => {}));
  await servidorFalso(page, desconhecidas);
  if (pessoa) await page.addInitScript((cod) => { if (!sessionStorage.getItem('teste')) { sessionStorage.setItem('teste', '1'); localStorage.setItem('mc_cod', JSON.stringify(cod)); } }, PESSOAS[pessoa].codigo);
  return erros;
}
const calma = (page) => page.waitForLoadState('networkidle', { timeout: 5000 }).catch(() => {}).then(() => page.waitForTimeout(400));

test.afterAll(() => { if (desconhecidas.size) console.log('Ações que o servidor falso ainda não conhece: ' + [...desconhecidas].sort().join(', ')); });

test('entrar com o código mostra a lista', async ({ page }) => {
  const erros = await preparar(page, null);
  await page.goto('index.html');
  await expect(page.locator('#cod')).toBeVisible();
  await page.fill('#cod', PESSOAS.admin.codigo);
  await page.click('#entrar');
  await expect(page.locator('#app')).toBeVisible();
  await expect(page.locator('#main')).toContainText('Leite');
  expect(erros).toEqual([]);
});

test('código errado avisa e não entra', async ({ page }) => {
  const erros = await preparar(page, null);
  await page.goto('index.html');
  await page.fill('#cod', '0000');
  await page.click('#entrar');
  await expect(page.locator('#lerr')).toContainText('Código');
  await expect(page.locator('#app')).toBeHidden();
  expect(erros).toEqual([]);
});

for (const pessoa of Object.keys(PESSOAS)) {
  test(`${pessoa}: todas as abas abrem sem erro`, async ({ page }) => {
    const erros = await preparar(page, pessoa);
    await page.goto('index.html');
    await expect(page.locator('#app')).toBeVisible();
    await calma(page);
    // só as abas que essa pessoa vê (a criança não vê a Despensa)
    for (const b of [...await page.locator('nav button:visible').all()].reverse()) {
      const v = await b.getAttribute('data-v');
      await b.click();
      await calma(page);
      expect(await page.locator('#main').innerText(), `aba ${v} vazia`).not.toEqual('');
    }
    expect(erros).toEqual([]);
  });
}

test('modo "estou no mercado" liga e desliga sem erro', async ({ page }) => {
  const erros = await preparar(page, 'admin');
  await page.goto('index.html');
  await expect(page.locator('#app')).toBeVisible();
  await calma(page);
  await page.click('#bMerc');
  await calma(page);
  await page.keyboard.press('Escape');
  expect(erros).toEqual([]);
});

test('modo embutido (aba Mercado do Finanças) abre sem erro', async ({ page }) => {
  const erros = await preparar(page, 'admin');
  await page.goto('index.html?embed=1');
  await expect(page.locator('#app')).toBeVisible();
  await expect(page.locator('html')).toHaveClass(/embed/);
  await calma(page);
  expect(erros).toEqual([]);
});

test('a página antiga do Finanças leva ao endereço novo', async ({ page }) => {
  await page.route('https://nossosom.github.io/financas/**', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<p>novo</p>' }));
  await page.goto('financas/');
  await page.waitForURL('https://nossosom.github.io/financas/**');
});
