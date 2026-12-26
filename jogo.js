'use strict';
const $ = id => document.getElementById(id);
const IDIOMA = { en: 'inglês', es: 'espanhol', tu: 'tupi', lu: 'português de Portugal', fr: 'francês' };
const TEMA = { sig: 'significado de palavras', his: 'história', art: 'arte e literatura', pop: 'cultura pop', mus: 'música', pol: 'política e sociedade', geo: 'geografia', nat: 'ciências da natureza', hum: 'ciências humanas' };
const el = (tag, props, ...filhos) => { const e = Object.assign(document.createElement(tag), props); e.append(...filhos); return e; };

// ---------- armazenamento (pode falhar em navegação privada) ----------
const guardar = (k, v) => { try { localStorage.setItem('cruzadinha:' + k, JSON.stringify(v)); } catch { /* segue sem salvar */ } };
const ler = (k, padrao) => { try { return JSON.parse(localStorage.getItem('cruzadinha:' + k)) ?? padrao; } catch { return padrao; } };

// ---------- modelo ----------
let nivel = 0, COLS = 0, LINHAS = 0, TOTAL = 0, paginas = [], estados = [];
const casasDe = p => [...p.w].map((_, i) => (p.r + (p.d === 'v' ? i : 0)) * COLS + p.c + (p.d === 'h' ? i : 0));
const modelo = lista => lista.map(pg => {
  const sol = {}, porCasa = {}, porDef = {};
  const palavras = pg.palavras.map(p => ({ ...p, casas: casasDe(p) }));
  for (const p of palavras) {
    p.casas.forEach((k, i) => { sol[k] = p.w[i]; (porCasa[k] ??= {})[p.d] = p; });
    const dr = p.r - Math.floor(p.k / COLS), dc = p.c - p.k % COLS;
    p.sai = dr > 0 ? 'baixo' : dr < 0 ? 'cima' : dc > 0 ? 'direita' : 'esquerda';
    (porDef[p.k] ??= []).push(p);
  }
  const ordem = { cima: 0, direita: 1, esquerda: 1, baixo: 2 };
  for (const k in porDef) porDef[k].sort((a, b) => ordem[a.sai] - ordem[b.sai]);
  return { titulo: pg.titulo, palavras, sol, porCasa, porDef };
});
const chave = (v, i) => `n${v + 1}p${i + 1}`;
const estadosDe = v => NIVEIS[v].paginas.map((_, i) => { const e = ler(chave(v, i), {}); return { letras: e.letras || {}, reveladas: e.reveladas || {} }; });

let n = 0, pg = null, est = null, atual = null, casa = -1, casas = [], defs = new Map(), dicaAberta = false;

const completo = i => Object.keys(paginas[i].sol).every(k => estados[i].letras[k] === paginas[i].sol[k]);
const salvar = () => { guardar(chave(nivel, n), est); progresso(n); };

// ---------- abas ----------
let abas = [];
$('nivel').append(...NIVEIS.map((v, i) => el('option', { value: i, textContent: v.nome })));
$('nivel').onchange = () => { location.hash = `${+$('nivel').value + 1}-1`; $('nivel').blur(); };
function progresso(i) {
  const ks = Object.keys(paginas[i].sol), feitas = ks.filter(k => estados[i].letras[k]).length;
  const pc = Math.round(feitas / ks.length * 100);
  abas[i].style.setProperty('--feito', pc + '%');
  abas[i].setAttribute('aria-label', `Página ${i + 1}, ${paginas[i].titulo}, ${pc}% preenchida`);
}
function abrirNivel(v) {
  nivel = v; COLS = NIVEIS[v].colunas; LINHAS = NIVEIS[v].linhas; TOTAL = COLS * LINHAS;
  paginas = modelo(NIVEIS[v].paginas); estados = estadosDe(v);
  abas = paginas.map((p, i) => el('a', { href: `#${v + 1}-${i + 1}`, textContent: i + 1, title: p.titulo }));
  $('abas').replaceChildren(...abas);
  $('nivel').value = v;
  paginas.forEach((_, i) => progresso(i));
}

