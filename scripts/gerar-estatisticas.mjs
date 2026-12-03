// Gera os cards de estatísticas do perfil (SVG) com dados públicos e privados.
// Uso: STATS_TOKEN=<token> node scripts/gerar-estatisticas.mjs
// Token precisa de: repo + read:user. Os cards mostram só números e nomes de linguagens,
// nunca nomes de repositórios privados.
import { mkdirSync, writeFileSync } from 'node:fs';

const LOGIN = process.env.GH_LOGIN || 'Wendell95Araujo';
const TOKEN = process.env.STATS_TOKEN;
const SAIDA = 'assets/stats';

if (!TOKEN) {
  console.error('Defina STATS_TOKEN.');
  process.exit(1);
}

async function gql(query, tentativas = 4) {
  let ultimoErro;
  for (let i = 1; i <= tentativas; i++) {
    try {
      const res = await fetch('https://api.github.com/graphql', {
        method: 'POST',
        headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ query }),
      });
      const texto = await res.text();
      let json;
      try {
        json = JSON.parse(texto);
      } catch {
        throw new Error(`Resposta inválida (HTTP ${res.status})`);
      }
      if (!res.ok || json.errors) throw new Error(JSON.stringify(json.errors || res.status));
      return json.data;
    } catch (e) {
      ultimoErro = e;
      await new Promise((r) => setTimeout(r, 2000 * i));
    }
  }
  throw new Error('Falha na API do GitHub: ' + ultimoErro.message);
}

// Nota (S, A+, A, A-, B+, B, B-, C+, C): mesma fórmula do projeto github-readme-stats
// (src/calculateRank.js), usando a contagem de commits de todos os anos.
function calcularNota({ commits, prs, issues, reviews, stars, followers }) {
  const expCdf = (x) => 1 - 2 ** -x;
  const logNormalCdf = (x) => x / (1 + x);
  const pesos = { commits: 2, prs: 3, issues: 1, reviews: 1, stars: 4, followers: 1 };
  const total = Object.values(pesos).reduce((a, b) => a + b, 0);
  const rank =
    1 -
    (pesos.commits * expCdf(commits / 1000) +
      pesos.prs * expCdf(prs / 50) +
      pesos.issues * expCdf(issues / 25) +
      pesos.reviews * expCdf(reviews / 2) +
      pesos.stars * logNormalCdf(stars / 50) +
      pesos.followers * logNormalCdf(followers / 10)) /
      total;
  const limites = [1, 12.5, 25, 37.5, 50, 62.5, 75, 87.5, 100];
  const niveis = ['S', 'A+', 'A', 'A-', 'B+', 'B', 'B-', 'C+', 'C'];
  return { nivel: niveis[limites.findIndex((l) => rank * 100 <= l)], percentil: rank * 100 };
}

