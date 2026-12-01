# C_开始复习强化训练与AI界面_完整任务书

资料CR-TEAM-1.1｜产品V3.1｜数据schema4｜公共接口CR-API-1.0。阶段：G1→G2（G0可准备）。本任务书包含从开工到G2交付的完整范围，不能只交静态页面。

## 1. 我负责什么

你负责“开始复习”和“强化训练”两菜单，以及题目/复习的悬浮AI对话和出题界面。你写会话、调度及日志纯命令；D保存并统计，B提供题目，A提供共享编辑器。

你负责的页面：**ReviewView、PracticeView；review/practice/ai组件和前端AI客户端**。菜单归属已经确定，不重新选题或另分菜单。

| 任务ID | 工作块 | 必须实现 | 边界 |
|---|---|---|---|
| C01 | 复习入口队列 | due/free/single三模式、可过滤课程；due非mastered且日期≤今天；free最多20，可用户主动选已掌握。 | 日期排序null最后、稳定ID；不把已掌握放到期队列。 |
| C02 | 重新作答 | 使用A深色SyntaxCodeEditor输入code，1–20000字；参考代码与笔记默认隐藏，非空才揭晓。 | 显示仅参考对照与自评，不执行代码，不以文字相同判对。 |
| C03 | 提交状态与调度 | forgot→weak/+1；uncertain→learning/+3；mastered→mastered/null；更新题与ReviewLog一次保存。 | 已掌握标签不追加说明；自由重评forgot可重新激活。 |
| C04 | 会话与重复提交 | 冻结ID队列；题被删除跳过，已提交结果保留；未提交退出确认；pending按钮锁和持久日志幂等。 | 失败保留代码/rating/同一sessionId；不先进入下一题再补保存。 |
| C05 | 训练查找 | 只按标签查找/按章节查找/AI出题。前两种使用同一D题库；标签OR、题名搜索AND、章归课明确。 | 没有本地/规则模式开关，没有选择题type/options/答案字母。 |
| C06 | 训练作答与自评 | 新attemptId，必填代码→揭晓reference→选needs_work/partial/understood→提交状态→结果。 | 只写PracticeLog，不改变任何Question日期/状态；已掌握不能被重新推送。 |
| C07 | 训练快照 | 提交完整Exercise快照、源题可空、标签/章节/课程快照；同attempt只一条，主动重练新attempt。 | isCorrect=null，不使用旧选择题日志计算正确率。 |
| C08 | AI浮钮和对话 | 详情/复习挂同一渐变公共AI组件；面板有题目卡、建议问题、消息、输入、发送/取消/重试/关闭；按questionId隔离。 | 不只弹一个说明框；未接入明确不可用，不写模板回复冒充AI。 |
| C09 | AI出题前端 | 1–3题、1–3标签、语言难度、same/advanced方向；发送告知/代码默认不传；结构校验和取消超时/限流提示。 | 生成题必须编程题且sourceType=ai/verified=false；选择题响应拒绝。 |
| C10 | 前端AI客户端 | getCapabilities/chat/generate准确导出，AbortSignal，400/401/429/503/504映射Result；历史/输入长度限制。 | 前端不保管供应商密钥、不发任意上游URL，不负责D服务端provider实现。 |
| C11 | 导入和跨页 | watch workspace.importEpoch，恢复后清复习/训练/AI临时会话；切页面不串题；来源ID失效友好提示。 | 不循环import D页面或B view；不以强制刷新替代状态处理。 |
| C12 | 命令与测试 | reviewCommands/practiceCommands、reviewRules/practiceRules、会话stores；日期/幂等/纯编程题/未配置AI测试。 | 不写存储、不自己新建统计或题库文件结构；3道编程题与交付证据。 |

## 2. 从哪里开始，做到什么程度才停止

1. 先读D execute/Handler与B字段；完成schedule/buildQueue纯函数和边界测试
2. 完成复习门面与review.submit处理器，先联合D真实保存再做结果页
3. 接D本地Exercise实现训练三个入口与编程自评，严禁延用原型旧选择题
4. 实现AI面板和aiClient未配置/错误链路；D服务端ready后再真实接通
5. G2检查跨页/导入/重复提交/已掌握等，AI不ready据实列P1未接通

