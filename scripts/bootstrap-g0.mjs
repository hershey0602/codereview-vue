// One-time G0 scaffold writer. Refuses to overwrite existing runtime files.
import {
  readFileSync,
  writeFileSync,
  mkdirSync,
  existsSync,
  readdirSync,
} from 'node:fs'
import { dirname } from 'node:path'
const dir = 'team/07_冻结接口与联调/'
const read = (p) => readFileSync(p, 'utf8')
const json = (p) => JSON.parse(read(p))
function put(path, content) {
  if (existsSync(path)) throw new Error(`Refusing overwrite: ${path}`)
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, content)
}
function copy(source, target) {
  for (const entry of readdirSync(source, { withFileTypes: true })) {
    const from = source + '/' + entry.name,
      to = target + '/' + entry.name
    if (entry.isDirectory()) copy(from, to)
    else if (!existsSync(to)) put(to, read(from))
  }
}
for (const path of [
  '.gitignore',
  '.gitattributes',
  '.prettierignore',
  'AGENTS.md',
  'scripts/check-contracts.mjs',
])
  if (!existsSync(path)) put(path, read(`team/repo-templates/${path}`))
copy('team/repo-templates/.github', '.github')
for (const name of ['contracts.d.ts', 'domain-contracts.d.ts', 'ports.d.ts'])
  put(`src/domain/${name}`, read(dir + name))
put('src/assets/styles/tokens.css', read('team/06_产品UI与原型/tokens.css'))
const fixture = json(dir + 'fixture.schema4.json')
put('src/data/demoDb.json', JSON.stringify(fixture, null, 2))
put(
  'src/data/courseCatalog.json',
  JSON.stringify(
    {
      courses: fixture.courses,
      chapters: fixture.chapters,
      tags: fixture.tags,
    },
    null,
    2,
  ),
)
for (const member of ['a', 'b', 'c', 'd'])
  put(`src/data/exercises/member-${member}.json`, '[]\n')
const failure =
  "({ ok: false, error: { code: 'INTERNAL_ERROR', message: '真实数据层尚未接入', retryable: false } })"
const aiFailure =
  "({ ok: false, error: { code: 'AI_UNAVAILABLE', message: 'AI服务尚未连接', retryable: false } })"
const signatures = {
  localDay: 'now',
  addCalendarDays: 'day, n',
  schedule: 'rating, today',
  buildQueue: 'db, start, today',
  filterExercises: 'exercises, filter',
  parseStatement: 'raw',
  calculateMetrics: 'db, filter, today',
  highlightCode: 'text, language',
  parseNotebookQuery: 'query, catalog',
  serializeNotebookFilter: 'filter',
  parseReviewQuery: 'query, catalog',
  parsePracticeQuery: 'query, catalog',
  parseAnalysisQuery: 'query, catalog',
  readAndCompose: 'files, options, signal',
  composeExisting: 'images, signal',
  exportDb: 'db',
  prepareImport: 'file, currentDb',
  createImportPreview: 'file, currentDb',
  resolveImportPreview: 'previewId, revision',
  load: '',
  save: 'db, expectedRevision',
  loadLocal: '',
  getCapabilities: 'signal',
  chat: 'payload, signal',
  generate: 'payload, signal',
  validateDatabase: 'input',
  validateQuestionInput: 'input, db',
}
const asyncNames = new Set([
  'readAndCompose',
  'composeExisting',
  'prepareImport',
  'createImportPreview',
  'loadLocal',
  'getCapabilities',
  'chat',
  'generate',
])
const resultNames = new Set([
  'readAndCompose',
  'composeExisting',
  'createImportPreview',
  'resolveImportPreview',
  'load',
  'save',
  'loadLocal',
  'validateDatabase',
  'validateQuestionInput',
])
const grouped = {}
for (const e of json(dir + 'API_REGISTRY.json').exports)
  (grouped[e.file] ??= []).push(e)
