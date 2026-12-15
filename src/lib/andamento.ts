/* Andamento de cada colaborador nas trilhas, para o Portal do RH (GET /api/v1/andamento).
   Só conta o que está publicado: é o mesmo percentual que a pessoa vê em "Minha trilha". */

export type TrilhaBase = { id: string; titulo: string; cursos: { id: string; titulo: string }[] };
export type Feito = { cursoId: string; acertos: number; total: number; concluidoEm: Date };
export type Vista = { trilhaId: string; vistaEm: Date };

export type SituacaoTrilha = 'nao_iniciada' | 'em_andamento' | 'concluida';

const maior = (datas: Date[]) => (datas.length ? new Date(Math.max(...datas.map((d) => d.getTime()))) : null);

/** comecados: cursos em que a pessoa já abriu vídeo ou tentou o quiz, mesmo sem concluir */
export function andamentoDaPessoa(trilhas: TrilhaBase[], feitos: Feito[], vistas: Vista[], comecados: Set<string>) {
  const porCurso = new Map(feitos.map((f) => [f.cursoId, f]));
  const vistaEm = new Map(vistas.map((v) => [v.trilhaId, v.vistaEm]));
  return trilhas.filter((t) => t.cursos.length > 0).map((t) => {
    const concluidos = t.cursos.flatMap((c) => { const f = porCurso.get(c.id); return f ? [{ ...f, titulo: c.titulo }] : []; });
    const completa = concluidos.length === t.cursos.length;
    const iniciada = concluidos.length > 0 || vistaEm.has(t.id) || t.cursos.some((c) => comecados.has(c.id));
    const situacao: SituacaoTrilha = completa ? 'concluida' : iniciada ? 'em_andamento' : 'nao_iniciada';
    return {
      id: t.id,
      titulo: t.titulo,
      situacao,
      totalCursos: t.cursos.length,
      cursosConcluidos: concluidos.length,
      // Para baixo: 100% só com a trilha completa
      percentual: Math.floor((concluidos.length / t.cursos.length) * 100),
      iniciadaEm: vistaEm.get(t.id) ?? null,
      concluidaEm: completa ? maior(concluidos.map((c) => c.concluidoEm)) : null,
      proximoCurso: t.cursos.find((c) => !porCurso.has(c.id))?.titulo ?? null,
      cursos: t.cursos.map((c) => {
        const f = porCurso.get(c.id);
        // Curso sem quiz conclui com total 0: não tem nota
        return { id: c.id, titulo: c.titulo, concluidoEm: f?.concluidoEm ?? null, acertos: f?.total ? f.acertos : null, perguntas: f?.total ? f.total : null };
      }),
    };
  });
}
