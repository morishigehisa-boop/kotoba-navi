import { useEffect, useState } from 'react'
import { LoadingView, ErrorView } from '../../common/Status'
import KanjiMap from '../../common/KanjiMap'
import { fetchMapKanji, fetchProblemKanjiLinks, buildKanjiStatus } from '../../../lib/kanjiMap'
import { fetchWorkbookAttempts } from '../../../lib/workbookApi'
import { WorkbookList, WorkbookSolve } from './WorkbookSolve'

// 問題集：いまやる問題集の一覧と、小4・5・6年の漢字マップ。紙の問題が結びついた漢字は、その問題をぜんぶ卒業すると色が変わる
export default function KanjiScreen() {
  const [data, setData] = useState(null)
  const [error, setError] = useState(false)
  const [solving, setSolving] = useState(null) // 解いている出題

  function load() {
    setError(false)
    Promise.all([fetchMapKanji(), fetchProblemKanjiLinks(), fetchWorkbookAttempts()])
      .then(([items, links, attempts]) => setData({ items, status: buildKanjiStatus(items, links, attempts) }))
      .catch((e) => { console.error(e); setError(true) })
  }
  useEffect(load, [])

  if (solving) return <WorkbookSolve session={solving} onExit={() => { setSolving(null); load() }} />
  if (error) return <ErrorView onRetry={load} />
  if (!data) return <LoadingView />
  return (
    <>
    <WorkbookList onStart={setSolving} />
    <details className="card" style={{ alignItems: 'stretch', textAlign: 'left' }}>
      <summary style={{ fontSize: 16, fontWeight: 800, cursor: 'pointer' }}>🗺️ 漢字マップ（タップでひらく）</summary>
      <div style={{ marginTop: 10 }}><KanjiMap items={data.items} status={data.status} /></div>
    </details>
    </>
  )
}