G1阶段必须完成上述全部本角色P0功能、真实共享数据接入、失败状态、自测和PR。不能把“只做了UI、数据以后再接”认定为完整交付。可条件性暂缓的只有PRD标明P1且依赖真实账号/部署条件的能力，必须有清楚状态和未接入回退。G2仍要修自己模块联调问题，不是合并后就不负责。

## 3. 输入资料与现有源码

先读同目录《AI输入文件清单.md》中的全部必读项；机器版AI_INPUT_FILES.json。原型只用于视觉和交互，正式模型按schema4。共有接口以执行补充契约/ports为准确边界，旧架构简写不能覆盖准确定义。

依赖：B创建的Question/目录Tag，D WorkspacePort和Exercise集合，A SyntaxCodeEditor、BaseDialog与Router；真实AI依赖D受限server，未配置回退必须独立可用。

真实仓库地址/Node补丁/基线SHA以环境表为准。未获得parallel-ready-v1时可读需求和写纯函数、tests fake，但不新建自己的Vue工程、不把临时数据作为生产保存。无真实AI密钥不影响本角色P0验收；默认不可用要真的正确处理。

## 4. 文件修改权限

正式代码仅改以下范围；根级/公共文件改动需要对应owner同意。每次提交前与FILE_OWNERSHIP核对；采用最长目录/精确路径匹配，不能因目录上层属于你就改明确override文件。

- `src/views/ReviewView.vue`
- `src/views/PracticeView.vue`
- `src/components/review/`
- `src/components/practice/`
- `src/components/ai/`
- `src/stores/review.js`
- `src/stores/practice.js`
- `src/stores/ai.js`
- `src/domain/commands/review.js`
- `src/domain/commands/practice.js`
- `src/domain/reviewRules.js`
- `src/domain/practiceRules.js`
- `src/domain/query/session.js`
- `src/services/aiClient.js`
- `src/data/exercises/member-c.json`
- `tests/c/`
- `handoff/C/`

你可新增本范围组件和测试，但不得改变公共导出名、路由名、数据字段或错误码来绕过依赖。发现需要改别人文件时，在handoff/C/接口请求.md写“真实路径、现有签名、缺少能力、建议变化、受影响消费者、临时不阻塞工作”，交owner处理；不要直接复制一份私有替身到生产目录。

## 5. 组件与UI接入

| 组件/页面块 | 必须遵守的接口 | 接入规则 |
|---|---|---|
| ReviewSetup/ReviewCard | ReviewStart、Question快照、answerCode/revealed；requestReveal/askAi | 答案隐藏、代码必填，不用伪造已运行状态 |
| ReviewStatusSelector | ReviewRating/null、disabled、pending；update:modelValue/submit | 仅没掌握/不熟练/已掌握，主按钮提交状态 |
| ReviewResult | 本轮实际ReviewLog摘要 | 日志成功才计完成，无null日期文案 |
| PracticeModeTabs/ExerciseFilters | tag/chapter/ai；ExerciseFilter | 仅3入口，标签OR与题名搜索AND，无选择题 |
| ExerciseAnswer/PracticeStatusSelector | Exercise、code/revealed/submitted、PracticeRating | 需加强/部分理解/理解；isCorrect始终null |
| AiFloatingButton/AiChatPanel/AiGenerateForm | 精确Props/Emits见架构与执行补充 | 渐变浮钮、向AI提问、上下文隔离；未连不假回复 |
| QuestionAiAssistant | questionId:string、enabled:boolean=true，无必需emits | C内部装配悬浮和聊天；B详情只放此包装组件，C不得修改B View |

所有按钮可操作、禁用有原因、成功失败反馈真实。无数据与无匹配分开。屏幕375/768/1440至少检查三档；桌面多列、手机单列/抽屉，代码只在编辑器内部滚动，不让整页横向溢出。表单错误定位、弹窗焦点限制与返回、图标按钮可访问名称要实现。页内文字使用冻结中文，不自行把“提交状态”改回评价或把已掌握附上说明。

