import { writeFileSync } from 'node:fs'
import config from '../src/config/generation.json'
import { generate } from '../src/core/generator'

const levels = Array.from({ length: config.levels }, (_, i) => generate(i + 1))
writeFileSync('src/config/levels.json', '{"version":1,"levels":[\n' + levels.map(l => JSON.stringify(l)).join(',\n') + '\n]}\n')
console.log('Generated', levels.length, 'solvable levels')
