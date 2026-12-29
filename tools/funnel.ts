import { readFileSync } from 'node:fs'
import { readProfile, summarizeFunnel } from '../src/services/funnel'

const files = process.argv.slice(3)
if (!files.length) throw new Error('Usage: node scripts/run.mjs tools/funnel.ts <report.json> [...]')

const profiles = files.map(file => {
  const report = JSON.parse(readFileSync(file, 'utf8'))
  const profile = readProfile(report)
  if (!profile || report.version !== 1 || !Array.isArray(report.events)) {
    throw new Error('Expected a Lunovar analytics export: ' + file)
  }
  return profile
})
console.log(JSON.stringify(summarizeFunnel(profiles), null, 2))
