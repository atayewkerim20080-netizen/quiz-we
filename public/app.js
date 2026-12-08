const $ = (id) => document.getElementById(id)
const READY_TEST = {
  id: 'quiz10q01',
  title: 'Тест по общим знаниям · 10 вопросов',
  token: 'd1a602a1-7d7d-47b5-b83b-413fb66a6e67',
}

let questions = []

function newQuestion() {
  return { text: '', type: 'single', options: ['', ''], correct: [0] }
}

function button(text, className, onClick) {
  const el = document.createElement('button')
  el.className = className
  el.textContent = text
  el.addEventListener('click', onClick)
  return el
}

function renderQuestions() {
  const box = $('questions')
  box.innerHTML = ''
  questions.forEach((q, i) => box.appendChild(questionCard(q, i)))
}

function questionCard(question, index) {
  const card = document.createElement('div')
  card.className = 'question-card'

  const head = document.createElement('div')
  head.className = 'question-head'

  const title = document.createElement('strong')
  title.textContent = `Вопрос ${index + 1}`

  const type = document.createElement('select')
  type.innerHTML = '<option value="single">Один верный</option><option value="multi">Несколько верных</option>'
  type.value = question.type
  type.addEventListener('change', () => {
    question.type = type.value
    if (question.type === 'single' && question.correct.length > 1) question.correct = [question.correct[0]]
    renderOptions(optionsBox, question, index)
  })

  const remove = button('×', 'icon-btn', () => {
    questions.splice(index, 1)
    renderQuestions()
  })
  remove.title = 'Удалить вопрос'

  head.append(title, type, remove)

  const text = document.createElement('textarea')
  text.placeholder = 'Текст вопроса'
  text.value = question.text
  text.addEventListener('input', () => { question.text = text.value })

  const hint = document.createElement('p')
  hint.className = 'hint'
  hint.textContent = 'Отметьте правильный вариант(ы) слева'
  hint.style.margin = '8px 0'

  const optionsBox = document.createElement('div')
  card.append(head, text, hint, optionsBox)
  renderOptions(optionsBox, question, index)
  return card
}

function renderOptions(box, question, index) {
  box.innerHTML = ''
  const marker = question.type === 'multi' ? 'checkbox' : 'radio'

  question.options.forEach((option, optionIndex) => {
    const row = document.createElement('div')
    row.className = 'option-row'

    const check = document.createElement('input')
    check.type = marker
    check.name = `correct-${index}`
    check.checked = question.correct.includes(optionIndex)
    check.addEventListener('change', () => {
      if (marker === 'radio') {
        question.correct = [optionIndex]
      } else if (question.correct.includes(optionIndex)) {
        question.correct = question.correct.filter((i) => i !== optionIndex)
      } else {
        question.correct = [...question.correct, optionIndex].sort((a, b) => a - b)
      }
    })

    const input = document.createElement('input')
    input.type = 'text'
    input.placeholder = `Вариант ${optionIndex + 1}`
    input.maxLength = 200
    input.value = option
    input.addEventListener('input', () => { question.options[optionIndex] = input.value })

    const remove = button('×', 'icon-btn', () => {
      question.options.splice(optionIndex, 1)
      question.correct = question.correct
        .filter((i) => i !== optionIndex)
        .map((i) => (i > optionIndex ? i - 1 : i))
      renderOptions(box, question, index)
    })
    remove.title = 'Удалить вариант'

    row.append(check, input, remove)
    box.appendChild(row)
  })

  box.appendChild(button('+ Добавить вариант', 'ghost small', () => {
    question.options.push('')
    renderOptions(box, question, index)
  }))
}

function buildPayload() {
  const title = $('title').value.trim()
  if (!title) throw new Error('Введите название теста')
  if (!questions.length) throw new Error('Добавьте хотя бы один вопрос')

  const list = questions.map((q, i) => {
    const text = q.text.trim()
    if (!text) throw new Error(`Вопрос ${i + 1}: введите текст`)

    const options = []
    const remap = {}
    q.options.forEach((option, idx) => {
      const value = option.trim()
      if (value) {
        remap[idx] = options.length
        options.push(value)
      }
    })
    if (options.length < 2) throw new Error(`Вопрос ${i + 1}: нужно минимум два варианта`)

    // Сервер ожидает номера вариантов с единицы, во внутреннем состоянии они с нуля.
    const correct = q.correct
      .map((idx) => remap[idx])
      .filter((n) => n !== undefined)
      .sort((a, b) => a - b)
      .map((n) => n + 1)
    if (!correct.length) throw new Error(`Вопрос ${i + 1}: отметьте правильный вариант`)
    if (q.type === 'single' && correct.length > 1) throw new Error(`Вопрос ${i + 1}: для одного ответа отметьте один вариант`)

    return { text, type: q.type, options, correct }
  })

  return { title, questions: list }
}

