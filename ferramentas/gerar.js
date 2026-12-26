// Gera as 50 grades (5 níveis com 10 cruzadinhas) a partir dos bancos e grava ../dados.js
// Uso: node gerar.js [caminho/Palavras_PT-BR.txt]
// O argumento opcional confere as palavras portuguesas na lista de Alfredo Filho.
'use strict';
const fs = require('fs'), path = require('path');
const { Worker, isMainThread, parentPort } = require('worker_threads');
const CASA = 27, LARGURA = 900; // CASA = casa de definição
const PARALELAS = 4, RODADAS = +process.env.RODADAS || 1;
const MAX_IDIOMAS = 5; // termos em outros idiomas por cruzadinha
const IDIOMAS = ['en', 'es', 'tu', 'lu', 'fr'];

// aceita: níveis de definição permitidos (o primeiro é o preferido); tema: peso das palavras do tema
const NIVEIS = [
  { nome: 'Muito fácil', colunas: 7, linhas: 9, aceita: [1, 2], tema: 7.5 },
  { nome: 'Fácil', colunas: 8, linhas: 10, aceita: [2, 1, 3], tema: 6.5 },
  { nome: 'Médio', colunas: 8, linhas: 12, aceita: [3, 2, 4], tema: 4.8 },
  { nome: 'Difícil', colunas: 8, linhas: 13, aceita: [4, 3, 5], tema: 4.8 },
  { nome: 'Muito difícil', colunas: 8, linhas: 14, aceita: [5, 4, 3], tema: 4.8 },
];
const PAGINAS = [
  ['Significado das palavras', ['sig']],
  ['História', ['his']],
  ['Arte e literatura', ['art']],
  ['Filmes, séries e cultura pop', ['pop']],
  ['Música', ['mus']],
  ['Política e sociedade', ['pol', 'hum']],
  ['Geografia', ['geo']],
  ['Ciências da natureza', ['nat']],
  ['Ciências humanas', ['hum', 'his']],
  ['Variedades', []],
];

