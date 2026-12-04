# C 本轮修复任务书：AI 面板关闭焦点

版本：G2-R1，2026-12-04。执行人：C。正式分支 `feature/c-review-practice`，更新原 [PR #3](https://github.com/hershey0602/codereview-vue/pull/3)。缺陷编号 G2-07，P2。

任务书位于 PR #7 的集成分支。本人分支中没有本文时，执行 `git fetch origin`，再执行 `git show 'origin/codex/team-g2-acceptance:handoff/A/修复任务书/C_AI面板焦点修复与重新提交.md'` 读取。不要为获得文档把集成分支合入 C 分支。

## 1. 开工必须读取

1. `team/00_队长从这里开始/00_先看我.md`。
2. `team/04_C复习训练任务/AI_INPUT_FILES.json` 及其中必读资料、C 的完整任务书。
3. `team/07_冻结接口与联调/FILE_OWNERSHIP.json` 和组件注册表。
4. [本轮通用交接规则](00_队长转发与回收说明.md)、[全组联调审查](../全组联调审查.md)。
5. 下列 AI 组件、A 的 `BaseDialog.vue`（只读）、`tests/a/team-integration.test.js` 的焦点用例（集成分支，只读）。

此前已通过的课程筛选、训练来源和聊天历史上限三项修复需要继续保留。

## 2. 已经复现的问题

| 项目     | 准确内容                                                                                                                                 |
| -------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| 入口     | B 的题目详情页中的“AI 助手”；C 复习页中的浮钮与“向 AI 提问”                                                                              |
| 主要位置 | `src/components/ai/AiFloatingButton.vue` 中 `v-if="!expanded"`；`src/components/ai/QuestionAiAssistant.vue` 的 `show`、`open` 及关闭流程 |
| 相关位置 | `src/components/ai/AiChatPanel.vue` 的初始输入焦点；A 的 `src/components/common/BaseDialog.vue` 会保存/恢复触发元素                      |
| 实际现象 | 浮钮打开面板时被卸载，关闭时原节点已经失效，真实浏览器焦点落到 BODY，键盘不能接着从原按钮操作                                            |
| 复现证据 | `tests/a/team-integration.test.js` 中标题包含 `returns focus to the floating AI button` 的测试失败；A 浏览器已核对关闭按钮和 Esc         |

浏览器复现步骤：

1. 载入演示数据，进入任一错题详情。
2. 用 Tab 聚焦“AI 助手”，按 Enter 打开面板。
3. 点击面板“关闭”，检查键盘焦点。
4. 再打开，按 Esc 关闭，检查焦点。
5. 到复习页，分别从浮钮与“向 AI 提问”重复上述操作。

## 3. 必须达到的效果

| 场景                                             | 关闭后的正确焦点                                                                 |
| ------------------------------------------------ | -------------------------------------------------------------------------------- |
| 详情页浮钮打开 → 关闭按钮                        | 原“AI 助手”浮钮                                                                  |
| 详情页浮钮打开 → Esc                             | 原“AI 助手”浮钮                                                                  |
| 复习页浮钮打开 → 任一关闭方式                    | 原浮钮                                                                           |
| 复习卡“向 AI 提问”打开 → 任一关闭方式            | 当时那张复习卡的“向 AI 提问”按钮                                                 |
| 当前题被删除、切题、离页或导入导致原入口已不存在 | 关闭和取消请求正常完成，不聚焦已卸载或其他题目的节点；由现有页面导航焦点规则接管 |

同时保持面板打开后的初始焦点、Tab 焦点限制、题目上下文隔离、请求取消和未连接提示。重复开关不能积累监听器或把焦点恢复到上一道题。

实现时应先保存**实际触发元素**，在关闭后的渲染完成时恢复到仍存在、可见且可用的正确入口。请检查浮钮卸载及父子组件 `watch` / `nextTick` 的顺序；单独把 `v-if` 换成 `v-show`，不构成完成证明。

## 4. 修改范围和回归测试

优先修改本人拥有的：

- `src/components/ai/AiFloatingButton.vue`。
- `src/components/ai/QuestionAiAssistant.vue`。
- 确有必要时的 `src/components/ai/AiChatPanel.vue`。
- `tests/c/` 下的焦点回归。
- `handoff/C/G2-R1修复记录.md`、本人的交付说明及验收记录。

`BaseDialog.vue` 属于 A。若本人组件内无法解决，请在 `handoff/C/接口请求.md` 写清准确调用顺序、复现代码、建议的最小公共修复及影响；不要改 A 文件或私自新增一个对话框替身。组件已注册的 props/emits 和公共导出保持兼容。

本人测试至少覆盖：

1. 浮钮打开、关闭按钮关闭、焦点回原入口。
2. Esc 关闭与重复开关。
3. 复习卡按钮打开后返回该卡按钮，不能无条件强制聚焦浮钮。
4. 切题/原题删除/导入关闭时，旧入口失效不抛错、不串焦点。
5. 未连接状态仍无伪造回复；打开时可输入，关闭能取消请求。

在 `tests/c/` 增加回归，不修改 A 的复现用例。jsdom 用于组件与事件顺序验证；第 5 节的真实浏览器焦点验收也必须执行。

## 5. 开始、检查和浏览器验收

确认工作区已有改动妥善保存后，在本人分支执行：

```powershell
git fetch origin
git switch feature/c-review-practice
git merge --ff-only origin/feature/c-review-practice
git merge origin/main
node --version
npm --version
npm ci
```

分支不存在时，用 `git switch --track origin/feature/c-review-practice` 代替第二条。环境按仓库锁定的 Node 24.13.0、npm 11.6.2。不要覆盖本地已有提交。

完成修复与本人测试，格式化实际修改的本人文件，再运行：

```powershell
npm run lint
npm run format:check
npx vitest run tests/c
npm run check:contracts
npm run build
git diff --check
git status --short
```

先将本人修复提交到正式分支，再创建临时集成分支：

```powershell
git switch -c codex/c-g2-recheck-20261204 origin/codex/team-g2-acceptance
git merge --no-ff feature/c-review-practice
npx vitest run tests/c
npx vitest run tests/a/team-integration.test.js -t "returns focus to the floating AI button"
npm test
npm run dev -- --host 127.0.0.1 --port 5192 --strictPort
```

焦点诊断应为 **1 项通过、其余 D 的 6 项不参与该定向运行**。全量运行时若 D 六项仍失败，逐项记录对应 owner，不修改 D 或 A 的断言。

浏览器按第 2、3 节测试，覆盖 375 和 1440 宽度。每次关闭后，实际读取/观察 `document.activeElement` 或清楚可见的焦点框，并用一次 Tab 验证接续位置。记录入口、关闭方式、预期元素、实际元素、执行 SHA 和证据路径。不能只用“弹窗消失”代替焦点验收，也不能用全局 `focus()` 测试注入代替生产交互。

浏览器检查后停止服务，切回本人 feature 分支，不把临时集成分支合回去。

## 6. 如何提交和更新原 PR

在正式分支，逐个暂存实际修改的本人文件，例如：

```powershell
git switch feature/c-review-practice
git diff --check
git add -- src/components/ai/AiFloatingButton.vue src/components/ai/QuestionAiAssistant.vue tests/c handoff/C
git commit -m "fix(c): restore AI panel trigger focus on close"
```

如果改了 `AiChatPanel.vue`，另外暂存该文件。临时分支复测完、补充本人证据后，再追加交付记录提交，然后：

```powershell
git switch feature/c-review-practice
git diff --name-only origin/main...HEAD
git status --short
git push origin feature/c-review-practice
git rev-parse HEAD
git ls-remote origin refs/heads/feature/c-review-practice
```

确认本地与远程 SHA 一致；原 PR #3 会自动更新。保持 Draft，更新描述中的 G2-07、测试及浏览器结果。不要新开重复 PR，不自行合 main，也不请求 B/D 为 A 审批。

## 7. 交回 A 的内容

`handoff/C/G2-R1修复记录.md` 必须包含：根因、修改文件、原触发元素如何保存、各关闭方式如何恢复、失效入口如何处理、本人测试、A 定向诊断、真实浏览器矩阵及最新提交。

```text
C 已完成 G2-07。
PR：https://github.com/hershey0602/codereview-vue/pull/3
分支：feature/c-review-practice
最新 SHA：填写实际完整 SHA
效果：浮钮与复习卡入口均能在关闭按钮/Esc 后返回原触发点。
检查：本人测试实际结果；A 焦点定向诊断实际结果；浏览器实际结果。
记录：handoff/C/G2-R1修复记录.md
公共接口请求：无，或准确说明。
```

## 8. 可直接给 C 的 Codex 的指令

```text
你是本仓库成员 C。本轮执行 handoff/A/修复任务书/C_AI面板焦点修复与重新提交.md；文件不在本人分支时，先 fetch，再用 git show 从 origin/codex/team-g2-acceptance 读取该路径，不合入集成分支。
先完整读取该文件、C 完整任务书、AI_INPUT_FILES.json 和文件所有权规则。
实际修复 G2-07：详情/复习浮钮及复习卡入口打开 AI 面板后，关闭按钮或 Esc 应返回实际原触发按钮；处理切题、删除及导入导致触发节点失效的情形。
增加 tests/c 回归，实际运行本人测试、A 焦点定向诊断及真实浏览器验收，补齐本人修复记录。
正式修改只提交 feature/c-review-practice 并更新原 PR #3；真实四人联调使用本地临时分支，不能把集成分支合回本人分支。
不修改 A 的 BaseDialog 和 tests/a，不代修 D，不删除失败测试，不改变冻结 props/emits，不直接推 main。
完成后提供原 PR、新 SHA、实际命令和焦点验收结果，不只输出计划。
```
