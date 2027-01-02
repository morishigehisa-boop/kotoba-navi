import { useEffect, useMemo, useState } from 'react'
import { LoadingView, ErrorView } from '../../common/Status'
import { useConfirm } from '../useConfirm'
import { useToast } from '../useToast'
import {
  fetchWorkbooks, fetchWorkbookProblems, fetchWorkbookAttempts, summarize,
  updateWorkbookProblem, deleteWorkbookProblem, addWorkbookProblems, addWorkbook, KIND_LABELS, EXPLANATION_SOURCES, SECTION_LABELS, sectionKeysIn,
  saveWorkbookAttempts, deleteWorkbookAttempts, parseProblemLine,
  fetchWorkbookSessions, fetchWorkbookSessionItems, createWorkbookSession, deleteWorkbookSession, saveSessionAttempts, uploadWorkbookImage
} from '../../../lib/workbookApi'
import SessionPreview from './SessionPreview'
import { openPrintWindow, openBlankWindow, openPracticeWindow } from '../../../lib/workbookPrint'
import KanjiMap from '../../common/KanjiMap'
import { fetchMapKanji, fetchProblemKanjiLinks, buildKanjiStatus, linkProblemsToKanji } from '../../../lib/kanjiMap'

const TABS = [
  ['print', '出題・印刷'],
  ['stats', '集計'],
  ['map', '漢字マップ'],
  ['grade', '採点を登録'],
  ['list', '問題・成績一覧'],
  ['add', '問題を追加']
]

const mark = (ok) => (ok === undefined || ok === null ? '―' : ok ? '○' : '×')
const sentence = (p, showAnswer) => (
  <span style={{ whiteSpace: 'pre-wrap' }}>{p.before_text}<b>【{showAnswer ? p.answer : p.target_text}】</b>{p.after_text}
    {(p.images || []).length > 0 && <span style={{ display: 'block' }}>{p.images.map((u) => <img key={u} src={u} alt="" style={{ maxWidth: 240, maxHeight: 120, marginTop: 4, marginRight: 4, border: '1px solid #ddd', borderRadius: 4 }} />)}</span>}
  </span>
)

// リロードしても表示中の状態を保つ（localStorage）
function usePersisted(key, initial) {
  const [v, setV] = useState(() => {
    try { const raw = localStorage.getItem(key); return raw === null ? initial : JSON.parse(raw) } catch { return initial }
  })
  useEffect(() => {
    try { localStorage.setItem(key, JSON.stringify(v)) } catch { /* 保存できなくても動作に影響なし */ }
  }, [key, v])
  return [v, setV]
}

