import { randomBytes, randomUUID } from 'node:crypto'

const LIMITS = { title: 200, text: 1000, option: 200, name: 100 }

const clean = (value, max) => String(value ?? '').trim().slice(0, max)

function normalize(value) {
  return String(value ?? '')
    .toLowerCase()
    .trim()
    .replace(/ё/g, 'е')
    .replace(/[.,!?;:()[\]{}"'`<>]/g, '')
    .replace(/\s+/g, ' ')
}

/** Проверка одного вопроса; возвращает нормализованный вопрос. */
export function validateQuestion(raw, index) {
  if (!raw || typeof raw !== 'object') throw new Error(`Вопрос ${index + 1}: ожидается объект`)

  const text = clean(raw.text ?? raw.question, LIMITS.text)
  if (!text) throw new Error(`Вопрос ${index + 1}: нет текста`)

  const options = (Array.isArray(raw.options) ? raw.options : [])
    .map((o) => clean(o, LIMITS.option))
    .filter(Boolean)
  if (options.length < 2) throw new Error(`Вопрос ${index + 1}: нужно минимум два варианта`)

  const type = raw.type === 'multi' ? 'multi' : 'single'
  let correct = []

  if (Array.isArray(raw.correct)) {
    correct = raw.correct.map((value) => {
      if (typeof value === 'number' || /^\d+$/.test(String(value))) return Number(value) - 1
      const found = options.findIndex((o) => normalize(o) === normalize(value))
      return found
    })
  } else if (raw.correct != null) {
    const value = raw.correct
    if (typeof value === 'number' || /^\d+$/.test(String(value))) {
      correct = [Number(value) - 1]
    } else {
      const found = options.findIndex((o) => normalize(o) === normalize(value))
      correct = [found]
    }
  } else if (Array.isArray(raw.answers)) {
    correct = raw.answers.map((a) => options.findIndex((o) => normalize(o) === normalize(a)))
  } else if (raw.answer != null) {
    correct = [options.findIndex((o) => normalize(o) === normalize(raw.answer))]
  }

  correct = [...new Set(correct)].filter((i) => Number.isInteger(i) && i >= 0 && i < options.length).sort((a, b) => a - b)
  if (!correct.length) throw new Error(`Вопрос ${index + 1}: не указан правильный вариант`)
  if (type === 'single' && correct.length > 1) {
    throw new Error(`Вопрос ${index + 1}: для одного ответа укажите один вариант (или поставьте тип «несколько»)`)
  }

  return { text, type: correct.length > 1 ? 'multi' : type, options, correct }
}

/** Создание теста из данных формы. */
export function buildTest(raw) {
  const title = clean(raw?.title, LIMITS.title) || 'Тест без названия'
  const questions = Array.isArray(raw?.questions) ? raw.questions : []
  if (!questions.length) throw new Error('Добавьте хотя бы один вопрос')

  return {
    id: randomBytes(4).toString('hex'),
    title,
    teacherToken: randomUUID(),
    createdAt: new Date().toISOString(),
    questions: questions.map(validateQuestion),
    submissions: [],
  }
}

/** Что отдавать студенту — без ключа правильных ответов. */
export function publicTest(test) {
  return {
    id: test.id,
    title: test.title,
    questions: test.questions.map((q) => ({ text: q.text, type: q.type, options: q.options })),
  }
}

/** Проверка ответов и подсчёт балла. */
export function grade(test, answers) {
  const details = test.questions.map((question, i) => {
    const chosen = Array.isArray(answers?.[i]) ? answers[i].filter((n) => Number.isInteger(n)) : []
    const valid = [...new Set(chosen)].filter((n) => n >= 0 && n < question.options.length).sort((a, b) => a - b)
    const correct = valid.length === question.correct.length && valid.every((n, j) => n === question.correct[j])
    return { chosen: valid, correct, correctIndices: question.correct }
  })

  const total = details.length
  const correct = details.filter((d) => d.correct).length
  return {
    details,
    correct,
    total,
    percent: total ? Math.round((correct / total) * 100) : 0,
  }
}

export function createSubmission(test, raw) {
  const firstName = clean(raw?.firstName, LIMITS.name)
  const lastName = clean(raw?.lastName, LIMITS.name)
  const group = clean(raw?.group, LIMITS.name)
  const name = `${firstName} ${lastName}`.trim() || clean(raw?.name, LIMITS.name) || 'Без имени'
  const result = grade(test, raw?.answers)
  return {
    id: randomUUID(),
    name,
    firstName,
    lastName,
    group,
    answers: result.details.map((d) => d.chosen),
    correct: result.correct,
    total: result.total,
    percent: result.percent,
    submittedAt: new Date().toISOString(),
  }
}

const csvCell = (value) => `"${String(value ?? '').replace(/"/g, '""')}"`

/** CSV с BOM — чтобы Excel корректно открывал кириллицу. */
export function toCSV(test) {
  const header = ['№', 'Имя', 'Фамилия', 'Группа', 'Балл', 'Всего', 'Процент', 'Время']
  test.questions.forEach((q, i) => header.push(`Вопрос ${i + 1}: выбор`, `Вопрос ${i + 1}: верно`))
  const rows = [header.map(csvCell).join(';')]

  test.submissions.forEach((s, i) => {
    const row = [
      i + 1,
      s.firstName || '',
      s.lastName || '',
      s.group || '',
      s.correct,
      s.total,
      s.percent,
      s.submittedAt.replace('T', ' ').slice(0, 19),
    ]
    test.questions.forEach((q, qi) => {
      const chosen = s.answers?.[qi] || []
      row.push(chosen.map((n) => q.options[n]).join(' | '), chosen.join(',') === [...q.correct].sort((a, b) => a - b).join(',') ? 'да' : 'нет')
    })
    rows.push(row.map(csvCell).join(';'))
  })

  return `\uFEFF${rows.join('\r\n')}`
}
