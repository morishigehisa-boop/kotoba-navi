// 紙の問題集の「間違い直し」プリント（縦書き・A4・1枚20問・答えは別紙）のHTMLを作る。
// items: [{ id, before_text, target_text, after_text, answer }]
const PER_PAGE = 20
const PER_ROW = 10

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

const CSS = `
@page { size: A4 portrait; margin: 8mm; }
* { box-sizing: border-box; }
body { margin: 0; font-family: "Hiragino Mincho ProN","Yu Mincho","Noto Serif JP","IPAexMincho",serif; color: #000; }
.noprint { padding: 8px 12px; background: #eef; font: 14px sans-serif; }
.noprint button { font-size: 15px; padding: 6px 14px; margin-right: 10px; }
.sheet { width: 194mm; height: 280mm; page-break-after: always; display: grid; grid-template-rows: 1fr 1fr; }
.sheet:last-child { page-break-after: auto; }
.row { display: flex; flex-direction: row-reverse; justify-content: flex-start; padding-top: 2mm; }
.row + .row { border-top: 0.4mm solid #000; }
.cell { width: 19.4mm; display: flex; flex-direction: column; align-items: center; }
.cb { width: 4.2mm; height: 4.2mm; border: 0.3mm solid #000; }
.no { font: 10.5pt sans-serif; margin: 0.6mm 0 1.5mm; }
.text { writing-mode: vertical-rl; height: 86mm; flex: none; font-size: 12.5pt; line-height: 1.6; }
.text .t { text-decoration: underline; text-decoration-thickness: 0.3mm; text-underline-offset: 1.2mm; }
.box { flex: none; width: 15mm; height: 34mm; border: 0.4mm solid #000; margin-top: 2mm; }
.code { font: 6pt sans-serif; color: #888; margin-top: 0.8mm; }
.ans { padding: 6mm 4mm; font-family: sans-serif; }
.ans h2 { font-size: 14pt; margin: 0 0 4mm; }
.ans table { width: 100%; border-collapse: collapse; }
.ans td { padding: 1.6mm 2mm; border-bottom: 0.2mm solid #bbb; font-size: 12pt; }
.ans td.n { color: #555; font-size: 9pt; width: 10mm; }
.ans td.a { font-size: 15pt; width: 30mm; }
@media print { .noprint { display: none; } }
`

function sheet(items, offset) {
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
  return `<div class="sheet">${rows.join('')}</div>`
}

export function buildPrintHtml(items, { title = '間違い直し' } = {}) {
  const sheets = []
  for (let i = 0; i < items.length; i += PER_PAGE) sheets.push(sheet(items.slice(i, i + PER_PAGE), i))
  // 答え（保護者用・別紙）：4列
  const cols = 4
  const per = Math.ceil(items.length / cols)
  const trs = []
  for (let r = 0; r < per; r += 1) {
    let tds = ''
    for (let c = 0; c < cols; c += 1) {
      const idx = c * per + r
      const p = items[idx]
      tds += p ? `<td class="n">${idx + 1}</td><td class="a">${esc(p.answer)}</td>` : '<td></td><td></td>'
    }
    trs.push(`<tr>${tds}</tr>`)
  }
  const answers = `<div class="ans"><h2>こたえ（保護者用）</h2><table>${trs.join('')}</table></div>`
  return `<!doctype html><html lang="ja"><head><meta charset="utf-8"><title>${esc(title)}</title><style>${CSS}</style></head><body>` +
    `<div class="noprint"><button onclick="window.print()">印刷する</button>1〜${Math.ceil(items.length / PER_PAGE)}枚目が問題、最後の1枚が答え（保護者用）です。印刷の設定は「A4・縦・余白なし／最小・拡大縮小100%」にしてください。</div>` +
    sheets.join('') + answers + '</body></html>'
}

// 非同期の処理のあとでも開けるように、先に openBlankWindow() で窓を開けておき、あとから渡してもよい
export const openBlankWindow = () => window.open('', '_blank')

