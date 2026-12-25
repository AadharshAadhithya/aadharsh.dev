// The circle stays fixed. Both layers of the sketch pivot together at the neck.
;(() => {
  const frame = document.querySelector(".portrait:has(.portrait-frame)")
  if (!frame) return
  const motion = matchMedia("(prefers-reduced-motion: no-preference)")
  const b = 4.4
  const k = 350
  const w = Math.sqrt(k - b * b)
  let drag,
    animation,
    x = 0,
    y = 0

  function draw(horizontal, vertical) {
    x = horizontal
    y = vertical
    const sway = Math.tanh(x)
    const nod = Math.tanh(y)
    frame.style.setProperty("--neck-x", 3 * sway + "%")
    frame.style.setProperty("--neck-angle", 6 * sway + "deg")
    // Leave enough image below the circular mask, including during hover.
    frame.style.setProperty("--neck-y", (nod < 0 ? 2 : 5) * nod + "%")
  }

  function stop() {
    cancelAnimationFrame(animation)
    drag = null
    draw(0, 0)
  }

  frame.addEventListener("pointerdown", (e) => {
    if (!e.isPrimary || e.button || !motion.matches) return
    cancelAnimationFrame(animation)
    frame.setPointerCapture(e.pointerId)
    drag = {
      id: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      x: e.clientX,
      y: e.clientY,
      offsetX: x,
      offsetY: y,
      scale: frame.clientWidth * 0.38,
      time: e.timeStamp,
      vx: 0,
      vy: 0,
    }
  })
  const limit = (value) => Math.max(-1.8, Math.min(1.8, value))
  frame.addEventListener("pointermove", (e) => {
    if (drag?.id !== e.pointerId) return
    const rate = 1000 / (Math.max(8, e.timeStamp - drag.time) * drag.scale)
    drag.vx = (e.clientX - drag.x) * rate
    drag.vy = (e.clientY - drag.y) * rate
    drag.x = e.clientX
    drag.y = e.clientY
    drag.time = e.timeStamp
    draw(
      limit(drag.offsetX + (e.clientX - drag.startX) / drag.scale),
      limit(drag.offsetY + (e.clientY - drag.startY) / drag.scale),
    )
  })

  function release(e) {
    if (drag?.id !== e.pointerId) return
    const flick = e.type === "pointerup" && e.timeStamp - drag.time < 80
    const vx = flick ? 14 * Math.tanh(drag.vx / 14) : 0
    const vy = flick ? 14 * Math.tanh(drag.vy / 14) : 0
    drag = null
    const x0 = x,
      y0 = y,
      start = performance.now()
    // Unit mass with identical damping and stiffness along both axes.
    function spring(now) {
      const t = Math.max(0, (now - start) / 1000)
      const decay = Math.exp(-b * t)
      const c = Math.cos(w * t),
        s = Math.sin(w * t) / w
      function response(initial, velocity) {
        return decay * (initial * c + (velocity + b * initial) * s)
      }
      if (
        t > 2.5 ||
        decay * (Math.hypot(x0, y0) + (Math.hypot(vx, vy) + b * Math.hypot(x0, y0)) * t) < 0.001
      )
        return stop()
      draw(response(x0, vx), response(y0, vy))
      animation = requestAnimationFrame(spring)
    }
    animation = requestAnimationFrame(spring)
  }
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"])
    frame.addEventListener(type, release)
  motion.addEventListener("change", stop)
  window.addEventListener("pagehide", stop)
})()
