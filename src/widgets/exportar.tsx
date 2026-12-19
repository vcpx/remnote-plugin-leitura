import React, { useState } from 'react';
import { renderWidget, usePlugin } from '@remnote/plugin-sdk';
import { buildSnapshot, copyJson, downloadJson } from '../exportar';

function ExportarWidget() {
  const plugin = usePlugin();
  const [status, setStatus] = useState<string>('');
  const [busy, setBusy] = useState(false);
  const [snapshot, setSnapshot] = useState<any>(null);

  async function gerar() {
    setBusy(true);
    setSnapshot(null);
    try {
      const snap = await buildSnapshot(plugin, (p) => setStatus(p.stage));
      setSnapshot(snap);
      setStatus(
        `${snap.totals.cards} cards, ${snap.totals.reviews} revisões, ` +
          `${snap.totals.dueNow} vencidos agora.`
      );
    } catch (err: any) {
      setStatus(`Erro ao ler: ${err?.message ?? String(err)}`);
    } finally {
      setBusy(false);
    }
  }

  function baixar() {
    if (!snapshot) return;
    try {
      const filename = downloadJson(snapshot);
      setStatus(`Baixado: ${filename}. Envie esse arquivo para o Muse.`);
    } catch (err: any) {
      setStatus(
        `Download bloqueado (${err?.message ?? err}). Use "Copiar JSON".`
      );
    }
  }

  async function copiar() {
    if (!snapshot) return;
    try {
      await copyJson(snapshot);
      setStatus('JSON copiado. Cole na conversa com o Muse.');
    } catch (err: any) {
      setStatus(`Não consegui copiar: ${err?.message ?? String(err)}`);
    }
  }

  const btn: React.CSSProperties = {
    display: 'block',
    width: '100%',
    padding: '10px 12px',
    marginTop: 8,
    borderRadius: 8,
    border: '1px solid rgba(127,127,127,0.4)',
    background: 'transparent',
    color: 'inherit',
    cursor: busy ? 'wait' : 'pointer',
    fontSize: 14,
  };

  return (
    <div style={{ padding: 16, fontFamily: 'sans-serif' }}>
      <h3 style={{ margin: '0 0 4px' }}>Muse — Leitura de Flashcards</h3>
      <p style={{ margin: 0, fontSize: 13, opacity: 0.8 }}>
        Somente leitura: nada é criado, editado ou apagado no seu RemNote.
        Gere o retrato e envie o JSON para o Muse cruzar com as questões.
      </p>
      <button style={btn} onClick={gerar} disabled={busy}>
        {busy ? 'Lendo…' : 'Gerar retrato dos flashcards'}
      </button>
      {snapshot && (
        <>
          <button style={btn} onClick={baixar}>
            Baixar JSON
          </button>
          <button style={btn} onClick={copiar}>
            Copiar JSON
          </button>
        </>
      )}
      {status && (
        <p style={{ marginTop: 12, fontSize: 13, whiteSpace: 'pre-wrap' }}>
          {status}
        </p>
      )}
    </div>
  );
}

renderWidget(ExportarWidget);
