import { useState } from 'react'
import { updateKanjiSettings } from '../../../lib/kanjiApi'

// 設定：1日に出す漢字の数。子どもの画面の「今日の漢字」に反映される
export default function SettingsPanel({ settings, onChanged, safely, notify }) {
  const [form, setForm] = useState({ new_per_day: settings.new_per_day, review_limit: settings.review_limit })
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }))

  const save = safely(async () => {
    const n = Number(form.new_per_day)
    const r = Number(form.review_limit)
    if (!Number.isInteger(n) || n < 0 || n > 20) { notify('新しい漢字の数は 0〜20 で入れてください'); return }
    if (!Number.isInteger(r) || r < 0 || r > 60) { notify('復習の最大数は 0〜60 で入れてください'); return }
    await updateKanjiSettings({ new_per_day: n, review_limit: r })
    await onChanged('設定を保存しました')
  })

  return (
    <div className="card">
      <h2>1日に出す問題の数</h2>
      <div style={{ marginBottom: 12 }}>
        <label className="f-label">新しい漢字（1字につき、読みと書き取りの2問）</label>
        <input type="number" min="0" max="20" value={form.new_per_day} onChange={set('new_per_day')} style={{ width: 100 }} /> 字 / 日
        <div className="hint" style={{ margin: '2px 0 0' }}>今は 3字（＝6問）。0にすると、復習だけになります。</div>
      </div>
      <div style={{ marginBottom: 12 }}>
        <label className="f-label">復習の最大数</label>
        <input type="number" min="0" max="60" value={form.review_limit} onChange={set('review_limit')} style={{ width: 100 }} /> 問 / 日
        <div className="hint" style={{ margin: '2px 0 0' }}>復習の時期が来た問題が多いときも、この数までにします（定着度の低い順）。</div>
      </div>
      <button className="btn btn-primary" onClick={save}>保存</button>
    </div>
  )
}
