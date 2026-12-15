# AI 后端接入与部署说明（D 所有权范围）

日期：2026-12-15。执行人：成员 D。分支：`feature/d-ai-backend`（从已合并的 `feature/d-data-analytics` HEAD 建立）。

## 1. 范围与所有权

按本轮任务图与负责人确认，**只做 D 所有权**：`server/`、`tests/d/`、`handoff/D/`。

- 已修改：`server/index.js`、`tests/d/ai-server.test.js`、本文件与证据目录。
- 未修改：`src/services/aiClient.js`、`src/stores/ai.js`、`src/components/ai/`、`src/views/QuestionDetailView.vue`（分别属 C/B），也未改冻结契约、`tests/a/`、A/B/C 的交接目录。
- 因此本轮交付的是**可被 C/B 直接调用的后端接口**，不是前后端全链路闭环。

## 2. 为什么没有用 WorkBuddy 云服务

负责人选择了「WorkBuddy 云服务」路线。实际执行时调用了云服务检查：本会话尚无已绑定应用；发起开通后，可信 UI 的确认框被关闭（工具返回 `cancelled: true` 且带 `useLocalImplementation: true`），因此没有创建环境、没有开通 LLM、也没有拿到 `publicConfig`。

按云服务规则：不重复弹窗、不绕过可信 UI、不伪造环境配置、不静默降级成假的 AI 回答。本轮按工具给出的信号改为**本地可部署实现**：服务端用环境变量接任意 OpenAI 兼容模型接口，密钥只在服务端保存；未配置时接口诚实返回未连接。

## 3. 已实现的接口

### `GET /api/ai/capabilities`

返回 `{ chat, generate }`。只有服务端同时配置了 `AI_BASE_URL`、`AI_API_KEY`、`AI_MODEL` 且超时时间为正数时才为 `true`；否则为 `false`。前端可据此显示「未连接」。

### `POST /api/ai/chat`

请求字段：

| 字段          | 类型    | 说明                                                           |
| ------------- | ------- | -------------------------------------------------------------- |
| `requestId`   | string  | 本次请求 ID，用于取消与去重                                    |
| `questionId`  | string  | 题目 ID                                                        |
| `text`        | string  | 用户问题，1～4000 字符                                         |
| `includeCode` | boolean | **用户是否选择发送代码。只有为 `true` 时才把 `code` 发给模型** |
| `code`        | string  | 可选，用户明确选择发送的代码                                   |
| `question`    | object  | 可选，题目标题与说明，用于让回答结合题目                       |

返回 `{ requestId, answer }`。提示词要求模型结合题目解释错因、给出解题提示、分析边界情况，信息不足时明确说明，不编造代码或运行结果。

**发送代码前由用户选择**：服务端对 `includeCode !== true` 的请求直接丢弃 `code`，测试已断言提示词中不含用户代码并写明「用户未选择发送代码」。

### `POST /api/ai/exercises`

请求字段：`requestId`、`tagIds`、`chapterId`、`sourceQuestionId`、`language`、`difficulty`、`direction`（`same`/`advanced`）、`count`（1～3）、可选 `catalog.tagNames`/`catalog.chapterNames`（用于把 ID 映射成考点名称写入提示词）。

返回：

```json
{
  "requestId": "gen-1",
  "exercises": [
    {
      "id": "...",
      "title": "...",
      "chapterId": "...",
      "tagIds": ["..."],
      "language": "javascript",
      "difficulty": "medium",
      "description": "...",
      "sampleInput": "...",
      "sampleOutput": "...",
      "referenceCode": "...",
      "explanation": "...",
      "sourceType": "ai",
      "sourceRef": "ai:gen-1:1",
      "verified": false,
      "createdAt": "..."
    }
  ],
  "generatedBy": "ai",
  "verification": "pending",
  "notice": "AI 生成，答案待核验"
}
```

题目结构符合冻结合约 `Exercise`；`sourceType='ai'`、`verified=false`、`sourceRef` 与 `notice` 明确标识 AI 生成、答案待核验，客户端入库时应保留这些字段。

### 错误反馈

| 场景                 | HTTP     | `error.code`          | `retryable` |
| -------------------- | -------- | --------------------- | ----------- |
| 未配置模型           | 503      | `AI_UNAVAILABLE`      | false       |
| 参数不合法           | 400      | `AI_BAD_REQUEST`      | false       |
| 请求体过大           | 413      | `AI_BAD_REQUEST`      | false       |
| 服务端超时           | 504      | `AI_CANCELLED`        | true        |
| 客户端取消           | 499      | `AI_CANCELLED`        | true        |
| 上游 429/5xx         | 原状态码 | `AI_UPSTREAM_ERROR`   | true        |
| 上游返回为空/坏 JSON | 502      | `AI_INVALID_RESPONSE` | true        |
| 网络不可达           | 502      | `AI_UPSTREAM_ERROR`   | true        |
| 接口不存在           | 404      | `NOT_FOUND`           | false       |

