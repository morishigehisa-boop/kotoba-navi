import { useEffect, useState } from 'react'
import { LoadingView, ErrorView } from '../../common/Status'
import { StudyHeader } from '../AnswerButtons'
import {
  fetchWorkbooks, fetchWorkbookSessions, fetchWorkbookSessionItems, fetchWorkbookProblems, fetchWorkbookAttempts, saveSessionAttempts
} from '../../../lib/workbookApi'
import { SUBJECT_COLORS, SUBJECT_EMOJI } from '../../../lib/tasks'
import { openPracticeWindow, openBlankWindow } from '../../../lib/workbookPrint'
import { useNotice } from '../../common/useNotice'

// 練習用プリントを開く（出題に入っている問題を、その順番で）。印刷の窓は、タップ直後に先に開く（iPadのポップアップ対策）
async function openPractice(s, wb, onError) {
  const win = openBlankWindow()
  try {
    const [items, problems] = await Promise.all([fetchWorkbookSessionItems(), fetchWorkbookProblems()])
    const pById = new Map(problems.map((p) => [p.id, p]))
    const probs = items.filter((i) => i.session_id === s.id).sort((a, b) => a.position - b.position).map((i) => pById.get(i.problem_id)).filter(Boolean)
    const head = `${wb?.name || ''} ・ ${new Date().toLocaleDateString('ja-JP', { month: 'numeric', day: 'numeric' })} ・ 練習用 ${s.title}`
    openPracticeWindow(probs, { title: `練習用プリント ${s.title}`, header: head }, win)
  } catch (e) {
    console.error(e)
    if (win) win.close()
    onError('プリントを開けなかったよ。もう一度おしてね')
  }
}

// 出題中の問題集：問題を見る → 紙に書く → 答えを見る → ○×を入れる（採点が登録される）

// 一覧：出題ごとに、残りの問題数を出す
export function WorkbookList({ onStart }) {
  const [notice, noticeEl] = useNotice()
  const [data, setData] = useState(null)
  const [error, setError] = useState(false)
  useEffect(() => {
    Promise.all([fetchWorkbookSessions(), fetchWorkbookSessionItems(), fetchWorkbookAttempts(), fetchWorkbooks()])
      .then(([sessions, items, attempts, workbooks]) => {
        const wbById = new Map(workbooks.map((w) => [w.id, w]))
        const done = new Set(attempts.filter((a) => a.session_id).map((a) => `${a.session_id}:${a.problem_id}`))
        const rows = sessions.map((s) => {
          const its = items.filter((i) => i.session_id === s.id)
          const left = its.filter((i) => !done.has(`${s.id}:${i.problem_id}`)).length
          return { s, total: its.length, left, wb: wbById.get(s.workbook_id) }
        }).filter((r) => r.total > 0)
        setData(rows)
      })
      .catch((e) => { console.error(e); setError(true) })
  }, [])
  if (error) return <div className="card"><div>よみこめなかったよ</div></div>
  if (!data) return null
  const open = data.filter((r) => r.left > 0)
  return (
    <div className="card" style={{ alignItems: 'stretch', textAlign: 'left', marginBottom: 12 }}>
      <div style={{ fontSize: 16, fontWeight: 800, marginBottom: 6 }}>📘 いまやる問題集</div>
      {open.length === 0 && <div style={{ fontSize: 15, padding: '8px 0' }}>いまやる問題集はないよ。ぜんぶ終わっているよ 🎉</div>}
      {open.map(({ s, total, left, wb }) => (
        <WorkbookListItem key={s.id} s={s} total={total} left={left} wb={wb} onStart={() => onStart(s)} onPractice={() => openPractice(s, wb, notice)} />
      ))}
      {noticeEl}
    </div>
  )
}

// 問題カード（子どもの画面と、管理画面のプレビューで共通）
export function SolveCard({ session, p, idx, total, revealed }) {
  return (
    <div className="card">
      <div style={{ fontSize: 13, color: '#8a7a5a' }}>{session.title}</div>
      {/* いま何問目で、あと何問かを大きく出す（バーは、いま解いている問題まで） */}
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8, marginTop: 4 }}>
        <span style={{ fontSize: 24, fontWeight: 900 }}>{idx + 1}<span style={{ fontSize: 16, fontWeight: 700 }}>／{total}問目</span></span>
        <span style={{ fontSize: 18, fontWeight: 800, color: '#E36A1E' }}>{total - idx - 1 > 0 ? `あと${total - idx - 1}問` : 'これでさいご！'}</span>
      </div>
      <div style={{ height: 10, background: '#EFE3CB', borderRadius: 8, overflow: 'hidden', marginTop: 6 }}>
        <div style={{ height: '100%', width: `${Math.round(((idx + 1) / Math.max(1, total)) * 100)}%`, background: 'linear-gradient(90deg, #F5C542, #F08A24)', borderRadius: 8 }} />
      </div>
      <div style={{ fontSize: 22, fontWeight: 700, lineHeight: 1.9, margin: '14px 0', whiteSpace: 'pre-wrap' }}>
        {p.before_text}<b style={{ color: revealed ? '#d9480f' : undefined }}>【{revealed ? p.answer : p.target_text}】</b>{p.after_text}
      </div>
      {(p.images || []).length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, margin: '6px 0 10px' }}>
          {p.images.map((u) => <img key={u} src={u} alt="" style={{ width: '100%', height: 'auto', borderRadius: 10, border: '1px solid #e5dcc3' }} />)}
        </div>
      )}
      {!revealed && <div style={{ fontSize: 14, marginBottom: 6 }}>紙に書いてから、答えを見よう</div>}
      {revealed && p.explanation && (
        <div style={{ marginTop: 10, padding: '10px 12px', borderRadius: 12, background: '#FFF8E1', border: '1px solid #F2DFA0', fontSize: 16, lineHeight: 1.8, whiteSpace: 'pre-wrap', textAlign: 'left' }}>
          <div style={{ fontSize: 13, fontWeight: 800, color: '#8a6d1a', marginBottom: 4 }}>💡 かいせつ{p.explanation_source === 'ai' ? '（AIがおぎなった説明）' : ''}</div>
          {p.explanation}
        </div>
      )}
    </div>
  )
}

