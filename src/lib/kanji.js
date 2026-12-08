// 漢字ナビ：出題の組み立て（今日の分・苦手な字）と、書き取りテストの印刷用HTML。画面に依存しない処理。
import { BOX_LEVELS } from './today'

// 漢字ナビの定着度。ことばナビ（4回連続で完璧）とは別に、3回連続正解で「完璧」とする
export const MASTERED_BOX = 3
export const KANJI_INTERVAL_DAYS = [0, 2, 4, 14] // 段階ごとの復習間隔（日）。完璧になったあとは14日あけて確認する
export const KANJI_LEVELS = [BOX_LEVELS[0], BOX_LEVELS[1], BOX_LEVELS[2], BOX_LEVELS[4]] // 未正解・1回・2回連続・完璧
export function boxOf(row) {
  if (row.last_correct === false || row.last_correct === null) return 0
  return Math.min(row.streak_count, MASTERED_BOX)
}

export const MODES = { read: '読み', write: '書き取り' }
export const NEW_PER_DAY = 3 // 1日に新しく出す漢字の数の初期値（読み＋書きで1字につき2問）
const REVIEW_LIMIT = 12 // 1日にくり返す復習の最大数（管理画面の設定で変えられる。これは初期値）
export const WEAK_WRONG_COUNT = 2 // 間違いがこの回数以上で、まだ完璧でないものを「にがて」とする
const WEAK_LIMIT = 15
export const PRINT_MAX = 40

export const progressKey = (kanjiId, mode) => `${kanjiId}:${mode}`
export const progressMap = (rows) => new Map(rows.map((r) => [progressKey(r.kanji_id, r.mode), r]))

const boxOfRow = (row) => (row ? boxOf(row) : 0)

function daysSince(iso, now) {
  return Math.floor((now - new Date(iso)) / (1000 * 60 * 60 * 24))
}

// 漢字1字の定着度（読みと書きの低い方）。まだ一度も答えていないときは null
export function kanjiLevel(kanjiId, pmap) {
  const r = pmap.get(progressKey(kanjiId, 'read'))
  const w = pmap.get(progressKey(kanjiId, 'write'))
  if (!r && !w) return null
  return Math.min(boxOfRow(r), boxOfRow(w))
}

export const countMastered = (items, pmap) => items.filter((k) => kanjiLevel(k.id, pmap) === MASTERED_BOX).length

// 今日の分：復習の時期が来た問題（定着度の低い順）→ 新しい漢字（番号順）
export function buildTodayCards(items, pmap, now = new Date(), newCount = NEW_PER_DAY, reviewLimit = REVIEW_LIMIT) {
  const due = []
  const started = new Set()
  items.forEach((k) => {
    ;['read', 'write'].forEach((mode) => {
      const row = pmap.get(progressKey(k.id, mode))
      if (row) started.add(k.id)
    })
  })
  items.forEach((k) => {
    if (!started.has(k.id)) return
    ;['read', 'write'].forEach((mode) => {
      const row = pmap.get(progressKey(k.id, mode))
      if (!row) { due.push({ kanji: k, mode, box: 0, at: 0 }); return } // 片方だけ未回答
      const box = boxOf(row)
      if (!row.last_answered_at || daysSince(row.last_answered_at, now) >= KANJI_INTERVAL_DAYS[box]) {
        due.push({ kanji: k, mode, box, at: row.last_answered_at ? new Date(row.last_answered_at).getTime() : 0 })
      }
    })
  })
  due.sort((a, b) => a.box - b.box || a.at - b.at)
  const reviews = due.slice(0, reviewLimit)
  const fresh = items.filter((k) => !started.has(k.id)).slice(0, newCount)
  const news = fresh.flatMap((k) => [{ kanji: k, mode: 'read' }, { kanji: k, mode: 'write' }])
  return { cards: [...reviews, ...news].map(({ kanji, mode }) => ({ kanji, mode })), reviewCount: reviews.length, newCount: fresh.length, dueTotal: due.length }
}

// にがてな字：間違いが多く、まだ完璧でない問題
export function buildWeakCards(items, pmap) {
  const cards = []
  items.forEach((k) => {
    ;['read', 'write'].forEach((mode) => {
      const row = pmap.get(progressKey(k.id, mode))
      if (!row) return
      const weak = (row.wrong_count >= WEAK_WRONG_COUNT || row.last_correct === false) && boxOf(row) < MASTERED_BOX
      if (weak) cards.push({ kanji: k, mode, wrong: row.wrong_count || 0 })
    })
  })
  cards.sort((a, b) => b.wrong - a.wrong)
  return cards
}
export const weakCardsForPractice = (items, pmap) => buildWeakCards(items, pmap).slice(0, WEAK_LIMIT).map(({ kanji, mode }) => ({ kanji, mode }))
export const weakKanjiList = (items, pmap) => {
  const seen = new Set()
  return buildWeakCards(items, pmap).map((c) => c.kanji).filter((k) => !seen.has(k.id) && seen.add(k.id))
}

export const levelColor = (level) => (level === null ? '#FFFFFF' : KANJI_LEVELS[level].color)
export const levelLabel = (level) => (level === null ? 'まだやっていない' : KANJI_LEVELS[level].label)

// ---- 書き取りテストの印刷 ----
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
const ROWS_PER_PAGE = 9
const QUESTION_CODE = (card) => `K${String(card.kanji.id).padStart(3, '0')}${card.mode === 'read' ? 'R' : 'W'}`
export const questionCode = QUESTION_CODE

