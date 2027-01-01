// 紙の問題集の「間違い直し」プリント（縦書き・B5・1枚20問・答えは別紙）のHTMLを作る。
// items: [{ id, before_text, target_text, after_text, answer }]
const PER_PAGE = 20
const ANS_ROWS = 28 // 横書きの答えの別紙：1列に並べる行数
const ANS_ROW_MM = 7.5
const PER_PAGE_H = 15 // 横書き（社会など）は1枚15問
const PER_PAGE_SCI = 40 // 理科は文字を小さくして、高さが許す限り詰める（上限）
const PER_ROW = 10

import { isHorizontalWorkbook, isScienceWorkbook } from './workbookApi'

// 各ページ上端の小さな1行ヘッダ（出題中の問題集の内容）。紙が混ざっても分かるように全ページに入れる
const md = (d) => new Date(d || Date.now()).toLocaleDateString('ja-JP', { month: 'numeric', day: 'numeric' })
const headerBase = (o = {}) => o.header || `${md(o.date)} ${o.title || ''}`.trim()
const hdr = (base, ans = false) => `<div class="phdr">${esc(base)}${ans ? '　【答え（保護者用）】' : ''}</div>`
const HDR_CSS = `
.phdr { font: 7pt sans-serif; color: #444; line-height: 1.1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; border-bottom: 0.2mm solid #bbb; padding-bottom: 0.6mm; margin-bottom: 2mm; }
.sheet { position: relative; padding-top: 3.5mm; }
.sheet > .phdr { position: absolute; top: 0; left: 0; right: 0; margin: 0; }
.hdrtable { width: 170mm; border-collapse: collapse; }
.hdrtable thead td, .hdrtable tbody td { padding: 0; }
`
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

const CSS = `
@import url('https://fonts.googleapis.com/css2?family=Zen+Maru+Gothic:wght@400;500;700&display=swap');
@page { size: 182mm 257mm; margin: 6mm; }
* { box-sizing: border-box; }
body { margin: 0; font-family: 'Zen Maru Gothic', 'Hiragino Maru Gothic ProN', 'Yu Gothic', sans-serif; color: #000; }
.noprint { padding: 8px 12px; background: #eef; font: 14px sans-serif; }
.noprint button { font-size: 15px; padding: 6px 14px; margin-right: 10px; }
.noprint .count { font: 700 20px sans-serif; color: #b00; margin: 0 0 6px; }
.noprint .count small { font-size: 14px; color: #333; font-weight: 400; }
.sheet { width: 170mm; height: 244mm; page-break-after: always; display: grid; grid-template-rows: 1fr 1fr; }
.sheet:last-child { page-break-after: auto; }
.row { display: flex; flex-direction: row-reverse; justify-content: flex-start; padding-top: 2mm; }
.row + .row { border-top: 0.4mm solid #000; }
.cell { width: 17mm; display: flex; flex-direction: column; align-items: center; }
.cb { width: 4.2mm; height: 4.2mm; border: 0.3mm solid #000; }
.no { font: 10.5pt sans-serif; margin: 0.6mm 0 1.5mm; }
.text { writing-mode: vertical-rl; height: 72mm; flex: none; font-size: 11pt; line-height: 1.45; }
.text .t { text-decoration: underline; text-decoration-thickness: 0.3mm; text-underline-offset: 1.2mm; }
.box { flex: none; width: 14mm; height: 30mm; border: 0.4mm solid #000; margin-top: 2mm; }
.code { font: 6pt sans-serif; color: #888; margin-top: 0.8mm; }
.ans { padding: 6mm 4mm; }
.ans h2 { font-size: 14pt; margin: 0 0 4mm; }
.ans table { width: 100%; border-collapse: collapse; }
.ans td { padding: 1.6mm 2mm; border-bottom: 0.2mm solid #bbb; font-size: 12pt; }
.ans td.n { color: #555; font-size: 9pt; width: 10mm; }
.ans td.a { font-size: 15pt; width: 30mm; }
@media print { .noprint { display: none; } }
`

