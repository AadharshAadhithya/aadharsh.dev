// Hover to unfold a fractal. Click to pluck the divider.
;(() => {
  const enabled = matchMedia(
    "(hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference)",
  )
  const motion = matchMedia("(prefers-reduced-motion: no-preference)")
  const compact = matchMedia("(max-width: 700px)")
  let tap
  const ns = "http://www.w3.org/2000/svg"
  const svg = document.createElementNS(ns, "svg")
  const path = document.createElementNS(ns, "path")
  svg.id = "koch-hover"
  svg.setAttribute("aria-hidden", "true")
  svg.setAttribute("height", "22")
  path.setAttribute("fill", "none")
  path.setAttribute("stroke", "currentColor")
  path.setAttribute("stroke-linejoin", "round")
  svg.append(path)
  let active,
    pointer,
    request,
    last,
    progress = 0

  const shapes = ["koch", "minkowski", "dragon", "cantor"]
  let shape, string, held
  const formation = 1150
  function ease(t) {
    t = Math.max(0, Math.min(1, t))
    return t * t * (3 - 2 * t)
  }

  function chooseShape() {
    const options = shapes.filter((name) => name !== shape)
    shape = options[Math.floor(Math.random() * options.length)]
  }

  // A single set of vertices drives both the hover drawing and the moving string.
  function fractal(width, progress) {
    const points = [{ x: 0, y: 20 }]
    const line = (x, y) => points.push({ x, y })
    function curve(x, y, dx, dy, depth) {
      if (depth === 3 || progress <= depth) return line(x + dx, y + dy)
      // Begin with a flat middle third and raise its midpoint into an equilateral peak.
      const t = Math.min(1, progress - depth)
      const k = (t * t * (3 - 2 * t) * Math.sqrt(3)) / 6
      const a = dx / 3,
        b = dy / 3,
        u = dx / 2 + dy * k,
        v = dy / 2 - dx * k
      curve(x, y, a, b, depth + 1)
      curve(x + a, y + b, u - a, v - b, depth + 1)
      curve(x + u, y + v, 2 * a - u, 2 * b - v, depth + 1)
      curve(x + 2 * a, y + 2 * b, a, b, depth + 1)
    }

    function cantor(x, w, i) {
      if (i === 3 || progress <= i) return line(x + w, 20)
      const gap = (w * ease(progress - i)) / 3
      const part = (w - gap) / 2
      cantor(x, part, i + 1)
      points.push({ x: x + part + gap, y: 20, gap: true })
      cantor(x + part + gap, part, i + 1)
    }
    function steps(x, y, dx, dy, i) {
      if (i === 2 || (progress * 2) / 3 <= i) return line(x + dx, y + dy)
      const a = dx / 4,
        b = dy / 4,
        t = ease((progress * 2) / 3 - i)
      for (const [u, v] of [
        [a, b],
        [b * t, -a * t],
        [a, b],
        [-b * t, a * t],
        [-b * t, a * t],
        [a, b],
        [b * t, -a * t],
        [a, b],
      ]) {
        steps(x, y, u, v, i + 1)
        x += u
        y += v
      }
    }
    function dragon(x, y, dx, dy, i, sign) {
      if (i === 6 || progress * 2 <= i) return line(x + dx, y + dy)
      const k = (sign * ease(progress * 2 - i)) / 2
      const a = dx / 2 + dy * k,
        b = dy / 2 - dx * k
      dragon(x, y, a, b, i + 1, 1)
      dragon(x + a, y + b, dx - a, dy - b, i + 1, -1)
    }
    if (shape === "koch") curve(0, 20, width, 0, 0)
    if (shape === "cantor") cantor(0, width, 0)
    if (shape === "minkowski") steps(0, 20, width, 0, 0)
    if (shape === "dragon") {
      const span = width * 0.46,
        x = (width - span) / 2
      line(x, 20)
      dragon(x, 20, span, 0, 0, 1)
      line(width, 20)
    }
    return points
  }

  // Parameterize by distance along the string, not screen x. Vertical steps
  // and backward folds would disappear in a single-valued height field.
  function packet(width) {
    const points = fractal(width, 3)
    return points.map(({ x, y, gap }, i) => {
      const t = shape === "cantor" ? x / width : i / (points.length - 1)
      return { t, dx: x - t * width, dy: y - 20, gap }
    })
  }

  // Centered differences for u_tt + 2 gamma u_t = c² u_ss, with fixed
  // ends. c dt = ds keeps sharp traveling corners from dispersing.
  // Apply the same linear operator to both coordinates of the drawing.
  const gamma = 0.72
  function makeString(length, now) {
    const n = Math.ceil(length / 0.35)
    const ds = length / n
    const speed = Math.max(85, length * 0.49)
    const dt = ds / speed
    const fields = []
    function field() {
      const f = { current: new Float64Array(n + 1), previous: new Float64Array(n + 1) }
      fields.push(f)
      return f
    }
    const horizontal = field(),
      vertical = field()
    let gaps,
      clock = now,
      lastPluck = now
    const scale = 1 / (1 + gamma * dt),
      history = (1 - gamma * dt) * scale

    function advance(time) {
      if (time - lastPluck > 9000) return false
      while (clock + dt * 1000 <= time) {
        for (const f of fields) {
          const { current, previous } = f
          for (let i = 1; i < n; i++)
            previous[i] = (current[i - 1] + current[i + 1]) * scale - previous[i] * history
          f.current = previous
          f.previous = current
        }
        clock += dt * 1000
      }
      return true
    }

    function pluck(start, width, points, time) {
      lastPluck = time
      if (!gaps && points.some((p) => p.gap)) gaps = field()
      // Add a displacement with zero initial velocity without resetting
      // existing motion. At rest, the two adjacent time levels agree
      // across t=0, so the previous sample is the spatial neighbor mean.
      const lo = Math.max(1, Math.floor(start / ds))
      const hi = Math.min(n - 1, Math.ceil((start + width) / ds))
      let j = 1
      for (let i = lo; i <= hi; i++) {
        const t = (i * ds - start) / width
        if (t < 0 || t > 1) continue
        while (j < points.length - 1 && t > points[j].t) j++
        const a = points[j - 1],
          b = points[j],
          p = (t - a.t) / (b.t - a.t)
        add(horizontal, i, a.dx + (b.dx - a.dx) * p)
        add(vertical, i, a.dy + (b.dy - a.dy) * p)
        if (b.gap) add(gaps, i, 1)
      }
    }
    function add(f, i, value) {
      f.current[i] += value
      if (i > 1) f.previous[i - 1] += value / 2
      if (i < n - 1) f.previous[i + 1] += value / 2
    }
    return {
      advance,
      pluck,
      horizontal,
      vertical,
      get gaps() {
        return gaps
      },
      ds,
      n,
      tint: () => Math.exp((-gamma * (clock - lastPluck)) / 1000),
    }
  }

  // Cantor gaps modulate ink coverage separately from geometric motion.
  const ink = [path]
  function wave(now) {
    if (!string.advance(now)) {
      reset()
      schedule()
      return
    }
    const { horizontal, vertical, gaps, n, ds } = string
    const x = horizontal.current,
      y = vertical.current
    const paths = ["M0 20"]
    let band = 0,
      px = 0,
      py = 20
    for (let i = 1; i <= n; i++) {
      const level = gaps ? Math.min(10, Math.round(10 * Math.abs(gaps.current[i]))) : 0
      if (level !== band) {
        band = level
        paths[band] = (paths[band] || "") + "M" + px + " " + py
      }
      const straight =
        i < n &&
        Math.abs(x[i - 1] + x[i + 1] - 2 * x[i]) < 0.001 &&
        Math.abs(y[i - 1] + y[i + 1] - 2 * y[i]) < 0.001
      if (straight && (!gaps || Math.abs(gaps.current[i + 1] - gaps.current[i]) < 0.001)) continue
      px = (ds * i + x[i]).toFixed(2)
      py = (20 + y[i]).toFixed(2)
      paths[band] += "L" + px + " " + py
    }
    while (ink.length < Math.min(10, paths.length)) {
      const layer = path.cloneNode(false)
      svg.append(layer)
      ink.push(layer)
    }
    const stroke = "color-mix(in srgb, currentColor " + 100 * string.tint() + "%, var(--lightgray))"
    ink.forEach((layer, i) => {
      layer.setAttribute("d", paths[i] || "")
      layer.style.opacity = 1 - i / 10
      layer.style.stroke = stroke
    })
    schedule()
  }

  function locate({ x, y }, tapping = false) {
    for (const el of document.querySelectorAll(
      "#quartz-body :is(nav,h2,hr,.end,.garden-refs,.byline,.research-meta,.stack-tools,.garden-rail,.topic-list,.guide details,.explorer>details)",
    )) {
      const box = el.getBoundingClientRect()
      if (!box.width || y < box.top - 23 || y > box.bottom + 22) continue
      const center = el.matches("hr,h2")
      const after = el.matches("h2,.research-meta")
      const style = getComputedStyle(el, after ? "::after" : center ? null : "::before")
      if (style.display === "none" || Math.round(parseFloat(style.height)) !== 14) continue
      const lineY = center
        ? box.top + box.height / 2
        : after
          ? box.bottom - 7
          : el.matches(".end,.garden-refs,.garden-rail")
            ? box.top
            : box.bottom
      const left = after
        ? box.right - parseFloat(style.width) + (el.matches(".research-meta") ? innerWidth : 0)
        : box.left
      const start = Math.max(0, left),
        end = el.matches(".research-meta") ? innerWidth : Math.min(innerWidth, box.right)
      if (
        x < start ||
        x > end ||
        end - start < 28 ||
        y > lineY + (tapping || active === el ? 22 : 9) ||
        y < lineY - (tapping || active === el ? 23 : 10)
      )
        continue
      const width = Math.min(60, end - start)
      const px = Math.max(start, Math.min(end - width, x - width / 2))
      return { el, start, end, left, px, lineY, width, offset: px - left }
    }
  }

  function reset() {
    if (active) {
      active.classList.remove("koch-active")
      active.style.removeProperty("--cut-start")
      active.style.removeProperty("--cut-end")
    }
    for (const layer of ink.splice(1)) layer.remove()
    tap = null
    string = null
    path.style.removeProperty("stroke")
    svg.remove()
    active = null
    progress = 0
  }
  function tick(now) {
    request = null
    if (string) return wave(now)
    if (tap && now >= tap.release) {
      const hit = tap.hit
      tap = null
      release(hit)
      return
    }
    const hit = tap?.hit || (pointer && locate(pointer))
    if (held && hit?.el === held) return
    held = null
    const dt = Math.min(48, now - (last || now))
    last = now
    if (hit) {
      const { el, px, lineY, width, offset } = hit
      if (active !== el) {
        reset()
        chooseShape()
        svg.dataset.shape = shape
        active = el
        active.classList.add("koch-active")
        document.body.append(svg)
      }
      active.style.setProperty("--cut-start", offset + "px")
      active.style.setProperty("--cut-end", offset + width + "px")
      svg.setAttribute("width", width)
      svg.style.left = px + "px"
      svg.style.top = lineY - 20 + "px"
    }
    if (!active) return
    progress = tap
      ? 3 * Math.min(1, Math.max(0, (now - tap.start) / 460))
      : Math.max(0, Math.min(3, progress + dt * (hit ? 3 / formation : -1 / 105)))
    if (!hit && !progress) return reset()
    const vertices = fractal(Number(svg.getAttribute("width")), progress)
    path.setAttribute(
      "d",
      vertices.map(({ x, y, gap }, i) => (!i || gap ? "M" : "L") + x + " " + y).join(""),
    )
    path.style.opacity = 0.38 + (0.62 * progress) / 3
    if (tap || !hit || progress < 3) schedule()
  }
  function schedule() {
    if (!request) request = requestAnimationFrame(tick)
  }
  document.addEventListener(
    "pointermove",
    (e) => {
      if (!enabled.matches || compact.matches || e.pointerType === "touch") return
      pointer = { x: e.clientX, y: e.clientY }
      if (held && locate(pointer)?.el !== held) held = null
      schedule()
    },
    { passive: true },
  )
  document.addEventListener(
    "click",
    (e) => {
      const tapping = compact.matches || e.pointerType === "touch" || !enabled.matches
      if (
        !motion.matches ||
        !e.detail ||
        e.button ||
        e.defaultPrevented ||
        e.ctrlKey ||
        e.metaKey ||
        e.shiftKey ||
        e.altKey ||
        !getSelection()?.isCollapsed ||
        e.target.closest(
          "a,button,input,textarea,select,summary,[contenteditable],dialog,iframe,[role=button]",
        )
      )
        return
      const hit = locate({ x: e.clientX, y: e.clientY }, tapping)
      if (!hit) return
      e.preventDefault()
      const { el } = hit
      if (active !== el) {
        reset()
        active = el
        chooseShape()
        svg.dataset.shape = shape
        active.classList.add("koch-active")
        document.body.append(svg)
      }
      if (tapping && !string && !tap) {
        const start = performance.now()
        tap = { hit, start, release: start + 560 }
        schedule()
      } else {
        if (tap) {
          const first = tap.hit
          tap = null
          release(first)
        }
        release(hit)
      }
    },
    true,
  )
  function release(hit) {
    const { el, start, end, left, lineY } = hit
    held = el
    active.style.setProperty("--cut-start", start - left + "px")
    active.style.setProperty("--cut-end", end - left + "px")
    svg.setAttribute("width", end - start)
    svg.style.left = start + "px"
    svg.style.top = lineY - 20 + "px"
    const time = performance.now()
    if (string && string.advance(time)) {
      chooseShape()
      svg.dataset.shape = shape
    } else {
      string = makeString(end - start, time)
    }
    string.pluck(hit.px - start, hit.width, packet(hit.width), time)
    schedule()
  }
  document.documentElement.addEventListener("pointerleave", () => {
    held = null
    pointer = null
    schedule()
  })
  function dismiss() {
    held = null
    pointer = null
    reset()
  }
  document.addEventListener("scroll", dismiss, true)
  window.addEventListener("resize", dismiss)
  motion.addEventListener("change", dismiss)
  enabled.addEventListener("change", dismiss)
})()
