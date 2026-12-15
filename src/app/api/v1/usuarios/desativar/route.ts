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
  if (!u) return erroJson(404, 'Nenhuma conta com este e-mail.', 'email');
  // Conta da equipe ou do RH não é tocada pela API. Aqui a resposta precisa ser diferente de "não encontrado":
  // quem desliga a pessoa tem que saber que o acesso continua de pé.
  if (u.cargo !== 'colaborador') {
    return u.ativo
      ? erroJson(403, 'Conta da equipe ou do RH: desative pela tela Usuários e cargos.', 'email')
      : NextResponse.json({ usuario: { id: u.id, nome: u.nome, email: u.email }, status: 'ja_desativado' }, { headers: { 'Cache-Control': 'no-store' } });
  }

  if (u.ativo) await db.usuario.update({ where: { id: u.id }, data: { ativo: false } });
  return NextResponse.json(
    { usuario: { id: u.id, nome: u.nome, email: u.email }, status: u.ativo ? 'desativado' : 'ja_desativado' },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
