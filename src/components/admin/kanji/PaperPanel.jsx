import { useMemo, useState } from 'react'
import { recordKanjiAnswer } from '../../../lib/kanjiApi'
import { progressMap, progressKey, questionCode, MODES } from '../../../lib/kanji'

const OK_MARKS = '○〇◯oO'
const NG_MARKS = '×✕✗xX'

// 「K083W ○」「83r x」のような入力を、コードと○×に分ける。
// 1行に複数あってもよい（区切りは空白・カンマ・改行など）。読み取れない部分は unknown に入れる
export function parsePaperText(text) {
  const entries = []
  const unknown = []
  const re = /[Kk]?(\d{1,3})\s*([RWrw])\s*[:：=\-]?\s*([○〇◯oO×✕✗xX])?/g
  let last = 0
  let m
  const rest = []
  while ((m = re.exec(text)) !== null) {
    if (m.index > last) rest.push(text.slice(last, m.index))
    last = re.lastIndex
    const mark = m[3]
    entries.push({
      id: Number(m[1]),
      mode: m[2].toLowerCase() === 'r' ? 'read' : 'write',
      isCorrect: mark ? OK_MARKS.includes(mark) : null // null＝○×がまだ
    })
  }
  rest.push(text.slice(last))
  rest.join(' ').split(/[\s,、，]+/).filter(Boolean).forEach((t) => unknown.push(t))
  return { entries, unknown }
}

// 紙の採点を登録する。印刷した紙の「問題コード」（例：K083W）と、赤ペンの ○ か × を入れる
export default function PaperPanel({ items, progress, onChanged, safely, confirm, notify }) {
  const [text, setText] = useState('')
  const [rows, setRows] = useState(null)
  const [unknown, setUnknown] = useState([])
  const [busy, setBusy] = useState(false)
  const byId = useMemo(() => new Map(items.map((k) => [k.id, k])), [items])

  function readText() {
    const { entries, unknown: u } = parsePaperText(text)
    setRows(entries.map((e, i) => ({ ...e, key: i, kanji: byId.get(e.id) })))
    setUnknown(u)
  }
  const setMark = (key, isCorrect) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, isCorrect } : r)))
  const remove = (key) => setRows((rs) => rs.filter((r) => r.key !== key))

  const ready = rows ? rows.filter((r) => r.kanji && r.isCorrect !== null) : []
  const problems = rows ? rows.length - ready.length : 0

  const register = safely(async () => {
    if (ready.length === 0) return
    if (!(await confirm(`${ready.length}問の採点（○ ${ready.filter((r) => r.isCorrect).length}・× ${ready.filter((r) => !r.isCorrect).length}）を登録します。\n登録後は「記録の修正」から1件ずつ取り消せます。`, { danger: false }))) return
    setBusy(true)
    try {
      const pmap = progressMap(progress)
      for (const r of ready) { // 同じ問題が2回あっても順番に積み上がるよう、1件ずつ登録する
        const key = progressKey(r.id, r.mode)
        const row = await recordKanjiAnswer({ kanjiId: r.id, mode: r.mode, isCorrect: r.isCorrect, prev: pmap.get(key), source: 'paper' })
        pmap.set(key, row)
      }
      setText('')
      setRows(null)
      await onChanged(`${ready.length}問の採点を登録しました`)
    } finally {
      setBusy(false)
    }
  })

  return (
    <div className="card">
      <h2>紙の採点を登録</h2>
      <p className="hint">印刷した紙の問題コード（右下の小さな文字。例：K083W）と、赤ペンの ○ か × を入れます。W＝書き取り、R＝読み。「K083W ○」のように、1問ずつ・空白か改行でくぎって入れてください。（○は o、×は x でも入ります）</p>
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={6}
        placeholder={'K083W ○\nK084W ×\nK085W ○'}
        style={{ width: '100%', fontFamily: 'inherit', fontSize: 14, padding: 8, borderRadius: 8, border: '1px solid #DEDBD0' }}
      />
      <div style={{ marginTop: 8 }}>
        <button className="btn btn-secondary" disabled={!text.trim()} onClick={readText}>読み取る</button>
      </div>
      {rows && (
        <>
          {rows.length === 0 && <p className="hint">コードが見つかりませんでした。</p>}
          {unknown.length > 0 && <p className="hint" style={{ color: '#D94848' }}>読み取れなかった部分：{unknown.join('、')}</p>}
          {rows.length > 0 && (
            <div className="table-scroll">
              <table>
                <thead><tr><th>コード</th><th>漢字</th><th>種類</th><th>問題</th><th>採点</th><th></th></tr></thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.key}>
                      <td>{r.kanji ? questionCode(r) : `K${String(r.id).padStart(3, '0')}${r.mode === 'read' ? 'R' : 'W'}`}</td>
                      <td style={{ fontSize: 20, fontWeight: 800 }}>{r.kanji ? r.kanji.ch : '？'}</td>
                      <td>{MODES[r.mode]}</td>
                      <td>{r.kanji ? `${r.kanji.before_text}【${r.mode === 'write' ? r.kanji.reading : r.kanji.word}】${r.kanji.after_text}` : <span style={{ color: '#D94848' }}>この番号の漢字がありません</span>}</td>
                      <td>
                        <button className={`btn ${r.isCorrect === true ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setMark(r.key, true)}>○</button>{' '}
                        <button className={`btn ${r.isCorrect === false ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setMark(r.key, false)}>×</button>
                      </td>
                      <td><button className="btn btn-danger" onClick={() => remove(r.key)}>外す</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {problems > 0 && <p className="hint" style={{ color: '#D94848' }}>○×が未入力、または番号が合わない問題が {problems}件 あります（登録されません）。</p>}
          <div style={{ marginTop: 10 }}>
            <button className="btn btn-primary" disabled={busy || ready.length === 0} onClick={register}>{ready.length}問を登録する</button>
            {busy && <span className="spinner-inline"><span className="spinner" />登録中…</span>}
          </div>
        </>
      )}
    </div>
  )
}
