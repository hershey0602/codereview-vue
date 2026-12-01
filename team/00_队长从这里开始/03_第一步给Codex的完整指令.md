# 第一步：给Codex的一次性公共工程准备指令

适用资料：CR-TEAM-1.1，产品V3.1，接口CR-API-1.0，schema4。本指令只完成共同准备，不提前完成A/B/C/D全部业务。准备完成后四人同时开发，**不要求D先交真实数据层**。

## 我先给Codex什么

最佳方式：打开已克隆的GitHub仓库根目录，把本启动包内容放到`team/`。让Codex能读取整个仓库，然后复制下面完整指令。新包已经包含最新版PRD、架构、类型、样例和原型，不需要再叠加旧包。

如果Codex只能上传文件：上传本CR-TEAM-1.1启动ZIP；如果仓库已有代码，再上传当前源码或接入该仓库，并提供真实仓库地址及当前SHA。只有一个GitHub链接但AI无读取权限时不能假称已读，需提供可访问源码。你不需要提供API Key。

## 完整复制区

你现在为CodeReview四人Vue课程项目执行“一次性公共工程准备”。请实际创建/补齐工程文件，持续做到本指令的验收条件，不只输出计划，也不需要每完成一个文件问我是否继续。之后A/B/C/D将同时在同一仓库并行，你不应要求D先实现数据层。

### 1. 先读取和核对

打开仓库根，检查git状态和已有文件，保留用户及组员未提交改动，不删除现有team或源码。核对origin为我指定的GitHub仓库；没有地址/权限只记录阻塞，不创造假远程或强推。若已有可运行Vue工程，在原工程补齐，不重新覆盖。

按顺序完整读取：
1. `team/00_队长从这里开始/00_先看我.md`
2. `team/01_全员共同规则/全员必须遵守.md`
3. `team/01_全员共同规则/ENVIRONMENT_LOCK.md`
4. `team/06_产品UI与原型/产品PRD_V3.1.md`
5. `team/06_产品UI与原型/tokens.css`
6. `team/06_产品UI与原型/CodeReview_交互原型.html`
7. `team/07_冻结接口与联调/架构基线_V3.1.md`
8. `team/07_冻结接口与联调/执行补充契约.md`
9. `team/07_冻结接口与联调/domain-contracts.d.ts`、`contracts.d.ts`、`ports.d.ts`
10. `team/07_冻结接口与联调/API_REGISTRY.json`、`COMPONENT_REGISTRY.json`、`BOOTSTRAP_MANIFEST.json`、`FILE_OWNERSHIP.json`
11. `team/07_冻结接口与联调/fixture.schema4.json`、`fixture预期.md`、`调用示例与交接场景.md`、`CONTRACT_LOCK.json`
12. `team/repo-templates/安装说明.md`

注意：原型是原生JS和旧字段，只看UI与交互；正式Vue模型只用schema4。原型能打开不等于课程工程准备完成。

### 2. 建立唯一根工程

在仓库根建立Vue3 + Vite + JavaScript + Composition API + Vue Router + Pinia + CSS工程。只有一份package.json/src，不能在A/B/C/D或team里各建项目。非空目录的模板提示不能选择清空目录；可在仓库外临时生成再安全复制模板，不能留下第二个正式工程。

安装实际兼容依赖；配置ESLint、Prettier、Vitest和必要Vue组件测试工具。以实际安装结果生成package-lock，记录真实Node/npm版本与.nvmrc。不要预填未知版本，其他人之后用npm ci，不再各跑create-vite。

脚本至少dev、build、preview、lint、format:check、test、check:contracts；采用包内repo-templates的忽略规则、契约检查和CI/PR模板，填用户名前不要把CODEOWNERS.example伪装成有效账号。允许临时创建清楚标识的.env.example，不放秘密。不需要现在写最终README、课程报告或视频稿。

### 3. 建文件结构、路由和共享UI入口

