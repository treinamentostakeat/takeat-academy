import { NextResponse, type NextRequest } from 'next/server';
import { autorizar } from './api';

/* Respostas padrão da API de integração. Nada de cache: as respostas podem trazer senha provisória. */

/** Chaves aceitas: a do RPA e a do Portal do RH */
export const autorizarIntegracao = (req: NextRequest) =>
  autorizar(req.headers.get('authorization'), process.env.API_RPA_CHAVE_HASH, process.env.API_PORTAL_RH_CHAVE_HASH);

export const erroJson = (status: number, erro: string, campo?: string) =>
  NextResponse.json(campo ? { erro, campo } : { erro }, { status, headers: { 'Cache-Control': 'no-store' } });

/** Endereço que a pessoa usa para entrar (o mesmo que o RH repassa) */
export const enderecoLogin = (req: NextRequest) => `${(process.env.APP_URL || req.nextUrl.origin).replace(/\/$/, '')}/interno/entrar`;
