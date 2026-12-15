import { NextResponse, type NextRequest } from 'next/server';
import { andamentoDaPessoa } from '@/lib/andamento';
import { autorizarIntegracao, erroJson } from '@/lib/api-resposta';
import { db } from '@/lib/db';

/* API de integração · andamento dos colaboradores nas trilhas (documentação em docs/API.md).
   GET /api/v1/andamento                     → todos os colaboradores
   GET /api/v1/andamento?email=a&email=b     → só as contas com esses e-mails (lista vazia = não tem conta)
   Só leitura e só contas de colaborador: equipe e RH não aparecem. */

export async function GET(req: NextRequest) {
  const a = autorizarIntegracao(req);
  if (!a.ok) return erroJson(a.status, a.erro);

  const params = req.nextUrl.searchParams;
  const emails = params.getAll('email').map((e) => e.trim().toLowerCase()).filter(Boolean);
  // "?email=" vazio é engano de quem chama: não vira "todo mundo"
  if (params.has('email') && !emails.length) return erroJson(400, 'Informe um e-mail válido.', 'email');
  if (emails.length > 50) return erroJson(400, 'Consulte até 50 e-mails por vez, ou chame sem e-mail para receber todos.', 'email');

  const [trilhas, usuarios] = await Promise.all([
    db.trilha.findMany({
      where: { publicada: true },
      orderBy: { criadoEm: 'asc' },
      select: { id: true, titulo: true, etapas: { orderBy: { ordem: 'asc' }, select: { cursos: { where: { publicado: true }, orderBy: { ordem: 'asc' }, select: { id: true, titulo: true } } } } },
    }),
    db.usuario.findMany({
      where: { cargo: 'colaborador', ...(emails.length ? { email: { in: emails } } : {}) },
      orderBy: { nome: 'asc' },
      select: {
        id: true, nome: true, email: true, departamento: true, ativo: true, criadoEm: true, ultimoAcesso: true, trocarSenha: true,
        progressos: { select: { cursoId: true, acertos: true, total: true, concluidoEm: true } },
        trilhasVistas: { select: { trilhaId: true, vistaEm: true } },
        videosVistos: { select: { atualizadoEm: true, video: { select: { cursoId: true } } } },
        tentativas: { select: { cursoId: true, criadoEm: true } },
      },
    }),
  ]);
  const base = trilhas.map((t) => ({ id: t.id, titulo: t.titulo, cursos: t.etapas.flatMap((e) => e.cursos) }));

  const colaboradores = usuarios.map((u) => {
    const atividades = [...u.progressos.map((p) => p.concluidoEm), ...u.videosVistos.map((v) => v.atualizadoEm), ...u.tentativas.map((t) => t.criadoEm), ...u.trilhasVistas.map((v) => v.vistaEm)];
    return {
      id: u.id, nome: u.nome, email: u.email, departamento: u.departamento, ativo: u.ativo,
      criadoEm: u.criadoEm, ultimoAcesso: u.ultimoAcesso,
      /** false = ainda não criou a própria senha: dá para reenviar o link em POST /usuarios/acesso */
      criouSenha: !u.trocarSenha,
      ultimaAtividade: atividades.length ? new Date(Math.max(...atividades.map((d) => d.getTime()))) : null,
      trilhas: andamentoDaPessoa(base, u.progressos, u.trilhasVistas, new Set([...u.videosVistos.map((v) => v.video.cursoId), ...u.tentativas.map((t) => t.cursoId)])),
    };
  });
  return NextResponse.json({ geradoEm: new Date(), colaboradores }, { headers: { 'Cache-Control': 'no-store' } });
}
