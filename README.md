# @qualyfood/mcp-installer

[![npm](https://img.shields.io/npm/v/%40qualyfood%2Fmcp-installer)](https://www.npmjs.com/package/@qualyfood/mcp-installer)
[![Publicação](https://github.com/qualyfood/mcp-installer/actions/workflows/publish-npm.yml/badge.svg)](https://github.com/qualyfood/mcp-installer/actions/workflows/publish-npm.yml)

Conecte seus agentes de I.A. ao catálogo da **Qualy.food**. O instalador configura o servidor MCP remoto nos agentes selecionados e inicia a autorização OAuth onde há suporte a login por comando.

O acesso respeita sua conta, o cliente escolhido e suas permissões na Qualy.food.

## Conteúdo

- [Começar agora](#começar-agora)
- [Compatibilidade](#compatibilidade)
- [Plugins oficiais](#plugins-oficiais)
- [Referência completa das tools](docs/tools.md)
- [Codex](#codex)
- [Claude Code](#claude-code)
- [Hermes](#hermes)
- [Antigravity](#antigravity)
- [Muse](#muse)
- [Grok](#grok)
- [Autenticação](#autenticação)
- [Comandos e opções](#comandos-e-opções)
- [Permissões e uso](#permissões-e-uso)
- [Backups e remoção](#backups-e-remoção)
- [Solução de problemas](#solução-de-problemas)

## Começar agora

Você precisa de:

- **Node.js 22.13.0 ou superior**, com npm e npx disponíveis no terminal.
- Uma conta Qualy.food com vínculo ativo ao cliente desejado.
- Pelo menos um agente compatível instalado. Para o login por comando, a CLI do agente precisa estar disponível no terminal.

Execute:

```bash
npx @qualyfood/mcp-installer install
```

1. Se o npm pedir autorização para baixar o pacote, confirme com `y`.
2. O instalador apresenta uma lista de agentes. Os detectados no computador aparecem pré-marcados.
3. Use as **setas** para navegar, **Espaço** para marcar ou desmarcar e **Enter** para confirmar.
4. O instalador salva a configuração de todos os agentes selecionados, preservando os demais servidores MCP.
5. Em seguida, inicia a autorização OAuth de cada agente que oferece login por comando.
6. No navegador, entre na Qualy.food, escolha o cliente, defina a expiração e aprove a conexão.

A seleção configura a conexão MCP em agentes existentes; ela não instala os aplicativos dos agentes.

O endpoint utilizado é:

```text
https://qualy.food/mcp
```

## Plugins oficiais

O repositório também fornece manifests oficiais para instalação como plugin.

### Codex

```bash
codex plugin marketplace add https://github.com/qualyfood/mcp-installer.git
codex plugin add qualyfood@qualyfood-mcp
codex mcp login qualyfood
```

O plugin configura o MCP remoto com OAuth 2.1. Conclua a autorização no navegador. Para conferir o carregamento do servidor, execute `codex mcp get qualyfood`.

Se usar checkout esparso, inclua também o manifesto do marketplace: `--sparse .agents/plugins --sparse plugins/codex`. Selecionar apenas `plugins/codex` impede o Codex de localizar o marketplace.

Se uma tentativa anterior deixou o marketplace cadastrado com outra origem ou seleção esparsa, execute `codex plugin marketplace remove qualyfood-mcp` antes de repetir a instalação acima.

### Claude Code

```bash
claude plugin marketplace add https://github.com/qualyfood/mcp-installer.git
claude plugin install qualyfood@qualyfood-mcp
```

O plugin usa o servidor MCP remoto da Qualy.food e o fluxo OAuth do Claude Code.

### Escolher os agentes por comando

Para selecionar um agente sem abrir a lista:

```bash
npx @qualyfood/mcp-installer install --agent codex
```

Para configurar vários, separe os identificadores por vírgula:

```bash
npx @qualyfood/mcp-installer install --agent codex,claude,hermes,antigravity
```

Para aceitar os agentes detectados sem exibir a seleção:

```bash
npx @qualyfood/mcp-installer install --yes
```

`--yes` confirma apenas a escolha dos agentes. O consentimento OAuth continua sendo feito pelo usuário. Em execução sem terminal interativo, informe `--agent` ou `--yes`; use também `--no-login` quando não quiser iniciar a autorização.

## Compatibilidade

| Agente | Identificador no instalador | Configuração automática | Autorização |
| --- | --- | --- | --- |
| Codex | `codex` | Sim | Login OAuth pela CLI do Codex. |
| Claude Code | `claude` | Sim | Login OAuth pela CLI do Claude Code. |
| Hermes | `hermes` | Sim | Login OAuth pela CLI do Hermes. |
| Antigravity | `antigravity` | Sim | Conclusão no próprio agente, conforme o suporte da versão instalada. |
| Muse | — | Não | Connector/API, quando disponível no produto e plano utilizados. |
| Grok | — | Não | Connector/API, quando disponível no produto e plano utilizados. |

Nos caminhos abaixo, `~` representa a pasta pessoal do usuário. No Windows, corresponde normalmente a `%USERPROFILE%`.

## Codex

### Instalar a conexão

```bash
npx @qualyfood/mcp-installer install --agent codex
```

O instalador adiciona o servidor `qualyfood` ao arquivo:

```text
~/.codex/config.toml
```

A configuração OAuth contém o endpoint, sem incluir um token no TOML:

```toml
[mcp_servers.qualyfood]
url = "https://qualy.food/mcp"
```

### Autorizar ou reconectar

Após configurar o arquivo, o instalador executa:

```bash
codex mcp login qualyfood
```

Conclua o consentimento no navegador. O Codex gerencia o armazenamento das credenciais OAuth; o instalador não copia esses tokens para `config.toml`.

Se o login for interrompido, execute novamente apenas o comando acima. Reabra a sessão do agente se a conexão ainda não aparecer.

### Remover a configuração

```bash
npx @qualyfood/mcp-installer uninstall --agent codex
```

Para encerrar também o acesso no servidor, revogue a conexão em [I.A. → Conexões](https://qualy.food/app/mcp).

## Claude Code

### Instalar a conexão

```bash
npx @qualyfood/mcp-installer install --agent claude
```

O instalador adiciona `qualyfood` à configuração de usuário do **Claude Code**:

```text
~/.claude.json
```

Exemplo da entrada adicionada:

```json
{
  "mcpServers": {
    "qualyfood": {
      "type": "http",
      "url": "https://qualy.food/mcp"
    }
  }
}
```

Essa integração utiliza a configuração do Claude Code. A configuração do aplicativo Claude Desktop é independente.

### Autorizar ou reconectar

O instalador inicia:

```bash
claude mcp login qualyfood
```

Autorize o acesso na página da Qualy.food. Se a etapa não terminar, repita o comando de login. Reabra a sessão do Claude Code quando necessário para carregar a configuração.

### Remover a configuração

```bash
npx @qualyfood/mcp-installer uninstall --agent claude
```

Revogue também a conexão no painel Qualy.food se não quiser mais permitir o acesso.

## Hermes

### Instalar a conexão

```bash
npx @qualyfood/mcp-installer install --agent hermes
```

O instalador atualiza:

```text
~/.hermes/config.yaml
```

Exemplo da entrada OAuth:

```yaml
mcp_servers:
  qualyfood:
    url: https://qualy.food/mcp
    auth: oauth
```

### Autorizar ou reconectar

O instalador executa:

```bash
hermes mcp login qualyfood
```

Conclua a autorização no navegador. Você pode repetir esse comando caso a autorização tenha sido cancelada ou a conexão precise ser refeita.

### Remover a configuração

```bash
npx @qualyfood/mcp-installer uninstall --agent hermes
```

Para invalidar o acesso, revogue a conexão no painel Qualy.food.

## Antigravity

### Instalar a conexão

```bash
npx @qualyfood/mcp-installer install --agent antigravity
```

O instalador adiciona o endpoint ao arquivo:

```text
~/.gemini/config/mcp_config.json
```

Exemplo da entrada adicionada:

```json
{
  "mcpServers": {
    "qualyfood": {
      "serverUrl": "https://qualy.food/mcp"
    }
  }
}
```

### Concluir a conexão

Abra o Antigravity e acesse o gerenciamento de servidores MCP para carregar e autorizar `qualyfood`, conforme o suporte da versão utilizada. O instalador informa que a autorização está pendente; ele não executa um comando de login para esse agente.

Se a versão utilizada não oferecer OAuth para servidores remotos, consulte a seção [Basic Auth](#basic-auth--compatibilidade) e os métodos de autenticação aceitos pelo produto.

### Remover a configuração

```bash
npx @qualyfood/mcp-installer uninstall --agent antigravity
```

Revogue também a conexão no painel Qualy.food para invalidar a credencial.

## Muse

Muse não é um destino de instalação automática deste pacote. O nome identifica produtos diferentes; a disponibilidade de MCP depende do produto, da versão e do plano utilizados.

Se o Muse utilizado disponibilizar um connector ou uma API para MCP remoto:

1. Adicione o endpoint `https://qualy.food/mcp` pelo fluxo documentado pelo fornecedor.
2. Selecione OAuth quando houver suporte e conclua o consentimento na Qualy.food.
3. Caso o produto aceite apenas Basic Auth, utilize o e-mail da conta e um token MCP criado no painel.

O servidor anuncia nome e ícones oficiais no `initialize` MCP. O site também publica [site.webmanifest](https://qualy.food/site.webmanifest), com PNG 192×192, PNG 512×512 e SVG. A escolha da logo e o cache são controlados pelo cliente; não existe manifesto proprietário Muse neste instalador.

Não utilize `--agent muse`: o instalador aceita os identificadores listados na [tabela de compatibilidade](#compatibilidade).

## Grok

Grok não é um destino de instalação automática deste pacote. A integração depende de um connector ou uma API com suporte a MCP remoto, quando disponíveis no produto e plano utilizados.

No fluxo fornecido pelo produto:

1. Informe `https://qualy.food/mcp` como endpoint remoto.
2. Configure um método de autenticação aceito pelo conector e pela Qualy.food.
3. Quando OAuth for oferecido, conclua o login e o consentimento no navegador. Para Basic Auth, utilize e-mail e token MCP.

Não utilize `--agent grok`. As instruções de um SDK ou de uma API não implicam que o mesmo conector esteja disponível na interface de chat do produto.

## Autenticação

### OAuth 2.1 — recomendado

OAuth permite autorizar cada agente sem compartilhar sua senha da Qualy.food com ele. Durante o consentimento, você seleciona o cliente, identifica a conexão e escolhe sua expiração.

O instalador salva o endpoint. Cada agente gerencia suas próprias credenciais OAuth e pode solicitar uma autorização separada. As conexões podem ser acompanhadas e revogadas em [I.A. → Conexões](https://qualy.food/app/mcp).

Para salvar as configurações e autorizar depois:

```bash
npx @qualyfood/mcp-installer install --agent codex,claude --no-login
```

Depois, execute o comando de login correspondente a cada agente.

### Basic Auth — compatibilidade

Use Basic Auth quando o agente não oferecer OAuth, mas aceitar autenticação Basic para MCP remoto.

1. Abra [I.A. → Conexões](https://qualy.food/app/mcp) e crie uma conexão.
2. Escolha o cliente, o nome e a expiração.
3. Copie o token exibido uma única vez.
4. Execute o instalador com `--basic`.

```bash
npx @qualyfood/mcp-installer install --agent codex --basic --email pessoa@exemplo.com
```

O token é solicitado sem aparecer no terminal. A autenticação utiliza **e-mail da conta + token MCP**; não utilize a senha de login da Qualy.food.

Em execução não interativa, as variáveis `QUALYFOOD_MCP_EMAIL` e `QUALYFOOD_MCP_TOKEN` fornecem esses valores. Não inclua o token nos argumentos do comando.

**O cabeçalho Basic é gravado no arquivo de configuração do agente.** Proteja esse arquivo e seus backups como credenciais. O instalador não imprime o token nos logs, mas isso não significa que o segredo esteja ausente do disco.

## Comandos e opções

| Comando | Comportamento |
| --- | --- |
| `install` | Seleciona agentes, configura o endpoint e inicia OAuth quando suportado. |
| `status` | Informa se os arquivos de configuração dos destinos selecionados existem. Não confirma autenticação nem conectividade. |
| `validate` | Consulta o endpoint e verifica a descoberta OAuth ou, com credenciais Basic fornecidas, o handshake e a listagem de tools. |
| `uninstall` | Remove a entrada `qualyfood` dos agentes selecionados. Não revoga credenciais no servidor. |

Exemplos:

```bash
npx @qualyfood/mcp-installer status --agent codex,claude
npx @qualyfood/mcp-installer validate
npx @qualyfood/mcp-installer validate --basic --email pessoa@exemplo.com
npx @qualyfood/mcp-installer uninstall --agent codex,claude
```

`validate` não reaproveita os tokens OAuth armazenados pelos agentes. Sem `--basic`, a confirmação de descoberta OAuth indica que o servidor oferece autorização; não comprova que um agente específico já esteja autorizado.

| Opção | Função |
| --- | --- |
| `--agent codex,claude,hermes,antigravity` | Define os destinos explicitamente, sem abrir o seletor. |
| `--yes` | Aceita os agentes detectados sem abrir o seletor. |
| `--no-login` | Salva a configuração sem iniciar o login OAuth. |
| `--basic` | Usa autenticação Basic com e-mail e token MCP. |
| `--email pessoa@exemplo.com` | Informa o e-mail usado pelo Basic Auth. |

## Permissões e uso

A conexão pertence a um usuário e a um cliente da Qualy.food. Ela utiliza as permissões atuais dessa conta:

- **Gestor:** acesso ao catálogo do cliente, incluindo publicação e despublicação de cardápios.
- **Editor:** acesso limitado aos restaurantes atribuídos; não pode publicar nem despublicar cardápios.
- Exclusões, desativações e publicação exigem confirmação explícita.
- Revogação, expiração ou perda de acesso ao cliente interrompem a autorização.

O MCP oferece operações sobre restaurantes, cardápios, categorias, itens e composições. Ele não concede acesso ao backoffice.

Após conectar, experimente pedir ao agente:

> Liste os restaurantes aos quais tenho acesso.

> Consulte o cardápio do restaurante que eu selecionar.

> Crie uma categoria no cardápio indicado com o nome que eu informar.

## Backups e remoção

Antes de modificar um arquivo existente, o instalador cria um backup na mesma pasta:

```text
<arquivo>.bak.<timestamp>.<pid>
```

Os dados de outros servidores MCP são preservados. Executar novamente com a mesma configuração não duplica a entrada `qualyfood`.

Para restaurar uma configuração, feche o agente e substitua o arquivo pelo backup desejado. Depois, abra o agente novamente.

Desinstalar remove a configuração do computador, mas não encerra a credencial da Qualy.food. Para encerrar o acesso, revogue a conexão no painel. Backups que contenham Basic Auth também devem ser protegidos ou removidos quando não forem mais necessários.

## Solução de problemas

### A lista de agentes não apareceu

O seletor depende de um terminal interativo. A opção `--agent` define a seleção diretamente; `--yes` aceita os detectados. Se a entrada ou saída estiver redirecionada, informe uma dessas opções.

O pedido inicial **“Ok to proceed?”** é exibido pelo npm para baixar o pacote. A lista de agentes aparece depois dessa etapa.

### Um agente instalado não apareceu marcado

Confirme se a instalação pode ser encontrada pelo terminal e se a configuração do agente está no perfil do usuário atual. Você pode marcar o agente manualmente no seletor ou informar seu identificador com `--agent`.

### O login OAuth não terminou

As configurações são salvas antes da autorização. Execute apenas o comando de login do agente afetado:

```bash
codex mcp login qualyfood
```

Para Claude Code ou Hermes, utilize o comando mostrado na seção correspondente. Antigravity conclui a autorização no próprio produto, conforme seu suporte.

### O comando do agente não foi encontrado

Instale ou atualize a CLI do agente e confirme que ela está disponível no terminal. Para configurar agora e autorizar depois, utilize `--no-login`.

### Basic Auth foi rejeitado

Confira o e-mail da conta e o token MCP, sem usar a senha de login. Uma credencial revogada ou expirada precisa ser substituída por uma nova conexão no painel.

### O arquivo de configuração é inválido

Corrija o TOML, JSON ou YAML indicado na mensagem. O instalador não substitui um arquivo que não consegue interpretar. Se necessário, restaure um backup antes de repetir a instalação.

### O servidor respondeu com erro de conexão

Confirme o acesso à internet e tente `validate`. Falhas HTTP ou de autenticação devem ser avaliadas pela mensagem apresentada. Em caso de limite de requisições, aguarde antes de repetir a operação.

## Desenvolvimento

O código-fonte fica em `bin/qualyfood-mcp.ts`. O pacote npm distribui `dist/qualyfood-mcp.js`, compilado pelo TypeScript; consumidores não precisam executar TypeScript dentro de `node_modules`.

```bash
npm ci
npm run typecheck
npm test
npm run build
npm pack
```

`prepack` recompila o executável antes de gerar o tarball ou publicar. `dist/` não é versionado. Para testar o artefato distribuído, instale o `.tgz` em uma pasta temporária e execute `qualyfood-mcp status --agent codex`; esse comando não modifica configurações nem inicia login.

## Links

- [Painel MCP Qualy.food](https://qualy.food/app/mcp)
- [Pacote npm](https://www.npmjs.com/package/@qualyfood/mcp-installer)
- [Código-fonte](https://github.com/qualyfood/mcp-installer)
- [Reportar um problema](https://github.com/qualyfood/mcp-installer/issues)
- [Model Context Protocol](https://modelcontextprotocol.io/)

## Licença

Apache-2.0. Consulte [LICENSE](LICENSE).
