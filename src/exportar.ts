// Lógica de exportação — SOMENTE LEITURA.
//
// Este módulo usa apenas métodos de leitura do SDK oficial
// (@remnote/plugin-sdk 0.0.46, conferidos nos tipos instalados):
//   - plugin.card.getAll()  -> todos os cards da base
//   - plugin.rem.getAll()   -> todos os Rem acessíveis (para montar o
//                              caminho de ancestrais de cada card)
// Nenhum método de criação/edição/exclusão é chamado. O manifest pede
// apenas o escopo { type: "All", level: "Read" }, então o próprio
// RemNote bloqueia qualquer escrita vinda deste plugin.

import type { RNPlugin } from '@remnote/plugin-sdk';
import type { RichTextInterface } from '@remnote/plugin-sdk';

export const PLUGIN_ID = 'muse_leitura_flashcards';
export const PLUGIN_VERSION = '0.1.0';

// QueueInteractionScore do SDK:
//   AGAIN = 0, HARD = 0.5, GOOD = 1, EASY = 1.5,
//   TOO_EARLY = 0.01, VIEWED_AS_LEECH = 2, RESET = 3,
//   MANUAL_DATE = 4, MANUAL_EASE = 5
const SCORE_LABELS: Record<string, string> = {
  '0': 'again',
  '0.5': 'hard',
  '1': 'good',
  '1.5': 'easy',
  '0.01': 'too_early',
  '2': 'viewed_as_leech',
  '3': 'reset',
  '4': 'manual_date',
  '5': 'manual_ease',
};

function scoreLabel(score: number): string {
  return SCORE_LABELS[String(score)] ?? `score_${score}`;
}

interface RemLite {
  _id: string;
  parent: string | null;
  text?: RichTextInterface;
  backText?: RichTextInterface;
}

// Converte rich text em texto puro localmente (sem chamadas à API).
// Elementos: string solta; { i: 'm', text } texto (cId = cloze);
// { i: 'q', _id } referência a outro Rem (resolvida pelo mapa);
// { i: 'x', text } LaTeX; { i: 'i' } imagem; { i: 'a' } áudio;
// { i: 's' } delimitador de card; demais viram marcador genérico.
function richTextToPlain(
  richText: RichTextInterface | undefined,
  remById: Map<string, RemLite>,
  depth: number
): string {
  if (!richText) return '';
  let out = '';
  for (const el of richText as any[]) {
    if (typeof el === 'string') {
      out += el;
    } else if (el && el.i === 'm' && typeof el.text === 'string') {
      out += el.cId ? `{{${el.text}}}` : el.text;
    } else if (el && el.i === 'x' && typeof el.text === 'string') {
      out += el.text;
    } else if (el && el.i === 'q' && typeof el._id === 'string') {
      const target = remById.get(el._id);
      if (target && depth < 3) {
        out += richTextToPlain(target.text, remById, depth + 1);
      } else if (el.textOfDeletedRem) {
        out += richTextToPlain(el.textOfDeletedRem, remById, depth + 1);
      } else {
        out += '[referência]';
      }
    } else if (el && el.i === 'i') {
      out += '[imagem]';
    } else if (el && el.i === 'a') {
      out += '[áudio]';
    } else if (el && el.i === 'n' && typeof el.text === 'string') {
      out += el.text;
    }
    // 's' (delimitador), 'fi', 'ai', 'di', 'p', 'g': sem texto aproveitável
  }
  return out.trim();
}

function ancestorPath(
  rem: RemLite | undefined,
  remById: Map<string, RemLite>,
  plainTextCache: Map<string, string>
): string[] {
  const path: string[] = [];
  const seen = new Set<string>();
  let current: RemLite | undefined = rem;
  // Sobe pelos pais (sem incluir o próprio Rem do card).
  while (current && current.parent && !seen.has(current.parent)) {
    seen.add(current.parent);
    const parent = remById.get(current.parent);
    if (!parent) break;
    let label = plainTextCache.get(parent._id);
    if (label === undefined) {
      label = richTextToPlain(parent.text, remById, 0);
      plainTextCache.set(parent._id, label);
    }
    if (label) path.unshift(label);
    current = parent;
  }
  return path;
}

export interface ExportProgress {
  stage: string;
}

