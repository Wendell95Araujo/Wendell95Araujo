// Gera os botões do cabeçalho (Portfólio, LinkedIn, Instagram) e do seletor de idioma (bandeira + nome).
// Uso: node scripts/gerar-botoes-perfil.mjs
// As bandeiras (flagcdn.com) ficam em scripts/botoes/ e vão embutidas: SVG usado como <img> não carrega URL externa.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { ICONES } from './botoes/icones.mjs';

const SAIDA = 'assets/botoes';
const FONTE = "-apple-system, 'Segoe UI', Helvetica, Arial, sans-serif";
const esc = (s) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const bandeira = (c) => `data:image/png;base64,${readFileSync(`scripts/botoes/flag-${c}.png`).toString('base64')}`;

// Botão de 32 px: ícone (14x14) ou bandeira (20x14) à esquerda e o texto.
function botao(texto, fundo, borda, desenho, larguraIcone) {
  const lt = Math.round(texto.length * 7.4);
  const xTexto = 14 + larguraIcone + 8;
  const w = xTexto + lt + 14;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="32" viewBox="0 0 ${w} 32" role="img" aria-label="${esc(texto)}">
  <rect x="0.5" y="0.5" width="${w - 1}" height="31" rx="7" fill="${fundo}" stroke="${borda}"/>
  <g transform="translate(14 9)">${desenho}</g>
  <text x="${xTexto}" y="21" font-family="${FONTE}" font-size="13" font-weight="600" fill="#ffffff" textLength="${lt}" lengthAdjust="spacingAndGlyphs">${esc(texto)}</text>
</svg>
`;
}

const flag = (c) => `<clipPath id="f"><rect width="20" height="14" rx="2"/></clipPath>
    <image href="${bandeira(c)}" width="20" height="14" preserveAspectRatio="none" clip-path="url(#f)"/>`;

const LISTA = [
  ['perfil-portfolio-pt', 'Portfólio', '#0e8a9c', '#0b7383', ICONES.web, 14],
  ['perfil-portfolio-en', 'Portfolio', '#0e8a9c', '#0b7383', ICONES.web, 14],
  ['perfil-portfolio-es', 'Portafolio', '#0e8a9c', '#0b7383', ICONES.web, 14],
  ['perfil-linkedin', 'LinkedIn', '#0A66C2', '#084e96', ICONES.linkedin, 14],
  ['perfil-instagram', 'Instagram', '#d6336c', '#b02a5b', ICONES.instagram, 14],
];
// idioma atual em azul; os outros em cinza
for (const [id, nome, c] of [['pt', 'Português', 'br'], ['en', 'English', 'us'], ['es', 'Español', 'es']]) {
  LISTA.push([`idioma-${id}`, nome, '#6e7781', '#57606a', flag(c), 20]);
  LISTA.push([`idioma-${id}-atual`, nome, '#0969da', '#0550ae', flag(c), 20]);
}

mkdirSync(SAIDA, { recursive: true });
for (const [arq, ...args] of LISTA) writeFileSync(`${SAIDA}/${arq}.svg`, botao(...args));
console.log(`${LISTA.length} botões gerados em ${SAIDA}`);
