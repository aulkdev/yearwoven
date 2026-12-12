import { digest } from './digest.js'
import { buildDefaults, parseArgs, usage, UsageError } from './args.js'
import { build } from './build.js'
import { collect } from './collect.js'
import { merge } from './merge.js'

async function main(argv: string[]) {
  const args = parseArgs(argv)
  switch (args.command) {
    case 'help':
      console.log(usage)
      return 0
    case 'collect': {
      if (args.imports.length) {
        console.error('imports arrive in a later version')
        return 2
      }
      const path = await collect(args)
      if (args.thenBuild) await build({ ...buildDefaults, stats: [path], open: true })
      return 0
    }
    case 'build':
      await build(args)
      return 0
    case 'digest':
      await digest(args)
      return 0
    case 'merge':
      await merge(args)
      return 0
    default:
      console.error(`yearwoven ${args.command}: not implemented yet`)
      return 2
  }
}

try {
  process.exitCode = await main(process.argv.slice(2))
} catch (error) {
  if (error instanceof UsageError) {
    console.error(error.message + '\n' + usage)
    process.exitCode = 2
  } else {
    const message = error instanceof Error ? error.message : String(error)
    console.error(process.env.YEARWOVEN_DEBUG === '1' ? error : 'yearwoven: ' + message.replace(/[\r\n]+/g, ' '))
    process.exitCode = 1
  }
}