## 6. 你需要提供的准确导出

| 实际源文件 | named export | 签名/约束 |
|---|---|---|
| `src/stores/review.js` | `useReviewStore` | ReviewPort |
| `src/stores/practice.js` | `usePracticeStore` | PracticePort |
| `src/stores/ai.js` | `useAiStore` | AiPort |
| `src/domain/commands/review.js` | `reviewCommands` | HandlerMap: review.submit |
| `src/domain/commands/practice.js` | `practiceCommands` | HandlerMap: practice.submit |
| `src/domain/reviewRules.js` | `schedule` | (rating:ReviewRating,today:Day)=>{mastery,nextReviewDate} |
| `src/domain/reviewRules.js` | `buildQueue` | (db:Database,start:ReviewStart,today:Day)=>Id[] |
| `src/domain/practiceRules.js` | `filterExercises` | (exercises:Exercise[],filter:ExerciseFilter)=>Exercise[] |
| `src/domain/query/session.js` | `parseReviewQuery` | (query,catalog)=>{start:ReviewStart,warnings:string[]} |
| `src/domain/query/session.js` | `parsePracticeQuery` | (query,catalog)=>{mode,tagId,chapterId,sourceQuestionId,warnings} |
| `src/services/aiClient.js` | `getCapabilities` | (signal?:AbortSignal)=>Promise<Result<{chat:boolean,generate:boolean}>> |
| `src/services/aiClient.js` | `chat` | (payload,signal:AbortSignal)=>Promise<Result<{requestId,answer}>> |
| `src/services/aiClient.js` | `generate` | (payload,signal:AbortSignal)=>Promise<Result<{requestId,exercises:Exercise[]}>> |

Store动作准确方法在ports.d.ts中逐项列出，不能按此表的概述自行省参数。Result通过ok分支判别；写入action返回Promise<Result<CommitReceipt<T>>>，页面await成功后再关闭/前进。getter返回只读数据，不把筛选列表存成另一套数据库。

B/C处理器修改的是D提供的draft，返回Result<{data,changedIds}>；D才负责revision和存储。commandId是一次用户意图的键，重试复用；review唯一sessionId+questionId，practice唯一attemptId。跨模块的调用函数，不接收Vue实例或DOM引用。

## 7. 数据和异常清单

- 零到期不启动空循环；删除排队题安全跳过
- 月末/闰日/年末按本地日历加天，不加24小时毫秒
- 重复状态点击/失败重试/改变rating后重试负载冲突
- AI取消与晚到响应隔离；切题后旧AI响应不能写到新题会话
- 导入后活动题目可能不存在，会话清空；无代码不能提交

还必须覆盖：空库/筛选无匹配/首次加载/持久化失败/未知ID/重复提交/取消/导入后会话重置。代码内容当文本，不能运行，不把高亮HTML当原代码。涉及时间的函数用注入today/now，别在tests里用今天碰巧相同的日期。涉及日志显示时使用历史快照，不能改题后把历史也悄悄改掉。

## 8. 阶段与交接

| 阶段 | 本人工作 | 交给谁/通过标准 |
|---|---|---|
| G0 | 读全部契约，准备本模块纯函数与tests；读取共享parallel-ready源码，不等待D实际数据实现 | 有真实基线SHA，其他人能按锁文件安装构建；不是截图交差 |
| G1 | 一次性完成本角色全部P0页面、业务、错误路径和测试；按小PR持续提交 | 本人验收表逐项实际填写；下游能调用准确接口；无生产fake |
| G2 | main全链路实测，修自己的缺陷，复测受影响邻接模块 | 核心录入→复习→训练→分析→恢复在真实Pinia/localStorage成立 |
| P1 | 仅在P0稳定后做契约内增强，有条件依赖不满足则明确关闭 | 不为展示虚构模型/执行/审核，不能影响本地三命令 |

无需每阶段重新制定需求。每个AI可在当前阶段一口气做完本人范围；只在真实权限/环境/公共依赖缺失时报告阻塞。不要任意停在“我可以继续”的半成品状态，也不能跨G0依赖私自另建项目。