// 横書き（社会など）：1問1行。左に□と番号、真ん中に問題文、右に答えの欄
const CSS_H = `
.sheet.h { display: flex; flex-direction: column; }
.hrow { flex: 1 1 auto; display: flex; align-items: center; gap: 3mm; border-bottom: 0.3mm solid #999; padding: 0 1mm; }
.hrow:last-child { border-bottom: none; }
.hrow .cb { flex: none; }
.hrow .no { flex: none; width: 7mm; margin: 0; text-align: right; }
.hrow .text { writing-mode: horizontal-tb; height: auto; flex: 1; font-size: 11.5pt; line-height: 1.55; white-space: pre-line; }
.hrow .box { width: 46mm; height: 11mm; margin: 0; flex: none; border-width: 0 0 0.4mm 0; }
.hrow .code { flex: none; margin: 0; }
.hrow .imgs { display: flex; gap: 2mm; margin-top: 1.5mm; }
.hrow .imgs img { max-height: 38mm; max-width: 100%; object-fit: contain; border: 0.2mm solid #999; }
.hrow .tx { flex: 1; min-width: 0; }
.hrow .tx .text { flex: none; }
.ans.h { padding: 0; }
.ans-page { padding: 6mm 4mm; page-break-after: always; }
.ans-page:last-child { page-break-after: auto; }
.ans-page h2 { font-size: 14pt; margin: 0 0 4mm; }
.agrid { display: grid; grid-auto-flow: column; }
.ah { display: flex; align-items: center; gap: 2mm; border-bottom: 0.2mm solid #bbb; white-space: nowrap; overflow: hidden; }
.ah .n { color: #555; font-size: 9pt; width: 8mm; text-align: right; flex: none; }
.ah .a { font-weight: 700; }
.essays { margin-top: 5mm; }
.essays h3 { font-size: 11pt; margin: 0 0 2mm; }
.eline { display: flex; gap: 2mm; font-size: 10.5pt; line-height: 1.5; border-bottom: 0.2mm solid #bbb; padding: 1mm 0; }
.eline .n { color: #555; font-size: 9pt; width: 8mm; text-align: right; flex: none; }
.hrow.essay { flex-wrap: wrap; align-content: center; flex: 1.7; }
.hrow.essay .text { flex: 1 1 0; }
.hrow.essay .box { width: calc(100% - 12mm); height: 10mm; margin: 0 0 1mm 10mm; flex: none; }
`

// 理科だけ：文字を小さくして1枚の問題数を増やす
const CSS_SCI = `
.sheet.h.sci .hrow { gap: 2.5mm; }
.sheet.h.sci .hrow .text { font-size: 9.5pt; line-height: 1.4; }
.sheet.h.sci .hrow .no { font-size: 9pt; width: 6mm; }
.sheet.h.sci .hrow .cb { width: 3.4mm; height: 3.4mm; }
.sheet.h.sci .hrow .box { width: 40mm; height: 7mm; }
`

// 1問の高さの見積もり(mm)。選択肢などで改行が多い問題は高くなる。1枚に入る問題数は、この高さの合計で決める
const PAGE_H_MM = 236
const IMG_H_MM = 40
const imgsHtml = (p) => ((p.images || []).length ? `<div class="imgs">${p.images.map((u) => `<img src="${esc(u)}">`).join('')}</div>` : '')
function rowHeightMm(p, sci = false) {
  const base = rowHeightMm0(p, sci)
  return base + ((p.images || []).length ? IMG_H_MM : 0)
}
function rowHeightMm0(p, sci = false) {
  const lines = String(p.before_text ?? '').concat('□', p.after_text ?? '').split('\n').reduce((n, seg) => n + Math.max(1, Math.ceil(Array.from(seg).length / (sci ? 27 : 20))), 0)
  if (sci) return Math.max(8.6, lines * 5 + 2.6) + (p.kind === 'essay' ? 9 : 0)
  return Math.max(13, lines * 6.4 + 3) + (p.kind === 'essay' ? 11 : 0)
}
function pagesH(items, sci = false) {
  const pages = []
  let cur = []
  let h = 0
  items.forEach((p) => {
    const rh = rowHeightMm(p, sci)
    if (cur.length && (h + rh > PAGE_H_MM || cur.length >= (sci ? PER_PAGE_SCI : PER_PAGE_H))) { pages.push(cur); cur = []; h = 0 }
    cur.push(p)
    h += rh
  })
  if (cur.length) pages.push(cur)
  return pages
}

