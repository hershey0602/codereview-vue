# B_错题本详情与录入_完整任务书

资料CR-TEAM-1.1｜产品V3.1｜数据schema4｜公共接口CR-API-1.0。阶段：G1→G2（G0可准备）。本任务书包含从开工到G2交付的完整范围，不能只交静态页面。

## 1. 我负责什么

你负责“我的错题本”菜单内完整流程：列表、详情、新建/编辑、课程章节标签、文字识别与CRUD命令。截图组件和代码编辑器由A提供，你把它们接到统一QuestionDraft；真正存储由D负责。

你负责的页面：**NotebookView、QuestionDetailView、QuestionEditorView；目录和删除弹窗**。菜单归属已经确定，不重新选题或另分菜单。

| 任务ID | 工作块 | 必须实现 | 边界 |
|---|---|---|---|
| B01 | 列表与搜索 | 课程章节树、全部/收藏、标题/题面/笔记/标签/目录搜索；章节/标签/状态与排序，空库/无匹配分开。 | 仅使用tagIds；标签OR其余AND，null日期最后。 |
| B02 | 目录与标签 | 课程创建/重命名/空课删除；章节创建/重命名/空章删除；标签创建/重命名/引用时禁止删除；大小写去重。 | 非空删除要解释，不暗中级联删题；存在同名标签复用ID。 |
| B03 | 独立录入页 | /notebook/new及/:id/edit共用QuestionEditorView；title/chapterId必填、文字或截图至少其一，标签0–10。 | 不得再用题目编辑弹窗；保存成功返回列表保留来源filter。 |
| B04 | 题面自动分段 | 原始placeholder仅“支持整段粘贴自动识别”；支持中英/括号/编号/CRLF样例标题；原文和人工修正都保留。 | 标题编号不能吞下一行数字；不对图片做OCR；手改后重解析确认。 |
| B05 | 深色代码与单笔记 | 接A公共SyntaxCodeEditor，分别绑定wrongCode/referenceCode；复盘仅note≤10000字。 | 没有errorType/summary/source独立可写字段，不能存高亮HTML。 |
| B06 | 截图接入与草稿 | 接A ImageCapture，父组件调readAndCompose/composeExisting，用任务token和AbortSignal更新draft。 | 草稿不是db；图片失败不清已有截图；渲染数据用合法base64。 |
| B07 | 保存与编辑 | create/update动作通过workspace.execute及本人命令；校验失败定位字段，成功再跳；编辑保留mastery/日期与createdAt。 | 不能自动重置复习；双击/重试复用commandId；配额失败草稿不丢。 |
| B08 | 详情与删除 | 完整题面/样例/拼图/代码/单笔记/日志；收藏、复习/训练、编辑/删除；接入C QuestionAiAssistant。删除复习日志且断开训练源关联。 | B只装配AI包装组件，不另造聊天数据；不删训练快照。 |
| B09 | 跨页传参 | 复习single带questionId；训练tag首标签或chapter回退、带sourceQuestionId；筛选序列化/解析白名单。 | 不在URL放代码/图片/笔记，不接受外部returnTo。 |
| B10 | CRUD纯处理器 | 具名notebookCommands实现4个notebook命令及3个directory命令；只改D传入草案，准确Result/data/changedIds。 | 不写localStorage，不import workspace到纯命令，不绕过D事务。 |
| B11 | 可用性与交付 | dirty离开/取消/浏览器刷新提示，错误焦点，手机布局；测试与3道编程题，提供调用与文件清单。 | 不改A Router/依赖公共样式来迁就私人字段；缺接口报精确owner。 |

## 2. 从哪里开始，做到什么程度才停止

1. 从parallel-ready-v1读取notebook和D execute的准确占位接口，先实现纯处理器/表单/测试；与D并行，不等其真实保存全部完成
2. 完成目录和列表，再接独立编辑页；用fixture确保字段和关联一致
3. 接A编辑器与截图组件，不为等待接口另写生产私有替代
4. 完成详情/收藏/删除及跨页参数，与C验证同一questionId可复习
5. 补齐移动端/dirty/导入后会话变化/失败反馈，提交小PR与交付表

G1阶段必须完成上述全部本角色P0功能、真实共享数据接入、失败状态、自测和PR。不能把“只做了UI、数据以后再接”认定为完整交付。可条件性暂缓的只有PRD标明P1且依赖真实账号/部署条件的能力，必须有清楚状态和未接入回退。G2仍要修自己模块联调问题，不是合并后就不负责。

