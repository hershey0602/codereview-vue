# C 的 A/C 集成检查反馈

核对日期：2026-12-01。C 分支 feature/c-review-practice，提交 83db7533d547bdd5c6a1b312d039687f6469c49f，PR #3。A 已合并的 main 为 a947a484918652247b06e3a44421ca1aaba05c5d。以下问题均通过隔离测试复现，不依赖真实 D 存储或真实 AI provider。

## C-01 / P2：课程筛选没有约束题目列表

位置：src/views/PracticeView.vue:54（exercises）、课程选择与 chapters 计算。

复现：存在两个课程，各有章节和训练题；进入按章节查找，选择课程 A，章节保持“全部章节”。实际仍显示课程 B 的训练题。当前 courseId 仅缩小章节下拉选项，计算 exercises 时没有限定课程。

预期：选定课程后的“全部章节”只包含该课程的章节；该课程没有章节时应为空。建议在 View 使用现有目录关系约束查找结果，保持冻结 ExerciseFilter 签名。补充双课程、空课程、具体章节与清除筛选的回归。

## C-02 / P2：AI 表单来源与训练返回入口不一致

位置：src/views/PracticeView.vue:59–74，以及“返回原题”“来源错题已删除”“回到原题复习”的显示分支。

复现：从 /practice?mode=ai 进入，AI 表单选择仍然存在的 q-mastered-01，用测试服务返回有效编程题并开始训练。attempt 正确记录所选来源，但 source 仍从最初 URL 的 sourceQuestionId 计算，返回入口消失；也会把存在的来源误当作已删除。若 URL 原先带其他来源，则可能返回另一道题。

预期：活动训练的入口与失效判断使用 attempt.sourceQuestionId；无活动训练时才使用查找入口来源。不能用 nullish 回退把主动取消的来源重新替换成旧 URL。补充无 URL 来源、URL 与表单来源不同、取消来源及真实删除的回归。

## C-03 / P2：聊天达到 20 条展示上限后，成功回复不再清空已发送草稿

位置：src/components/ai/AiChatPanel.vue:72；关联 src/stores/ai.js 的会话 slice(-20)。

复现：已有 20 条消息，输入提问并发送；新用户消息和 AI 回复替换掉最早两条，消息总数仍为 20。组件只 watch messages.length，因此不处理新回复，已成功发送的草稿仍在输入框，自动滚动也不会由该 watch 触发。

预期：监听新消息的 ID 或数组更新，成功回复后仅清除对应的 sentDraft；失败和用户后来修改的草稿仍须保留。补充固定长度历史、失败保留与用户编辑后的保护回归。此项为真实 provider 接入前可独立修复的前端问题，没有声称本次调用了真实 AI。

## 复现文件与接入

三个诊断的源文件保留为 handoff/A/evidence/ac-diagnostics.test.js.txt，日志在 ac-diagnostics.txt。该文件是交给 C 的复现附件，不是被宣称通过的默认测试。复制到 tests/c/ac-review-regression.test.js 后运行 npm run test -- tests/c/ac-review-regression.test.js，即可在本次 A/C 代码上复现 3 项失败；修复后应保留为 C 的回归测试。

A 已修正公共测试的旧 G0 断言、共享编辑器的 aria-label 兼容、HTML 换行配置和公共弹窗卸载异常。修正仅属于 A；C 源码未被覆盖。A 修正分支为 codex/a-stage-aware-tests，待其合入后同步最新 main，再复跑 C 和全仓检查。

请同步更新 C 的 PR/交接说明：A 的编辑器与高亮已经合入；B 详情基线已经挂载 QuestionAiAssistant，不需重复新增。D 的持久化、日期、题库汇总和统计仍按原合同继续集成，未将这些占位计为 C 的缺陷，也不要求现在提供供应商密钥。