function sheetH(items, offset, sci = false, h = '') {
  const rows = items.map((p, i) =>
    `<div class="hrow${p.kind === 'essay' ? ' essay' : ''}" style="min-height:${rowHeightMm(p, sci).toFixed(1)}mm"><div class="cb"></div><div class="no">${offset + i + 1}</div>` +
    `<div class="tx"><div class="text">${esc(p.before_text)}<span class="t">${esc(p.target_text)}</span>${esc(p.after_text)}</div>${imgsHtml(p)}</div>` +
    `<div class="box"></div><div class="code">P${p.id}</div></div>`)
  return `<div class="sheet h${sci ? ' sci' : ''}">${h}${rows.join('')}</div>`
}

function sheet(items, offset, h = '') {
  const rows = []
  for (let r = 0; r < 2; r += 1) {
    const cells = items.slice(r * PER_ROW, (r + 1) * PER_ROW).map((p, i) => {
      const n = offset + r * PER_ROW + i + 1
      return `<div class="cell"><div class="cb"></div><div class="no">${n}</div>` +
        `<div class="text">${esc(p.before_text)}<span class="t">${esc(p.target_text)}</span>${esc(p.after_text)}</div>` +
        `<div class="box"></div><div class="code">P${p.id}</div></div>`
    })
    rows.push(`<div class="row">${cells.join('')}</div>`)
  }
  return `<div class="sheet">${h}${rows.join('')}</div>`
}

// part: 'all'＝問題＋答え／'questions'＝問題だけ／'answers'＝答え（保護者用）だけ
export function buildPrintHtml(items, { title = '間違い直し', part = 'all', ...hopt } = {}) {
  const hb = headerBase({ title, ...hopt })
  const h = hdr(hb)
  const horizontal = items.length > 0 && isHorizontalWorkbook(items[0].workbook_id)
  const sci = horizontal && isScienceWorkbook(items[0].workbook_id)
  const per = horizontal ? PER_PAGE_H : PER_PAGE
  const sheets = []
  let qPagesN = Math.ceil(items.length / per)
  if (horizontal) {
    const pgs = pagesH(items, sci)
    qPagesN = pgs.length
    let off = 0
    if (part !== 'answers') pgs.forEach((pg) => { sheets.push(sheetH(pg, off, sci, h)); off += pg.length })
  } else if (part !== 'answers') {
    for (let i = 0; i < items.length; i += per) sheets.push(sheet(items.slice(i, i + per), i, h))
  }
  // 答え（保護者用・別紙）
  // 横書き（社会など）：上から下へ、いちばん下まで行ったら右の列の上へ。1枚に入りきる数（2列=2×28問、3列=3×28問）で列数を決め、あふれたら次の枚に続ける
  const answersH = () => {
    const R = ANS_ROWS
    // 記述問題の答えは長いので、表には入れず、最後にまとめて書く
    const main = items.map((p, idx) => ({ p, n: idx + 1 })).filter((x) => x.p.kind !== 'essay')
    const essays = items.map((p, idx) => ({ p, n: idx + 1 })).filter((x) => x.p.kind === 'essay')
    const pages = []
    const total = Math.max(1, Math.ceil(main.length / (3 * R)))
    for (let pg = 0; pg < total; pg += 1) {
      const chunk = main.slice(pg * 3 * R, (pg + 1) * 3 * R)
      const cols = chunk.length <= 2 * R ? 2 : 3
      const rowsN = chunk.length <= 2 * R ? Math.max(1, Math.ceil(chunk.length / 2)) : R
      const maxLen = Math.max(1, ...chunk.map((x) => Array.from(String(x.p.answer ?? '')).length))
      const inner = 170 / cols - 13 // 答えを入れられる幅(mm)
      const pt = Math.max(8, Math.min(13, Math.floor((inner / maxLen / 0.3528) * 0.96 * 10) / 10))
      const cells = chunk.map((x) => `<div class="ah"><span class="n">${x.n}</span><span class="a" style="font-size:${pt}pt">${esc(x.p.answer)}</span></div>`).join('')
      const last = pg === total - 1
      const essayHtml = last && essays.length
        ? `<div class="essays"><h3>記述問題の答え</h3>${essays.map((x) => `<div class="eline"><span class="n">${x.n}</span><span>${esc(x.p.answer)}</span></div>`).join('')}</div>`
        : ''
      pages.push(`<div class="ans-page">${hdr(hb, true)}<h2>こたえ（保護者用）${total > 1 ? `　${pg + 1}／${total}` : ''}</h2>` +
        `<div class="agrid" style="grid-template-columns:repeat(${cols},1fr);grid-template-rows:repeat(${rowsN},${ANS_ROW_MM}mm)">${cells}</div>${essayHtml}</div>`)
    }
    return `<div class="ans h">${pages.join('')}</div>`
  }
  // 漢字：4列
  const cols = 4
  const perCol = Math.ceil(items.length / cols)
  const trs = []
  for (let r = 0; r < perCol; r += 1) {
    let tds = ''
    for (let c = 0; c < cols; c += 1) {
      const idx = c * perCol + r
      const p = items[idx]
      tds += p ? `<td class="n">${idx + 1}</td><td class="a">${esc(p.answer)}</td>` : '<td></td><td></td>'
    }
    trs.push(`<tr>${tds}</tr>`)
  }
  const answers = horizontal ? answersH() : `<div class="ans">${hdr(hb, true)}<h2>こたえ（保護者用）</h2><table>${trs.join('')}</table></div>`
  const qPages = qPagesN
  const aPages = horizontal ? Math.max(1, Math.ceil(items.filter((p) => p.kind !== 'essay').length / (3 * ANS_ROWS))) : 1
  const info = part === 'questions'
    ? { n: qPages, small: `問題 ${qPages}枚・${items.length}問・答えは付きません`, note: `全${qPages}枚が問題です。` }
    : part === 'answers'
      ? { n: aPages, small: `答え（保護者用）${aPages}枚・${items.length}問・問題は付きません`, note: '答え（保護者用）だけのプリントです。' }
      : { n: qPages + aPages, small: `問題 ${qPages}枚 ＋ 答え（保護者用）${aPages}枚・${items.length}問`, note: `1〜${qPages}枚目が問題、最後の${aPages}枚が答え（保護者用）です。` }
  return `<!doctype html><html lang="ja"><head><meta charset="utf-8"><title>${esc(title)}</title><style>${CSS}${horizontal ? CSS_H : ''}${sci ? CSS_SCI : ''}${HDR_CSS}</style></head><body>` +
    `<div class="noprint"><div class="count">印刷する枚数：合計 ${info.n}枚 <small>（${info.small}）</small></div><button id="pbtn" type="button">印刷する</button><button id="sbtn" type="button">HTMLを保存</button><span id="pmsg" style="color:#b00;margin-right:10px"></span>${info.note}印刷の設定は「B5・縦・余白なし／最小・拡大縮小100%」にしてください。</div>` +
    sheets.join('') + (part === 'questions' ? '' : answers) + PRINT_SCRIPT + '</body></html>'
}


