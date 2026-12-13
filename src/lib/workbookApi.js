import { supabase } from './supabase'
import { fetchAllRows, run } from './db'

// 紙の問題集（例：漢字と言葉5年下）の問題・答え・採点結果。テーブルは supabase/workbook.sql を参照。
// 採点結果は workbook_attempts に「問題 × 回（round）」で1行。round 1 = 最初のテスト、2以降 = 間違い直し。

export const fetchWorkbooks = () => run(supabase.from('workbooks').select('*').order('id', { ascending: true }))

export const fetchWorkbookProblems = () =>
  fetchAllRows('workbook_problems', (q) => q.select('*').order('workbook_id').order('lesson_no').order('no'))

export const fetchWorkbookAttempts = () =>
  fetchAllRows('workbook_attempts', (q) => q.select('*').order('problem_id').order('round'))

export const updateWorkbookProblem = (id, patch) => run(supabase.from('workbook_problems').update(patch).eq('id', id))

export const deleteWorkbookProblem = (id) => run(supabase.from('workbook_problems').delete().eq('id', id))

// rows: [{ workbook_id, lesson_no, no, before_text, target_text, after_text, answer }]
export const addWorkbookProblems = (rows) =>
  run(supabase.from('workbook_problems').upsert(rows, { onConflict: 'workbook_id,lesson_no,no' }))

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
    return {
      problem: p,
      attempts: list,
      correct: list.filter((a) => a.is_correct).length,
      wrong: list.filter((a) => !a.is_correct).length,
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
