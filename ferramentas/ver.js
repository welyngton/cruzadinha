// Confere dados.js: cruzamentos, limite de 2 definições por casa e respostas repetidas.
const fs = require('fs'), path = require('path');
const { PAGINAS, COLUNAS, LINHAS } = new Function(fs.readFileSync(path.join(__dirname, '../dados.js'), 'utf8') + ';return{PAGINAS,COLUNAS,LINHAS}')();
let erros = 0; const erro = m => { erros++; console.error('ERRO', m); };
PAGINAS.forEach((pg, n) => {
  const g = {}, qtd = {}, vistas = new Set();
  for (const p of pg.palavras) {
    qtd[p.k] = (qtd[p.k] || 0) + 1;
    if (vistas.has(p.w)) erro(`página ${n + 1}: ${p.w} repetida`); vistas.add(p.w);
    [...p.w].forEach((l, i) => {
      const r = p.r + (p.d === 'v' ? i : 0), c = p.c + (p.d === 'h' ? i : 0), k = r * COLUNAS + c;
      if (r >= LINHAS || c >= COLUNAS) erro(`página ${n + 1}: ${p.w} sai da grade`);
      if (g[k] && g[k] !== l) erro(`página ${n + 1}: conflito em ${p.w}`); g[k] = l;
    });
  }
  for (const k in qtd) { if (qtd[k] > 2) erro(`página ${n + 1}: casa ${k} com ${qtd[k]} definições`); if (g[k]) erro(`página ${n + 1}: definição sobre letra ${k}`); }
  if (process.argv.includes('-v')) {
    console.log(`\n${n + 1}. ${pg.titulo}`);
    for (let r = 0; r < LINHAS; r++) console.log([...Array(COLUNAS)].map((_, c) => g[r * COLUNAS + c] || (qtd[r * COLUNAS + c] ? '#' : '?')).join(' '));
    console.log(pg.palavras.map(p => `${p.p} = ${p.q}`).join(' / '));
  }
});
console.log(erros ? erros + ' erros' : `${PAGINAS.length} páginas conferidas, sem erros`);
process.exitCode = erros ? 1 : 0;