// 紙の問題集の管理：問題・答え・各回の正解／不正解、間違った回数を管理する
export default function WorkbookAdmin({ subject = '漢字' }) {
  const isScience = subject === '理科' // 理科の問題集は社会とは別の画面（中身の作りは社会と同じ）
  const isKanji = subject === '漢字' // 漢字の問題集と社会などの問題集は画面を分ける。漢字マップ・漢字への結びつけは漢字側だけ
  const pk = `workbookAdmin:${subject}:`
  const [savedTab, setTab] = usePersisted(pk + 'tab', 'print')
  const tab = TABS.some(([key]) => key === savedTab) && (isKanji || savedTab !== 'map') ? savedTab : 'print'
  const [data, setData] = useState(null)
  const [loadError, setLoadError] = useState(false)
  const [workbookId, setWorkbookId] = usePersisted(pk + 'workbookId', null)
  const [lesson, setLesson] = usePersisted(pk + 'lesson', '')
  const [confirm, confirmModal] = useConfirm()
  const [notify, toastEl] = useToast()

  async function reload() {
    const [workbooks, problems, attempts, sessions, sessionItems, kanjiItems, links] = await Promise.all([fetchWorkbooks(), fetchWorkbookProblems(), fetchWorkbookAttempts(), fetchWorkbookSessions(), fetchWorkbookSessionItems(), fetchMapKanji(), fetchProblemKanjiLinks()])
    const mine = workbooks.filter((w) => (isKanji ? w.subject === '漢字' : isScience ? w.subject === '理科' : w.subject !== '漢字' && w.subject !== '理科'))
    setData({ workbooks: mine, problems, attempts, sessions, sessionItems, kanjiItems, links })
    setWorkbookId((cur) => (mine.some((w) => w.id === cur) ? cur : mine[0]?.id ?? null))
  }
  function load() {
    setLoadError(false)
    reload().catch((e) => { console.error(e); setLoadError(true) })
  }
  useEffect(load, [])

  async function changed(message, options) {
    await reload()
    if (message) notify(message, 'success', options)
  }
  const safely = (fn) => async (...args) => {
    try { await fn(...args) } catch (e) { console.error(e); notify(`うまくいきませんでした：${e.message}`) }
  }

  const problems = useMemo(() => (data ? data.problems.filter((p) => p.workbook_id === workbookId) : []), [data, workbookId])
  const lessons = useMemo(() => [...new Set(problems.map((p) => p.lesson_no))].sort((a, b) => a - b), [problems])
  const rows = useMemo(() => (data ? summarize(problems, data.attempts) : []), [data, problems])

  // 回が変わったとき・開いた直後は、いちばん新しい回を選ぶ
  useEffect(() => {
    if (lessons.length && lesson !== 'all' && !lessons.includes(Number(lesson))) setLesson(String(lessons[lessons.length - 1]))
  }, [lessons]) // eslint-disable-line react-hooks/exhaustive-deps

  if (loadError) return <ErrorView onRetry={load} />
  if (!data) return <LoadingView />

  const sectionKeys = sectionKeysIn(problems)
  const shared = { isKanji, hasSection: !isKanji && !isScience, sectionKeys, subject, workbooks: data.workbooks, workbookId, lesson: lesson === 'all' ? 'all' : Number(lesson), lessons, rows, problems, onChanged: changed, safely, confirm, notify, goTab: setTab }
  const lessonRows = lesson === 'all' ? rows : rows.filter((r) => r.problem.lesson_no === Number(lesson))

  return (
    <>
      <p className="lead">紙の問題集の問題・答え・採点結果（何回目で正解したか、何回間違えたか）を管理します</p>
      <div className="filters">
        <select style={{ minWidth: "16em", maxWidth: "100%" }} value={workbookId ?? ''} onChange={(e) => { setWorkbookId(Number(e.target.value)); setLesson('') }}>
          {data.workbooks.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
        </select>
        <select value={lesson} onChange={(e) => setLesson(e.target.value)}>
          <option value="all">すべての回</option>
          {lessons.map((n) => <option key={n} value={n}>第{n}回</option>)}
        </select>
      </div>
      <div className="tabs">
        {TABS.filter(([key]) => isKanji || key !== 'map').map(([key, label]) => (
          <button key={key} className={`tab ${tab === key ? 'active' : ''}`} onClick={() => setTab(key)}>{label}</button>
        ))}
      </div>
      {tab === 'list' && <ListPanel {...shared} lessonRows={lessonRows} />}
      {tab === 'print' && <PrintPanel {...shared} sessions={data.sessions} sessionItems={data.sessionItems} allRows={rows} />}
      {tab === 'grade' && <GradePanel {...shared} lessonRows={lessonRows} />}
      {tab === 'map' && <MapPanel kanjiItems={data.kanjiItems} links={data.links} problems={data.problems} attempts={data.attempts} />}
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
function ListPanel({ isKanji, hasSection, sectionKeys, lessonRows, safely, onChanged, confirm, notify }) {
  const [filter, setFilter] = usePersisted('workbookAdmin:list:filter', 'all')
  const [kindFilter, setKindFilter] = usePersisted('workbookAdmin:list:kind', 'all')
  const [sectionFilter, setSectionFilter] = usePersisted('workbookAdmin:list:section', 'all')
  // 問題集を切りかえたとき、その問題集にない区分が選ばれたままにならないようにする
  useEffect(() => { if (sectionFilter !== 'all' && !sectionKeys.includes(sectionFilter)) setSectionFilter('all') }, [sectionKeys.join(), sectionFilter]) // eslint-disable-line react-hooks/exhaustive-deps
  const [search, setSearch] = useState('')
  const [showAnswer, setShowAnswer] = useState(true)
  const [editing, setEditing] = useState(null)
  const rounds = Math.max(maxRound(lessonRows), 1)

  const shown = lessonRows.filter(({ problem: p, last, wrong, graduated, attempts }) => {
    if (kindFilter !== 'all' && (p.kind || 'term') !== kindFilter) return false
    if (sectionFilter !== 'all' && (p.section || '') !== sectionFilter) return false
    if (filter === 'lastWrong' && !(last && !last.is_correct)) return false
    if (filter === 'everWrong' && wrong === 0) return false
    if (filter === 'multiWrong' && wrong < 2) return false
    if (filter === 'notGraduated' && (graduated || attempts.length === 0)) return false
    if (filter === 'graduated' && !graduated) return false
    if (filter === 'mastered' && !(last && last.is_correct)) return false
    if (!search) return true
    return [p.before_text, p.target_text, p.after_text, p.answer].some((v) => String(v).includes(search))
  })

  return (
    <div className="card">
      <div className="filters">
        <select value={filter} onChange={(e) => setFilter(e.target.value)}>
          <option value="all">すべて</option>
          <option value="lastWrong">最新が×</option>
          <option value="everWrong">1回でも間違えた</option>
          <option value="multiWrong">2回以上間違えた</option>
          <option value="notGraduated">まだ卒業していない（連続○が3回未満）</option>
          <option value="graduated">卒業ずみ（連続○が3回以上）</option>
          <option value="mastered">最新が○</option>
        </select>
        {hasSection && (
          <select value={sectionFilter} onChange={(e) => setSectionFilter(e.target.value)}>
            <option value="all">すべての区分</option>
            {sectionKeys.map((k) => <option key={k} value={k}>{SECTION_LABELS[k]}</option>)}
          </select>
        )}
        {hasSection && (
          <select value={kindFilter} onChange={(e) => setKindFilter(e.target.value)}>
            <option value="all">すべての種類</option>
            {Object.entries(KIND_LABELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
        )}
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
              <th>回</th><th>No.</th>{hasSection && <th>区分</th>}{hasSection && <th>種類</th>}<th>問題</th><th>答え</th>
              {Array.from({ length: rounds }, (_, i) => <th key={i} style={{ fontSize: 14 }}>{i + 1}回目</th>)}
              <th style={{ fontSize: 14 }}>○</th><th style={{ fontSize: 14 }}>×</th><th style={{ fontSize: 14 }}>連続○</th><th></th>
            </tr>
          </thead>
          <tbody>
            {shown.length === 0 && <tr><td colSpan={10 + rounds} className="empty">🔍 該当する問題がありません</td></tr>}
            {shown.map(({ problem: p, attempts, correct, wrong, streak, graduated }) => (
              <tr key={p.id}>
                <td>{p.lesson_no}</td>
                <td>{p.no}</td>
                {hasSection && <td style={{ fontSize: 12 }}>{SECTION_LABELS[p.section] || '―'}</td>}
                {hasSection && <td><span className={`kind-badge kind-${p.kind || 'term'}`}>{KIND_LABELS[p.kind || 'term']}</span></td>}
                <td>
                  {sentence(p, false)}
                  {showAnswer && p.explanation && (
                    <div className="hint" style={{ margin: '6px 0 0', whiteSpace: 'pre-wrap' }}>
                      💡 {p.explanation_source === 'ai' && <b style={{ color: '#c2410c' }}>[AIが補った説明] </b>}{p.explanation}
                    </div>
                  )}
                </td>
                <td style={{ fontSize: 18, fontWeight: 800 }}>{showAnswer ? p.answer : '？'}</td>
                {Array.from({ length: rounds }, (_, i) => {
                  const a = attempts.find((x) => x.round === i + 1)
                  return <td key={i} style={{ color: a && !a.is_correct ? '#d33' : undefined, fontWeight: 700, fontSize: 15 }}>{mark(a?.is_correct)}</td>
                })}
                <td style={{ fontSize: 15, fontWeight: 700 }}>{correct}</td>
                <td style={{ color: wrong ? '#d33' : undefined, fontWeight: wrong ? 800 : 700, fontSize: 15 }}>{wrong}</td>
                <td style={{ fontSize: 15, fontWeight: 700 }}>{streak}{graduated ? ' 🎓' : ''}</td>
                <td><button className="btn btn-secondary" onClick={() => setEditing(p)}>直す</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="hint">○・×は「その問題の正解・不正解の合計回数」です。「最新が×」は、いちばん新しい回の結果が×の問題です。連続○が3回になると卒業（🎓）です。回を「すべての回」にすると、回をまたいで抽出できます。</p>
      {editing && (
        <EditModal
          problem={editing}
          isKanji={isKanji}
          hasSection={hasSection}
          onClose={() => setEditing(null)}
          onSave={safely(async (patch) => {
            await updateWorkbookProblem(editing.id, patch)
            if (isKanji && patch.answer !== editing.answer) await linkProblemsToKanji([{ id: editing.id, answer: patch.answer }])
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

function EditModal({ problem, isKanji, hasSection, onClose, onSave, onDelete, notify }) {
  const [form, setForm] = useState({
    before_text: problem.before_text, target_text: problem.target_text, after_text: problem.after_text, answer: problem.answer, note: problem.note || '',
    section: problem.section || '', kind: problem.kind || 'term', explanation: problem.explanation || '', explanation_source: problem.explanation_source || '', images: problem.images || []
  })
  const [uploading, setUploading] = useState(false)
  async function addImages(files) {
    setUploading(true)
    try {
      const urls = []
      for (const f of Array.from(files)) urls.push(await uploadWorkbookImage(f))
      setForm((fm) => ({ ...fm, images: [...fm.images, ...urls] }))
    } catch (e) {
      console.error(e)
      notify('画像をアップロードできませんでした')
    } finally {
      setUploading(false)
    }
  }
  const onPaste = (e) => {
    const files = Array.from(e.clipboardData?.files || []).filter((f) => f.type.startsWith('image/'))
    if (files.length) { e.preventDefault(); addImages(files) }
  }
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }))
  function submit() {
    if (!form.target_text.trim() || !form.answer.trim()) { notify('書き取りにする部分と答えを入れてください'); return }
    const explanation = form.explanation.trim()
    onSave({ ...form, target_text: form.target_text.trim(), answer: form.answer.trim(), explanation, explanation_source: explanation ? (form.explanation_source || 'paper') : '' })
  }
  const field = (label, key, multi = false) => (
    <div style={{ marginBottom: 10 }}>
      <label className="f-label">{label}</label>
      {multi
        ? <textarea rows="4" value={form[key]} onChange={set(key)} style={{ width: '100%', minHeight: 70, fontFamily: 'inherit', fontSize: 14 }} />
        : <input type="text" value={form[key]} onChange={set(key)} style={{ width: '100%' }} />}
    </div>
  )
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" style={{ maxWidth: 520 }} onClick={(e) => e.stopPropagation()}>
        <h2>{problem.lesson_no}回 {problem.no}番を直す</h2>
        {field('問題文：前（選択肢は1行ずつ改行）', 'before_text', !isKanji)}
        {field('書き取りにする部分（カタカナ・ひらがな）', 'target_text')}
        {field('問題文：後', 'after_text', false)}
        {field('答え（漢字）', 'answer')}
        {field('メモ', 'note')}
        <div style={{ marginBottom: 10 }} onPaste={onPaste}>
          <label className="f-label">図・写真・資料の画像（問題の一部として表示・印刷されます。貼り付け(Ctrl+V)もできます）</label>
          {form.images.map((u, i) => (
            <div key={u} style={{ marginBottom: 6 }}>
              <img src={u} alt="" style={{ maxWidth: '100%', maxHeight: 220, border: '1px solid #ddd', borderRadius: 6 }} />
              <button className="btn btn-secondary" type="button" style={{ marginLeft: 8 }} onClick={() => setForm((fm) => ({ ...fm, images: fm.images.filter((_, j) => j !== i) }))}>外す</button>
            </div>
          ))}
          <input type="file" accept="image/*" multiple disabled={uploading} onChange={(e) => { if (e.target.files.length) addImages(e.target.files); e.target.value = '' }} />
          {uploading && <span className="hint"> アップロード中…</span>}
        </div>
        {hasSection && (
          <>
            <div style={{ marginBottom: 10 }}>
              <label className="f-label">区分（出題・集計の絞り込みに使います）</label>
              <select value={form.section} onChange={set('section')} style={{ width: '100%' }}>
                <option value="">区分なし</option>
                {Object.entries(SECTION_LABELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
              </select>
            </div>
            <div style={{ marginBottom: 10 }}>
              <label className="f-label">問題の種類（記述は練習用プリントに入りません）</label>
              <select value={form.kind} onChange={set('kind')} style={{ width: '100%' }}>
                {Object.entries(KIND_LABELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
              </select>
            </div>
            <div style={{ marginBottom: 10 }}>
              <label className="f-label">解説（答えを見たあとに子どもアプリで表示されます）</label>
              <textarea rows="4" value={form.explanation} onChange={set('explanation')} style={{ width: '100%', minHeight: 70, fontFamily: 'inherit', fontSize: 14 }} />
              <select value={form.explanation_source || 'paper'} onChange={set('explanation_source')} style={{ width: '100%', marginTop: 4 }}>
                {Object.entries(EXPLANATION_SOURCES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
              </select>
            </div>
          </>
        )}
        <div className="card" style={{ background: '#FAF9F5', marginTop: 8 }}>
          <div className="hint" style={{ margin: 0, whiteSpace: 'pre-wrap' }}>{form.before_text}<b>【{form.target_text}】</b>{form.after_text} → <b>{form.answer}</b></div>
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

// 採点を保存したあと、今回×だった問題だけの問題集（出題）を作って印刷する
function WrongSetModal({ workbookId, wrong, label, onClose, safely, onChanged }) {
  const title = `${label} ×の問題 ${wrong.length}問`
  const make = safely(async () => {
    const win = openBlankWindow() // ポップアップとして止められないよう、保存の前に窓を開けておく
    try {
      await createWorkbookSession({
        workbookId, title, kind: 'review', conditions: { condition: 'thisTimeWrong', source: label },
        problemIds: wrong.map((p) => p.id)
      })
    } catch (e) {
      if (win) win.close()
      throw e
    }
    onClose()
    await onChanged(`×の問題集を作りました（${wrong.length}問）`)
    openPrintWindow(wrong, { title }, win)
  })
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" style={{ maxWidth: 420 }} onClick={(e) => e.stopPropagation()}>
        <h2>×の問題集を作りますか？</h2>
        <p>今回×だった問題が {wrong.length}問 あります。この{wrong.length}問だけの問題集を作って印刷できます（「出題・印刷」にも残ります）。</p>
        <div className="modal-actions">
          <button className="btn btn-secondary" onClick={onClose}>作らない</button>
          <button className="btn btn-primary" onClick={make}>×の問題集を作って印刷</button>
        </div>
      </div>
    </div>
  )
}

// 採点を登録：回を選んで、問題ごとに○×を付けて保存する。2回目以降は、前の回で×だった問題だけを出す
function GradePanel({ workbookId, lessonRows, lesson, safely, onChanged, notify }) {
  if (lesson === 'all') return <div className="card"><p className="hint">採点の登録は、上で回を選んでから行ってください。</p></div>
  const next = maxRound(lessonRows) + 1
  const [round, setRound] = useState(next)
  const [date, setDate] = useState(() => new Date().toLocaleDateString('sv-SE'))
  const [marks, setMarks] = useState({})
  const [wrongSet, setWrongSet] = useState(null)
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
    const wrong = marked.filter((r) => current(r) === false).map((r) => r.problem)
    setMarks({})
    await onChanged(`${round}回目の結果を${marked.length}問ぶん登録しました`)
    if (wrong.length > 0) setWrongSet({ wrong, label: `第${lesson}回 ${round}回目` })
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
        <button className="btn btn-secondary" onClick={() => setMarks((m) => ({ ...m, ...Object.fromEntries(targets.filter((r) => current(r) === null).map((r) => [r.problem.id, true])) }))}>未入力をすべて○に</button>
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
      {wrongSet && <WrongSetModal workbookId={workbookId} {...wrongSet} onClose={() => setWrongSet(null)} safely={safely} onChanged={onChanged} />}
    </div>
  )
}

// 集計：進捗を横棒で見せる（卒業／正解ずみ／まだ×／未着手）
const PROG = [
  ['grad', '卒業（連続○）', '#2e9e5b'],
  ['ok', '最新○', '#9bd8b2'],
  ['ng', '最新×', '#e5534b'],
  ['none', 'まだ解いていない', '#dfe3e8']
]
function statusCounts(list) {
  const c = { grad: 0, ok: 0, ng: 0, none: 0 }
  list.forEach((r) => {
    if (!r.last) c.none++
    else if (!r.last.is_correct) c.ng++
    else if (r.graduated) c.grad++
    else c.ok++
  })
  return c
}
function StackBar({ counts, total, height = 14 }) {
  return (
    <div style={{ display: 'flex', height, borderRadius: height / 2, overflow: 'hidden', background: '#dfe3e8', minWidth: 120 }}
      role="img" aria-label={PROG.map(([k, l]) => `${l}${counts[k]}問`).join('、')}>
      {PROG.map(([k, l, color]) => counts[k] > 0 && (
        <div key={k} title={`${l} ${counts[k]}問`} style={{ width: `${(counts[k] / (total || 1)) * 100}%`, background: color }} />
      ))}
    </div>
  )
}
function MiniBar({ ok, total }) {
  const pct = total ? Math.round((ok / total) * 100) : 0
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12 }}>
      <span style={{ width: 44 }}>{pct}%</span>
      <div style={{ flex: 1, height: 8, background: '#fde2e0', borderRadius: 4, overflow: 'hidden', minWidth: 60 }}>
        <div style={{ width: `${pct}%`, height: '100%', background: '#2e9e5b' }} />
      </div>
      <span style={{ color: '#667', width: 48 }}>{ok}／{total}</span>
    </div>
  )
}
function Legend() {
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 14px', fontSize: 12, margin: '6px 0 10px' }}>
      {PROG.map(([k, l, color]) => (
        <span key={k}><span style={{ display: 'inline-block', width: 10, height: 10, borderRadius: 2, background: color, marginRight: 4 }} />{l}</span>
      ))}
    </div>
  )
}

function StatsPanel({ rows: allRows, lessons, isKanji, hasSection, sectionKeys: availSections }) {
  const [sec, setSec] = useState('all') // 区分（社会など）：all／summary／basic／practice／advanced
  useEffect(() => { if (sec !== 'all' && !availSections.includes(sec)) setSec('all') }, [availSections.join(), sec]) // eslint-disable-line react-hooks/exhaustive-deps
  const rows = sec === 'all' ? allRows : allRows.filter((r) => (r.problem.section || '') === sec)
  // 区分ごとの内訳（絞り込みに関係なく、全体を並べて比べる）
  const sectionKeys = !hasSection ? [] : [...Object.keys(SECTION_LABELS), ...(allRows.some((r) => !r.problem.section) ? [''] : [])].filter((k) => allRows.some((r) => (r.problem.section || '') === k))
  const sectionStats = sectionKeys.map((k) => {
    const list = allRows.filter((r) => (r.problem.section || '') === k)
    const rounds = Math.max(maxRound(list), 1)
    const per = Array.from({ length: rounds }, (_, i) => {
      const as = list.map((r) => r.attempts.find((a) => a.round === i + 1)).filter(Boolean)
      return { round: i + 1, total: as.length, ok: as.filter((a) => a.is_correct).length }
    })
    return { k, label: SECTION_LABELS[k] || '区分なし', total: list.length, per, counts: statusCounts(list) }
  })
  const lessonStats = lessons.map((n) => {
    const list = rows.filter((r) => r.problem.lesson_no === n)
    const rounds = Math.max(maxRound(list), 1)
    const per = Array.from({ length: rounds }, (_, i) => {
      const as = list.map((r) => r.attempts.find((a) => a.round === i + 1)).filter(Boolean)
      return { round: i + 1, total: as.length, ok: as.filter((a) => a.is_correct).length }
    })
    return { n, total: list.length, per, counts: statusCounts(list) }
  })
  const all = statusCounts(rows)
  const weak = rows.filter((r) => r.last && !r.last.is_correct)
  const pct = (n) => (rows.length ? Math.round((n / rows.length) * 100) : 0)

  return (
    <div>
      {hasSection && (
        <div className="filters">
          <select value={sec} onChange={(e) => setSec(e.target.value)}>
            <option value="all">すべての区分</option>
            {availSections.map((k) => <option key={k} value={k}>{SECTION_LABELS[k]}</option>)}
          </select>
          <span className="hint" style={{ margin: 0 }}>下の「全体の進み具合」「回ごとの結果」「まだ間違っている問題」が、選んだ区分だけの集計になります</span>
        </div>
      )}
      {sectionStats.length > 1 && (
        <div className="card">
          <h2>区分ごとの結果</h2>
          <Legend />
          <div className="table-scroll">
            <table>
              <thead><tr><th>区分</th><th>問題数</th><th style={{ minWidth: 180 }}>進み具合</th><th>各回の正解率</th><th>まだ×</th></tr></thead>
              <tbody>
                {sectionStats.map((s) => (
                  <tr key={s.k}>
                    <td>{s.label}</td><td>{s.total}</td>
                    <td>
                      <StackBar counts={s.counts} total={s.total} />
                      <div style={{ fontSize: 12, color: '#667', marginTop: 2 }}>卒業 {s.counts.grad}／{s.total}（{s.total ? Math.round((s.counts.grad / s.total) * 100) : 0}%）</div>
                    </td>
                    <td>
                      {s.per.map((p) => (
                        <div key={p.round} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <span style={{ fontSize: 12, width: 42 }}>{p.round}回目</span>
                          <div style={{ flex: 1 }}><MiniBar ok={p.ok} total={p.total} /></div>
                        </div>
                      ))}
                    </td>
                    <td>{s.counts.ng}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
      <div className="card">
        <h2>全体の進み具合</h2>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 32, fontWeight: 800, color: '#2e9e5b' }}>{pct(all.grad)}%</span>
          <span className="hint" style={{ margin: 0 }}>卒業 {all.grad}問 ／ 全{rows.length}問（解いた問題：{rows.length - all.none}問、まだ×：{all.ng}問）</span>
        </div>
        <StackBar counts={all} total={rows.length} height={20} />
        <Legend />
      </div>
      <div className="card">
        <h2>回ごとの結果</h2>
        <Legend />
        <div className="table-scroll">
          <table>
            <thead><tr><th>回</th><th>問題数</th><th style={{ minWidth: 180 }}>進み具合</th><th>各回の正解率</th><th>まだ×</th></tr></thead>
            <tbody>
              {lessonStats.map((s) => (
                <tr key={s.n}>
                  <td>第{s.n}回</td><td>{s.total}</td>
                  <td>
                    <StackBar counts={s.counts} total={s.total} />
                    <div style={{ fontSize: 12, color: '#667', marginTop: 2 }}>卒業 {s.counts.grad}／{s.total}（{s.total ? Math.round((s.counts.grad / s.total) * 100) : 0}%）</div>
                  </td>
                  <td>
                    {s.per.map((p) => (
                      <div key={p.round} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <span style={{ fontSize: 12, width: 42 }}>{p.round}回目</span>
                        <div style={{ flex: 1 }}><MiniBar ok={p.ok} total={p.total} /></div>
                      </div>
                    ))}
                  </td>
                  <td>{s.counts.ng}</td>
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
              <thead><tr><th>回</th><th>No.</th>{hasSection && <th>区分</th>}<th>問題</th><th>答え</th><th>×の回数</th></tr></thead>
              <tbody>
                {weak.map((r) => (
                  <tr key={r.problem.id}>
                    <td>{r.problem.lesson_no}</td><td>{r.problem.no}</td>
                    {hasSection && <td style={{ fontSize: 12 }}>{SECTION_LABELS[r.problem.section] || '―'}</td>}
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
function AddPanel({ isKanji, hasSection, subject, workbooks, workbookId, lessons, problems, safely, onChanged, notify, setLesson, goTab }) {
  const [targetLesson, setTargetLesson] = useState(String((lessons[lessons.length - 1] || 0) + 1))
  const [text, setText] = useState('')
  const [newBook, setNewBook] = useState('')
  const [addSection, setAddSection] = useState('') // 登録する問題の区分・種類（社会など。漢字では使わない）
  const [addKind, setAddKind] = useState('term')
  const parsed = text.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => ({ line: l, p: parseProblemLine(l) }))
  const bad = parsed.filter((x) => !x.p)

  const submit = safely(async () => {
    if (!workbookId) { notify('先に問題集を作ってください'); return }
    if (parsed.length === 0 || bad.length > 0) { notify('形式が正しくない行があります'); return }
    const lessonNo = Number(targetLesson)
    if (!Number.isInteger(lessonNo) || lessonNo < 1) { notify('回の番号を入れてください'); return }
    // 回の中の番号は、すでにある最大番号の続きからふる
    const start = problems.filter((p) => p.lesson_no === lessonNo).reduce((m, p) => Math.max(m, p.no), 0)
    const added = await addWorkbookProblems(parsed.map((x, i) => ({ workbook_id: workbookId, lesson_no: lessonNo, no: start + i + 1, ...x.p, ...(hasSection ? { section: addSection, kind: addKind } : {}) })))
    if (isKanji) await linkProblemsToKanji(added) // 答えの漢字を、小4〜6の漢字へ自動で結びつける（漢字の問題集だけ）
    setText('')
    setLesson(String(lessonNo))
    await onChanged(`第${lessonNo}回に${parsed.length}問を登録しました`, { action: { label: '一覧で確かめる', onClick: () => goTab('list') } })
  })
  const createBook = safely(async () => {
    if (!newBook.trim()) return
    await addWorkbook(newBook.trim(), subject)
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
        {hasSection && (
          <div className="filters">
            <label className="f-label" style={{ margin: 0 }}>区分</label>
            <select value={addSection} onChange={(e) => setAddSection(e.target.value)}>
              <option value="">区分なし</option>
              {Object.entries(SECTION_LABELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
            <label className="f-label" style={{ margin: 0 }}>種類</label>
            <select value={addKind} onChange={(e) => setAddKind(e.target.value)}>
              {Object.entries(KIND_LABELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
            <span className="hint" style={{ margin: 0 }}>下の行すべてに付きます（あとから「直す」で1問ずつ変えられます）</span>
          </div>
        )}
        <textarea rows="10" style={{ width: '100%' }} value={text} onChange={(e) => setText(e.target.value)}
          placeholder={isKanji ? '1行に1問。すでにある問題の続きの番号になります\n例：この帽子は昔から被っているので、【アイチャク】がある。｜愛着' : '1行に1問。空欄の部分を【 】で囲み、最後に｜と答え\n例：1956年に調印され、日本とソ連の国交が回復した宣言は【＿＿＿＿】である。｜日ソ共同宣言'} />
        <p className="hint">{parsed.length}行{bad.length > 0 && <b style={{ color: '#d33' }}>　形式が正しくない行：{bad.map((x) => `「${x.line.slice(0, 12)}…」`).join('')}</b>}</p>
        <button className="btn btn-primary" onClick={submit}>登録する</button>
        <p className="hint">{isKanji ? '答えの漢字は、小4・5・6年の漢字へ自動で結びつきます（漢字マップの色が変わります）。' : ''}新しい回の番号を入れると、1番から作ります。すでにある回なら、その続きに追加します。</p>
      </div>
      <div className="card">
        <h2>問題集を作る</h2>
        <div className="filters">
          <input type="text" placeholder={isKanji ? '例：漢字と言葉6年上' : subject === '理科' ? '例：理科の基本事項' : '例：社会6年(仮)'} value={newBook} onChange={(e) => setNewBook(e.target.value)} />
          <button className="btn btn-secondary" onClick={createBook}>作る</button>
        </div>
      </div>
    </div>
  )
}

// 出題・印刷：条件で問題を抽出 → 出題を作って縦書きプリントを印刷 → その出題の採点を登録
const CONDITIONS = [
  ['all', 'すべての問題'],
  ['unsolved', 'まだ解いていない（採点が1回もない）'],
  ['lastWrong', '最新が×'],
  ['multiWrong', '2回以上間違えた'],
  ['everWrong', '1回でも間違えた'],
  ['notGraduated', 'まだ卒業していない（連続○が3回未満・解いたことがある）']
]
function matches(cond, r) {
  if (cond === 'all') return true
  if (cond === 'unsolved') return r.attempts.length === 0
  if (cond === 'lastWrong') return !!(r.last && !r.last.is_correct)
  if (cond === 'multiWrong') return r.wrong >= 2
  if (cond === 'everWrong') return r.wrong >= 1
  if (cond === 'notGraduated') return r.attempts.length > 0 && !r.graduated
  return true
}

// 今週の復習セット：最新が×の問題と、卒業してから時間がたった問題を混ぜる（設定は端末に保存）
const REVIEW_KEY = 'workbookReviewSet'
const REVIEW_DEFAULT = { total: 20, wrong: 14, days: 14 }
const loadReviewSettings = () => {
  try { return { ...REVIEW_DEFAULT, ...JSON.parse(localStorage.getItem(REVIEW_KEY) || '{}') } } catch { return REVIEW_DEFAULT }
}
const shuffled = (list) => {
  const a = [...list]
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] }
  return a
}
// 戻り値：選んだ問題、内訳
function buildReviewSet(rows, { total, wrong, days }) {
  const now = Date.now()
  const wrongRows = shuffled(rows.filter((r) => r.last && !r.last.is_correct))
  // 卒業ずみで、最後に解いてから days 日以上たったもの（古い順に優先）
  const oldGrad = rows
    .filter((r) => r.graduated && r.last && (now - new Date(r.last.attempted_at).getTime()) / 86400000 >= days)
    .sort((a, b) => new Date(a.last.attempted_at) - new Date(b.last.attempted_at))
  const gradPool = shuffled(oldGrad.slice(0, Math.max(oldGrad.length, 0)))
  const takeWrong = wrongRows.slice(0, Math.min(wrong, total))
  const takeGrad = gradPool.slice(0, Math.max(total - takeWrong.length, 0))
  let picked = [...takeWrong, ...takeGrad]
  // 足りないときは、残りの×、次に「まだ卒業していない（最新が○）」で埋める
  if (picked.length < total) {
    const used = new Set(picked.map((r) => r.problem.id))
    const rest = [...wrongRows.filter((r) => !used.has(r.problem.id)),
      ...shuffled(rows.filter((r) => r.attempts.length > 0 && !r.graduated && !used.has(r.problem.id) && !(r.last && !r.last.is_correct)))]
    picked = [...picked, ...rest.slice(0, total - picked.length)]
  }
  // ×も卒業ずみもまだ一つもない（採点前の問題集）ときだけ、まだ解いていない問題から出す
  if (picked.length === 0) picked = shuffled(rows.filter((r) => r.attempts.length === 0)).slice(0, total)
  return {
    list: shuffled(picked),
    wrongCount: picked.filter((r) => r.last && !r.last.is_correct).length,
    gradCount: picked.filter((r) => r.graduated).length
  }
}

// 選んだ回の表示名：空＝すべて、連続する回は「第1〜3回」のようにまとめる
function lessonLabelOf(sel) {
  if (sel.length === 0) return 'すべての回'
  const a = [...sel].sort((x, y) => x - y)
  const parts = []
  for (let i = 0; i < a.length;) {
    let j = i
    while (j + 1 < a.length && a[j + 1] === a[j] + 1) j++
    parts.push(j - i >= 2 ? `${a[i]}〜${a[j]}` : a.slice(i, j + 1).join('・'))
    i = j + 1
  }
  return `第${parts.join('・')}回`
}

// 「01〜15, 21-35, 40」のような問題番号の指定を、[[1,15],[21,35],[40,40]] にする（全角数字・〜～~-－ー・、，空白に対応）。読めない部分があれば bad に入れる
function parseNoRanges(text) {
  const t = String(text || '').replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0)).trim()
  const ranges = []
  const bad = []
  if (!t) return { ranges, bad }
  t.split(/[,、，\s]+/).filter(Boolean).forEach((part) => {
    const m = part.match(/^(\d+)(?:[〜～~\-－ー−–]+(\d+))?$/)
    if (!m) { bad.push(part); return }
    const a = Number(m[1]); const b = m[2] ? Number(m[2]) : a
    ranges.push([Math.min(a, b), Math.max(a, b)])
  })
  return { ranges, bad }
}

function PrintPanel({ isKanji, hasSection, sectionKeys, workbookId, workbooks, lessons, allRows, sessions, sessionItems, safely, onChanged, confirm, notify }) {
  const [cond, setCond] = useState('lastWrong')
  const [lessonSel, setLessonSel] = useState([]) // 選んだ回の配列（空＝すべての回）
  const [sectionSel, setSectionSel] = useState('all') // 区分（社会など）：all／summary／basic／practice／advanced
  useEffect(() => { if (sectionSel !== 'all' && !sectionKeys.includes(sectionSel)) setSectionSel('all') }, [sectionKeys.join(), sectionSel]) // eslint-disable-line react-hooks/exhaustive-deps
  const [noText, setNoText] = useState('') // 問題番号の範囲（例：01〜15, 21〜35）。選んだ回ごとの番号。空＝すべて
  const [limit, setLimit] = useState('')
  const [shuffle, setShuffle] = useState(false)
  const [rv, setRv] = useState(loadReviewSettings)
  const setRvKey = (k, v) => setRv((o) => { const n = { ...o, [k]: v }; localStorage.setItem(REVIEW_KEY, JSON.stringify(n)); return n })
  const [grading, setGrading] = useState(null)
  const [wrongSet, setWrongSet] = useState(null)
  const [preview, setPreview] = useState(null) // 子どもの画面プレビュー：{ problems, title }
  const noParsed = useMemo(() => parseNoRanges(noText), [noText])
  const inNo = (n) => noParsed.ranges.length === 0 || noParsed.ranges.some(([a, b]) => n >= a && n <= b)
  const candidates = allRows.filter((r) => (lessonSel.length === 0 || lessonSel.includes(r.problem.lesson_no)) && inNo(r.problem.no) && (sectionSel === 'all' || (r.problem.section || '') === sectionSel) && matches(cond, r))
  const picked = limit ? candidates.slice(0, Number(limit)) : candidates
  const rowById = useMemo(() => new Map(allRows.map((r) => [r.problem.id, r])), [allRows])
  const mine = sessions.filter((s) => s.workbook_id === workbookId)
  const itemsOf = (sid) => sessionItems.filter((i) => i.session_id === sid).sort((a, b) => a.position - b.position)

  // 各ページのヘッダ：問題集名・出題日・内容（出題中の問題集の一覧と同じ）
  const wbName = workbooks.find((w) => w.id === workbookId)?.name || ''
  const headerOf = (title, date) => `${wbName} ・ ${new Date(date || Date.now()).toLocaleDateString('ja-JP', { month: 'numeric', day: 'numeric' })} ・ ${title}`
  const printSession = (sid, title, part = 'all') => {
    const probs = itemsOf(sid).map((i) => rowById.get(i.problem_id)?.problem).filter(Boolean)
    const s = mine.find((x) => x.id === sid)
    openPrintWindow(probs, { title, part, header: headerOf(title, s?.created_at) })
  }

  // 出題中の問題集から練習用プリントを印刷（出題に入っている問題を、その順番で）
  const practiceSession = (sid, title) => {
    const probs = itemsOf(sid).map((i) => rowById.get(i.problem_id)?.problem).filter(Boolean)
    openPracticeWindow(probs, { title: `練習用プリント ${title}`, header: headerOf(`練習用 ${title}`, mine.find((x) => x.id === sid)?.created_at) })
  }

  // 出題を作る前に、子どもの画面でどう見えるかを確認する（保存しない）
  const openPreview = () => {
    if (picked.length === 0) { notify('該当する問題がありません'); return }
    const lessonLabel = lessonLabelOf(lessonSel) + (noText.trim() ? ` No.${noText.trim()}` : '') + (sectionSel === 'all' ? '' : ` ${SECTION_LABELS[sectionSel]}`)
    const condLabel = CONDITIONS.find(([k]) => k === cond)[1].split('（')[0]
    setPreview({ problems: picked.map((r) => r.problem), title: `${lessonLabel} ${condLabel} ${picked.length}問${shuffle ? '（ランダム）' : ''}` })
  }

  const make = (part) => safely(async () => {
    if (picked.length === 0) { notify('該当する問題がありません'); return }
    // ランダムのときは、該当する問題全体からランダムに選んで並べる（最大問題数があれば、その数だけ抜き出す）
    let list = picked
    if (shuffle) {
      const a = [...candidates]
      for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] }
      list = limit ? a.slice(0, Number(limit)) : a
    }
    const win = openBlankWindow() // ポップアップとして止められないよう、保存の前に窓を開けておく
    const lessonLabel = lessonLabelOf(lessonSel) + (noText.trim() ? ` No.${noText.trim()}` : '') + (sectionSel === 'all' ? '' : ` ${SECTION_LABELS[sectionSel]}`)
    const condLabel = CONDITIONS.find(([k]) => k === cond)[1].split('（')[0]
    const title = `${lessonLabel} ${condLabel} ${list.length}問${shuffle ? '（ランダム）' : ''}`
    try {
      await createWorkbookSession({
        workbookId, title, kind: 'review', conditions: { condition: cond, lesson: lessonSel.length === 0 ? 'all' : lessonSel, numbers: noText.trim() || undefined, section: sectionSel === 'all' ? undefined : sectionSel, limit: limit || null, shuffle },
        problemIds: list.map((r) => r.problem.id)
      })
    } catch (e) {
      if (win) win.close()
      throw e
    }
    await onChanged(`出題を作りました（${list.length}問）`)
    openPrintWindow(list.map((r) => r.problem), { title, part, header: headerOf(title) }, win)
  })

  // 練習用プリント：出題とは別に、同じ対象の問題を「答え入りの文＋6回書く箱」で印刷する（出題の記録・採点はなし）
  const practice = safely(async () => {
    if (picked.length === 0) { notify('該当する問題がありません'); return }
    let list = picked
    if (shuffle) {
      const a = shuffled(candidates)
      list = limit ? a.slice(0, Number(limit)) : a
    }
    const lessonLabel = lessonLabelOf(lessonSel) + (noText.trim() ? ` No.${noText.trim()}` : '') + (sectionSel === 'all' ? '' : ` ${SECTION_LABELS[sectionSel]}`)
    const condLabel = CONDITIONS.find(([k]) => k === cond)[1].split('（')[0]
    { const t = `練習用プリント ${lessonLabel} ${condLabel} ${list.length}問`; openPracticeWindow(list.map((r) => r.problem), { title: t, header: headerOf(t) }) }
  })

  const makeReview = safely(async () => {
    const total = Math.max(1, Number(rv.total) || 20)
    const wrong = Math.min(total, Math.max(0, Number(rv.wrong) || 0))
    const days = Math.max(0, Number(rv.days) || 0)
    const { list, wrongCount, gradCount } = buildReviewSet(allRows, { total, wrong, days })
    if (list.length === 0) { notify('復習に出せる問題がありません'); return }
    const win = openBlankWindow()
    const title = `今週の復習セット ${list.length}問（×${wrongCount}・卒業ずみ${gradCount}）`
    try {
      await createWorkbookSession({
        workbookId, title, kind: 'review', conditions: { condition: 'weeklyReview', total, wrong, days, shuffle: true },
        problemIds: list.map((r) => r.problem.id)
      })
    } catch (e) {
      if (win) win.close()
      throw e
    }
    await onChanged(`復習セットを作りました（${list.length}問）`)
    openPrintWindow(list.map((r) => r.problem), { title, header: headerOf(title) }, win)
  })

  const remove = safely(async (s) => {
    if (!(await confirm(`出題「${s.title}」を削除します。採点ずみの結果は残ります。よろしいですか？`))) return
    await deleteWorkbookSession(s.id)
    await onChanged('出題を削除しました')
  })

  return (
    <div>
      <div className="card">
        <h2>今週の復習セット（ボタン1つ）</h2>
        <p className="hint" style={{ marginTop: 0 }}>いま間違っている問題（最新が×）と、卒業してから時間がたった問題を混ぜて、ランダムな順番で出題を作ります。数や日数は変えられます（この端末に保存されます）。</p>
        <div className="filters">
          <label className="hint" style={{ margin: 0 }}>全部で <input type="number" min="1" value={rv.total} onChange={(e) => setRvKey('total', e.target.value)} style={{ width: 70 }} /> 問</label>
          <label className="hint" style={{ margin: 0 }}>うち×の問題を最大 <input type="number" min="0" value={rv.wrong} onChange={(e) => setRvKey('wrong', e.target.value)} style={{ width: 70 }} /> 問</label>
          <label className="hint" style={{ margin: 0 }}>卒業後 <input type="number" min="0" value={rv.days} onChange={(e) => setRvKey('days', e.target.value)} style={{ width: 70 }} /> 日以上たった問題を残りに</label>
        </div>
        <div className="modal-actions" style={{ justifyContent: 'flex-start' }}>
          <button className="btn btn-primary" onClick={makeReview}>今週の復習セットを作って印刷する</button>
        </div>
        <p className="hint">足りないときは、残りの×の問題、次に「まだ卒業していない」問題で埋めます。卒業してからの日数は、最後に解いた日から数えます。</p>
      </div>

      <div className="card">
        <h2>出題を作って印刷</h2>
        <div className="filters">
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
            <button className={`btn ${lessonSel.length === 0 ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setLessonSel([])}>すべての回</button>
            {lessons.map((n) => {
              const on = lessonSel.includes(n)
              return (
                <button key={n} className={`btn ${on ? 'btn-primary' : 'btn-secondary'}`} aria-pressed={on}
                  onClick={() => setLessonSel((o) => (on ? o.filter((x) => x !== n) : [...o, n]))}>第{n}回</button>
              )
            })}
          </div>
          {hasSection && (
            <select value={sectionSel} onChange={(e) => setSectionSel(e.target.value)}>
              <option value="all">すべての区分</option>
              {sectionKeys.map((k) => <option key={k} value={k}>{SECTION_LABELS[k]}</option>)}
            </select>
          )}
          <input type="text" placeholder="問題番号の範囲（例：01〜15, 21〜35）" value={noText} onChange={(e) => setNoText(e.target.value)} style={{ width: 250 }} />
          {noParsed.bad.length > 0 && <span className="hint" style={{ margin: 0, color: '#d33' }}>読めない指定：{noParsed.bad.join('、')}</span>}
          <select value={cond} onChange={(e) => setCond(e.target.value)}>
            {CONDITIONS.map(([k, label]) => <option key={k} value={k}>{label}</option>)}
          </select>
          <input type="number" min="1" placeholder="最大の問題数（空＝全部）" value={limit} onChange={(e) => setLimit(e.target.value)} style={{ width: 190 }} />
          <label className="hint" style={{ margin: 0 }}>
            <input type="checkbox" checked={shuffle} onChange={(e) => setShuffle(e.target.checked)} /> ランダムな順番にする
          </label>
          <span className="hint" style={{ margin: 0 }}>{candidates.length}問が該当{limit ? (shuffle ? `（ランダムに${picked.length}問を出題）` : `（先頭の${picked.length}問を出題）`) : ''}</span>
        </div>
        <div className="table-scroll" style={{ maxHeight: 280, overflowY: 'auto' }}>
          <table>
            <thead><tr><th>回</th><th>No.</th><th>問題</th><th>答え</th><th>○</th><th>×</th><th>連続○</th></tr></thead>
            <tbody>
              {picked.length === 0 && <tr><td colSpan="7" className="empty">該当する問題がありません</td></tr>}
              {picked.map((r) => (
                <tr key={r.problem.id}>
                  <td>{r.problem.lesson_no}</td><td>{r.problem.no}</td><td>{sentence(r.problem, false)}</td>
                  <td>{r.problem.answer}</td><td>{r.correct}</td><td>{r.wrong}</td><td>{r.streak}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="modal-actions" style={{ justifyContent: 'flex-start' }}>
          <button className="btn btn-secondary" onClick={openPreview}>👀 子どもの画面で見る</button>{' '}
          <button className="btn btn-primary" onClick={make('all')}>出題プリント印刷（問題＋答え・{picked.length}問{shuffle ? '・ランダム' : ''}）</button>{' '}
          <button className="btn btn-secondary" onClick={make('questions')}>問題だけ印刷</button>{' '}
          <button className="btn btn-secondary" onClick={make('answers')}>答えだけ印刷</button>{' '}
          <button className="btn btn-secondary" onClick={practice}>練習用プリント印刷（{picked.filter((r) => r.problem.kind !== 'essay').length}問）</button>
        </div>
        <p className="hint">「問題番号の範囲」は、回ごとの番号で指定します（例：01〜15, 21〜35、全角も可）。上で回を選んでいれば選んだ回の中、「すべての回」なら全部の回の、その番号の問題だけが対象になります。作った出題は、下の「出題中の問題集」と子どもアプリに出ます。</p>
        <p className="hint">印刷用の画面が別のウィンドウで開きます（ポップアップを許可してください）。「ランダムな順番にする」をオンにすると、出題する問題をシャッフルします（その順番が出題に記録され、「もう一度印刷」や採点登録でも同じ順番になります）。1枚20問・縦書きで、「出題プリント印刷」は最後に答え（保護者用）が付きます。「問題だけ印刷」「答えだけ印刷」も出題を記録します（同じ出題で別々に刷り直したいときは、下の「出題中の問題集」の「問題だけ」「答えだけ」を使うと出題が増えません）。各問題の下の小さな「P数字」は問題コードです。「練習用プリント印刷」は、記述問題を除いて、同じ対象の問題を、答えを入れた正しい文章（答えは太字）と、答えを6回書く箱で、B5・縦書き・1枚あたり最大8問（箱は12mm角。答えが4文字以上の問題は横幅をとるので、混ざると1段の問題数が減ります）で印刷します（出題の記録や採点は作りません）。</p>
      </div>

      <div className="card">
        <h2>出題中の問題集（{mine.length}）</h2>
        <div className="table-scroll">
          <table>
            <thead><tr><th>日付</th><th>内容</th><th>問題数</th><th>採点ずみ</th><th></th></tr></thead>
            <tbody>
              {mine.length === 0 && <tr><td colSpan="5" className="empty">まだ出題がありません</td></tr>}
              {mine.map((s) => {
                const items = itemsOf(s.id)
                const done = items.filter((i) => rowById.get(i.problem_id)?.attempts.some((a) => a.session_id === s.id)).length
                return (
                  <tr key={s.id}>
                    <td>{new Date(s.created_at).toLocaleDateString('ja-JP', { month: 'numeric', day: 'numeric' })}</td>
                    <td>{s.title}</td><td>{items.length}</td><td>{done}／{items.length}</td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      <button className="btn btn-secondary" onClick={() => safely(async () => printSession(s.id, s.title))()}>もう一度印刷</button>{' '}
                      <button className="btn btn-secondary" onClick={() => safely(async () => printSession(s.id, s.title, 'questions'))()}>問題だけ</button>{' '}
                      <button className="btn btn-secondary" onClick={() => safely(async () => printSession(s.id, s.title, 'answers'))()}>答えだけ</button>{' '}
                      <button className="btn btn-secondary" onClick={() => safely(async () => practiceSession(s.id, s.title))()}>練習用プリント印刷</button>{' '}
                      <button className="btn btn-primary" onClick={() => setGrading(s)}>採点を登録</button>{' '}
                      <button className="btn btn-secondary" onClick={() => remove(s)}>削除</button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>

      {grading && (
        <SessionGradeModal
          session={grading}
          items={itemsOf(grading.id).map((i) => rowById.get(i.problem_id)).filter(Boolean)}
          onClose={() => setGrading(null)}
          onSave={safely(async (results, date) => {
            await saveSessionAttempts(grading.id, results, new Date(`${date}T12:00:00`).toISOString())
            const wrong = results.filter((r) => !r.is_correct).map((r) => rowById.get(r.problem_id)?.problem).filter(Boolean)
            const label = grading.title
            setGrading(null)
            await onChanged(`${results.length}問の採点を登録しました`)
            if (wrong.length > 0) setWrongSet({ wrong, label })
          })}
          notify={notify}
        />
      )}
      {wrongSet && <WrongSetModal workbookId={workbookId} {...wrongSet} onClose={() => setWrongSet(null)} safely={safely} onChanged={onChanged} />}
      {preview && <SessionPreview {...preview} workbook={workbooks.find((w) => w.id === workbookId)} onClose={() => setPreview(null)} />}
    </div>
  )
}

// 出題の採点：問題ごとに○×。回（round）は、その問題の次の回が自動でふられる（この出題で採点ずみなら上書き）
function SessionGradeModal({ session, items, onClose, onSave, notify }) {
  const [marks, setMarks] = useState({})
  const [date, setDate] = useState(() => new Date().toLocaleDateString('sv-SE'))
  const saved = (r) => r.attempts.find((a) => a.session_id === session.id)
  const current = (r) => (r.problem.id in marks ? marks[r.problem.id] : saved(r) ? saved(r).is_correct : null)
  const set = (id, v) => setMarks((m) => ({ ...m, [id]: v }))
  const marked = items.filter((r) => current(r) !== null)

  function submit() {
    if (marked.length === 0) { notify('○か×を付けた問題がありません'); return }
    const results = marked.map((r) => {
      const prev = saved(r)
      const round = prev ? prev.round : r.attempts.reduce((m, a) => Math.max(m, a.round), 0) + 1
      return { problem_id: r.problem.id, round, is_correct: current(r) }
    })
    onSave(results, date)
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" style={{ maxWidth: 720, maxHeight: '90vh', overflowY: 'auto' }} onClick={(e) => e.stopPropagation()}>
        <h2>採点を登録：{session.title}</h2>
        <div className="filters">
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          <button className="btn btn-secondary" onClick={() => setMarks((m) => ({ ...m, ...Object.fromEntries(items.filter((r) => current(r) === null).map((r) => [r.problem.id, true])) }))}>未入力をすべて○に</button>
          <span className="hint" style={{ margin: 0 }}>{items.length}問中 {marked.length}問に○×</span>
        </div>
        <table>
          <thead><tr><th>№</th><th>問題</th><th>答え</th><th>採点</th></tr></thead>
          <tbody>
            {items.map((r, i) => {
              const v = current(r)
              return (
                <tr key={r.problem.id}>
                  <td>{i + 1}</td><td>{sentence(r.problem, false)}</td>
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
        <div className="modal-actions">
          <button className="btn btn-secondary" onClick={onClose}>キャンセル</button>
          <button className="btn btn-primary" onClick={submit}>保存</button>
        </div>
      </div>
    </div>
  )
}

// 漢字マップ：結びついた問題がすべて卒業（連続3回正解）した漢字がクリア。子どもアプリの「かんじ」と同じ表示
function MapPanel({ kanjiItems, links, problems, attempts }) {
  const status = useMemo(() => buildKanjiStatus(kanjiItems, links, attempts), [kanjiItems, links, attempts])
  const summary = useMemo(() => new Map(summarize(problems, attempts).map((r) => [r.problem.id, r])), [problems, attempts])
  const unlinked = problems.filter((p) => !links.some((l) => l.problem_id === p.id))
  return (
    <div className="card">
      <KanjiMap
        items={kanjiItems}
        status={status}
        renderDetail={(k, info) => (
          <div style={{ fontWeight: 500 }}>
            {info.problemIds.length === 0 && <div className="hint" style={{ margin: 0 }}>この漢字に結びついた問題はまだありません</div>}
            {info.problemIds.map((id) => {
              const r = summary.get(id)
              if (!r) return null
              return (
                <div key={id}>
                  {r.problem.lesson_no}回 {r.problem.no}番　<b>{r.problem.answer}</b>　{r.graduated ? '🎓 卒業' : `連続○${r.streak}／○${r.correct}・×${r.wrong}`}
                </div>
              )
            })}
          </div>
        )}
      />
      <p className="hint">漢字の色は、その漢字に結びついた問題の卒業の状況で決まります。あとから問題が増えて未卒業の問題が混ざると、クリアは外れます。{unlinked.length > 0 && `（小4〜6年の漢字を含まず、結びついていない問題：${unlinked.length}問）`}</p>
    </div>
  )
}
