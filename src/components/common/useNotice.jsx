import { useCallback, useRef, useState } from 'react'

// window.alert() の代わりに使う、画面の上に出る小さなお知らせ（CSSに依存しないよう、見た目はここにまとめる）。
// 使い方: const [notice, noticeEl] = useNotice(); notice('保存できなかったよ'); return (<>…{noticeEl}</>)
export function useNotice(ms = 3200) {
  const [message, setMessage] = useState('')
  const timer = useRef(null)
  const notice = useCallback((text) => {
    clearTimeout(timer.current)
    setMessage(text)
    timer.current = setTimeout(() => setMessage(''), ms)
  }, [ms])
  const el = message ? (
    <div
      role="alert"
      style={{ position: 'fixed', top: 'max(16px, env(safe-area-inset-top))', left: '50%', transform: 'translateX(-50%)', width: 'max-content', maxWidth: 'calc(100vw - 32px)', zIndex: 400, background: '#D94848', color: '#fff', padding: '12px 20px', borderRadius: 14, fontSize: 15, fontWeight: 800, boxShadow: '0 4px 12px rgba(0,0,0,.2)', lineHeight: 1.5 }}
    >
      ⚠️ {message}
    </div>
  ) : null
  return [notice, el]
}