// 印刷ボタンの動き。インラインの onclick ではなく、ページ内のスクリプトで登録する。
// 印刷が始まらない環境（アプリ内ブラウザなど）のために、Ctrl+P の案内と「HTMLを保存」（保存して普通のブラウザで開けば印刷できる）を付ける。
const PRINT_SCRIPT = `<script>
(function () {
  var msg = document.getElementById('pmsg');
  // 枚数が多いと Chrome の印刷プレビューが止まることがあるので、4枚ずつに分けて印刷できるようにする
  var sheets = Array.prototype.slice.call(document.querySelectorAll('.sheet'));
  var ans = document.querySelector('.ans');
  var cnt = document.querySelector('.noprint .count');
  // 用紙の選択。B5用紙で止まるプリンタのために、A4用紙の中央にB5の大きさで並べる方法を用意する
  var pg = document.createElement('style');
  document.head.appendChild(pg);
  var psel = document.createElement('select');
  psel.style.cssText = 'font-size:15px;padding:5px;margin-right:10px';
  psel.innerHTML = '<option value="b5">B5の用紙に印刷</option><option value="a4">A4の用紙に印刷（B5の大きさで中央に）</option>';
  psel.addEventListener('change', function () {
    pg.textContent = psel.value === 'a4' ? '@page { size: A4 portrait; margin: 26mm 20mm; }' : '';
  });
  document.getElementById('pbtn').parentNode.insertBefore(psel, document.getElementById('pbtn'));
  var STEP = 4;
  if (sheets.length > STEP) {
    var sel = document.createElement('select');
    sel.style.cssText = 'font-size:15px;padding:5px;margin-right:10px';
    var add = function (v, t) { var o = document.createElement('option'); o.value = v; o.textContent = t; sel.appendChild(o) };
    for (var i = 0; i < sheets.length; i += STEP) add(i, (i + 1) + '〜' + Math.min(i + STEP, sheets.length) + '枚目を印刷' + (ans && i + STEP >= sheets.length ? '（答え付き）' : ''));
    add('all', 'すべて（' + sheets.length + '枚）を一度に印刷');
    var apply = function () {
      var from = sel.value === 'all' ? 0 : +sel.value, to = sel.value === 'all' ? sheets.length : Math.min(from + STEP, sheets.length);
      sheets.forEach(function (sh, k) { sh.style.display = k >= from && k < to ? '' : 'none' });
      if (ans) ans.style.display = to >= sheets.length ? '' : 'none';
      var n = to - from + (ans && to >= sheets.length ? 1 : 0);
      if (cnt && cnt.firstChild) cnt.firstChild.nodeValue = '印刷する枚数：合計 ' + n + '枚 ';
    };
    sel.value = 'all'; // 初期表示は「すべて」
    sel.addEventListener('change', apply);
    document.getElementById('pbtn').parentNode.insertBefore(sel, document.getElementById('pbtn'));
    apply();
  }
  document.getElementById('pbtn').addEventListener('click', function () {
    msg.textContent = '';
    try { window.focus(); (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(function () { window.print() }) } catch (e) { msg.textContent = '印刷を始められませんでした。Ctrl+P を押すか、「HTMLを保存」して Chrome / Edge で開いてください。' }
  });
  document.getElementById('sbtn').addEventListener('click', function () {
    var html = '<!doctype html>' + document.documentElement.outerHTML;
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([html], { type: 'text/html;charset=utf-8' }));
    a.download = (document.title || 'print').replace(/[\\/:*?"<>|]/g, '_') + '.html';
    document.body.appendChild(a); a.click(); a.remove();
    msg.textContent = '保存しました。Chrome / Edge で開いて「印刷する」を押してください。';
  });
})();
</script>`

