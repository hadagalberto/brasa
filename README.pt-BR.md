<p align="center">
  <a href="https://github.com/hadagalberto/brasa">
    <img src=".github/assets/home-1440-dark.webp" alt="Página inicial do Brasa no tema escuro" width="1440" />
  </a>
</p>

<h1 align="center">Brasa</h1>

<p align="center"><strong>Um tema premium para Astro, com primeira opção escura e acento em brasa.</strong></p>

<p align="center">
  <a href="LICENSE">Licença MIT</a> · <a href="https://astro.build">Feito com Astro</a> ·
  <a href="README.md">English</a>
</p>

Brasa é um tema de código aberto para sites de produto e SaaS: landing page,
blog, documentação, preços, changelog e todo o ferramental estático que os torna
rápidos. É quente onde a maioria dos temas é fria — um canvas quase preto com um
toque de marrom, um gradiente em brasa do vermelho-alaranjado ao âmbar,
tipografia editorial com serifa e atenção obsessiva à velocidade e à
acessibilidade.

Tudo é real. Sem lorem ipsum, seções placeholder, TODOs ou links quebrados. O
produto de demonstração é **Brasa Cloud — prévias de deploy para times**, escrito
em inglês e português.

---

## O que vem incluído

| Superfície                        | O que você recebe                                                                                                                                                                                                                                                                                      |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Home**                          | Glow em brasa que reage ao ponteiro, mock de dashboard de deploys em HTML/CSS, nuvem de wordmarks em SVG, bento de seis cartões com spotlight, etapas desenhadas no scroll, abas de código com Expressive Code, métricas animadas, carrossel de depoimentos acessível, teaser de preços e FAQ animada. |
| **Preços**                        | Três planos mais enterprise, alternância mensal/anual sem mudança de layout, tabela comparativa responsiva e FAQ.                                                                                                                                                                                      |
| **Blog**                          | Post em destaque, grade, tags, autores, paginação, tempo de leitura, índice fixo, posts relacionados, botões de compartilhar, feeds RSS + JSON nos dois idiomas e cards OG gerados.                                                                                                                    |
| **Docs**                          | Onze páginas reais por idioma documentando o próprio tema, sidebar ordenada e recolhível, drawer mobile, breadcrumbs, TOC, links de edição e exemplos vivo de componentes.                                                                                                                             |
| **Changelog**                     | Linha do tempo a partir de uma collection, badges de versão e âncoras.                                                                                                                                                                                                                                 |
| **Sobre · Contato · 404 · Legal** | Páginas de apoio completas, nos dois idiomas, formulários acessíveis e estado de erro alinhado à marca.                                                                                                                                                                                                |
| **Busca**                         | Índice estático Pagefind com paleta de comandos (`Ctrl/⌘+K` ou `/`), navegação por teclado e resultados ancorados em títulos de seção.                                                                                                                                                                 |

### Detalhes de design e engenharia

- **Sistema OKLCH com primeira opção escura** — tokens semânticos em `:root` e `[data-theme='light']`, superfícies por luminosidade, hairlines com `color-mix()`, sem preto ou branco puros, contraste AA/AAA.
- **Um matiz para re-temar tudo** — mude `colors.accentHue` em `brasa.config.ts`; tokens CSS, temas de sintaxe e imagens OG recalculam.
- **Tipografia editorial** — Fraunces, Geist e Geist Mono variáveis auto-hospedadas via Fontsource, com `font-display: swap`; só a Fraunces regular e a Geist são pré-carregadas.
- **Movimento com propósito** — eases de 150–400 ms, revelações por scroll com fallback visível, View Transitions com morph de card, `prefers-reduced-motion` respeitado.
- **Zero frameworks de UI** — ilhas em TypeScript puro com listeners delegados; JS total por página abaixo de 20 KB gzip (assertado em teste).
- **Acessível por padrão** — skip link, anéis de foco em brasa, focus traps, `<details>` nativo, formulários rotulados e zero violações axe em todas as rotas e temas.

### Galeria visual

| Escuro                                                                                      | Claro                                                                                       |
| ------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| <img src=".github/assets/home-1440-dark.webp" alt="Home — escuro" width="640" />            | <img src=".github/assets/home-1440-light.webp" alt="Home — claro" width="640" />            |
| <img src=".github/assets/pricing-1440-dark.webp" alt="Preços — escuro" width="640" />       | <img src=".github/assets/pricing-1440-light.webp" alt="Preços — claro" width="640" />       |
| <img src=".github/assets/docs-components-1440-dark.webp" alt="Docs — escuro" width="640" /> | <img src=".github/assets/docs-components-1440-light.webp" alt="Docs — claro" width="640" /> |

Essas seis imagens vêm de `npm run screenshots` (WebP, menos de 300 KB cada, em
`.github/assets/`). A suíte de testes nunca as grava: regressões visuais são
detectadas por `tests/demo/visual.spec.ts`, que compara com baselines Linux.

---

## Início rápido

O Brasa não é publicado no npm. Comece pelo repositório no GitHub, como
template ou como clone:

