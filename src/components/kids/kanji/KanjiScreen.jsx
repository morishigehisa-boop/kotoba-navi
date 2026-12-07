import { useEffect, useMemo, useRef, useState } from 'react'
import HandwritingPad from './HandwritingPad'
import AnswerButtons, { StudyHeader } from '../AnswerButtons'
import { QuitConfirm } from '../ModalCard'
import { LoadingView, ErrorView } from '../../common/Status'
import { BOX_LEVELS } from '../../../lib/today'
import { fetchKanjiItems, fetchKanjiProgress, fetchKanjiSettings, DEFAULT_KANJI_SETTINGS, recordKanjiAnswer } from '../../../lib/kanjiApi'
import {
  MODES, PRINT_MAX, progressKey, progressMap, kanjiLevel, countMastered, levelColor, levelLabel,
  buildTodayCards, weakCardsForPractice, weakKanjiList, questionCode, buildPrintHtml, openPrintWindow
} from '../../../lib/kanji'
import { shuffle } from '../../../lib/utils'
import { loadString, saveString, STORAGE_KEYS } from '../../../lib/storage'
import { formatMD, toISODate } from '../../../lib/dates'
import './kanji.css'

// 漢字ナビ：今日の漢字 ／ 漢字マップ ／ にがてな字 ／ 印刷
// @param onStageChange  'idle' | 'study'（学習中は親が下のメニューを隠す）
// @param onAnswered     (isCorrect) 初めて答えるたびに親へ知らせる（ポイントなど）
// @param onFinished     ({ kind, correct, total }) 1回の学習が終わったとき（ボーナス・やることの自動完了は親が担当）
export default function KanjiScreen({ onStageChange, onAnswered, onFinished, onMascot }) {
  const [items, setItems] = useState(null)
  const [progress, setProgress] = useState([])
  const [settings, setSettings] = useState(DEFAULT_KANJI_SETTINGS)
  const [loadError, setLoadError] = useState(false)
  const [tab, setTab] = useState('today')
  const [grade, setGradeState] = useState(() => (loadString(STORAGE_KEYS.kanjiGrade) === '6' ? 6 : 5))
  const [session, setSession] = useState(null)
  const [showQuit, setShowQuit] = useState(false)
  const [busy, setBusy] = useState(false)

  function load() {
    setLoadError(false)
    Promise.all([fetchKanjiItems(), fetchKanjiProgress(), fetchKanjiSettings()])
      .then(([k, p, st]) => { setItems(k); setProgress(p); setSettings(st) })
      .catch((e) => { console.error(e); setLoadError(true) })
  }
  useEffect(load, [])

  function setGrade(g) {
    setGradeState(g)
    saveString(STORAGE_KEYS.kanjiGrade, String(g))
  }

  const pmap = useMemo(() => progressMap(progress), [progress])
  // 選んでいる学年の漢字だけを、今日の分・マップ・にがて・印刷に使う
  const gradeItems = useMemo(() => (items ? items.filter((k) => (k.grade || 5) === grade) : null), [items, grade])
  const today = useMemo(() => (gradeItems ? buildTodayCards(gradeItems, pmap, new Date(), settings.new_per_day, settings.review_limit) : null), [gradeItems, pmap, settings])

  useEffect(() => { onStageChange(session && !session.finished ? 'study' : 'idle') }, [session, onStageChange])
  useEffect(() => () => onStageChange('idle'), [onStageChange])

  function start(kind, cards, { randomize = true } = {}) {
    if (cards.length === 0) return
    setSession({ kind, queue: randomize ? shuffle(cards) : cards, idx: 0, correct: 0, first: 0, wrong: [], revealed: false, finished: false })
    onMascot?.('今日も一緒に漢字をおぼえよう！')
  }

  async function answer(isCorrect) {
    if (busy || !session) return
    const card = session.queue[session.idx]
    let next = { ...session, revealed: false }
    if (!card.retry) {
      next.first += 1
      if (isCorrect) next.correct += 1
      else {
        next.wrong = [...next.wrong, card]
        next.queue = [...next.queue, { ...card, retry: true }] // まちがえた問題は、さいごにもう一度出す
      }
      onAnswered(isCorrect)
      setBusy(true)
      try {
        const row = await recordKanjiAnswer({ kanjiId: card.kanji.id, mode: card.mode, isCorrect, prev: pmap.get(progressKey(card.kanji.id, card.mode)) })
        setProgress((prev) => [...prev.filter((r) => !(r.kanji_id === row.kanji_id && r.mode === row.mode)), row])
      } catch (e) {
        console.error(e)
      } finally {
        setBusy(false)
      }
    }
    next.idx = session.idx + 1
    next.finished = next.idx >= next.queue.length
    setSession(next)
  }

  function quit() {
    setShowQuit(false)
    setSession(null)
  }

  if (loadError) return <ErrorView onRetry={load} />
  if (!items || !gradeItems || !today) return <LoadingView />

  if (session && session.finished) {
    return <KanjiResult session={session} onFinished={onFinished} onBack={() => setSession(null)} />
  }

  if (session) {
    const card = session.queue[session.idx]
    return (
      <div>
        <StudyHeader done={session.idx} total={session.queue.length} onQuit={() => setShowQuit(true)} />
        <KanjiCard key={`${session.idx}`} card={card} revealed={session.revealed} onReveal={() => setSession({ ...session, revealed: true })} onAnswer={answer} disabled={busy} />
        {showQuit && <QuitConfirm hint="ここまでの記録は残るよ。" onCancel={() => setShowQuit(false)} onQuit={quit} />}
      </div>
    )
  }

  const mastered = countMastered(gradeItems, pmap)
  return (
    <div className="kj">
      <div className="kj-grades" role="tablist" aria-label="学年">
        {[5, 6].map((g) => (
          <button key={g} role="tab" aria-selected={grade === g} className={`kj-grade ${grade === g ? 'on' : ''}`} onClick={() => setGrade(g)}>{g}年生</button>
        ))}
      </div>
      <div className="sub-tabs" role="tablist">
        {[['today', '✏️ 今日'], ['map', '🗺️ マップ'], ['weak', '💪 にがて'], ['print', '🖨 印刷']].map(([key, label]) => (
          <button key={key} role="tab" aria-selected={tab === key} className={`sub-tab ${tab === key ? 'on' : ''}`} onClick={() => setTab(key)}>{label}</button>
        ))}
      </div>
      {tab === 'today' && <TodayTab items={gradeItems} pmap={pmap} today={today} settings={settings} mastered={mastered} onStart={start} />}
      {tab === 'map' && <MapTab key={grade} items={gradeItems} pmap={pmap} mastered={mastered} />}
      {tab === 'weak' && <WeakTab items={gradeItems} pmap={pmap} onStart={start} />}
      {tab === 'print' && <PrintTab key={grade} items={gradeItems} grade={grade} pmap={pmap} today={today} />}
    </div>
  )
}