所有错误只返回状态码与简短文案，不回显上游响应体，不记录或返回密钥。

## 4. 配置与部署

服务端环境变量（**只在服务端/托管平台 Secret 中配置，不进公开仓库**）：

| 变量                 | 必填 | 说明                                                                 |
| -------------------- | ---- | -------------------------------------------------------------------- |
| `AI_BASE_URL`        | 是   | OpenAI 兼容 API 根地址，例如 `https://<provider>/v1`，不要带末尾斜杠 |
| `AI_API_KEY`         | 是   | 模型服务密钥，服务端专有                                             |
| `AI_MODEL`           | 是   | 实际模型 ID，需与服务商控制台一致                                    |
| `AI_TIMEOUT_MS`      | 否   | 单次上游调用超时，默认 20000                                         |
| `AI_ALLOWED_ORIGINS` | 否   | 允许的前端 Origin，逗号分隔；`*` 表示任意。留空则不加 CORS 头        |
| `PORT`               | 否   | 监听端口，默认 3000                                                  |

本地启动：

```bash
AI_BASE_URL=https://<provider>/v1 AI_API_KEY=<secret> AI_MODEL=<model-id> \
AI_ALLOWED_ORIGINS=https://<your-pages-domain> PORT=3000 \
node server/index.js
```

部署方式：把 `server/index.js` 作为独立 Node 24 服务部署到任意可设环境变量的 Node 主机/容器/Serverless（进程长期运行即可）。GitHub Pages 仍只托管静态前端；前端需配置后端地址后调用上述三个接口（该项属 C 的 `aiClient.js`，本轮未改）。若前端与后端不同源，必须把 Pages 域名写入 `AI_ALLOWED_ORIGINS`，否则浏览器预检不会通过。

密钥检查：仓库中只有变量名，没有值；`git grep -i 'AI_API_KEY'` 只会命中服务端读取逻辑、测试注入与本文档。部署平台的 Secret 页面承担真正的密钥保管。

## 5. 验证结果与未完成项

命令与完整输出见 `handoff/D/evidence/ai-backend/`（锁定 Node 24.13.0 / npm 11.6.2）：

| 命令                                                                                       | 退出码 | 结果                                                                                                                                                   |
| ------------------------------------------------------------------------------------------ | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `node node_modules/vitest/vitest.mjs run tests/d/ai-server.test.js tests/d/server.test.js` | 0      | 10/10 通过（新增 8 项 + 原 2 项）                                                                                                                      |
| `node node_modules/vitest/vitest.mjs run tests/d`                                          | 0      | 106 通过 / 6 跳过                                                                                                                                      |
| `node node_modules/vitest/vitest.mjs run`（全量）                                          | 1      | 155 通过 / 3 失败 / 6 跳过（164 项）；3 项均为 A 所有权的 `tests/a/bootstrap.test.js` 2 项、`tests/a/router.test.js` 1 项旧 G0 断言，D 未改 `tests/a/` |
| `npm run lint`                                                                             | 0      | 通过                                                                                                                                                   |
| `npm run check:contracts`                                                                  | 0      | 通过                                                                                                                                                   |
| `npm run build`                                                                            | 0      | 通过                                                                                                                                                   |
| `git diff --check`                                                                         | 0      | 无空白错误                                                                                                                                             |

新增回归覆盖：能力开关随配置变化、真实 fetch 调用地址/密钥头/提示词、**未选择代码时不发送代码**、选择后发送代码、坏参数拦截、严格 JSON 出题与 AI 标记、非法出题参数、超时与 429、CORS 白名单与超大请求体、响应不含密钥。

**未完成（不伪造）**：

1. 本轮没有真实模型账号/密钥，也没有成功开通 WorkBuddy 云服务，因此**没有执行真实 AI 问答与出题调用**；任务图中的「实际测试两处问答入口和训练出题」尚未达成，不能记为完成。
2. 前端两处入口和训练页出图的真实联调需 C/B 接入后再做；本轮只保证后端契约可直接对接。
3. 若要完成真实测试，请任选：提供 OpenAI 兼容服务的地址/模型/密钥（仅放服务端 Secret），或在可信 UI 中确认开通 WorkBuddy 云服务后让我接入其免密钥 LLM。届时应补跑真实调用并在本文件追加结果。
