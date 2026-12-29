import { supabase } from './supabase'
import { fetchAllRows, run } from './db'

// 紙の問題集（例：漢字と言葉5年下）の問題・答え・採点結果。テーブルは supabase/workbook.sql を参照。
// 採点結果は workbook_attempts に「問題 × 回（round）」で1行。round 1 = 最初のテスト、2以降 = 間違い直し。

// プルダウンの並び順（上から）。ここにない問題集は、その後ろにidの順で並ぶ。先頭が最初に選ばれる
const WORKBOOK_ORDER = ['小6 演習問題集上', '小6 錬成問題集上', '漢字と言葉6年上', '漢字と言葉6年上 小学漢字1026題', '漢字と言葉5年下', '漢字テストシリーズ5年下']
const workbookRank = (w) => { const i = WORKBOOK_ORDER.indexOf(w.name); return i < 0 ? WORKBOOK_ORDER.length : i }
// 問題の種類（workbook_problems.kind）。term=語句（既定。漢字もこれ）、choice=選択、order=並べ替え、essay=記述
export const KIND_LABELS = { term: '語句', choice: '選択', order: '並べ替え', essay: '記述' }
// 区分（workbook_problems.section）。社会など：summary=まとめてみよう、basic=トレーニング＋基本問題、practice=練習問題、advanced=発展問題、''=区分なし（漢字はすべてこれ）
// 問題集によって使う区分がちがう（錬成問題集=basic/practice、演習問題集=summary/practice/advanced）ので、絞り込みには sectionKeysIn で「その問題集にある区分」だけを出す
export const SECTION_LABELS = { summary: 'まとめてみよう', basic: 'トレーニング＋基本問題', practice: '練習問題', advanced: '発展問題' }
export const sectionKeysIn = (problems) => {
  const keys = Object.keys(SECTION_LABELS).filter((k) => problems.some((p) => p.section === k))
  return keys.length ? keys : Object.keys(SECTION_LABELS)
}
// 解説の出どころ（workbook_problems.explanation_source）。paper=紙の解説、ai=AIが補った説明
export const EXPLANATION_SOURCES = { paper: '紙の解説', ai: 'AIが補った説明' }
// 社会など、問題文を横書きで印刷する問題集（漢字以外）
const horizontalIds = new Set()
export const isHorizontalWorkbook = (id) => horizontalIds.has(id)
// 理科は短い問答が多いので、印刷の文字を小さくして1枚の問題数を増やす（理科だけの設定）
const scienceIds = new Set()
export const isScienceWorkbook = (id) => scienceIds.has(id)
export const fetchWorkbooks = async () => {
  const rows = await run(supabase.from('workbooks').select('*').order('id', { ascending: true }))
  horizontalIds.clear()
  scienceIds.clear()
  rows.forEach((w) => { if (w.subject && w.subject !== '漢字') horizontalIds.add(w.id); if (w.subject === '理科') scienceIds.add(w.id) })
  return [...rows].sort((a, b) => workbookRank(a) - workbookRank(b) || a.id - b.id)
}

export const fetchWorkbookProblems = () =>
  fetchAllRows('workbook_problems', (q) => q.select('*').order('workbook_id').order('lesson_no').order('no'))

export const fetchWorkbookAttempts = () =>
  fetchAllRows('workbook_attempts', (q) => q.select('*').order('problem_id').order('round'))

export const updateWorkbookProblem = (id, patch) => run(supabase.from('workbook_problems').update(patch).eq('id', id))

export const deleteWorkbookProblem = (id) => run(supabase.from('workbook_problems').delete().eq('id', id))

// rows: [{ workbook_id, lesson_no, no, before_text, target_text, after_text, answer }]
// 戻り値：登録した問題の [{ id, answer }]（漢字への結びつけに使う）
export const addWorkbookProblems = (rows) =>
  run(supabase.from('workbook_problems').upsert(rows, { onConflict: 'workbook_id,lesson_no,no' }).select('id, answer'))

export const addWorkbook = (name, subject = '漢字') => run(supabase.from('workbooks').insert({ name, subject }).select().single())

// results: [{ problem_id, is_correct }]。同じ問題・同じ回は上書きする
export const saveWorkbookAttempts = (round, results, attemptedAt) =>
  run(
    supabase.from('workbook_attempts').upsert(
      results.map((r) => ({ problem_id: r.problem_id, round, is_correct: r.is_correct, attempted_at: attemptedAt, source: 'paper' })),
      { onConflict: 'problem_id,round' }
    )
  )