// 印刷用の窓にHTMLを表示する。about:blank に document.write するより、本物のURL(blob)で開くほうが印刷が安定する。
// 窓が開けない（ポップアップ禁止・アプリ内ブラウザなど）ときは、HTMLファイルとして保存する。
function showHtml(html, title, win) {
  const url = URL.createObjectURL(new Blob([html], { type: 'text/html;charset=utf-8' }))
  const w = win || window.open(url, '_blank')
  if (win) win.location.href = url
  if (!w) {
    const a = document.createElement('a')
    a.href = url
    a.download = `${String(title || 'print').replace(/[\\/:*?"<>|]/g, '_')}.html`
    document.body.appendChild(a); a.click(); a.remove()
    throw new Error('印刷用のウィンドウが開けませんでした。代わりにHTMLファイルを保存しました。Chrome / Edge で開いて「印刷する」を押してください。')
  }
  setTimeout(() => URL.revokeObjectURL(url), 10 * 60 * 1000)
}

// 非同期の処理のあとでも開けるように、先に openBlankWindow() で窓を開けておき、あとから渡してもよい
export const openBlankWindow = () => window.open('', '_blank')

export function openPrintWindow(items, options, win) {
  showHtml(buildPrintHtml(items, options), options?.title, win)
}

// ---- 練習用プリント ----
// 問題文の【】に答えを入れた正しい文章（答えは強調）と、答えを6回書く箱を並べる。B5縦（182×257mm）・縦書き・1枚6問（3列×2段、右から左）。箱は12mm角で一定（答えが5文字までは縦に収まり、それ以上は折り返す）。
// items: [{ id, before_text, after_text, answer }]
const PRACTICE_MAX_PER_ROW = 4
const SHEET_W = 170 // 紙の幅（mm）
const ITEM_W_NARROW = 41.5 // 答えが3文字以下の問題の幅
const ITEM_W_WIDE = 55.5 // 答えが4文字以上の問題の幅

