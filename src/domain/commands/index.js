import { notebookCommands } from './notebook.js'
import { reviewCommands } from './review.js'
import { practiceCommands } from './practice.js'
import { importCommands } from './import.js'
import { REQUIRED_COMMANDS } from '../constants.js'
const maps = [
  notebookCommands,
  reviewCommands,
  practiceCommands,
  importCommands,
]
const keys = maps.flatMap(Object.keys)
if (new Set(keys).size !== keys.length) throw new Error('Duplicate command key')
const missing = REQUIRED_COMMANDS.filter((key) => !keys.includes(key))
if (missing.length)
  throw new Error(`Missing command handlers: ${missing.join(', ')}`)
export const commandHandlers = Object.assign({}, ...maps)
