import assert from 'node:assert/strict';
import { test } from 'node:test';
import { andamentoDaPessoa } from './andamento';

const trilhas = [{ id: 't', titulo: 'Onboarding', cursos: [{ id: 'a', titulo: 'A' }, { id: 'b', titulo: 'B' }, { id: 'c', titulo: 'C' }] }];
const dia = (d: number) => new Date(Date.UTC(2026, 10, d));

test('quem não abriu nada está como não iniciada', () => {
  const [t] = andamentoDaPessoa(trilhas, [], [], new Set());
  assert.equal(t.situacao, 'nao_iniciada');
  assert.equal(t.percentual, 0);
  assert.equal(t.proximoCurso, 'A');
});

test('abrir a trilha ou um vídeo já conta como em andamento', () => {
  assert.equal(andamentoDaPessoa(trilhas, [], [{ trilhaId: 't', vistaEm: dia(1) }], new Set())[0].situacao, 'em_andamento');
  assert.equal(andamentoDaPessoa(trilhas, [], [], new Set(['b']))[0].situacao, 'em_andamento');
});

test('parcial: percentual para baixo, próximo curso e curso sem quiz sem nota', () => {
  const [t] = andamentoDaPessoa(trilhas, [{ cursoId: 'a', acertos: 8, total: 10, concluidoEm: dia(2) }, { cursoId: 'b', acertos: 0, total: 0, concluidoEm: dia(3) }], [], new Set());
  assert.equal(t.percentual, 66);
  assert.equal(t.proximoCurso, 'C');
  assert.equal(t.concluidaEm, null);
  assert.deepEqual([t.cursos[0].acertos, t.cursos[0].perguntas], [8, 10]);
  assert.deepEqual([t.cursos[1].acertos, t.cursos[1].perguntas], [null, null]);
});

test('completa: data do último curso; curso de fora da trilha não conta; trilha vazia some', () => {
  const feitos = ['a', 'b', 'c', 'x'].map((cursoId, i) => ({ cursoId, acertos: 1, total: 1, concluidoEm: dia(i + 1) }));
  const r = andamentoDaPessoa([...trilhas, { id: 'v', titulo: 'Vazia', cursos: [] }], feitos, [], new Set());
  assert.equal(r.length, 1);
  assert.equal(r[0].percentual, 100);
  assert.equal(r[0].situacao, 'concluida');
  assert.equal(r[0].concluidaEm?.getTime(), dia(3).getTime());
});
