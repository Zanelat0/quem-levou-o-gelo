# Quem Levou o Gelo?

PWA em português para combinar contribuições de uma festa. O organizador monta a geladeira, cada convidado assume uma quantidade e confirma o que chegou com foto. A interface usa React, TypeScript, Vite, Tailwind e Vite PWA. O backend usa Firestore, Cloud Functions e Cloud Storage.

[Prévia gratuita no Firebase Hosting](https://quem-levou-o-gelo.web.app) · [Repositório do trabalho](https://github.com/Zanelat0/quem-levou-o-gelo) · [Guia de instalação no iPhone e Android](https://quem-levou-o-gelo.web.app/instalar)

## Material do trabalho

- [Ficha de projeto e modelagem](docs/Modelagem.md)
- [Diagrama editável no Draw.io](docs/casos-de-uso.drawio)
- [Protótipo mobile no Figma](https://www.figma.com/design/yo8m59L7PK8lo4vIyHvx64)
- [Prompt inicial](docs/prompt-inicial.txt) e [registro de desenvolvimento](docs/Vibe-Coding.md)
- [Capturas e evidências](docs/evidencias)

## Rodar a demonstração completa sem cobrança

Instale Node.js 22 e Java 21 ou superior. Use dois terminais PowerShell na raiz do projeto.

```powershell
npm ci
npm ci --prefix functions
$env:VITE_FIREBASE_EMULATOR = 'true'
npm run build
```

```powershell
$env:GELO_STORAGE_BUCKET = 'demo-quem-levou-o-gelo.appspot.com'
npx firebase-tools@latest emulators:start --project demo-quem-levou-o-gelo --only firestore,storage,functions,hosting
```

Abra [localhost:5000](http://127.0.0.1:5000). O prefixo `demo-` mantém os dados do teste locais. Nesta máquina também foi usado `npx firebase-tools@14.27.0` com Java 17. Para desenvolvimento com atualização de código ao salvar, mantenha o emulador aberto e execute `npm run dev` com `VITE_FIREBASE_EMULATOR=true`.

## Projeto Firebase e publicação

O projeto `quem-levou-o-gelo` foi criado sem ativar cobrança. `firebase.preview.json` publica o exemplo e os formulários no Hosting gratuito. A configuração completa `firebase.json` também publica as funções e as regras. O uso real com convidados e fotos depende de um projeto Blaze autorizado. [Cloud Storage](https://firebase.google.com/docs/storage/faq-and-troubleshooting) · [Cloud Functions](https://firebase.google.com/docs/functions/)

1. Abra o projeto no [Console Firebase](https://console.firebase.google.com/project/quem-levou-o-gelo/overview). Para produção completa, selecione um projeto que já tenha Blaze, configure Firestore em modo nativo e crie o bucket padrão do Cloud Storage.
2. Registre um app da Web. Use `npx firebase-tools@latest apps:sdkconfig WEB APP_ID --project PROJECT_ID` para obter a configuração. Copie `.env.example` para `.env.local` e preencha a chave web, app ID e projeto. A chave web identifica o projeto e o acesso aos dados é controlado pelas regras, não pela ocultação dessa chave. Mantenha o modo emulador desligado.
3. Se necessário, configure `GELO_STORAGE_BUCKET` em `functions/.env.PROJECT_ID` com o nome do bucket, sem `gs://`. As funções usam a identidade do ambiente Google e não precisam de chave privada local.
4. Rode `npm ci` e `npm ci --prefix functions`. Para a prévia Spark use `VITE_FIREBASE_READONLY=true`, rode `npm run build -- --outDir .local/preview-dist` e publique com `npx firebase-tools@latest deploy --only hosting --project PROJECT_ID --config firebase.preview.json`. Para o app completo use `VITE_FIREBASE_READONLY=false`, rode `npm run build` e publique com `npx firebase-tools@latest deploy --only firestore:rules,storage,functions,hosting --project PROJECT_ID`.
5. Para produção com muito uso, habilite TTL para `expiresAt` nos grupos `receipts` e `rateLimits`. Sessões são identificadas localmente por um token aleatório. O token de administração fica no fragmento do link e só o hash é persistido.

O banco cria os documentos no primeiro uso. As regras versionadas substituem a política SQL do briefing, e a transação do Firestore substitui a RPC que arbitra o último saldo. O service worker guarda arquivos do app e não intercepta dados da API. O decodificador HEIC é carregado somente quando necessário.

### Hospedagem do frontend na Vercel

1. Em uma conta habilitada, use [Importar na Vercel](https://vercel.com/new/import?s=https%3A%2F%2Fgithub.com%2FZanelat0%2Fquem-levou-o-gelo) para importar o repositório público.
2. Mantenha o preset Vite, o comando `npm run build` e a saída `dist`. O arquivo `vercel.json` já configura o roteamento para a instalação, a página de exemplo e os links de festa.
3. Para reproduzir a prévia conectada ao projeto Firebase, adicione `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_APP_ID` e `VITE_FIREBASE_API_KEY` conforme o passo acima, mais `VITE_FIREBASE_READONLY=true`. Com essas configurações, a versão publicada é uma prévia.
4. Depois de publicar, abra `/instalar` no endereço da Vercel e confira as opções iPhone e Android. O backend completo continua no Firebase.

## Verificação

Com os emuladores ligados, execute `npm run test:firebase` e `node scripts/browser-check.mjs`. O segundo comando usa Chrome instalado e gera capturas em `docs/evidencias`. O exemplo público usa dados fictícios. Use dados próprios e autorização antes de incluir fotos reais em eventos compartilhados.

Verificações realizadas: build local e da prévia, 10 reservas simultâneas para a última unidade com 1 aceitação, entrega parcial com foto de 10.159.335 bytes reduzida a 669.859 bytes, atualização em dois contextos do Chrome, bloqueio de escrita offline e testes do manifesto, ícones e service worker no Firebase Hosting via HTTPS. O Lighthouse 11.7.1 deu 100/100 na categoria PWA tanto localmente quanto na prévia publicada. Os testes manuais em aparelhos reais seguem abaixo. No Firestore publicado, a listagem anônima de eventos retornou 403 e a leitura de um ID válido inexistente retornou 404.

### Checklist em aparelhos reais

- [ ] Instalar no iPhone pelo Safari e no Android pelo Chrome.
- [ ] Abrir pelo ícone e verificar o retorno à última geladeira.
- [ ] Registrar uma entrega em um aparelho e conferir no outro sem recarregar.
- [ ] Testar foto tirada na hora, foto da galeria e arquivo HEIC do iPhone.
- [ ] Testar o link público e o link secreto em outro dispositivo.

### Como instalar o PWA

Abra o [guia online](https://quem-levou-o-gelo.web.app/instalar) e selecione o aparelho.

- **iPhone:** abra no Safari, toque em Compartilhar e em Adicionar à Tela de Início. Se aparecer, ative Abrir como App Web, confirme em Adicionar e abra pelo ícone.
- **Android:** abra no Chrome, use Instalar app quando o botão aparecer ou abra o menu ⋮ e escolha Instalar app ou Adicionar à tela inicial. Confirme e abra pelo ícone.

### Roteiro de demonstração

Abra a home no projetor e crie uma festa com cinco sacos de gelo. Abra o convite em uma janela anônima e reserve três sacos. Volte à janela do organizador para mostrar que faltam dois. Na janela do convidado, entregue dois sacos com uma foto. Mostre a atualização do cartão e do mural sem recarregar. Caso use a prévia Spark, rode o fluxo completo pelo emulador.
