const keywords = {
  javascript:
    'async await break case catch class const continue debugger default delete do else export extends finally for from function get if import in instanceof let new of return set static super switch this throw try typeof var void while with yield',
  python:
    'and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield',
  java: 'abstract assert boolean break byte case catch char class continue default do double else enum extends final finally float for if implements import instanceof int interface long native new package private protected public return short static super switch synchronized this throw throws transient try void volatile while',
  cpp: 'alignas auto bool break case catch char class const constexpr continue decltype default delete do double else enum explicit extern float for friend if inline int long namespace new noexcept operator private protected public return short signed sizeof static static_cast struct switch template this throw try typedef typename union unsigned using virtual void volatile while',
}
const literals = new Set(
  'true false null undefined NaN Infinity True False None nullptr'.split(' '),
)
const builtins = new Set(
  'console Math Array Object String Number Boolean Promise JSON Set Map Date print len range list dict set str int float enumerate zip sum max min abs self System StringBuilder Integer List ArrayList HashMap std vector string cout cin size_t'.split(
    ' ',
  ),
)
const escape = (value) =>
  value.replace(
    /[&<>"']/g,
    (char) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        char
      ],
  )
/** @type {import('./ports').ServicesPort['highlightCode']} */
export function highlightCode(text, language) {
  const source = String(text)
  if (!keywords[language]) return escape(source)
  const words = new Set(keywords[language].split(' '))
  let cursor = 0,
    html = ''
  function token(raw, kind) {
    html += kind
      ? `<span class="syn-${kind}">${escape(raw)}</span>`
      : escape(raw)
    cursor += raw.length
  }
  while (cursor < source.length) {
    const rest = source.slice(cursor),
      char = rest[0]
    if (
      (language === 'python' && char === '#') ||
      (language !== 'python' && rest.startsWith('//'))
    ) {
      token(rest.split('\n')[0], 'comment')
      continue
    }
    if (language !== 'python' && rest.startsWith('/*')) {
      const end = rest.indexOf('*/', 2)
      token(end < 0 ? rest : rest.slice(0, end + 2), 'comment')
      continue
    }
    if (
      char === '"' ||
      char === "'" ||
      (language === 'javascript' && char === '`')
    ) {
      const delimiter =
        language === 'python' && rest.startsWith(char.repeat(3))
          ? char.repeat(3)
          : char
      let end = delimiter.length
      while (end < rest.length) {
        if (rest[end] === '\\') {
          end = Math.min(rest.length, end + 2)
          continue
        }
        if (rest.startsWith(delimiter, end)) {
          end += delimiter.length
          break
        }
        end++
      }
      token(rest.slice(0, end), 'string')
      continue
    }
    const number = rest.match(
      /^(?:0[xX][\da-fA-F]+|0[bB][01]+|\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)/,
    )
    if (number) {
      token(number[0], 'number')
      continue
    }
    const identifier = rest.match(/^[A-Za-z_$][\w$]*/)
    if (identifier) {
      const word = identifier[0]
      token(
        word,
        words.has(word)
          ? 'keyword'
          : literals.has(word)
            ? 'literal'
            : builtins.has(word)
              ? 'builtin'
              : /^\s*\(/.test(rest.slice(word.length))
                ? 'function'
                : null,
      )
      continue
    }
    const operator = rest.match(/^[-+*/%=!<>?:&|^~]+/)
    if (operator) {
      token(operator[0], 'operator')
      continue
    }
    token(char)
  }
  return html
}