async function coletar() {
  const { user: eu } = await gql(`{ user(login: "${LOGIN}") { id } }`);
  const base = await gql(`{
    user(login: "${LOGIN}") {
      createdAt
      pullRequests { totalCount }
      issues { totalCount }
      id
      followers { totalCount }
      repositories(ownerAffiliations: OWNER, isFork: false, first: 100) {
        totalCount
        nodes {
          isPrivate
          stargazerCount
          defaultBranchRef {
            target {
              ... on Commit {
                doAutor: history(author: { id: "__ID__" }) { totalCount }
                total: history { totalCount }
              }
            }
          }
          languages(first: 10, orderBy: { field: SIZE, direction: DESC }) {
            edges { size node { name color } }
          }
        }
      }
    }
  }`.replace('__ID__', eu.id));
  const u = base.user;

  // Commits: o GitHub só devolve 1 ano por consulta, então somamos ano a ano.
  const anoInicial = new Date(u.createdAt).getUTCFullYear();
  const anoAtual = new Date().getUTCFullYear();
  const aliases = [];
  for (let y = anoInicial; y <= anoAtual; y++) {
    aliases.push(`a${y}: contributionsCollection(from: "${y}-01-01T00:00:00Z", to: "${y}-12-31T23:59:59Z") {
      totalCommitContributions restrictedContributionsCount totalPullRequestReviewContributions }`);
  }
  const anos = await gql(`{ user(login: "${LOGIN}") { ${aliases.join('\n')} } }`);
  let commitsPublicos = 0;
  let commitsPrivados = 0;
  let reviews = 0;
  for (const v of Object.values(anos.user)) {
    commitsPublicos += v.totalCommitContributions;
    commitsPrivados += v.restrictedContributionsCount;
    reviews += v.totalPullRequestReviewContributions;
  }

  const repos = u.repositories.nodes;
  const linguagens = new Map();
  for (const r of repos) {
    for (const e of r.languages.edges) {
      const atual = linguagens.get(e.node.name) || { nome: e.node.name, cor: e.node.color || '#8b949e', bytes: 0 };
      atual.bytes += e.size;
      linguagens.set(e.node.name, atual);
    }
  }

  // Commits do autor na branch padrão de cada repositório próprio (inclui privados).
  // Não depende da opção "Private contributions" do perfil.
  let commitsAutor = 0;
  let commitsTotais = 0;
  for (const r of repos) {
    const h = r.defaultBranchRef && r.defaultBranchRef.target;
    if (h) {
      commitsAutor += h.doAutor ? h.doAutor.totalCount : 0;
      commitsTotais += h.total ? h.total.totalCount : 0;
    }
  }

  const estrelas = repos.reduce((s, r) => s + r.stargazerCount, 0);
  const nota = calcularNota({
    commits: commitsAutor,
    prs: u.pullRequests.totalCount,
    issues: u.issues.totalCount,
    reviews,
    stars: estrelas,
    followers: u.followers.totalCount,
  });

  return {
    nota,
    reviews,
    seguidores: u.followers.totalCount,
    commits: commitsAutor,
    commitsAutor,
    commitsTotais,
    commitsPublicos,
    commitsPrivados,
    prs: u.pullRequests.totalCount,
    issues: u.issues.totalCount,
    repos: u.repositories.totalCount,
    estrelas,
    linguagens: [...linguagens.values()].sort((a, b) => b.bytes - a.bytes),
  };
}

const TEMAS = {
  light: { bg: '#ffffff', borda: '#d0d7de', texto: '#1f2328', suave: '#656d76', destaque: '#0969da' },
  dark: { bg: '#0d1117', borda: '#30363d', texto: '#e6edf3', suave: '#8b949e', destaque: '#58a6ff' },
};

const TEXTOS = {
  pt: {
    locale: 'pt-BR',
    tituloStats: 'Estatísticas do GitHub',
    tituloLangs: 'Linguagens mais usadas',
    commits: 'Commits (públicos e privados)',
    prs: 'Pull requests',
    issues: 'Issues',
    repos: 'Repositórios',
    estrelas: 'Estrelas recebidas',
    nota: 'Nota',
  },
  en: {
    locale: 'en-US',
    tituloStats: 'GitHub stats',
    tituloLangs: 'Top languages',
    commits: 'Commits (public and private)',
    prs: 'Pull requests',
    issues: 'Issues',
    repos: 'Repositories',
    estrelas: 'Stars received',
    nota: 'Rank',
  },
  es: {
    locale: 'es-419',
    tituloStats: 'Estadísticas de GitHub',
    tituloLangs: 'Lenguajes más usados',
    commits: 'Commits (públicos y privados)',
    prs: 'Pull requests',
    issues: 'Issues',
    repos: 'Repositorios',
    estrelas: 'Estrellas recibidas',
    nota: 'Nota',
  },
};

const FONTE = "-apple-system, 'Segoe UI', Helvetica, Arial, sans-serif";
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function moldura(w, h, t, titulo, corpo) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(titulo)}">
  <rect x="0.5" y="0.5" width="${w - 1}" height="${h - 1}" rx="8" fill="${t.bg}" stroke="${t.borda}"/>
  <text x="24" y="36" font-family="${FONTE}" font-size="18" font-weight="600" fill="${t.destaque}">${esc(titulo)}</text>
  ${corpo}
