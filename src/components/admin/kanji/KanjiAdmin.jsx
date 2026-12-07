import { useEffect, useMemo, useState } from 'react'
import { LoadingView, ErrorView } from '../../common/Status'
import { useConfirm } from '../useConfirm'
import { useToast } from '../useToast'
import { fetchKanjiItems, fetchKanjiProgress, fetchRecentKanjiLogs, fetchKanjiSettings, updateKanjiItem } from '../../../lib/kanjiApi'
import { progressMap, kanjiLevel, levelLabel } from '../../../lib/kanji'
import PaperPanel from './PaperPanel'
import StatsPanel from './StatsPanel'
import FixPanel from './FixPanel'
import SettingsPanel from './SettingsPanel'

const TABS = [
  ['list', '漢字一覧・直す'],
  ['paper', '紙の採点を登録'],
  ['stats', '進み具合'],
  ['fix', '記録の修正'],
  ['settings', '設定']
]

// 漢字ナビの管理：漢字の読み・例文の確認と修正、紙の採点の登録、進み具合、記録の修正、設定
export default function KanjiAdmin() {
  const [tab, setTab] = useState('list')
  const [data, setData] = useState(null)
  const [loadError, setLoadError] = useState(false)
  const [confirm, confirmModal] = useConfirm()
  const [notify, toastEl] = useToast()

  async function reload() {
    const [items, progress, logs, settings] = await Promise.all([fetchKanjiItems(), fetchKanjiProgress(), fetchRecentKanjiLogs(200), fetchKanjiSettings()])
    setData({ items, progress, logs, settings })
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

  if (loadError) return <ErrorView onRetry={load} />
  if (!data) return <LoadingView />
  const { items, progress, logs, settings } = data
  const shared = { items, progress, logs, settings, onChanged: changed, safely, confirm, notify }

  return (
    <>
      <p className="lead">漢字（5・6年生）の読み・例文の確認、紙の採点の登録、進み具合の確認を行います</p>
      <div className="tabs">
        {TABS.map(([key, label]) => (
          <button key={key} className={`tab ${tab === key ? 'active' : ''}`} onClick={() => setTab(key)}>{label}</button>
        ))}
      </div>
      {tab === 'list' && <ListPanel {...shared} />}
      {tab === 'paper' && <PaperPanel {...shared} />}
      {tab === 'stats' && <StatsPanel {...shared} />}
      {tab === 'fix' && <FixPanel {...shared} />}
      {tab === 'settings' && <SettingsPanel {...shared} />}
      {toastEl}
      {confirmModal}
    </>
  )
}

// 漢字一覧：絞り込み・読みや例文の修正
function ListPanel({ items, progress, onChanged, safely, notify }) {
  const [grade, setGrade] = useState('')
  const [search, setSearch] = useState('')
  const [editing, setEditing] = useState(null)
  const pmap = useMemo(() => progressMap(progress), [progress])

  const rows = items.filter((k) => {
    if (grade && String(k.grade) !== grade) return false
    if (!search) return true
    return [k.ch, k.on_yomi, k.kun_yomi, k.word, k.reading, k.before_text, k.after_text].some((v) => String(v || '').includes(search))
  })

  return (
    <div className="card">
      <div className="filters">
        <select value={grade} onChange={(e) => setGrade(e.target.value)}>
          <option value="">学年: すべて</option>
          <option value="5">5年生</option>
          <option value="6">6年生</option>
        </select>
        <input type="text" placeholder="漢字・読み・例文で検索" value={search} onChange={(e) => setSearch(e.target.value)} />
        <span className="hint" style={{ margin: 0 }}>{rows.length}字</span>
      </div>
      <div className="table-scroll">
        <table>
          <thead>
            <tr><th>No.</th><th>学年</th><th>漢字</th><th>音読み</th><th>訓読み</th><th>例の語（読み）</th><th>例文</th><th>定着度</th><th></th></tr>
          </thead>
          <tbody>
            {rows.length === 0 && <tr><td colSpan="9" className="empty">🔍 該当する漢字がありません</td></tr>}
            {rows.map((k) => (
              <tr key={k.id}>
                <td>{k.id}</td>
                <td>{k.grade}</td>
                <td style={{ fontSize: 22, fontWeight: 800 }}>{k.ch}</td>
                <td>{k.on_yomi}</td>
                <td>{k.kun_yomi}</td>
                <td>{k.word}（{k.reading}）</td>
                <td>{k.before_text}<b>【{k.word}】</b>{k.after_text}</td>
                <td>{levelLabel(kanjiLevel(k.id, pmap))}</td>
                <td><button className="btn btn-secondary" onClick={() => setEditing(k)}>直す</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {editing && (
        <EditKanjiModal
          kanji={editing}
          onClose={() => setEditing(null)}
          onSave={safely(async (patch) => {
            await updateKanjiItem(editing.id, patch)
            setEditing(null)
            await onChanged(`「${editing.ch}」を直しました`)
          })}
          notify={notify}
        />
      )}
    </div>
  )
}

function EditKanjiModal({ kanji, onClose, onSave, notify }) {
  const [form, setForm] = useState({
    on_yomi: kanji.on_yomi || '', kun_yomi: kanji.kun_yomi || '', word: kanji.word, reading: kanji.reading,
    before_text: kanji.before_text || '', after_text: kanji.after_text || ''
  })
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }))

  function submit() {
    const word = form.word.trim()
    const reading = form.reading.trim()
    if (!word.includes(kanji.ch)) { notify(`例の語には「${kanji.ch}」を入れてください`); return }
    if (!reading) { notify('例の語の読み（ひらがな）を入れてください'); return }
    onSave({ ...form, word, reading })
  }

  const field = (label, key, hint) => (
    <div style={{ marginBottom: 10 }}>
      <label className="f-label">{label}</label>
      <input type="text" value={form[key]} onChange={set(key)} style={{ width: '100%' }} />
      {hint && <div className="hint" style={{ margin: '2px 0 0' }}>{hint}</div>}
    </div>
  )

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" style={{ maxWidth: 520 }} onClick={(e) => e.stopPropagation()}>
        <h2>「{kanji.ch}」を直す（{kanji.grade}年生・No.{kanji.id}）</h2>
        {field('音読み', 'on_yomi', '複数あるときは「／」でくぎる')}
        {field('訓読み', 'kun_yomi', '送りがなは「-」でくぎる（例：うつ-る／うつ-す）')}
        {field('例の語（漢字）', 'word', `「${kanji.ch}」を含む語`)}
        {field('例の語の読み（ひらがな）', 'reading')}
        {field('例文：語の前', 'before_text')}
        {field('例文：語の後', 'after_text')}
        <div className="card" style={{ background: '#FAF9F5', marginTop: 8 }}>
          <div className="hint" style={{ margin: 0 }}>読みの問題：{form.before_text}<b>【{form.word}】</b>{form.after_text}</div>
          <div className="hint" style={{ margin: '4px 0 0' }}>書き取りの問題：{form.before_text}<b>【{form.reading}】</b>{form.after_text}</div>
        </div>
        <div className="modal-actions">
          <button className="btn btn-secondary" onClick={onClose}>キャンセル</button>
          <button className="btn btn-primary" onClick={submit}>保存</button>
        </div>
      </div>
    </div>
  )
}