const PRACTICE_CSS = `
@import url('https://fonts.googleapis.com/css2?family=Zen+Maru+Gothic:wght@400;500;700&display=swap');
@page { size: 182mm 257mm; margin: 6mm; }
* { box-sizing: border-box; }
body { margin: 0; font-family: 'Zen Maru Gothic', 'Hiragino Maru Gothic ProN', 'Yu Gothic', sans-serif; color: #000; }
.noprint { padding: 8px 12px; background: #eef; font: 14px sans-serif; }
.noprint button { font-size: 15px; padding: 6px 14px; margin-right: 10px; }
.noprint .count { font: 700 20px sans-serif; color: #b00; margin: 0 0 6px; }
.noprint .count small { font-size: 14px; color: #333; font-weight: 400; }
.sheet { width: 170mm; height: 245mm; page-break-after: always; display: grid; grid-template-rows: 1fr 1fr; }
.sheet:last-child { page-break-after: auto; }
.row { display: flex; flex-direction: row-reverse; justify-content: flex-start; padding-top: 1mm; }
.row + .row { border-top: 0.4mm solid #000; }
.item { display: flex; flex-direction: row-reverse; align-items: flex-start; gap: 2.5mm; padding: 0 1.5mm; }
.side { width: 9mm; display: flex; flex-direction: column; align-items: center; flex: none; }
.no { font: 10.5pt sans-serif; margin-bottom: 1.5mm; }
.text { writing-mode: vertical-rl; flex: none; height: 108mm; font-size: 13pt; line-height: 1.6; }
.text .a { font-weight: 700; font-size: 15pt; background: #e6e6e6; padding: 0.8mm 0; text-decoration: underline; text-decoration-thickness: 0.5mm; text-underline-offset: 1.2mm; }
.code { font: 6pt sans-serif; color: #888; margin-top: 0.8mm; }
.text ruby { ruby-position: over; }
.text .a { text-underline-position: left; }
.text rt { font-size: 6pt; font-weight: 400; text-decoration: none; line-height: 1; }
.boxes { display: flex; flex-direction: column; gap: 2mm; }
.boxes.two { flex-direction: row-reverse; gap: 2.5mm; }
.stack { display: flex; flex-direction: column; gap: 2mm; }
.brow { display: flex; flex-direction: row-reverse; gap: 2.5mm; }
.grp { display: flex; flex-direction: column; flex-wrap: wrap; max-height: 74mm; align-content: flex-start; }
.c { border: 0.4mm solid #000; margin-top: -0.4mm; }
.grp .c:first-child { margin-top: 0; }
@media print { .noprint { display: none; } }
`

// 答えのルビ：読み（target_text）のカタカナをひらがなに直し、答えの末尾の送りがなと読みの末尾が同じなら、その分を除いた漢字部分だけにルビを付ける
const toHira = (s) => String(s ?? '').replace(/[\u30A1-\u30F6]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60))
export function rubyAnswer(answer, target) {
  const a = String(answer ?? '')
  const r = toHira(String(target ?? '').trim())
  if (!a || !r || !/[\u3041-\u3096]/.test(r)) return esc(a) // 読みが無い（社会などの空欄）ときはルビなし
  let base = a
  let yomi = r
  const okuri = (a.match(/[\u3041-\u3096]+$/) || [''])[0]
  if (okuri && r.endsWith(okuri) && r.length > okuri.length) {
    base = a.slice(0, a.length - okuri.length)
    yomi = r.slice(0, r.length - okuri.length)
    return `<ruby>${esc(base)}<rt>${esc(yomi)}</rt></ruby>${esc(okuri)}`
  }
  return `<ruby>${esc(base)}<rt>${esc(yomi)}</rt></ruby>`
}