for (const [file, entries] of Object.entries(grouped)) {
  if (file.includes('/stores/') || file.includes('/commands/')) continue
  let source = `// G0 placeholder. Owner: ${entries[0].owner}. Replace in G1; see src/domain/ports.d.ts.\n`
  if (file.endsWith('/backup.js'))
    source += "import { createImportPreview } from './importService.js'\n"
  for (const e of entries) {
    const name = e.export,
      args = signatures[name]
    let body = resultNames.has(name)
      ? `return ${failure}`
      : `throw new Error('G0: ${name} 尚未实现，由 ${e.owner} 在 G1 接手')`
    if (['chat', 'generate'].includes(name)) body = `return ${aiFailure}`
    if (name === 'getCapabilities')
      body = 'return { ok: true, value: { chat: false, generate: false } }'
    if (name === 'prepareImport')
      body = 'return createImportPreview(file, currentDb)'
    source += `/** @type {import('../domain/ports').ServicesPort['${name}']} G0: consult frozen registry for non-service functions. */\nexport ${asyncNames.has(name) ? 'async ' : ''}function ${name}(${args}) { ${args ? `void [${args}] ;` : ''} ${body} }\n`
  }
  put(file, source)
}
const commandMaps = {
  notebook: [
    'notebook.createQuestion',
    'notebook.updateQuestion',
    'notebook.deleteQuestion',
    'notebook.setFavorite',
    'directory.create',
    'directory.rename',
    'directory.delete',
  ],
  review: ['review.submit'],
  practice: ['practice.submit'],
  import: ['import.replace'],
}
for (const [module, keys] of Object.entries(commandMaps))
  put(
    `src/domain/commands/${module}.js`,
    `// G0 pure handler placeholders. Owner: ${module === 'notebook' ? 'B' : module === 'import' ? 'D' : 'C'}.\nexport const ${module}Commands = {\n${keys.map((k) => ` '${k}': (draft, payload, context) => { void [draft,payload,context]; return ${failure} },`).join('\n')}\n}\n`,
  )
