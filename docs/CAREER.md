# APEX GP — Modo Carreira Cinematográfico (v1.0)

## O que foi implementado
- Story Engine com 15 capítulos, cenas, diálogos, escolhas e consequências.
- Progressão: Karting → F4 → F3 → F2 → F1 → Campeonato Mundial.
- Sistema de contratos com propostas de equipas, objetivos e renovação.
- Rivalidades, reputação, confiança da equipa e atributos do piloto.
- Corridas jogáveis integradas no motor de corrida existente (física e IA).
- Classificação de campeonato por pontos reais das corridas.
- Gravação local (localStorage), autosave e funcionamento offline (PWA).
- Cinema 2.5D em Canvas 2D: cenários, iluminação, chuva e personagens estilizados.
- Testes em `tests/career.test.mjs` (11 testes, todos a passar).

## Como correr
```bash
npm install
npm start
```
Abrir `http://127.0.0.1:3000`. O modo carreira está no menu principal.

## Ficheiros criados
- `public/js/story.js` — dados da história, capítulos, personagens, localizações, equipas juniores.
- `public/js/career.js` — estado da carreira, gravação, contratos, progressão, classificação.
- `public/js/career-ui.js` — ecrãs, fluxo narrativo, ofertas, corridas de carreira.
- `public/js/career-cinema.js` — renderizador cinematográfico 2.5D.
- `tests/career.test.mjs` — testes do modo carreira.
- `CAREER.md` — esta documentação.

## Ficheiros alterados
- `public/index.html` — ecrãs de carreira e história, botão no menu.
- `public/styles.css` — estilos da carreira e do modo história.
- `public/js/game.js` — suporte a elencos de carreira (roster).
- `public/js/sim.js` — escalas de física por categoria (velocidade, aderência, travagem).
- `public/js/render.js` — silhueta de kart para o karting.
- `public/js/ui.js` — integração do modo carreira.
- `public/sw.js` — cache offline atualizado (apexgp-v4).

## Recursos ainda necessários (não incluídos)
- Modelos 3D de personagens com animação facial e sincronização labial.
- Vozes gravadas para os diálogos e música cinematográfica.
- Logos e fotografias oficiais (não copiados por direitos de autor).
- Modelos 3D de karts e monolugares específicos por categoria (atualmente reutiliza o modelo de F1, com física escalada).
- Animações de cinemática em 3D e efeitos de câmara AAA.

## Limitações honestas
- O cinema é 2.5D ilustrado em Canvas 2D, não 3D real.
- Sem áudio de voz; os diálogos são texto.
- As corridas de carreira dependem da condução do jogador; a IA não substitui o jogador.
EOF
