# D 本轮修复任务书：数据层六项缺陷与 CI 格式

版本：G2-R1，2026-12-04。执行人：D。正式分支 `feature/d-data-analytics`，更新原 [PR #5](https://github.com/hershey0602/codereview-vue/pull/5)。

任务书位于 PR #7 的集成分支。本人分支中没有本文时，执行 `git fetch origin`，再执行 `git show 'origin/codex/team-g2-acceptance:handoff/A/修复任务书/D_数据层六项缺陷修复与重新提交.md'` 读取。不要为获得文档把集成分支合入 D 分支。

## 1. 本轮工作范围与处理顺序

| 顺序 | 编号       | 必须处理                           | 主要文件                                                                                         |
| ---- | ---------- | ---------------------------------- | ------------------------------------------------------------------------------------------------ |
| 1    | G2-01 / P1 | 正常代码、笔记和题面首尾空白被误拒 | `src/domain/validation.js`                                                                       |
| 2    | G2-02 / P1 | 坏目录数据使初始化直接抛异常       | `src/domain/validation.js`、必要时 `src/services/persistence.js`                                 |
| 3    | G2-03 / P1 | 损坏本机存储无法用合法预览恢复     | `src/stores/workspace.js`、`src/services/persistence.js`、必要时 `src/services/importService.js` |
| 4    | G2-04 / P1 | 空白模式下本地训练题库无法使用     | 先提交方案；涉及 `workspace.js`、`exerciseRepository.js`、公共目录数据                           |
| 5    | G2-05 / P2 | PNG/base64 校验读取了错误捕获组    | `src/domain/validation.js`                                                                       |
| 6    | G2-06 / P2 | 训练持久去重未比较 sessionId       | `src/stores/workspace.js`                                                                        |
| 7    | D-R1-FMT   | 验收 JSON 导致格式检查失败         | `handoff/D/evidence/browser/results.json`                                                        |

前六项都有真实四人集成的失败用例。G2-04 的预置目录策略尚未经队长确认：先交具体方案，其余五项与格式修复照常完成；方案确认后再完成 G2-04。不得将“方案待确认”填写成“六项全部修好”。

## 2. 开工必须读取

1. `team/00_队长从这里开始/00_先看我.md`。
2. `team/05_D数据分析任务/AI_INPUT_FILES.json` 及其中必读资料、D 的完整任务书。
3. `team/07_冻结接口与联调/执行补充契约.md`、`ports.d.ts`、`FILE_OWNERSHIP.json`、`CONTRACT_LOCK.json`。
4. [本轮通用交接规则](00_队长转发与回收说明.md)、[全组联调审查](../全组联调审查.md)。
5. 本文列出的 D 源文件；B/C 业务处理器、C `src/stores/practice.js` 和 `src/domain/practiceRules.js` 为调用上下文，只读。
6. 集成分支 `tests/a/team-integration.test.js` 和 `handoff/A/evidence/team-diagnostics.txt`，只读。

维持现有产品、UI、schema4 和冻结接口。数据仍由 Workspace/唯一持久层拥有，业务处理器仍使用注入 draft；不代替 B/C 重写业务。

## 3. G2-01：允许内容原文的缩进、空行和末尾换行

### 现状与根因

`src/domain/validation.js` 的 `readText()` 默认要求 `value === value.trim()`。题目内容、代码、笔记、日志快照等调用没有关闭这项约束，合法原文被整库校验拒绝。

已验证：B 新建带 `wrongCode = '  return -1;\n'`、`note = '  手写笔记\n'` 的错题失败；真实浏览器复习输入带缩进和末尾换行的代码后提交，显示“数据库校验失败”。

### 修改要求

- 逐项检查 `readQuestionInput`、复习日志、训练日志、`validateExercise` 及快照使用的文本读取规则。
- `rawStatement`、`description`、样例、`wrongCode`、`referenceCode`、`note`、`answerCode`、`submittedCode` 及对应内容快照，应保留允许的空格、Tab、换行。根据冻结契约同时检查解析/题解等内容字段。
- 必填代码和必填文本仍以 `trim()` 判断是否全部为空；长度仍按契约的字符计数和上限检查。
- 不通过 `trim()` 后再保存来“修复”；返回值必须保留原始字符串。
- 目录名称、ID、枚举和大小写去重仍按自身规则校验，不因通用读取器改变而放松。

### 验收

在真实 B/C 处理器和 D 持久层中分别验证：B 新建/编辑、C 复习提交、C 训练提交、刷新重新加载、导出再导入，原文逐字符一致。另验证纯空白必填代码、超长文本、非法枚举仍被拒绝，失败不写库。

新增独立回归放在 `tests/d/`；A 的现有串行复现必须整体通过，不能只修通新建而漏掉后续 review/practice。

## 4. G2-02：坏目录返回错误 Result，启动不崩溃

### 复现

复制冻结 fixture，将 `chapters[0]` 改为 `null`，将这份有效 JSON 放入隔离测试的 `codereview.db.v4`，再执行 `workspace.initialize()`。

当前基础目录校验产生无效项后，仍将其传入题目的 `.some()` 引用检查，读取 `chapter.id` 抛 TypeError，无法返回正常错误状态。

### 修改要求

- 基础目录的元素结构、字段与引用关系失败时，应在依赖这些目录的校验前安全返回，或使用同样严格且不产生异常的错误收集流程。
- `validateDatabase()` 对坏输入返回 `Result`，不以无效项继续计算。不能静默过滤坏目录然后返回成功，也不能给缺失字段编造默认值。
- `load()/initialize()` 将损坏的本机快照报告为可展示的错误状态；保留原始存储串，`ready` 和 `initializationError` 使 A 能显示恢复入口。

### 至少覆盖

| 输入                                         | 预期                                                     |
| -------------------------------------------- | -------------------------------------------------------- |
| course/chapter/tag 元素为 null、字符串或数组 | 不抛异常，返回错误 Result                                |
| 目录 name 缺失、数字、空字符串               | 不在 `.trim()` / `.toLowerCase()` 中抛异常；返回字段错误 |
| 未知课程、未知章节、未知标签、重复 ID        | 保持拒绝，不降级成合法数据                               |
| 无效本机快照初始化                           | 不覆盖原串，能进入错误/恢复状态                          |
| 同一坏数据作为导入文件                       | 预览失败，不修改当前库                                   |

## 5. G2-03：允许确认后的合法备份恢复损坏快照

### 复现

1. 隔离测试存储中写入 `'{broken snapshot'`。
2. `initialize()` 返回 `CORRUPTED_DATA`，原串保留。
3. 用合法 schema4 文件调用 `createImportPreview()`，预览成功且尚未改库。
4. 调用 `workspace.replaceFromImport(previewId)`。
5. 当前 `verifyStorageRevision()` / `save()` 因旧串不可解析而拒绝，用户永远无法恢复。

### 修改要求

建立**仅适用于已确认合法预览的损坏恢复路径**：

- 普通创建、编辑、复习、训练命令继续拒绝损坏存储。
- 损坏恢复必须仍使用 D 保存的、未过期的 `previewId`，重新验证目标数据；不能让 UI 直接传任意 db。
- 核对即将替换的原始损坏串，与当前恢复上下文观察到的原串完全一致。若期间被其他标签改写或删除，返回 `STALE_REVISION`，不能盲目覆盖。
- 正常有效库的恢复继续检查 revision、预览有效期和并发变化。
- 写入前不调用 `removeItem()`、`clear()`，不先写空库；继续使用唯一正式 key 和单次整库提交。
- `setItem`/权限/配额失败时，原存储串、内存数据、revision、importEpoch 都不变。
- 写入成功后再发布新 db/revision，清除 `initializationError` 与过期冲突状态，触发一次 `importEpoch`；C 的会话通过现有监听重置。
- 内部辅助实现可在本人范围内增加；不改变 `replaceFromImport(previewId)` 或 A 使用的冻结公开签名。需要公共变更时在本人接口请求中提出，交 A 处理。

### 必须提交的验证

| 场景                                             | 预期                                                           |
| ------------------------------------------------ | -------------------------------------------------------------- |
| 坏 JSON / 合法 JSON 但结构损坏 → 合法预览 → 确认 | 成功恢复、错误解除，刷新能加载恢复后的库                       |
| 预览后原始损坏串被换成另一串或有效库             | 拒绝覆盖，保留后来数据                                         |
| 过期/不存在/错误 previewId、无效备份             | 拒绝，不写库                                                   |
| 合法库预览后 revision 改变                       | `STALE_REVISION`，重新预览后才可恢复                           |
| 恢复写入抛 quota/security 异常                   | 原串及全部内存状态不变                                         |
| 恢复后检查 C                                     | review/practice/AI 临时会话按 importEpoch 重置，不强制整页刷新 |

故障注入在隔离测试数据上进行。自动化故障测试与真实浏览器成功恢复分别留证据，不使用成员自己的学习记录做损坏试验。

## 6. G2-04：空白模式与公共训练题引用——先交方案

### 已复现的跨模块问题

`workspace.initialize('personal')` 保存空课程、章节、标签；`exerciseRepository.loadLocal()` 返回的 12 道编程题引用公共目录；C `loadExercises()` 按当前 db 校验时失败，题库无法加载。

关联位置：`workspace.js` 的 personal 初始化分支、`src/data/courseCatalog.json`、`exerciseRepository.js`，以及只读上下文 C `practice.js` / `practiceRules.js`。不要在 C 侧绕开验证或移除题目来消除报错。

### 最终验收目标

1. 首次选择“空白开始”后，个人错题、复习日志、训练日志仍为空，不灌入演示学习记录。
2. 本地正式题库可以载入、显示和开始训练，不误报“引用无效”。
3. 公共目录引用有明确归属；目录重命名、删除不能导致整库训练静默失效。
4. 已初始化个人库、合法备份导入不会被再次启动时重灌或覆盖；引用冲突有确定处理方式。
5. 保持单数据根、既有 schema 和字段，不引入按名称猜测 ID、私有第二目录或第二持久化库。

### 本轮先交什么

新建 `handoff/D/G2-04初始化策略方案.md`，必须写出：

- 具体采用哪一种目录/内置题归属方式，为什么能满足上述五项。
- 将修改的准确文件、初始化前后的数据示例与题目/日志计数。
- 新库、已初始化个人库、恢复备份、同名不同 ID 目录、删除引用目录的处理。
- 是否改变首次“空白开始”的可见目录；是否需要 A/B/C 文件或冻结接口调整。
- 对应回归用例和预期结果，及 A 必须确认的具体事项。

“空错题/空日志，同时预置公共目录与内置训练题”是已有候选方案，**不是已经批准的产品调整**。请给出完整实现提案，由队长确认后再实施数据初始化策略。等待确认期间，完成其余五项、格式及验证并正常上传；在 PR 和回复中单列 G2-04 待确认，不把它藏在“全部完成”里。

## 7. G2-05：校验真正的 base64 正文

`validation.js` 的 `DATA_URL` 正则第 1 捕获组是 `png/jpeg/webp`，第 2 捕获组才是编码正文。`readImageDataUrl()` 却用 `match[1].length` 检查编码长度，合法 PNG 被误拒，JPEG/WebP 的长度检查也无效。

修改：对正确的编码正文检查非空、字符、长度/填充规则；保留允许的 MIME、图片结构、数量、尺寸和存储限额。不通过删除 PNG 支持、放宽为任意 URL、跳过整库校验来解决。

必须测试真实合法 PNG/JPEG/WebP、非法字符、错误长度/填充、空正文、非图片 URL、超限数据。至少对合法 PNG 执行：数据库校验 → 保存/加载 → 备份预览/恢复，原图字段保持一致。

## 8. G2-06：持久重复尝试要比较 sessionId

位置：`workspace.js` 的 `persistentDuplicate('practice.submit', payload)`。当前找到相同 attemptId 后，只比较代码、自评、来源和快照，漏掉 sessionId，提前返回成功；C 的纯处理器本来会拒绝该冲突。

修改：将 sessionId 纳入持久负载一致性判断，并与 C 的既有 practice handler 对齐。不同 commandId 的合法重试仍可复用持久日志；不能将 commandId 本身当作持久业务负载的一部分来拒绝正常重试。

验收：

- 同 attemptId、同业务负载：同 Store 以及新建 Store 重新载入后均返回已有日志，不新增写入/revision。
- 同 attemptId，分别改变 sessionId、代码、自评、来源或题目快照：`DUPLICATE_SUBMISSION`，原日志、存储串、revision 均不变。
- 新 attemptId、有效负载：能正常产生新训练记录。
- 复习 sessionId+questionId 的持久去重继续工作；内存 commandId 缓存的同负载/冲突行为继续工作。

## 9. D-R1-FMT：修正导致 CI 失败的格式

执行：

```powershell
npx prettier --write handoff/D/evidence/browser/results.json
```

核对差异只含排版，不修改检查数量、时间、浏览器结果或将失败改成通过。不要运行全仓库 `npm run format`，以免连带改动别人的文件。

## 10. 正式分支操作和本轮测试

工作区已有改动妥善保存后执行：

```powershell
git fetch origin
git switch feature/d-data-analytics
git merge --ff-only origin/feature/d-data-analytics
git merge origin/main
node --version
npm --version
npm ci
```

本地分支不存在时，第二条换为 `git switch --track origin/feature/d-data-analytics`。使用仓库锁定的 Node 24.13.0、npm 11.6.2，不通过关闭 engine 校验或修改锁文件来绕过环境。

完成本人修改，精确格式化实际修改的本人文件，然后执行并记录：

```powershell
npm run lint
npm run format:check
npx vitest run tests/d
npm run check:contracts
npm run build
git diff --check
git status --short
```

先将本人修复提交到正式分支，再建立真实四人临时联调分支：

```powershell
git switch -c codex/d-g2-recheck-20261204 origin/codex/team-g2-acceptance
git merge --no-ff feature/d-data-analytics
npx vitest run tests/d
npx vitest run tests/a/team-integration.test.js -t "preserves trailing|reports malformed|restores a validated|accepts a valid PNG|makes the shipped|rejects a changed session"
npm test
npm run lint
npm run format:check
npm run check:contracts
npm run build
npm run dev -- --host 127.0.0.1 --port 5193 --strictPort
```

六项全部完成时，D 定向诊断应为 **6 项通过，C 的焦点用例不参与该定向运行**。G2-04 方案待确认时，应准确记录对应一项仍失败及原因，不能填写六项通过。全量运行中 C 焦点仍失败时，标明 G2-07 / owner C。

若 C 已上传新修复，可只在临时联调分支 fetch 后合入其远程分支一起复测，并记录该 SHA；不把 C 提交混入 D 的正式分支。D 分支自身的旧 A 启动断言问题由 A 的集成测试适配处理，D 不修改 `tests/a/`。

浏览器至少实际验证：带换行内容的录入/编辑、复习、训练均保存并刷新；合法备份预览与恢复；正常 revision 变化拒绝旧预览；恢复后 C 会话重置。G2-04 获批实现后再验证空白模式训练。故障场景的自动化注入证据单独注明。浏览器检查结束停止服务，回本人分支提交交付证据。

## 11. 提交、再次上传和原 PR 更新

正式修复只在本人 feature 分支提交。以下为预期文件集合；按实际差异暂存本人文件，新增的本人辅助文件也须单独核对：

```powershell
git switch feature/d-data-analytics
git diff --check
git add -- src/domain/validation.js src/stores/workspace.js src/services/persistence.js src/services/importService.js src/services/exerciseRepository.js tests/d handoff/D
git commit -m "fix(d): address G2 data validation and recovery defects"
```

建议将文本/图片校验、坏数据恢复、去重、格式与交付记录分成可阅读的提交。G2-04 获批后的实现独立提交，清楚记录确认的方案。本人新测试必须随对应代码提交。

临时集成复测后，回正式分支补上本人证据并提交，然后：

```powershell
git switch feature/d-data-analytics
git diff --name-only origin/main...HEAD
git status --short
git push origin feature/d-data-analytics
git rev-parse HEAD
git ls-remote origin refs/heads/feature/d-data-analytics
```

检查本地 HEAD 与远程 SHA 一致，工作区干净。原 PR #5 自动更新，保持 Draft；更新描述，逐项写 G2-01～06、格式问题、实际测试和 G2-04 是否待确认。不新开重复 PR，不合入/推送 A 的临时集成分支，不直接推 main。

## 12. 必交材料和完成判定

提交 `handoff/D/G2-R1修复记录.md`，表格逐项列出：编号、根因、修改文件、新增回归、执行分支/SHA、命令、通过/失败数、退出码、浏览器结果、证据路径。更新本人交付说明和验收 CSV，保留旧记录的历史真实性。

交回 A 的文本：

```text
D 本轮修复状态：完整 / G2-04 方案待确认
PR：https://github.com/hershey0602/codereview-vue/pull/5
分支：feature/d-data-analytics
最新 SHA：填写实际完整 SHA
G2-01：具体结果与证据
G2-02：具体结果与证据
G2-03：具体结果与证据
G2-04：方案文件/确认记录/实现与验证结果
G2-05：具体结果与证据
G2-06：具体结果与证据
D-R1-FMT：format:check 的实际结果
定向诊断：实际通过/失败/未参与数
真实浏览器：已执行的具体链路
记录：handoff/D/G2-R1修复记录.md
需要 A/C 处理：准确路径、签名、原因；无则写无
```

六项、格式、本人回归及真实依赖复测完成后，A 才进行本轮完整复审。原分支先交已完成五项及 G2-04 方案，是明确的阶段上传，不是宣称 D 本轮已全部验收。

## 13. 可直接给 D 的 Codex 的指令

```text
你是本仓库成员 D。本轮执行 handoff/A/修复任务书/D_数据层六项缺陷修复与重新提交.md；文件不在本人分支时，先 fetch，再用 git show 从 origin/codex/team-g2-acceptance 读取该路径，不合入集成分支。
先完整读取该文件、D 完整任务书、AI_INPUT_FILES.json、冻结契约和文件所有权规则。
实际修复 G2-01/02/03/05/06 和验收 JSON 格式，增加 tests/d 回归；G2-04 先提交准确的初始化策略方案给队长确认，不能把候选预置目录策略视为已授权，获确认后再实现。
保持内容原文、严格引用校验、单存储入口、失败不写库、预览确认与并发保护；对损坏库恢复、跨刷新幂等做真实集成验证。
正式修改只提交 feature/d-data-analytics 并更新原 PR #5；四人真实检查使用本地临时集成分支，不将其合回 D 分支。
不得修改 A/B/C 文件或 tests/a，不删除失败用例，不绕过冻结校验，不先清空损坏库，不伪造检查通过，不直接推 main。
完成后给出原 PR、新 SHA、逐项结果、方案状态、实际命令与浏览器证据和本人修复记录，不只输出计划。
```