put(
  'src/domain/commands/index.js',
  `${Object.keys(commandMaps)
    .map((m) => `import { ${m}Commands } from './${m}.js'`)
    .join(
      '\n',
    )}\nconst maps=[notebookCommands,reviewCommands,practiceCommands,importCommands]\nconst keys=maps.flatMap(Object.keys)\nif(new Set(keys).size!==keys.length) throw new Error('Duplicate command key')\nexport const commandHandlers = Object.assign({}, ...maps)\n`,
)
put(
  'src/domain/constants.js',
  `// D owns constants in G1.\nexport const SCHEMA_VERSION = 4\nexport const STORAGE_KEY = 'codereview.db.v4'\n`,
)
put(
  'src/stores/workspace.js',
  `// Owner D. G0 read-only fixture bridge; no persistence or transactions implemented.\nimport { defineStore } from 'pinia'\nimport { readonly, ref, computed } from 'vue'\nimport fixture from '../data/demoDb.json'\n/** @returns {import('../domain/ports').WorkspacePort} */\nexport const useWorkspaceStore = defineStore('workspace', () => {\n const db=readonly(JSON.parse(JSON.stringify(fixture)))\n const ready=ref(false), initializationError=ref(null), importEpoch=ref(0)\n const revision=computed(()=>db.revision)\n function initialize(mode) { if(mode!==undefined) return ${failure}; ready.value=true; return {ok:true,value:db} }\n async function execute(type,payload,options) { void [type,payload,options]; return ${failure} }\n async function replaceFromImport(previewId) {void previewId; return ${failure}}\n return {db,ready,initializationError,revision,importEpoch,initialize,execute,replaceFromImport}\n})\n`,
)
put(
  'src/stores/notebook.js',
  `// Owner B. G0 display access only; filtering/counts are intentionally unimplemented.\nimport { defineStore } from 'pinia'\nimport { computed } from 'vue'\nimport { useWorkspaceStore } from './workspace.js'\n/** @returns {import('../domain/ports').NotebookPort} */\nexport const useNotebookStore=defineStore('notebook',()=>{\n const workspace=useWorkspaceStore()\n const chapterCounts=computed(()=>({})),tagCounts=computed(()=>({}))\n function questionById(id){return workspace.db.questions.find(q=>q.id===id)??null}\n function filterQuestions(filter){void filter;throw new Error('G0: filterQuestions 尚未实现，由 B 接手')}\n ${['createQuestion(input,commandId)', 'updateQuestion(id,input,commandId)', 'deleteQuestion(id,commandId)', 'setFavorite(id,value,commandId)', 'createCourse(input,commandId)', 'createChapter(input,commandId)', 'createTag(input,commandId)', 'renameDirectory(input,commandId)', 'deleteDirectory(input,commandId)'].map((s) => `async function ${s}{void [${s.slice(s.indexOf('(') + 1, -1)}]; return ${failure}}`).join('\n')}\n return {questionById,filterQuestions,chapterCounts,tagCounts,createQuestion,updateQuestion,deleteQuestion,setFavorite,createCourse,createChapter,createTag,renameDirectory,deleteDirectory}\n})`,
)
for (const module of ['review', 'practice']) {
  const review = module === 'review'
  const sync = review
    ? [
        'startSession(start)',
        'setAnswerCode(code)',
        'reveal()',
        'selectRating(rating)',
      ]
    : [
        'startAttempt(input)',
        'setCode(code)',
        'revealReference()',
        'setRating(rating)',
      ]
  const state = review
    ? 'session:null,currentQuestion:null,progress:{completed:0,total:0,index:0},dueToday:[],overdue:[],dueQueue:[]'
    : 'attempt:null,currentExercise:null'
  put(
    `src/stores/${module}.js`,
    `// Owner C. G0 no session advancement.\nimport { defineStore } from 'pinia'\n/** @type {import('../domain/ports').${review ? 'Review' : 'Practice'}Port} */\nexport const use${review ? 'Review' : 'Practice'}Store=defineStore('${module}',{state:()=>({${state}}),actions:{\n${sync.map((s) => `${s}{${s.includes('()') ? '' : `void ${s.slice(s.indexOf('(') + 1, -1)};`}return ${failure}},`).join('\n')}\nasync submitStatus(){return ${failure}},\n${review ? 'exitSession(){}' : 'exitAttempt(){},findExercises(filter){void filter;throw new Error("G0: findExercises 尚未实现，由 C 接手") }'}\n}})`,
  )
}
put(
  'src/stores/ai.js',
  `// Owner C. G0 unavailable, no fabricated replies.\nimport { defineStore } from 'pinia'\n/** @type {import('../domain/ports').AiPort} */\nexport const useAiStore=defineStore('ai',{state:()=>({availability:{chat:false,generate:false}}),actions:{async sendMessage(input){void input;return ${aiFailure}},async generateExercises(input,requestId){void [input,requestId];return ${aiFailure}},cancel(requestId){void requestId},clearConversation(questionId){void questionId}}})`,
)
put(
  'src/stores/ui.js',
  `// Owner A. UI state only.\nimport { defineStore } from 'pinia'\nexport const useUiStore=defineStore('ui',{state:()=>({dialog:null,toasts:[],navOpen:false}),actions:{notify(input){this.toasts.push({...input,id:crypto.randomUUID()})},openDialog(name,payload){this.dialog={name,payload}},closeDialog(){this.dialog=null}}})`,
)
const propType = (s) => {
  if (s.includes('[]')) return 'Array'
  if (s.includes('boolean')) return 'Boolean'
  if (s.includes('number')) return 'Number'
  if (
    s.includes('string') ||
    /^(Language|Id|ReviewRating|PracticeRating)/.test(s)
  )
    return 'String'
  return 'Object'
}
for (const c of json(dir + 'COMPONENT_REGISTRY.json').components) {
  const props = c.props
    .map((s) => {
      const [name, rest = ''] = s.split(':')
      const type = propType(rest)
      const def = rest.includes('=true')
        ? 'true'
        : rest.includes('=false')
          ? 'false'
          : rest.includes('=20000')
            ? '20000'
            : type === 'Boolean'
              ? 'false'
              : type === 'Array'
                ? '()=>[]'
                : type === 'Object'
                  ? 'null'
                  : "''"
      return `${name}:{type:${type},default:${def}}`
    })
    .join(',')
  const events = c.emits.map((s) => s.split('(')[0])
  let template = `<section class="placeholder"><p>G0 接口占位 · ${c.owner} 在 G1 实现</p><slot /></section>`
  if (c.file.endsWith('SyntaxCodeEditor.vue'))
    template = `<section class="code-editor"><label>{{label}} · {{language}}</label><p>G0 编辑器占位 · 语法着色由 A 在 G1 实现</p><textarea :value="modelValue" :readonly="readonly" :maxlength="maxLength" :aria-label="label" :placeholder="placeholder" spellcheck="false" @input="$emit('update:modelValue',$event.target.value)" @blur="$emit('blur')" /></section>`
  if (c.file.endsWith('QuestionAiAssistant.vue'))
    template =
      '<aside v-if="enabled" class="placeholder">AI 助手 · AI服务尚未连接 · C 在 G1 实现</aside>'
  if (c.props.some((s) => s === 'modelValue:boolean'))
    template = `<section v-if="modelValue" class="placeholder"><p>G0 接口占位 · ${c.owner} 在 G1 实现</p><button type="button" @click="$emit('update:modelValue',false)">关闭</button></section>`
  put(
    c.file,
    `<!-- Owner ${c.owner}; frozen Props/Emits scaffold. -->\n<script setup>\ndefineProps({${props}})\ndefineEmits(${JSON.stringify(events)})\n</script>\n<template>${template}</template>\n`,
  )
}
for (const directory of [
  'tests/a',
  'tests/b',
  'tests/c',
  'tests/d',
  'handoff/A',
  'handoff/B',
  'handoff/C',
  'handoff/D',
  'public',
]) {
  mkdirSync(directory, { recursive: true })
  put(directory + '/.gitkeep', '')
}
console.log(
  'G0 contract scaffolds created; no business implementation or storage writes.',
)
