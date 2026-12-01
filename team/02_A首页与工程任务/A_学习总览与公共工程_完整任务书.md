# A_学习总览与公共工程_完整任务书

资料CR-TEAM-1.1｜产品V3.1｜数据schema4｜公共接口CR-API-1.0。阶段：G0→G1→G2。本任务书包含从开工到G2交付的完整范围，不能只交静态页面。

## 1. 我负责什么

你负责学习总览，以及全组共用的工程、导航、UI、深色代码编辑器、图片拼接和备份界面。你负责把别人的模块接入同一应用，不代写B/C/D的业务。

你负责的页面：**学习总览、AppLayout、NotFound、备份弹窗、公共组件**。菜单归属已经确定，不重新选题或另分菜单。

| 任务ID | 工作块 | 必须实现 | 边界 |
|---|---|---|---|
| A01 | 工程与环境 | 根目录Vue3 JS Composition API、Vite、Router、Pinia；ESLint/Prettier/Vitest；真实锁文件、.nvmrc；无AI时npm三命令成功。 | 不擅自复制原型大脚本到App.vue；不建立四个子工程。 |
| A02 | G0公共壳 | 按G0手册建立8个View具名路由/准确export/占位门面；发布parallel-ready-v1；公共工程验收后发布parallel-ready-v1，全员同时进入G1。 | 占位明确未实现，不能返回假ok；临时创建权在bootstrap标签后结束。 |
| A03 | 导航与布局 | 固定5菜单、面包屑、页面标题、404、手机抽屉；新建路由先于动态ID；无效query反馈。 | 路由只装配；B/C/D各自query解析不抢改同一文件。 |
| A04 | 总览知识地图 | 所有课程章节/标签与引用题数；搜索章节名/课程名、标签名、题名分组；点目录或标签带ID到列表。 | 不以名称冒充tagId，不隐藏0题新标签。 |
| A05 | 总览真实指标 | 用D calculateMetrics读取错题总数、今日/逾期、训练自评比例；用C规则构造待复习；近7天复习日志和近期题、弱标签建议。 | 不自己写第二套统计，不称自评为程序正确率。 |
| A06 | 深色代码编辑器 | JS/Python/Java/C++词法着色，other纯文本；同步滚动、Tab、光标、选区、输入法；readonly展示；20k上限。 | 着色escape用户代码，不eval；CSS不让textarea和高亮层字体错位。 |
| A07 | 截图与拼接 | File/剪贴板/拖拽，顺序、上/下移、移除、等比统一宽度纵拼、压缩与限额、AbortSignal与旧任务取消。 | 不是OCR，不做未经说明的重叠去除；失败原图列表保留。 |
| A08 | 备份界面和导出 | 用D预览服务展示计数/版本/警告，确认覆盖；exportDb生成JSON Blob；错误留窗口；成功统一提示。 | 不绕过预览直接改db，个人备份不能上传到GitHub。 |
| A09 | 公共视觉与适配 | 唯一token/按钮/卡片/输入/焦点；375/768/1440检查；代码区内部横滚；底部保存栏不挡内容。 | 不私自换风格或重新分模块；B/C有新增公共需求先提接口请求。 |
| A10 | 集成和工程交付 | 持续PR/CI与冲突审查，G2在main走完整链路，记录真实SHA/命令/错误；服务器部署仅有权限时执行。 | 不替所有人写业务或伪造通过记录；本轮不写视频/课程报告/最终README。 |

## 2. 从哪里开始，做到什么程度才停止

1. G0先建工程与所有准确占位导出，D/B复核后交公共SHA
2. G1与B/C/D同时完成自己的公共编辑器和媒体组件，不碰D实现
3. G1完成首页与备份UI，对D实际数据联调；D统计稳定后移除所有生产替身
4. 从B表单消费方验证SyntaxCodeEditor/ImageCapture；从C代码作答区验证复用
5. G2联合收口main，保护其他成员所有权；未实测手机或剪贴板写未执行

G1阶段必须完成上述全部本角色P0功能、真实共享数据接入、失败状态、自测和PR。不能把“只做了UI、数据以后再接”认定为完整交付。可条件性暂缓的只有PRD标明P1且依赖真实账号/部署条件的能力，必须有清楚状态和未接入回退。G2仍要修自己模块联调问题，不是合并后就不负责。

## 3. 输入资料与现有源码

先读同目录《AI输入文件清单.md》中的全部必读项；机器版AI_INPUT_FILES.json。原型只用于视觉和交互，正式模型按schema4。共有接口以执行补充契约/ports为准确边界，旧架构简写不能覆盖准确定义。

依赖：D的WorkspacePort/统计/importService，B的NotebookPort，C的ReviewPort；缺依赖时只用tests fake，不在首页保留假统计。

真实仓库地址/Node补丁/基线SHA以环境表为准。未获得parallel-ready-v1时先获得公共工程，随后G1并行；D数据未完成时也可开发页面/纯函数，不能假称真保存已接通。无真实AI密钥不影响本角色P0验收；默认不可用要真的正确处理。