// 問題カード（読み／書き取り）。書き取りは指で書く欄つき（判定はせず、答えを見て自分で○×をつける）
function KanjiCard({ card, revealed, onReveal, onAnswer, disabled }) {
  const { kanji: k, mode } = card
  const isRead = mode === 'read'
  return (
    <div>
      {card.retry && <div className="hint" style={{ marginBottom: 8 }}>📖 もう一度チャレンジ（記録には入りません）</div>}
      <div className="card" style={{ alignItems: 'flex-start' }}>
        <div className="label">{isRead ? '読み' : '書き取り'}</div>
        <div className="sentence" style={{ marginTop: 22 }}>
          {k.before_text}<span className="kanji-hint">{isRead ? k.word : k.reading}</span>{k.after_text}
        </div>
        <div className="hint" style={{ marginTop: 0 }}>{isRead ? '□の漢字の読みは？' : '□を漢字で書こう'}</div>
        {!isRead && <HandwritingPad />}
        {revealed && (
          <div className="kj-answer">
            {isRead ? (
              <div className="answer">{k.reading}</div>
            ) : (
              <div className="answer kj-big">
                {Array.from(k.word).map((c, i) => <span key={i} className={c === k.ch ? 'kj-target' : ''}>{c}</span>)}
              </div>
            )}
            <div className="kj-yomi">
              <b className="kj-ch">{k.ch}</b>
              <span>音：{k.on_yomi || '―'}</span>
              <span>訓：{k.kun_yomi || '―'}</span>
            </div>
          </div>
        )}
      </div>
      <AnswerButtons revealed={revealed} disabled={disabled} onReveal={onReveal} onAnswer={onAnswer} />
    </div>
  )
}

