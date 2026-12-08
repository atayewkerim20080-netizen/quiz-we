import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Redis } from '@upstash/redis'

const here = dirname(fileURLToPath(import.meta.url))
const localFile = resolve(process.env.DATA_FILE || resolve(here, '../data/tests.json'))
const url = (process.env.UPSTASH_REDIS_REST_URL || '').trim()
const token = (process.env.UPSTASH_REDIS_REST_TOKEN || '').trim()
const KEY = 'quiz_web:tests'

const redis = url && token ? new Redis({ url, token }) : null

function readLocal() {
  if (!existsSync(localFile)) writeLocal({ tests: {} })
  const data = JSON.parse(readFileSync(localFile, 'utf8'))
  if (!data.tests || typeof data.tests !== 'object' || Array.isArray(data.tests)) data.tests = {}
  return data
}

function writeLocal(data) {
  mkdirSync(dirname(localFile), { recursive: true })
  writeFileSync(localFile, JSON.stringify(data, null, 2), 'utf8')
}

/** В облаке данные хранятся в Upstash Redis, локально — в data/tests.json. */
export async function readData() {
  if (!redis) return readLocal()
  const stored = await redis.get(KEY)
  return { tests: stored && typeof stored === 'object' ? stored : {} }
}

export async function writeData(data) {
  if (!redis) return writeLocal(data)
  await redis.set(KEY, data.tests)
}
