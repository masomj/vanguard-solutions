// Fails the build if any locale message contains "|".
//
// vue-i18n treats "|" as a plural separator, so t() silently returns only one
// segment of the string. This has already broken every page title on the live
// site twice ("Title | Brand" rendered as just "Title"). Use an en dash instead,
// or the literal {'|'} if a pipe is genuinely needed.
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const dir = fileURLToPath(new URL('../src/i18n/', import.meta.url))
const problems = []

function walk(value, path, file) {
  if (typeof value === 'string') {
    if (value.replace(/\{'\|'\}/g, '').includes('|')) problems.push(`${file}: ${path} = ${value}`)
  } else if (value && typeof value === 'object') {
    for (const [key, child] of Object.entries(value)) walk(child, path ? `${path}.${key}` : key, file)
  }
}

for (const file of readdirSync(dir).filter((f) => f.endsWith('.json'))) {
  walk(JSON.parse(readFileSync(join(dir, file), 'utf8')), '', file)
}

if (problems.length) {
  console.error('check-i18n: "|" found in locale messages (vue-i18n plural separator):')
  for (const p of problems) console.error(`  ${p}`)
  process.exit(1)
}
console.log('check-i18n: ok')
