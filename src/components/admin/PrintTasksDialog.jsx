import { useCallback, useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { SUBJECTS, completionKey, itemsOnDay } from '../../lib/tasks'
import { useNotice } from '../common/useNotice'
import { addDaysISO, daysBetweenISO, formatMD } from '../../lib/dates'

const MAX_DAYS = 31 // 一度に印刷できる日数（まちがって大量に出さないため）
// A4 たて・余白16mm の印刷できる高さ（px）。1mm ≒ 3.78px。少しだけ余裕をみる
const PAGE_HEIGHT_PX = (297 - 32) * 3.7795 * 0.97
const MIN_ZOOM = 0.35 // これより小さくは縮めない

// 指定した日付のやることを、1日＝1ページで印刷する。
// 画面には出さず、印刷のときだけ #print-root を表示する（admin.css の @media print）
export default function PrintTasksDialog({ tasks, completions, moves, milestones, todayISO, onClose }) {
  const [notice, noticeEl] = useNotice()
  const [from, setFrom] = useState(todayISO)
  const [to, setTo] = useState(todayISO)
  const [showDone, setShowDone] = useState(true)

  const span = from && to ? daysBetweenISO(from, to) + 1 : 0
  const valid = span >= 1 && span <= MAX_DAYS
  const doneKeys = useMemo(() => new Set(completions.map((c) => completionKey(c.task_id, c.occurrence_date))), [completions])

  const pages = useMemo(() => {
    if (!valid) return []
    return Array.from({ length: span }, (_, i) => {
      const iso = addDaysISO(from, i)
      const items = itemsOnDay(tasks, moves, iso)
        .map((it) => ({ ...it, done: doneKeys.has(completionKey(it.task.id, it.date)) }))
        .filter((it) => showDone || !it.done)
      return { iso, items, events: milestones.filter((m) => m.event_date === iso) }
    })
  }, [valid, span, from, tasks, moves, doneKeys, milestones, showDone])

  // どの日も1ページに収まるよう、はみ出す日だけ縮める。
  // iOS Safari は beforeprint を送らないため、ボタンから直接呼ぶ（PCは beforeprint／print の両方でも呼ぶ）
  const fit = useCallback((doc = document) => {
    doc.querySelectorAll('#print-root .print-page').forEach((el) => {
      el.style.zoom = ''
      const h = el.getBoundingClientRect().height
      if (h > PAGE_HEIGHT_PX) el.style.zoom = String(Math.max(MIN_ZOOM, PAGE_HEIGHT_PX / h))
    })
  }, [])

  useEffect(() => {
    const mq = window.matchMedia ? window.matchMedia('print') : null
    const onMq = (e) => { if (e.matches) fit() }
    const onBefore = () => fit()
    window.addEventListener('beforeprint', onBefore)
    if (mq && mq.addEventListener) mq.addEventListener('change', onMq)
    return () => {
      window.removeEventListener('beforeprint', onBefore)
      if (mq && mq.removeEventListener) mq.removeEventListener('change', onMq)
    }
  }, [fit])

  // iPhone の Chrome／Firefox／Edge は window.print() が動かないため、
  // 印刷用だけのページを新しいタブで開き、そこから共有→印刷（またはPDF保存）してもらう
  function openPrintTab() {
    const root = document.getElementById('print-root')
    const w = window.open('', '_blank')
    if (!root || !w) {
      notice('新しいタブを開けませんでした。ブラウザのポップアップ許可を確認してください。')
      return
    }
    const head = Array.from(document.querySelectorAll('link[rel="stylesheet"], style')).map((el) => el.outerHTML).join('')
    w.document.open()
    w.document.write(`<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><base href="${document.baseURI}"><title>やること印刷</title>${head}
<style>body{margin:0;background:#fff}@media screen{#print-root{position:static!important;width:178mm!important;visibility:visible!important;pointer-events:auto!important;padding:12px}}
.print-tip{padding:10px 12px;background:#FFF6D8;font-size:14px;line-height:1.6;color:#5A5749}.print-tip button{margin-top:6px;padding:10px 16px;font:inherit;font-weight:700}
@media print{.print-tip{display:none!important}}</style></head><body>
<div class="print-tip">印刷するには、ブラウザの共有ボタン（□↑）から「印刷」を選んでください。PDFで保存もできます。<br><button onclick="window.print()">それでも印刷を試す</button></div>
<div id="print-root">${root.innerHTML}</div></body></html>`)
    w.document.close()
    setTimeout(() => fit(w.document), 400) // 読み込み後に、1ページに収まるよう縮める
  }

  function handlePrint() {
    if (/CriOS|FxiOS|EdgiOS|OPiOS/.test(navigator.userAgent)) { openPrintTab(); return }
    fit()
    window.print()
  }

  return (
    <>
      {noticeEl}
      <div className="modal-backdrop" onClick={onClose}>
        <div className="modal" onClick={(e) => e.stopPropagation()}>
          <h2>🖨 やることを印刷</h2>
          <p className="cal-note" style={{ marginTop: 0 }}>1日 ＝ 1ページで印刷します。1日だけなら、同じ日を入れてください。</p>
          <div className="print-fields">
            <label>はじめの日<input type="date" className="task-date" value={from} onChange={(e) => { setFrom(e.target.value); if (e.target.value > to) setTo(e.target.value) }} /></label>
            <label>おわりの日<input type="date" className="task-date" value={to} min={from} onChange={(e) => setTo(e.target.value)} /></label>
          </div>
          <label className="print-check">
            <input type="checkbox" checked={showDone} onChange={(e) => setShowDone(e.target.checked)} /> 終わったものも載せる（☑で表示）
          </label>
          <p className="cal-note">
            {valid ? `${span}ページ（${formatMD(from)}${span > 1 ? ` 〜 ${formatMD(to)}` : ''}）` : `日付は ${MAX_DAYS} 日以内で、はじめの日 ≦ おわりの日 にしてください。`}
          </p>
          <div className="modal-actions">
            <button className="btn btn-secondary" onClick={onClose}>閉じる</button>
            <button className="btn btn-primary" disabled={!valid} onClick={handlePrint}>印刷する</button>
          </div>
        </div>
      </div>
      {createPortal(
        <div id="print-root">
          {pages.map((p) => (
            <section key={p.iso} className="print-page">
              <h1>{formatMD(p.iso)}</h1>
              {p.events.map((m) => <div key={m.id} className="print-event">🚩 {m.title}</div>)}
              {p.items.length === 0 && <p className="print-none">やることはありません</p>}
              {/* 「朝やる」→「優先」→ 教科の順。教科に関係なく上にまとめる（教科名は行の頭に付ける） */}
              {[['🌅 朝やる', p.items.filter((it) => it.task.is_morning), true], ['⭐ 優先', p.items.filter((it) => it.task.is_priority && !it.task.is_morning), true], ...SUBJECTS.map((s) => [s, p.items.filter((it) => !it.task.is_priority && !it.task.is_morning && it.task.subject === s), false])].map(([label, list, withSubject]) => {
                if (list.length === 0) return null
                return (
                  <div key={label} className="print-group">
                    <h2>{label}</h2>
                    <ul>
                      {list.map(({ task, date, done, movedFrom }) => (
                        <li key={completionKey(task.id, date)} className={done ? 'done' : ''}>
                          <span className="print-box">{done ? '☑' : '☐'}</span>
                          <span>{withSubject && <small>【{task.subject}】</small>}{task.title}{movedFrom && <small>（{formatMD(movedFrom, false)}の分）</small>}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )
              })}
            </section>
          ))}
        </div>,
        document.body
      )}
    </>
  )
}