async function createTest(payload, errorElement, title) {
  errorElement.textContent = ''
  try {
    const response = await fetch('/api/tests', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    const result = await response.json()
    if (!response.ok) throw new Error(result.error || 'Не удалось создать тест')

    $('created').classList.remove('hidden')
    $('share-url').value = result.url
    $('results-url').value = result.resultsUrl

    loadAllTests()
  } catch (err) {
    errorElement.textContent = err.message
  }
}

function teacherKey() {
  return localStorage.getItem('quizWebTeacherKey') || $('teacher-key').value.trim()
}

async function loadAllTests() {
  const key = teacherKey()
  if (!key) {
    $('teacher-error').textContent = 'Введите ключ учителя'
    return
  }
  $('teacher-error').textContent = ''
  try {
    const response = await fetch(`/api/teacher/tests?key=${encodeURIComponent(key)}`)
    const data = await response.json()
    if (!response.ok) throw new Error(data.error || 'Не удалось получить тесты')

    localStorage.setItem('quizWebTeacherKey', key)
    renderAllTests(data.tests)
  } catch (err) {
    $('teacher-error').textContent = err.message
  }
}

function renderAllTests(items) {
  const box = $('all-tests')
  box.innerHTML = ''

  if (!items.length) {
    box.innerHTML = '<p class="hint">Тестов пока нет. Создайте первый выше.</p>'
    return
  }

  items.forEach((item) => {
    const row = document.createElement('div')
    row.className = 'row spread'
    row.style.padding = '10px 0'
    row.style.borderBottom = '1px solid var(--border)'

    const info = document.createElement('div')
    const strong = document.createElement('b')
    strong.textContent = item.title
    strong.style.cursor = 'pointer'
    strong.style.color = 'var(--blue)'
    strong.title = 'Открыть результаты этого теста'
    strong.addEventListener('click', () =>
      window.open(`/results.html?id=${item.id}&token=${encodeURIComponent(item.token)}`, '_blank'),
    )
    const meta = document.createElement('div')
    meta.className = 'hint'
    meta.style.margin = '0'
    meta.textContent = `Вопросов: ${item.questionCount} · Прохождений: ${item.submissionCount}`
    info.append(strong, meta)

    const actions = document.createElement('div')
    actions.className = 'row'

    actions.appendChild(button('Открыть', 'ghost small', () => window.open(`/test.html?id=${item.id}`, '_blank')))
    actions.appendChild(button('Результаты', 'ghost small', () =>
      window.open(`/results.html?id=${item.id}&token=${encodeURIComponent(item.token)}`, '_blank'),
    ))
    const copy = button('Ссылка', 'ghost small', async () => {
      const link = `${location.origin}/test.html?id=${item.id}`
      try {
        await navigator.clipboard.writeText(link)
        copy.textContent = 'Скопировано'
        setTimeout(() => { copy.textContent = 'Ссылка' }, 1200)
      } catch {
        window.prompt('Скопируйте ссылку:', link)
      }
    })
    actions.appendChild(copy)
    actions.appendChild(button('Удалить', 'danger small', async () => {
      if (!window.confirm('Удалить тест вместе со всеми ответами?')) return
      const response = await fetch(`/api/tests/${item.id}?token=${encodeURIComponent(item.token)}`, { method: 'DELETE' })
      if (response.ok) {
        loadAllTests()
      } else {
        window.alert('Не удалось удалить тест')
      }
    }))

    row.append(info, actions)
    box.appendChild(row)
  })
}

async function loadAllResults() {
  const key = teacherKey()
  if (!key) {
    $('results-error').textContent = 'Сначала введите ключ учителя в блоке «Все тесты»'
    return
  }
  $('results-error').textContent = ''
  try {
    const response = await fetch(`/api/teacher/results?key=${encodeURIComponent(key)}`)
    const data = await response.json()
    if (!response.ok) throw new Error(data.error || 'Не удалось получить результаты')
    renderAllResults(data)
  } catch (err) {
    $('results-error').textContent = err.message
  }
}

function renderAllResults(data) {
  const box = $('all-results')
  box.innerHTML = ''
  const submissions = data.all || []

  if (!submissions.length) {
    box.innerHTML = '<p class="hint">Пока никто не проходил тесты. Отправьте студентам ссылку на тест.</p>'
    return
  }

  const average = Math.round(submissions.reduce((sum, s) => sum + s.percent, 0) / submissions.length)
  const stats = document.createElement('div')
  stats.className = 'stats'
  stats.innerHTML = [
    `<div class="stat"><b>${submissions.length}</b><span>прохождений всего</span></div>`,
    `<div class="stat"><b>${data.tests.length}</b><span>тестов</span></div>`,
    `<div class="stat"><b>${average}%</b><span>средний балл</span></div>`,
  ].join('')
  box.appendChild(stats)

  const table = document.createElement('table')
  const thead = document.createElement('thead')
  thead.innerHTML = '<tr><th>Тест</th><th>Имя</th><th>Фамилия</th><th>Группа</th><th class="center">Балл</th><th class="center">%</th><th>Время</th></tr>'
  const tbody = document.createElement('tbody')

  submissions.forEach((s) => {
    const tr = document.createElement('tr')

    const testCell = document.createElement('td')
    const link = document.createElement('b')
    link.textContent = s.testTitle
    link.style.cursor = 'pointer'
    link.style.color = 'var(--blue)'
    link.title = 'Открыть результаты теста'
    link.addEventListener('click', () =>
      window.open(`/results.html?id=${s.testId}&token=${encodeURIComponent(data.tests.find((t) => t.id === s.testId)?.token || '')}`, '_blank'),
    )
    testCell.appendChild(link)

    const cell = (value) => {
      const td = document.createElement('td')
      td.textContent = value ?? ''
      return td
    }
    const score = document.createElement('td')
    score.className = 'center'
    score.textContent = `${s.correct}/${s.total}`
    const percent = document.createElement('td')
    percent.className = 'center'
    percent.innerHTML = `<span class="badge ${s.percent >= 80 ? 'good' : s.percent >= 50 ? '' : 'poor'}">${s.percent}%</span>`

    tr.append(testCell, cell(s.firstName), cell(s.lastName), cell(s.group || '—'), score, percent, cell(s.submittedAt.replace('T', ' ').slice(0, 19)))
    tbody.appendChild(tr)
  })

  table.append(thead, tbody)
  box.appendChild(table)
}

document.querySelectorAll('.tab').forEach((tab) => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach((t) => t.classList.remove('active'))
    tab.classList.add('active')
    $('tab-manual').classList.toggle('hidden', tab.dataset.tab !== 'manual')
    $('tab-json').classList.toggle('hidden', tab.dataset.tab !== 'json')
  })
})

