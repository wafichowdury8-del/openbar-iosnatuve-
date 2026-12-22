// Two fingers zoom the chart: they reach OpenBar as a touchpad's pinch.
(() => {
  const fingers = new Map()
  let last = 0, pinching = false, own = false
  const spread = () => { const [a, b] = [...fingers.values()]; return Math.hypot(a.x - b.x, a.y - b.y) }
  const on = (type, fn) => addEventListener(type, (e) => { if (!own && e.pointerType === "touch" && e.target.closest?.("#mygo")) fn(e) }, { capture: true, passive: false })
  const swallow = (e) => { e.stopImmediatePropagation(); e.preventDefault() }
  on("pointerdown", (e) => {
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY, target: e.target, primary: e.isPrimary })
    if (fingers.size === 2 && !pinching) {
      pinching = true; last = spread()
      // The first finger was pressing or dragging: let go of that.
      for (const [id, f] of fingers) if (f.primary) {
        own = true
        f.target.dispatchEvent(new PointerEvent("pointercancel", { pointerId: id, pointerType: "touch", isPrimary: true, bubbles: true, clientX: f.x, clientY: f.y }))
        own = false
      }
    }
    if (pinching) swallow(e)
  })
  on("pointermove", (e) => {
    const f = fingers.get(e.pointerId)
    if (f) { f.x = e.clientX; f.y = e.clientY }
    if (!pinching) return
    swallow(e)
    if (fingers.size !== 2) return
    const now = spread()
    if (Math.abs(now - last) < 1 || last < 1) return
    const [a, b] = [...fingers.values()]
    a.target.dispatchEvent(new WheelEvent("wheel", { deltaY: -100 * Math.log(now / last), ctrlKey: true, bubbles: true, cancelable: true, clientX: (a.x + b.x) / 2, clientY: (a.y + b.y) / 2 }))
    last = now
  })
  const up = (e) => {
    fingers.delete(e.pointerId)
    if (!pinching) return
    swallow(e)
    if (!fingers.size) pinching = false
  }
  on("pointerup", up); on("pointercancel", up)
})()
