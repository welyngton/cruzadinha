// Confere dados.js: cruzamentos, limite de 2 definições por casa, respostas repetidas
// e no máximo 5 termos em outros idiomas por cruzadinha.
const fs = require('fs'), path = require('path');
const NIVEIS = new Function(fs.readFileSync(path.join(__dirname, '../dados.js'), 'utf8') + ';return NIVEIS')();
let erros = 0; const erro = m => { erros++; console.error('ERRO', m); };
const paginas = NIVEIS.flatMap(v => v.paginas.map(p => ({ ...p, nivel: v })));
if (NIVEIS.length !== 5 || NIVEIS.some(v => v.paginas.length !== 10)) erro('faltam páginas');
paginas.forEach((pg, i) => {
  const n = `${pg.nivel.nome} ${i % 10}`.replace(/\d+$/, x => +x + 1), COLUNAS = pg.nivel.colunas, LINHAS = pg.nivel.linhas;
  const idiomas = pg.palavras.filter(p => ['en', 'es', 'tu', 'lu', 'fr'].includes(p.t)).length;
  if (idiomas > 5) erro(`${n}: ${idiomas} termos em outros idiomas`);
  const definicoes = new Set(pg.palavras.map(p => p.q));
  if (definicoes.size !== pg.palavras.length) erro(`${n}: definição repetida`);
  const g = {}, qtd = {}, vistas = new Set();
  for (const p of pg.palavras) {
    qtd[p.k] = (qtd[p.k] || 0) + 1;
    if (vistas.has(p.w)) erro(`${n}: ${p.w} repetida`); vistas.add(p.w);
    [...p.w].forEach((l, i) => {
      const r = p.r + (p.d === 'v' ? i : 0), c = p.c + (p.d === 'h' ? i : 0), k = r * COLUNAS + c;
      if (r >= LINHAS || c >= COLUNAS) erro(`${n}: ${p.w} sai da grade`);
      if (g[k] && g[k] !== l) erro(`${n}: conflito em ${p.w}`); g[k] = l;
    });
  }
  for (const k in qtd) { if (qtd[k] > 2) erro(`${n}: casa ${k} com ${qtd[k]} definições`); if (g[k]) erro(`${n}: definição sobre letra ${k}`); }
  if (process.argv.includes('-v')) {
    console.log(`\n${n}. ${pg.titulo}`);
    for (let r = 0; r < LINHAS; r++) console.log([...Array(COLUNAS)].map((_, c) => g[r * COLUNAS + c] || (qtd[r * COLUNAS + c] ? '#' : '?')).join(' '));
    console.log(pg.palavras.map(p => `${p.p} = ${p.q}`).join(' / '));
  }
});
console.log(erros ? erros + ' erros' : `${paginas.length} cruzadinhas conferidas, sem erros`);
process.exitCode = erros ? 1 : 0;