## 3. 输入资料与现有源码

先读同目录《AI输入文件清单.md》中的全部必读项；机器版AI_INPUT_FILES.json。原型只用于视觉和交互，正式模型按schema4。共有接口以执行补充契约/ports为准确边界，旧架构简写不能覆盖准确定义。

依赖：A的SyntaxCodeEditor/ImageCapture/BaseDialog与路由、D的WorkspacePort/校验/持久化；C复习训练的具名路由。

真实仓库地址/Node补丁/基线SHA以环境表为准。未获得parallel-ready-v1时可读需求和写纯函数、tests fake，但不新建自己的Vue工程、不把临时数据作为生产保存。无真实AI密钥不影响本角色P0验收；默认不可用要真的正确处理。

## 4. 文件修改权限

正式代码仅改以下范围；根级/公共文件改动需要对应owner同意。每次提交前与FILE_OWNERSHIP核对；采用最长目录/精确路径匹配，不能因目录上层属于你就改明确override文件。

- `src/views/NotebookView.vue`
- `src/views/QuestionDetailView.vue`
- `src/views/QuestionEditorView.vue`
- `src/components/notebook/`
- `src/components/editor/`
- `src/components/detail/`
- `src/stores/notebook.js`
- `src/domain/commands/notebook.js`
- `src/domain/statementParser.js`
- `src/domain/query/notebook.js`
- `src/data/exercises/member-b.json`
- `tests/b/`
- `handoff/B/`
注意：components/editor/ImageCapture.vue虽然位于editor目录，唯一owner为A，B只调用。

你可新增本范围组件和测试，但不得改变公共导出名、路由名、数据字段或错误码来绕过依赖。发现需要改别人文件时，在handoff/B/接口请求.md写“真实路径、现有签名、缺少能力、建议变化、受影响消费者、临时不阻塞工作”，交owner处理；不要直接复制一份私有替身到生产目录。

## 5. 组件与UI接入

| 组件/页面块 | 必须遵守的接口 | 接入规则 |
|---|---|---|
| QuestionFilters | modelValue:NotebookFilter、catalog；emit update:modelValue/reset/createTag | 标签多选OR，其余维度AND；URL与UI一致 |
| QuestionRow | question与显示名称；open/edit/requestDelete/setFavorite | 收藏/编辑阻止行点击，链接支持键盘 |
| QuestionForm | QuestionDraft/catalog/errors/saving；update:modelValue/submit/cancel/createChapter/createTag | 只维护草稿，不直接双向绑定db实体 |
| StatementPaste/SampleFields | rawStatement与样例对象；requestParse/update:modelValue | 原文保留；修改后覆盖解析字段需确认 |
| TagMultiSelect/ChapterCreateDialog | tagIds/options/max、courseId/name；创建意图 | 成功回填当前草稿，不新开另一个录入流程 |
| StatementContent/CodeCompare/ReviewTimeline | 显示字段或日志；copy/update:mode | 笔记一个区、代码黑底；无效ID能返回 |

所有按钮可操作、禁用有原因、成功失败反馈真实。无数据与无匹配分开。屏幕375/768/1440至少检查三档；桌面多列、手机单列/抽屉，代码只在编辑器内部滚动，不让整页横向溢出。表单错误定位、弹窗焦点限制与返回、图标按钮可访问名称要实现。页内文字使用冻结中文，不自行把“提交状态”改回评价或把已掌握附上说明。

## 6. 你需要提供的准确导出

| 实际源文件 | named export | 签名/约束 |
|---|---|---|
| `src/stores/notebook.js` | `useNotebookStore` | NotebookPort |
| `src/domain/commands/notebook.js` | `notebookCommands` | HandlerMap: notebook.* plus directory.* |
| `src/domain/statementParser.js` | `parseStatement` | ServicesPort.parseStatement |
| `src/domain/query/notebook.js` | `parseNotebookQuery` | (query,catalog)=>{filter:NotebookFilter,warnings:string[]} |
| `src/domain/query/notebook.js` | `serializeNotebookFilter` | (filter:NotebookFilter)=>Record<string,string> |

Store动作准确方法在ports.d.ts中逐项列出，不能按此表的概述自行省参数。Result通过ok分支判别；写入action返回Promise<Result<CommitReceipt<T>>>，页面await成功后再关闭/前进。getter返回只读数据，不把筛选列表存成另一套数据库。

