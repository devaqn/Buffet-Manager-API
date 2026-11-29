import { env } from '../../config/env.js';
import { localStorage } from './localStorage.js';
import { s3Storage } from './s3Storage.js';

/**
 * Ponto único de acesso a armazenamento de arquivos (hoje, só os PDFs de
 * contrato). Troque o driver via STORAGE_DRIVER=local|s3 sem tocar em
 * nenhum outro arquivo da aplicação.
 */
export const storage = env.storage.driver === 's3' ? s3Storage : localStorage;