## 4. 文件修改权限

正式代码仅改以下范围；根级/公共文件改动需要对应owner同意。每次提交前与FILE_OWNERSHIP核对；采用最长目录/精确路径匹配，不能因目录上层属于你就改明确override文件。

- `package.json`
- `package-lock.json`
- `index.html`
- `vite.config.js`
- `eslint.config.js`
- `.prettierrc.json`
- `.nvmrc`
- `.npmrc`
- `.gitignore`
- `.gitattributes`
- `.github/`
- `scripts/`
- `src/main.js`
- `src/App.vue`
- `src/router/`
- `src/layouts/`
- `src/assets/`
- `src/components/common/`
- `src/components/layout/`
- `src/components/dashboard/`
- `src/components/backup/`
- `src/views/DashboardView.vue`
- `src/views/NotFoundView.vue`
- `src/stores/ui.js`
- `src/media/`
- `src/domain/syntaxHighlighter.js`
- `src/services/backup.js`
- `src/composables/`
- `src/data/exercises/member-a.json`
- `tests/a/`
- `handoff/A/`
- `src/components/editor/ImageCapture.vue`（A专属覆盖）

你可新增本范围组件和测试，但不得改变公共导出名、路由名、数据字段或错误码来绕过依赖。发现需要改别人文件时，在handoff/A/接口请求.md写“真实路径、现有签名、缺少能力、建议变化、受影响消费者、临时不阻塞工作”，交owner处理；不要直接复制一份私有替身到生产目录。

## 5. 组件与UI接入

| 组件/页面块 | 必须遵守的接口 | 接入规则 |
|---|---|---|
| AppSidebar/AppTopbar | 当前route及due数量；手机导航开关 | 导航采用RouterLink，5项与PRD一致，不用window.location硬跳 |
| BaseButton/BaseDialog/ToastHost | Props/Emits见架构；focus/disabled/loading | 公共组件无业务store写入，不能因样式更改别人的表单行为 |
| SyntaxCodeEditor | modelValue、language、readonly、maxLength、label、placeholder；emit update:modelValue/blur | 黑底实时着色；原文是真源，不能emit高亮HTML |
| ImageCapture | images/mergedImage/busy/error；emit addFiles/move/remove | B接管草稿，A只负责媒体选择与展示，不自己保存Question |
| KnowledgeMap | 目录/计数/查询/结果；selectChapter/selectTag/openQuestion | 三组搜索结果、包含0题新标签；query不相互覆盖 |
| BackupDialog/ImportPreview | modelValue/busy/preview/error；export/selectFile/confirmReplace | A只文件IO和确认UI；D解析迁移与原子替换 |

所有按钮可操作、禁用有原因、成功失败反馈真实。无数据与无匹配分开。屏幕375/768/1440至少检查三档；桌面多列、手机单列/抽屉，代码只在编辑器内部滚动，不让整页横向溢出。表单错误定位、弹窗焦点限制与返回、图标按钮可访问名称要实现。页内文字使用冻结中文，不自行把“提交状态”改回评价或把已掌握附上说明。

## 6. 你需要提供的准确导出

| 实际源文件 | named export | 签名/约束 |
|---|---|---|
| `src/stores/ui.js` | `useUiStore` | notify/openDialog/closeDialog (void) |
| `src/domain/syntaxHighlighter.js` | `highlightCode` | ServicesPort.highlightCode |
| `src/media/imageComposer.js` | `readAndCompose` | ServicesPort.readAndCompose |
| `src/media/imageComposer.js` | `composeExisting` | ServicesPort.composeExisting |
| `src/services/backup.js` | `exportDb` | ServicesPort.exportDb |
| `src/services/backup.js` | `prepareImport` | proxy D createImportPreview |

Store动作准确方法在ports.d.ts中逐项列出，不能按此表的概述自行省参数。Result通过ok分支判别；写入action返回Promise<Result<CommitReceipt<T>>>，页面await成功后再关闭/前进。getter返回只读数据，不把筛选列表存成另一套数据库。

B/C处理器修改的是D提供的draft，返回Result<{data,changedIds}>；D才负责revision和存储。commandId是一次用户意图的键，重试复用；review唯一sessionId+questionId，practice唯一attemptId。跨模块的调用函数，不接收Vue实例或DOM引用。

## 7. 数据和异常清单

- 首页无记录、无到期、无训练分母均可恢复
- 目录搜索大小写、长名换行、标签0计数
- 高亮中字符串含<script>不执行，复制与保存不丢字符
- 图片坏格式/8张/24k高/配额/异步竞态均保留旧草稿
- 备份预览后revision变化必须重新预览，不能覆盖别人新改动

还必须覆盖：空库/筛选无匹配/首次加载/持久化失败/未知ID/重复提交/取消/导入后会话重置。代码内容当文本，不能运行，不把高亮HTML当原代码。涉及时间的函数用注入today/now，别在tests里用今天碰巧相同的日期。涉及日志显示时使用历史快照，不能改题后把历史也悄悄改掉。

