import { useEffect, useMemo, useState } from 'react'
import { LoadingView, ErrorView } from '../../common/Status'
import { useConfirm } from '../useConfirm'
import { useToast } from '../useToast'
import {
  fetchWorkbooks, fetchWorkbookProblems, fetchWorkbookAttempts, summarize,
  updateWorkbookProblem, deleteWorkbookProblem, addWorkbookProblems, addWorkbook,
  saveWorkbookAttempts, deleteWorkbookAttempts, parseProblemLine
} from '../../../lib/workbookApi'

const TABS = [
  ['list', '問題・成績一覧'],
  ['grade', '採点を登録'],
  ['stats', '集計'],
  ['add', '問題を追加']
]

const mark = (ok) => (ok === undefined || ok === null ? '―' : ok ? '○' : '×')
const sentence = (p, showAnswer) => (
  <>{p.before_text}<b>【{showAnswer ? p.answer : p.target_text}】</b>{p.after_text}</>
)

// 紙の問題集の管理：問題・答え・各回の正解／不正解、間違った回数を管理する
export default function WorkbookAdmin() {
  const [tab, setTab] = useState('list')
  const [data, setData] = useState(null)
  const [loadError, setLoadError] = useState(false)
  const [workbookId, setWorkbookId] = useState(null)
  const [lesson, setLesson] = useState('')
  const [confirm, confirmModal] = useConfirm()
  const [notify, toastEl] = useToast()

  async function reload() {
    const [workbooks, problems, attempts] = await Promise.all([fetchWorkbooks(), fetchWorkbookProblems(), fetchWorkbookAttempts()])
    setData({ workbooks, problems, attempts })
    setWorkbookId((cur) => cur ?? workbooks[0]?.id ?? null)
  }
  function load() {
    setLoadError(false)
    reload().catch((e) => { console.error(e); setLoadError(true) })
  }
  useEffect(load, [])

  async function changed(message) {
    await reload()
    if (message) notify(message, 'success')
  }
  const safely = (fn) => async (...args) => {
    try { await fn(...args) } catch (e) { console.error(e); notify(`うまくいきませんでした：${e.message}`) }
  }

  const problems = useMemo(() => (data ? data.problems.filter((p) => p.workbook_id === workbookId) : []), [data, workbookId])
  const lessons = useMemo(() => [...new Set(problems.map((p) => p.lesson_no))].sort((a, b) => a - b), [problems])
  const rows = useMemo(() => (data ? summarize(problems, data.attempts) : []), [data, problems])

  // 回が変わったとき・開いた直後は、いちばん新しい回を選ぶ
  useEffect(() => {
    if (lessons.length && !lessons.includes(Number(lesson))) setLesson(String(lessons[lessons.length - 1]))
  }, [lessons]) // eslint-disable-line react-hooks/exhaustive-deps

  if (loadError) return <ErrorView onRetry={load} />
  if (!data) return <LoadingView />

  const shared = { workbooks: data.workbooks, workbookId, lesson: Number(lesson), lessons, rows, problems, onChanged: changed, safely, confirm, notify }
  const lessonRows = rows.filter((r) => r.problem.lesson_no === Number(lesson))

  return (
    <>
      <p className="lead">紙の問題集の問題・答え・採点結果（何回目で正解したか、何回間違えたか）を管理します</p>
      <div className="filters">
        <select value={workbookId ?? ''} onChange={(e) => { setWorkbookId(Number(e.target.value)); setLesson('') }}>
          {data.workbooks.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
        </select>
        <select value={lesson} onChange={(e) => setLesson(e.target.value)}>
          {lessons.map((n) => <option key={n} value={n}>第{n}回</option>)}
        </select>
      </div>
      <div className="tabs">
        {TABS.map(([key, label]) => (
          <button key={key} className={`tab ${tab === key ? 'active' : ''}`} onClick={() => setTab(key)}>{label}</button>
        ))}
      </div>
      {tab === 'list' && <ListPanel {...shared} lessonRows={lessonRows} />}
      {tab === 'grade' && <GradePanel {...shared} lessonRows={lessonRows} />}
      {tab === 'stats' && <StatsPanel {...shared} />}
      {tab === 'add' && <AddPanel {...shared} setLesson={setLesson} setWorkbookId={setWorkbookId} />}
      {toastEl}
      {confirmModal}
    </>
  )
}

function maxRound(rows) {
  return rows.reduce((m, r) => Math.max(m, ...r.attempts.map((a) => a.round), 0), 0)
}

// 問題・成績一覧：問題文・答え・各回の○×・正解回数・間違い回数。絞り込みと修正
function ListPanel({ lessonRows, safely, onChanged, confirm, notify }) {
  const [filter, setFilter] = useState('all')
  const [search, setSearch] = useState('')
  const [showAnswer, setShowAnswer] = useState(true)
  const [editing, setEditing] = useState(null)
  const rounds = Math.max(maxRound(lessonRows), 1)

  const shown = lessonRows.filter(({ problem: p, last, wrong }) => {
    if (filter === 'lastWrong' && !(last && !last.is_correct)) return false
    if (filter === 'everWrong' && wrong === 0) return false
    if (filter === 'mastered' && !(last && last.is_correct)) return false
    if (!search) return true
    return [p.before_text, p.target_text, p.after_text, p.answer].some((v) => String(v).includes(search))
  })

  return (
    <div className="card">
      <div className="filters">
        <select value={filter} onChange={(e) => setFilter(e.target.value)}>
          <option value="all">すべて</option>
          <option value="lastWrong">いま間違っている（最新が×）</option>
          <option value="everWrong">1回でも間違えた</option>
          <option value="mastered">最新が○</option>
        </select>
        <input type="text" placeholder="問題文・答えで検索" value={search} onChange={(e) => setSearch(e.target.value)} />
        <label className="hint" style={{ margin: 0 }}>
          <input type="checkbox" checked={showAnswer} onChange={(e) => setShowAnswer(e.target.checked)} /> 答えを表示
        </label>
        <span className="hint" style={{ margin: 0 }}>{shown.length}問</span>
      </div>
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>No.</th><th>問題</th><th>答え</th>
              {Array.from({ length: rounds }, (_, i) => <th key={i}>{i + 1}回目</th>)}
              <th>○</th><th>×</th><th></th>
            </tr>
          </thead>
          <tbody>
            {shown.length === 0 && <tr><td colSpan={6 + rounds} className="empty">🔍 該当する問題がありません</td></tr>}
            {shown.map(({ problem: p, attempts, correct, wrong }) => (
              <tr key={p.id}>
                <td>{p.no}</td>
                <td>{sentence(p, false)}</td>
                <td style={{ fontSize: 18, fontWeight: 800 }}>{showAnswer ? p.answer : '？'}</td>
                {Array.from({ length: rounds }, (_, i) => {
                  const a = attempts.find((x) => x.round === i + 1)
                  return <td key={i} style={{ color: a && !a.is_correct ? '#d33' : undefined, fontWeight: 700 }}>{mark(a?.is_correct)}</td>
                })}
                <td>{correct}</td>
                <td style={{ color: wrong ? '#d33' : undefined, fontWeight: wrong ? 800 : undefined }}>{wrong}</td>
                <td><button className="btn btn-secondary" onClick={() => setEditing(p)}>直す</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="hint">○・×は「その問題の正解・不正解の合計回数」です。「いま間違っている」は、いちばん新しい回の結果が×の問題です。</p>
      {editing && (
        <EditModal
          problem={editing}
          onClose={() => setEditing(null)}
          onSave={safely(async (patch) => {
            await updateWorkbookProblem(editing.id, patch)
            setEditing(null)
            await onChanged(`${editing.no}番を直しました`)
          })}
          onDelete={safely(async () => {
            if (!(await confirm(`${editing.no}番「${editing.answer}」を、採点結果ごと削除します。よろしいですか？`))) return
            await deleteWorkbookProblem(editing.id)
            setEditing(null)
            await onChanged('削除しました')
          })}
          notify={notify}
        />
      )}
    </div>
  )
}

function EditModal({ problem, onClose, onSave, onDelete, notify }) {
  const [form, setForm] = useState({
    before_text: problem.before_text, target_text: problem.target_text, after_text: problem.after_text, answer: problem.answer, note: problem.note || ''
  })
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }))
  function submit() {
    if (!form.target_text.trim() || !form.answer.trim()) { notify('書き取りにする部分と答えを入れてください'); return }
    onSave({ ...form, target_text: form.target_text.trim(), answer: form.answer.trim() })
  }
  const field = (label, key) => (
    <div style={{ marginBottom: 10 }}>
      <label className="f-label">{label}</label>
      <input type="text" value={form[key]} onChange={set(key)} style={{ width: '100%' }} />
    </div>
  )
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" style={{ maxWidth: 520 }} onClick={(e) => e.stopPropagation()}>
        <h2>{problem.lesson_no}回 {problem.no}番を直す</h2>
        {field('問題文：前', 'before_text')}
        {field('書き取りにする部分（カタカナ・ひらがな）', 'target_text')}
        {field('問題文：後', 'after_text')}
        {field('答え（漢字）', 'answer')}
        {field('メモ', 'note')}
        <div className="card" style={{ background: '#FAF9F5', marginTop: 8 }}>
          <div className="hint" style={{ margin: 0 }}>{form.before_text}<b>【{form.target_text}】</b>{form.after_text} → <b>{form.answer}</b></div>
        </div>
        <div className="modal-actions">
          <button className="btn btn-secondary" onClick={onDelete} style={{ marginRight: 'auto' }}>削除</button>
          <button className="btn btn-secondary" onClick={onClose}>キャンセル</button>
          <button className="btn btn-primary" onClick={submit}>保存</button>
        </div>
      </div>
    </div>
  )
}

