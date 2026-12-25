;(() => {
  const main = document.querySelector("main")
  const reading = main.classList.contains("reading")
  function add(parent, tag, text, cls) {
    const el = document.createElement(tag)
    if (cls) el.className = cls
    if (text) el.textContent = text
    parent.append(el)
    return el
  }
  function jump(parent, label, hash) {
    add(parent, "a", label).href = "#" + hash
  }
  const ta = document.documentElement.lang === "ta"
  const local = ["localhost", "127.0.0.1"].includes(location.hostname)
  const enabled = main.dataset.giscus === "enabled"
  const live =
    enabled &&
    ["https://aadharsh.dev", "https://www.aadharsh.dev"].includes(location.origin)
  const garden = main.classList.contains("garden")
  if (reading && !garden) {
    const guide = add(main, "aside", "", "guide")
    main.prepend(guide)
    const contents = add(guide, "details")
    const summary = add(contents, "summary", ta ? "உள்ளடக்கம்" : "Contents")
    const current = add(summary, "span")
    const desktop = matchMedia("(min-width: 860px)")
    const layout = () => {
      contents.open = desktop.matches
    }
    layout()
    desktop.addEventListener("change", layout)
    const title = document.querySelector(".research-title h1,main h1")
    if (title) {
      title.id ||= "intro"
      jump(contents, ta ? "அறிமுகம்" : "Introduction", title.id)
    }
    main.querySelectorAll("article h2, article h3").forEach((h, i) => {
      h.id ||= "section-" + i
      jump(contents, h.textContent.trim(), h.id)
      if (h.tagName === "H3") contents.lastChild.classList.add("subsection")
    })

    if (enabled && (local || live)) jump(contents, ta ? "கருத்துகள்" : "Discussion", "discussion")
    const items = [...contents.querySelectorAll("a")]
    const targets = items.map((a) => a.getAttribute("href").slice(1))
    let selected
    function track() {
      let active = 0
      targets.forEach((id, i) => {
        const el = document.getElementById(id)
        if (el && el.getBoundingClientRect().top <= Math.max(95, innerHeight * 0.22)) active = i
      })
      if (innerHeight + scrollY >= document.documentElement.scrollHeight - 2)
        active = items.length - 1
      if (selected === active) return
      selected = active
      items.forEach((a, i) =>
        i === active
          ? a.setAttribute("aria-current", "location")
          : a.removeAttribute("aria-current"),
      )
      current.textContent = items[active].textContent
      if (desktop.matches) {
        const link = items[active]
        if (
          link.offsetTop < contents.scrollTop ||
          link.offsetTop + link.offsetHeight > contents.scrollTop + contents.clientHeight
        )
          contents.scrollTop = link.offsetTop - 40
      }
    }
    contents.addEventListener("click", (e) => {
      if (e.target.closest("a") && !desktop.matches) contents.open = false
    })
    document.addEventListener("click", (e) => {
      if (!desktop.matches && !guide.contains(e.target)) contents.open = false
    })
    guide.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        contents.open = false
        summary.focus()
      }
    })
    window.addEventListener("scroll", track, { passive: true })
    window.addEventListener("resize", track)
    new ResizeObserver(track).observe(main)
    track()
  }
  function explore(nodes, selected) {
    const panel = add(main, "aside", "", "explorer")
    main.prepend(panel)
    const tree = add(panel, "details")
    const wide = matchMedia("(min-width: 860px)")
    tree.open = wide.matches
    wide.addEventListener("change", () => {
      tree.open = wide.matches
    })
    add(tree, "summary", ta ? "குறிப்புகள்" : "Explorer")
    const body = add(tree, "div", "", "explorer-body")
    const input = add(body, "input")
    input.type = "search"
    input.placeholder = ta ? "தேடுக…" : "Search notes…"
    input.setAttribute("aria-label", input.placeholder)
    const home = add(body, "a", ta ? "தோட்டம்" : "Garden overview")
    home.href = "/garden"
    if (!selected) home.setAttribute("aria-current", "page")
    const topics = add(body, "div", "", "explorer-topics")
    const groups = new Map()
    const entries = []
    for (const item of nodes
      .filter((n) => n.garden)
      .sort((a, b) => a.group.localeCompare(b.group) || a.title.localeCompare(b.title))) {
      if (!groups.has(item.group)) {
        const folder = add(topics, "details")
        add(folder, "summary", item.group)
        groups.set(item.group, folder)
      }
      const folder = groups.get(item.group)
      const a = add(folder, "a", item.name)
      a.href = item.url
      a.lang = item.language
      if (item === selected) {
        folder.open = true
        a.setAttribute("aria-current", "page")
      }
      entries.push([
        a,
        [item.title, item.alternateTitle, item.summary, item.group].join(" ").toLowerCase(),
      ])
    }
    const empty = add(topics, "small", ta ? "குறிப்புகள் இல்லை" : "No matching notes")
    empty.hidden = true
    const current = topics.querySelector('details a[aria-current="page"]')
    function revealCurrent() {
      if (!current?.getClientRects().length || input.value.trim()) return
      // Scroll only the Explorer so the article keeps its reading position.
      const top = topics.getBoundingClientRect().top + topics.clientTop
      const row = current.getBoundingClientRect()
      const start = Math.max(top, 0)
      const end = Math.min(top + topics.clientHeight, window.innerHeight)
      if (end <= start) return
      if (row.top < start || row.bottom > end) {
        topics.scrollTop += (row.top + row.bottom - start - end) / 2
      }
    }
    if (current) {
      tree.addEventListener("toggle", revealCurrent)
      current.closest("details").addEventListener("toggle", revealCurrent)
      document.fonts.ready.then(() => requestAnimationFrame(revealCurrent))
    }
    let beforeSearch
    input.oninput = () => {
      const query = input.value.trim().toLowerCase()
      if (query && !beforeSearch) {
        beforeSearch = new Set([...groups.values()].filter((folder) => folder.open))
      }
      for (const [a, terms] of entries) a.hidden = !terms.includes(query)
      for (const folder of groups.values()) {
        folder.hidden = !folder.querySelector("a:not([hidden])")
        if (query) folder.open = !folder.hidden
        else if (beforeSearch) folder.open = beforeSearch.has(folder)
      }
      empty.hidden = entries.some(([a]) => !a.hidden)
      if (!query && beforeSearch) {
        beforeSearch = null
        revealCurrent()
      }
    }
    input.onkeydown = (e) => {
      if (e.key === "Enter") entries.find(([a]) => !a.hidden)?.[0].click()
      if (e.key === "Escape") {
        input.value = ""
        input.oninput()
      }
    }
  }
  function setupNotes(nodes, selected) {
    const paths = new Map()
    for (const item of nodes) {
      const prefix = item.garden ? "/garden/" : "/blog/"
      paths.set(prefix + item.slug, item)
      if (item.alternate) paths.set(prefix + item.alternate, item)
    }
    function resolve(link) {
      if (!link || link.origin !== location.origin || link.closest(".network,.languages")) return
      return paths.get(decodeURIComponent(link.pathname))
    }
    const tip = add(main, "div", "", "note-tip")
    tip.hidden = true
    const hide = () => {
      tip.hidden = true
    }
    function show(e) {
      const a = e.target.closest("a")
      const n = resolve(a)
      if (!n || !n.summary || e.pointerType === "touch") return hide()
      const r = a.getBoundingClientRect()
      tip.replaceChildren()
      add(tip, "strong", n.title)
      add(tip, "div", n.summary)
      tip.hidden = false
      tip.style.left = Math.max(8, Math.min(innerWidth - tip.offsetWidth - 12, r.left)) + "px"
      tip.style.top =
        (r.bottom + tip.offsetHeight + 16 < innerHeight
          ? r.bottom + 8
          : r.top - tip.offsetHeight - 8) + "px"
    }
    main.addEventListener("pointerover", show)
    main.addEventListener("focusin", show)
    main.addEventListener("pointerout", hide)
    main.addEventListener("focusout", hide)
    window.addEventListener("scroll", hide, true)
    if (!selected) return
    const original = main.querySelector("article")
    const trail = [{ node: selected, article: original, url: location.pathname }]
    const panel = add(main, "section", "", "note-stack")
    panel.hidden = true
    const tools = add(panel, "div", "", "stack-tools")
    const list = add(tools, "div", "", "trail")
    const close = add(tools, "button", "Close ×")
    const slot = add(panel, "div", "", "stack-body")
    let revision = 0
    function display() {
      revision++
      hide()
      const open = trail.length > 1
      panel.hidden = !open
      main.classList.toggle("split", open)
      list.replaceChildren()
      slot.replaceChildren()
      if (!open) return
      for (const [i, page] of trail.entries()) {
        const b = add(list, "button", page.node.title)
        if (i === trail.length - 1) b.setAttribute("aria-current", "page")
        b.onclick = () => {
          trail.splice(i + 1)
          display()
        }
      }
      const page = trail.at(-1)
      slot.append(page.article)
      add(slot, "a", "Open as page ↗", "permalink").href = page.url
      slot.scrollTop = 0
      panel.scrollIntoView({ block: "nearest" })
    }
    close.onclick = () => {
      trail.splice(1)
      display()
    }
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !main.querySelector("dialog[open]")) {
        hide()
        if (trail.length > 1) {
          trail.pop()
          display()
        }
      }
    })
    main.addEventListener("click", async (e) => {
      const link = e.target.closest("a")
      const node = resolve(link)
      if (
        !node?.garden ||
        link.matches(".permalink") ||
        link.closest(".explorer") ||
        e.metaKey ||
        e.ctrlKey ||
        e.shiftKey ||
        e.altKey ||
        e.button !== 0
      )
        return
      e.preventDefault()
      hide()
      const idx = trail.findIndex((t) => t.node === node)
      if (idx >= 0) {
        trail.splice(idx + 1)
        display()
        return
      }
      const serial = ++revision
      const url = link.pathname
      try {
        const response = await fetch(url)
        if (!response.ok) throw Error()
        const doc = new DOMParser().parseFromString(await response.text(), "text/html")
        if (serial !== revision) return
        const article = doc.querySelector("main.garden article")
        if (!article) throw Error()
        article.lang = doc.documentElement.lang
        article.querySelectorAll("[id]").forEach((el) => el.removeAttribute("id"))
        article.querySelectorAll("a[href]").forEach((a) => {
          a.href = new URL(a.getAttribute("href"), response.url).href
        })
        if (!panel.contains(link)) trail.splice(1)
        trail.push({ node, article, url })
        display()
      } catch {
        if (serial === revision) location.assign(url)
      }
    })
  }
  let species = {}
  // Join the tiles at the same height so the soil continues across topics.
  function soil(plant, root, amount) {
    const strip = add(plant, "div", "", "soil")
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg")
    svg.setAttribute("viewBox", "0 0 240 36")
    svg.setAttribute("preserveAspectRatio", "none")
    svg.setAttribute("aria-hidden", "true")
    strip.append(svg)
    const path = (d, opacity, width = 1, fill = false) => {
      const p = document.createElementNS(svg.namespaceURI, "path")
      p.setAttribute("d", d)
      p.setAttribute("fill", fill ? "currentColor" : "none")
      p.setAttribute("stroke", fill ? "none" : "currentColor")
      p.setAttribute("stroke-width", width)
      p.setAttribute("stroke-linecap", "round")
      p.setAttribute("opacity", opacity)
      svg.append(p)
    }
    let seed = plant.parentElement.childElementCount * 179
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    const x = root * 240
    const height = (u) =>
      7 +
      Math.sin((Math.PI * u) / 240) *
        (1.7 * Math.sin(u / 17) + 0.8 * Math.sin(u / 6) - 2.8 * Math.exp(-(((u - x) / 21) ** 2)))
    const top = Array.from({ length: 121 }, (_, i) => [
      i * 2,
      height(i * 2) + Math.sin((i * Math.PI) / 120) * (rand() - 0.5) * 1.4,
    ])
    const edge = "M" + top.join(" L")
    path(edge + " L240 21 Q180 26 120 23 T0 21 Z", 0.075, 0, true)
    path(edge, 0.7, 1.15)
    let marks = "",
      grass = ""
    for (let i = 0; i < 105; i++) {
      const u = 5 + rand() * 230,
        v = height(u) + 2 + rand() ** 2 * 15
      marks += "M" + u + " " + v + "l" + (rand() * 3 + 0.25) + " " + -rand() * 1.25
    }
    for (let i = 0; i < 6; i++) {
      const u = 8 + rand() * 224,
        v = height(u)
      if (Math.abs(u - x) < 15) continue
      for (let j = -1; j <= 1; j++)
        grass += "M" + u + " " + v + "q" + j + " -3 " + j * 4 + " " + (-3 - rand() * 4)
    }
    path(marks, 0.43, 0.9)
    path(grass, 0.52, 1)
    const y = height(x)
    path("M" + x + " 0 L" + x + " " + y, 1, 1.6)
    // Short branching rootlets grow with the canopy.
    function rootlet(u, v, angle, len, depth) {
      const a = u + Math.sin(angle) * len,
        b = v + Math.cos(angle) * len
      path(
        "M" +
          u +
          " " +
          v +
          " Q" +
          ((u + a) / 2 + rand() * 4 - 2) +
          " " +
          (v + b) / 2 +
          " " +
          a +
          " " +
          b,
        0.72,
        depth * 0.4 + 0.2,
      )
      if (depth > 1)
        for (const side of [-1, 1])
          rootlet(a, b, angle * 0.7 + side * (0.45 + rand() * 0.55), len * 0.66, depth - 1)
    }
    for (const angle of [-1.12, 0.05, 1.18])
      rootlet(x, y, angle, 5 + 6 * Math.min(1, amount / 10), 3)
  }
  let bedObserver
  function enableBedScroll(plot, bed) {
    bedObserver?.disconnect()
    plot.querySelector(".plant-arrows")?.remove()
    if (bed.children.length < 2) return
    const controls = add(plot, "div", "", "plant-arrows")
    const buttons = [-1, 1].map((direction) => {
      const button = add(controls, "button", direction < 0 ? "←" : "→")
      button.type = "button"
      button.setAttribute("aria-label", direction < 0 ? "Previous plants" : "Next plants")
      button.onclick = () => move(direction)
      return button
    })
    function move(direction) {
      bed.scrollBy({
        left: direction * bed.firstElementChild.getBoundingClientRect().width,
        behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
      })
    }
    function refresh() {
      const max = bed.scrollWidth - bed.clientWidth
      const left = bed.scrollLeft > 1,
        right = bed.scrollLeft < max - 1
      bed.classList.toggle("more-left", left)
      bed.classList.toggle("more-right", right)
      controls.hidden = max <= 1
      buttons[0].disabled = !left
      buttons[1].disabled = !right
      bed.tabIndex = max > 1 ? 0 : -1
    }
    bed.setAttribute("role", "group")
    bed.setAttribute("aria-label", "Topic plants")
    bed.addEventListener("keydown", (e) => {
      if (e.target !== bed || !["ArrowLeft", "ArrowRight"].includes(e.key)) return
      e.preventDefault()
      move(e.key === "ArrowLeft" ? -1 : 1)
    })
    bed.addEventListener("focusin", (e) => {
      if (e.target === bed || !e.target.matches(":focus-visible")) return
      const edge = bed.getBoundingClientRect(),
        target = e.target.getBoundingClientRect()
      if (target.left < edge.left + 40 || target.right > edge.right - 40)
        bed.scrollLeft += target.left + target.width / 2 - edge.left - edge.width / 2
    })
    bed.addEventListener("scroll", refresh, { passive: true })
    bedObserver = new ResizeObserver(refresh)
    bedObserver.observe(bed)
    refresh()
  }
  function gardenBed(notes, plants, plot = main.nextElementSibling) {
    const bed = add(plot, "div", "", "garden-bed")
    bed.style.setProperty("--plant-count", Math.max(plants.length, 1))
    if (!notes.length && !plants.length) {
      bed.classList.add("empty-bed")
      growTree(bed, [], null, "fern")
    }
    for (const { group, grammar, generation } of plants) {
      const members = notes.filter((n) => n.group === group)
      growTree(bed, members, group, grammar, generation)
    }
    enableBedScroll(plot, bed)
  }
  function growTree(bed, notes, group, grammar, fixedGeneration) {
    const count = notes.length
    const plant = add(bed, "div", "", "note-tree")
    plant.setAttribute("role", "group")
    plant.setAttribute("aria-label", group || "Garden seedling")
    plant.dataset.grammar = grammar
    const paper = add(plant, "div", "", "tree-paper")
    const svg = (parent, tag, attrs) => {
      const el = document.createElementNS("http://www.w3.org/2000/svg", tag)
      for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v)
      parent.append(el)
      return el
    }
    const scene = svg(paper, "svg", {
      viewBox: "0 0 340 208",
      "aria-hidden": !count,
      role: "group",
      fill: "none",
      stroke: "currentColor",
      "stroke-linecap": "round",
    })
    function line(d, width = 1, opacity = 1) {
      svg(scene, "path", { d, "stroke-width": width, opacity })
    }
    const label = ""
    if (group && !count) {
      const offset = 0.5
      scene.style.transform = "translateX(" + ((offset - 0.5) / 0.45) * 100 + "%)"
      soil(plant, offset, 0)
    }

    if (group) {
      const summary = [...main.querySelectorAll("details.topic-list > summary")].find(
        (item) => item.textContent.trim() === group.trim(),
      )
      const name = add(plant, summary ? "button" : "div", group, "plant-topic")
      if (summary) {
        name.type = "button"
        name.addEventListener("click", () => {
          summary.parentElement.open = true
          summary.focus({ preventScroll: true })
          summary.scrollIntoView({
            block: "start",
            behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
          })
        })
      }
    }
    const caption = group ? add(plant, "div", label, "tree-caption") : null
    if (!count) {
      plant.classList.add("seedling")
      scene.setAttribute("viewBox", group ? "0 0 130 82" : "0 0 130 94")
      line("M64 82 Q61 68 66 55 T64 26 M65 57 Q61 42 39 39 M67 43 Q75 26 93 22", 1.6)
      line(
        "M39 39 Q24 39 17 24 Q48 18 57 43 Q46 41 39 39 M73 33 Q75 10 111 10 Q99 33 73 33 M65 31 Q51 25 54 8 Q68 15 65 31",
        1.3,
      )
      line(
        "M25 28 L55 42 M80 27 L104 14 M57 15 L65 29" +
          (group ? "" : " M27 83 Q61 79 104 83 M51 87 L78 86"),
        0.95,
        0.68,
      )
      return
    }
    const { axiom, rules, angle: degrees, lean, generations } = species[grammar]
    const budgets = [1, 2, 4, 7, 50, 100, 200, 400, 800]
    let generation = 0,
      word = axiom
    // Expand in parallel. Keep adding generations when an unusual grammar
    // produces too few leaf sites for the desired number of notes.
    do {
      generation++
      word = word.replace(/[A-Zf]/g, (symbol) => rules[symbol] ?? symbol)
    } while (
      fixedGeneration !== undefined
        ? generation < fixedGeneration
        : generation < generations &&
          (count > budgets[generation - 1] ||
            (word.includes("X") && word.split("X").length - 1 < Math.min(count, 200)))
    )
    plant.dataset.generation = generation
    const stack = [],
      tips = [],
      strokes = []
    const turn = (degrees * Math.PI) / 180
    let x = 0,
      y = 0,
      heading = ((lean - 90) * Math.PI) / 180
    for (const op of word) {
      if (op === "[") stack.push([x, y, heading])
      if (op === "]") [x, y, heading] = stack.pop()
      if (op === "+") heading -= turn
      if (op === "-") heading += turn
      if (op === "F" || op === "f") {
        const a = x,
          b = y
        x += Math.cos(heading)
        y += Math.sin(heading)
        if (op === "f") continue
        strokes.push({ a, b, x, y, depth: stack.length })
      }
      if (op === "X") tips.push({ x, y, heading })
    }
    let xmin = 0,
      xmax = 0,
      ymin = 0,
      ymax = 0
    for (const p of strokes) {
      xmin = Math.min(p.a, p.x, xmin)
      xmax = Math.max(p.a, p.x, xmax)
      ymin = Math.min(p.b, p.y, ymin)
      ymax = Math.max(p.b, p.y, ymax)
    }
    // A curve can have no explicit buds. Fall back to its drawn vertices.
    if (tips.length < Math.min(count, 200)) {
      for (const { x, y, a, b } of strokes) tips.push({ x, y, heading: Math.atan2(y - b, x - a) })
    }
    const extent = 95 + 201 * Math.sqrt(Math.min(1, count / 10))
    // Fix the planting point even when a new generation changes the canopy.
    const base = 162
    const scale = Math.min(
      extent / Math.max(xmax - xmin, ymax - ymin),
      xmin < 0 ? (base - 19) / -xmin : Infinity,
      xmax > 0 ? (305 - base) / xmax : Infinity,
    )
    const X = (u) => base + u * scale,
      Y = (v) => 312 + (v - ymax) * scale
    scene.setAttribute("viewBox", "0 0 324 324")
    line("M" + X(0) + " " + Y(0) + " V324", 3.1)
    soil(plant, X(0) / 324, count)
    paper.after(plant.lastElementChild)

    const paths = []
    for (const s of strokes) {
      paths[s.depth] =
        (paths[s.depth] || "") +
        "M" +
        X(s.a).toFixed(2) +
        " " +
        Y(s.b).toFixed(2) +
        "L" +
        X(s.x).toFixed(2) +
        " " +
        Y(s.y).toFixed(2)
    }
    paths.forEach((d, i) => line(d, Math.max(1, 3.1 * 0.84 ** i), Math.max(0.55, 1 - 0.055 * i)))
    // Pick well-spaced terminals only after the complete plant is drawn.
    const leaves = []
    for (const tip of tips) tip.distance = Infinity
    const ordered = notes
    for (const note of ordered.slice(0, 200)) {
      const best = tips.reduce((a, b) => (a.distance > b.distance ? a : b))
      if (!best || best.distance < 1e-10) break
      leaves.push({ note, end: [X(best.x), Y(best.y)], angle: 90 + (best.heading * 180) / Math.PI })
      for (const p of tips)
        p.distance = Math.min(p.distance, (p.x - best.x) ** 2 + (p.y - best.y) ** 2)
    }
    for (const {
      note,
      end: [x, y],
      angle,
    } of leaves) {
      const link = svg(scene, "a", {
        role: "link",
        tabindex: 0,
        href: note.url,
        "aria-label": note.name + " · " + note.group,
        lang: note.language,
        transform:
          "translate(" +
          x +
          " " +
          y +
          ") rotate(" +
          angle +
          ") scale(" +
          (count > 25 ? 0.62 : 1.05) +
          ")",
      })
      svg(link, "circle", { r: 10, fill: "transparent", stroke: "none" })
      svg(link, "path", {
        d: "M0 3 C-8 -1 -5 -9 1 -14 C6 -8 8 -2 0 3 Z",
        fill: "currentColor",
        "stroke-width": 0.8,
      })
      svg(link, "path", { d: "M0 3 Q-1 -4 1 -10", stroke: "var(--light)", "stroke-width": 0.8 })
      for (const event of ["pointerenter", "focus"])
        link.addEventListener(event, () => {
          caption.textContent = note.name
        })
      for (const event of ["pointerleave", "blur"])
        link.addEventListener(event, () => {
          caption.textContent = label
        })
    }
  }
  async function graph() {
    const data = await (await fetch("/garden.json")).json()
    const active = decodeURIComponent(location.pathname.split("/").pop())
    for (const item of data.nodes) {
      const useOther = item.alternate && item.lang !== document.documentElement.lang
      item.language = useOther ? document.documentElement.lang : item.lang
      item.name = useOther ? item.alternateTitle : item.title
      item.url = (item.garden ? "/garden/" : "/blog/") + (useOther ? item.alternate : item.slug)
    }
    const leaves = data.nodes.filter((n) => n.garden)
    species = data.grammars ?? {}
    if (document.body.dataset.slug === "garden" && (data.plants?.length || !leaves.length)) {
      // Keep the sticky Explorer and graph inside the reading area.
      const plot = document.createElement("section")
      plot.className = "garden-plot"
      plot.id = "plants"
      plot.setAttribute("aria-label", "Garden plants")
      main.after(plot)
      gardenBed(leaves, data.plants || [])
    }
    if (!leaves.length) return
    const selected =
      location.pathname.startsWith("/garden/") &&
      data.nodes.find((n) => n.slug === active || n.alternate === active)
    explore(data.nodes, selected)
    const edges = data.edges.filter((pair) => !selected || pair.includes(selected.slug))
    const linked = new Set(edges.flat())
    const nodes = data.nodes.filter((n) =>
      selected ? linked.has(n.slug) || n === selected : n.garden || linked.has(n.slug),
    )
    const rail = add(main, "aside", "", "garden-rail")
    main.classList.add("workspace")
    const box = add(rail, "section")
    box.id = "garden-map"
    const refs = main.querySelector(".garden-refs")
    if (refs) rail.append(refs)
    const related = selected
      ? nodes.filter(
          (n) =>
            n !== selected &&
            n.garden &&
            edges.some(([from, to]) => from === selected.slug && to === n.slug),
        )
      : nodes.filter((n) => !n.garden)
    if (related.length) {
      const links = add(rail, "section", "", "garden-refs")
      add(links, "div", selected ? "Related notes" : "Connected essays", "garden-label")
      for (const n of related) add(links, "a", n.name).href = n.url
    }
    setupNotes(data.nodes, selected)
    if (selected && !edges.length) {
      box.remove()
      return
    }
    const bar = add(box, "div", "", "map-bar")
    add(bar, "strong", ta ? "தொடர்புகள்" : selected ? "Local graph" : "Graph view")
    const expand = add(bar, "button", "Expand ↗")
    const reset = add(bar, "button", ta ? "மீட்டமை" : "Reset")
    const dialog = add(main, "dialog", "", "graph-modal")
    dialog.setAttribute("aria-label", "Expanded graph")
    expand.onclick = () => {
      if (dialog.open) {
        dialog.close()
        return
      }
      dialog.append(box)
      expand.textContent = "Close ×"
      dialog.showModal()
    }
    dialog.onclose = () => {
      rail.prepend(box)
      expand.textContent = "Expand ↗"
      expand.focus({ preventScroll: true })
    }
    const stage = add(box, "div", "", "network")
    stage.style.height = Math.max(290, nodes.length * 48) + "px"
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg")
    stage.append(svg)
    const info = add(box, "small", "", "map-info")
    const points = new Map()

    const lines = []
    const help = ta
      ? "புள்ளியை இழுத்து நகர்த்தலாம். படிக்கப் புள்ளியைத் தேர்ந்தெடுக்கவும்."
      : "Select a node to read. Drag to rearrange."
    function highlight(slug) {
      const near = new Set([slug])
      for (const [a, b, line] of lines) {
        const lit = a === slug || b === slug
        if (lit) {
          near.add(a)
          near.add(b)
        }
        line.setAttribute("class", lit ? "lit" : "")
      }
      for (const [key, p] of points) p.el.style.opacity = !slug || near.has(key) ? 1 : 0.42
      info.textContent = slug
        ? points.get(slug).title + " · " + (near.size - 1) + " connections"
        : help
    }
    function draw() {
      for (const p of points.values()) {
        p.el.style.left = p.x + "%"
        p.el.style.top = p.y + "%"
      }
      for (const [a, b, line] of lines) {
        const u = points.get(a),
          v = points.get(b)
        for (const [k, val] of Object.entries({ x1: u.x, y1: u.y, x2: v.x, y2: v.y }))
          line.setAttribute(k, val + "%")
      }
    }
    for (const item of nodes) {
      const { slug, name: title } = item
      const el = add(stage, "a", "", "point")
      el.lang = item.language
      el.href = item.url
      if (!item.garden) el.classList.add("essay-node")
      if (item === selected) el.setAttribute("aria-current", "page")
      add(el, "span", title)
      const p = { el, title }
      points.set(slug, p)
      for (const event of ["pointerenter", "focus"])
        el.addEventListener(event, () => highlight(slug))
      for (const event of ["pointerleave", "blur"])
        el.addEventListener(event, () => highlight(null))
      let start,
        moved = false
      el.onpointerdown = (e) => {
        if (e.button !== 0) return
        moved = false
        start = [e.clientX, e.clientY]
        el.setPointerCapture(e.pointerId)
      }
      el.ondragstart = (e) => e.preventDefault()
      el.onpointermove = (e) => {
        if (!start || !el.hasPointerCapture(e.pointerId)) return
        if (Math.hypot(e.clientX - start[0], e.clientY - start[1]) < 5) return
        moved = true
        const r = stage.getBoundingClientRect()
        p.x = Math.max(17, Math.min(83, (100 * (e.clientX - r.left)) / r.width))
        p.y = Math.max(6, Math.min(80, (100 * (e.clientY - r.top)) / r.height))
        draw()
      }
      el.onlostpointercapture = () => {
        start = null
      }
      el.onclick = (e) => {
        if (moved && e.detail) e.preventDefault()
      }
    }
    const seen = new Set()
    for (const [a, b] of edges) {
      const key = [a, b].sort().join("/")
      if (seen.has(key) || a === b) continue
      seen.add(key)
      const line = document.createElementNS(svg.namespaceURI, "line")
      svg.append(line)
      lines.push([a, b, line])
    }
    reset.onclick = () => {
      if (selected) Object.assign(points.get(selected.slug), { x: 50, y: 42 })
      const ring = nodes.filter((n) => n !== selected)
      ring.forEach(({ slug }, i) => {
        const p = points.get(slug)
        if (ring.length > 20) {
          const theta = i * Math.PI * (3 - Math.sqrt(5))
          const radius = 41 * Math.sqrt((i + 1) / ring.length)
          p.x = 50 + radius * Math.cos(theta)
          p.y = 50 + radius * Math.sin(theta)
          return
        }
        const t = (i * 2 * Math.PI) / ring.length
        p.x = 50 + 32 * Math.sin(t)
        p.y = 42 - 34 * Math.cos(t)
      })
      draw()
      highlight(null)
    }
    reset.click()
    const legend = add(box, "div", "", "node-key")
    add(legend, "span", ta ? "குறிப்பு" : "Note")
    if (nodes.some((n) => !n.garden)) add(legend, "span", ta ? "கட்டுரை" : "Essay")
    if (selected) add(box, "a", "View all connections ↗", "all-graph").href = "/garden#garden-map"
    if (location.hash === "#garden-map") expand.click()
  }
  if (garden) graph().catch(console.warn)

  const lab = document.querySelector("#signal-lab")
  if (lab) {
    lab.innerHTML =
      '<figure><div class="legend"><span>Radio A · 4 Hz</span><span></span></div><svg viewBox="0 0 600 170" role="img" aria-label="Two tones over one second"><path d="M0 85H600 M150 0V170 M300 0V170 M450 0V170"/><path/><path/></svg><div class="ticks"><span>0 s</span><span>0.5 s</span><span>1 s</span></div><label>Offset <input type="range" min="0" max="4" step="0.25" value="1"><output></output></label><figcaption><b>Figure 1.</b> Two ideal tones at illustrative frequencies. <span></span></figcaption></figure>'
    const slider = lab.querySelector("input")
    slider.oninput = () => {
      const d = Number(slider.value)
      lab.querySelector("output").textContent = d + " Hz"
      lab.querySelector(".legend span:last-child").textContent = "Radio B · " + (4 + d) + " Hz"
      lab.querySelector("figcaption span").textContent = d
        ? "First half-turn of phase difference at " + (0.5 / d).toFixed(3) + " s."
        : "The traces coincide."
      lab.querySelectorAll("path").forEach((path, i) => {
        if (i)
          path.setAttribute(
            "d",
            Array.from(
              { length: 601 },
              (_, x) =>
                (x ? "L" : "M") +
                x +
                " " +
                (85 - 68 * Math.cos((2 * Math.PI * (i === 1 ? 4 : 4 + d) * x) / 600)),
            ).join(""),
          )
      })
    }
    slider.oninput()
  }
  if (!reading || !enabled || !(local || live)) return
  const discussion = add(garden ? main.querySelector("article") : main, "section")
  discussion.id = "discussion"
  add(discussion, "h2", ta ? "கருத்துகள்" : "Discussion")
  if (live) {
    const theme = () =>
      document.documentElement.getAttribute("saved-theme") === "dark" ? "transparent_dark" : "light"
    const script = document.createElement("script")
    script.src = "https://giscus.app/client.js"
    script.crossOrigin = "anonymous"
    script.async = true
    Object.assign(script.dataset, {
      repo: "AadharshAadhithya/aadharsh-dev-comments",
      repoId: "R_kgDOWg2qBA",
      category: "Announcements",
      categoryId: "DIC_kwDOWg2qBM4DOTnj",
      mapping: "pathname",
      strict: "1",
      reactionsEnabled: "1",
      emitMetadata: "0",
      inputPosition: "top",
      theme: theme(),
      lang: "en",
      loading: "lazy",
    })
    const widget = add(discussion, "div", "", "giscus")
    widget.append(script)
    new MutationObserver(() => {
      widget
        .querySelector("iframe")
        ?.contentWindow?.postMessage(
          { giscus: { setConfig: { theme: theme() } } },
          "https://giscus.app",
        )
    }).observe(document.documentElement, { attributes: true, attributeFilter: ["saved-theme"] })
    const fallback = add(discussion, "a", "View discussions on GitHub ↗")
    fallback.href = "https://github.com/AadharshAadhithya/aadharsh-dev-comments/discussions"
    return
  }
  add(
    discussion,
    "small",
    ta
      ? "முன்னோட்டம் · கருத்துகள் இந்த உலாவியில் மட்டுமே சேமிக்கப்படும்."
      : "Local preview · Only you can see comments saved in this browser.",
  )
  const key = "garden-preview:" + location.pathname
  let comments = []
  try {
    comments = JSON.parse(localStorage.getItem(key) || "[]")
  } catch {}
  const thread = add(discussion, "div")
  function compose(parent, id) {
    const form = add(parent, "form")
    const field = add(form, "textarea")
    field.placeholder =
      id === null
        ? ta
          ? "கருத்தைப் பதிவிடுங்கள்…"
          : "Leave a comment…"
        : ta
          ? "பதில் எழுதுங்கள்…"
          : "Write a reply…"
    field.setAttribute("aria-label", field.placeholder)
    field.required = true
    field.maxLength = 4000
    add(
      form,
      "button",
      id === null
        ? ta
          ? "கருத்தைச் சேமி"
          : "Add local comment"
        : ta
          ? "பதிலைச் சேமி"
          : "Add local reply",
    )
    if (id !== null) {
      const cancel = add(form, "button", ta ? "ரத்து செய்" : "Cancel")
      cancel.type = "button"
      cancel.onclick = () => form.remove()
      field.focus()
    }
    form.onsubmit = (e) => {
      e.preventDefault()
      if (!field.value.trim()) return
      const next = comments.concat({ parent: id, text: field.value.trim(), time: Date.now() })
      try {
        localStorage.setItem(key, JSON.stringify(next))
      } catch {
        add(form, "small", "Couldn’t save in this browser.")
        return
      }
      comments = next
      field.value = ""
      render()
    }
  }
  function render() {
    thread.replaceChildren()
    const parents = []
    comments.forEach(({ parent, text, time }, i) => {
      const item = add(parents[parent] || thread, "div", "", "reply")
      parents.push(item)
      add(item, "small", "You · " + new Date(time).toLocaleString())
      add(item, "p", text)
      add(item, "button", ta ? "பதில்" : "Reply").onclick = () => {
        if (!item.querySelector(":scope > form")) compose(item, i)
      }
    })
  }
  render()
  compose(discussion, null)
})()
