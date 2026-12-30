# @qualyfood/mcp-installer

Instala o endpoint remoto Qualy.food em configurações locais de Codex, Claude, Hermes e Antigravity.

```bash
npx @qualyfood/mcp-installer install
```

OAuth é padrão. Após gravar a configuração, o instalador chama o login nativo (`codex mcp login`, `claude mcp login` ou `hermes mcp login`) e abre o fluxo do agente. Use `--no-login` para instalação não interativa. Use `--basic` somente com e-mail + token legado. O instalador cria backup antes de alterar arquivos e não imprime segredos.

Muse e Grok usam os conectores oficiais com o endpoint `https://qualy.food/mcp`.

`--agent codex,claude,hermes,antigravity` seleciona os agentes. `status`, `validate` e `uninstall` também estão disponíveis. Desinstalar a configuração local não revoga o acesso: revogue a conexão no painel Qualy.food.

Código-fonte e problemas: [qualyfood/mcp-installer](https://github.com/qualyfood/mcp-installer).
