import fs from 'node:fs/promises';
import path from 'node:path';

const ROOT = path.resolve(process.cwd(), 'storage');

/**
 * Driver local — grava em disco. Simples e suficiente para um único servidor
 * com disco persistente (ex: VPS). NÃO USE em plataformas com filesystem
 * efêmero (containers que reiniciam limpos, a maioria dos PaaS) — os PDFs
 * seriam perdidos a cada deploy/restart. Nesse caso use o driver 's3' (ver
 * s3Storage.js e o README, seção "Armazenamento do contrato em PDF").
 */
export const localStorage = {
  async save(key, buffer) {
    const filePath = path.join(ROOT, key);
    await fs.mkdir(path.dirname(filePath), { recursive: true });
    await fs.writeFile(filePath, buffer);
    return key;
  },

  async read(key) {
    return fs.readFile(path.join(ROOT, key));
  },

  async exists(key) {
    try {
      await fs.access(path.join(ROOT, key));
      return true;
    } catch {
      return false;
    }
  },

  async remove(key) {
    await fs.rm(path.join(ROOT, key), { force: true });
  },
};
