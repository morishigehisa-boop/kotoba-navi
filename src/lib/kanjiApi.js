import { supabase } from './supabase'
import { fetchAllRows, run } from './db'

// 漢字ナビ（5年生の漢字）のデータ取得と保存。テーブルは supabase/kanji.sql を参照。

export const fetchKanjiItems = () => fetchAllRows('kanji_items', (q) => q.select('*').order('id', { ascending: true }))

export const fetchKanjiProgress = () => fetchAllRows('kanji_progress', (q) => q.select('*').order('kanji_id', { ascending: true }))

// 1回答えるたびに、定着度（kanji_progress）と履歴（kanji_logs）を更新する。
// prev: 前回までの kanji_progress の行（なければ undefined）。戻り値：更新後の行
export async function recordKanjiAnswer({ kanjiId, mode, isCorrect, prev, source = 'app' }) {
  const row = {
    kanji_id: kanjiId,
    mode,
    correct_count: (prev?.correct_count || 0) + (isCorrect ? 1 : 0),
    streak_count: isCorrect ? (prev?.streak_count || 0) + 1 : 0,
    wrong_count: (prev?.wrong_count || 0) + (isCorrect ? 0 : 1),
    last_correct: isCorrect,
    last_answered_at: new Date().toISOString()
  }
  await run(supabase.from('kanji_progress').upsert(row, { onConflict: 'kanji_id,mode' }))
  // 履歴が残せなくても、定着度の更新は有効にする
  const { error } = await supabase.from('kanji_logs').insert({ kanji_id: kanjiId, mode, is_correct: isCorrect, source })
  if (error) console.error(error)
  return row
}

// ---- 設定（1行だけ。読めないときは初期値） ----
export const DEFAULT_KANJI_SETTINGS = { new_per_day: 3, review_limit: 12 }

export async function fetchKanjiSettings() {
  const { data, error } = await supabase.from('kanji_settings').select('*').eq('id', 1).maybeSingle()
  if (error) console.error(error)
  return { ...DEFAULT_KANJI_SETTINGS, ...(data || {}) }
}

export const updateKanjiSettings = (patch) =>
  run(supabase.from('kanji_settings').upsert({ id: 1, ...patch, updated_at: new Date().toISOString() }, { onConflict: 'id' }))

// ---- 管理画面 ----
export const updateKanjiItem = (id, patch) => run(supabase.from('kanji_items').update(patch).eq('id', id))

// 新しい順に limit 件の記録
export const fetchRecentKanjiLogs = (limit = 100) =>
  run(supabase.from('kanji_logs').select('*').order('answered_at', { ascending: false }).order('id', { ascending: false }).limit(limit))

// 学習の記録（kanji_logs）から、その漢字・種類の定着度を数え直す。記録がなければ定着度の行も消す
export async function recomputeKanjiProgress(kanjiId, mode) {
  const logs = await run(
    supabase.from('kanji_logs').select('is_correct, answered_at').eq('kanji_id', kanjiId).eq('mode', mode)
      .order('answered_at', { ascending: true }).order('id', { ascending: true })
  )
  if (logs.length === 0) {
    await run(supabase.from('kanji_progress').delete().eq('kanji_id', kanjiId).eq('mode', mode))
    return null
  }
  let streak = 0
  logs.forEach((l) => { streak = l.is_correct ? streak + 1 : 0 })
  const last = logs[logs.length - 1]
  const row = {
    kanji_id: kanjiId,
    mode,
    correct_count: logs.filter((l) => l.is_correct).length,
    wrong_count: logs.filter((l) => !l.is_correct).length,
    streak_count: streak,
    last_correct: last.is_correct,
    last_answered_at: last.answered_at
  }
  await run(supabase.from('kanji_progress').upsert(row, { onConflict: 'kanji_id,mode' }))
  return row
}

// 1件の記録を取り消す（定着度は、残った記録から数え直す）
export async function cancelKanjiLog(log) {
  await run(supabase.from('kanji_logs').delete().eq('id', log.id))
  await recomputeKanjiProgress(log.kanji_id, log.mode)
}

// 1字ぶんの記録（読み・書き取りの両方）を、すべて消して最初の状態に戻す
export async function resetKanji(kanjiId) {
  await run(supabase.from('kanji_logs').delete().eq('kanji_id', kanjiId))
  await run(supabase.from('kanji_progress').delete().eq('kanji_id', kanjiId))
}