// 一覧の1件分（子どもの画面と、管理画面のプレビューで共通）
export function WorkbookListItem({ s, total, left, wb, onStart, onPractice }) {
  // 教科の色はHOMEと同じ。「漢字」は国語の色にそろえる
  const subject = wb?.subject || '漢字'
  const key = subject === '漢字' ? '国語' : subject
  const color = SUBJECT_COLORS[key]?.main || '#4AA8D8'
  return (
    <div style={{ marginBottom: 10 }}>
    <button
      className="btn btn-reveal"
      onClick={onStart}
      style={{ background: color, boxShadow: `0 5px 0 color-mix(in srgb, ${color} 70%, black)`, marginBottom: 0 }}
    >
      <div style={{ display: 'inline-block', fontSize: 22, fontWeight: 900, background: 'rgba(255,255,255,.95)', color, borderRadius: 999, padding: '2px 14px', marginBottom: 6 }}>
        {SUBJECT_EMOJI[key] || '📘'} {subject}
      </div>
      {wb && <div style={{ fontSize: 13, marginBottom: 2 }}>{wb.name}</div>}
      <div>{s.title}</div>
      <div style={{ fontSize: 14, marginTop: 4 }}>のこり {left}／{total}問</div>
    </button>
    {onPractice && (
      <button
        className="btn"
        onClick={onPractice}
        style={{ marginTop: 10, width: '100%', minHeight: 52, fontSize: 18, fontWeight: 800, background: '#fff', color, border: `3px solid ${color}`, borderRadius: 16 }}
      >
        ✏️ れんしゅうプリントをひらく
      </button>
    )}
    </div>
  )
}

export function WorkbookSolve({ session, onExit }) {
  const [notice, noticeEl] = useNotice()
  const [state, setState] = useState(null)
  const [error, setError] = useState(false)
  const [idx, setIdx] = useState(0)
  const [revealed, setRevealed] = useState(false)
  const [saving, setSaving] = useState(false)
  const [score, setScore] = useState({ ok: 0, ng: 0 })

  function load() {
    setError(false)
    Promise.all([fetchWorkbookSessionItems(), fetchWorkbookProblems(), fetchWorkbookAttempts()])
      .then(([items, problems, attempts]) => {
        const pById = new Map(problems.map((p) => [p.id, p]))
        const todo = items
          .filter((i) => i.session_id === session.id)
          .sort((a, b) => a.position - b.position)
          .map((i) => pById.get(i.problem_id))
          .filter(Boolean)
          .filter((p) => !attempts.some((a) => a.session_id === session.id && a.problem_id === p.id))
        setState({ todo, attempts })
      })
      .catch((e) => { console.error(e); setError(true) })
  }
  useEffect(load, [session.id])

  if (error) return <ErrorView onRetry={load} />
  if (!state) return <LoadingView />
  const { todo, attempts } = state
  const total = todo.length

  if (idx >= total) {
    return (
      <div className="card">
        <div style={{ fontSize: 22, fontWeight: 800 }}>{total === 0 ? 'ぜんぶ終わっているよ' : 'おつかれさま！'}</div>
        {total > 0 && <div style={{ fontSize: 18, margin: '12px 0' }}>⭕ {score.ok}問　❌ {score.ng}問</div>}
        <button className="btn btn-reveal" onClick={onExit}>もどる</button>
      </div>
    )
  }

  const p = todo[idx]
  async function answer(ok) {
    if (saving) return
    setSaving(true)
    try {
      // 回（round）は、その問題の次の回
      const round = attempts.filter((a) => a.problem_id === p.id).reduce((m, a) => Math.max(m, a.round), 0) + 1
      await saveSessionAttempts(session.id, [{ problem_id: p.id, round, is_correct: ok }], new Date().toISOString())
      state.attempts = [...attempts, { problem_id: p.id, round, is_correct: ok, session_id: session.id }]
      setScore((s) => (ok ? { ...s, ok: s.ok + 1 } : { ...s, ng: s.ng + 1 }))
      setRevealed(false)
      setIdx(idx + 1)
    } catch (e) {
      console.error(e)
      notice('保存できなかったよ。もう一度おしてね')
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <StudyHeader done={idx} total={total} onQuit={onExit} />
      <SolveCard session={session} p={p} idx={idx} total={total} revealed={revealed} />
      {!revealed ? (
        <button className="btn btn-reveal" onClick={() => setRevealed(true)}>タップして答えを見る</button>
      ) : (
        <div className="btn-row">
          <button className="btn btn-bad" disabled={saving} onClick={() => answer(false)}>❌ まちがい</button>
          <button className="btn btn-ok" disabled={saving} onClick={() => answer(true)}>⭕ せいかい</button>
        </div>
      )}
      {noticeEl}
    </>
  )
}
