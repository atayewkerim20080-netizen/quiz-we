import test from 'node:test'
import assert from 'node:assert/strict'
import { buildTest, createSubmission, grade, publicTest, toCSV, validateQuestion } from '../lib/quiz.js'

const sample = () => buildTest({
  title: 'Тест',
  questions: [
    { text: 'Вопрос 1', options: ['А', 'Б', 'В'], correct: [3] },
    { text: 'Вопрос 2', type: 'multi', options: ['А', 'Б', 'В'], correct: [1, 3] },
  ],
})

test('buildTest: создаёт тест с токеном и ключом', () => {
  const t = sample()
  assert.equal(t.title, 'Тест')
  assert.equal(t.questions.length, 2)
  assert.ok(t.teacherToken)
  assert.deepEqual(t.questions[1].correct, [0, 2])
})

test('buildTest: ошибки валидации', () => {
  assert.throws(() => buildTest({ title: 'x', questions: [] }), /хотя бы один вопрос/)
  assert.throws(() => buildTest({ title: 'x', questions: [{ text: 'В', options: ['А'], correct: [0] }] }), /два варианта/)
  assert.throws(() => buildTest({ title: 'x', questions: [{ text: 'В', options: ['А', 'Б'], correct: [5] }] }), /правильный вариант/)
})

test('validateQuestion: текстовые ключ-answer поддерживаются', () => {
  const q = validateQuestion({ text: 'Столица?', options: ['Париж', 'Лондон'], answer: 'Париж' }, 0)
  assert.deepEqual(q.correct, [0])
})

test('grade: проверка и подсчёт', () => {
  const t = sample()
  const result = grade(t, [[2], [2, 0]])
  assert.equal(result.correct, 2)
  assert.equal(result.total, 2)
  assert.equal(result.percent, 100)
  assert.deepEqual(result.details[1].chosen, [0, 2])

  const bad = grade(t, [[0], [0]])
  assert.equal(bad.correct, 0)
  assert.equal(bad.details[0].correct, false)
})

test('publicTest: ключ не уходит студенту', () => {
  const publicData = publicTest(sample())
  assert.equal(publicData.questions[0].correct, undefined)
  assert.deepEqual(publicData.questions[0].options, ['А', 'Б', 'В'])
})

test('createSubmission и CSV', () => {
  const t = sample()
  t.submissions.push(createSubmission(t, {
    firstName: 'Иван',
    lastName: 'Иванов',
    group: 'ПИ-21',
    answers: [[2], [0, 2]],
  }))
  assert.equal(t.submissions[0].percent, 100)
  assert.equal(t.submissions[0].name, 'Иван Иванов')
  assert.equal(t.submissions[0].group, 'ПИ-21')
  const csv = toCSV(t)
  assert.ok(csv.includes('Иван'))
  assert.ok(csv.includes('Иванов'))
  assert.ok(csv.includes('ПИ-21'))
  assert.ok(csv.includes('100'))
  assert.ok(csv.startsWith('\uFEFF'))
})