// ---------- setas ----------
const DESENHO = { // caixa de 10 x 10; a ponta indica para onde a palavra segue
  reta: { direita: 'M0 0L9 5L0 10z', baixo: 'M0 0L10 0L5 9z' },
  curva: {
    direita: ['M0 2H6V5', 'M2.5 5H9.5L6 10z'], esquerda: ['M10 2H4V5', 'M.5 5H7.5L4 10z'],
    baixo: ['M2 0V6H5', 'M5 2.5V9.5L10 6z'], cima: ['M2 10V4H5', 'M5 .5V7.5L10 4z'],
  },
};
function fio(p, lista) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 10 10'); svg.setAttribute('class', 'fio'); svg.setAttribute('aria-hidden', 'true');
  const add = (d, linha) => { const t = document.createElementNS(svg.namespaceURI, 'path'); t.setAttribute('d', d); if (linha) { t.setAttribute('fill', 'none'); t.setAttribute('stroke-width', '1.6'); } else t.setAttribute('stroke', 'none'); svg.append(t); };
  const reta = (p.sai === 'direita' && p.d === 'h') || (p.sai === 'baixo' && p.d === 'v');
  if (reta) add(DESENHO.reta[p.sai]); else { add(DESENHO.curva[p.sai][0], true); add(DESENHO.curva[p.sai][1]); }
  const i = lista.indexOf(p), duas = lista.length > 1, s = svg.style;
  if (p.sai === 'direita' || p.sai === 'esquerda') {
    s[p.sai === 'direita' ? 'left' : 'right'] = '0';
    s.top = `calc(${duas ? (i ? 75 : 25) : 50}% - var(--casa) * .12)`;
  } else {
    s[p.sai === 'baixo' ? 'top' : 'bottom'] = '0';
    const juntas = duas && lista[0].sai === lista[1].sai;
    s.left = `calc(${juntas ? (i ? 75 : 25) : 50}% - var(--casa) * .12)`;
  }
  return svg;
}

// ---------- grade ----------
function montar(i) {
  n = i; pg = paginas[i]; est = estados[i]; atual = null; casa = -1; casas = []; defs = new Map();
  $('titulo').textContent = pg.titulo; $('numero').textContent = i + 1; $('aviso').textContent = '';
  cancelarLimpeza();
  const g = $('grade'); g.replaceChildren(); g.style.setProperty('--colunas', COLS);
  for (let k = 0; k < TOTAL; k++) {
    const borda = (k % COLS === COLS - 1 ? ' ultc' : '') + (k >= TOTAL - COLS ? ' ultl' : '');
    let c;
    if (pg.sol[k]) {
      c = el('button', { type: 'button', className: 'casa letra' + borda, tabIndex: -1 });
      c.append(el('span'));
      c.onclick = () => tocar(k);
    } else if (pg.porDef[k]) {
      c = el('div', { className: 'casa defs' + borda });
      for (const p of pg.porDef[k]) {
        const b = el('button', { type: 'button', className: 'def', tabIndex: -1 }, el('span', { textContent: p.q }));
        b.setAttribute('aria-label', `${p.q}, ${p.w.length} letras, ${p.d === 'h' ? 'horizontal' : 'vertical'}`);
        b.onclick = () => selecionar(p);
        defs.set(p, b); c.append(b);
      }
    } else c = el('div', { className: 'casa vazia' + borda });
    casas.push(c); g.append(c);
  }
  for (const k in pg.porDef) for (const p of pg.porDef[k]) casas[p.casas[0]].append(fio(p, pg.porDef[k]));
  for (const k in pg.sol) pintar(+k);

  $('travou').open = false;
  medir();
  selecionar(pg.palavras.find(p => p.casas.some(k => !est.letras[k])) || pg.palavras[0]);
  if (completo(n)) festejar();
}

function pintar(k) {
  const c = casas[k], l = est.letras[k] || '';
  c.firstChild.textContent = l;
  c.classList.toggle('revelada', !!est.reveladas[k]);
  c.classList.remove('errada');
  c.setAttribute('aria-label', `Linha ${Math.floor(k / COLS) + 1}, coluna ${k % COLS + 1}, ${l || 'vazia'}`);
}

