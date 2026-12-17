# Auvello Fiscal

Aplicação pública de conferência fiscal em português. A pasta `docs` contém o site completo. O GitHub Pages serve a interface. O Supabase oferece login por código e histórico privado opcional. Não há compilação, servidor de aplicação ou conexão direta ao Firebird.

## 1. Publicar no GitHub Pages

1. Extraia o ZIP. Crie um repositório público vazio, por exemplo `auvello-fiscal`, em https://github.com/new.
2. Use **uploading an existing file** e arraste o conteúdo extraído. Verifique se `docs/index.html`, `supabase/setup.sql` e `README.md` estão na estrutura indicada, sem pasta extra. Faça commit na branch `main`. Não envie o ZIP nem os arquivos da contabilidade.
3. Em **Settings → Pages → Build and deployment → Source**, escolha **Deploy from a branch**, **main**, pasta **/docs**, e **Save**.
4. Aguarde a conclusão em **Actions** e abra o endereço mostrado em Pages. Exemplo de formato: `https://SEU-USUARIO.github.io/auvello-fiscal/`. Use HTTPS.

A conferência funciona mesmo com config.js vazio. Nesse caso o botão de conta fica oculto. Para teste local execute `python -m http.server 8000 --directory docs` na pasta extraída e abra http://localhost:8000. Abrir index.html por duplo clique pode bloquear os módulos.

## 2. Ativar Supabase

1. Crie um projeto em https://supabase.com/dashboard. Em **SQL Editor → New query**, cole o conteúdo de [supabase/setup.sql](supabase/setup.sql) e clique em **Run**. Execute somente no Supabase. O script cria a tabela de resumos e restringe cada conta às próprias linhas por RLS. Mantenha o esquema public exposto pela Data API.
2. Em **Authentication**, habilite o provedor Email e permita novos cadastros. Em **URL Configuration**, informe a URL publicada do site como Site URL.
3. Em **Email Templates → Magic Link**, troque o link por um código. Use por exemplo `<p>Seu código de acesso ao Auvello Fiscal é <strong>{{ .Token }}</strong></p>`. Aplique também a **Confirm signup** se usada para novos usuários. Configure códigos com 6 a 10 dígitos. A interface não recebe links mágicos.
4. Para atender usuários externos configure **Authentication → SMTP Settings** com remetente verificado e credenciais do provedor de e-mail. O serviço padrão restringe os destinatários à equipe do projeto. Revise limites de envio antes de divulgar. Mantenha as credenciais SMTP apenas no painel.
5. Copie a **Project URL** em Connect e a **Publishable key** em Settings → API Keys. Edite [docs/config.js](docs/config.js) no GitHub, substitua as duas strings vazias pelos seus valores e faça commit. Formato esperado, com exemplos fictícios:

```js
export const url = 'https://SEU-PROJETO.supabase.co'
export const key = 'sb_publishable_SUA_CHAVE_PUBLICA'
```

Use a URL padrão do projeto em minúsculas, sem barra final. Nunca publique senha, chave secreta, service_role ou dados de clientes. As políticas do banco são essenciais porque config.js é público. Se alterar o domínio do Supabase, revise a validação em account.js e a política de conteúdo em index.html.

## 3. Testar antes da divulgação

- Abra o site em janela privada e verifique o menu lateral, Entrada e Saída. Use **Criar SELECT**, copie o código, execute no Redsis e cole o resultado incluindo os títulos. Envie um registro fiscal com texto selecionável e confira as colunas e totais. Revise documentos sem vínculo separadamente. A consulta usa emissão do primeiro dia inclusive até o mês seguinte exclusivo.
- Nas saídas, CT-e modelo 57 usa o cabeçalho da DOC uma vez e confere a soma dos componentes. Para CST 40 ou 41 com demais valores fiscais zerados, o site indica quando inferiu isentas ou não tributadas pelo total. NF-e usa os itens. Confirme os campos do seu ERP antes do uso. O site só gera SELECT para Firebird.
- Abra **Minha conta**, solicite o código e entre. Em uma conferência clique em **Salvar resumo**. Confira em **Meu histórico**. Salvar inclui todos os registros comparados, mesmo com filtro de busca. As contagens podem incluir documentos e itens. A sessão fica em memória até recarregar a página, sair ou o token expirar.
- Em outro navegador entre com uma segunda conta e confirme que ela não vê o resumo da primeira. Teste a exclusão pela conta original. Se a tabela estiver inacessível, confira a execução do SQL e a Data API. Se o código não chegar, confira os logs de Auth, o SMTP, o modelo de e-mail e o spam.
- O visitante pode conferir sem cadastro. O histórico é opcional e mostra os últimos 30 registros, com exclusão individual. O e-mail fica no Supabase Auth. A tabela armazena o ID da conta, data de criação, competência, movimento e três contagens. O site não envia PDF, itens, CNPJ, empresa, valores ou SQL ao Supabase. Ao terminar em computador compartilhado, saia e feche a aba.
- Antes de lançar como produto, publique sua política de privacidade e canal de atendimento. O código é visível aos visitantes. Proteja o acesso ao repositório e use uma origem exclusiva para o produto.

## Referências

[GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site) · [Email OTP](https://supabase.com/docs/guides/auth/auth-email-passwordless) · [SMTP](https://supabase.com/docs/guides/auth/auth-smtp) · [RLS](https://supabase.com/docs/guides/database/postgres/row-level-security) · [Chaves](https://supabase.com/docs/guides/api/api-keys)

PDF.js incluído localmente sob a [licença Apache 2.0](docs/pdfjs-LICENSE.txt).
