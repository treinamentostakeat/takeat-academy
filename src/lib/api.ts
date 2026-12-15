import { createHash, timingSafeEqual } from 'node:crypto';

/* Autenticação da API de integração (RPA). O servidor guarda só o hash SHA-256 de cada chave (API_RPA_CHAVE_HASH, API_PORTAL_RH_CHAVE_HASH);
   a chave em si fica com quem integra e vai no cabeçalho Authorization: Bearer <chave>. */

export const hashDaChave = (chave: string) => createHash('sha256').update(chave, 'utf8').digest('hex');

export type Autorizacao = { ok: true } | { ok: false; status: 401 | 503; erro: string };

/** Confere o cabeçalho Authorization contra os hashes configurados (um por sistema que integra: trocar um não derruba o outro).
    Sem nenhum hash válido, a API fica desligada. */
export function autorizar(cabecalho: string | null, ...hashesConfigurados: (string | undefined)[]): Autorizacao {
  const esperados = hashesConfigurados.map((h) => (h ?? '').trim().toLowerCase()).filter((h) => /^[0-9a-f]{64}$/.test(h));
  if (!esperados.length) return { ok: false, status: 503, erro: 'API desligada: a chave de integração não está configurada neste servidor.' };
  const chave = /^Bearer\s+(\S+)$/i.exec(cabecalho ?? '')?.[1];
  if (!chave) return { ok: false, status: 401, erro: 'Envie a chave no cabeçalho Authorization: Bearer <chave>.' };
  const a = Buffer.from(hashDaChave(chave), 'hex');
  return esperados.some((h) => timingSafeEqual(a, Buffer.from(h, 'hex'))) ? { ok: true } : { ok: false, status: 401, erro: 'Chave inválida.' };
}