function selecionar(p, k) {
  if (p !== atual) dicaAberta = false;
  atual = p;
  casa = k ?? p.casas.find(x => !est.letras[x]) ?? p.casas[0];
  casas.forEach((c, i) => {
    c.classList.toggle('palavra', p.casas.includes(i));
    c.classList.toggle('atual', i === casa);
    if (pg.sol[i]) c.tabIndex = i === casa ? 0 : -1;
  });
  defs.forEach((b, q) => b.classList.toggle('ativa', q === p));
  mostrarDef();
  mostrarCasa();
}
function mostrarDef() {
  $('def').textContent = atual.q;
  const origem = IDIOMA[atual.t] ? 'idioma: ' + IDIOMA[atual.t] : TEMA[atual.t];
  $('info').textContent = dicaAberta ? textoDica() : `${atual.w.length} letras, ${atual.d === 'h' ? 'na horizontal →' : 'na vertical ↓'}`;
  $('info').title = origem;
}
const textoDica = () => 'Dica: ' + (atual.h || `começa com ${atual.w[0]} e termina com ${atual.w.at(-1)}.`);

// Rola só o necessário para a casa atual não ficar atrás do teclado.
function mostrarCasa() {
  const m = $('moldura'), c = casas[casa], r = c.getBoundingClientRect(), mr = m.getBoundingClientRect(), t = r.width;
  if (r.left - t < mr.left) m.scrollLeft += r.left - t - mr.left;
  else if (r.right + t > mr.right) m.scrollLeft += r.right + t - mr.right;
  const base = dockEmbaixo() ? $('dock').getBoundingClientRect().top : innerHeight;
  if (r.top - t < 0) scrollBy(0, r.top - t);
  else if (r.bottom > base) scrollBy(0, r.bottom - base + 8);
}

function tocar(k) {
  const op = pg.porCasa[k];
  const dir = k === casa && op.h && op.v ? (atual.d === 'h' ? 'v' : 'h') : op[atual.d] ? atual.d : (op.h ? 'h' : 'v');
  selecionar(op[dir], k);
}

// ---------- escrita ----------
function escrever(l) {
  if (completo(n)) return; // página pronta fica travada até Limpar
  if (!est.reveladas[casa]) { est.letras[casa] = l; pintar(casa); }
  $('aviso').textContent = '';
  salvar();
  const i = atual.casas.indexOf(casa);
  if (completo(n)) { festejar(); return; }
  if (i < atual.casas.length - 1) selecionar(atual, atual.casas[i + 1]);
  else if (atual.casas.every(k => est.letras[k])) andar(1, true);
}
function apagar() {
  if (completo(n)) return;
  if (!est.letras[casa] || est.reveladas[casa]) {
    const i = atual.casas.indexOf(casa);
    if (i > 0) selecionar(atual, atual.casas[i - 1]);
  }
  if (!est.reveladas[casa]) { delete est.letras[casa]; pintar(casa); salvar(); }
}
function andar(passo, soVazias) {
  const ps = pg.palavras, i = ps.indexOf(atual);
  for (let j = 1; j <= ps.length; j++) {
    const p = ps[(i + passo * j + ps.length * j) % ps.length];
    if (!soVazias || p.casas.some(k => !est.letras[k])) { selecionar(p); return; }
  }
  $('aviso').textContent = 'A grade está cheia, mas há letras erradas. Use Verificar.';
}
function festejar() { $('aviso').textContent = 'Página completa. Parabéns! ' + (n < paginas.length - 1 ? 'A próxima já espera por você.' : nivel < NIVEIS.length - 1 ? 'Que tal subir de nível?' : 'Você chegou ao fim do nível mais difícil.'); }

