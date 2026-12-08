const $ = (id) => document.getElementById(id)
const params = new URLSearchParams(location.search)
const testId = params.get('id')
const token = params.get('token')
const apiBase = `/api/tests/${encodeURIComponent(testId || '')}`

function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[char])
}

async function load() {
  if (!testId || !token) {
    $('loading').textContent = 'Некорректная ссылка: нет ID теста или токена.'
    return
  }

  try {
    const response = await fetch(`${apiBase}/results?token=${encodeURIComponent(token)}`)
    const data = await response.json()
    if (!response.ok) throw new Error(data.error || 'Нет доступа')

    $('loading').classList.add('hidden')
    $('content').classList.remove('hidden')
    $('title').textContent = data.title
    $('csv').href = `${apiBase}/results.csv?token=${encodeURIComponent(token)}`

    const best = data.submissions.length ? Math.max(...data.submissions.map((s) => s.percent)) : 0
    $('stats').innerHTML = [
      `<div class="stat"><b>${data.count}</b><span>прохождений</span></div>`,
      `<div class="stat"><b>${data.average}%</b><span>средний балл</span></div>`,
      `<div class="stat"><b>${best}%</b><span>лучший результат</span></div>`,
      `<div class="stat"><b>${data.questions.length}</b><span>вопросов</span></div>`,
    ].join('')

    const rows = $('rows')
    rows.innerHTML = ''
    data.submissions.forEach((s) => {
      const tr = document.createElement('tr')
      const badge = s.percent >= 80 ? 'good' : s.percent >= 50 ? '' : 'poor'
      tr.innerHTML = `
        <td>${s.number}</td>
        <td>${esc(s.firstName || '')}</td>
        <td>${esc(s.lastName || '')}</td>
        <td>${esc(s.group || '—')}</td>
        <td class="center">${s.correct}/${s.total}</td>
        <td class="center"><span class="badge ${badge}">${s.percent}%</span></td>
        <td>${esc(s.submittedAt.replace('T', ' ').slice(0, 19))}</td>
        <td></td>
      `

      const details = document.createElement('details')
      const summary = document.createElement('summary')
      summary.textContent = 'показать'
      details.appendChild(summary)

      const list = document.createElement('ul')
      data.questions.forEach((question, i) => {
        const chosen = (s.answers[i] || []).map((n) => question.options[n]).join(' / ') || '—'
        const correct = question.correct.map((n) => question.options[n]).join(' / ')
        const li = document.createElement('li')
        li.textContent = `${question.text} — выбрано: ${chosen}; верно: ${correct}`
        list.appendChild(li)
      })
      details.appendChild(list)
      tr.lastElementChild.appendChild(details)
      rows.appendChild(tr)
    })

    $('empty').textContent = data.submissions.length ? '' : 'Никто ещё не проходил тест. Отправьте студентам ссылку на тест.'
  } catch (err) {
    $('loading').textContent = err.message
  }
}

$('copy-link').addEventListener('click', async () => {
  const link = `${location.origin}/test.html?id=${testId}`
  try {
    await navigator.clipboard.writeText(link)
    $('copy-link').textContent = 'Скопировано'
    setTimeout(() => { $('copy-link').textContent = 'Ссылка на тест' }, 1200)
  } catch {
    window.prompt('Скопируйте ссылку:', link)
  }
})

$('delete').addEventListener('click', async () => {
  if (!window.confirm('Удалить тест вместе со всеми ответами? Это нельзя отменить.')) return
  const response = await fetch(`${apiBase}?token=${encodeURIComponent(token)}`, { method: 'DELETE' })
  if (response.ok) {
    window.location.href = '/'
  } else {
    window.alert('Не удалось удалить тест')
  }
})

load()
