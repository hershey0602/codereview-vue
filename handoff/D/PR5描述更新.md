# PR #5 描述更新（G2-R1）

用途：本会话环境没有 `gh`，也没有 `GITHUB_TOKEN`/`GH_TOKEN`，无法调用 GitHub API 直接改写 PR #5 描述。本文件是任务书 §11 要求的描述正文，复制下方「正文」整段粘贴到 <https://github.com/hershey0602/codereview-vue/pull/5> 的描述框即可，内容已按 §11 要求逐项写明 G2-01～06、格式问题、实际测试与 G2-04 待确认状态。

当前分支状态（2026-12-08 核验）：`feature/d-data-analytics` 本地 HEAD 与 `origin/feature/d-data-analytics` 一致，均为 `651ab78219fb9b4978e1e067087dcc78bd0f1ec3`，工作区干净、无 ahead/behind。

---

## 正文（从下一行开始复制到 PR 描述框）

## 概述

成员 D 的数据层交付：schema4 单数据根、事务写入与乐观锁、导入迁移、统计分析与题库读取。本轮（G2-R1）依据 `handoff/A/修复任务书/D_数据层六项缺陷修复与重新提交.md` 修复数据层缺陷并重新提交到本 PR，PR 保持 Draft。

**完成判定：G2-01/02/03/05/06 与 D-R1-FMT 已修复并有本地回归、四人真实联调、真实 Chrome 三重验证；G2-04 只提交了方案，等队长 A 确认，不计为已完成。**

## 本轮逐项状态

| 编号       | 问题                                    | 状态           | 修复要点                                                                                                                                                                                                             |
| ---------- | --------------------------------------- | -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| G2-01 / P1 | 内容原文首尾空白被误拒                  | 已修复         | `readText()` 增加 `preserveWhitespace` 与 `readRawText()`；题面、样例、错误代码、参考代码、笔记、作答代码、训练提交代码、标题快照保留原始缩进、空行与末尾换行；必填仍按 `trim()` 判空，长度仍按字符上限              |
| G2-02 / P1 | 坏目录数据使初始化抛异常                | 已修复         | `validateDatabase()` 在基础目录出现无效项或字段错误时安全 `fail()` 返回，不再把坏项传入题目/训练题的 `.some()` 引用检查；`.some()` 增加空项保护                                                                      |
| G2-03 / P1 | 损坏库无法用合法预览恢复                | 已修复         | `initialize()` 保留观察到的原始损坏串；`replaceFromImport()` 增加仅限「已确认预览」的恢复路径（复核 previewId、有效期、revision、原串一致与并发标记），`setItem` 成功后才发布 db；普通命令仍走 `save()` 拒绝损坏存储 |
| G2-04 / P1 | 空白模式下本地训练题库不可用            | **方案待确认** | 本轮不改代码与数据，方案见 `handoff/D/G2-04初始化策略方案.md`，含 5 项需 A 确认事项；获批后独立提交实现与 `tests/d/g2-init-strategy.test.js`                                                                         |
| G2-05 / P2 | PNG/base64 校验读错捕获组               | 已修复         | 改用 `DATA_URL` 第 2 捕获组校验正文的非空、字符集、长度整除 4 与规范 `=` 填充；MIME、图片结构/数量/尺寸与 8 MiB 上限不变                                                                                             |
| G2-06 / P2 | 训练持久去重漏比较 sessionId            | 已修复         | `persistentDuplicate('practice.submit')` 的 `samePayload` 加入 `sessionId`，与 C 的 practice handler 对齐；`commandId` 不作为持久业务负载                                                                            |
| D-R1-FMT   | `results.json` 导致 `format:check` 失败 | 已修复         | 只对 `handoff/D/evidence/browser/results.json` 执行 `prettier --write`；JSON 深比较一致（31 项检查、全部 `pass:true`），diff 仅排版                                                                                  |

## 实际测试（锁定 Node 24.13.0 / npm 11.6.2，未关闭 engine 校验、未改锁文件）

D 正式分支 `feature/d-data-analytics`：

| 命令                      | 退出码 | 结果                                                                                                                                              |
| ------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run lint`            | 0      | 通过                                                                                                                                              |
| `npx vitest run tests/d`  | 0      | 98 通过 / 6 条件跳过；本轮新增 40 项回归全部通过                                                                                                  |
| `npm run check:contracts` | 0      | 冻结文件、具名导出、fixture 不变量 PASS                                                                                                           |
| `npm run build`           | 0      | 构建成功                                                                                                                                          |
| `git diff --check`        | 0      | 无空白错误                                                                                                                                        |
| `npm run format:check`    | 1      | D 全部文件通过；剩余告警仅 A 所有权的 `index.html`、`tests/a/browser-harness.html`（D 未改）                                                      |
| `npm test`                | 1      | 156 项：147 通过 / 3 失败 / 6 跳过；3 项为 A 的旧 G0 断言（`tests/a/bootstrap.test.js` 2 项、`tests/a/router.test.js` 1 项），D 未改 `tests/a/**` |

四人真实联调（本地临时分支，未推送、未合回 D 分支）：以 A 集成分支 `7441ab9` 为基，合入 D `fa1eccb`；`tests/d` 104/104 通过，A 的六项定向诊断 5 通过 / 1 失败 / 1 跳过，`npm test` 265/267。再合入 C 的 `3c00fa3` 后，`tests/d` 仍 104/104，`npm test` 281/282，**唯一失败为 G2-04**，C 的焦点用例已转绿。

真实 Chrome headless（非 jsdom）：24/24 通过，退出码 0，无未捕获 JS 异常。覆盖新建错题/复习/训练保存并刷新后逐字符一致、损坏快照显示错误而非崩溃、备份预览不写库且确认后恢复、旧预览被拒、恢复后 C 复习会话重置。

## 证据位置

- 逐项根因、修改文件、新增回归、命令与退出码：`handoff/D/G2-R1修复记录.md`
- 命令日志：`handoff/D/evidence/g2r1/`（含 `integration/` 联调记录）
- 浏览器验证：`handoff/D/evidence/browser-g2r1/`（`verify-g2r1.mjs`、`run.log`、`results.json`、5 张截图）
- G2-04 方案：`handoff/D/G2-04初始化策略方案.md`
- 交付与验收：`handoff/D/交付说明.md`、`handoff/D/验收记录.csv`（`D-R1-01`～`D-R1-08`）

## 需要 A 处理

1. **G2-04**：确认方案 5 项事项（「空白开始」可见目录变化、内置题是否写入用户库、删除被引用目录的语义、题目数量口径、确认方式）。确认后 D 独立提交实现并复测，A 的 `makes the shipped local practice bank usable...` 才会转绿。
2. **C 的 `3c00fa3`**：已在临时联调分支验证有效，D 不代改、不合入 D 正式分支，请 A 在集成分支统一收集。
3. **`format:check`**：`index.html` 与 `tests/a/browser-harness.html` 属 A 所有权，D 未格式化。

## 范围与所有权

本轮只改 D 所有权文件：`src/domain/validation.js`、`src/stores/workspace.js`、`src/services/persistence.js`、`tests/d/**`、`handoff/D/**`。未改 A/B/C 所有权文件、未改 `tests/a/**`、未改冻结契约与 `team/**`、未改 `package.json`/锁文件/`.npmrc`、未删除失败用例、未绕过冻结校验、未先清空损坏库、未直接推 `main`。
