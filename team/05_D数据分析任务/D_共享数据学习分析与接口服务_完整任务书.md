# D_共享数据学习分析与接口服务_完整任务书

资料CR-TEAM-1.1｜产品V3.1｜数据schema4｜公共接口CR-API-1.0。阶段：G1→G2。本任务书包含从开工到G2交付的完整范围，不能只交静态页面。

## 1. 我负责什么

你负责学习分析，以及所有模块共用的数据根、校验、真实保存、迁移、统计和题库读取。你定义事务接线，但不替B实现错题业务、不给C重写调度。真实AI后端是有条件的增强，不能阻断数据基础。

你负责的页面：**AnalyticsView、analytics图表组件；workspace/数据服务；可选server**。菜单归属已经确定，不重新选题或另分菜单。

| 任务ID | 工作块 | 必须实现 | 边界 |
|---|---|---|---|
| D01 | 公共模型与校验 | 维护schema4 domain/contracts与constants，长度/枚举/唯一ID/引用/日期/mastered=null/图片/日志幂等；补充端口必须经A和消费者确认。 | 不因某页面暂用错字段就偷偷同时支持两套正式模型。 |
| D02 | 初始化与存储 | 唯一key codereview.db.v4；空库选择、真实载入、损坏保留/恢复、写失败回滚、revision与storage事件。 | 不在每次initialize重灌demo，不把清空用户数据当修复。 |
| D03 | execute协调 | 分发B/C/D纯处理器，深拷贝草案、校验、revision+1、setItem成功再发布；command缓存/持久日志查重。 | 不直接改消费者store的session；不能保存一半日志和日期。 |
| D04 | 并行数据交接 | 在G1并行阶段优先完成workspace/存储；B/C处理器暂未完成时用tests内fake验证协议，持续小PR接上真实处理器。 | 不能等B/C写完再首次提供数据入口；不代写他们处理器绕过边界。 |
| D05 | 导入预览与迁移 | ≤5MiB JSON、schema1原型/schema3→4适配与明确排除旧选择题，预览计数警告/10分钟过期；note合并不截断。 | 未确认不写，超限不丢内容，revision变更重预览。 |
| D06 | 恢复原子替换 | workspace.replaceFromImport(previewId)，内部解已校验数据、替换、importEpoch+1，失败旧库不变。 | 不让A传任意对象直接覆盖，不靠location.reload接线。 |
| D07 | 题库读取 | 从四成员JSON按统一Exercise schema加载、ID去重、tag/chapter引用验证，SourceType local/ai，AI未核验。 | 不写选择题，不称AI辅助演示题为已审核权威库；负责聚合而非替全员编题。 |
| D08 | 统计口径 | 当前题/今日/逾期、复习/训练次数、自评比例、掌握与标签题目分布、趋势/弱标签；纯calculateMetrics供A和P06。 | 不维护第二套总数、不从代码文本推断正确率；多标签分母不能相加。 |
| D09 | 分析页面 | 课程时间筛选、图表/文字表、零分母、数据追溯/点击跳转、P1热力图；响应式与可访问性。 | 不能只画静态图；旧选择题记录不混进新训练指标。 |
| D10 | AI后端条件性 | 与C冻结capabilities/chat/exercises HTTP；服务端密钥、真正鉴权、限流/并发/额度、固定上游、大小超时/JSON校验。 | 无账号/预算/环境则保持capabilities=false并交阻塞，不暴露匿名反代或前端key。 |
| D11 | 数据测试与坏数据 | 事务失败、stale revision、重复attempt/session、坏JSON/图片、快照历史、时区边界、schema迁移。 | 只做过静态检查不能写成浏览器/正式构建通过。 |
| D12 | 联调与交付 | 给A/B/C实际接口数据示例、可复现fixture/注入时钟、错误码；3道编程题；交分支与真实证据。 | 每人自测自己模块，D不包办全组测试和最终报告。 |

## 2. 从哪里开始，做到什么程度才停止

