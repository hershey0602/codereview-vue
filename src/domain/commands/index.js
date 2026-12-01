import { notebookCommands } from './notebook.js'
import { reviewCommands } from './review.js'
import { practiceCommands } from './practice.js'
import { importCommands } from './import.js'
const maps = [
  notebookCommands,
  reviewCommands,
  practiceCommands,
  importCommands,
]
const keys = maps.flatMap(Object.keys)
if (new Set(keys).size !== keys.length) throw new Error('Duplicate command key')
export const commandHandlers = Object.assign({}, ...maps)
