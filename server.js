import 'dotenv/config'
import express from 'express'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { readData, writeData } from './lib/storage.js'
import { buildTest, createSubmission, grade, publicTest, toCSV } from './lib/quiz.js'

const here = dirname(fileURLToPath(import.meta.url))
const app = express()
const port = Number(process.env.PORT) || 3000

app.use(express.json({ limit: '1mb' }))
app.use(express.static(join(here, 'public')))

const route = (handler) => async (req, res) => {
  try {
    await handler(req, res)
  } catch (err) {
    if (res.headersSent) return
    res.status(500).json({ error: err.message || 'Ошибка сервера' })
  }
}

const absolute = (req, path) => {
  const host = req.get('host') || ''
  const proto = req.get('x-forwarded-proto') || (host.endsWith('.loca.lt') ? 'https' : req.protocol)
  return `${proto}://${host}${path}`
}

/** Создание теста. */
app.post('/api/tests', route(async (req, res) => {
  const data = await readData()
  const test = buildTest(req.body)
  data.tests[test.id] = test
  await writeData(data)

  const testPath = `/test.html?id=${test.id}`
  const resultsPath = `/results.html?id=${test.id}&token=${test.teacherToken}`
  res.json({
    id: test.id,
    token: test.teacherToken,
    url: absolute(req, testPath),
    resultsUrl: absolute(req, resultsPath),
  })
}))

/** Публичные данные теста для студента (без ключа). */
app.get('/api/tests/:id', route(async (req, res) => {
  const test = (await readData()).tests[req.params.id]
  if (!test) return res.status(404).json({ error: 'Тест не найден' })
  res.json(publicTest(test))
}))

/** Отправка ответов студентом. */
app.post('/api/tests/:id/submit', route(async (req, res) => {
  const data = await readData()
  const test = data.tests[req.params.id]
  if (!test) return res.status(404).json({ error: 'Тест не найден' })

  const submission = createSubmission(test, req.body)
  test.submissions.push(submission)
  await writeData(data)

  res.json({
    correct: submission.correct,
    total: submission.total,
    percent: submission.percent,
    submissionId: submission.id,
    details: grade(test, req.body.answers).details,
  })
}))

async function findOwned(req, res) {
  const test = (await readData()).tests[req.params.id]
  if (!test) {
    res.status(404).json({ error: 'Тест не найден' })
    return null
  }
  if (req.query.token !== test.teacherToken) {
    res.status(403).json({ error: 'Неверный токен преподавателя' })
    return null
  }
  return test
}

/** Результаты для препода. */
app.get('/api/tests/:id/results', route(async (req, res) => {
  const test = await findOwned(req, res)
  if (!test) return

  const submissions = test.submissions.map((s, i) => ({ ...s, number: i + 1 }))
  const count = submissions.length
  const average = count ? Math.round(submissions.reduce((sum, s) => sum + s.percent, 0) / count) : 0
  res.json({ id: test.id, title: test.title, questions: test.questions, submissions, count, average })
}))

/** Экспорт CSV. */
app.get('/api/tests/:id/results.csv', route(async (req, res) => {
  const test = await findOwned(req, res)
  if (!test) return

  res.setHeader('Content-Type', 'text/csv; charset=utf-8')
  res.setHeader('Content-Disposition', `attachment; filename="results-${test.id}.csv"`)
  res.send(toCSV(test))
}))

/** Удаление теста. */
app.delete('/api/tests/:id', route(async (req, res) => {
  const data = await readData()
  const test = await findOwned(req, res)
  if (!test) return

  delete data.tests[req.params.id]
  await writeData(data)
  res.json({ ok: true })
}))

/** Кабинет учителя: все тесты с токенами (только по ключу учителя). */
app.get('/api/teacher/tests', route(async (req, res) => {
  const teacherKey = process.env.TEACHER_KEY || 'quiz2026'
  if (req.query.key !== teacherKey) {
    return res.status(403).json({ error: 'Неверный ключ учителя' })
  }

  const data = await readData()
  const tests = Object.values(data.tests).map((t) => ({
    id: t.id,
    title: t.title,
    published: t.published,
    questionCount: t.questions.length,
    submissionCount: t.submissions.length,
    createdAt: t.createdAt,
    token: t.teacherToken,
  }))

  res.json({ tests })
}))

/** Все результаты сразу + по каждому тесту отдельно. */
app.get('/api/teacher/results', route(async (req, res) => {
  const teacherKey = process.env.TEACHER_KEY || 'quiz2026'
  if (req.query.key !== teacherKey) {
    return res.status(403).json({ error: 'Неверный ключ учителя' })
  }

  const data = await readData()
  const tests = Object.values(data.tests).map((t) => ({
    id: t.id,
    title: t.title,
    token: t.teacherToken,
    submissions: t.submissions.map((s, i) => ({ ...s, number: i + 1 })),
  }))
  const all = tests.flatMap((t) => t.submissions.map((s) => ({
    testId: t.id,
    testTitle: t.title,
    ...s,
  })))

  res.json({ tests, all })
}))

app.get('/health', (_req, res) => res.json({ ok: true }))

app.listen(port, () => {
  console.log(`Quiz web запущен: http://localhost:${port}`)
  console.log(process.env.UPSTASH_REDIS_REST_URL ? 'Хранилище: Upstash Redis' : 'Хранилище: локальный data/tests.json')
})