// 採点を登録：回を選んで、問題ごとに○×を付けて保存する。2回目以降は、前の回で×だった問題だけを出す
function GradePanel({ lessonRows, lesson, safely, onChanged, notify }) {
  const next = maxRound(lessonRows) + 1
  const [round, setRound] = useState(next)
  const [date, setDate] = useState(() => new Date().toLocaleDateString('sv-SE'))
  const [marks, setMarks] = useState({})
  useEffect(() => { setRound(maxRound(lessonRows) + 1); setMarks({}) }, [lesson]) // eslint-disable-line react-hooks/exhaustive-deps

  // その回で出題する問題：1回目は全問、2回目以降は「直前の回までで、最新が×」の問題
  const targets = lessonRows.filter(({ attempts }) => {
    if (round <= 1) return true
    const before = attempts.filter((a) => a.round < round)
    return before.length > 0 && !before[before.length - 1].is_correct
  })
  // すでにその回に登録ずみの結果は、初期値として出す
  const current = (r) => {
    if (r.problem.id in marks) return marks[r.problem.id]
    const saved = r.attempts.find((a) => a.round === round)
    return saved ? saved.is_correct : null
  }
  const set = (id, v) => setMarks((m) => ({ ...m, [id]: v }))
  const marked = targets.filter((r) => current(r) !== null)

  const save = safely(async () => {
    if (marked.length === 0) { notify('○か×を付けた問題がありません'); return }
    const when = new Date(`${date}T12:00:00`).toISOString()
    await saveWorkbookAttempts(round, marked.map((r) => ({ problem_id: r.problem.id, is_correct: current(r) })), when)
    setMarks({})
    await onChanged(`${round}回目の結果を${marked.length}問ぶん登録しました`)
  })
  const clear = safely(async () => {
    const ids = targets.filter((r) => r.attempts.some((a) => a.round === round)).map((r) => r.problem.id)
    if (ids.length === 0) return
    await deleteWorkbookAttempts(round, ids)
    setMarks({})
    await onChanged(`${round}回目の結果を消しました`)
  })

  return (
    <div className="card">
      <div className="filters">
        <label className="f-label" style={{ margin: 0 }}>回</label>
        <select value={round} onChange={(e) => { setRound(Number(e.target.value)); setMarks({}) }}>
          {Array.from({ length: Math.max(next, maxRound(lessonRows) + 1) }, (_, i) => <option key={i} value={i + 1}>{i + 1}回目{i + 1 === next ? '（次）' : ''}</option>)}
        </select>
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        <button className="btn btn-secondary" onClick={() => setMarks(Object.fromEntries(targets.filter((r) => current(r) === null).map((r) => [r.problem.id, true])))}>未入力をすべて○に</button>
        <span className="hint" style={{ margin: 0 }}>{targets.length}問中 {marked.length}問に○×</span>
      </div>
      <div className="table-scroll">
        <table>
          <thead><tr><th>No.</th><th>問題</th><th>答え</th><th>採点</th></tr></thead>
          <tbody>
            {targets.length === 0 && <tr><td colSpan="4" className="empty">この回に出す問題はありません（前の回の×がありません）</td></tr>}
            {targets.map((r) => {
              const v = current(r)
              return (
                <tr key={r.problem.id}>
                  <td>{r.problem.no}</td>
                  <td>{sentence(r.problem, false)}</td>
                  <td style={{ fontSize: 18, fontWeight: 800 }}>{r.problem.answer}</td>
                  <td style={{ whiteSpace: 'nowrap' }}>
                    <button className={`btn ${v === true ? 'btn-primary' : 'btn-secondary'}`} onClick={() => set(r.problem.id, v === true ? null : true)}>○</button>{' '}
                    <button className={`btn ${v === false ? 'btn-primary' : 'btn-secondary'}`} onClick={() => set(r.problem.id, v === false ? null : false)}>×</button>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <div className="modal-actions" style={{ justifyContent: 'flex-start' }}>
        <button className="btn btn-primary" onClick={save}>{round}回目の結果を保存</button>
        <button className="btn btn-secondary" onClick={clear}>この回の結果を消す</button>
      </div>
      <p className="hint">2回目以降は、前の回で×だった問題だけが出ます。同じ回をもう一度保存すると上書きされます。</p>
    </div>
  )
}

// 集計：回ごとの正解・不正解、にがての問題
function StatsPanel({ rows, lessons }) {
  const lessonStats = lessons.map((n) => {
    const list = rows.filter((r) => r.problem.lesson_no === n)
    const rounds = Math.max(maxRound(list), 1)
    const per = Array.from({ length: rounds }, (_, i) => {
      const as = list.map((r) => r.attempts.find((a) => a.round === i + 1)).filter(Boolean)
      return { round: i + 1, total: as.length, ok: as.filter((a) => a.is_correct).length }
    })
    const done = list.filter((r) => r.last && r.last.is_correct).length
    return { n, total: list.length, per, done, remaining: list.filter((r) => r.last && !r.last.is_correct).length }
  })
  const weak = rows.filter((r) => r.last && !r.last.is_correct)

  return (
    <div>
      <div className="card">
        <h2>回ごとの結果</h2>
        <div className="table-scroll">
          <table>
            <thead><tr><th>回</th><th>問題数</th><th>各回の正解／出題</th><th>いま正解ずみ</th><th>まだ×</th></tr></thead>
            <tbody>
              {lessonStats.map((s) => (
                <tr key={s.n}>
                  <td>第{s.n}回</td><td>{s.total}</td>
                  <td>{s.per.map((p) => `${p.round}回目 ${p.ok}／${p.total}`).join('　')}</td>
                  <td>{s.done}（{s.total ? Math.round((s.done / s.total) * 100) : 0}%）</td>
                  <td>{s.remaining}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <div className="card">
        <h2>まだ間違っている問題（{weak.length}問）</h2>
        {weak.length === 0 ? <p className="hint">ありません。</p> : (
          <div className="table-scroll">
            <table>
              <thead><tr><th>回</th><th>No.</th><th>問題</th><th>答え</th><th>×の回数</th></tr></thead>
              <tbody>
                {weak.map((r) => (
                  <tr key={r.problem.id}>
                    <td>{r.problem.lesson_no}</td><td>{r.problem.no}</td>
                    <td>{sentence(r.problem, false)}</td>
                    <td style={{ fontSize: 18, fontWeight: 800 }}>{r.problem.answer}</td>
                    <td>{r.wrong}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}

// 問題を追加：1行に1問。「問題文【書き取りの部分】つづき｜答え」の形で貼りつける
function AddPanel({ workbooks, workbookId, lessons, problems, safely, onChanged, notify, setLesson }) {
  const [targetLesson, setTargetLesson] = useState(String((lessons[lessons.length - 1] || 0) + 1))
  const [text, setText] = useState('')
  const [newBook, setNewBook] = useState('')
  const parsed = text.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => ({ line: l, p: parseProblemLine(l) }))
  const bad = parsed.filter((x) => !x.p)

  const submit = safely(async () => {
    if (!workbookId) { notify('先に問題集を作ってください'); return }
    if (parsed.length === 0 || bad.length > 0) { notify('形式が正しくない行があります'); return }
    const lessonNo = Number(targetLesson)
    if (!Number.isInteger(lessonNo) || lessonNo < 1) { notify('回の番号を入れてください'); return }
    // 回の中の番号は、すでにある最大番号の続きからふる
    const start = problems.filter((p) => p.lesson_no === lessonNo).reduce((m, p) => Math.max(m, p.no), 0)
    await addWorkbookProblems(parsed.map((x, i) => ({ workbook_id: workbookId, lesson_no: lessonNo, no: start + i + 1, ...x.p })))
    setText('')
    setLesson(String(lessonNo))
    await onChanged(`第${lessonNo}回に${parsed.length}問を登録しました`)
  })
  const createBook = safely(async () => {
    if (!newBook.trim()) return
    await addWorkbook(newBook.trim())
    setNewBook('')
    await onChanged('問題集を作りました')
  })

  return (
    <div>
      <div className="card">
        <h2>問題を追加</h2>
        <div className="filters">
          <label className="f-label" style={{ margin: 0 }}>回</label>
          <input type="number" min="1" value={targetLesson} onChange={(e) => setTargetLesson(e.target.value)} style={{ width: 80 }} />
          <span className="hint" style={{ margin: 0 }}>（{workbooks.find((w) => w.id === workbookId)?.name}）</span>
        </div>
        <textarea rows="10" style={{ width: '100%' }} value={text} onChange={(e) => setText(e.target.value)}
          placeholder={'1行に1問。すでにある問題の続きの番号になります\n例：この帽子は昔から被っているので、【アイチャク】がある。｜愛着'} />
        <p className="hint">{parsed.length}行{bad.length > 0 && <b style={{ color: '#d33' }}>　形式が正しくない行：{bad.map((x) => `「${x.line.slice(0, 12)}…」`).join('')}</b>}</p>
        <button className="btn btn-primary" onClick={submit}>登録する</button>
        <p className="hint">新しい回の番号を入れると、1番から作ります。すでにある回なら、その続きに追加します。</p>
      </div>
      <div className="card">
        <h2>問題集を作る</h2>
        <div className="filters">
          <input type="text" placeholder="例：漢字と言葉6年上" value={newBook} onChange={(e) => setNewBook(e.target.value)} />
          <button className="btn btn-secondary" onClick={createBook}>作る</button>
        </div>
      </div>
    </div>
  )
}
