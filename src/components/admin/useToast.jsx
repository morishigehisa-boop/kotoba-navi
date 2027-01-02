import { useState, useCallback, useRef } from 'react'

const SHOW_MS = 2600
const UNDO_MS = 10000 // 「元に戻す」を押せる時間
const ACTION_MS = 7000 // 「続けて登録」などの次の一手を押せる時間

// window.alert() の代わりに使う、アプリ内デザインのトースト通知。
// 使い方: const [notify, toastEl] = useToast(); notify('保存しました', 'success'); notify('エラーです')
// 次にやりそうな操作は notify('登録しました', 'success', { action: { label: '続けて登録', onClick: () => {...} } }) で、お知らせにボタンを付けられる
// 取り消しできる操作は notify('削除しました', 'success', { undo: async () => {...} }) とすると「元に戻す」ボタンが出る
export function useToast() {
  const [toast, setToast] = useState(null) // { message, type, undo }
  const timer = useRef(null)

  const notify = useCallback((message, type = 'error', options = {}) => {
    clearTimeout(timer.current)
    setToast({ message, type, undo: options.undo, action: options.action })
    timer.current = setTimeout(() => setToast(null), options.undo ? UNDO_MS : options.action ? ACTION_MS : SHOW_MS)
  }, [])

  async function runUndo() {
    const undo = toast.undo
    clearTimeout(timer.current)
    setToast(null)
    try {
      await undo()
      notify('元に戻しました', 'success')
    } catch (e) {
      console.error(e)
      notify(`元に戻せませんでした：${e.message}`)
    }
  }

  const toastEl = toast ? (
    <div className={`toast show toast-${toast.type} ${toast.undo || toast.action ? 'toast-has-undo' : ''}`}>
      <span>{toast.type === 'error' ? '⚠️ ' : '✅ '}{toast.message}</span>
      {toast.undo && <button className="toast-undo" onClick={runUndo}>↩ 元に戻す</button>}
      {toast.action && <button className="toast-undo" onClick={() => { clearTimeout(timer.current); setToast(null); toast.action.onClick() }}>{toast.action.label}</button>}
    </div>
  ) : null

  return [notify, toastEl]
}