B/C处理器修改的是D提供的draft，返回Result<{data,changedIds}>；D才负责revision和存储。commandId是一次用户意图的键，重试复用；review唯一sessionId+questionId，practice唯一attemptId。跨模块的调用函数，不接收Vue实例或DOM引用。

## 7. 数据和异常清单

- 不写笔记、只传截图、新题无标签均合法
- 带空格同名章节、重名标签、失效chapterId、非法URL返回
- 编辑已掌握题保持date=null；普通编辑不能重新激活
- 标题100字码点与代码20k/笔记10k等边界
- 取消/保存失败/重解析确认均保留原草稿，异步图片不串题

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
| B-T01 | 新建文字题，笔记空、标签空，保存刷新 | 成功回列表，weak/明天，字段与ID稳定 | 未执行 |
| B-T02 | 只截图无正文/名称空/章节无效 | 前者合法；后两者阻止且保留其他输入 | 未执行 |
| B-T03 | 输入样例换行5 8、输出样例换行13；英文/编号/括号 | 样例首行数字完整，原文未丢，区块可手工修正 | 未执行 |
| B-T04 | 手工修改样例后重新识别、取消覆盖 | 取消保留手改，确认才覆盖 | 未执行 |
| B-T05 | 表单中新建章节/标签，再查看已粘贴内容 | 草稿不丢，新增项选中；最多10标签、同名复用 | 未执行 |
| B-T06 | 搜索+2标签+状态+排序，刷新URL | 标签OR与其余AND，空筛选可清除，null末尾 | 未执行 |
| B-T07 | 编辑mastered题后保存，或给它换章节 | mastery和null日期保留，当前地图计数更新 | 未执行 |
| B-T08 | 删除有题章节/有引用标签，再删错题 | 引用删除被挡；错题确认后删ReviewLog、训练断关联保留 | 未执行 |
| B-T09 | 双击保存、配额失败重试、离开dirty | 不重复建题；失败不清草稿；取消离开可继续编辑 | 未执行 |
| B-T10 | 详情进入复习/训练/编辑及无效ID | 具名路由ID正确；无效有返回入口 | 未执行 |
| B-T11 | 黑底编辑器输入、复制/手机代码滚动、只一个笔记区 | 使用公共组件且保存原代码字符串，无分裂的错因/总结/来源字段 | 未执行 |
| B-T12 | 查看生产数据写入路径 | 只由D execute持久化，本模块无第二localStorage | 未执行 |

固定fixture及时钟见team/07；它们是测试材料，不是实际学习记录。每个实际结果记录环境、commit、操作、预期、实际、证据路径和缺陷。用jsdom/mock验证的逻辑不能称手机浏览器实测；没运行就写未执行和原因，不在表格默认填通过。

## 10. 交付方式与文件

- 代码只提交本角色分支`feature/b-notebook`并开PR到main；G0不需另建工程分支。不交另一份永久完整工程ZIP代替PR。
- 提交本人View/组件/Store/纯函数/服务/tests以及3道原创或许可清楚的编程题JSON；题库引用公共course/chapter/tag ID。交叉审核partner见全组计划，审核前verified=false。
- `handoff/B/交付说明.md`：基线SHA、本人提交SHA/分支/PR、范围、实际功能、接口实现、文件列表、实际命令/退出码、已知问题、未实现P1、接入步骤。
- `handoff/B/验收记录.csv`：本任务每个用例均列出真实结果和证据；截图/日志放`handoff/B/evidence/`，去除个人题目/密钥；体积大可只提交脱敏必要证据，不伪造。
- `handoff/B/接口请求.md`：没有变更也写“无”，存在就给准确签名/owner/版本；不靠群里一句话替代契约更新。
- 运行 `npm run lint`、`npm run format:check`、相关tests、`npm run check:contracts`、`npm run build`；按G2再验证课程要求npm install/dev/build。实际日志不包含env密钥。依赖/网络无法运行的命令标阻塞，不自报通过。

## 11. 给AI的方式

打开整个仓库根，把同目录《给AI的完整指令.md》整段粘贴。它会要求AI先读你的完整任务、公共契约和当前代码，然后完成当前阶段全部授权范围。不需要让组员再口头解释一个按钮该做什么。

如果AI输出的设计与原型不同，或返回字段不同，先对照任务/ports/fixture处理，不以“AI觉得更合理”覆盖冻结需求。单次生成的源码仍必须由本人运行、理解和验收，课程会检查个人贡献。
