# Registro de desenvolvimento com IA

## Prompt inicial

O [briefing integral fornecido](prompt-inicial.txt) foi preservado. As instruções posteriores da equipe escolheram Firebase para banco e hospedagem, e definiram a direção visual com as referências de cartaz e colagem. Foram aplicadas a skill frontend-design e as orientações do plugin Firebase. A aprovação pelo professor e a apresentação ao vivo são etapas da equipe.

## Cinco prompts de correção

Os prompts abaixo registram ajustes de desenvolvimento e a forma de validá-los. As capturas mostram os estados disponíveis no ambiente de demonstração. Onde não houve captura da versão intermediária, a coluna aponta para a evidência que existe.

| O que motivou a correção | Prompt usado como instrução de correção | Evidência |
| --- | --- | --- |
| A direção inicial de geladeira não refletia a primeira referência enviada. | “Mantenha os cartões com ímã. Redesenhe a abertura com roxo granulado, laranja e papel sobreposto, usando o cartaz como direção de arte e a câmera como recorte secundário.” | [Desktop](evidencias/inicio-desktop.png) e [celular](evidencias/inicio-mobile.png). |
| A listagem inicial das reservas consultava as reservas de todo o evento e filtrava no servidor depois. | “Aplique filtro por hash do dono na consulta ao Firestore e devolva apenas os campos da própria reserva.” | `functions/index.js`, rota de reservas, e [reserva pelo celular](evidencias/02-assumir-item.png). |
| A compilação do service worker falhava porque o decodificador HEIC excedia o limite de precache de 2 MiB. | “Exclua o chunk HEIC do precache. Continue carregando o decodificador somente ao escolher HEIC, e deixe a instalação precachear o shell.” | Build e registro do SW em [resultado local](evidencias/resultado-local.txt). |
| A automação do navegador encontrou vários elementos pelo nome parcial “Quantidade”. | “Selecione o campo de quantidade pelo nome exato e repita o fluxo sem confundir o campo com os medidores da geladeira.” | [Formulário preenchido](evidencias/01-montar-geladeira.png) e [resultado local](evidencias/resultado-local.txt). |
| A versão completa depende de serviços com cobrança ativada e o projeto escolar deve permanecer gratuito. | “Crie uma configuração Hosting de prévia no Spark e desabilite a gravação nessa build. Preserve e valide o fluxo completo nos emuladores.” | [Prévia publicada](https://quem-levou-o-gelo.web.app), [roteiro no README](../README.md) e [entrega no mural](evidencias/mural-entrega-em-outro-navegador.png). |

## Evidências da demonstração local

- [Bloqueio de redução abaixo da quantidade prometida](evidencias/regra-quantidade-bloqueada.png)
- [Quantidade e prévia da foto antes de confirmar](evidencias/03-confirmar-entrega.png)
- [Cartão e mural após a entrega, na outra janela](evidencias/mural-entrega-em-outro-navegador.png)
- [Resultados do teste de navegador](evidencias/resultado-local.txt)

A equipe deve completar os prints históricos das correções que não foram capturadas, caso o professor exija um par para cada prompt.
