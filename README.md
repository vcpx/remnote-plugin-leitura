# Muse — Leitura de Flashcards (plugin do RemNote, somente leitura)

Plugin pessoal do Vinicius. Ele **lê** os flashcards e o histórico de
repetições da base do RemNote e gera um arquivo JSON ("retrato") para o
Muse cruzar com o desempenho nas questões de concurso e mapear lacunas
por assunto.

**Somente leitura, garantido em duas camadas:**

1. O `manifest.json` pede apenas o escopo `{ "type": "All", "level": "Read" }`
   e `requestNative: false` (roda em sandbox). Com nível `Read`, o próprio
   RemNote bloqueia qualquer criação/edição/exclusão vinda do plugin.
2. O código só chama dois métodos de leitura do SDK oficial
   (`@remnote/plugin-sdk`): `plugin.card.getAll()` e `plugin.rem.getAll()`.
   Nenhum dado é enviado para a internet: o JSON é baixado (ou copiado)
   pelo próprio usuário e entregue manualmente ao Muse.

## Como instalar

1. Baixe o arquivo `remnote-plugin-leitura.zip` (o `PluginZip.zip` do build)
   para o computador.
2. Abra o RemNote no computador (web ou desktop) e entre na sua base.
3. Abra **Settings** (configurações) → **Plugins**.
4. Clique em **Install from zip** (instalar a partir de zip; em algumas
   versões fica na aba **Build**/**Developer** de Plugins) e selecione o
   arquivo zip baixado.
5. Confirme a instalação. Se o RemNote mostrar as permissões, confira que
   é apenas **leitura** (Read).
6. Abra a barra lateral direita: deve aparecer a aba
   **"Muse — Flashcards"**.

> Não use o botão **"Upload Plugin"** da aba Build: ele é para submeter o
> plugin ao marketplace do RemNote (exige repositório público no GitHub e
> revisão da equipe). Para uso pessoal, o caminho é o **Install from zip**.

> Se a sua versão do RemNote não tiver "Install from zip", a alternativa
> oficial de desenvolvimento é rodar o plugin localmente: com Node.js
> instalado, na pasta do projeto rode `npm install` e `npm run dev`,
> depois em Settings → Plugins → aba **Build** clique em
> **Develop from localhost** e informe `http://localhost:8080`. Nesse modo
> o plugin só funciona enquanto o `npm run dev` estiver rodando.

## Como usar

1. Abra a aba **"Muse — Flashcards"** na barra lateral direita.
2. Clique em **"Gerar retrato dos flashcards"** e espere a leitura terminar
   (bases grandes podem levar alguns segundos).
3. Clique em **"Baixar JSON"** — baixa `remnote-flashcards-AAAA-MM-DD.json`.
   Se o download for bloqueado, use **"Copiar JSON"** e cole o conteúdo
   num arquivo ou direto na conversa.
4. Envie o arquivo para o Muse na conversa.

Repita quando quiser um retrato atualizado (por exemplo, uma vez por
semana, ou depois de uma sessão grande de revisões).

## O que o JSON contém

```json
{
  "schemaVersion": 1,
  "generatedAt": "2026-12-19T14:30:00.000Z",
  "plugin": { "id": "muse_leitura_flashcards", "version": "0.1.0" },
  "scoreLegend": { "0": "again (esqueci)", "0.5": "hard", "1": "good", "1.5": "easy" },
  "totals": { "cards": 0, "remsWithCards": 0, "reviews": 0, "dueNow": 0 },
  "summaryByPath": [
    { "pathText": "Direito Constitucional > Direitos Fundamentais",
      "path": ["Direito Constitucional", "Direitos Fundamentais"],
      "cards": 0, "reviews": 0, "again": 0, "hard": 0, "good": 0,
      "easy": 0, "due": 0, "passRate": 0.0 }
  ],
  "cards": [
    {
      "cardId": "...", "remId": "...",
      "type": "forward | backward | cloze:<id>",
      "front": "texto da frente", "back": "texto do verso",
      "path": ["Matéria", "Assunto"], "pathText": "Matéria > Assunto",
      "createdAt": 0, "nextRepetitionTime": 0, "lastRepetitionTime": 0,
      "timesWrongInRow": 0, "due": false,
      "stats": { "reviews": 0, "again": 0, "hard": 0, "good": 0,
                 "easy": 0, "passRate": 0.0, "lastScore": 1,
                 "lastScoreLabel": "good", "lastReviewAt": 0,
                 "avgResponseTimeMs": 0 },
      "history": [
        { "date": 0, "score": 1, "scoreLabel": "good",
          "scheduled": 0, "responseTime": 0, "isCram": false }
      ]
    }
  ]
}
```

Notas:

- `path`/`pathText` é o caminho de ancestrais do Rem do card (matéria >
  assunto > …), que é o vínculo card → assunto.
- `front`/`back` já vêm orientados pela direção do card (forward/backward);
  em cloze, o trecho oculto aparece como `{{trecho}}`.
- `passRate` = (hard + good + easy) / revisões avaliadas.
- Tempos são timestamps Unix em milissegundos.

## Limitações

- O texto é extraído localmente do rich text: referências a outros Rem são
  resolvidas pelo texto do Rem referenciado; imagens/áudios viram
  `[imagem]`/`[áudio]`; formatação (negrito etc.) é descartada.
- Tags e powerups do Rem não são exportados (o caminho de ancestrais é a
  fonte do assunto).
- O estado interno do FSRS (estabilidade/dificuldade) não é exposto pelo
  SDK; o histórico bruto de repetições vai no JSON e o Muse calcula o
  que precisar a partir dele.
- `getAll()` pode ser lento em bases muito grandes (aviso da própria
  documentação do SDK).
- Plugin desktop/web (`enableOnMobile: false`).

> Nota sobre o manifest: o validador do SDK exige um `repoUrl` com URL
> válida. Como este é um plugin pessoal, sem repositório público, o campo
> aponta para a documentação oficial de plugins
> (`https://plugins.remnote.com`) apenas para satisfazer o schema. Ele não
> é um repositório deste plugin e o plugin não foi submetido ao marketplace.

## Desenvolvimento

```bash
npm install
npm run check-types   # tsc --noEmit
npm run dev           # http://localhost:8080 (Develop from localhost)
npm run build         # valida o manifest e gera PluginZip.zip
```
