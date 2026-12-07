import { useEffect, useRef } from 'react'

// 指で書くための書き取りの欄。書いた文字は保存も判定もしない（自分で答え合わせをする）
export default function HandwritingPad({ height = 190 }) {
  const canvasRef = useRef(null)
  const drawing = useRef(false)
  const last = useRef(null)

  function setup() {
    const canvas = canvasRef.current
    if (!canvas) return
    const dpr = window.devicePixelRatio || 1
    const w = canvas.clientWidth
    canvas.width = Math.round(w * dpr)
    canvas.height = Math.round(height * dpr)
    const ctx = canvas.getContext('2d')
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.lineWidth = 5
    ctx.strokeStyle = '#3A2E1E'
  }

  useEffect(() => {
    setup()
    // 横幅が変わったときだけ作り直す（スマホのアドレスバーの出入りで、書いた字が消えないように）
    let width = canvasRef.current?.clientWidth
    const onResize = () => {
      const w = canvasRef.current?.clientWidth
      if (w !== width) { width = w; setup() }
    }
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const pos = (e) => {
    const r = canvasRef.current.getBoundingClientRect()
    return { x: e.clientX - r.left, y: e.clientY - r.top }
  }

  function down(e) {
    drawing.current = true
    last.current = pos(e)
    canvasRef.current.setPointerCapture?.(e.pointerId)
    const ctx = canvasRef.current.getContext('2d')
    ctx.beginPath()
    ctx.arc(last.current.x, last.current.y, 2.5, 0, Math.PI * 2)
    ctx.fillStyle = '#3A2E1E'
    ctx.fill()
  }
  function move(e) {
    if (!drawing.current) return
    const p = pos(e)
    const ctx = canvasRef.current.getContext('2d')
    ctx.beginPath()
    ctx.moveTo(last.current.x, last.current.y)
    ctx.lineTo(p.x, p.y)
    ctx.stroke()
    last.current = p
  }
  function up() { drawing.current = false }

  function clear() {
    const canvas = canvasRef.current
    canvas.getContext('2d').clearRect(0, 0, canvas.clientWidth, height)
  }

  return (
    <div className="kj-pad">
      <div className="kj-pad-guide" aria-hidden="true" />
      <canvas
        ref={canvasRef}
        className="kj-pad-canvas"
        style={{ height }}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onPointerLeave={up}
      />
      <button type="button" className="kj-pad-clear" onClick={clear}>けす</button>
    </div>
  )
}