1. 从parallel-ready-v1与A/B/C同时开工，优先做workspace/persistence/校验，完成后小PR交接
2. 提供calculateMetrics空库及fixture精确结果，A可先用数据门面完成首页
3. B/C命令合并后测试实际事务与幂等，不修改其领域规则补洞
4. 完成分析页面与import/migration/题库聚合；给A预览服务完整结果
5. 最后才做有授权和真实条件的AI服务；G2在main回归所有数据链路

G1阶段必须完成上述全部本角色P0功能、真实共享数据接入、失败状态、自测和PR。不能把“只做了UI、数据以后再接”认定为完整交付。可条件性暂缓的只有PRD标明P1且依赖真实账号/部署条件的能力，必须有清楚状态和未接入回退。G2仍要修自己模块联调问题，不是合并后就不负责。

## 3. 输入资料与现有源码

先读同目录《AI输入文件清单.md》中的全部必读项；机器版AI_INPUT_FILES.json。原型只用于视觉和交互，正式模型按schema4。共有接口以执行补充契约/ports为准确边界，旧架构简写不能覆盖准确定义。

依赖：A根工程与具名export，B notebookCommands，C reviewCommands/practiceCommands；A备份UI调用你的预览服务，C aiClient消费你的HTTP接口。

真实仓库地址/Node补丁/基线SHA以环境表为准。未获得parallel-ready-v1时先获得公共工程，随后G1并行；D数据未完成时也可开发页面/纯函数，不能假称真保存已接通。无真实AI密钥不影响本角色P0验收；默认不可用要真的正确处理。

## 4. 文件修改权限

正式代码仅改以下范围；根级/公共文件改动需要对应owner同意。每次提交前与FILE_OWNERSHIP核对；采用最长目录/精确路径匹配，不能因目录上层属于你就改明确override文件。

- `src/views/AnalyticsView.vue`
- `src/components/analytics/`
- `src/stores/workspace.js`
- `src/domain/contracts.d.ts`
- `src/domain/domain-contracts.d.ts`
- `src/domain/ports.d.ts`
- `src/domain/constants.js`
- `src/domain/validation.js`
- `src/domain/dates.js`
- `src/domain/statistics.js`
- `src/domain/commands/index.js`
- `src/domain/commands/import.js`
- `src/domain/query/analysis.js`
- `src/services/persistence.js`
- `src/services/migration.js`
- `src/services/importService.js`
- `src/services/exerciseRepository.js`
- `src/data/demoDb.json`
- `src/data/courseCatalog.json`
- `src/data/exercises/member-d.json`
- `server/`
- `tests/d/`
- `handoff/D/`

你可新增本范围组件和测试，但不得改变公共导出名、路由名、数据字段或错误码来绕过依赖。发现需要改别人文件时，在handoff/D/接口请求.md写“真实路径、现有签名、缺少能力、建议变化、受影响消费者、临时不阻塞工作”，交owner处理；不要直接复制一份私有替身到生产目录。

## 5. 组件与UI接入

| 组件/页面块 | 必须遵守的接口 | 接入规则 |
|---|---|---|
| AnalysisFilters | AnalysisFilter/courses；emit update:modelValue | 课程/7d/30d/all，null分母和当前存量分开 |
| ActivityChart | days/reviewCounts/practiceCounts；selectDay | 两条独立数据序列，不用固定数组画图 |
| DistributionChart/TagPracticeTable | 聚合项/标签日志样本；select/open/practice | 只自评与标签计数，无程序正确率或错误类型分布 |
| ActivityHeatmap | 真实活动日期桶；selectDay | 0/1/2–3/≥4分档，明细可追溯 |
| ImportPreview数据 | createImportPreview返回previewId/counts/warnings | A显示确认，你校验并缓存数据；确认后workspace一次替换 |

所有按钮可操作、禁用有原因、成功失败反馈真实。无数据与无匹配分开。屏幕375/768/1440至少检查三档；桌面多列、手机单列/抽屉，代码只在编辑器内部滚动，不让整页横向溢出。表单错误定位、弹窗焦点限制与返回、图标按钮可访问名称要实现。页内文字使用冻结中文，不自行把“提交状态”改回评价或把已掌握附上说明。