## 8. 阶段与交接

| 阶段 | 本人工作 | 交给谁/通过标准 |
|---|---|---|
| G0 | 一次建好公共工程与准确接口占位，交parallel-ready；D无需提前完成业务 | 有真实基线SHA，其他人能按锁文件安装构建；不是截图交差 |
| G1 | 一次性完成本角色全部P0页面、业务、错误路径和测试；按小PR持续提交 | 本人验收表逐项实际填写；下游能调用准确接口；无生产fake |
| G2 | main全链路实测，修自己的缺陷，复测受影响邻接模块 | 核心录入→复习→训练→分析→恢复在真实Pinia/localStorage成立 |
| P1 | 仅在P0稳定后做契约内增强，有条件依赖不满足则明确关闭 | 不为展示虚构模型/执行/审核，不能影响本地三命令 |

无需每阶段重新制定需求。每个AI可在当前阶段一口气做完本人范围；只在真实权限/环境/公共依赖缺失时报告阻塞。不要任意停在“我可以继续”的半成品状态，也不能跨G0依赖私自另建项目。

## 9. 验收用例（初始全部未执行）

| 编号 | 实际操作 | 预期 | 初始状态 |
|---|---|---|---|
| A-T01 | 新机器按锁文件npm ci，运行dev/build | 可启动构建；本地命令和Node/npm/commit有真实日志 | 未执行 |
| A-T02 | 进入5菜单、新建/详情/编辑、无效ID、刷新hash路由 | 路由正确，404可返回，无空白或把new当questionId | 未执行 |
| A-T03 | 在固定fixture时钟打开首页 | 总题3、今日1、逾期1、训练自评2/3=66.7%；已掌握不入队列 | 未执行 |
| A-T04 | 新建0题标签及章节，首页搜索并点击 | 显示计数0且可搜索，跳列表传正确ID | 未执行 |
| A-T05 | 分别输入JS/Python/Java/C++和HTML字符串 | 黑底着色、光标选区可见、字符不变、无执行 | 未执行 |
| A-T06 | 超长代码/长行/换语言/输入法/Tab/复制 | 上限可解释，不丢缩进；高亮层与输入同步滚动 | 未执行 |
| A-T07 | 依次加2图、排序、移除、坏图、超限、快速重排 | 最终拼图正确，旧异步任务不覆盖新排序，失败原列表保留 | 未执行 |
| A-T08 | 导出→预览→确认恢复，预览后另改数据再恢复 | 正常回读一致；revision冲突拒绝；未确认不写库 | 未执行 |
| A-T09 | 375/768/1440、键盘开关弹窗/菜单 | 无整页横滚，焦点限制及返回正确，触控可达 | 未执行 |
| A-T10 | 查看最终生产调用和main全链路 | 首页没有固定演示统计/二次存储；真实Vue组件可解释 | 未执行 |

固定fixture及时钟见team/07；它们是测试材料，不是实际学习记录。每个实际结果记录环境、commit、操作、预期、实际、证据路径和缺陷。用jsdom/mock验证的逻辑不能称手机浏览器实测；没运行就写未执行和原因，不在表格默认填通过。

## 10. 交付方式与文件

- 代码只提交本角色分支`feature/a-shell-dashboard`并开PR到main；G0A使用feature/shared-bootstrap。不交另一份永久完整工程ZIP代替PR。
- 提交本人View/组件/Store/纯函数/服务/tests以及3道原创或许可清楚的编程题JSON；题库引用公共course/chapter/tag ID。交叉审核partner见全组计划，审核前verified=false。
- `handoff/A/交付说明.md`：基线SHA、本人提交SHA/分支/PR、范围、实际功能、接口实现、文件列表、实际命令/退出码、已知问题、未实现P1、接入步骤。
- `handoff/A/验收记录.csv`：本任务每个用例均列出真实结果和证据；截图/日志放`handoff/A/evidence/`，去除个人题目/密钥；体积大可只提交脱敏必要证据，不伪造。
- `handoff/A/接口请求.md`：没有变更也写“无”，存在就给准确签名/owner/版本；不靠群里一句话替代契约更新。
- 运行 `npm run lint`、`npm run format:check`、相关tests、`npm run check:contracts`、`npm run build`；按G2再验证课程要求npm install/dev/build。实际日志不包含env密钥。依赖/网络无法运行的命令标阻塞，不自报通过。

## 11. 给AI的方式

打开整个仓库根，把同目录《给AI的完整指令.md》整段粘贴。它会要求AI先读你的完整任务、公共契约和当前代码，然后完成当前阶段全部授权范围。不需要让组员再口头解释一个按钮该做什么。

如果AI输出的设计与原型不同，或返回字段不同，先对照任务/ports/fixture处理，不以“AI觉得更合理”覆盖冻结需求。单次生成的源码仍必须由本人运行、理解和验收，课程会检查个人贡献。