```sh
# Um site novo a partir do template (copia o repositório em main)
npm create astro@latest -- --template hadagalberto/brasa meu-site
#   ou, equivalente: npx degit hadagalberto/brasa meu-site

cd meu-site
npm install
npm run reset      # opcional: reduz a demo a um post, um doc, um autor e uma versão
npm run dev        # http://localhost:4321
```

Para trabalhar no próprio tema:

```sh
git clone https://github.com/hadagalberto/brasa.git
cd brasa
npm install
npm run dev
```

Requer **Node.js 22.23.4 ou superior** (o mínimo que o Astro 7 suporta; o `.nvmrc` fixa o 22,
e a CI também testa o Node 24).

**O que o template copia.** Templates não têm lista de exclusão, então um
projeto novo recebe o repositório inteiro. `npm run reset` remove o que
descreve o Brasa e não o seu site: o conteúdo demo (exceto um exemplo de cada
tipo), a suíte `tests/demo/` e suas baselines visuais, `SPEC.md`,
`CHANGELOG.md` e `docs/`, e troca o perfil de autor do mantenedor por um
provisório (`your-name`). O workflow de deploy no Pages continua no projeto, mas
só roda depois que você o ligar ([GitHub Pages](#github-pages)). Apague também `.github/assets/` e
`.github/workflows/visual-baselines.yml` se não quiser as imagens do README e o
workflow de baselines. A suíte do tema (`npm run test:theme`) continua passando
depois dessas edições; a CI prova isso a cada push.

## Scripts

| Comando                                   | O que faz                                                                |
| ----------------------------------------- | ------------------------------------------------------------------------ |
| `npm run dev`                             | Inicia o servidor de desenvolvimento                                     |
| `npm run build`                           | Valida frontmatter, gera `dist/` e o índice Pagefind (com busca ativa)   |
| `npm run preview`                         | Serve o site gerado localmente                                           |
| `npm run check`                           | `astro check` — diagnósticos de TypeScript e templates                   |
| `npm run lint`                            | ESLint                                                                   |
| `npm run format` / `npm run format:check` | Prettier (Astro + Tailwind, finais de linha LF)                          |
| `npm test`                                | Playwright e axe (`tests/theme` e `tests/demo`), depois regressão visual |
| `npm run test:theme`                      | Suíte do tema, independente do conteúdo, mais as verificações do site    |
| `npm run test:unit`                       | Suítes `node:test` (crawler, helpers, workflows, script de reset)        |
| `npm run test:links`                      | Site gerado: links internos, imagens OG, sitemap, robots.txt, HTML       |
| `npm run test:build`                      | Builds reais: fallbacks de `SITE_URL`, posts `.md`, imagens de capa      |
| `npm run screenshots`                     | Regenera as seis imagens do README em `.github/assets/`                  |
| `npm run reset`                           | Remove o conteúdo demo e os arquivos do tema (`-- --dry` só lista)       |
| `npm run lhci`                            | Lighthouse CI, perfis mobile e desktop (≥ 0,98 em todas as categorias)   |
| `npm run verify:mdx`                      | Valida frontmatter, imports e blocos de código de todos os MDX           |
| `npm run check:engines`                   | Confere `engines.node` com a dependência mais exigente                   |
| `npm run og`                              | Regenera a imagem Open Graph padrão (`public/og.png`)                    |

Sempre rode o build antes dos testes: Playwright, Lighthouse e as verificações do site servem `dist/`.

## Configuração

Tudo fica em [`src/brasa.config.ts`](src/brasa.config.ts):

```ts
export const brasa: BrasaConfig = {
  site: { name: 'Brasa', github: 'https://github.com/hadagalberto/brasa' /* … */ },
  logo: { text: 'brasa' },
  nav: [/* … */],
  footer: { columns: [/* … */], socials: [/* … */], newsletter: { action: '' }, note: '…' },
  locales: { default: 'en', available: [/* en, pt-br */] },
  colors: { accentHue: 35 },
  fonts: { display: 'Fraunces Variable', sans: 'Geist Variable', mono: 'Geist Mono Variable' },
  features: { blog: true, docs: true, changelog: true, search: true },
  basePath: '/',
  contact: { action: '' },
};
```

- **Matiz do acento** — `colors.accentHue` controla a escala OKLCH, os temas de código e as imagens OG. A rota `/styleguide` tem um slider ao vivo.
- **Toggles de recursos** — `features` controla quais seções aparecem na navegação, rodapé, feeds e diálogo de busca.
- **Caminho base** — `basePath` (ou `PAGES_BASE_PATH`) define o base de deploy; Playwright e Lighthouse usam o mesmo valor.
- **Formulários** — `footer.newsletter.action` e `contact.action` (ou `CONTACT_FORM_ACTION`) apontam para um endpoint estático. Vazios mantêm o estado local de demonstração/sucesso.
- **Conteúdo** — `src/content/` contém blog, docs, autores e changelog com schemas Zod; adicionar um arquivo `.md` ou `.mdx` atualiza índices, feeds, sitemap, sidebar, paginação e imagem OG. Um post pode definir `cover` (imagem local, otimizada para WebP responsivo) com `coverAlt` obrigatório; a capa passa a ser também o cartão social. O campo `lang` aceita exatamente os códigos de `locales.available`.

Veja [Configuration](https://hadagalberto.github.io/brasa/docs/configuration/) e
[Design tokens](https://hadagalberto.github.io/brasa/docs/design-tokens/).

## Deploy

A saída é estática (`dist/`). Todos os alvos abaixo executam `npm ci && npm run build`
e publicam `dist`. Duas variáveis importam:

- `SITE_URL` — a origem pública, usada em canonical, hreflang, sitemap, RSS,
  JSON Feed e Open Graph. Sem ela, o build usa a variável do próprio host
  (`VERCEL_PROJECT_PRODUCTION_URL` na Vercel, `URL` no Netlify, `CF_PAGES_URL`
  no Cloudflare Pages) e, na falta dessas, `https://example.com` com um aviso
  bem visível.
- `PAGES_BASE_PATH` — só para deploy em subcaminho (`/repo`). Links relativos à
  raiz em Markdown e MDX recebem o caminho base automaticamente.

### GitHub Pages

O workflow incluído, [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml),
vem **desligado** na sua cópia: ele só publica a demo do próprio tema, então um
projeto novo nunca publica no Pages de surpresa. Para ligar:

1. Ative **Settings → Pages → Source: GitHub Actions**.
2. Crie a variável de repositório `DEPLOY_PAGES` com o valor `true`
   (**Settings → Secrets and variables → Actions → Variables**). A partir daí
   todo push em `main` publica. Sem a variável, você ainda pode rodar o
   workflow à mão pela aba **Actions**.

Ele lê o caminho base e a URL do site de `actions/configure-pages`; páginas de
projeto (`/<repo>`), páginas de usuário e domínios próprios dispensam edições no
workflow, inclusive em forks e repositórios renomeados.

### Vercel

Importe o repositório. Preset **Astro**, build command `npm run build`, output
`dist`. Defina `SITE_URL` com o seu domínio; sem ela, vale a URL de produção
`*.vercel.app`.

### Netlify

Novo site → importar do Git. Build command `npm run build`, publish directory
`dist`. Defina `SITE_URL` para domínio próprio; senão vale a `URL` do Netlify.

### Cloudflare Pages

Conecte o repositório. Build command `npm run build`, output `dist`. Defina
`NODE_VERSION=22` e `SITE_URL` (senão vale a URL `*.pages.dev`).

## Portões de qualidade

`npm run build`, `npm run check`, `npm run lint`, `npm run format:check`,
`npm test` e `npm run lhci` passam localmente. A CI roda as verificações em
Linux, macOS e Windows com Node 22, e em Linux com Node 24. Ela também faz build
em `/brasa`, com todos os recursos opcionais desligados, e depois das duas
primeiras edições de um usuário novo (renomear o site e enxugar o conteúdo;
`npm run reset`) e com cinco colunas no rodapé. As verificações do site gerado rastreiam todos os links
internos, entradas do sitemap e imagens OG; as suítes de navegador auditam cada
tipo de página com axe nos dois temas e verificam orçamento de JS, persistência
de tema, teclado, movimento reduzido, rotas i18n e layout em 375 e 1440 px. A
regressão visual compara cinco páginas com baselines Linux versionadas. Os
relatórios do Lighthouse de cada execução da CI ficam no artefato
`lighthouse-reports`, para que o ≥ 0,98 possa ser conferido.

## Estrutura

```
src/
  components/     biblioteca de componentes Astro (sem frameworks de UI)
  content/        collections blog, docs, autores e changelog (MDX + JSON)
  i18n/           dicionários inglês e pt-BR
  layouts/        BaseLayout, DocsLayout
  lib/            posts, docs, feeds, OG, cor e temas do Expressive Code
  pages/          rotas, feeds e endpoints de imagem OG
  scripts/        ilhas em TypeScript puro
  styles/         global.css — tokens OKLCH, tipografia, movimento
tests/theme/      invariantes para qualquer conteúdo (axe, layout, JS)
tests/demo/       verificações do conteúdo demo, regressão visual
tests/unit/       suítes node:test: crawler de links do dist, OG, helpers
tests/variants/   build com config mínima (sem redes, recursos desligados)
.github/assets/   imagens do README (npm run screenshots)
```

## Contribuindo

Leia [CONTRIBUTING.md](CONTRIBUTING.md). Resumo: mudanças pequenas, rode
`npm run format && npm run check && npm run lint && npm run build && npm test`,
e nunca commite artefatos de `dist/`.

## Créditos

Veja [CREDITS.md](CREDITS.md). Em resumo: Fraunces, Geist e Geist Mono via
Fontsource (SIL OFL); Astro, Tailwind CSS, MDX, Expressive Code e Pagefind (MIT);
Playwright e Lighthouse CI (Apache-2.0); axe-core (MPL-2.0).

## Licença

MIT — veja [LICENSE](LICENSE). Fontes mantêm suas licenças originais (SIL OFL)
em `src/styles` via Fontsource. Nenhuma imagem externa é carregada por hotlink.