export function openPrintWindow(items, options, win) {
  const w = win || window.open('', '_blank')
  if (!w) throw new Error('印刷用のウィンドウが開けませんでした（ポップアップを許可してください）')
  w.document.open()
  w.document.write(buildPrintHtml(items, options))
  w.document.close()
}

// ---- 練習用プリント ----
// 問題文の【】に答えを入れた正しい文章（答えは強調）と、答えを6回書く箱を並べる。A4縦・1枚9問・よこ書き。
// items: [{ id, before_text, after_text, answer }]
const PRACTICE_PER_PAGE = 9
const PRACTICE_TIMES = 6

const PRACTICE_CSS = `
@page { size: A4 portrait; margin: 8mm; }
* { box-sizing: border-box; }
body { margin: 0; font-family: "Hiragino Mincho ProN","Yu Mincho","Noto Serif JP","IPAexMincho",serif; color: #000; }
.noprint { padding: 8px 12px; background: #eef; font: 14px sans-serif; }
.noprint button { font-size: 15px; padding: 6px 14px; margin-right: 10px; }
.sheet { width: 194mm; height: 280mm; page-break-after: always; display: flex; flex-direction: column; }
.sheet:last-child { page-break-after: auto; }
.item { flex: 1; display: flex; flex-direction: column; justify-content: center; padding: 1mm 0; }
.item + .item { border-top: 0.3mm solid #999; }
.line { display: flex; align-items: baseline; gap: 3mm; margin-bottom: 2.4mm; }
.no { font: 11pt sans-serif; min-width: 8mm; }
.sent { font-size: 14pt; line-height: 1.5; flex: 1; }
.sent .a { font-weight: 700; font-size: 17pt; text-decoration: underline; text-decoration-thickness: 0.5mm; text-underline-offset: 1.2mm; background: #e6e6e6; padding: 0 0.8mm; }
.code { font: 6pt sans-serif; color: #888; }
.boxes { display: flex; gap: 3mm; padding-left: 11mm; }
.grp { display: flex; }
.c { border: 0.4mm solid #000; margin-left: -0.4mm; }
.grp .c:first-child { margin-left: 0; }
@media print { .noprint { display: none; } }
`

export function buildPracticeHtml(items, { title = '練習用プリント' } = {}) {
  const sheets = []
  for (let i = 0; i < items.length; i += PRACTICE_PER_PAGE) {
    const rows = items.slice(i, i + PRACTICE_PER_PAGE).map((p, k) => {
      const len = Math.max(1, Array.from(String(p.answer ?? '')).length)
      // 6回分の箱が1行に収まるよう、文字数が多いときは1マスを小さくする（最大11mm）
      const size = Math.min(11, Math.floor((182 - (PRACTICE_TIMES - 1) * 3) / (PRACTICE_TIMES * len) * 10) / 10)
      const grp = `<div class="grp">${`<div class="c" style="width:${size}mm;height:${size}mm"></div>`.repeat(len)}</div>`
      return `<div class="item"><div class="line"><span class="no">${i + k + 1}</span>` +
        `<span class="sent">${esc(p.before_text)}<span class="a">${esc(p.answer)}</span>${esc(p.after_text)}</span>` +
        `<span class="code">P${p.id}</span></div><div class="boxes">${grp.repeat(PRACTICE_TIMES)}</div></div>`
    })
    sheets.push(`<div class="sheet">${rows.join('')}</div>`)
  }
  return `<!doctype html><html lang="ja"><head><meta charset="utf-8"><title>${esc(title)}</title><style>${PRACTICE_CSS}</style></head><body>` +
    `<div class="noprint"><button onclick="window.print()">印刷する</button>太字の答えを見ながら、下の箱に6回ずつ書いて練習します。印刷の設定は「A4・縦・余白なし／最小・拡大縮小100%」にしてください。</div>` +
    sheets.join('') + '</body></html>'
}

export function openPracticeWindow(items, options) {
  const w = window.open('', '_blank')
  if (!w) throw new Error('印刷用のウィンドウが開けませんでした（ポップアップを許可してください）')
  w.document.open()
  w.document.write(buildPracticeHtml(items, options))
  w.document.close()
}