document.addEventListener('keydown', e => {
  if ($('jogo').hidden || e.target.closest?.('select') || e.ctrlKey || e.metaKey || e.altKey) return;
  const foco = document.activeElement, naGrade = foco === document.body || $('grade').contains(foco);
  if (/^\p{L}$/u.test(e.key)) {
    const l = e.key.normalize('NFD')[0].toUpperCase();
    if (l >= 'A' && l <= 'Z') { e.preventDefault(); escrever(l); }
    return;
  }
  if (e.key === 'Backspace' || e.key === 'Delete') { e.preventDefault(); apagar(); return; }
  if (!naGrade) return;
  const mover = { ArrowRight: [0, 1], ArrowLeft: [0, -1], ArrowDown: [1, 0], ArrowUp: [-1, 0] }[e.key];
  if (mover) {
    e.preventDefault();
    let r = Math.floor(casa / COLS), c = casa % COLS;
    for (;;) {
      r += mover[0]; c += mover[1];
      if (r < 0 || c < 0 || r >= LINHAS || c >= COLS) return;
      const k = r * COLS + c;
      if (pg.sol[k]) { const op = pg.porCasa[k], d = mover[1] ? 'h' : 'v'; selecionar(op[d] || op.h || op.v, k); focar(); return; }
    }
  }
  if (e.key === ' ') { e.preventDefault(); tocar(casa); focar(); }
  if (e.key === 'Enter') { e.preventDefault(); andar(e.shiftKey ? -1 : 1); focar(); }
});
const focar = () => casas[casa].focus({ preventScroll: true });

for (const linha of ['QWERTYUIOP', 'ASDFGHJKL', '⇄ZXCVBNM⌫']) {
  $('teclado').append(el('div', {}, ...[...linha].map(t => {
    const b = el('button', { type: 'button', textContent: t, tabIndex: -1 });
    if (t === '⇄') { b.className = 'larga'; b.setAttribute('aria-label', 'Trocar direção'); b.onclick = () => tocar(casa); }
    else if (t === '⌫') { b.className = 'larga'; b.setAttribute('aria-label', 'Apagar'); b.onclick = apagar; }
    else b.onclick = () => escrever(t);
    return b;
  })));
}

// ---------- botões ----------
$('ant').onclick = () => andar(-1);
$('prox').onclick = () => andar(1);
$('dica').onclick = () => { dicaAberta = !dicaAberta; mostrarDef(); };
$('verificar').onclick = () => {
  let erros = 0, faltam = 0;
  for (const k in pg.sol) {
    if (!est.letras[k]) faltam++;
    else if (est.letras[k] !== pg.sol[k]) { erros++; casas[k].classList.add('errada'); }
  }
  const letras = (x, um, varios) => x === 1 ? `1 letra ${um}` : `${x} letras ${varios}`;
  if (!erros && !faltam) festejar();
  else $('aviso').textContent = (erros ? letras(erros, 'errada, riscada na grade.', 'erradas, riscadas na grade.') : 'Nenhum erro até aqui.') + (faltam ? ` ${faltam === 1 ? 'Falta 1 letra' : `Faltam ${faltam} letras`}.` : '');
};
$('revelar').onclick = () => {
  if (est.letras[casa] === pg.sol[casa]) { const k = atual.casas.find(k => est.letras[k] !== pg.sol[k]); if (k === undefined) return; selecionar(atual, k); }
  const k = casa;
  delete est.letras[k]; delete est.reveladas[k];
  escrever(pg.sol[k]);
  est.reveladas[k] = 1; pintar(k); salvar();
};
let ampliada = false, esperaLimpar = 0;
$('ampliar').onclick = () => { ampliada = !ampliada; $('ampliar').setAttribute('aria-pressed', ampliada); $('ampliar').textContent = ampliada ? 'Reduzir grade' : 'Ampliar grade'; medir(); mostrarCasa(); };
function cancelarLimpeza() { clearTimeout(esperaLimpar); esperaLimpar = 0; $('limpar').textContent = 'Limpar página'; }
$('limpar').onclick = () => {
  if (!esperaLimpar) { $('limpar').textContent = 'Apagar tudo?'; esperaLimpar = setTimeout(cancelarLimpeza, 4000); return; }
  cancelarLimpeza();
  est.letras = {}; est.reveladas = {};
  for (const k in pg.sol) pintar(+k);
  $('aviso').textContent = ''; salvar(); selecionar(pg.palavras[0]);
};

