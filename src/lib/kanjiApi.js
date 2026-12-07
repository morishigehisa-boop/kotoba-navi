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