export const deleteWorkbookAttempts = (round, problemIds) =>
  run(supabase.from('workbook_attempts').delete().eq('round', round).in('problem_id', problemIds))

// 卒業の条件：連続で何回正解したか
export const GRADUATE_STREAK = 3

// 問題ごとの成績をまとめる：attempts は round の昇順
export function summarize(problems, attempts) {
  const byProblem = new Map()
  attempts.forEach((a) => {
    if (!byProblem.has(a.problem_id)) byProblem.set(a.problem_id, [])
    byProblem.get(a.problem_id).push(a)
  })
  return problems.map((p) => {
    const list = (byProblem.get(p.id) || []).slice().sort((a, b) => a.round - b.round)
    const last = list[list.length - 1] || null
    // 末尾の連続正解の数（×が出るたびに0に戻る）
    let streak = 0
    list.forEach((a) => { streak = a.is_correct ? streak + 1 : 0 })
    return {
      problem: p,
      attempts: list,
      correct: list.filter((a) => a.is_correct).length,
      wrong: list.filter((a) => !a.is_correct).length,
      streak,
      graduated: streak >= GRADUATE_STREAK,
      last
    }
  })
}

// 問題文（【】で書き取りの部分を示す）と答えの文字列を解析する。「問題文【ぶぶん】つづき｜答え」
export function parseProblemLine(line) {
  const parts = line.split(/[｜|\t]/)
  if (parts.length < 2) return null
  const answer = parts[parts.length - 1].trim()
  const text = parts.slice(0, -1).join('').trim()
  const m = text.match(/^(.*?)【(.+?)】(.*)$/)
  if (!m || !answer) return null
  return { before_text: m[1], target_text: m[2], after_text: m[3], answer }
}

// ---- 出題（プリント1枚＝1回の出題） ----
export const fetchWorkbookSessions = () =>
  fetchAllRows('workbook_sessions', (q) => q.select('*').order('id', { ascending: false }))

export const fetchWorkbookSessionItems = () =>
  fetchAllRows('workbook_session_items', (q) => q.select('*').order('session_id').order('position'))

// 出題を作る：problemIds は印刷する順番どおり
export async function createWorkbookSession({ workbookId, title, kind = 'review', conditions = {}, problemIds }) {
  const s = await run(supabase.from('workbook_sessions').insert({ workbook_id: workbookId, title, kind, conditions }).select().single())
  await run(supabase.from('workbook_session_items').insert(problemIds.map((id, i) => ({ session_id: s.id, problem_id: id, position: i + 1 }))))
  return s
}

export const deleteWorkbookSession = (id) => run(supabase.from('workbook_sessions').delete().eq('id', id))

// 出題の採点を保存する。results: [{ problem_id, round, is_correct }]（roundは問題ごとの次の回。同じ出題の再保存は上書き）
export const saveSessionAttempts = (sessionId, results, attemptedAt) =>
  run(
    supabase.from('workbook_attempts').upsert(
      results.map((r) => ({ problem_id: r.problem_id, round: r.round, is_correct: r.is_correct, attempted_at: attemptedAt, source: 'paper', session_id: sessionId })),
      { onConflict: 'problem_id,round' }
    )
  )

// ---- 問題に付ける図・写真・資料の画像 ----
// 画像は公開バケット 'sansu-images' の workbook/ 以下に保存し、公開URLを workbook_problems.images（配列）に入れる
const IMAGE_BUCKET = 'sansu-images'
const IMAGE_MAX_WIDTH = 1200

function compressImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      const scale = Math.min(1, IMAGE_MAX_WIDTH / img.width)
      const canvas = document.createElement('canvas')
      canvas.width = Math.round(img.width * scale)
      canvas.height = Math.round(img.height * scale)
      const ctx = canvas.getContext('2d')
      ctx.fillStyle = '#fff'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
      URL.revokeObjectURL(url)
      canvas.toBlob(resolve, 'image/jpeg', 0.85)
    }
    img.onerror = (e) => { URL.revokeObjectURL(url); reject(e) }
    img.src = url
  })
}

// 画像を縮小・JPEG圧縮してアップロードし、公開URLを返す
export async function uploadWorkbookImage(file) {
  const fileName = `workbook/${Date.now()}-${Math.random().toString(36).slice(2)}.jpg`
  const blob = await compressImage(file)
  const { error } = await supabase.storage.from(IMAGE_BUCKET).upload(fileName, blob, { contentType: 'image/jpeg' })
  if (error) throw error
  return supabase.storage.from(IMAGE_BUCKET).getPublicUrl(fileName).data.publicUrl
}