// ---------- tema ----------
function tema(t) { document.documentElement.dataset.tema = t; $('tema').textContent = t === 'escuro' ? 'Claro' : 'Escuro'; }
tema(ler('tema', matchMedia('(prefers-color-scheme: dark)').matches ? 'escuro' : 'claro'));
$('tema').onclick = () => { const t = document.documentElement.dataset.tema === 'escuro' ? 'claro' : 'escuro'; tema(t); guardar('tema', t); };

// ---------- tamanho da grade ----------
const dockEmbaixo = () => $('dock').getBoundingClientRect().top > $('moldura').getBoundingClientRect().top + 60 && $('dock').offsetLeft < 20;
function medir() {
  if ($('jogo').hidden) return;
  const raiz = document.documentElement, jogo = $('jogo');
  const colunas = getComputedStyle(jogo).gridTemplateColumns.split(' ').length;
  const segmentos = matchMedia('(horizontal-viewport-segments: 2)').matches;
  let largura = raiz.clientWidth - 15;
  if (segmentos) largura = document.querySelector('.folha').clientWidth - 15;
  else if (colunas > 1) largura = raiz.clientWidth - (matchMedia('(orientation: landscape)').matches ? 320 : 230);
  const embaixo = colunas === 1 || (!segmentos && matchMedia('(orientation: portrait)').matches);
  const altura = innerHeight - $('moldura').getBoundingClientRect().top - scrollY - 34 - (embaixo ? $('dock').offsetHeight : 0);
  // em tela estreita a largura manda; nas outras a grade procura caber inteira na altura
  const minimo = raiz.clientWidth >= 1000 ? 56 : 46;
  let t = colunas === 1 ? largura / COLS : Math.min(largura / COLS, Math.max(altura / LINHAS, minimo));
  t = Math.min(84, Math.floor(t));
  if (ampliada) t = Math.round(t * 1.7);
  raiz.style.setProperty('--casa', t + 'px');
  $('moldura').style.maxWidth = largura + 3 + 'px';
  // letra das definições: a maior que couber em cada casa
  for (const b of defs.values()) {
    let a = 4.5, z = Math.min(17, t * .24);
    const s = b.firstChild;
    const cabe = () => s.offsetHeight <= b.clientHeight - 2 && s.scrollWidth <= b.clientWidth;
    while (z - a > .25) { const m = (a + z) / 2; b.style.fontSize = m + 'px'; if (cabe()) a = m; else z = m; }
    b.style.fontSize = a + 'px';
  }
}
let quadro = 0;
addEventListener('resize', () => { cancelAnimationFrame(quadro); quadro = requestAnimationFrame(medir); });
document.fonts?.ready.then(medir);

