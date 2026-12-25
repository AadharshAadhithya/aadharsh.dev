// One toroidal Game of Life per browser tab. Persist only board coordinates.
;(() => {
  const key = "aadharsh:life:1"
  const reduced = matchMedia("(prefers-reduced-motion: reduce)")
  const field = document.createElement("canvas")
  field.className = "life-field"
  field.setAttribute("aria-hidden", "true")
  document.body.prepend(field)
  const ctx = field.getContext("2d")
  if (!ctx) return
  const toggle = document.querySelector(".life-toggle")
  const preference = "aadharsh:life:reading-disabled"
  const discovery = "aadharsh:life:discovered"
  let discovered = false
  function revealToggle() {
    if (toggle) toggle.hidden = false
    if (discovered) return
    discovered = true
    try { sessionStorage.setItem(discovery, "true") } catch {}
  }
  function setDisabled(disabled) {
    field.hidden = disabled
    toggle.setAttribute("aria-pressed", String(!disabled))
    toggle.title = disabled ? "Show Game of Life background" : "Hide Game of Life background"
    if (disabled) pause()
    else {
      refresh()
      resume()
    }
  }
  function syncPreference() {
    if (!toggle) return
    try {
      if (sessionStorage.getItem(discovery) === "true") revealToggle()
    } catch {}
    let disabled = field.hidden
    try { disabled = localStorage.getItem(preference) === "true" } catch {}
    setDisabled(disabled)
  }
  toggle?.addEventListener("click", () => {
    setDisabled(!field.hidden)
    try { localStorage.setItem(preference, String(field.hidden)) } catch {}
  })
  const seeds = [
    [".O.....", "...O...", "OO..OOO"], // Acorn
    [".OO", "OO.", ".O."], // R-pentomino
    ["OOO", "O.O", "O.O"], // Pi-heptomino
    ["......O.", "OO......", ".O...OOO"], // Diehard
    ["OOO", "...", ".O.", ".O.", ".O."], // Thunderbird
  ]
  const randomInt = (n) => Math.floor(Math.random() * n)
  let previous = -1
  const glider = [
    [1, 0],
    [2, 1],
    [0, 2],
    [1, 2],
    [2, 2],
  ]
  let cols, rows, w, h, timer, frame
  let live = new Set()
  let dim = new Set()
  const id = (x, y) => ((y + rows) % rows) * cols + ((x + cols) % cols)

  function step() {
    const counts = new Map()
    for (const cell of live) {
      const x = cell % cols,
        y = Math.floor(cell / cols)
      for (let j = -1; j <= 1; j++)
        for (let i = -1; i <= 1; i++) {
          if (!i && !j) continue
          const n = id(x + i, y + j)
          counts.set(n, (counts.get(n) || 0) + 1)
        }
    }
    const next = new Set()
    for (const [cell, n] of counts) {
      if (n === 3 || (n === 2 && live.has(cell))) next.add(cell)
    }
    const still = next.size === live.size && [...next].every((c) => live.has(c))
    live = next
    paint()
    if (still || !live.size) pause()
  }

  // Text changes opacity only. The simulation continues through every region.
  function measure() {
    dim.clear()
    const range = document.createRange()
    const walker = document.createTreeWalker(
      document.querySelector("#quartz-body"),
      NodeFilter.SHOW_TEXT,
    )
    while (walker.nextNode()) {
      if (!walker.currentNode.textContent.trim()) continue
      range.selectNodeContents(walker.currentNode)
      for (const r of range.getClientRects()) {
        for (let y = Math.max(0, Math.floor(r.top / h)); y < Math.min(rows, r.bottom / h); y++)
          for (let x = Math.max(0, Math.floor(r.left / w)); x < Math.min(cols, r.right / w); x++)
            dim.add(y * cols + x)
      }
    }
  }

  function paint() {
    ctx.clearRect(0, 0, innerWidth, innerHeight)
    ctx.fillStyle = getComputedStyle(document.documentElement)
      .getPropertyValue("--secondary")
      .trim()
    for (const cell of live) {
      ctx.globalAlpha = dim.has(cell) ? 0.032 : 0.145
      ctx.beginPath()
      ctx.roundRect((cell % cols) * w + 1, Math.floor(cell / cols) * h + 1, w - 2, h - 2, 1.7)
      ctx.fill()
    }
  }

  function refresh() {
    if (field.hidden || !live.size || frame) return
    frame = requestAnimationFrame(() => {
      frame = null
      measure()
      paint()
    })
  }

  function resize() {
    const oldCols = cols
    cols = Math.max(8, Math.round(innerWidth / 11))
    rows = Math.max(8, Math.round(innerHeight / 11))
    w = innerWidth / cols
    h = innerHeight / rows
    const ratio = Math.min(devicePixelRatio, 2)
    field.width = Math.round(innerWidth * ratio)
    field.height = Math.round(innerHeight * ratio)
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
    if (oldCols) live = new Set([...live].map((c) => id(c % oldCols, Math.floor(c / oldCols))))
    refresh()
  }

  function pause() {
    clearInterval(timer)
    timer = null
  }
  function resume() {
    if (!field.hidden && !document.hidden && live.size && !timer && !reduced.matches) timer = setInterval(step, 125)
  }
  function clear() {
    pause()
    live.clear()
    paint()
    try {
      sessionStorage.removeItem(key)
    } catch {}
  }
  function save() {
    pause()
    try {
      if (live.size) sessionStorage.setItem(key, JSON.stringify([cols, [...live]]))
      else sessionStorage.removeItem(key)
    } catch {}
  }
  function restore() {
    if (reduced.matches) return clear()
    try {
      const [width, cells] = JSON.parse(sessionStorage.getItem(key) || "[1,[]]")
      live = new Set(cells.map((c) => id(c % width, Math.floor(c / width))))
      if (live.size) revealToggle()
    } catch {}
    paint()
    refresh()
    resume()
  }

  document.addEventListener("click", (e) => {
    if (
      reduced.matches ||
      e.defaultPrevented ||
      e.button ||
      !e.detail ||
      e.metaKey ||
      e.ctrlKey ||
      e.shiftKey ||
      e.altKey ||
      !getSelection()?.isCollapsed ||
      e.target.closest(
        "a,button,input,textarea,select,summary,nav,.portrait,[contenteditable],dialog,svg,iframe,[role=button]",
      )
    )
      return
    // A first seed gesture also exposes the way to undo a saved reading preference.
    revealToggle()
    if (field.hidden) return
    const x = Math.floor(e.clientX / w),
      y = Math.floor(e.clientY / h)
    // Sample without repeating the previous colony, then rotate and reflect.
    let choice = randomInt(seeds.length - (previous < 0 ? 0 : 1))
    if (previous >= 0 && choice >= previous) choice++
    previous = choice
    const seed = seeds[choice]
    const swap = randomInt(2)
    const flipX = randomInt(2) ? 1 : -1
    const flipY = randomInt(2) ? 1 : -1
    seed.forEach((line, j) => {
      for (let i = 0; i < line.length; i++) {
        if (line[i] !== "O") continue
        const dx = (i - Math.floor(line.length / 2)) * flipX
        const dy = (j - Math.floor(seed.length / 2)) * flipY
        live.add(swap ? id(x + dy, y + dx) : id(x + dx, y + dy))
      }
    })
    // Send two to four gliders out along distinct diagonals.
    const directions = [
      [1, 1],
      [-1, 1],
      [-1, -1],
      [1, -1],
    ]
    const count = 2 + randomInt(3)
    for (let i = 0; i < count; i++) {
      const [[sx, sy]] = directions.splice(randomInt(directions.length), 1)
      const ox = 4 + randomInt(3),
        oy = 4 + randomInt(3)
      for (const [dx, dy] of glider) live.add(id(x + sx * (ox + dx), y + sy * (oy + dy)))
    }
    measure()
    paint()
    resume()
  })
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") clear()
  })
  document.addEventListener("visibilitychange", () => (document.hidden ? pause() : resume()))
  reduced.addEventListener("change", clear)
  window.addEventListener("resize", resize)
  document.addEventListener("scroll", refresh, { capture: true, passive: true })
  window.addEventListener("pagehide", save)
  window.addEventListener("pageshow", (e) => {
    if (e.persisted) {
      syncPreference()
      restore()
    }
  })
  new ResizeObserver(refresh).observe(document.querySelector("#quartz-body"))
  new MutationObserver(refresh).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["saved-theme"],
  })
  syncPreference()
  resize()
  if (performance.getEntriesByType("navigation")[0]?.type === "reload") clear()
  else restore()
})()
