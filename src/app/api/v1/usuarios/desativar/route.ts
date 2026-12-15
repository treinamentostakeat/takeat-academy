import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { autorizarIntegracao, erroJson } from '@/lib/api-resposta';
import { db } from '@/lib/db';

/* API de integração · desativar colaborador no desligamento (documentação em docs/API.md).
   POST /api/v1/usuarios/desativar  { email }  →  200 { usuario, status: 'desativado' | 'ja_desativado' }
   Nada é apagado: o histórico fica e o RH reativa pela tela Pessoas. Só vale para contas de colaborador. */

const Corpo = z.object({ email: z.email('Informe um e-mail válido.').trim().toLowerCase().max(200) });

export async function POST(req: NextRequest) {
  const a = autorizarIntegracao(req);
  if (!a.ok) return erroJson(a.status, a.erro);

  const dados = await req.json().catch(() => null);
  const p = Corpo.safeParse(dados && typeof dados === 'object' ? { email: typeof dados.email === 'string' ? dados.email.trim().toLowerCase() : dados.email } : {});
  if (!p.success) return erroJson(400, p.error.issues[0].message, 'email');

  const u = await db.usuario.findUnique({ where: { email: p.data.email }, select: { id: true, nome: true, email: true, cargo: true, ativo: true } });
  // Conta da equipe ou do RH não é tocada pela API; a resposta é a mesma de "não encontrado" para não revelar quem existe
  if (!u || u.cargo !== 'colaborador') return erroJson(404, 'Nenhum colaborador com este e-mail.', 'email');

  if (u.ativo) await db.usuario.update({ where: { id: u.id }, data: { ativo: false } });
  return NextResponse.json(
    { usuario: { id: u.id, nome: u.nome, email: u.email }, status: u.ativo ? 'desativado' : 'ja_desativado' },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
