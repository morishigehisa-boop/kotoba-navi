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
// 問題文の【】に答えを入れた正しい文章（答えは強調）と、答えを6回書く箱を並べる。B5縦（182×257mm）・縦書き・1枚6問（3列×2段、右から左）。箱は12mm角で一定（答えが5文字までは縦に収まり、それ以上は折り返す）。
// items: [{ id, before_text, after_text, answer }]
const PRACTICE_PER_ROW = 3
const PRACTICE_PER_PAGE = PRACTICE_PER_ROW * 2
const PRACTICE_TIMES = 6

const PRACTICE_CSS = `
@page { size: 182mm 257mm; margin: 6mm; }
* { box-sizing: border-box; }
body { margin: 0; font-family: "Hiragino Mincho ProN","Yu Mincho","Noto Serif JP","IPAexMincho",serif; color: #000; }
.noprint { padding: 8px 12px; background: #eef; font: 14px sans-serif; }
.noprint button { font-size: 15px; padding: 6px 14px; margin-right: 10px; }
.sheet { width: 170mm; height: 245mm; page-break-after: always; display: grid; grid-template-rows: 1fr 1fr; }
.sheet:last-child { page-break-after: auto; }
.row { display: flex; flex-direction: row-reverse; justify-content: flex-start; padding-top: 1mm; }
.row + .row { border-top: 0.4mm solid #000; }
.item { width: 56.6mm; display: flex; flex-direction: row-reverse; align-items: flex-start; gap: 2.5mm; padding: 0 1.5mm; }
.side { display: flex; flex-direction: column; align-items: center; flex: none; }
.no { font: 10.5pt sans-serif; margin-bottom: 1.5mm; }
.text { writing-mode: vertical-rl; flex: none; height: 108mm; font-size: 13pt; line-height: 1.6; }
.text .a { font-weight: 700; font-size: 15pt; background: #e6e6e6; padding: 0.8mm 0; text-decoration: underline; text-decoration-thickness: 0.5mm; text-underline-offset: 1.2mm; }
.code { font: 6pt sans-serif; color: #888; margin-top: 0.8mm; }
.boxes { display: flex; flex-direction: column; gap: 2mm; }
.boxes.two { flex-direction: row-reverse; gap: 2.5mm; }
.stack { display: flex; flex-direction: column; gap: 2mm; }
.brow { display: flex; flex-direction: row-reverse; gap: 2.5mm; }
.grp { display: flex; flex-direction: column; flex-wrap: wrap; max-height: 74mm; align-content: flex-start; }
.c { border: 0.4mm solid #000; margin-top: -0.4mm; }
.grp .c:first-child { margin-top: 0; }
@media print { .noprint { display: none; } }
`

export function buildPracticeHtml(items, { title = '練習用プリント' } = {}) {
  const sheets = []
  for (let i = 0; i < items.length; i += PRACTICE_PER_PAGE) {
    const rows = []
    for (let r = 0; r < 2; r += 1) {
      const cells = items.slice(i + r * PRACTICE_PER_ROW, i + (r + 1) * PRACTICE_PER_ROW).map((p, k) => {
        const n = i + r * PRACTICE_PER_ROW + k + 1
        const len = Math.max(1, Array.from(String(p.answer ?? '')).length)
        const size = 12 // 1マスの大きさ（mm）。答えの文字数によらず一定
        const grp = `<div class="grp">${`<div class="c" style="width:${size}mm;height:${size}mm"></div>`.repeat(len)}</div>`
        // 2文字の答えは「縦に3回×横に2列」、それ以外は「横に3列×縦に2段」で6回分
        const boxes = len === 2
          ? `<div class="boxes two">${`<div class="stack">${grp.repeat(3)}</div>`.repeat(2)}</div>`
          : `<div class="boxes">${`<div class="brow">${grp.repeat(3)}</div>`.repeat(2)}</div>`
        return `<div class="item"><div class="side"><div class="no">${n}</div>` +
          `<div class="text">${esc(p.before_text)}<span class="a">${esc(p.answer)}</span>${esc(p.after_text)}</div>` +
          `<div class="code">P${p.id}</div></div>${boxes}</div>`
      })
      rows.push(`<div class="row">${cells.join('')}</div>`)
    }
    sheets.push(`<div class="sheet">${rows.join('')}</div>`)
  }
  return `<!doctype html><html lang="ja"><head><meta charset="utf-8"><title>${esc(title)}</title><style>${PRACTICE_CSS}</style></head><body>` +
    `<div class="noprint"><button onclick="window.print()">印刷する</button>太字の答えを見ながら、左の箱に6回書いて練習します（右の列から順に）。印刷の設定は「B5・縦・余白なし／最小・拡大縮小100%」にしてください。</div>` +
    sheets.join('') + '</body></html>'
}

export function openPracticeWindow(items, options) {
  const w = window.open('', '_blank')
  if (!w) throw new Error('印刷用のウィンドウが開けませんでした（ポップアップを許可してください）')
  w.document.open()
  w.document.write(buildPracticeHtml(items, options))
  w.document.close()
}
