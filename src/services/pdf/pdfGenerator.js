import fs from 'node:fs/promises';
import path from 'node:path';
import puppeteer from 'puppeteer';

/**
 * Geração de PDF via Puppeteer.
 * O browser é lançado uma única vez (lazy) e reaproveitado entre gerações —
 * o custo de ~1s de launch só é pago na primeira.
 */
let browserPromise = null;

function getBrowser() {
  if (!browserPromise) {
    browserPromise = puppeteer.launch({ headless: true });
  }
  return browserPromise;
}

/**
 * Renderiza uma string HTML em PDF A4 e grava em `outputPath`.
 * Cria o diretório de destino se necessário.
 */
export async function htmlToPdf(html, outputPath) {
  await fs.mkdir(path.dirname(outputPath), { recursive: true });

  const browser = await getBrowser();
  const page = await browser.newPage();
  try {
    await page.setContent(html, { waitUntil: 'load' });
    await page.pdf({
      path: outputPath,
      format: 'A4',
      printBackground: true,
      margin: { top: '2cm', right: '1.8cm', bottom: '2cm', left: '1.8cm' },
    });
  } finally {
    await page.close();
  }
  return outputPath;
}

/** Encerra o browser — chamado no shutdown gracioso do servidor. */
export async function closePdfBrowser() {
  if (browserPromise) {
    const browser = await browserPromise;
    browserPromise = null;
    await browser.close();
  }
}