// 問題文：書き取りは語をひらがなで、読みは語を漢字で示す（対象部分に線を引く）
function questionHtml(card) {
  const k = card.kanji
  const target = card.mode === 'write' ? k.reading : k.word
  return `${esc(k.before_text)}<span class="tg">${esc(target)}</span>${esc(k.after_text)}`
}

function answerAreaHtml(card) {
  if (card.mode === 'read') return '<div class="rd">読み（　　　　　　　　　　）</div>'
  const boxes = Array.from(card.kanji.word).map(() => '<span class="sq"></span>').join('')
  return `<div class="wr">${boxes}</div>`
}

export function buildPrintHtml(cards, { title = '漢字テスト', dateText = '' } = {}) {
  const pages = []
  for (let i = 0; i < cards.length; i += ROWS_PER_PAGE) pages.push(cards.slice(i, i + ROWS_PER_PAGE))
  const questionPages = pages.map((page, pi) => `
<section class="page">
  <div class="head"><b>${esc(title)}</b><span>${esc(dateText)}　名前（　　　　　　　　）</span></div>
  ${page.map((c, i) => `
  <div class="q">
    <div class="no">${pi * ROWS_PER_PAGE + i + 1}</div>
    <div class="body"><div class="s"><small>${c.mode === 'write' ? '漢字で書こう' : '読みをかこう'}</small><br>${questionHtml(c)}</div>${answerAreaHtml(c)}</div>
    <div class="mark"><div class="mk"></div><small>${questionCode(c)}</small></div>
  </div>`).join('')}
  <div class="foot">採点の ○ × は、右のわくに書いてね。</div>
</section>`).join('')
  const answerRows = cards.map((c, i) => `<tr><td>${i + 1}</td><td>${questionCode(c)}</td><td>${c.mode === 'write' ? '書き取り' : '読み'}</td><td class="ans">${esc(c.mode === 'write' ? c.kanji.word : c.kanji.reading)}</td><td>${esc(c.kanji.before_text)}【${esc(c.mode === 'write' ? c.kanji.reading : c.kanji.word)}】${esc(c.kanji.after_text)}</td></tr>`).join('')
  const answerPage = `
<section class="page">
  <div class="head"><b>${esc(title)}　こたえ（保護者用）</b><span>${esc(dateText)}</span></div>
  <table><thead><tr><th>No.</th><th>コード</th><th>種類</th><th>こたえ</th><th>問題文</th></tr></thead><tbody>${answerRows}</tbody></table>
</section>`
  return `<style>
@page{size:A4;margin:14mm}
*{box-sizing:border-box}
body{margin:0;font-family:"Hiragino Kaku Gothic ProN","Noto Sans JP","Yu Gothic",sans-serif;color:#222;background:#fff}
.page{page-break-after:always;width:182mm;margin:0 auto;padding:4mm 0}
.page:last-child{page-break-after:auto}
.head{display:flex;justify-content:space-between;align-items:baseline;border-bottom:2px solid #333;padding-bottom:3mm;margin-bottom:4mm;font-size:12pt}
.head b{font-size:16pt}
.q{display:flex;gap:4mm;align-items:stretch;border-bottom:1px dashed #aaa;padding:3mm 0;height:27mm}
.no{width:8mm;font-weight:700;font-size:13pt;padding-top:1mm}
.body{flex:1}
.s{font-size:14pt;line-height:1.5}
.s small{font-size:8pt;color:#777}
.tg{border-bottom:2px solid #333;font-weight:700;padding:0 1mm}
.wr{display:flex;gap:2mm;margin-top:1.5mm}
.sq{display:inline-block;width:12mm;height:12mm;border:1px solid #555;background:linear-gradient(#bbb,#bbb) center/1px 100% no-repeat,linear-gradient(#bbb,#bbb) center/100% 1px no-repeat}
.rd{margin-top:3mm;font-size:12pt;color:#555}
.mark{width:18mm;text-align:center}
.mk{width:14mm;height:14mm;border:1.5px solid #c00;border-radius:2mm;margin:0 auto 1mm}
.mark small{font-size:6.5pt;color:#999}
.foot{margin-top:3mm;font-size:8pt;color:#777;text-align:right}
table{width:100%;border-collapse:collapse;font-size:10pt}
th,td{border:1px solid #bbb;padding:1.5mm 2mm;text-align:left}
.ans{font-weight:700;font-size:12pt}
</style>${questionPages}${answerPage}`
}

// 印刷用の新しいタブを開く（ボタンを押した直後に呼ぶこと。ポップアップがブロックされると false）
export function openPrintWindow(html, title = '漢字テスト') {
  const w = window.open('', '_blank')
  if (!w) return false
  const iosOtherBrowser = /CriOS|FxiOS|EdgiOS|OPiOS/.test(navigator.userAgent)
  w.document.open()
  w.document.write(`<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(title)}</title>
<style>.tip{padding:10px 12px;background:#FFF6D8;font:14px/1.6 sans-serif;color:#5A5749}.tip button{margin-top:6px;padding:10px 16px;font:inherit;font-weight:700}@media print{.tip{display:none!important}}</style></head><body>
<div class="tip">${iosOtherBrowser ? '印刷するには、ブラウザの共有ボタン（□↑）から「印刷」を選んでください。PDFで保存もできます。' : '印刷の画面が開かないときは、下のボタンを押してください。'}<br><button onclick="window.print()">印刷する</button></div>
${html}</body></html>`)
  w.document.close()
  if (!iosOtherBrowser) setTimeout(() => { try { w.focus(); w.print() } catch (e) { console.error(e) } }, 500)
  return true
}