</svg>
`;
}

function cardStats(d, tx, t) {
  const fmt = new Intl.NumberFormat(tx.locale);
  const linhas = [
    [tx.commits, d.commits],
    [tx.prs, d.prs],
    [tx.issues, d.issues],
    [tx.repos, d.repos],
    [tx.estrelas, d.estrelas],
  ];
  const corpo = linhas
    .map(([nome, valor], i) => {
      const y = 70 + i * 26;
      return `<text x="24" y="${y}" font-family="${FONTE}" font-size="14" fill="${t.suave}">${esc(nome)}</text>
  <text x="310" y="${y}" font-family="${FONTE}" font-size="14" font-weight="600" fill="${t.texto}" text-anchor="end">${fmt.format(valor)}</text>`;
    })
    .join('\n  ');

  // Círculo da nota: o anel preenche mais quanto melhor o percentil.
  const raio = 40;
  const circ = 2 * Math.PI * raio;
  const preenchido = Math.max(0, Math.min(1, (100 - d.nota.percentil) / 100));
  const nota = `<g transform="translate(403 118)">
    <circle r="${raio}" fill="none" stroke="${t.borda}" stroke-width="6"/>
    <circle r="${raio}" fill="none" stroke="${t.destaque}" stroke-width="6" stroke-linecap="round"
      stroke-dasharray="${(circ * preenchido).toFixed(1)} ${circ.toFixed(1)}" transform="rotate(-90)"/>
    <text font-family="${FONTE}" font-size="30" font-weight="700" fill="${t.texto}" text-anchor="middle" dominant-baseline="central">${esc(d.nota.nivel)}</text>
  </g>
  <text x="403" y="182" font-family="${FONTE}" font-size="12" fill="${t.suave}" text-anchor="middle">${esc(tx.nota)}</text>`;
  return moldura(495, 200, t, tx.tituloStats, corpo + '\n  ' + nota);
}

function cardLinguagens(d, tx, t) {
  const top = d.linguagens.slice(0, 6);
  const total = d.linguagens.reduce((s, l) => s + l.bytes, 0) || 1;
  const larguraBarra = 447;
  let x = 24;
  const segmentos = top
    .map((l, i) => {
      const w = i === top.length - 1 ? 24 + larguraBarra - x : Math.max(2, Math.round((l.bytes / total) * larguraBarra));
      const seg = `<rect x="${x}" y="52" width="${w}" height="10" fill="${esc(l.cor)}"/>`;
      x += w;
      return seg;
    })
    .join('\n  ');
  const legenda = top
    .map((l, i) => {
      const col = i % 2;
      const lin = Math.floor(i / 2);
      const cx = 24 + col * 225;
      const cy = 90 + lin * 26;
      const pct = ((l.bytes / total) * 100).toFixed(1);
      return `<circle cx="${cx + 5}" cy="${cy - 5}" r="5" fill="${esc(l.cor)}"/>
  <text x="${cx + 18}" y="${cy}" font-family="${FONTE}" font-size="13" fill="${t.texto}">${esc(l.nome)} <tspan fill="${t.suave}">${pct}%</tspan></text>`;
    })
    .join('\n  ');
  return moldura(495, 200, t, tx.tituloLangs, `<clipPath id="barra"><rect x="24" y="52" width="${larguraBarra}" height="10" rx="5"/></clipPath>
  <g clip-path="url(#barra)">
  ${segmentos}
  </g>
  ${legenda}`);
}

const dados = await coletar();
mkdirSync(SAIDA, { recursive: true });
for (const [idioma, tx] of Object.entries(TEXTOS)) {
  for (const [tema, t] of Object.entries(TEMAS)) {
    writeFileSync(`${SAIDA}/stats-${idioma}-${tema}.svg`, cardStats(dados, tx, t));
    writeFileSync(`${SAIDA}/langs-${idioma}-${tema}.svg`, cardLinguagens(dados, tx, t));
  }
}
console.log(
  `commits (por repositorio): ${dados.commitsAutor} do autor de ${dados.commitsTotais} nos repos | perfil: ${dados.commitsPublicos} publicos + ${dados.commitsPrivados} privados | prs ${dados.prs} | issues ${dados.issues} | repos ${dados.repos} | estrelas ${dados.estrelas} | linguagens ${dados.linguagens.length} | reviews ${dados.reviews} | seguidores ${dados.seguidores} | nota ${dados.nota.nivel} (percentil ${dados.nota.percentil.toFixed(1)})`
);