export async function buildSnapshot(
  plugin: RNPlugin,
  onProgress?: (p: ExportProgress) => void
): Promise<any> {
  onProgress?.({ stage: 'Lendo flashcards…' });
  const cards = await plugin.card.getAll();

  onProgress?.({ stage: 'Lendo a hierarquia (assuntos)…' });
  const allRem = (await plugin.rem.getAll()) as unknown as RemLite[];
  const remById = new Map<string, RemLite>();
  for (const rem of allRem) remById.set(rem._id, rem);

  const plainTextCache = new Map<string, string>();
  const now = Date.now();

  onProgress?.({ stage: `Montando o retrato de ${cards.length} cards…` });

  let totalReviews = 0;
  let dueNow = 0;
  const remsWithCards = new Set<string>();

  const exportedCards = cards.map((card: any) => {
    remsWithCards.add(card.remId);
    const rem = remById.get(card.remId);
    const text = richTextToPlain(rem?.text, remById, 0);
    const backText = richTextToPlain(rem?.backText, remById, 0);

    let type: string;
    let front: string;
    let back: string;
    if (card.type === 'backward') {
      type = 'backward';
      front = backText;
      back = text;
    } else if (card.type && typeof card.type === 'object' && card.type.clozeId) {
      type = `cloze:${card.type.clozeId}`;
      front = text;
      back = backText;
    } else {
      type = 'forward';
      front = text;
      back = backText;
    }

    const path = ancestorPath(rem, remById, plainTextCache);

    const history = (card.repetitionHistory ?? []).map((h: any) => ({
      date: typeof h.date === 'number' ? h.date : new Date(h.date).getTime(),
      score: h.score,
      scoreLabel: scoreLabel(h.score),
      ...(h.scheduled !== undefined ? { scheduled: h.scheduled } : {}),
      ...(h.responseTime !== undefined ? { responseTime: h.responseTime } : {}),
      ...(h.isCram !== undefined ? { isCram: h.isCram } : {}),
    }));

    const graded = history.filter((h: any) =>
      [0, 0.5, 1, 1.5].includes(h.score)
    );
    const again = graded.filter((h: any) => h.score === 0).length;
    const hard = graded.filter((h: any) => h.score === 0.5).length;
    const good = graded.filter((h: any) => h.score === 1).length;
    const easy = graded.filter((h: any) => h.score === 1.5).length;
    const responseTimes = history
      .map((h: any) => h.responseTime)
      .filter((t: any) => typeof t === 'number');
    const last = history.length ? history[history.length - 1] : undefined;

    totalReviews += graded.length;
    const isDue =
      typeof card.nextRepetitionTime === 'number' &&
      card.nextRepetitionTime <= now;
    if (isDue) dueNow += 1;

    return {
      cardId: card._id,
      remId: card.remId,
      type,
      front,
      back,
      path,
      pathText: path.join(' > '),
      createdAt: card.createdAt,
      nextRepetitionTime: card.nextRepetitionTime ?? null,
      lastRepetitionTime: card.lastRepetitionTime ?? null,
      timesWrongInRow: card.timesWrongInRow ?? null,
      due: isDue,
      stats: {
        reviews: graded.length,
        again,
        hard,
        good,
        easy,
        passRate:
          graded.length > 0
            ? Number(((hard + good + easy) / graded.length).toFixed(4))
            : null,
        lastScore: last ? last.score : null,
        lastScoreLabel: last ? last.scoreLabel : null,
        lastReviewAt: last ? last.date : null,
        avgResponseTimeMs: responseTimes.length
          ? Math.round(
              responseTimes.reduce((a: number, b: number) => a + b, 0) /
                responseTimes.length
            )
          : null,
      },
      history,
    };
  });

  // Resumo por caminho de assunto (pathText completo).
  const byPath = new Map<string, any>();
  for (const c of exportedCards) {
    const key = c.pathText || '(sem caminho)';
    let agg = byPath.get(key);
    if (!agg) {
      agg = {
        pathText: key,
        path: c.path,
        cards: 0,
        reviews: 0,
        again: 0,
        hard: 0,
        good: 0,
        easy: 0,
        due: 0,
      };
      byPath.set(key, agg);
    }
    agg.cards += 1;
    agg.reviews += c.stats.reviews;
    agg.again += c.stats.again;
    agg.hard += c.stats.hard;
    agg.good += c.stats.good;
    agg.easy += c.stats.easy;
    if (c.due) agg.due += 1;
  }
  const summaryByPath = Array.from(byPath.values())
    .map((agg) => ({
      ...agg,
      passRate:
        agg.reviews > 0
          ? Number(((agg.hard + agg.good + agg.easy) / agg.reviews).toFixed(4))
          : null,
    }))
    .sort((a, b) => b.cards - a.cards);

  return {
    schemaVersion: 1,
    generatedAt: new Date(now).toISOString(),
    plugin: { id: PLUGIN_ID, version: PLUGIN_VERSION },
    scoreLegend: {
      '0': 'again (esqueci)',
      '0.5': 'hard (com esforço)',
      '1': 'good (lembrei)',
      '1.5': 'easy (fácil)',
      '0.01': 'too_early',
      '2': 'viewed_as_leech',
      '3': 'reset',
      '4': 'manual_date',
      '5': 'manual_ease',
    },
    totals: {
      cards: exportedCards.length,
      remsWithCards: remsWithCards.size,
      reviews: totalReviews,
      dueNow,
    },
    summaryByPath,
    cards: exportedCards,
  };
}

export function downloadJson(snapshot: any): string {
  const stamp = new Date().toISOString().slice(0, 10);
  const filename = `remnote-flashcards-${stamp}.json`;
  const blob = new Blob([JSON.stringify(snapshot, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  return filename;
}

export async function copyJson(snapshot: any): Promise<void> {
  await navigator.clipboard.writeText(JSON.stringify(snapshot));
}