## 6. 你需要提供的准确导出

| 实际源文件 | named export | 签名/约束 |
|---|---|---|
| `src/stores/workspace.js` | `useWorkspaceStore` | WorkspacePort |
| `src/domain/commands/import.js` | `importCommands` | HandlerMap: import.replace |
| `src/domain/commands/index.js` | `commandHandlers` | merge four maps without duplicate keys |
| `src/domain/dates.js` | `localDay` | (now:Date)=>Day |
| `src/domain/dates.js` | `addCalendarDays` | (day:Day,n:number)=>Day |
| `src/domain/statistics.js` | `calculateMetrics` | ServicesPort.calculateMetrics |
| `src/domain/query/analysis.js` | `parseAnalysisQuery` | (query,catalog)=>{filter:AnalysisFilter,warnings:string[]} |
| `src/services/importService.js` | `createImportPreview` | ServicesPort.prepareImport |
| `src/services/importService.js` | `resolveImportPreview` | (previewId:Id,revision:number)=>Result<Database> |
| `src/services/persistence.js` | `load` | ()=>Result<Database|null> |
| `src/services/persistence.js` | `save` | (db:Database,expectedRevision:number)=>Result<void> |
| `src/services/exerciseRepository.js` | `loadLocal` | ()=>Promise<Result<Exercise[]>> |
| `src/domain/validation.js` | `validateDatabase` | (unknown)=>Result<Database> |
| `src/domain/validation.js` | `validateQuestionInput` | (input:unknown,db:Database)=>Result<QuestionInput> |

Store动作准确方法在ports.d.ts中逐项列出，不能按此表的概述自行省参数。Result通过ok分支判别；写入action返回Promise<Result<CommitReceipt<T>>>，页面await成功后再关闭/前进。getter返回只读数据，不把筛选列表存成另一套数据库。

B/C处理器修改的是D提供的draft，返回Result<{data,changedIds}>；D才负责revision和存储。commandId是一次用户意图的键，重试复用；review唯一sessionId+questionId，practice唯一attemptId。跨模块的调用函数，不接收Vue实例或DOM引用。

## 7. 数据和异常清单

- 损坏localStorage必须保留原串，不能悄悄写空库
- mastered=null、null日期排序、孤儿实体与日志快照引用规则不同
- import迁移旧note/summary/source超10k需要阻止确认，不截断
- 存储配额可能按UTF-16计，3.5MiB字符估算不是绝对保证
- AI结构合法不等于答案正确，生成编程题必须待核验

还必须覆盖：空库/筛选无匹配/首次加载/持久化失败/未知ID/重复提交/取消/导入后会话重置。代码内容当文本，不能运行，不把高亮HTML当原代码。涉及时间的函数用注入today/now，别在tests里用今天碰巧相同的日期。涉及日志显示时使用历史快照，不能改题后把历史也悄悄改掉。

## 8. 阶段与交接

| 阶段 | 本人工作 | 交给谁/通过标准 |
|---|---|---|
| G0 | 读取共同基线；从G1和全员同时开工，先数据入口再分析，不代写B/C命令 | 有真实基线SHA，其他人能按锁文件安装构建；不是截图交差 |
| G1 | 一次性完成本角色全部P0页面、业务、错误路径和测试；按小PR持续提交 | 本人验收表逐项实际填写；下游能调用准确接口；无生产fake |
| G2 | main全链路实测，修自己的缺陷，复测受影响邻接模块 | 核心录入→复习→训练→分析→恢复在真实Pinia/localStorage成立 |
| P1 | 仅在P0稳定后做契约内增强，有条件依赖不满足则明确关闭 | 不为展示虚构模型/执行/审核，不能影响本地三命令 |

无需每阶段重新制定需求。每个AI可在当前阶段一口气做完本人范围；只在真实权限/环境/公共依赖缺失时报告阻塞。不要任意停在“我可以继续”的半成品状态，也不能跨G0依赖私自另建项目。

