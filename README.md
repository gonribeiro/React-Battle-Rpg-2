<h1 align="center">
    React Battle RPG v2
</h1>

<p align="center">
  <img src="https://img.shields.io/static/v1?label=license&message=MIT&color=orange&labelColor=121214" alt="License">

  <img src="https://img.shields.io/github/forks/gonribeiro/React-Battle-Rpg-v2?label=forks&message=MIT&color=orange&labelColor=121214" alt="Forks">

  <img src="https://img.shields.io/github/stars/gonribeiro/React-Battle-Rpg-v2?label=stars&message=MIT&color=orange&labelColor=121214" alt="Stars">
</p>

Um RPG de exploração e batalhas por turnos que roda no navegador, no computador ou no celular.

A repórter **Adriana**, do *Jornal da Noite*, investiga a água contaminada da cidade. A pista leva a uma fábrica abandonada, de onde um líquido estranho escorre direto para o rio, e onde criaturas agressivas se escondem no escuro.

> **Sobre o desenvolvimento**
>
> O [React Battle RPG v1](https://github.com/gonribeiro/React-Battle-Rpg) foi desenvolvido inteiramente à mão. A única exceção são os monstrinhos, alterados recentemente para remover as referências (nomes e artes) a uma famosa franquia de jogos.
>
> Já o **React Battle RPG v2** foi desenvolvido com o uso de *vibe coding*, ou seja, com programação assistida por inteligência artificial.

## O que há de novo em relação à v1

- **Exploração**: mapas em pixel art para andar livremente, conversar com pessoas, examinar objetos e encontrar itens.
- **Batalhas aleatórias** no mato alto e em lugares escuros, além das batalhas da história e contra outros personagens.
- **Música e efeitos sonoros** originais, em estilo chiptune, sintetizados no próprio navegador.
- **Animações de batalha**: monstrinhos balançando como nos RPGs clássicos, investidas, golpes com efeitos por tipo, números de dano, tremor de tela e golpes críticos.
- **Progressão**: níveis, experiência, golpes novos, evolução, tipos (Água, Fogo, Planta, Veneno, Sombra), envenenamento e itens.
- **A mesma história da v1**, agora explorável, com os três finais (bom, ruim e secreto). A continuação da investigação fica para uma próxima versão.
- **Jogo salvo** automaticamente no navegador.
- **Pontuação e classificação geral**: as batalhas da história dão pontos (com as regras da v1) e, no fim, dá para entrar na classificação com a conta Google.

A regra de batalha da v1 continua lá: cada golpe soma o ataque a um dado de 1 a 6, contra a defesa somada a outro dado.

## Controles

| Ação | Teclado | Botões na tela (celular e computador) |
| --- | --- | --- |
| Andar | Setas ou WASD | Direcional |
| Correr | Segurar X ou Shift | Segurar B |
| Interagir / confirmar | Z, Enter ou Espaço | A |
| Voltar | X | B |
| Mochila (itens, diário, salvar, som) | Esc | MOCHILA |
| Som (volumes e liga/desliga) | M liga/desliga | Botão de som |

## Rodando localmente

```bash
$ git clone https://github.com/gonribeiro/React-Battle-Rpg-v2 # clone o projeto
$ cd React-Battle-Rpg-v2  # acesse
$ npm install             # instale as dependências
$ npm run dev             # http://localhost:5180 (ou a porta que o Vite indicar)
$ npm run build           # gera a versão de produção em dist/
```

Para gerar a versão de produção, é preciso configurar a classificação (login com Google), copiando `.env.example` para `.env.local` e preenchendo os dois campos. Sem isso, o jogo roda em modo de desenvolvimento com a classificação e o login desligados.

### Testes

```bash
$ npm test                # testes rápidos: regras, dados, mapas, salvamento e roteiro (Vitest)
$ npm run test:e2e        # testes no navegador: telas, batalha, fuga e os três finais (Playwright + Chrome)
$ npm run test:all        # tudo: tipos, testes rápidos, verificador de mapas e testes no navegador
```

Os testes no navegador usam o Google Chrome instalado na máquina (`/usr/bin/google-chrome`); para outro caminho, defina `CHROME_PATH`.

O jogo é 100% estático: o conteúdo de `dist/` pode ser publicado em qualquer hospedagem de arquivos (Cloudflare Pages, Firebase Hosting, GitHub Pages etc.), inclusive em uma subpasta.

## Estrutura

- `src/game/data.ts`: tipos, golpes, monstrinhos e itens
- `src/game/story.ts`: o roteiro, com todas as cenas, diálogos e eventos
- `src/game/maps.ts`: os mapas, desenhados como texto (cada caractere é um tile)
- `src/game/songs.ts` e `src/game/audio.ts`: as músicas e o sintetizador
- `src/game/sprites.ts`: a pixel art dos personagens, tiles e objetos
- `src/components/`: cenário, batalha, menus e diálogos
- `server/`: o servidor da classificação (Cloudflare Worker + banco D1)

## Créditos

- **Criação, história e personagens:** Tiago Ribeiro
- **Artes dos monstrinhos e personagens:** geradas por IA
- **Feito com:** React, TypeScript e Vite
- **Código aberto:** [github.com/gonribeiro/React-Battle-Rpg-v2](https://github.com/gonribeiro/React-Battle-Rpg-v2)
- **Site:** [shonenbrasil.com/games](https://www.shonenbrasil.com/games/), com outros jogos do autor

## Licença

Este projeto está licenciado sob a Licença MIT. Veja o arquivo de [LICENÇA](LICENSE.md) para detalhes.

---
<p align="center">História e jogo criados por 💜 Tiago Ribeiro</p>