let COL = 0, LIN = 0, N = 0;
let semente = +process.env.SEMENTE || 7;
const rnd = () => { semente = (semente + 0x6D2B79F5) | 0; let t = Math.imul(semente ^ semente >>> 15, 1 | semente); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const normal = s => s.normalize('NFD').toUpperCase().replace(/[^A-Z]/g, '');

// ---------- banco ----------
const mapa = new Map();
for (const arquivo of ['banco.txt', 'banco-dificil.txt']) {
  for (const linha of fs.readFileSync(path.join(__dirname, arquivo), 'utf8').split('\n')) {
    if (!linha || linha[0] === '#') continue;
    const [palavra, marca, texto, dica, artigo] = linha.split('|');
    const [, tema, num] = marca.match(/^([a-z]+)(\d?)$/);
    // sem número: idiomas valem 2 (inglês e espanhol) ou 3; o resto depende de precisar de dica
    const nivel = +num || (IDIOMAS.includes(tema) ? (tema === 'en' || tema === 'es' ? 2 : 3) : dica ? 3 : tema === 'sig' ? 1 : 2);
    const n = normal(palavra);
    if (n.length > 1 && n.length <= 11) {
      if (!mapa.has(n)) mapa.set(n, []);
      mapa.get(n).push({ palavra, tema, nivel, texto, dica: dica || '', artigo, usos: 0, usosNivel: 0, idioma: IDIOMAS.includes(tema) });
    }
  }
}
if (isMainThread && process.argv[2]) {
  const lista = new Set(fs.readFileSync(process.argv[2], 'utf8').split(/\r?\n/));
  const fora = [...mapa.values()].flat().filter(e => e.palavra.length > 2 && e.palavra === e.palavra.toLowerCase() && !['en', 'es', 'fr'].includes(e.tema) && !lista.has(e.palavra));
  console.log('Fora da lista Palavras_PT-BR:', fora.map(e => e.palavra).join(', ') || 'nenhuma');
}
const PAL = [...mapa.keys()], usoPalavra = new Map();
const filhos = [new Int32Array(27)], fim = [-1], falta = [99];
PAL.forEach((p, id) => {
  let no = 0; falta[0] = Math.min(falta[0], p.length);
  for (let i = 0; i < p.length; i++) {
    const l = p.charCodeAt(i) - 64;
    if (!filhos[no][l]) { filhos[no][l] = filhos.length; filhos.push(new Int32Array(27)); fim.push(-1); falta.push(99); }
    no = filhos[no][l]; falta[no] = Math.min(falta[no], p.length - i - 1);
  }
  fim[no] = id;
});

// definições que ainda podem entrar neste nível, da melhor para a pior
function opcoes(p, nivel, temas) {
  const curta = p.length === 2;
  const peso = e => nivel.aceita.indexOf(e.nivel) + e.usos * 2 + e.usosNivel * 4 + (e.idioma ? 6 : 0) - (temas.includes(e.tema) ? 5 : 0);
  return mapa.get(p)
    .filter(e => nivel.aceita.includes(e.nivel) && e.usosNivel < (curta ? 2 : 1) && e.usos < (curta ? 4 : 2))
    .sort((a, b) => peso(a) - peso(b));
}
// valor de cada palavra para a página (null = indisponível)
function avaliar(nivel, temas) {
  return PAL.map(p => {
    const e = opcoes(p, nivel, temas)[0];
    if (!e) return null;
    let v = [0, 0, -3.2, -0.6, 1.2, 2.2, 3, 3.6, 4, 4, 4, 4][p.length];
    if (temas.includes(e.tema)) v += p.length > 2 ? nivel.tema : 1.5;
    v += [0.9, 0, -0.9][nivel.aceita.indexOf(e.nivel)] - e.usos * 1.5 - (e.idioma ? 0.4 : 0);
    return v - (usoPalavra.get(p) || 0) * 0.8;
  });
}

function padraoBorda(tam) { // índices com casa de definição, separados por 1 ou 2 letras
  for (;;) {
    const v = new Uint8Array(tam); let i = 0;
    while (i < tam) { v[i] = 1; i += rnd() < 0.7 ? 2 : 3; }
    if (v[tam - 1] || v[tam - 2]) return v;
  }
}

function tentar(base, estrangeira) {
  const topo = padraoBorda(COL), lateral = padraoBorda(LIN);
  const valor = base.map(v => v === null ? null : v + rnd() * 1.5);
  // potencial de cada prefixo: quantas palavras ainda cabem a partir dele
  const cont = new Float64Array(filhos.length);
  for (let no = filhos.length - 1; no >= 0; no--) {
    if (fim[no] >= 0 && valor[fim[no]] !== null) cont[no]++;
    for (const f of filhos[no]) if (f) cont[no] += cont[f];
  }
  const pot = cont.map((x, no) => no ? 0.9 * Math.min(3, Math.log2(0.3 + x)) : 2.2);
  let feixe = [{ g: new Uint8Array(N), h: 0, v: new Int32Array(COL), u: [], s: 0, pv: COL * pot[0] }];
  for (let k = 0; k < N; k++) {
    const r = k / COL | 0, c = k % COL, prox = [], restoH = COL - c - 1, restoV = LIN - r - 1;
    const forcada = r === 0 ? topo[c] : c === 0 ? lateral[r] : -1;
    for (const e of feixe) {
      const { g } = e, h = c ? e.h : 0, v = e.v[c];
      const tamH = () => { let n = 0; while (c - n - 1 >= 0 && g[k - n - 1] !== CASA) n++; return n; };
      const tamV = () => { let n = 0; while (r - n - 1 >= 0 && g[k - (n + 1) * COL] !== CASA) n++; return n; };
      // fecha a palavra que termina na casa j; devolve pontos ou null
      const fechar = (no, tam, j, vertical, usadas) => {
        if (tam === 0) return 0;
        if (tam === 1) {
          if (!vertical) return -0.8; // a coluna confere depois
          const cc = j % COL;
          return (cc > 0 && g[j - 1] !== CASA) || (cc < COL - 1 && g[j + 1] !== CASA) ? -0.8 : null;
        }
        const id = fim[no];
        if (id < 0 || valor[id] === null || usadas.includes(id)) return null;
        if (estrangeira[id] && usadas.filter(x => estrangeira[x]).length >= MAX_IDIOMAS) return null;
        usadas.push(id); return valor[id];
      };
      // casa de definição
      if (forcada !== 0) {
        const u = e.u.slice();
        let s = e.s - 2.2;
        const a = c ? fechar(h, tamH(), k - 1, false, u) : 0;
        const b = a === null ? null : r ? fechar(v, tamV(), k - COL, true, u) : 0;
        if (b !== null) {
          s += a + b;
          if (c && g[k - 1] === CASA) s -= r ? 1.4 : 0;
          if (r && g[k - COL] === CASA) s -= c ? 1.4 : 0;
          if (r === LIN - 1 && c === COL - 1) s -= 6;
          else if ((r === LIN - 1 && c === COL - 2) || (c === COL - 1 && r === LIN - 2)) s -= 4;
          s += rnd() * 0.6;
          prox.push({ e, l: CASA, h: 0, nv: 0, u, s, o: s + e.pv - pot[v] + pot[0] });
        }
      }
      if (forcada === 1) continue;
      const fh = filhos[h], fv = filhos[v];
      for (let l = 1; l <= 26; l++) {
        const a = fh[l], b = fv[l];
        if (!a || !b) continue;
        if (falta[a] > restoH && h !== 0) continue;
        if (falta[b] > restoV && v !== 0) continue;
        let s = e.s, u = e.u;
        const cruz = (h ? 0.5 : 0) + (v ? 0.5 : 0);
        s += cruz;
        if (c === COL - 1 || r === LIN - 1) {
          u = u.slice();
          g[k] = l;
          let ok = true;
          if (c === COL - 1) { const p = fechar(a, tamH() + 1, k, false, u); if (p === null) ok = false; else s += p; }
          if (ok && r === LIN - 1) {
            const n = tamV() + 1;
            if (n === 1) { if (!(c > 0 && g[k - 1] !== CASA)) { if (c === COL - 1) ok = false; else s -= 0.8; } }
            else { const p = fechar(b, n, k, true, u); if (p === null) ok = false; else s += p; }
          }
          g[k] = 0;
          if (!ok) continue;
        }
        s += rnd() * 0.6;
        if (cont[a] && cont[b]) prox.push({ e, l, h: a, nv: b, u, s, o: s + e.pv - pot[v] + pot[b] + (c < COL - 1 ? pot[a] : 0) });
      }
    }
    prox.sort((x, y) => y.o - x.o);
    const vistos = new Map(); feixe = [];
    for (const p of prox) {
      const nv = p.e.v.slice(); nv[c] = p.nv;
      const chave = p.h + '|' + nv.join();
      const q = vistos.get(chave) || 0;
      if (q >= 2) continue;
      vistos.set(chave, q + 1);
      const g = p.e.g.slice(); g[k] = p.l;
      if (c === COL - 1 && r > 1 && r < LIN - 1 && !extrair(g, r - 1)) continue;
      feixe.push({ g, h: p.h, v: nv, u: p.u, s: p.s, pv: p.e.pv - pot[p.e.v[c]] + pot[p.nv] });
      if (feixe.length >= LARGURA) break;
    }
    if (!feixe.length) return null;
  }
  feixe.sort((x, y) => y.s - x.s);
  for (const f of feixe) {
    const pl = extrair(f.g);
    if (pl) return { s: f.s, palavras: pl };
  }
  return null;
}

// Lê as palavras da grade e decide em que casa mora cada definição (no máximo 2 por casa).
// Com `ate`, só confere se há lugar para as definições das linhas já fechadas.
function extrair(g, ate) {
  const ps = [], qtd = new Uint8Array(N);
  const casa = (r, c) => r >= 0 && c >= 0 && r < LIN && c < COL && g[r * COL + c] === CASA;
  const letra = (r, c) => r < LIN && c < COL && g[r * COL + c] > 0 && g[r * COL + c] !== CASA;
  const coberta = new Uint8Array(N);
  for (let r = 0; r <= (ate ?? LIN - 1); r++) for (let c = 0; c < COL; c++) {
    if (!letra(r, c)) continue;
    for (const d of ['h', 'v']) {
      const dr = d === 'v' ? 1 : 0, dc = 1 - dr;
      if (r - dr >= 0 && c - dc >= 0 && letra(r - dr, c - dc)) continue;
      let t = 0, w = '';
      while (letra(r + dr * t, c + dc * t)) w += String.fromCharCode(64 + g[(r + dr * t) * COL + c + dc * t]), t++;
      if (t < 2) continue;
      for (let i = 0; i < t; i++) coberta[(r + dr * i) * COL + c + dc * i] = 1;
      const op = casa(r - dr, c - dc) ? [[r - dr, c - dc]]
        : (d === 'v' ? [[r, c - 1], [r, c + 1]] : [[r - 1, c], [r + 1, c]]).filter(([a, b]) => casa(a, b));
      ps.push({ w, d, r, c, op: op.map(([a, b]) => a * COL + b) });
    }
  }
  if (ate === undefined) for (let i = 0; i < N; i++) if (g[i] !== CASA && !coberta[i]) return null;
  ps.sort((a, b) => a.op.length - b.op.length);
  const alocar = i => {
    if (i === ps.length) return true;
    for (const k of ps[i].op.slice().sort((a, b) => qtd[a] - qtd[b])) if (qtd[k] < 2) {
      qtd[k]++; ps[i].k = k;
      if (alocar(i + 1)) return true;
      qtd[k]--;
    }
    return false;
  };
  if (!alocar(0)) return null;
  if (ate !== undefined) return ps;
  let vazias = 0;
  for (let i = 0; i < N; i++) if (g[i] === CASA && !qtd[i]) vazias++;
  if (vazias > 1) return null;
  ps.vazias = vazias;
  return ps;
}

// ---------- execução ----------
if (!isMainThread) {
  parentPort.on('message', m => {
    ({ COL, LIN } = m); N = COL * LIN; semente = m.semente;
    let melhor = null;
    for (let t = 0; t < 40 && (t < RODADAS || !melhor); t++) {
      const x = tentar(m.base, m.estrangeira);
      if (x && (x.s -= x.palavras.vazias * 5, !melhor || x.s > melhor.s)) melhor = x;
    }
    parentPort.postMessage(melhor && { s: melhor.s, vazias: melhor.palavras.vazias, palavras: [...melhor.palavras] });
  });
} else (async () => {
  const equipe = Array.from({ length: PARALELAS }, () => new Worker(__filename));
  const pedir = (w, m) => new Promise((ok, erro) => { w.once('message', ok); w.once('error', erro); w.postMessage(m); });
  const saida = NIVEIS.map(({ nome, colunas, linhas }) => ({ nome, colunas, linhas, paginas: [] }));
  let base = semente;
  for (let v = NIVEIS.length - 1; v >= 0; v--) {
    const nivel = NIVEIS[v];
    for (const es of mapa.values()) for (const e of es) e.usosNivel = 0;
    // as páginas de vocabulário mais específico escolhem primeiro
    for (const i of [4, 3, 2, 5, 1, 7, 6, 0, 8, 9]) {
      const [titulo, temas] = PAGINAS[i], valores = avaliar(nivel, temas);
      const estrangeira = PAL.map((p, j) => valores[j] !== null && opcoes(p, nivel, temas)[0].idioma);
      const rs = await Promise.all(equipe.map(w => pedir(w, { COL: nivel.colunas, LIN: nivel.linhas, semente: base += 7919, base: valores, estrangeira })));
      const melhor = rs.filter(Boolean).sort((a, b) => b.s - a.s)[0];
      if (!melhor) throw new Error(`sem solução: ${nivel.nome}, ${titulo}`);
      const usadas = [];
      const palavras = melhor.palavras.sort((a, b) => a.k - b.k || (a.d < b.d ? -1 : 1)).map(p => {
        const e = opcoes(p.w, nivel, temas)[0];
        usadas.push(e); usoPalavra.set(p.w, (usoPalavra.get(p.w) || 0) + 1);
        return { r: p.r, c: p.c, d: p.d, k: p.k, w: p.w, p: e.palavra, t: e.tema, q: e.texto, ...(e.dica && { h: e.dica }), ...(e.artigo && { f: e.artigo }) };
      });
      for (const e of usadas) { e.usos++; e.usosNivel++; }
      saida[v].paginas[i] = { titulo, palavras };
      console.log(`${nivel.nome} ${i + 1}. ${titulo}: ${palavras.length} palavras, ${usadas.filter(e => temas.includes(e.tema)).length} do tema, ${usadas.filter(e => e.idioma).length} em outros idiomas, vazias ${melhor.vazias}, níveis ${[1, 2, 3, 4, 5].map(x => usadas.filter(e => e.nivel === x).length).join('/')}`);
    }
  }
  equipe.forEach(w => w.terminate());
  fs.writeFileSync(process.env.SAIDA || path.join(__dirname, '..', 'dados.js'),
    '// Gerado por ferramentas/gerar.js. Não edite à mão.\nconst NIVEIS = [\n' + saida.map(n =>
      `{"nome":${JSON.stringify(n.nome)},"colunas":${n.colunas},"linhas":${n.linhas},"paginas":[\n` + n.paginas.map(p =>
        `{"titulo":${JSON.stringify(p.titulo)},"palavras":[\n${p.palavras.map(w => JSON.stringify(w)).join(',\n')}]}`).join(',\n') + ']}').join(',\n') + '];\n');
})();
