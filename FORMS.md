# Pesquisa de satisfação (`/forms`)

Página separada do site, acessível só pelo link direto `https://clinicanossolar.com.br/forms`. Nenhum menu, rodapé ou link do site aponta para ela. As páginas têm `noindex, nofollow`, a Vercel envia `X-Robots-Tag: noindex, nofollow, noarchive` e o sitemap continua sem esse endereço.

- `/forms`: questionário feito para celular (no computador aparece centralizado, em largura de celular). Uma pergunta por tela, barra de progresso, revisão antes do envio e tela de agradecimento animada. As animações respeitam `prefers-reduced-motion`.
- `/forms/admin`: painel protegido por senha, com contagens, gráficos das perguntas de múltipla escolha (toque numa barra para filtrar), leitura das respostas abertas, lista por pessoa, exclusão de respostas (com confirmação, para apagar testes), filtros por período, identificação e resposta, busca e exportação CSV (abre direto no Excel).

## Anonimato

O padrão é "Anônimo". A pessoa escolhe no início e pode trocar a qualquer momento, pelo botão no topo ou na revisão. Respostas anônimas guardam só as respostas, a data e o tempo de preenchimento. O IP nunca é gravado junto da resposta: só um hash temporário, usado para limitar envios repetidos, que expira em 1 hora.

## Onde ficam os arquivos

- `api/_lib/survey.ts`: perguntas, opções e textos (fonte única para a página, o painel e a validação).
- `src/forms/`: página (`FormsApp.tsx`), painel (`AdminApp.tsx`) e estilos.
- `forms/index.html`, `forms/admin/index.html`: entradas do Vite.
- `api/forms/*.ts`: Vercel Functions de envio, login e listagem.

## Configuração na Vercel

1. Banco: em *Storage*, criar um banco **Upstash for Redis** (plano gratuito) e conectá-lo a este projeto. A Vercel adiciona `KV_REST_API_URL` e `KV_REST_API_TOKEN`. Também aceita `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN`, de um banco criado direto no Upstash.
2. Variáveis de ambiente (Production e Preview):
   - `FORMS_ADMIN_PASSWORD`: senha do painel.
   - `FORMS_SESSION_SECRET`: texto aleatório com pelo menos 32 caracteres (por exemplo, `openssl rand -hex 32`). Trocar este valor encerra todas as sessões abertas.
3. Novo deploy.

Sem o banco, o envio responde "ainda não está disponível". Sem as duas variáveis, o painel avisa que o acesso não foi configurado. Nenhuma chave fica no navegador.

## Desenvolvimento local

Crie `.env.local` (fica fora do Git) com `FORMS_ADMIN_PASSWORD` e `FORMS_SESSION_SECRET` e rode `npm run dev`. Sem as variáveis do Redis, as respostas ficam em `.data/forms-responses.json`, também fora do Git.
