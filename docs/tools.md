# Referência das tools MCP Qualy.food

As 33 ferramentas abaixo permitem consultar e alterar o catálogo do cliente autorizado. Os exemplos mostram o objeto enviado em `arguments` de uma chamada MCP `tools/call`.

## Conteúdo

- [Contrato comum](#contrato-comum)
- [Campos dos restaurantes](#campos-dos-restaurantes)
- [Campos dos cardápios](#campos-dos-cardápios)
- [Campos das categorias](#campos-das-categorias)
- [Campos dos itens](#campos-dos-itens)
- [Campos das composições](#campos-das-composições)
- [Restaurantes](#restaurantes)
- [Cardápios](#cardápios)
- [Categorias raiz](#categorias-raiz)
- [Categorias, itens e composições](#categorias-itens-e-composições)
- [Imagens](#imagens)
- [Tratamento de erros](#tratamento-de-erros)

## Contrato comum

### Autorização e efeitos

Cada chamada revalida usuário ativo, cliente ativo, papel e restaurantes atribuídos. A credencial pertence a um usuário e a um cliente.

| Operação | Escopo | Quem pode executar |
| --- | --- | --- |
| Consulta/listagem | `qualyfood:read` | Gestor; editor somente nos restaurantes atribuídos. |
| Criação/edição/reordenação de catálogo | `qualyfood:write` | Gestor; editor somente nos restaurantes atribuídos. |
| Criação/edição de restaurante | `qualyfood:write` | Somente gestor. |
| Publicação/despublicação de cardápio | `qualyfood:write` | Somente gestor. |
| Exclusão lógica de cardápio/categoria/item/composição | `qualyfood:write` | Gestor; editor no próprio escopo, com as restrições de cada ferramenta. |
| Envio de imagem de categoria/item | `qualyfood:write` | Gestor; editor somente nos restaurantes atribuídos. |

Mutações são auditadas. Nenhuma ferramenta concede acesso ao backoffice, financeiro ou equipe. Fotografias de restaurante e stories não fazem parte das ferramentas de imagem deste documento.

### IDs e objetos de entrada

Todos os IDs são **inteiros positivos**. Obtenha-os por uma ferramenta de listagem ou consulta; nomes e slugs não substituem IDs.

| Recurso | ID persistido | Campo usado como pai |
| --- | --- | --- |
| Restaurante | `idRestaurante` | Não há `parentId`. |
| Cardápio | `idCardapio` | `idRestaurante` na criação. |
| Categoria raiz | `idCardapioCategoria` | `id` do cardápio em `create_root_category`. |
| Subcategoria | `idCardapioCategoria` | `parentId` da categoria pai. |
| Item | `idCardapioCategoriaItem` | `parentId` da categoria que contém o item. |
| Composição | `idCardapioCategoriaItemComposicao` | `parentId` do item que contém a composição. |

Os schemas são estritos: propriedades desconhecidas são rejeitadas, tanto na entrada principal quanto em `body` e objetos aninhados. Uma atualização precisa informar ao menos um campo em `body`. Campos omitidos não são alterados; `null` só é aceito onde a tabela de campos permitir.

### Formato de resposta

Toda ferramenta aceita:

| Campo | Tipo | Obrigatório | Regra |
| --- | --- | --- | --- |
| `response_format` | `"json"` ou `"markdown"` | Não | Padrão `"json"`. Altera a representação textual, não as permissões. |

O resultado estruturado MCP contém `structuredContent.result`. O conteúdo textual JSON representa o mesmo resultado. Exclusões concluídas retornam `{"ok":true}`.

### Paginação

Listagens usam:

| Campo | Tipo | Obrigatório | Regra |
| --- | --- | --- | --- |
| `limit` | inteiro | Não | De 1 a 100; padrão 25. |
| `offset` | inteiro | Não | Mínimo 0; padrão 0. |
| `response_format` | enum | Não | Conforme a seção anterior. |

O resultado é `{items, has_more, next_offset, offset, limit}`. Continue com `next_offset` enquanto `has_more` for verdadeiro. Respostas grandes podem reduzir a página e informar `truncated:true`; utilize o offset retornado, em vez de incrementá-lo por conta própria.

### Confirmação explícita

Exclusões, publicação e despublicação exigem `confirmar:true` no nível principal. `false` ou omissão são rejeitados. Edições comuns, criação, reordenação e envio de imagem não aceitam esse campo.

## Campos dos restaurantes

Em criação, apenas `nome` é obrigatório. Em atualização, todos são opcionais, mas pelo menos um deve estar presente.

| Campo de `body` | Tipo | Regra |
| --- | --- | --- |
| `nome` | texto | De 1 a 180 caracteres após remoção de espaços nas extremidades. |
| `slug` | texto | Até 100 caracteres; normalizado para identificador público. Na criação, pode ser gerado a partir do nome. |
| `endereco` | texto ou `null` | Até 500 caracteres. |
| `telefone` | texto ou `null` | Até 30 caracteres. |
| `email` | texto ou `null` | E-mail válido; até 254 caracteres. |
| `cnpj` | texto ou `null` | Até 18 caracteres. |
| `razaosocial` | texto ou `null` | Até 180 caracteres. |
| `linkIfoodPrincipal` | texto ou `null` | URL HTTPS do iFood; até 512 caracteres na ferramenta. |
| `couvertArtistico` | número, decimal em texto ou `null` | Não negativo; até 8 dígitos inteiros e 2 casas decimais. |
| `fusoHorario` | texto | Nome de fuso IANA válido, como `America/Sao_Paulo`. |
| `horarioFuncionamento` | objeto ou `null` | Quando informado, exige os sete dias abaixo. |

O horário usa as chaves `dom`, `seg`, `ter`, `qua`, `qui`, `sex` e `sab`. Cada dia contém uma lista de até 12 intervalos `{abre,fecha}`. Use `HH:mm` com horas e minutos válidos. Uma lista vazia indica ausência de expediente naquele dia; abertura e fechamento do mesmo intervalo não podem ser iguais.

~~~json
{
  "dom": [],
  "seg": [{"abre":"11:00","fecha":"15:00"},{"abre":"18:00","fecha":"23:00"}],
  "ter": [{"abre":"11:00","fecha":"23:00"}],
  "qua": [{"abre":"11:00","fecha":"23:00"}],
  "qui": [{"abre":"11:00","fecha":"23:00"}],
  "sex": [{"abre":"11:00","fecha":"23:00"}],
  "sab": [{"abre":"11:00","fecha":"23:00"}]
}
~~~

## Campos dos cardápios

| Campo | Tipo | Regra |
| --- | --- | --- |
| `descricao` | texto | De 1 a 180 caracteres. |
| `slug` | texto | Até 100 caracteres; normalizado. Na criação, pode ser gerado a partir da descrição. |

## Campos das categorias

Em criação, `descricao` é obrigatório; os demais campos são opcionais. Atualizações aceitam um subconjunto não vazio.

| Campo de `body` | Tipo | Regra |
| --- | --- | --- |
| `descricao` | texto | De 1 a 180 caracteres. |
| `slug` | texto | Até 100 caracteres; identificador público permitido somente para categoria raiz. |
| `descricaoAdicional` | texto ou `null` | Até 10.000 caracteres. |
| `ordem` | inteiro | De 0 a 2.147.483.647. |

## Campos dos itens

Em criação, `nome` é obrigatório. Atualizações aceitam um subconjunto não vazio.

| Campo de `body` | Tipo | Regra |
| --- | --- | --- |
| `nome` | texto | De 1 a 180 caracteres. |
| `descricaoComposicao` | texto ou `null` | Até 10.000 caracteres. |
| `vegetariano` | booleano | Na criação, padrão `false`. |
| `destaque` | booleano | Na criação, padrão `false`. Um destaque por categoria. |
| `ordem` | inteiro | De 0 a 2.147.483.647. |
| `linkIfood` | texto ou `null` | URL HTTPS do iFood; até 512 caracteres. |

Preço não é campo de item: use uma composição para registrar descrição da porção e preço.

## Campos das composições

Em criação, `descricao` e `preco` são obrigatórios. Atualizações aceitam um subconjunto não vazio.

| Campo de `body` | Tipo | Regra |
| --- | --- | --- |
| `descricao` | texto | De 1 a 180 caracteres. |
| `preco` | número ou decimal em texto | De 0 a 99.999.999,99; até 2 casas. Em texto, use ponto decimal, por exemplo `"39.90"`. |
| `ordem` | inteiro | De 0 a 2.147.483.647. |

## Restaurantes

### `qualyfood_list_restaurants`

Descobre os restaurantes ativos disponíveis para a conexão. Use o ID retornado para escolher o restaurante das operações seguintes.

| Parâmetro | Obrigatório | Descrição |
| --- | --- | --- |
| `limit` | Não | Inteiro de 1 a 100; padrão 25. |
| `offset` | Não | Inteiro a partir de 0; padrão 0. |
| `response_format` | Não | `json` ou `markdown`; padrão `json`. |

**Permissão:** `qualyfood:read`; gestor ou editor dentro dos restaurantes atribuídos.

**Exemplo:**

~~~json
{
  "limit": 25,
  "offset": 0,
  "response_format": "json"
}
~~~

**Resultado:** Página de restaurantes com `idRestaurante`, nome, slug e campos de cadastro.

**Restrições:** Retorna apenas o cliente da credencial; um editor não amplia seu escopo aumentando o limite.

### `qualyfood_get_restaurant`

Consulta cadastro e horário de um restaurante já identificado.

| Parâmetro | Obrigatório | Descrição |
| --- | --- | --- |
| `id` | Sim | `idRestaurante`, inteiro positivo. |
| `response_format` | Não | `json` ou `markdown`; padrão `json`. |

**Permissão:** `qualyfood:read`; gestor ou editor dentro dos restaurantes atribuídos.

**Exemplo:**

~~~json
{
  "id": 1,
  "response_format": "json"
}
~~~

**Resultado:** Registro do restaurante, incluindo identificação, contato, fuso e horário quando informados.

**Restrições:** ID precisa pertencer ao cliente e às atribuições atuais. Não retorna conteúdo de backoffice nem configura imagens.

### `qualyfood_create_restaurant`

Cadastra um restaurante no cliente da credencial, respeitando os limites contratados.

| Parâmetro | Obrigatório | Descrição |
| --- | --- | --- |
| `body` | Sim | Objeto conforme [campos dos restaurantes](#campos-dos-restaurantes); `nome` obrigatório. |
| `response_format` | Não | `json` ou `markdown`; padrão `json`. |

**Permissão:** `qualyfood:write`; somente gestor do cliente.

**Exemplo:**

~~~json
{
  "body": {
    "nome": "Villa Nostra",
    "slug": "villa-nostra",
    "fusoHorario": "America/Sao_Paulo"
  },
  "response_format": "json"
}
~~~

**Resultado:** Restaurante criado, com `idRestaurante` para as próximas chamadas.

**Restrições:** Não aceita `idCliente`: o cliente vem da credencial. Fotos, logos e configurações visuais não são campos desta ferramenta.

### `qualyfood_update_restaurant`

Atualiza somente os campos enviados do cadastro do restaurante.

| Parâmetro | Obrigatório | Descrição |
| --- | --- | --- |
| `id` | Sim | `idRestaurante`, inteiro positivo. |
| `body` | Sim | Subconjunto não vazio dos [campos dos restaurantes](#campos-dos-restaurantes). |
| `response_format` | Não | `json` ou `markdown`; padrão `json`. |

**Permissão:** `qualyfood:write`; somente gestor do cliente.

**Exemplo:**

~~~json
{
  "id": 1,
  "body": {
    "telefone": "(34) 3225-1818"
  },
  "response_format": "json"
}
~~~

**Resultado:** Registro após a edição, mantendo os demais dados.

**Restrições:** Não troca o cliente, não altera imagens e não aceita propriedades extras.

## Cardápios

### `qualyfood_list_menus`

Localiza cardápios do cliente, com filtro opcional para um restaurante.

| Parâmetro | Obrigatório | Descrição |
| --- | --- | --- |
| `idRestaurante` | Não | Inteiro positivo de um restaurante permitido. |
| `limit` | Não | Inteiro de 1 a 100; padrão 25. |
| `offset` | Não | Inteiro a partir de 0; padrão 0. |
| `response_format` | Não | `json` ou `markdown`; padrão `json`. |

**Permissão:** `qualyfood:read`; gestor ou editor dentro dos restaurantes atribuídos.

**Exemplo:**

~~~json
{
  "idRestaurante": 1,
  "limit": 25,
  "offset": 0,
  "response_format": "json"
}
~~~

**Resultado:** Página com `idCardapio`, `idRestaurante`, `nomeRestaurante`, `descricao`, `slug`, `ativo` e datas.

**Restrições:** Inclui publicados e despublicados, mas não cardápios excluídos logicamente. O filtro não concede acesso a outro restaurante.

### `qualyfood_get_menu`

Consulta metadados e a contagem total de itens ativos de um cardápio.

| Parâmetro | Obrigatório | Descrição |
| --- | --- | --- |
| `id` | Sim | `idCardapio`, inteiro positivo. |
| `response_format` | Não | `json` ou `markdown`; padrão `json`. |

**Permissão:** `qualyfood:read`; gestor ou editor dentro dos restaurantes atribuídos.

**Exemplo:**

~~~json
{
  "id": 1,
  "response_format": "json"
}
~~~

**Resultado:** Registro do cardápio, `nomeRestaurante` e `totalItens`.

**Restrições:** A contagem inclui subcategorias ativas alcançáveis a partir de raízes ativas; não conta composições nem itens sob categorias inativas. Use `totalItens` em vez de listar cada categoria.

### `qualyfood_create_menu`

Cria um cardápio inicialmente despublicado no restaurante indicado.

| Parâmetro | Obrigatório | Descrição |
| --- | --- | --- |
| `idRestaurante` | Sim | Inteiro positivo do restaurante. |
| `descricao` | Sim | Texto de 1 a 180 caracteres. |
| `slug` | Não | Texto até 100; identificador do cardápio. |
| `response_format` | Não | `json` ou `markdown`; padrão `json`. |

**Permissão:** `qualyfood:write`; gestor ou editor dentro dos restaurantes atribuídos.

**Exemplo:**

~~~json
{
  "idRestaurante": 1,
  "descricao": "Cardápio Principal",
  "slug": "cardapio-principal",
  "response_format": "json"
}
~~~

**Resultado:** Registro criado com `idCardapio` e `ativo:0`.

**Restrições:** Criar não publica. O servidor valida o limite de cardápios do cliente.

### `qualyfood_update_menu`

Altera descrição ou identificador público do cardápio.

| Parâmetro | Obrigatório | Descrição |
| --- | --- | --- |
| `id` | Sim | `idCardapio`, inteiro positivo. |
| `body` | Sim | Objeto não vazio com `descricao` e/ou `slug`; veja [campos dos cardápios](#campos-dos-cardápios). |
| `response_format` | Não | `json` ou `markdown`; padrão `json`. |

**Permissão:** `qualyfood:write`; gestor ou editor dentro dos restaurantes atribuídos.

**Exemplo:**

~~~json
{
  "id": 1,
  "body": {
    "descricao": "Cardápio de inverno"
  },
  "response_format": "json"
}
~~~

**Resultado:** Registro atualizado do cardápio.

**Restrições:** Não troca o restaurante e não publica ou despublica; essas ações possuem ferramentas próprias.

### `qualyfood_publish_menu`

Torna o cardápio o ativo do restaurante, desativando o cardápio anteriormente publicado.

| Parâmetro | Obrigatório | Descrição |
| --- | --- | --- |
| `id` | Sim | `idCardapio`, inteiro positivo. |
| `confirmar` | Sim | Literal `true`. |
| `response_format` | Não | `json` ou `markdown`; padrão `json`. |

**Permissão:** `qualyfood:write`; somente gestor do cliente.

**Exemplo:**

~~~json
{
  "id": 1,
  "confirmar": true,
  "response_format": "json"
}
~~~

**Resultado:** Registro do cardápio ativo, com `ativo:1`. A mudança do ativo anterior também é auditada.

**Restrições:** Exige ao menos uma categoria raiz, um item e uma composição/preço ativos no conteúdo alcançável. Editor não pode executar. Não envie `confirmar:true` sem autorização do usuário para publicar.

### `qualyfood_unpublish_menu`

Retira a publicação do cardápio sem excluir o cadastro ou seu conteúdo.

| Parâmetro | Obrigatório | Descrição |
| --- | --- | --- |
| `id` | Sim | `idCardapio`, inteiro positivo. |
| `confirmar` | Sim | Literal `true`. |
| `response_format` | Não | `json` ou `markdown`; padrão `json`. |

**Permissão:** `qualyfood:write`; somente gestor do cliente.

**Exemplo:**

~~~json
{
  "id": 1,
  "confirmar": true,
  "response_format": "json"
}
~~~

**Resultado:** Registro com `ativo:0`; se já estava despublicado, mantém esse estado.

**Restrições:** Não ativa outro cardápio automaticamente. Um restaurante pode ficar sem cardápio publicado.

### `qualyfood_delete_menu`

Exclui logicamente um cardápio que não está publicado.

| Parâmetro | Obrigatório | Descrição |
| --- | --- | --- |
| `id` | Sim | `idCardapio`, inteiro positivo. |
| `confirmar` | Sim | Literal `true`. |
| `response_format` | Não | `json` ou `markdown`; padrão `json`. |

**Permissão:** `qualyfood:write`; gestor ou editor dentro dos restaurantes atribuídos.

**Exemplo:**

~~~json
{
  "id": 2,
  "confirmar": true,
  "response_format": "json"
}
~~~

**Resultado:** Confirmação `{"ok":true}`. O cardápio deixa de aparecer nas listagens normais.

**Restrições:** Um cardápio publicado é rejeitado. Solicite a despublicação a um gestor ou publique outro antes; editor não ganha permissão de publicação por poder excluir.

## Categorias raiz

### `qualyfood_list_root_categories`

Lista as categorias principais de um cardápio, sem percorrer subcategorias.

| Parâmetro | Obrigatório | Descrição |
| --- | --- | --- |
| `id` | Sim | `idCardapio`, não ID de categoria. |
| `limit` | Não | Inteiro de 1 a 100; padrão 25. |
| `offset` | Não | Inteiro a partir de 0; padrão 0. |
| `response_format` | Não | `json` ou `markdown`; padrão `json`. |

**Permissão:** `qualyfood:read`; gestor ou editor dentro dos restaurantes atribuídos.

**Exemplo:**

~~~json
{
  "id": 1,
  "limit": 25,
  "offset": 0,
  "response_format": "json"
}
~~~

**Resultado:** Página de categorias ativas cujo pai é nulo, ordenadas por `ordem` e ID.

**Restrições:** Para os filhos de uma categoria, use `qualyfood_list_categorias` com seu `parentId`.

### `qualyfood_create_root_category`

Cria uma categoria principal diretamente dentro de um cardápio.

| Parâmetro | Obrigatório | Descrição |
| --- | --- | --- |
| `id` | Sim | `idCardapio`, não ID de categoria. |
| `body` | Sim | [Campos das categorias](#campos-das-categorias); `descricao` obrigatório. |
| `response_format` | Não | `json` ou `markdown`; padrão `json`. |

**Permissão:** `qualyfood:write`; gestor ou editor dentro dos restaurantes atribuídos.

**Exemplo:**

~~~json
{
  "id": 1,
  "body": {
    "descricao": "Entradas",
    "slug": "entradas",
    "ordem": 0
  },
  "response_format": "json"
}
~~~

**Resultado:** Categoria criada com `id`, `idCardapioCategoria`, `idCardapio` e pai nulo.

**Restrições:** Não cria subcategoria. Para uma filha, use `qualyfood_create_categoria`.

## Categorias, itens e composições

As consultas devolvem recursos ativos. Nas mutações abaixo, mantenha os IDs do pai e do recurso separados. Reordenação nunca transfere um recurso para outro pai.

### `qualyfood_list_categorias`

Lista categorias ativas diretamente sob um pai específico.

| Parâmetro | Obrigatório | Descrição |
| --- | --- | --- |
| `parentId` | Sim | Inteiro positivo da categoria pai. |
| `limit` | Não | Inteiro de 1 a 100; padrão 25. |
| `offset` | Não | Inteiro a partir de 0; padrão 0. |
| `response_format` | Não | `json` ou `markdown`; padrão `json`. |

**Permissão:** `qualyfood:read`; gestor ou editor dentro dos restaurantes atribuídos.

**Exemplo:**

~~~json
{
  "parentId": 10,
  "limit": 25,
  "offset": 0,
  "response_format": "json"
}
~~~

**Resultado:** Página de registros de categoria, ordenada por `ordem` e ID; não inclui recursos excluídos.

**Restrições:** Não percorre todos os descendentes. `parentId` identifica categoria pai; não é o ID do cardápio. O identificador público `slug` só pode ser alterado para categoria raiz; não use `slug` para renomear publicamente uma subcategoria.

### `qualyfood_get_categoria`

Consulta os dados de uma categoria já identificada.

| Parâmetro | Obrigatório | Descrição |
| --- | --- | --- |
| `id` | Sim | `idCardapioCategoria`, inteiro positivo. |
| `response_format` | Não | `json` ou `markdown`; padrão `json`. |

**Permissão:** `qualyfood:read`; gestor ou editor dentro dos restaurantes atribuídos.

**Exemplo:**

~~~json
{
  "id": 11,
  "response_format": "json"
}
~~~

**Resultado:** Registro de categoria com `id`, `idCardapioCategoria`, `idCardapio`, `idCardapioCategoriaPai`, descrição e ordem.

**Restrições:** O recurso precisa estar ativo e pertencer ao escopo autorizado. O identificador público `slug` só pode ser alterado para categoria raiz; não use `slug` para renomear publicamente uma subcategoria.

### `qualyfood_create_categoria`

Cria categoria sob categoria pai.

| Parâmetro | Obrigatório | Descrição |
| --- | --- | --- |
| `parentId` | Sim | Inteiro positivo de categoria pai. |
| `body` | Sim | [campos das categorias](#campos-das-categorias); `descricao` obrigatório. |
| `response_format` | Não | `json` ou `markdown`; padrão `json`. |

**Permissão:** `qualyfood:write`; gestor ou editor dentro dos restaurantes atribuídos.

**Exemplo:**

~~~json
{
  "parentId": 10,
  "body": {
    "descricao": "Massas",
    "ordem": 1
  },
  "response_format": "json"
}
~~~

**Resultado:** Registro criado de categoria com `id`, `idCardapioCategoria`, `idCardapio`, `idCardapioCategoriaPai`, descrição e ordem.

**Restrições:** O pai precisa existir e estar ativo. Campos de imagem não são aceitos aqui. O identificador público `slug` só pode ser alterado para categoria raiz; não use `slug` para renomear publicamente uma subcategoria.

### `qualyfood_update_categoria`

Edita somente os campos enviados da categoria.

| Parâmetro | Obrigatório | Descrição |
| --- | --- | --- |
| `id` | Sim | `idCardapioCategoria`, inteiro positivo. |
| `body` | Sim | Subconjunto não vazio dos [campos das categorias](#campos-das-categorias). |
| `response_format` | Não | `json` ou `markdown`; padrão `json`. |

**Permissão:** `qualyfood:write`; gestor ou editor dentro dos restaurantes atribuídos.

**Exemplo:**

~~~json
{
  "id": 11,
  "body": {
    "descricao": "Massas artesanais"
  },
  "response_format": "json"
}
~~~

**Resultado:** Registro atualizado de categoria com `id`, `idCardapioCategoria`, `idCardapio`, `idCardapioCategoriaPai`, descrição e ordem.

**Restrições:** Não altera o pai ou o cardápio; não envie IDs de vínculo em `body`. O identificador público `slug` só pode ser alterado para categoria raiz; não use `slug` para renomear publicamente uma subcategoria.

### `qualyfood_move_categoria`

Reordena categoria entre irmãos, mantendo o mesmo pai.

| Parâmetro | Obrigatório | Descrição |
| --- | --- | --- |
| `id` | Sim | `idCardapioCategoria`, inteiro positivo. |
| `posicao` | Uma alternativa | Índice inteiro a partir de 0, dentro da lista de irmãos. |
| `direcao` | Uma alternativa | `"up"` ou `-1` para subir; `"down"` ou `1` para descer. |
| `response_format` | Não | `json` ou `markdown`; padrão `json`. |

**Permissão:** `qualyfood:write`; gestor ou editor dentro dos restaurantes atribuídos.

**Exemplo:**

~~~json
{
  "id": 11,
  "direcao": "up",
  "response_format": "json"
}
~~~

**Resultado:** Lista dos irmãos com a ordem atualizada. Nos extremos, subir o primeiro ou descer o último mantém a ordem.

**Restrições:** Informe exatamente `posicao` ou `direcao`. Não transfere para outro pai. Repetir uma direção pode deslocar novamente o recurso.

### `qualyfood_delete_categoria`

Exclui logicamente categoria, preservando o histórico da operação.

| Parâmetro | Obrigatório | Descrição |
| --- | --- | --- |
| `id` | Sim | `idCardapioCategoria`, inteiro positivo. |
| `confirmar` | Sim | Literal `true`. |
| `response_format` | Não | `json` ou `markdown`; padrão `json`. |

**Permissão:** `qualyfood:write`; gestor ou editor dentro dos restaurantes atribuídos.

**Exemplo:**

~~~json
{
  "id": 11,
  "confirmar": true,
  "response_format": "json"
}
~~~

**Resultado:** Confirmação `{"ok":true}`; o registro passa a inativo e deixa das listagens normais.

**Restrições:** Não é restauração nem exclusão física de arquivo. Os descendentes não são transferidos; conteúdo sob categoria inativa deixa de ser alcançável na árvore exibida.

### `qualyfood_list_itens`

Lista items ativas diretamente sob um pai específico.

| Parâmetro | Obrigatório | Descrição |
| --- | --- | --- |
| `parentId` | Sim | Inteiro positivo da categoria que contém o item. |
| `limit` | Não | Inteiro de 1 a 100; padrão 25. |
| `offset` | Não | Inteiro a partir de 0; padrão 0. |
| `response_format` | Não | `json` ou `markdown`; padrão `json`. |

**Permissão:** `qualyfood:read`; gestor ou editor dentro dos restaurantes atribuídos.

**Exemplo:**

~~~json
{
  "parentId": 11,
  "limit": 25,
  "offset": 0,
  "response_format": "json"
}
~~~

**Resultado:** Página de registros de item, ordenada por `ordem` e ID; não inclui recursos excluídos.

**Restrições:** Não percorre todos os descendentes. `parentId` identifica categoria que contém o item; não é o ID do cardápio. `destaque:true` pode retirar o destaque anterior da mesma categoria. Preço deve ser criado ou alterado em uma composição.

### `qualyfood_get_item`

Consulta os dados de uma entrada de item já identificada.

| Parâmetro | Obrigatório | Descrição |
| --- | --- | --- |
| `id` | Sim | `idCardapioCategoriaItem`, inteiro positivo. |
| `response_format` | Não | `json` ou `markdown`; padrão `json`. |

**Permissão:** `qualyfood:read`; gestor ou editor dentro dos restaurantes atribuídos.

**Exemplo:**

~~~json
{
  "id": 101,
  "response_format": "json"
}
~~~

**Resultado:** Registro de item com `id`, `idCardapioCategoriaItem`, `idCardapioCategoria`, nome, descrição e marcadores.

**Restrições:** O recurso precisa estar ativo e pertencer ao escopo autorizado. `destaque:true` pode retirar o destaque anterior da mesma categoria. Preço deve ser criado ou alterado em uma composição.

### `qualyfood_create_item`

Cria item sob categoria que contém o item.

| Parâmetro | Obrigatório | Descrição |
| --- | --- | --- |
| `parentId` | Sim | Inteiro positivo de categoria que contém o item. |
| `body` | Sim | [campos dos itens](#campos-dos-itens); `nome` obrigatório. |
| `response_format` | Não | `json` ou `markdown`; padrão `json`. |

**Permissão:** `qualyfood:write`; gestor ou editor dentro dos restaurantes atribuídos.

**Exemplo:**

~~~json
{
  "parentId": 11,
  "body": {
    "nome": "Ravioli de ricota",
    "vegetariano": true,
    "destaque": false
  },
  "response_format": "json"
}
~~~

**Resultado:** Registro criado de item com `id`, `idCardapioCategoriaItem`, `idCardapioCategoria`, nome, descrição e marcadores.

**Restrições:** O pai precisa existir e estar ativo. Campos de imagem não são aceitos aqui. `destaque:true` pode retirar o destaque anterior da mesma categoria. Preço deve ser criado ou alterado em uma composição.

### `qualyfood_update_item`

Edita somente os campos enviados da entrada de item.

| Parâmetro | Obrigatório | Descrição |
| --- | --- | --- |
| `id` | Sim | `idCardapioCategoriaItem`, inteiro positivo. |
| `body` | Sim | Subconjunto não vazio dos [campos dos itens](#campos-dos-itens). |
| `response_format` | Não | `json` ou `markdown`; padrão `json`. |

**Permissão:** `qualyfood:write`; gestor ou editor dentro dos restaurantes atribuídos.

**Exemplo:**

~~~json
{
  "id": 101,
  "body": {
    "nome": "Ravioli de ricota e espinafre",
    "destaque": true
  },
  "response_format": "json"
}
~~~

**Resultado:** Registro atualizado de item com `id`, `idCardapioCategoriaItem`, `idCardapioCategoria`, nome, descrição e marcadores.

**Restrições:** Não altera o pai ou o cardápio; não envie IDs de vínculo em `body`. `destaque:true` pode retirar o destaque anterior da mesma categoria. Preço deve ser criado ou alterado em uma composição.

### `qualyfood_move_item`

Reordena item entre irmãos, mantendo o mesmo pai.

| Parâmetro | Obrigatório | Descrição |
| --- | --- | --- |
| `id` | Sim | `idCardapioCategoriaItem`, inteiro positivo. |
| `posicao` | Uma alternativa | Índice inteiro a partir de 0, dentro da lista de irmãos. |
| `direcao` | Uma alternativa | `"up"` ou `-1` para subir; `"down"` ou `1` para descer. |
| `response_format` | Não | `json` ou `markdown`; padrão `json`. |

**Permissão:** `qualyfood:write`; gestor ou editor dentro dos restaurantes atribuídos.

**Exemplo:**

~~~json
{
  "id": 101,
  "direcao": "up",
  "response_format": "json"
}
~~~

**Resultado:** Lista dos irmãos com a ordem atualizada. Nos extremos, subir o primeiro ou descer o último mantém a ordem.

**Restrições:** Informe exatamente `posicao` ou `direcao`. Não transfere para outro pai. Repetir uma direção pode deslocar novamente o recurso.

### `qualyfood_delete_item`

Exclui logicamente item, preservando o histórico da operação.

| Parâmetro | Obrigatório | Descrição |
| --- | --- | --- |
| `id` | Sim | `idCardapioCategoriaItem`, inteiro positivo. |
| `confirmar` | Sim | Literal `true`. |
| `response_format` | Não | `json` ou `markdown`; padrão `json`. |

**Permissão:** `qualyfood:write`; gestor ou editor dentro dos restaurantes atribuídos.

**Exemplo:**

~~~json
{
  "id": 101,
  "confirmar": true,
  "response_format": "json"
}
~~~

**Resultado:** Confirmação `{"ok":true}`; o registro passa a inativo e deixa das listagens normais.

**Restrições:** Não é restauração nem exclusão física de arquivo. O pai e os recursos irmãos não são excluídos.

### `qualyfood_list_composicoes`

Lista composições ativas diretamente sob um pai específico.

| Parâmetro | Obrigatório | Descrição |
| --- | --- | --- |
| `parentId` | Sim | Inteiro positivo da entrada do item. |
| `limit` | Não | Inteiro de 1 a 100; padrão 25. |
| `offset` | Não | Inteiro a partir de 0; padrão 0. |
| `response_format` | Não | `json` ou `markdown`; padrão `json`. |

**Permissão:** `qualyfood:read`; gestor ou editor dentro dos restaurantes atribuídos.

**Exemplo:**

~~~json
{
  "parentId": 101,
  "limit": 25,
  "offset": 0,
  "response_format": "json"
}
~~~

**Resultado:** Página de registros de composição, ordenada por `ordem` e ID; não inclui recursos excluídos.

**Restrições:** Não percorre todos os descendentes. `parentId` identifica item que contém a composição; não é o ID do cardápio. Preço é não negativo e tem até duas casas; em texto use ponto, como `"39.90"`, sem símbolo de moeda.

### `qualyfood_get_composition`

Consulta os dados de uma composição já identificada.

| Parâmetro | Obrigatório | Descrição |
| --- | --- | --- |
| `id` | Sim | `idCardapioCategoriaItemComposicao`, inteiro positivo. |
| `response_format` | Não | `json` ou `markdown`; padrão `json`. |

**Permissão:** `qualyfood:read`; gestor ou editor dentro dos restaurantes atribuídos.

**Exemplo:**

~~~json
{
  "id": 501,
  "response_format": "json"
}
~~~

**Resultado:** Registro de composição com `id`, `idCardapioCategoriaItemComposicao`, `idCardapioCategoriaItem`, descrição, preço e ordem.

**Restrições:** O recurso precisa estar ativo e pertencer ao escopo autorizado. Preço é não negativo e tem até duas casas; em texto use ponto, como `"39.90"`, sem símbolo de moeda.

### `qualyfood_create_composition`

Cria composição sob item que contém a composição.

| Parâmetro | Obrigatório | Descrição |
| --- | --- | --- |
| `parentId` | Sim | Inteiro positivo de item que contém a composição. |
| `body` | Sim | [campos das composições](#campos-das-composições); `descricao` e `preco` obrigatórios. |
| `response_format` | Não | `json` ou `markdown`; padrão `json`. |

**Permissão:** `qualyfood:write`; gestor ou editor dentro dos restaurantes atribuídos.

**Exemplo:**

~~~json
{
  "parentId": 101,
  "body": {
    "descricao": "Porção única",
    "preco": "39.90",
    "ordem": 0
  },
  "response_format": "json"
}
~~~

**Resultado:** Registro criado de composição com `id`, `idCardapioCategoriaItemComposicao`, `idCardapioCategoriaItem`, descrição, preço e ordem.

**Restrições:** O pai precisa existir e estar ativo. Campos de imagem não são aceitos aqui. Preço é não negativo e tem até duas casas; em texto use ponto, como `"39.90"`, sem símbolo de moeda.

### `qualyfood_update_composition`

Edita somente os campos enviados da composição.

| Parâmetro | Obrigatório | Descrição |
| --- | --- | --- |
| `id` | Sim | `idCardapioCategoriaItemComposicao`, inteiro positivo. |
| `body` | Sim | Subconjunto não vazio dos [campos das composições](#campos-das-composições). |
| `response_format` | Não | `json` ou `markdown`; padrão `json`. |

**Permissão:** `qualyfood:write`; gestor ou editor dentro dos restaurantes atribuídos.

**Exemplo:**

~~~json
{
  "id": 501,
  "body": {
    "preco": "42.90"
  },
  "response_format": "json"
}
~~~

**Resultado:** Registro atualizado de composição com `id`, `idCardapioCategoriaItemComposicao`, `idCardapioCategoriaItem`, descrição, preço e ordem.

**Restrições:** Não altera o pai ou o cardápio; não envie IDs de vínculo em `body`. Preço é não negativo e tem até duas casas; em texto use ponto, como `"39.90"`, sem símbolo de moeda.

### `qualyfood_move_composition`

Reordena composição entre irmãos, mantendo o mesmo pai.

| Parâmetro | Obrigatório | Descrição |
| --- | --- | --- |
| `id` | Sim | `idCardapioCategoriaItemComposicao`, inteiro positivo. |
| `posicao` | Uma alternativa | Índice inteiro a partir de 0, dentro da lista de irmãos. |
| `direcao` | Uma alternativa | `"up"` ou `-1` para subir; `"down"` ou `1` para descer. |
| `response_format` | Não | `json` ou `markdown`; padrão `json`. |

**Permissão:** `qualyfood:write`; gestor ou editor dentro dos restaurantes atribuídos.

**Exemplo:**

~~~json
{
  "id": 501,
  "direcao": "up",
  "response_format": "json"
}
~~~

**Resultado:** Lista dos irmãos com a ordem atualizada. Nos extremos, subir o primeiro ou descer o último mantém a ordem.

**Restrições:** Informe exatamente `posicao` ou `direcao`. Não transfere para outro pai. Repetir uma direção pode deslocar novamente o recurso.

### `qualyfood_delete_composition`

Exclui logicamente composição, preservando o histórico da operação.

| Parâmetro | Obrigatório | Descrição |
| --- | --- | --- |
| `id` | Sim | `idCardapioCategoriaItemComposicao`, inteiro positivo. |
| `confirmar` | Sim | Literal `true`. |
| `response_format` | Não | `json` ou `markdown`; padrão `json`. |

**Permissão:** `qualyfood:write`; gestor ou editor dentro dos restaurantes atribuídos.

**Exemplo:**

~~~json
{
  "id": 501,
  "confirmar": true,
  "response_format": "json"
}
~~~

**Resultado:** Confirmação `{"ok":true}`; o registro passa a inativo e deixa das listagens normais.

**Restrições:** Não é restauração nem exclusão física de arquivo. O pai e os recursos irmãos não são excluídos.

## Imagens

As ferramentas de imagem substituem a foto atual de uma categoria ou de um item. Para mudar apenas texto, use a ferramenta de atualização correspondente.

### Fontes e processamento

Envie **exatamente um** dos campos `url` e `image_base64`:

| Campo | Tipo | Regra |
| --- | --- | --- |
| `url` | texto | HTTPS pública, até 2.048 caracteres, sem credenciais ou porta explícita. Não aceita IP literal, endereço privado/interno ou redirecionamento. O servidor remoto precisa retornar a imagem diretamente. |
| `image_base64` | texto | Base64 canônico puro, sem `data:image/...;base64,`, quebras de linha ou metadados. |
| `area` | objeto | Opcional; define área útil conforme a tabela abaixo. |

Limites do arquivo original:

- Até **5 MiB (5.242.880 bytes)** de conteúdo binário.
- JPEG, PNG ou WebP validado pelo conteúdo.
- Até **20.000.000 de pixels**.
- Orientação normalizada e dimensões reduzidas até caber em **2400 × 2400**, sem ampliar a imagem.
- Armazenamento em WebP com qualidade **82**.

Se `area` estiver presente, todos os seus campos são obrigatórios:

| Campo de `area` | Tipo | Regra |
| --- | --- | --- |
| `left`, `top` | número | Frações entre 0 e 1. |
| `width`, `height` | número | Frações maiores que 0 e até 1; a área precisa caber na imagem. |
| `rotate` | inteiro | 0, 90, 180 ou 270. |

A área útil precisa corresponder a **16:9 nas dimensões normalizadas**, considerando a rotação indicada. Não presuma que `width/height` sozinho represente a proporção em pixels. Sem `area`, a imagem é salva sem área útil explícita.

A substituição atualiza a referência de foto, preserva o arquivo anterior e registra auditoria. O retorno contém apenas metadados; nunca devolve o Base64.

### `qualyfood_upload_category_image`

Substitui a foto da categoria já cadastrada.

| Parâmetro | Obrigatório | Descrição |
| --- | --- | --- |
| `id` | Sim | `idCardapioCategoria`, inteiro positivo do alvo. |
| `url` | Uma fonte | URL HTTPS conforme [fontes e processamento](#fontes-e-processamento). |
| `image_base64` | Uma fonte | Base64 canônico conforme [fontes e processamento](#fontes-e-processamento). |
| `area` | Não | Objeto completo de área útil; veja as regras 16:9 acima. |
| `response_format` | Não | `json` ou `markdown`; padrão `json`. |

**Permissão:** `qualyfood:write`; gestor ou editor dentro dos restaurantes atribuídos.

**Exemplo:**

~~~json
{
  "id": 11,
  "url": "https://cdn.exemplo.com/menu/entradas.webp",
  "response_format": "json"
}
~~~

**Resultado:** Objeto `{id,imagem,areaImagem,url}`. `imagem` identifica o arquivo salvo; `areaImagem` contém a área ou `null`; `url` é o caminho de mídia do app.

**Restrições:** Não aceita as duas fontes juntas. Não exige `confirmar`. Não publica cardápio, não cria o recurso e não elimina o arquivo anterior. A URL retornada, como `/api/membros/catalogo/imagens/...`, exige sessão do app; o token MCP não funciona como autorização de preview nesse caminho.

### `qualyfood_upload_item_image`

Substitui a foto da entrada de item já cadastrada.

| Parâmetro | Obrigatório | Descrição |
| --- | --- | --- |
| `id` | Sim | `idCardapioCategoriaItem`, inteiro positivo do alvo. |
| `url` | Uma fonte | URL HTTPS conforme [fontes e processamento](#fontes-e-processamento). |
| `image_base64` | Uma fonte | Base64 canônico conforme [fontes e processamento](#fontes-e-processamento). |
| `area` | Não | Objeto completo de área útil; veja as regras 16:9 acima. |
| `response_format` | Não | `json` ou `markdown`; padrão `json`. |

**Permissão:** `qualyfood:write`; gestor ou editor dentro dos restaurantes atribuídos.

**Exemplo:**

~~~json
{
  "id": 101,
  "url": "https://cdn.exemplo.com/menu/ravioli.webp",
  "response_format": "json"
}
~~~

**Resultado:** Objeto `{id,imagem,areaImagem,url}`. `imagem` identifica o arquivo salvo; `areaImagem` contém a área ou `null`; `url` é o caminho de mídia do app.

**Restrições:** Não aceita as duas fontes juntas. Não exige `confirmar`. Não publica cardápio, não cria o recurso e não elimina o arquivo anterior. A URL retornada, como `/api/membros/catalogo/imagens/...`, exige sessão do app; o token MCP não funciona como autorização de preview nesse caminho.

## Tratamento de erros

Erros da ferramenta chegam com `isError:true` e uma mensagem textual. Erros de autenticação ou transporte também podem chegar como HTTP. Não repita cegamente uma mutação quando a resposta tiver sido interrompida; consulte primeiro o recurso para verificar o estado.

| Situação | Próxima ação |
| --- | --- |
| Schema inválido, campo extra ou `body` vazio | Corrija os argumentos conforme a tabela da ferramenta. |
| Confirmação ausente | Obtenha autorização do usuário e envie `confirmar:true` somente se ele aprovou a operação. |
| Credencial inválida, expirada ou revogada | Autorize novamente o agente ou crie uma nova conexão Basic. |
| Papel, cliente ou restaurante fora do escopo | Use uma conta autorizada ou solicite atribuição ao gestor; não tente outro ID para contornar a autorização. |
| Recurso não encontrado ou inativo | Atualize a listagem e utilize um ID ativo. |
| Cardápio sem conteúdo mínimo ou ainda publicado para exclusão | Corrija o conteúdo ou o estado de publicação pela operação apropriada. |
| URL/imagem rejeitada | Use arquivo dentro dos limites ou URL HTTPS pública que retorne a imagem sem redirecionar. |
| Limite de resposta | Reduza `limit` e siga `next_offset`. Para contagem de itens, utilize `qualyfood_get_menu.totalItens`. |
| HTTP 429 | Aguarde o intervalo informado pelo servidor antes de repetir; evite percorrer categorias quando uma consulta agregada resolve. |
| Falha interna | Verifique o estado do recurso antes de repetir a mutação e reporte a mensagem sem compartilhar credenciais. |

## Links

- [Voltar ao README](../README.md)
- [Painel MCP Qualy.food](https://qualy.food/app/mcp)
- [Repositório e problemas](https://github.com/qualyfood/mcp-installer)
- [Model Context Protocol](https://modelcontextprotocol.io/)
### `qualyfood_list_categories_tree`

Lista a árvore completa de categorias ativas em uma única consulta em lote. Use esta ferramenta preferencial em vez de sondar `qualyfood_list_root_categories` e cada folha.

| Parâmetro | Obrigatório | Padrão |
| --- | --- | --- |
| `idCardapio` | Sim | — |
| `include_images` | Não | `true` |
| `depth` | Não | `-1` |
| `limit` | Não | `100` (máx. `1000`) |
| `offset` | Não | `0` |
| `response_format` | Não | `json` |

`depth: -1` retorna todos os níveis; `depth: 0` retorna raízes. Cada nó contém `id`, `parentId`, `nome`, `slug`, `ordem`, `descricaoAdicional`, `imagemUrl` e `children`. Resultado inclui `total`, `has_more` e `next_offset`; `imagemUrl` é URL absoluta ou `null`.

~~~json
{
  "idCardapio": 1,
  "include_images": true,
  "depth": -1,
  "limit": 100,
  "offset": 0
}
~~~

