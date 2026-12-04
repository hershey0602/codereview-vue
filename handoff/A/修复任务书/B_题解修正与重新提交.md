# B 本轮修复任务书：题解修正与重新提交

版本：G2-R1，2026-12-04。执行人：B。正式分支 `feature/b-notebook`，更新原 [PR #6](https://github.com/hershey0602/codereview-vue/pull/6)。

任务书位于 PR #7 的集成分支。本人分支中没有本文时，执行 `git fetch origin`，再执行 `git show 'origin/codex/team-g2-acceptance:handoff/A/修复任务书/B_题解修正与重新提交.md'` 读取。不要为获得文档把集成分支合入 B 分支。

## 1. 这次具体做什么

修正训练题 `ex-b-next-cooler-slot` 的一处题解文字，并保留现有正确的参考算法、题目 ID、样例、目录引用和审核标记。A 已实际检查 B 的新建、编辑、图片、目录和详情链路，本轮没有给 B 分配 D 的数据层修复或 C 的 AI 焦点修复。

## 2. 开工必须读取

1. `team/00_队长从这里开始/00_先看我.md`。
2. `team/03_B错题管理任务/AI_INPUT_FILES.json` 及其中必读资料、B 的完整任务书。
3. `team/07_冻结接口与联调/FILE_OWNERSHIP.json`。
4. [本轮通用交接规则](00_队长转发与回收说明.md)、[全组联调审查](../全组联调审查.md)。
5. `src/data/exercises/member-b.json`、`tests/a/b-exercise-review.test.js`（后者在集成分支，只读）。

冻结产品 V3.1、CR-API-1.0 和 schema4 不变。

## 3. B-R1-01：单调栈题解方向写反

| 项目     | 准确内容                                                                                           |
| -------- | -------------------------------------------------------------------------------------------------- |
| 文件     | `src/data/exercises/member-b.json`                                                                 |
| 定位     | 找到 `id` 为 `ex-b-next-cooler-slot`、标题为“等待下一次更低的温度”的对象，仅检查其 `explanation`   |
| 原文错误 | “栈按温度非递增维护尚未遇到更低温度的下标”                                                         |
| 原因     | 当前温度严格更低时，会弹出栈中更高温度；剩余下标对应温度从栈底到栈顶应当**非递减**。相等温度保留。 |
| 修改     | 将方向改为“非递减”，最好同时明确从栈底到栈顶的方向                                                 |
| 完成效果 | 题解与现有 `nextCooler` 参考实现一致；样例输出仍为 `[3, 2, 1, 2, 1, 0]`                            |

可采用以下完整题解：

> 栈保存尚未遇到更低温度的下标，对应温度从栈底到栈顶非递减。当前温度严格低于栈顶温度时，弹出下标并记录距离；相等温度保留在栈中。每个下标最多入栈和出栈各一次，时间 O(n)，额外空间 O(n)。

请确认以下内容保持一致：

- `id`、`chapterId`、`tagIds`、语言、难度、题面和样例不因本次文字修正改变。
- `referenceCode` 当前无需改动；如果检查出新的算法问题，先写出输入、预期与实际结果再报告。
- `verified` 继续为 `false`；A 的自动对照检查不等于成员已完成课程要求的人工交叉复核。
- 不添加“已经人工审核”等与实际过程不符的来源说明。

## 4. 允许修改的文件

本轮预期正式差异为：

- `src/data/exercises/member-b.json` 中上述题解。
- `handoff/B/G2-R1修复记录.md`（新建）。
- `handoff/B/交付说明.md` 和 `handoff/B/验收记录.csv` 中本轮实际结果。
- 如确实需要新增独立算法边界测试，放在 `tests/b/`，不要增加只匹配题解文字的测试。

`tests/a/b-exercise-review.test.js` 由 A 维护，只运行、不修改。B 的正式分支不合入 C/D 的实现或 A 的集成分支。

## 5. 修复后必须检查

### 5.1 本人分支

先确认工作区中没有未处理的改动，再依次执行：

```powershell
git fetch origin
git switch feature/b-notebook
git merge --ff-only origin/feature/b-notebook
git merge origin/main
node --version
npm --version
npm ci
```

本地还没有该分支时，用 `git switch --track origin/feature/b-notebook` 代替 `git switch feature/b-notebook`。锁定环境应为 Node 24.13.0、npm 11.6.2。出现分支分歧或冲突时，保留已有提交，按普通合并处理；不要 reset、force push 或改锁文件来绕过环境。

完成修改与交付记录后执行：

```powershell
npx prettier --write src/data/exercises/member-b.json handoff/B
npm run lint
npm run format:check
npx vitest run tests/b
npm run check:contracts
npm run build
git diff --check
git diff -- src/data/exercises/member-b.json
git diff --name-only origin/main...HEAD
git status --short
```

最后两个 Git 检查分别核对已提交与未提交的范围。结果与退出码写入本人修复记录。检查没有执行就不填通过。

### 5.2 在四人真实代码中核对题解和参考解

先按下一节将本人修复提交到正式分支，再建立只用于本地验收的临时分支：

```powershell
git switch -c codex/b-g2-recheck-20261204 origin/codex/team-g2-acceptance
git merge --no-ff feature/b-notebook
npx vitest run tests/a/b-exercise-review.test.js tests/b
npm run dev -- --host 127.0.0.1 --port 5191 --strictPort
```

打开终端显示的地址，选择演示数据 → 强化训练 → 按标签查找“栈” → 打开“等待下一次更低的温度”。输入代码后揭晓参考实现，确认页面解析已显示“从栈底到栈顶非递减”，样例与参考代码一致。此处只核对本地显示，D 尚未修复时不以带换行代码的保存失败判断 B 题解修正失败。

三道参考解对照测试应全部通过。A 已提供 BigInt 平方边界、预算线性对照和低温距离穷举对照；代码和预期不能为了通过而同时改写。

记录实际浏览器操作后停止开发服务，切回 `feature/b-notebook`。临时集成分支不推送、不合回正式分支。

## 6. 如何提交和重新上传

在**本人正式分支**先提交本轮修复与交付记录：

```powershell
git switch feature/b-notebook
git diff --check
git add -- src/data/exercises/member-b.json handoff/B
git commit -m "fix(b): correct monotonic stack explanation"
```

如增加了本人测试，逐个加入对应 `tests/b/` 文件后再提交。临时集成复测结束，如补充了证据，只追加本人交付记录的普通提交，然后上传：

```powershell
git switch feature/b-notebook
git push origin feature/b-notebook
git rev-parse HEAD
git status --short
git ls-remote origin refs/heads/feature/b-notebook
```

`HEAD` 与远程 SHA 应一致，工作区应干净。打开原 PR #6，确认显示最新提交；保持 Draft，更新 PR 描述中的修改内容、实测命令与结果。不要新开重复 PR，也不自行合入 main。

## 7. 回给 A 的内容

在 `handoff/B/G2-R1修复记录.md` 中写：B-R1-01 修改前后、参考代码是否变化、实际检查、临时集成分支输入 SHA、浏览器实际结果、证据路径。

发给 A 的简短回复：

```text
B 已完成 B-R1-01。
PR：https://github.com/hershey0602/codereview-vue/pull/6
分支：feature/b-notebook
最新 SHA：填写实际完整 SHA
题解：已改为从栈底到栈顶非递减，参考代码及 verified 标记保持原值。
检查：填写本人测试及 A 三道参考解检查的实际结果。
记录：handoff/B/G2-R1修复记录.md
```

## 8. 可直接给 B 的 Codex 的指令

```text
你是本仓库成员 B。本轮执行 handoff/A/修复任务书/B_题解修正与重新提交.md；文件不在本人分支时，先 fetch，再用 git show 从 origin/codex/team-g2-acceptance 读取该路径，不合入集成分支。
先完整读取该文件、B 完整任务书、AI_INPUT_FILES.json 与文件所有权规则。
实际修正 ex-b-next-cooler-slot 的单调栈题解方向，检查题面、样例与参考解一致，补齐本人交付记录和实际检查。
只在 feature/b-notebook 提交本人文件并更新原 PR #6；使用本地临时集成分支运行 A 提供的参考解检查和真实页面验收，不把集成分支合回本人分支。
不得替 C/D 修业务，不修改 tests/a，不改 verified 为 true，不删除失败测试，不直接推 main。
完成后提供原 PR、新 SHA、实际命令结果和修复记录路径，不只输出计划。
```