document.querySelectorAll('[data-copy]').forEach((btn) => {
  btn.addEventListener('click', async () => {
    const field = $(btn.dataset.copy)
    try {
      await navigator.clipboard.writeText(field.value)
      btn.textContent = 'Скопировано'
      setTimeout(() => { btn.textContent = 'Копировать' }, 1200)
    } catch {
      field.select()
      document.execCommand('copy')
    }
  })
})

$('show-tests').addEventListener('click', () => {
  localStorage.setItem('quizWebTeacherKey', $('teacher-key').value.trim())
  loadAllTests()
  loadAllResults()
})

$('show-results').addEventListener('click', () => {
  localStorage.setItem('quizWebTeacherKey', $('teacher-key').value.trim())
  loadAllResults()
})

$('ready-open').addEventListener('click', () => window.open(`/test.html?id=${READY_TEST.id}`, '_blank'))

$('ready-results').addEventListener('click', () =>
  window.open(`/results.html?id=${READY_TEST.id}&token=${encodeURIComponent(READY_TEST.token)}`, '_blank'),
)

$('ready-copy').addEventListener('click', async () => {
  const link = `${location.origin}/test.html?id=${READY_TEST.id}`
  try {
    await navigator.clipboard.writeText(link)
    $('ready-copy').textContent = 'Скопировано'
    setTimeout(() => { $('ready-copy').textContent = 'Ссылка' }, 1200)
  } catch {
    window.prompt('Скопируйте ссылку:', link)
  }
})

$('add-question').addEventListener('click', () => {
  questions.push(newQuestion())
  renderQuestions()
  $('generated-hint').textContent = `Всего вопросов: ${questions.length}`
})

$('generate').addEventListener('click', () => {
  const count = Number($('question-count').value)
  if (!Number.isInteger(count) || count < 1 || count > 50) {
    $('error').textContent = 'Укажите количество вопросов от 1 до 50'
    return
  }
  $('error').textContent = ''
  questions = Array.from({ length: count }, newQuestion)
  renderQuestions()
  $('generated-hint').textContent = `Создано ${count} вопросов — заполните их ниже`
})

$('open-results').addEventListener('click', () => {
  const value = $('results-link').value.trim()
  if (!value) {
    window.alert('Вставьте ссылку на результаты')
    return
  }
  try {
    const url = new URL(value, location.origin)
    if (!url.pathname.includes('results.html')) throw new Error()
    window.location.href = url.href
  } catch {
    window.alert('Это не похоже на ссылку на результаты')
  }
})

$('create').addEventListener('click', () => {
  try {
    const payload = buildPayload()
    createTest(payload, $('error'), payload.title)
  } catch (err) {
    $('error').textContent = err.message
  }
})

$('create-json').addEventListener('click', () => {
  try {
    const payload = JSON.parse($('json-input').value)
    createTest(payload, $('json-error'), payload.title || 'Тест без названия')
  } catch (err) {
    $('json-error').textContent = err.message
  }
})

questions = Array.from({ length: Number($('question-count').value) || 1 }, newQuestion)
renderQuestions()
$('generated-hint').textContent = `Всего вопросов: ${questions.length}`

const savedKey = localStorage.getItem('quizWebTeacherKey')
if (savedKey) {
  $('teacher-key').value = savedKey
  loadAllTests()
  loadAllResults()
} else {
  renderAllTests([])
  renderAllResults({ tests: [], all: [] })
}
