import puppeteer from 'puppeteer';

/**
 * Geração de PDF via Puppeteer.
 * O browser é lançado uma única vez (lazy) e reaproveitado entre gerações —
 * o custo de ~1s de launch só é pago na primeira.
 */
let browserPromise = null;

function getBrowser() {
  if (!browserPromise) {
    browserPromise = puppeteer.launch({
      headless: true,
      // PUPPETEER_EXECUTABLE_PATH: use o Chromium instalado via apt no Docker
      // em vez do Chromium baixado pelo npm (ver Dockerfile).
      executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || undefined,
      // --no-sandbox é necessário para o Chromium rodar dentro da maioria dos
      // containers (o sandbox do Chrome depende de recursos do kernel que
      // Docker não expõe por padrão). Fora de containers isso não tem efeito
      // negativo relevante para este caso de uso (renderizar HTML confiável,
      // gerado por nós — não navegação de terceiros).
      args: ['--no-sandbox', '--disable-setuid-sandbox'],
    });
  }
  return browserPromise;
}

/** Renderiza uma string HTML em um Buffer de PDF A4. */
export async function htmlToPdfBuffer(html) {
  const browser = await getBrowser();
  const page = await browser.newPage();
  try {
    await page.setContent(html, { waitUntil: 'load' });
    // page.pdf() retorna Uint8Array (não um Buffer do Node) — normalizamos
    // aqui para que todo o resto da aplicação (storage, testes, streaming)
    // possa contar com uma instância real de Buffer.
    const bytes = await page.pdf({
      format: 'A4',
      printBackground: true,
      margin: { top: '2cm', right: '1.8cm', bottom: '2cm', left: '1.8cm' },
    });
    return Buffer.from(bytes);
  } finally {
    await page.close();
  }
}

/** Encerra o browser — chamado no shutdown gracioso do servidor. */
export async function closePdfBrowser() {
  if (browserPromise) {
    const browser = await browserPromise;
    browserPromise = null;
    await browser.close();
  }
}