// ---------- ajuda, respostas e fontes ----------
function montarAjuda() {
  const link = (href, texto) => el('a', { href, textContent: texto });
  const item = (...f) => el('li', {}, ...f);
  const secao = (titulo, ...f) => el('details', {}, el('summary', { textContent: titulo }), el('div', { className: 'corpo' }, ...f));
  // o conteúdo de cada página só é montado quando alguém abre
  const porNivel = conteudo => NIVEIS.map(v => secao(v.nome, ...v.paginas.map((p, i) => {
    const d = el('details', {}, el('summary', { textContent: `${i + 1}. ${p.titulo}` }));
    d.addEventListener('toggle', () => { if (d.children.length === 1) d.append(conteudo(p, v)); });
    return d;
  })));
  const dicasDe = p => el('dl', { className: 'dicas' }, ...p.palavras.filter(w => w.h).flatMap(w => [el('dt', { textContent: `${w.q} (${w.w.length} letras)` }), el('dd', { textContent: w.h })]));
  const gabarito = (p, v) => {
    const letras = {};
    for (const w of p.palavras) [...w.w].forEach((l, i) => { letras[(w.r + (w.d === 'v' ? i : 0)) * v.colunas + w.c + (w.d === 'h' ? i : 0)] = l; });
    const mini = el('div', { className: 'mini' }); mini.style.setProperty('--colunas', v.colunas); mini.setAttribute('aria-hidden', 'true');
    for (let k = 0; k < v.colunas * v.linhas; k++) mini.append(el('span', { className: letras[k] ? '' : 'n', textContent: letras[k] || '' }));
    const lista = el('ul', {}, ...p.palavras.map(w => {
      const li = item(el('strong', { textContent: w.p }), ': ' + w.q);
      if (w.f) li.append(' ', link('https://pt.wikipedia.org/wiki/' + encodeURIComponent(w.f), 'Wikipédia'));
      return li;
    }));
    return el('div', { className: 'gabarito' }, mini, lista);
  };
  $('ajuda').append(
    el('h1', { textContent: 'Ajuda e respostas' }),
    el('h2', { textContent: 'Como jogar' }),
    el('ul', {},
      item('Nas cruzadas diretas, a definição fica dentro da própria grade. A seta mostra onde a palavra começa e para que lado ela segue.'),
      item('Toque em uma definição ou em uma casa branca e escreva. Toque de novo na mesma casa para trocar entre horizontal e vertical.'),
      item('As respostas vão sem acento e sem cedilha: “ação” vira ACAO.'),
      item('O sinal (?) marca a palavra que falta na frase.'),
      item('Travou? Abaixo da grade há uma opção com esse nome, com a dica da palavra e a revelação de uma letra.'),
      item('Se a letra da grade estiver pequena, use Ampliar grade.'),
      item('No computador: setas para andar, espaço para trocar a direção, Enter para a próxima definição.'),
      item('São cinco níveis, com dez cruzadinhas em cada um. O nível é escolhido no topo da tela.'),
      item('O que você preenche fica salvo neste navegador.')),
    el('h2', { textContent: 'Fontes e créditos' }),
    el('ul', {},
      item(link('https://4u.ia.br/app/cruzadas/', 'Cruzô, da 4U'), ': inspiração para o jogo no navegador, com teclado na tela e temas claro e escuro.'),
      item(link('https://github.com/AlfredoFilho/Palavras_PT-BR', 'Palavras_PT-BR, de Alfredo Filho'), ': lista usada para conferir a grafia das palavras em português.'),
      item(link('https://pt.wikipedia.org/', 'Wikipédia, a enciclopédia livre'), ': conferência de fatos e de vocabulário em tupi e em português de Portugal. Textos sob licença CC BY-SA. Os artigos consultados estão ligados às respostas.'),
      item(link('https://pt.wiktionary.org/', 'Wikcionário'), ': conferência dos termos em inglês, espanhol, francês, tupi e português de Portugal. Textos sob licença CC BY-SA.'),
      item('Letra: ', link('https://fonts.google.com/specimen/Archivo+Narrow', 'Archivo Narrow'), ', da Omnibus-Type, sob a licença SIL Open Font.')),
    el('p', { textContent: 'As grades e as definições foram criadas para este projeto.' }),
    el('h2', { textContent: 'Dicas e respostas' }),
    el('p', { textContent: 'Ficam fechadas para não estragar o jogo. Abra só a página que quiser conferir.' }),
    secao('Dicas', ...porNivel(dicasDe)),
    secao('Respostas (contém todas as soluções)', ...porNivel(gabarito)));
}
montarAjuda();

// ---------- navegação ----------
function rota() {
  const h = location.hash.slice(1), ajuda = h === 'ajuda', m = h.match(/^(\d+)-(\d+)$/), ultima = ler('ultima', null) || {};
  const limitar = (x, max) => Math.min(max, Math.max(1, x || 1)) - 1;
  const v = limitar(m ? +m[1] : ultima.nivel, NIVEIS.length), i = limitar(m ? +m[2] : ultima.pagina, NIVEIS[v].paginas.length);
  if (!abas.length || v !== nivel) abrirNivel(v);
  $('jogo').hidden = ajuda; $('ajuda').hidden = !ajuda;
  abas.forEach((a, j) => { if (!ajuda && j === i) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  scrollTo(0, 0);
  if (!ajuda) { guardar('ultima', { nivel: v + 1, pagina: i + 1 }); montar(i); }
  document.title = ajuda ? 'Ajuda e respostas · Cruzadinha' : `${paginas[i].titulo}, nível ${NIVEIS[v].nome.toLowerCase()} · Cruzadinha`;
}
addEventListener('hashchange', rota);
rota();
