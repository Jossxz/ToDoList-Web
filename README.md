# Tasks — Android

Versão Android do Tasks (To-Do List). É a mesma lógica do app desktop (tasks, tags, diário,
histórico, tarefas diárias, Plantação, intro e os 10 temas), refeita como web app mobile e
empacotada como APK com o [Capacitor](https://capacitorjs.com).

**O que mudou nos temas:** o cursor animado do desktop virou **ondas do tema em volta do toque**.
Cada toque na tela solta o efeito do tema ativo no ponto tocado:

| Tema | Onda no toque |
|---|---|
| Grafite | 3 anéis azuis pulsando com halo |
| Vice City | anéis neon ciano→rosa com brilho + faíscas |
| Gengar | sombra roxa espalhando + 3 orbes em espiral |
| Equipe MIS | radar: arcos girando, marcas em cruz e varredura |
| Natal | explosão de neve, dourado e vermelho + floco girando |
| Claro | duas ondas finas, como gota na água |
| Aurora | anéis com as cores da aurora + esfera que achata e volta |
| Plantação | onda verde + folhas e pétalas voando |
| Cidade Pixel | anel de blocos em degraus + pixels saltando + "+1" subindo |
| Estacionamento | marcação de vaga tracejada + moedas girando + "$" verde subindo |

Os fundos especiais continuam (Aurora animada, imagem do Vice City, neve e árvore do Natal, cenário da Plantação).
O tema **Cidade Pixel** tem uma cidade em pixel art à noite: prédios com janelas acendendo e apagando,
cidadãos andando na calçada (alguns param para olhar o celular), carros nas duas pistas e um
estacionamento onde os carros entram e saem das vagas.
O tema **Estacionamento** é retrô, em visão isométrica no estilo dos jogos de construção dos anos 90:
carros entram pela cancela, estacionam e saem pagando na cabine, e o caixa do painel vai subindo.

## Estrutura

```
TASKSAndroid/
├─ package.json             dependências do Capacitor e scripts
├─ capacitor.config.json    appId, nome e webDir = public
└─ public/                  tudo que vai dentro do APK
   ├─ index.html
   ├─ manifest.webmanifest  (também instala como PWA pelo Chrome)
   ├─ sw.js
   ├─ assets/
   │  ├─ icons/             ícones do app
   │  ├─ backgrounds/       vice_city.jpg
   │  └─ css/               base.css, components.css, effects.css
   └─ src/
      ├─ main.js
      ├─ core/              regras sem tela: store, storage, themes, colors, garden, dates, native…
      ├─ components/        App, Header, ThemeSelector, Dropdown, TaskComposer, CategoryFilter,
      │                     TaskList, TaskCard, EmptyState, TabBar, LogPanel, DiaryPanel,
      │                     HistorySheet, PendingSheet, Sheet, ConfirmDialog, LoadingCover,
      │                     IntroSplash, GardenView
      └─ effects/
         ├─ TouchRipples.js        motor das ondas de toque
         ├─ ripples/               uma onda por tema (grafite.js, viceCity.js, …) + index.js
         ├─ BackdropManager.js
         └─ backdrops/             AuroraBackdrop, ViceCityBackdrop, Snowfall, PixelCity, ParkingLot
```

Para criar a onda de um tema novo: crie `public/src/effects/ripples/meuTema.js` exportando
`{ duration, draw(ctx, fx, k, theme, age) }` e registre em `ripples/index.js`.

## Testar no navegador

Sem build: basta servir a pasta `public/`.

```powershell
py -m http.server 5173 --directory public
```

Abra http://localhost:5173 (no DevTools, use o modo celular para ver o layout mobile).

## Gerar o APK

Precisa de **Node.js 20+**, **Android Studio** (com Android SDK) e **JDK 21**.

```powershell
npm install
npx cap add android
npx cap sync android
npx cap open android
```

No Android Studio: *Build → Build App Bundle(s) / APK(s) → Build APK(s)*.
Ou direto pela linha de comando (depois do `cap add android`):

```powershell
npm run apk
```

O APK de debug fica em `android/app/build/outputs/apk/debug/app-debug.apk`.
Sempre que mudar algo em `public/`, rode `npx cap sync android` antes de gerar de novo.

## Dados

Ficam salvos no próprio aparelho (armazenamento do app), no mesmo formato do `Container.json`
da versão desktop. O botão "voltar" do Android fecha menus e folhas abertas e volta para a aba Tasks.