按架构与BOOTSTRAP_MANIFEST建立src/views、components、stores、domain/commands、services、media、data、tests、handoff。建立5菜单和8个View：Dashboard、Notebook、QuestionDetail、QuestionEditor、Review、Practice、Analytics、NotFound。QuestionEditor复用新建/编辑；具名路由按PRD，new优先于动态ID，使用hash history。

用共享token建立AppLayout/Sidebar/Topbar/BaseButton/BaseDialog/Toast等基础外观。可以先完成导航与页面骨架，不必实现各页全部业务。创建高风险公共组件的准确Props/Emits占位，包括SyntaxCodeEditor、ImageCapture、QuestionAiAssistant；占位清楚说明待owner实现，不能静默用别的事件名。

### 4. 冻结所有跨模块接口，放好开发样例

原样复制三份d.ts到src/domain，对照API_REGISTRY建全部具名export；Store返回的属性和方法名符合ports，禁止另造模型。

提供**只读开发样例**：workspace占位的db使用schema4 fixture的深拷贝，页眉显著显示“开发样例／真实保存尚未接入”。让B/C/D可以立即获得统一数据，不必等D完成。此只读占位是G0开发支架，D在G1接手替换，不是最终业务数据层。

未实现写动作返回`{ok:false,error:{code:'INTERNAL_ERROR',message:'真实数据层尚未接入',retryable:false}}`，不写localStorage、不伪造保存成功、不推进复习状态。Result外的纯函数可明确throw未实现，但骨架页面不得调用它导致启动崩溃；必要的页面展示可以直接用fixture字段，并标注开发样例，不能宣称正式指标。

B/C纯命令模块先放准确导出map，D命令注册器按同一命名接线；所有方法参数和回执按冻结契约。测试中的fake/spy可以验证页面调用，但不能拿来宣布真实持久化或联调通过。

### 5. 给四人留下可以立即接手的边界

依FILE_OWNERSHIP标记A/B/C/D文件；准备阶段允许你创建他人占位，`parallel-ready-v1`发布后此权限结束。B/C/D在同一文件替换各自实现，A不再重新生成覆盖。

准备阶段不实现全部错题CRUD、复习调度、训练自评、统计或AI服务，不把本来应由四人完成的业务全包办。D与另外三人同阶段开始真实数据层。其他人按固定接口开发、用tests替身验证，D真实方法合入后再共同验收。

### 6. 实际运行与交付

至少实际验证：
- `npm install`
- `npm run dev`：启动后检查能访问，记录URL，检查5菜单/404；随后正常停止服务。
- `npm run build`
- `npm run lint`
- `npm run format:check`
- `npm run test`
- `npm run check:contracts`

测试至少覆盖路由/公共导出/开发样例标识/写占位明确失败，不能用恒真测试。没有浏览器则浏览器项明确未执行；仍完成能执行的安装构建/静态检查，不伪造截图。网络/环境导致某命令未执行要记录具体阻塞，不说“全部通过”。

填写`handoff/准备工作/交付说明.md`：真实环境、根目录结构、准确接口/占位、已运行命令及输出、未执行项、四人下一步、已知问题。更新ENVIRONMENT_LOCK中真实信息。源码提交到`feature/shared-bootstrap`；有权限时推送并开PR到main，没有权限则交真实本地commit及我需执行的命令，不冒充已推送。

检查通过并合入main后才创建/推送`parallel-ready-v1`标签。若没有合并权限，告诉我PR地址和下一步，不伪造tag。最后给我：仓库/分支/commit或PR、实际检查结果、还存在的阻塞，以及“现在可以把四份完整任务同时发给A/B/C/D”的判断和理由。

## 第一步不应交什么

不是四份完整网站、不是只上传一个HTML，也不是一份“以后可以这样做”的计划。应交一份能安装、启动和构建、接口一致、带开发样例和明确占位的共同Vue源码基线。
