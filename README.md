# Quem Levou o Gelo?

PWA em português para combinar contribuições de uma festa. O organizador monta a geladeira, cada convidado assume uma quantidade e confirma o que chegou com foto. A interface usa React, TypeScript, Vite, Tailwind e Vite PWA. O backend usa Firestore, Cloud Functions e Cloud Storage.

[Versão oficial na Vercel](https://quem-levou-o-gelo.vercel.app) · [Repositório do trabalho](https://github.com/Zanelat0/quem-levou-o-gelo) · [Guia de instalação no iPhone e Android](https://quem-levou-o-gelo.vercel.app/instalar)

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

A versão oficial usa a Vercel para a interface e a API. O Firestore no plano Spark armazena eventos, reservas e fotos. O limite da foto em produção é de 3 MB após compressão. O Firebase Hosting mantém uma prévia separada.

Para reproduzir a produção, importe o repositório na Vercel e configure `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_APP_ID`, `VITE_FIREBASE_API_KEY` e `VITE_FIREBASE_READONLY=false` no ambiente Production. Salve o JSON da conta de serviço em `GELO_FIREBASE_SERVICE_ACCOUNT` como segredo de produção. Publique com `vercel deploy --prod`. Use as regras de Firestore do repositório.

### Checklist em aparelhos reais

- [ ] Instalar no iPhone pelo Safari e no Android pelo Chrome.
- [ ] Abrir pelo ícone e verificar o retorno à última geladeira.
- [ ] Registrar uma entrega em um aparelho e conferir no outro sem recarregar.
- [ ] Testar foto tirada na hora, foto da galeria e arquivo HEIC do iPhone.
- [ ] Testar o link público e o link secreto em outro dispositivo.

### Como instalar o PWA

Abra o [guia online](https://quem-levou-o-gelo.vercel.app/instalar) e selecione o aparelho.

- **iPhone:** abra no Safari, toque em Compartilhar e em Adicionar à Tela de Início. Se aparecer, ative Abrir como App Web, confirme em Adicionar e abra pelo ícone.
- **Android:** abra no Chrome, use Instalar app quando o botão aparecer ou abra o menu ⋮ e escolha Instalar app ou Adicionar à tela inicial. Confirme e abra pelo ícone.

### Roteiro de demonstração

Abra a home no projetor e crie uma festa com cinco sacos de gelo. Abra o convite em uma janela anônima e reserve três sacos. Volte à janela do organizador para mostrar que faltam dois. Na janela do convidado, entregue dois sacos com uma foto. Mostre a atualização do cartão e do mural sem recarregar. Caso use a prévia Spark, rode o fluxo completo pelo emulador.
