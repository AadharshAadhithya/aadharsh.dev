const search = document.querySelector("#search")
function focusSearch() {
  if (search) search.focus()
  else location.assign("/publications#search")
}
document.addEventListener("keydown", (event) => {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
    event.preventDefault()
    focusSearch()
  }
})
if (search) {
  const papers = [...document.querySelectorAll(".paper")]
  const status = document.querySelector("[role=status]")
  function filter() {
    const query = search.value.trim().toLowerCase()
    let found = 0
    for (const paper of papers) {
      paper.hidden = !paper.textContent.toLowerCase().includes(query)
      if (!paper.hidden) found++
    }
    status.textContent = found ? found + " of " + papers.length : "No matches"
  }
  search.addEventListener("input", filter)
  window.addEventListener("pageshow", filter)
  if (location.hash === "#search") focusSearch()
}
