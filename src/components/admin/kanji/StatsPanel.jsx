import { useMemo } from 'react'
import { BOX_LEVELS } from '../../../lib/today'
import { progressMap, progressKey, kanjiLevel, weakKanjiList, MODES } from '../../../lib/kanji'

// 進み具合：学年ごとの定着度の数と、にがてな字
export default function StatsPanel({ items, progress, logs }) {
  const pmap = useMemo(() => progressMap(progress), [progress])
  const weak = useMemo(() => weakKanjiList(items, pmap), [items, pmap])

  const grades = [5, 6].map((g) => {
    const list = items.filter((k) => k.grade === g)
    const counts = BOX_LEVELS.map(() => 0)
    let untouched = 0
    list.forEach((k) => {
      const lv = kanjiLevel(k.id, pmap)
      if (lv === null) untouched += 1
      else counts[lv] += 1
    })
    return { g, total: list.length, counts, untouched }
  })

  // 直近の記録から、日ごとの回数（○と×）を数える
  const byDay = useMemo(() => {
    const m = new Map()
    logs.forEach((l) => {
      const day = new Date(l.answered_at).toLocaleDateString('ja-JP', { month: 'numeric', day: 'numeric' })
      const cur = m.get(day) || { ok: 0, ng: 0, paper: 0 }
      if (l.is_correct) cur.ok += 1
      else cur.ng += 1
      if (l.source === 'paper') cur.paper += 1
      m.set(day, cur)
    })
    return [...m.entries()].slice(0, 14)
  }, [logs])

  return (
    <div>
      <div className="card">
        <h2>学年ごとの進み具合</h2>
        <div className="table-scroll">
          <table>
            <thead>
              <tr><th>学年</th><th>字数</th><th>まだ</th>{BOX_LEVELS.map((l) => <th key={l.short}>{l.short}</th>)}<th>完璧の割合</th></tr>
            </thead>
            <tbody>
              {grades.map(({ g, total, counts, untouched }) => (
                <tr key={g}>
                  <td>{g}年生</td><td>{total}</td><td>{untouched}</td>
                  {counts.map((c, i) => <td key={i}>{c}</td>)}
                  <td><b>{total ? Math.round((counts[4] / total) * 100) : 0}%</b></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="hint">「未正解」は、最後の答えが×の字、または読み・書き取りの片方しか答えていない字です。段階は、読みと書き取りの低いほうで決まります。</p>
      </div>

      <div className="card">
        <h2>にがてな字（{weak.length}字）</h2>
        {weak.length === 0 ? <p className="hint">にがてな字はありません。</p> : (
          <div className="table-scroll">
            <table>
              <thead><tr><th>漢字</th><th>学年</th><th>例</th><th>読み</th><th>書き取り</th></tr></thead>
              <tbody>
                {weak.map((k) => (
                  <tr key={k.id}>
                    <td style={{ fontSize: 22, fontWeight: 800 }}>{k.ch}</td>
                    <td>{k.grade}</td>
                    <td>{k.word}（{k.reading}）</td>
                    {['read', 'write'].map((m) => {
                      const r = pmap.get(progressKey(k.id, m))
                      return <td key={m}>{r ? `×${r.wrong_count}／○${r.correct_count}（連続${r.streak_count}）` : '―'}</td>
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="hint">間違いが{2}回以上、または最後の答えが×で、まだ完璧でない問題がある字です。表の「{MODES.read}」「{MODES.write}」は 間違い回数／正解回数です。</p>
      </div>

      <div className="card">
        <h2>最近の記録（日ごと）</h2>
        {byDay.length === 0 ? <p className="hint">まだ記録がありません。</p> : (
          <div className="table-scroll">
            <table>
              <thead><tr><th>日</th><th>○</th><th>×</th><th>うち紙の採点</th></tr></thead>
              <tbody>{byDay.map(([day, c]) => <tr key={day}><td>{day}</td><td>{c.ok}</td><td>{c.ng}</td><td>{c.paper}</td></tr>)}</tbody>
            </table>
          </div>
        )}
        <p className="hint">直近200件の記録から数えています。</p>
      </div>
    </div>
  )
}
