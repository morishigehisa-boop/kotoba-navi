import { useState } from 'react'
import { cancelKanjiLog, resetKanji } from '../../../lib/kanjiApi'
import { MODES } from '../../../lib/kanji'

// 記録の修正：まちがえて登録した○×の取り消しと、1字ぶんの記録のリセット
export default function FixPanel({ items, logs, onChanged, safely, confirm, notify }) {
  const [resetNo, setResetNo] = useState('')
  const byId = new Map(items.map((k) => [k.id, k]))
  const target = byId.get(Number(resetNo))

  const cancel = safely(async (log) => {
    const k = byId.get(log.kanji_id)
    if (!(await confirm(`この記録を取り消します。\n「${k?.ch ?? log.kanji_id}」${MODES[log.mode]} ${log.is_correct ? '○' : '×'}\n（定着度は、残った記録から数え直します）`))) return
    await cancelKanjiLog(log)
    await onChanged('記録を取り消しました')
  })

  const reset = safely(async () => {
    if (!target) { notify('漢字の番号（No.）を入れてください'); return }
    if (!(await confirm(`「${target.ch}」（No.${target.id}）の記録を、読み・書き取りともすべて消して、最初の状態に戻します。\nこの操作は取り消せません。よろしいですか？`))) return
    await resetKanji(target.id)
    setResetNo('')
    await onChanged(`「${target.ch}」の記録をリセットしました`)
  })

  return (
    <div>
      <div className="card">
        <h2>1字ぶんの記録をリセット</h2>
        <div className="filters">
          <input type="number" placeholder="漢字の番号（No.）" style={{ width: 160 }} value={resetNo} onChange={(e) => setResetNo(e.target.value)} />
          <span style={{ fontSize: 22, fontWeight: 800 }}>{target ? target.ch : ''}</span>
          <button className="btn btn-danger" disabled={!target} onClick={reset}>リセットする</button>
        </div>
        <p className="hint">番号は「漢字一覧・直す」の No. です（5年生 1〜193、6年生 194〜384）。</p>
      </div>
      <div className="card">
        <h2>最近の記録（新しい順・200件まで）</h2>
        <div className="table-scroll">
          <table>
            <thead><tr><th>日時</th><th>漢字</th><th>種類</th><th>結果</th><th>入力元</th><th></th></tr></thead>
            <tbody>
              {logs.length === 0 && <tr><td colSpan="6" className="empty">記録がありません</td></tr>}
              {logs.map((l) => {
                const k = byId.get(l.kanji_id)
                return (
                  <tr key={l.id}>
                    <td>{new Date(l.answered_at).toLocaleString('ja-JP', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</td>
                    <td><b style={{ fontSize: 18 }}>{k?.ch ?? '？'}</b> <small>No.{l.kanji_id}</small></td>
                    <td>{MODES[l.mode]}</td>
                    <td>{l.is_correct ? '○' : '×'}</td>
                    <td>{l.source === 'paper' ? '紙' : 'アプリ'}</td>
                    <td><button className="btn btn-danger" onClick={() => cancel(l)}>取り消す</button></td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