export function buildPracticeHtml(allItems, { title = '練習用プリント', ...hopt } = {}) {
  const h = hdr(headerBase({ title, ...hopt }))
  const items = allItems.filter((p) => p.kind !== 'essay') // 記述問題は練習用プリントに入れない
  // 1問ぶんの部品。3文字以下の答えは「縦に3回×横に2列」（幅が小さい）、4文字以上は「横3列×縦2段」（幅が広い）
  const cellOf = (p, n) => {
    const len = Math.max(1, Array.from(String(p.answer ?? '')).length)
    const size = 12 // 1マスの大きさ（mm）。答えの文字数によらず一定
    const grp = `<div class="grp">${`<div class="c" style="width:${size}mm;height:${size}mm"></div>`.repeat(len)}</div>`
    const narrow = len <= 3
    const boxes = narrow
      ? `<div class="boxes two">${`<div class="stack">${grp.repeat(3)}</div>`.repeat(2)}</div>`
      : `<div class="boxes">${`<div class="brow">${grp.repeat(3)}</div>`.repeat(2)}</div>`
    const w = narrow ? ITEM_W_NARROW : ITEM_W_WIDE
    return {
      w,
      html: `<div class="item" style="width:${w}mm"><div class="side"><div class="no">${n}</div>` +
        `<div class="text">${esc(p.before_text)}<span class="a">${rubyAnswer(p.answer, p.target_text)}</span>${esc(p.after_text)}</div>` +
        `<div class="code">P${p.id}</div></div>${boxes}</div>`
    }
  }
  // 左から（紙の右から）順に詰め、横幅に収まらなくなったら次の段へ。1枚は2段
  const rows = []
  let cur = null
  let used = 0
  items.forEach((p, idx) => {
    const c = cellOf(p, idx + 1)
    if (!cur || used + c.w > SHEET_W || cur.length >= PRACTICE_MAX_PER_ROW) { cur = []; rows.push(cur); used = 0 }
    cur.push(c.html)
    used += c.w
  })
  const sheets = []
  for (let r = 0; r < rows.length; r += 2) {
    const two = rows.slice(r, r + 2).map((cells) => `<div class="row">${cells.join('')}</div>`)
    sheets.push(`<div class="sheet">${h}${two.join('')}</div>`)
  }
  return `<!doctype html><html lang="ja"><head><meta charset="utf-8"><title>${esc(title)}</title><style>${PRACTICE_CSS}${HDR_CSS}</style></head><body>` +
    `<div class="noprint"><div class="count">印刷する枚数：合計 ${sheets.length}枚 <small>（${items.length}問・B5・答えの別紙はありません）</small></div><button id="pbtn" type="button">印刷する</button><button id="sbtn" type="button">HTMLを保存</button><span id="pmsg" style="color:#b00;margin-right:10px"></span>太字の答えを見ながら、左の箱に6回書いて練習します（右の列から順に）。印刷の設定は「B5・縦・余白なし／最小・拡大縮小100%」にしてください。</div>` +
    sheets.join('') + PRINT_SCRIPT + '</body></html>'
}

// 横書きの練習用プリント（社会など）：答えを埋めた文（答えは【】）の下に、答えを4回書くマス目。答えの文字数でマスの大きさ・並べ方を変える
const PRACTICE_H_CSS = `
@import url('https://fonts.googleapis.com/css2?family=Zen+Maru+Gothic:wght@400;500;700&display=swap');
@page { size: 182mm 257mm; margin: 6mm; }
* { box-sizing: border-box; }
body { margin: 0; font-family: 'Zen Maru Gothic', 'Hiragino Maru Gothic ProN', 'Yu Gothic', sans-serif; color: #000; }
.noprint { padding: 8px 12px; background: #eef; font: 14px sans-serif; }
.noprint button { font-size: 15px; padding: 6px 14px; margin-right: 10px; }
.noprint .count { font: 700 20px sans-serif; color: #b00; margin: 0 0 6px; }
.noprint .count small { font-size: 14px; color: #333; font-weight: 400; }
.pages { width: 170mm; }
.pi { break-inside: avoid; page-break-inside: avoid; padding: 3mm 0 3.5mm; border-bottom: 0.3mm solid #999; }
.pi .line { display: flex; gap: 2.5mm; align-items: flex-start; }
.pi .no { font: 10.5pt sans-serif; flex: none; width: 7mm; text-align: right; padding-top: 0.6mm; }
.pi .text { flex: 1; font-size: 12.5pt; line-height: 1.6; white-space: pre-line; }
.pi .text b { font-size: 13.5pt; }
.pi .imgs { display: flex; gap: 2mm; margin-top: 1.5mm; }
.pi .imgs img { max-height: 34mm; max-width: 100%; object-fit: contain; border: 0.2mm solid #999; }
.pi .code { font: 6pt sans-serif; color: #888; flex: none; padding-top: 1.5mm; }
.rows { margin: 2mm 0 0 9.5mm; display: flex; flex-direction: column; gap: 1.8mm; }
.rep-row { display: flex; gap: 0; }
.rep { display: flex; flex-wrap: wrap; max-width: 100%; }
.rep + .rep { margin-left: 5mm; }
.c { border: 0.4mm solid #000; margin-left: -0.4mm; margin-top: -0.4mm; }
.rep .c:first-child { margin-left: 0; }
@media print { .noprint { display: none; } }
`

