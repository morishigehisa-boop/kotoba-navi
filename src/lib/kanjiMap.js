import { supabase } from './supabase'
import { fetchAllRows, run } from './db'
import { GRADUATE_STREAK } from './workbookApi'

// 漢字マップ：紙の問題集の問題を漢字に結びつけ、結びついた問題がすべて卒業（連続3回正解）した漢字を「クリア」にする。
// クリアは毎回その場で数え直す。あとから問題が増えて未卒業が混ざれば、クリアは外れる。
// テーブル: kanji_items（小4・5・6の漢字）/ workbook_problem_kanji（問題と漢字の結びつけ）。supabase/kanji_map.sql

export const MAP_GRADES = [4, 5, 6]

export const KANJI_STATUS = {
  none: { label: '問題なし', color: '#EEEAE0' },
  todo: { label: 'まだ', color: '#FFE9A8' },
  part: { label: 'あと少し', color: '#FFC77A' },
  clear: { label: 'クリア', color: '#8FD8A0' }
}

export const fetchMapKanji = () => fetchAllRows('kanji_items', (q) => q.select('id, ch, grade').order('id', { ascending: true }))
export const fetchProblemKanjiLinks = () => fetchAllRows('workbook_problem_kanji', (q) => q.select('*'))

// 問題ごとの「連続正解」で卒業を決める（workbookApi.summarize と同じ数え方）
function graduatedProblems(attempts) {
  const byProblem = new Map()
  attempts.forEach((a) => {
    if (!byProblem.has(a.problem_id)) byProblem.set(a.problem_id, [])
    byProblem.get(a.problem_id).push(a)
  })
  const done = new Set()
  byProblem.forEach((list, id) => {
    let streak = 0
    list.slice().sort((a, b) => a.round - b.round).forEach((a) => { streak = a.is_correct ? streak + 1 : 0 })
    if (streak >= GRADUATE_STREAK) done.add(id)
  })
  return done
}

// 漢字ごとの状態：Map(kanjiId → { total, cleared, status, problemIds })
export function buildKanjiStatus(items, links, attempts) {
  const done = graduatedProblems(attempts)
  const byKanji = new Map()
  links.forEach((l) => {
    if (!byKanji.has(l.kanji_id)) byKanji.set(l.kanji_id, [])
    byKanji.get(l.kanji_id).push(l.problem_id)
  })
  const out = new Map()
  items.forEach((k) => {
    const ids = byKanji.get(k.id) || []
    const cleared = ids.filter((id) => done.has(id)).length
    let status = 'none'
    if (ids.length > 0) status = cleared === ids.length ? 'clear' : cleared > 0 ? 'part' : 'todo'
    out.set(k.id, { total: ids.length, cleared, status, problemIds: ids })
  })
  return out
}

// 問題の答えの漢字から、小4・5・6の漢字へ自動で結びつける（問題を足したとき・答えを直したときに呼ぶ）。
// 小4〜6にない漢字（1〜3年・中学以上）は結びつけない。
export async function linkProblemsToKanji(problems) {
  if (problems.length === 0) return
  const items = await fetchMapKanji()
  const byCh = new Map(items.map((k) => [k.ch, k.id]))
  const rows = []
  problems.forEach((p) => {
    new Set(Array.from(p.answer)).forEach((c) => {
      if (byCh.has(c)) rows.push({ problem_id: p.id, kanji_id: byCh.get(c) })
    })
  })
  await run(supabase.from('workbook_problem_kanji').delete().in('problem_id', problems.map((p) => p.id)))
  if (rows.length > 0) await run(supabase.from('workbook_problem_kanji').insert(rows))
}
