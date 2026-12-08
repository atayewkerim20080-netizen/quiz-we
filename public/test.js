const $ = (id) => document.getElementById(id)
const testId = new URLSearchParams(location.search).get('id')

async function loadTest() {
  if (!testId) {
    $('loading').textContent = 'Ссылка неполная: нет ID теста.'
    return
  }
  try {
    const response = await fetch(`/api/tests/${encodeURIComponent(testId)}`)
    const data = await response.json()
    if (!response.ok) throw new Error(data.error || 'Тест не найден')

    $('loading').classList.add('hidden')
    $('form').classList.remove('hidden')
    $('title').textContent = data.title
    $('description').textContent = `Вопросов: ${data.questions.length}. Ответы проверяются автоматически.`

    const box = $('questions')
    box.innerHTML = ''
    data.questions.forEach((question, index) => {
      const wrap = document.createElement('div')
      wrap.className = 'test-question'

      const title = document.createElement('div')
      title.className = 'q-title'
      title.textContent = `${index + 1}. ${question.text}`

      const type = document.createElement('div')
      type.className = 'q-type'
      type.textContent = question.type === 'multi' ? 'Можно выбрать несколько вариантов' : 'Выберите один вариант'

      wrap.append(title, type)

      const marker = question.type === 'multi' ? 'checkbox' : 'radio'
      question.options.forEach((option, optionIndex) => {
        const label = document.createElement('label')
        label.className = 'answer-option'
        const input = document.createElement('input')
        input.type = marker
        input.name = `q-${index}`
        input.value = String(optionIndex)
        const text = document.createElement('span')
        text.textContent = option
        label.append(input, text)
        wrap.appendChild(label)
      })

      box.appendChild(wrap)
    })
  } catch (err) {
    $('loading').textContent = err.message
  }
}

$('form').addEventListener('submit', async (event) => {
  event.preventDefault()
  $('error').textContent = ''

  const questions = [...document.querySelectorAll('.test-question')]
  const answers = questions.map((question) =>
    [...question.querySelectorAll('input:checked')].map((input) => Number(input.value)),
  )

  if (answers.some((selected) => selected.length === 0)) {
    $('error').textContent = 'Ответьте на все вопросы'
    return
  }

  $('submit').disabled = true
  $('submit').textContent = 'Проверяем…'

  try {
    const response = await fetch(`/api/tests/${encodeURIComponent(testId)}/submit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        firstName: $('first-name').value,
        lastName: $('last-name').value,
        group: $('group').value,
        answers,
      }),
    })
    const data = await response.json()
    if (!response.ok) throw new Error(data.error || 'Ошибка отправки')

    showResult(data)
  } catch (err) {
    $('error').textContent = err.message
  } finally {
    $('submit').disabled = false
    $('submit').textContent = 'Отправить ответы'
  }
})

function showResult(data) {
  $('form').classList.add('hidden')
  const box = $('result')
  box.classList.remove('hidden')
  box.innerHTML = ''

  const banner = document.createElement('div')
  banner.className = 'result-banner'
  banner.innerHTML = '<div class="score"></div><div>правильных ответов</div>'
  banner.querySelector('.score').textContent = `${data.correct} из ${data.total} · ${data.percent}%`
  box.appendChild(banner)

  const heading = document.createElement('h2')
  heading.textContent = 'Разбор ответов'
  box.appendChild(heading)

  const questions = [...document.querySelectorAll('.test-question')]
  data.details.forEach((detail, index) => {
    const item = document.createElement('div')
    item.className = 'test-question'
    const title = document.createElement('div')
    title.className = 'q-title'
    title.textContent = `${index + 1}. ${questions[index]?.querySelector('.q-title')?.textContent?.replace(/^\d+\.\s*/, '') || 'Вопрос'}`
    const verdict = document.createElement('div')
    verdict.className = `verdict ${detail.correct ? 'ok' : 'bad'}`
    verdict.textContent = detail.correct
      ? '✅ Верно'
      : `❌ Неверно. Правильный ответ: ${detail.correctIndices.map((i) => questions[index].querySelectorAll('.answer-option span')[i]?.textContent || '').join(' / ')}`
    item.append(title, verdict)
    box.appendChild(item)
  })

  const again = document.createElement('button')
  again.textContent = 'Пройти ещё раз'
  again.addEventListener('click', () => window.location.reload())
  box.appendChild(again)
}

loadTest()