## 9. 验收用例（初始全部未执行）

| 编号 | 实际操作 | 预期 | 初始状态 |
|---|---|---|---|
| C-T01 | fixture时钟2026-12-02进入due | 先q-stack-01后q-binary-01，已掌握排除 | 未执行 |
| C-T02 | 空代码揭晓/提交，再输入代码揭晓 | 空阻止；参考和笔记此前不可见，已有输入不丢 | 未执行 |
| C-T03 | 三状态分别提交，跨年/闰日 | +1/+3/null；题与日志一起成功；标签已掌握无附加解释 | 未执行 |
| C-T04 | 已掌握手动single评forgot | 允许用户主动进入并恢复次日计划 | 未执行 |
| C-T05 | 双击/写入失败/同日志不同负载/退出 | 只一条；失败留本题；冲突拒绝；未提交不记数 | 未执行 |
| C-T06 | 训练标签OR、章节、无匹配、三个模式 | 编程题集合筛选正确，无选择选项或规则生成 | 未执行 |
| C-T07 | 一次编程训练代码→揭晓→自评并重试 | 一attempt一日志，isCorrect=null，源题完全不变 | 未执行 |
| C-T08 | 导入备份或源题被删后切回 | 会话重置或可恢复提示，不引用悬空实体 | 未执行 |
| C-T09 | 每题AI浮钮、向AI提问、切换题目 | 渐变面板可输入，历史上下文不串题，关闭焦点回原按钮 | 未执行 |
| C-T10 | 无后端、429、超时、取消、晚到响应 | 明确不可用/错误，保留输入，无假回复和源数据修改 | 未执行 |
| C-T11 | AI返回选择题/未知标签/缺参考代码 | 拒绝为AI_INVALID_RESPONSE，不拿本地题冒充 | 未执行 |
| C-T12 | 375px、中文输入法Enter、代码长行与键盘 | 无整页横滚；组合输入不误发；可退出编辑焦点 | 未执行 |

固定fixture及时钟见team/07；它们是测试材料，不是实际学习记录。每个实际结果记录环境、commit、操作、预期、实际、证据路径和缺陷。用jsdom/mock验证的逻辑不能称手机浏览器实测；没运行就写未执行和原因，不在表格默认填通过。

## 10. 交付方式与文件

- 代码只提交本角色分支`feature/c-review-practice`并开PR到main；G0不需另建工程分支。不交另一份永久完整工程ZIP代替PR。
- 提交本人View/组件/Store/纯函数/服务/tests以及3道原创或许可清楚的编程题JSON；题库引用公共course/chapter/tag ID。交叉审核partner见全组计划，审核前verified=false。
- `handoff/C/交付说明.md`：基线SHA、本人提交SHA/分支/PR、范围、实际功能、接口实现、文件列表、实际命令/退出码、已知问题、未实现P1、接入步骤。
- `handoff/C/验收记录.csv`：本任务每个用例均列出真实结果和证据；截图/日志放`handoff/C/evidence/`，去除个人题目/密钥；体积大可只提交脱敏必要证据，不伪造。
- `handoff/C/接口请求.md`：没有变更也写“无”，存在就给准确签名/owner/版本；不靠群里一句话替代契约更新。
- 运行 `npm run lint`、`npm run format:check`、相关tests、`npm run check:contracts`、`npm run build`；按G2再验证课程要求npm install/dev/build。实际日志不包含env密钥。依赖/网络无法运行的命令标阻塞，不自报通过。

## 11. 给AI的方式

打开整个仓库根，把同目录《给AI的完整指令.md》整段粘贴。它会要求AI先读你的完整任务、公共契约和当前代码，然后完成当前阶段全部授权范围。不需要让组员再口头解释一个按钮该做什么。

如果AI输出的设计与原型不同，或返回字段不同，先对照任务/ports/fixture处理，不以“AI觉得更合理”覆盖冻结需求。单次生成的源码仍必须由本人运行、理解和验收，课程会检查个人贡献。
