// 難しい漢字にだけルビを振るための辞書（語単位）。
// 単純な文字置換ではなく、単語単位でマッチさせることで複合語の読み間違いを防ぐ。
const FURIGANA = {
  "粟":"あわ","一寸":"いっすん","五分":"ごぶ","魂":"たましい","兼ねる":"かねる",
  "鬼":"おに","金棒":"かなぼう","積もれ":"つもれ","壁":"かべ","障子":"しょうじ",
  "七転":"ななころ","八起":"やお","念仏":"ねんぶつ","尻":"しり","早起":"はやお",
  "三文":"さんもん","苦労":"くろう","利益":"りえき",
  "一致団結":"いっちだんけつ","喜怒哀楽":"きどあいらく","我田引水":"がでんいんすい","七転八起":"しちてんはっき",
  "不養生":"ふようじょう","紺屋":"こんや","白袴":"しろばかま","急がば":"いそがば","急いて":"せいて","損じる":"そんじる",
  "瓢箪":"ひょうたん","駒":"こま","蛙":"かえる","河童":"かっぱ","川流れ":"かわながれ",
  "弘法":"こうぼう","誤り":"あやまり","猿":"さる","海路":"かいろ","日和":"ひより",
  "雀":"すずめ","踊り":"おどり","忘れ":"わすれ","三つ子":"みつご","提灯":"ちょうちん",
  "釣り鐘":"つりがね","豆腐":"とうふ","腕押し":"うでおし","泣き":"なき","泣き面":"なきつら","蛙の面":"かえるのつら",
  "蜂":"はち","弱り":"よわり","祟り":"たたり","猫":"ねこ","小判":"こばん",
  "豚":"ぶた","真珠":"しんじゅ","念には念を入れよ":"ねんにはねんをいれよ","石橋":"いしばし","叩いて":"たたいて",
  "渡る":"わたる","雉":"きじ","鳴かず":"なかず","撃たれ":"うたれ","災い":"わざわい","災いの門":"わざわいのかど",
  "二兎":"にと","一兎":"いっと","得ず":"えず",
  "棚":"たな","批判":"ひはん","射て":"いて","射る":"いる","咲く":"さく",
  "出版":"しゅっぱん","刊行":"かんこう","天候":"てんこう","信用":"しんよう","信頼":"しんらい",
  "意気投合":"いきとうごう","異口同音":"いくどうおん","以心伝心":"いしんでんしん","一心同体":"いっしんどうたい",
  "一長一短":"いっちょういったん","海千山千":"うみせんやません","幼稚園":"ようちえん","一筋縄":"ひとすじなわ"
}

const FURIGANA_KEYS = Object.keys(FURIGANA).sort((a, b) => b.length - a.length)

// 管理画面から追加・編集された「ふりがな辞書」（Supabaseのfurigana_entriesテーブル由来）をマージする。
// アプリ起動時に一度呼び出す想定。既存の単語は上書きされる。
let mergedFurigana = { ...FURIGANA }
let mergedKeys = FURIGANA_KEYS

export function setCustomFurigana(entries) {
  mergedFurigana = { ...FURIGANA }
  entries.forEach((e) => { mergedFurigana[e.word] = e.reading })
  mergedKeys = Object.keys(mergedFurigana).sort((a, b) => b.length - a.length)
}

// テキスト中の辞書登録語だけを <ruby> でラップしたHTML文字列を返す。
// 呼び出し側は dangerouslySetInnerHTML で描画する（例文中の <span class="kanji-hint"> なども素通りする）。
// DB由来の文字列をHTMLとして描画するため、<span class="kanji-hint"> と </span> 以外のタグは無害化する（XSS対策）
const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
function sanitize(text) {
  return String(text).split(/(<span class="kanji-hint">|<\/span>)/).map((part, i) => (i % 2 ? part : esc(part))).join('')
}

export function addFurigana(rawText) {
  if (!rawText) return rawText
  const text = sanitize(rawText)
  let result = ''
  let i = 0
  outer: while (i < text.length) {
    for (const k of mergedKeys) {
      if (text.startsWith(k, i)) {
        result += `<ruby>${k}<rt>${esc(mergedFurigana[k])}</rt></ruby>`
        i += k.length
        continue outer
      }
    }
    result += text[i]
    i++
  }
  return result
}