function KanjiResult({ session, onFinished, onBack }) {
  const shown = useRef(false)
  useEffect(() => {
    if (shown.current) return
    shown.current = true
    onFinished({ kind: session.kind, correct: session.correct, total: session.first })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const wrongKanji = [...new Map(session.wrong.map((c) => [c.kanji.id, c.kanji])).values()]
  return (
    <div className="card summary">
      <h2>{session.kind === 'weak' ? 'にがて れんしゅうの結果' : '今日の漢字の結果'}</h2>
      <div className="big">{session.correct} / {session.first}</div>
      {wrongKanji.length > 0 && (
        <>
          <div className="hint" style={{ margin: '8px 0 6px' }}>もう少しだった漢字（あした また出るよ）</div>
          <div className="kj-chips">{wrongKanji.map((k) => <span key={k.id} className="kj-chip">{k.ch}</span>)}</div>
        </>
      )}
      <button className="restart" onClick={onBack}>もどる</button>
    </div>
  )
}

function TodayTab({ items, pmap, today, settings, mastered, onStart }) {
  const moreCount = Math.max(settings.new_per_day, 3) + 5
  const nextNew = useMemo(() => buildTodayCards(items, pmap, new Date(), moreCount, 0), [items, pmap, moreCount])
  return (
    <div>
      <div className="card kj-hero">
        <div className="kj-hero-title">今日の漢字</div>
        {today.cards.length > 0 ? (
          <>
            <div className="kj-hero-count">{today.cards.length}問</div>
            <div className="hint">ふくしゅう {today.reviewCount}問 ／ あたらしい漢字 {today.newCount}字（読み・書き取り）</div>
            <button className="btn btn-reveal" onClick={() => onStart('today', today.cards)}>▶ はじめる</button>
          </>
        ) : (
          <>
            <div className="kj-hero-count">🎉</div>
            <div className="hint">今日の分はぜんぶおわり！すごい！</div>
          </>
        )}
      </div>
      {today.cards.length === 0 && nextNew.cards.length > 0 && (
        <button className="btn kj-more" onClick={() => onStart('extra', nextNew.cards)}>もっとやる（あたらしい漢字を {moreCount} 字）</button>
      )}
      <div className="kj-progress">
        <div className="kj-progress-top"><span>完璧になった漢字</span><b>{mastered} / {items.length}</b></div>
        <div className="progress-wrap"><div className="progress-bar" style={{ width: `${Math.round((mastered / items.length) * 100)}%` }} /></div>
      </div>
    </div>
  )
}

function MapTab({ items, pmap, mastered }) {
  const [selected, setSelected] = useState(null)
  const sel = selected && items.find((k) => k.id === selected)
  const counts = BOX_LEVELS.map(() => 0)
  let untouched = 0
  items.forEach((k) => {
    const lv = kanjiLevel(k.id, pmap)
    if (lv === null) untouched += 1
    else counts[lv] += 1
  })
  return (
    <div>
      <div className="kj-progress">
        <div className="kj-progress-top"><span>漢字マップ</span><b>完璧 {mastered} / {items.length}</b></div>
        <div className="progress-wrap"><div className="progress-bar" style={{ width: `${Math.round((mastered / items.length) * 100)}%` }} /></div>
      </div>
      <div className="kj-grid">
        {items.map((k) => {
          const lv = kanjiLevel(k.id, pmap)
          return (
            <button key={k.id} className={`kj-cell ${selected === k.id ? 'sel' : ''} ${lv === null ? 'new' : ''}`} style={{ background: levelColor(lv) }} onClick={() => setSelected(k.id === selected ? null : k.id)}>{k.ch}</button>
          )
        })}
      </div>
      <div className="kj-legend">
        <span><i style={{ background: '#fff', border: '1px dashed #cdbf9f' }} />まだ {untouched}</span>
        {BOX_LEVELS.map((l, i) => <span key={l.short}><i style={{ background: l.color }} />{l.short} {counts[i]}</span>)}
      </div>
      {sel && (
        <div className="card kj-detail">
          <div className="kj-detail-ch">{sel.ch}</div>
          <div className="kj-detail-body">
            <div>音：{sel.on_yomi || '―'}</div>
            <div>訓：{sel.kun_yomi || '―'}</div>
            <div>例：{sel.word}（{sel.reading}）</div>
            <div className="kj-detail-lv">{levelLabel(kanjiLevel(sel.id, pmap))}
              {['read', 'write'].map((m) => {
                const r = pmap.get(progressKey(sel.id, m))
                return r ? <small key={m}>　{MODES[m]}：{r.correct_count}回正解／{r.wrong_count}回まちがい</small> : null
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function WeakTab({ items, pmap, onStart }) {
  const list = useMemo(() => weakKanjiList(items, pmap), [items, pmap])
  const cards = useMemo(() => weakCardsForPractice(items, pmap), [items, pmap])
  if (list.length === 0) {
    return <div className="card"><div className="hint" style={{ margin: 0 }}>にがてな漢字はまだありません。🎉<br />まちがえた漢字は、ここにたまっていきます。</div></div>
  }
  return (
    <div>
      <div className="card">
        <div className="kj-hero-title">にがてな漢字（{list.length}字）</div>
        <div className="kj-chips" style={{ margin: '10px 0' }}>{list.map((k) => <span key={k.id} className="kj-chip">{k.ch}</span>)}</div>
        <button className="btn btn-reveal" onClick={() => onStart('weak', cards)}>▶ にがてを れんしゅう（{cards.length}問）</button>
      </div>
    </div>
  )
}

// 書き取りテストの印刷。印刷して解き、赤ペンで○×をつけた紙は、写真にとって登録できる（コードで問題を見分ける）
function PrintTab({ items, grade, pmap, today }) {
  const [source, setSource] = useState('today')
  const [kind, setKind] = useState('write')
  const [from, setFrom] = useState(1)
  const [to, setTo] = useState(Math.min(10, items.length))
  const [error, setError] = useState('')

  const cards = useMemo(() => {
    let kanji
    if (source === 'today') kanji = [...new Map(today.cards.map((c) => [c.kanji.id, c.kanji])).values()]
    else if (source === 'weak') kanji = weakKanjiList(items, pmap)
    else kanji = items.slice(Math.max(0, Number(from) - 1), Math.max(0, Number(to)))
    const modes = kind === 'both' ? ['write', 'read'] : [kind]
    return kanji.flatMap((k) => modes.map((mode) => ({ kanji: k, mode }))).slice(0, PRINT_MAX)
  }, [source, kind, from, to, items, pmap, today])

  function print() {
    setError('')
    const html = buildPrintHtml(cards, { title: `漢字テスト（${grade}年）`, dateText: formatMD(toISODate()) })
    if (!openPrintWindow(html)) setError('新しいタブを開けませんでした。ポップアップをゆるして、もう一度おしてください。')
  }

  return (
    <div className="card kj-print">
      <div className="kj-hero-title">🖨 書き取りテストを印刷</div>
      <div className="kj-field">
        <div className="kj-field-label">どの漢字？</div>
        <div className="kj-radios">
          {[['today', '今日の分'], ['weak', 'にがて'], ['range', 'はんいを決める']].map(([v, l]) => (
            <label key={v} className={source === v ? 'on' : ''}><input type="radio" checked={source === v} onChange={() => setSource(v)} />{l}</label>
          ))}
        </div>
        {source === 'range' && (
          <div className="kj-range">
            <input type="number" min="1" max={items.length} value={from} onChange={(e) => setFrom(e.target.value)} /> 〜
            <input type="number" min="1" max={items.length} value={to} onChange={(e) => setTo(e.target.value)} /> 番（1〜{items.length}）
          </div>
        )}
      </div>
      <div className="kj-field">
        <div className="kj-field-label">問題のしゅるい</div>
        <div className="kj-radios">
          {[['write', '書き取り'], ['read', '読み'], ['both', 'りょうほう']].map(([v, l]) => (
            <label key={v} className={kind === v ? 'on' : ''}><input type="radio" checked={kind === v} onChange={() => setKind(v)} />{l}</label>
          ))}
        </div>
      </div>
      <div className="hint">{cards.length}問（最大{PRINT_MAX}問・1ページ9問）。さいごに「こたえ」のページがつきます。</div>
      {cards.length > 0 && <div className="hint">問題コード：{cards.slice(0, 3).map(questionCode).join('、')}…（採点した紙の写真を送ると、コードで登録できます）</div>}
      {error && <div className="hint" style={{ color: 'var(--bad-dark)' }}>{error}</div>}
      <button className="btn btn-reveal" disabled={cards.length === 0} onClick={print}>印刷する</button>
    </div>
  )
}
