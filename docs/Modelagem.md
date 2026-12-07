# Quem Levou o Gelo?

Ficha do projeto e documento de modelagem

## 1. Requisitos e escopo

**Problema.** A organização pelo grupo de mensagens espalha informações, faz pessoas comprarem a mesma coisa e dificulta saber o que já chegou no dia da festa.

**Usuários.** O organizador monta a lista e compartilha o convite. Os convidados escolhem o que levar e confirmam o que entregaram pelo celular.

| MVP | Requisitos funcionais |
| --- | --- |
| RF01 · Montar a geladeira | Informar nome, data e local opcional. Cadastrar itens com quantidade e unidade. Gerar link de convidado e link privado de administração. O organizador pode incluir, editar, remover e compartilhar a lista. |
| RF02 · Assumir um item | Identificar o convidado pelo aparelho, registrar quantidade, reunir reservas da mesma pessoa e permitir redução ou cancelamento até a primeira entrega. Exibir necessário, prometido, entregue e saldo. |
| RF03 · Confirmar entrega com foto | Escolher ou tirar foto, confirmar quantidade parcial ou total e atualizar a foto do item e o mural em tempo real. |

**Requisitos não funcionais.** Interface em português do Brasil, responsiva e operável por teclado. Sem cadastro. Shell instalável como PWA em HTTPS. Atualização por listener do Firestore e consulta periódica de 10 segundos se o listener falhar. Escritas bloqueadas offline. Foto em JPEG com lado máximo de 1.600 px e até 5 MB após compressão. Falhas de rede oferecem nova tentativa.

**Regras de negócio.** A quantidade necessária é inteira e positiva. Uma reserva jamais ultrapassa o saldo. O total entregue jamais ultrapassa o prometido. Após a primeira entrega, a pessoa pode completar a entrega mas perde a opção de reduzir ou cancelar a reserva. O organizador não pode reduzir a necessidade abaixo do total prometido, remover item com compromisso ou trocar a sua unidade. O link secreto é exibido no momento de criação. As fotos ficam visíveis a quem tiver o link da festa.

**Identidade visual.** O roxo de impressão `#45266A`, o roxo escuro `#2B1749`, o papel `#F7EDDB`, o laranja `#FF834B` e o rosa `#F2ADD3` compõem a paleta. Bodoni Moda dá o peso de cartaz aos títulos, Kalam aparece nos cartões e legendas e DM Sans mantém formulários legíveis. A primeira referência do usuário orienta textura, contraste e recortes. A câmera em retícula e os papéis sobrepostos aparecem como complemento. A disposição é uma home com cartaz e uma geladeira com bilhetes, que se empilham no celular.

Referências de produto: [Locket](https://locket.camera/) para o mural de fotos e [Partiful](https://partiful.com/) para abertura do evento por convite.

## 2. Diagrama de casos de uso

O [arquivo Draw.io](casos-de-uso.drawio) relaciona o organizador e o convidado aos três casos do MVP. Use `Arquivo → Abrir de → Dispositivo` no diagrams.net.

- Montar a geladeira inclui informar os itens e gerar os links. Editar lista é uma extensão disponível com o link secreto.
- Assumir um item inclui validar o saldo. Alterar a reserva é uma extensão condicionada à ausência de entrega.
- Confirmar a entrega inclui anexar foto e validar o saldo da reserva.

## 3. Protótipo de interface

[Protótipo mobile no Figma](https://www.figma.com/design/yo8m59L7PK8lo4vIyHvx64).

- Montar a geladeira. Formulário com dados da festa, lista inicial e criação dos links.
- Assumir um item. Cartão selecionado, saldo disponível, nome e quantidade.
- Confirmar entrega. Quantidade, seleção de foto e confirmação, com o aviso de privacidade visível.

## 4. Arquitetura e modelo de dados

O enunciado anuncia quatro seções e enumera três. Esta seção cobre a arquitetura de dados pedida no objetivo da modelagem.

| Caminho no Firestore | Campos principais | Acesso |
| --- | --- | --- |
| `events/{eventId}` | Nome, data, local | Leitura pelo ID de 128 bits; sem listagem de eventos |
| `events/{eventId}/items/{itemId}` | Nome, unidades, necessário, prometido, entregue, última foto | Leitura com o link |
| `events/{eventId}/pledges/{itemId}_{hash}` | Dono, item, nome, quantidade e entregue | A própria pessoa, pela função |
| `events/{eventId}/deliveries/{deliveryId}` | Item, quantidade, legenda, data e ID da entrega | Leitura com o link |
| `events/{eventId}/private/admin` | Hash SHA-256 do token e contador de itens | Exclusivo da função |
| `events/{eventId}/photos/{deliveryId}` | Caminho aleatório no Storage | Exclusivo da função |
| `rateLimits` e `receipts` | Limites por janela e comprovantes de idempotência | Exclusivo das funções |

Um evento tem muitos itens. Cada item pode ter muitas reservas e entregas. A transação lê e atualiza o mesmo documento do item para coordenar reservas concorrentes. Para entrega, atualiza item, reserva e referências de foto na mesma transação. A foto fica em um bucket privado. O endpoint entrega a imagem somente com o identificador do evento e da entrega.

**Aprovação da ficha.** Campo a preencher após a avaliação pelo professor.
