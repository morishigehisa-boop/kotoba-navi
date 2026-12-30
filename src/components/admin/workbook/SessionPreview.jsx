import { useMemo, useState } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import kidsCss from '../../kids/kids.css?raw'
import { SolveCard, WorkbookListItem } from '../../kids/kanji/WorkbookSolve'
import { StudyHeader } from '../../kids/AnswerButtons'

// 出題を作る前に、子どもの画面でどう見えるかを確認するプレビュー（子どもの画面と同じ部品とCSSを iframe に表示）
// 保存はしない（採点も出題も作られない）
function frameHtml(inner) {
  return `<!DOCTYPE html><html lang="ja"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>${kidsCss}
body{ padding:12px; } .app{ margin:0 auto; }
</style></head><body><div class="app">${inner}</div></body></html>`
}

export default function SessionPreview({ problems, title, workbook, onClose }) {
  const [idx, setIdx] = useState(-1) // -1＝一覧の画面、0以上＝その問題
  const [revealed, setRevealed] = useState(false)
  const total = problems.length
  const session = { id: 'preview', title }

  const html = useMemo(() => {
    if (idx < 0) {
      const list = renderToStaticMarkup(
        <div className="card" style={{ alignItems: 'stretch', textAlign: 'left', marginBottom: 12 }}>
          <div style={{ fontSize: 16, fontWeight: 800, marginBottom: 6 }}>📘 いまやる問題集</div>
          <WorkbookListItem s={session} total={total} left={total} wb={workbook} onStart={() => {}} />
        </div>
      )
      return frameHtml(list)
    }
    const p = problems[idx]
    const inner = renderToStaticMarkup(
      <>
        <StudyHeader done={idx} total={total} onQuit={() => {}} />
        <SolveCard session={session} p={p} idx={idx} total={total} revealed={revealed} />
        {!revealed
          ? <button className="btn btn-reveal">タップして答えを見る</button>
          : <div className="btn-row"><button className="btn btn-bad">❌ まちがい</button><button className="btn btn-ok">⭕ せいかい</button></div>}
      </>
    )
    return frameHtml(inner)
  }, [idx, revealed, problems, title, workbook]) // eslint-disable-line react-hooks/exhaustive-deps

  const go = (i) => { setIdx(Math.max(-1, Math.min(total - 1, i))); setRevealed(false) }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" style={{ maxWidth: 560, maxHeight: '96vh', padding: 14, overflow: 'hidden' }} onClick={(e) => e.stopPropagation()}>
        <h2 style={{ margin: '0 0 6px' }}>子どもの画面プレビュー</h2>
        <p className="hint" style={{ marginTop: 0, marginBottom: 6 }}>
          出題を作ると、子どもの画面にこう表示されます（保存はされません）。
          {idx < 0 ? '「問題を見る」で1問目から確認できます。' : `${idx + 1}／${total}問目`}
        </p>
        <iframe title="子どもの画面" srcDoc={html} style={{ width: '100%', height: 'calc(96vh - 190px)', minHeight: 360, border: '1px solid #ddd', borderRadius: 10, background: '#fff' }} />
        <div className="modal-actions" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
          <div>
            <button className="btn btn-secondary" disabled={idx < 0} onClick={() => go(idx - 1)}>← 前</button>{' '}
            <button className="btn btn-secondary" disabled={idx >= total - 1} onClick={() => go(idx + 1)}>{idx < 0 ? '問題を見る →' : '次 →'}</button>
          </div>
          <div>
            {idx >= 0 && <button className="btn btn-secondary" onClick={() => setRevealed((v) => !v)}>{revealed ? '問題にもどす' : '答えを見る'}</button>}{' '}
            <button className="btn btn-primary" onClick={onClose}>閉じる</button>
          </div>
        </div>
      </div>
    </div>
  )
}
