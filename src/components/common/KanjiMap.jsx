import { useMemo, useState } from 'react'
import { MAP_GRADES, KANJI_STATUS } from '../../lib/kanjiMap'
import './kanjiMap.css'

// 漢字マップ（子ども画面と管理画面で共通）。status: Map(kanjiId → { total, cleared, status })
// renderDetail(kanji, info): 漢字をタップしたときに下に出す内容
export default function KanjiMap({ items, status, renderDetail, initialGrade = 5 }) {
  const [grade, setGrade] = useState(initialGrade)
  const [selected, setSelected] = useState(null)
  const list = useMemo(() => items.filter((k) => k.grade === grade), [items, grade])
  const cleared = list.filter((k) => status.get(k.id)?.status === 'clear').length
  const sel = selected ? list.find((k) => k.id === selected) : null

  return (
    <div className="km">
      <div className="km-grades" role="tablist" aria-label="学年">
        {MAP_GRADES.map((g) => (
          <button key={g} role="tab" aria-selected={grade === g} className={`km-grade ${grade === g ? 'on' : ''}`} onClick={() => { setGrade(g); setSelected(null) }}>{g}年生</button>
        ))}
      </div>
      <div className="km-count">クリア <b>{cleared}</b> / {list.length} 字</div>
      <div className="km-grid">
        {list.map((k) => {
          const st = status.get(k.id)?.status || 'none'
          return (
            <button key={k.id} className={`km-cell ${st} ${selected === k.id ? 'sel' : ''}`} style={{ background: KANJI_STATUS[st].color }} onClick={() => setSelected(selected === k.id ? null : k.id)}>{k.ch}</button>
          )
        })}
      </div>
      <div className="km-legend">
        {Object.entries(KANJI_STATUS).map(([key, s]) => <span key={key}><i style={{ background: s.color }} />{s.label}</span>)}
      </div>
      {sel && (
        <div className="km-detail">
          <div className="km-detail-ch">{sel.ch}</div>
          <div className="km-detail-body">
            {(() => {
              const info = status.get(sel.id) || { total: 0, cleared: 0, status: 'none' }
              return (
                <>
                  <div><b>{KANJI_STATUS[info.status].label}</b>{info.total > 0 && `（${info.cleared} / ${info.total} 問クリア）`}</div>
                  {renderDetail && renderDetail(sel, info)}
                </>
              )
            })()}
          </div>
        </div>
      )}
    </div>
  )
}
