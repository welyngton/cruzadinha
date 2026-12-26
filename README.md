# Cruzadinha

Dez páginas de palavras cruzadas diretas, de nível fácil, para jogar no navegador: https://welyngton.github.io/cruzadinha/

Os temas vão de história a cultura pop, com termos em inglês, espanhol, francês, tupi e português de Portugal. As dicas ficam recolhidas em **Travou?**, abaixo da grade. A página **Ajuda e créditos** traz as fontes e, em seções fechadas, as dicas e respostas.

## Arquivos

É um site estático em JavaScript puro, sem etapa de build. Basta abrir `index.html`.

- `index.html`, `estilo.css`, `jogo.js`: o jogo
- `dados.js`: as grades prontas, geradas pelo script abaixo
- `ferramentas/banco.txt`: palavras, definições e dicas
- `ferramentas/gerar.js`: monta as grades a partir do banco
- `ferramentas/ver.js`: confere os cruzamentos (`-v` imprime as grades)

Para gerar grades novas (Node 18 ou mais recente):

```bash
SEMENTE=8 node ferramentas/gerar.js [caminho/Palavras_PT-BR.txt]
node ferramentas/ver.js
```

O caminho opcional confere a grafia na lista de Alfredo Filho.

## Fontes

- [Cruzô, da 4U](https://4u.ia.br/app/cruzadas/): inspiração
- [Palavras_PT-BR, de Alfredo Filho](https://github.com/AlfredoFilho/Palavras_PT-BR): conferência da grafia
- [Wikipédia](https://pt.wikipedia.org/) e [Wikcionário](https://pt.wiktionary.org/): conferência de fatos e de termos estrangeiros (CC BY-SA)
- [Archivo Narrow](https://github.com/Omnibus-Type/ArchivoNarrow), da Omnibus-Type: letra (SIL Open Font License)
