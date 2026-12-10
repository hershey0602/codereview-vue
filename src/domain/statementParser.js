const heading =
  /^[ \t]*(?:#{1,6}[ \t]*)?(?:\d+[.、)][ \t]*)?(?:[【[(（][ \t]*)?(输入样例|样例输入|输出样例|样例输出|sample[ \t]+input|sample[ \t]+output)(?=[ \t\d：:【[(（】\])）#]|$)[ \t]*(?:[（(]?[ \t]*\d+[ \t]*[）)]?[ \t]*)?(?:[】\])）][ \t]*)?(?:\d+[ \t]*)?(?:[:：][ \t]*(.*)|#*[ \t]*)$/i
const tail =
  /^[ \t]*(?:#{1,6}[ \t]*)?(?:[【[])?(?:提示|说明|样例说明|样例解释|数据范围|hint|notes?|explanation|constraints?)[ \t]*(?:[】\]]|[：:]|$)/i

/** @type {import('./ports').ServicesPort['parseStatement']} */
export function parseStatement(raw) {
  const sections = { description: [[]], sampleInput: [], sampleOutput: [] }
  const recognizedSections = new Set()
  let current = sections.description[0]
  let inSamples = false
  for (const line of raw.replace(/\r\n?/g, '\n').split('\n')) {
    const match = line.match(heading)
    if (match) {
      const key = /输入|input/i.test(match[1]) ? 'sampleInput' : 'sampleOutput'
      current = match[2] ? [match[2]] : []
      sections[key].push(current)
      recognizedSections.add(key)
      inSamples = true
    } else if (inSamples && tail.test(line)) {
      current = null
    } else {
      current?.push(line)
    }
  }
  const join = (groups) =>
    groups
      .map((lines) =>
        lines.join('\n').replace(/^(?:[ \t]*\n)+|(?:\n[ \t]*)+$/g, ''),
      )
      .filter((text) => text.trim())
      .join('\n\n')
  return {
    description: join(sections.description),
    sampleInput: join(sections.sampleInput),
    sampleOutput: join(sections.sampleOutput),
    recognizedSections: [...recognizedSections],
    warnings: inSamples ? [] : ['未识别到样例标题，已将原文作为题目描述。'],
  }
}