## 9. 验收用例（初始全部未执行）

| 编号 | 实际操作 | 预期 | 初始状态 |
|---|---|---|---|
| D-T01 | 无key选择空白/演示，刷新、清空后刷新 | 持久记录一致；不自动恢复演示；初始化不覆盖个人库 | 未执行 |
| D-T02 | 损坏JSON、storage禁用、配额失败 | 旧字符串/db保留，有恢复/备份/重试，不假成功 | 未执行 |
| D-T03 | 真实review.submit并模拟setItem失败 | 日志与Question更新一起成功或一起不变，revision不误增 | 未执行 |
| D-T04 | 同commandId同负载/不同负载、复习与attempt重试 | 同负载返回原结果，不重复日志；冲突明确拒绝 | 未执行 |
| D-T05 | 多标签页/预览后变更revision | 返回STALE_REVISION，提示刷新，不静默覆盖 | 未执行 |
| D-T06 | schema4导出再导入、旧原型/schema3、非法图片/引用 | 合法一致；旧数据有预览迁移与排除明细；失败不改库 | 未执行 |
| D-T07 | 固定fixture时钟手算统计 | 总3/今日1/逾期1，训练2/3=66.7%，一题多标签训练仍总3 | 未执行 |
| D-T08 | 课程/time筛选、零分母、无日志 | 当前存量明确，历史按快照；null显示—，无NaN或伪0% | 未执行 |
| D-T09 | 四成员题库重复ID/未知章节/选择题字段 | 聚合校验拒绝并定位记录，不悄悄丢题 | 未执行 |
| D-T10 | 导入成功后C活动会话存在 | importEpoch更新，C观察后清会话，不残留无效题 | 未执行 |
| D-T11 | AI无配置/401/429/超时/非法结果，检查dist | capabilities false/正确错误，不泄密；未实现真实服务据实记录 | 未执行 |
| D-T12 | 分析页手机/键盘/图表数值表和跳转 | 可操作、文字可读、所有数值能追溯，类型图已移除 | 未执行 |

固定fixture及时钟见team/07；它们是测试材料，不是实际学习记录。每个实际结果记录环境、commit、操作、预期、实际、证据路径和缺陷。用jsdom/mock验证的逻辑不能称手机浏览器实测；没运行就写未执行和原因，不在表格默认填通过。

## 10. 交付方式与文件

- 代码只提交本角色分支`feature/d-data-analytics`并开PR到main；D与全员同时进入G1。不交另一份永久完整工程ZIP代替PR。
- 提交本人View/组件/Store/纯函数/服务/tests以及3道原创或许可清楚的编程题JSON；题库引用公共course/chapter/tag ID。交叉审核partner见全组计划，审核前verified=false。
- `handoff/D/交付说明.md`：基线SHA、本人提交SHA/分支/PR、范围、实际功能、接口实现、文件列表、实际命令/退出码、已知问题、未实现P1、接入步骤。
- `handoff/D/验收记录.csv`：本任务每个用例均列出真实结果和证据；截图/日志放`handoff/D/evidence/`，去除个人题目/密钥；体积大可只提交脱敏必要证据，不伪造。
- `handoff/D/接口请求.md`：没有变更也写“无”，存在就给准确签名/owner/版本；不靠群里一句话替代契约更新。
- 运行 `npm run lint`、`npm run format:check`、相关tests、`npm run check:contracts`、`npm run build`；按G2再验证课程要求npm install/dev/build。实际日志不包含env密钥。依赖/网络无法运行的命令标阻塞，不自报通过。

## 11. 给AI的方式

打开整个仓库根，把同目录《给AI的完整指令.md》整段粘贴。它会要求AI先读你的完整任务、公共契约和当前代码，然后完成当前阶段全部授权范围。不需要让组员再口头解释一个按钮该做什么。

如果AI输出的设计与原型不同，或返回字段不同，先对照任务/ports/fixture处理，不以“AI觉得更合理”覆盖冻结需求。单次生成的源码仍必须由本人运行、理解和验收，课程会检查个人贡献。
