// One-time authoring utility for A's three draft programming exercises.
import { writeFileSync } from 'node:fs'
const base = {
  language: 'javascript',
  difficulty: 'medium',
  sourceType: 'local',
  sourceRef: '成员 A 使用 Codex 辅助拟定的原创练习，待 D 交叉复核',
  verified: false,
  createdAt: '2026-12-01T06:00:00.000Z',
}
const exercises = [
  {
    ...base,
    id: 'ex-a-upper-bound',
    title: '有序数组中第一个严格大于目标的位置',
    chapterId: 'ch-search',
    tagIds: ['tag-binary', 'tag-boundary'],
    description:
      '给定非递减整数数组 nums 和整数 target，返回第一个严格大于 target 的元素下标。如果没有这样的元素，返回 nums.length。要求时间复杂度 O(log n)，正确处理空数组与重复元素。',
    sampleInput: 'nums = [1, 2, 2, 5, 5], target = 2',
    sampleOutput: '3',
    referenceCode:
      'function upperBound(nums, target) {\n  let left = 0, right = nums.length;\n  while (left < right) {\n    const mid = left + Math.floor((right - left) / 2);\n    if (nums[mid] <= target) left = mid + 1;\n    else right = mid;\n  }\n  return left;\n}',
    explanation:
      '维护左闭右开候选区间 [left,right)。nums[mid] 小于等于 target 时，mid 及其左侧均可排除；否则 mid 仍可能是答案。空数组和没有更大元素时均自然返回 nums.length。',
  },
  {
    ...base,
    id: 'ex-a-min-stack',
    title: '支持重复最小值的栈操作',
    chapterId: 'ch-stack',
    tagIds: ['tag-stack', 'tag-boundary'],
    description:
      '实现函数 stackMinimums(operations)。operations 每项为 ["push",整数]、["pop"] 或 ["min"]。push 入栈；pop 在非空时弹栈，空栈时忽略；min 将当前最小值加入结果，空栈时加入 null。返回所有 min 操作的结果。要求每个操作为 O(1)，正确处理重复最小值。',
    sampleInput:
      'operations = [["push", 3], ["push", 1], ["push", 1], ["pop"], ["min"], ["pop"], ["min"]]',
    sampleOutput: '[1, 3]',
    referenceCode:
      'function stackMinimums(operations) {\n  const stack = [], minimums = [], result = [];\n  for (const [type, value] of operations) {\n    if (type === "push") {\n      stack.push(value);\n      minimums.push(minimums.length ? Math.min(value, minimums[minimums.length - 1]) : value);\n    } else if (type === "pop" && stack.length) {\n      stack.pop();\n      minimums.pop();\n    } else if (type === "min") {\n      result.push(minimums.length ? minimums[minimums.length - 1] : null);\n    }\n  }\n  return result;\n}',
    explanation:
      '每次入栈同步记录该深度的最小值，弹栈时同步弹出。重复最小值有独立的深度记录，不会因弹出一个最小值而丢失另一个。',
  },
  {
    ...base,
    id: 'ex-a-next-greater-distance',
    title: '距离下一个更大数还有几步',
    chapterId: 'ch-stack',
    tagIds: ['tag-stack', 'tag-boundary'],
    description:
      '给定整数数组 values，返回等长数组 result。result[i] 表示从 i 向右到第一个严格更大元素的下标距离；不存在时为 0。要求 O(n) 时间，正确处理相等元素、负数及空数组。',
    sampleInput: 'values = [2, 2, 1, 4, 3]',
    sampleOutput: '[3, 2, 1, 0, 0]',
    referenceCode:
      'function nextGreaterDistances(values) {\n  const result = Array(values.length).fill(0);\n  const pending = [];\n  for (let i = 0; i < values.length; i++) {\n    while (pending.length && values[i] > values[pending[pending.length - 1]]) {\n      const previous = pending.pop();\n      result[previous] = i - previous;\n    }\n    pending.push(i);\n  }\n  return result;\n}',
    explanation:
      '待处理下标栈对应的值保持非递增。遇到严格更大值时，依次为栈顶下标确定首次更大元素；相等值不会提前出栈。每个下标至多入栈、出栈各一次。',
  },
]
writeFileSync(
  'src/data/exercises/member-a.json',
  JSON.stringify(exercises, null, 2) + '\n',
)
