# GitHub仓库建立、资料分发与交付

## 1. 建什么仓库

建议在组长个人GitHub账号下新建`codereview-vue`，描述填“Vue 3 编程错题复盘与强化训练课程项目”。开发期建议Private，三名组员作为Collaborators；网页原型公开不代表源码仓库必须公开。最终须让教师能访问仓库，届时按课程/小组许可公开或邀请教师，不提前宣称私有仓库可供教师读取。

新建仓库时**不勾选README、不自动生成.gitignore、不选许可证模板**，由A统一初始化，避免空仓库与本地首次提交冲突。用户未要求现在确定开源许可，不替全组附不理解的许可证。视频、报告、最终README此阶段不写。

GitHub网页右上“+”→New repository→Owner选组长账号→填名称→Private→Create repository。Settings→Collaborators→Add people，填B/C/D真实GitHub用户名，三人接受邀请。没有用户名先收集，不按中文名猜账号。不要发送个人token给组员或AI。官方说明见文末链接。

## 2. A第一次放资料

推荐GitHub Desktop：登录→Clone repository→URL粘贴新仓库HTTPS地址→本地选`D:/Projects/codereview-vue`或`~/Projects/codereview-vue`。也可终端：

```sh
git clone https://github.com/OWNER/codereview-vue.git
cd codereview-vue
```

OWNER需要替换为真实账号。空仓库可能提示没有提交，属于正常初始化状态；不要另在仓库内运行git init创建嵌套仓库。

把本启动包内部所有目录复制到仓库`team/`，不要再套一层“CodeReview_四人开发启动包”。检查`team/00_队长从这里开始/00_先看我.md`真实存在。在根目录安装team/repo-templates里的.gitignore、.github、scripts，按《G0启动手册》让AI生成工程。若使用Desktop创建的非空仓库已有初始提交，先Fetch/Pull，不force push覆盖。

A或组长的准备Codex先提交资料与环境记录，按《03_第一步给Codex的完整指令》完成公共工程准备。准备验收通过并合入main后创建唯一开工tag：

```sh
git tag parallel-ready-v1
git push origin main --tags
```

只有真实通过准备检查后才能打tag，不预填假SHA。把真实SHA写进环境表，手动发给组员。它只表示公共工程/接口/样例准备好了，**不表示D的真实保存或全组业务已实现**。

## 3. B/C/D领取

接受邀请→克隆同一仓库→切main→Fetch/Pull→确认parallel-ready-v1存在→按锁定Node/npm执行`npm ci`→`npm run dev`先确认基线可启动。只打开唯一仓库根让AI工作，不把team下原型HTML当源码工程。

每人分支：
```sh
git switch main
git pull --ff-only
git switch -c feature/b-notebook
```
A用feature/a-shell-dashboard，C用feature/c-review-practice，D用feature/d-data-analytics；D与其他人同时从这个基线开工。已经有同名分支时切换已有分支，不覆盖或删除未提交更改。禁止四人各维护一个永久完整工程目录再发ZIP拼接。

## 4. 把什么给AI

最方便：AI打开克隆的完整仓库根，复制本人目录《给AI的完整指令.md》。AI_INPUT_FILES.json列出必读资料和G0之后要读的实际源码。文件缺失先报告A/D，不自行生成第二套模型/存储。

若AI只能上传附件：上传本包（已含产品资料与原型）、本人任务书、从共同main导出的当前源码ZIP，并提供真实基线SHA/分支；缺当前源码仅凭产品ZIP不能安全接着别人代码开发。建议用可读写本地仓库的AI环境，保留Git提交。

## 5. 提交与PR

一个能验证的小功能就提交，不必等本人全部完成才第一次PR。每次先确认没有.env/用户备份/个人截图/依赖产物。

```sh
git status
# 只添加本人文件，路径按实际修改填写；不要盲目git add .
git add src/views/NotebookView.vue
# 该例只有B的页面，不适用于其他成员。
git commit -m "feat(notebook): filter questions by chapter and tags"
git push -u origin feature/b-notebook
```

在GitHub创建base=main、compare=本人分支的Draft PR，完成后Ready for review。B/C/D请求A合并；A自己的PR由B或D复核，不要求A给自己的PR点Approve。检查表模板在team/08和.github。私人仓库的保护/required check受账号方案影响：可用则启用PR与checks，不可用则全员遵守人工规则，不承诺所有套餐都有同一设置。

提交的交付物是分支/PR/真实SHA/检查记录，不是“另一个完整项目ZIP”或几张效果图。小组正式源码只认main。

## 6. 合并顺序与冲突

一次G0公共准备→四人G1并行→G2真实联调。A公共组件、B表单、C会话和D数据层可同时推进；D优先小PR提供真实数据入口，其他人不等D全部完成。最后每条链路必须真正接通，不以开发fixture或tests fake代替。

每人提交工作后再将最新main合入自己的分支，处理冲突并重新运行检查。禁止“全部用我的”覆盖公共文件。src/domain/contracts.d.ts、ports、package-lock、router、全局样式冲突交A/D按owner处理；其他模块只提出变更请求。不要强推main、不要删除他人提交、不要自动切掉用户未提交工作。

## 7. 上传/忽略

上传：src、public、tests（不含个人数据）、package和锁文件、配置、scripts、team唯一资料、必要许可清楚的静态资源。忽略：node_modules、dist、coverage、.env及密钥、真实用户导出JSON、个人截图、本地浏览器配置、IDE私有缓存。样例fixture和每人原创测试题JSON必须提交，不能误用`*.json`忽略全部数据。

使用Sites生成的Git远程和ChatGPT原型不是你们GitHub课程仓库；不要把它当已经建立的组员协作仓库。当前网站公开只用于看设计，各自localStorage数据互不共享。

## 8. 官方参考（2026-11-30查阅）

- 创建仓库：https://docs.github.com/en/repositories/creating-and-managing-repositories/creating-a-new-repository
- 邀请协作者：https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/repository-access-and-collaboration/inviting-collaborators-to-a-personal-repository
- Vite安装和Vue模板：https://vite.dev/guide/

这些是操作来源，不能替代实际仓库创建/邀请成功的证据。
