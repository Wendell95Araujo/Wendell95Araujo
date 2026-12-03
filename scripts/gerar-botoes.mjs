// Gera os botões (SVG) usados nos links dos projetos do README.
// Uso: node scripts/gerar-botoes.mjs
import { mkdirSync, writeFileSync } from 'node:fs';

const SAIDA = 'assets/botoes';
const FONTE = "-apple-system, 'Segoe UI', Helvetica, Arial, sans-serif";

// Ícones desenhados numa caixa de 14x14, em branco.
const ICONES = {
  play: '<polygon points="2,0.5 2,13.5 13,7" fill="#fff"/>',
  web: `<g fill="none" stroke="#fff" stroke-width="1.4" stroke-linecap="round">
      <circle cx="7" cy="7" r="6"/><ellipse cx="7" cy="7" rx="2.6" ry="6"/><line x1="1" y1="7" x2="13" y2="7"/></g>`,
  code: `<g fill="none" stroke="#fff" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
      <polyline points="4.5,2.5 0.8,7 4.5,11.5"/><polyline points="9.5,2.5 13.2,7 9.5,11.5"/></g>`,
  lock: `<g fill="#fff"><rect x="2" y="6.2" width="10" height="7" rx="1.6"/></g>
      <path d="M4.2 6.4V4.6a2.8 2.8 0 0 1 5.6 0v1.8" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/>`,
};

// cor de fundo e borda por tipo; escolhidas para funcionar nos temas claro e escuro
const ESTILOS = {
  verde: { fundo: '#2da44e', borda: '#1f883d' },
  cinza: { fundo: '#57606a', borda: '#424a53' },
  escuro: { fundo: '#6e7781', borda: '#57606a' },
};

const BOTOES = [
  // arquivo, texto, ícone, estilo
  ['pt-jogar', 'Jogar', 'play', 'verde'],
  ['pt-online', 'Ver online', 'web', 'verde'],
  ['pt-site', 'Ver site', 'web', 'verde'],
  ['pt-codigo', 'Código', 'code', 'cinza'],
  ['pt-privado', 'Código privado', 'lock', 'escuro'],
  ['en-play', 'Play', 'play', 'verde'],
  ['en-live', 'Live', 'web', 'verde'],
  ['en-site', 'Visit site', 'web', 'verde'],
  ['en-code', 'Code', 'code', 'cinza'],
  ['en-private', 'Private code', 'lock', 'escuro'],
  ['es-jugar', 'Jugar', 'play', 'verde'],
  ['es-online', 'Ver en línea', 'web', 'verde'],
  ['es-sitio', 'Ver sitio', 'web', 'verde'],
  ['es-codigo', 'Código', 'code', 'cinza'],
  ['es-privado', 'Código privado', 'lock', 'escuro'],
];

const esc = (s) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function botao(texto, icone, estilo) {
  const e = ESTILOS[estilo];
  const larguraTexto = Math.round(texto.length * 7.4);
  const w = 14 + 14 + 8 + larguraTexto + 14;
  const h = 32;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(texto)}">
  <rect x="0.5" y="0.5" width="${w - 1}" height="${h - 1}" rx="7" fill="${e.fundo}" stroke="${e.borda}"/>
  <g transform="translate(14 9)">${ICONES[icone]}</g>
  <text x="${14 + 14 + 8}" y="21" font-family="${FONTE}" font-size="13" font-weight="600" fill="#ffffff" textLength="${larguraTexto}" lengthAdjust="spacingAndGlyphs">${esc(texto)}</text>
</svg>
`;
}

mkdirSync(SAIDA, { recursive: true });
for (const [arquivo, texto, icone, estilo] of BOTOES) {
  writeFileSync(`${SAIDA}/${arquivo}.svg`, botao(texto, icone, estilo));
}
console.log(`${BOTOES.length} botões gerados em ${SAIDA}`);