// 先頭の【語群…】【下線の語が…】などの案内は、答えを埋めた文には要らないので外す
const stripLead = (t) => String(t ?? '').replace(/^【[^】]*】/, '')

// 理科だけ：文字とマスを小さくして1枚の問題数を増やす
const PRACTICE_SCI_CSS = `
.pi { padding: 1.8mm 0 2.2mm; }
.pi .text { font-size: 10pt; line-height: 1.5; }
.pi .text b { font-size: 11pt; }
.pi .no { font-size: 9pt; }
.rows { margin: 1.2mm 0 0 9.5mm; gap: 1mm; }
`

export function buildPracticeHtmlH(allItems, { title = '練習用プリント', ...hopt } = {}) {
  const h = hdr(headerBase({ title, ...hopt }))
  const sci = allItems.length > 0 && isScienceWorkbook(allItems[0].workbook_id)
  const items = allItems.filter((p) => p.kind !== 'essay') // 記述問題は練習用プリントに入れない
  const WIDTH = 160.5 // マス目に使える幅(mm)
  const cells = items.map((p, i) => {
    // 答えが○（下線の語が正しい問題）のときは、もとの語を答えとして埋める
    const word = String(p.answer).trim() === '○' ? p.target_text : p.answer
    const chars = Array.from(String(word ?? '').replace(/\s/g, ''))
    const len = Math.max(1, chars.length)
    const size = sci ? (len <= 6 ? 7.5 : len <= 12 ? 6.5 : 6) : (len <= 6 ? 10 : len <= 12 ? 9 : 8) // 1マスの大きさ(mm)
    const perRow = Math.max(1, Math.floor((WIDTH + 5) / (len * size + 5))) // 1行に並べる回数
    const reps = Math.min(4, perRow)
    const rowsN = Math.ceil(4 / reps)
    const box = `<div class="c" style="width:${size}mm;height:${size}mm"></div>`
    const rep = `<div class="rep">${box.repeat(len)}</div>`
    const rows = Array.from({ length: rowsN }, (_, r) => `<div class="rep-row">${rep.repeat(Math.min(reps, 4 - r * reps))}</div>`).join('')
    return `<div class="pi"><div class="line"><div class="no">${i + 1}</div>` +
      `<div class="text">${esc(stripLead(p.before_text))}<b>【${esc(word)}】</b>${esc(p.after_text)}${imgsHtml(p)}</div>` +
      `<div class="code">P${p.id}</div></div><div class="rows">${rows}</div></div>`
  })
  return `<!doctype html><html lang="ja"><head><meta charset="utf-8"><title>${esc(title)}</title><style>${PRACTICE_H_CSS}${sci ? PRACTICE_SCI_CSS : ''}${HDR_CSS}</style></head><body>` +
    `<div class="noprint"><div class="count">練習用プリント：${items.length}問 <small>（B5・答えの別紙はありません）</small></div><button id="pbtn" type="button">印刷する</button><button id="sbtn" type="button">HTMLを保存</button><span id="pmsg" style="color:#b00;margin-right:10px"></span>【　】の答えを見ながら、下のマスに4回ずつ書いて練習します。印刷の設定は「B5・縦・余白なし／最小・拡大縮小100%」にしてください。</div>` +
    `<table class="hdrtable"><thead><tr><td>${h}</td></tr></thead><tbody><tr><td><div class="pages">${cells.join('')}</div></td></tr></tbody></table>` + PRINT_SCRIPT + '</body></html>'
}

export function openPracticeWindow(items, options, win) {
  if (!items.some((p) => p.kind !== 'essay')) throw new Error('練習用プリントにできる問題がありません（記述問題は練習用プリントに入りません）')
  const horizontal = items.length > 0 && isHorizontalWorkbook(items[0].workbook_id)
  showHtml((horizontal ? buildPracticeHtmlH : buildPracticeHtml)(items, options), options?.title, win)
}
