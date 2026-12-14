# CodeReview · 编程错题本

[![Vue 3](https://img.shields.io/badge/Vue-3-267958)](https://cn.vuejs.org/)
[![Vite 8](https://img.shields.io/badge/Vite-8-6454CE)](https://cn.vite.dev/)
[![Pinia 4](https://img.shields.io/badge/Pinia-4-A45D08)](https://pinia.vuejs.org/zh/)
[![质量检查](https://github.com/hershey0602/codereview-vue/actions/workflows/quality.yml/badge.svg?branch=main)](https://github.com/hershey0602/codereview-vue/actions/workflows/quality.yml)

**[在线打开 CodeReview ↗](https://hershey0602.github.io/codereview-vue/)** · [本地运行](#本地运行) · [数据备份](#数据来源与备份) · [小组分工](#小组分工)

做完一道编程题，过几天再看，常常只剩一份能通过的代码，想不起当时错在哪里。CodeReview 面向学习数据结构与算法的学生，把题面、错误代码、参考实现和笔记放在一起。重做时可以先独立作答，再对照代码，按掌握程度安排下次复习。

<p align="center">
  <a href="screenshots/dashboard.png"><img src="screenshots/dashboard.png" width="74%" alt="桌面端学习总览，展示新建错题、开始复习和知识地图"></a>
  <a href="screenshots/mobile.png"><img src="screenshots/mobile.png" width="23%" alt="手机端学习总览，展示抽屉导航入口和单列章节列表"></a>
</p>

首次打开时自动创建个人学习空间。无需注册，错题和学习记录保存在当前浏览器。截图中的 6 道错题通过表单录入，仅用于展示操作，新建空间的错题本为空。

## 从一道错题开始

在 `[1, 3, 3, 5]` 中查找第一个 `3`，预期下标是 `1`。如果二分查找时用 `nums[mid] <= target` 决定是否向右移动左边界，就会跳过所有等于目标值的元素。把条件改为 `nums[mid] < target`，相等时就能保留左侧候选位置。

![二分查找的代码对照，左侧错误代码使用小于等于，右侧参考代码使用小于](screenshots/compare.png)

1. **记录错误**。点击「新建错题」，填写题目名称、选择章节，输入题目描述或添加截图。粘贴两份代码，在笔记中写下出错的条件，点击「保存错题」。
2. **重新作答**。新题默认次日到期。想立即重做，可在题目详情点击「开始复习」，也可以从侧栏进入「开始复习」并选择「自由复习」。
3. **安排复习**。写完代码后查看参考实现，选择状态并提交。「没掌握」安排在 1 天后，「不熟练」安排在 3 天后，「已掌握」移出到期队列。
4. **换题验证**。从题目详情进入「强化训练」，按关联标签或章节选一道新题。完成后提交自评，在「学习分析」查看复习和训练记录。

## 页面与功能

| 页面                                                                  | 主要功能                                                                       | 页面截图                              |
| --------------------------------------------------------------------- | ------------------------------------------------------------------------------ | ------------------------------------- |
| [学习总览](https://hershey0602.github.io/codereview-vue/#/)           | 搜索课程、章节、标签和题目，查看今日到期、逾期错题及建议强化的标签             | [知识地图](screenshots/dashboard.png) |
| [我的错题本](https://hershey0602.github.io/codereview-vue/#/notebook) | 新建、编辑、收藏和删除错题，按章节、标签或状态筛选，按关键词搜索并切换排序方式 | [错题列表](screenshots/notebook.png)  |
| [开始复习](https://hershey0602.github.io/codereview-vue/#/review)     | 支持到期复习、自由复习和单题重做，记录每次作答及掌握状态                       | [重新作答](screenshots/review.png)    |
| [强化训练](https://hershey0602.github.io/codereview-vue/#/practice)   | 按标签、章节或题名找题，查看样例、参考实现与解析，提交训练自评                 | [训练题库](screenshots/practice.png)  |
| [学习分析](https://hershey0602.github.io/codereview-vue/#/analytics)  | 按课程和时间查看趋势、掌握状态、标签分布及活跃日历，点击日期回看记录           | [统计图表](screenshots/charts.png)    |

错题本下设新建、详情和编辑页面。录入时可以粘贴题面并识别分段，也可以上传、粘贴或拖入多张截图，调整顺序后纵向拼接。代码编辑器支持 JavaScript、Python、Java 和 C++ 语法高亮。

<details>
<summary>查看学习分析示例与统计口径</summary>

![近七天的学习分析，包含一次复习和一次训练自评](screenshots/charts.png)

图中有 6 道错题，其中 1 道提交了「不熟练」，因此从「待加强」转为「学习中」。另一次训练自评为「部分理解」，计入训练次数。训练自评掌握比例按「理解」次数除以有效训练自评总次数计算。

时间筛选只影响历史记录，当前错题数量仍按现有题库计算。每道题可以有多个标签，因此标签计数相加可能超过错题总数。

</details>

## 本地运行

需要 Git、**Node.js 24.13.0** 和 **npm 11.6.2**。项目通过 [`.npmrc`](.npmrc) 启用严格版本检查。若安装时提示 `EBADENGINE`，先用 `node -v` 和 `npm -v` 核对版本。

```bash
git clone https://github.com/hershey0602/codereview-vue.git
cd codereview-vue
npm install
npm run dev
```

打开终端输出的 `Local` 地址，通常为 `http://localhost:5173/`。按 `Ctrl+C` 停止开发服务。已有源码时，从包含 [package.json](package.json) 的仓库根目录执行安装和启动命令即可。需要严格复现锁文件中的依赖时，用 `npm ci` 替代 `npm install`。

### 构建与部署

```bash
npm run build
npm run preview
```

构建产物位于 `dist/`。第二条命令启动本地预览，按终端提示访问，通常为 `http://localhost:4173/`。

线上站点使用 GitHub Pages。推送到 `main` 后，[部署工作流](.github/workflows/deploy-pages.yml) 安装依赖、执行检查和测试，构建成功后发布 `dist/`。Vite 使用相对资源路径，Vue Router 使用 Hash 路由，支持从仓库子路径直接打开各页面。

### 测试与质量检查

| 命令                      | 检查内容                                  |
| ------------------------- | ----------------------------------------- |
| `npm run lint`            | ESLint 检查 JavaScript 与 Vue 代码        |
| `npm run format:check`    | Prettier 检查文件格式                     |
| `npm run check:contracts` | 静态核对公共接口、数据版本和测试样例      |
| `npm test`                | Vitest 运行组件、业务规则、存储及集成测试 |

[查看自动化检查记录](https://github.com/hershey0602/codereview-vue/actions/workflows/quality.yml) · [查看测试源码](tests/)

## 数据来源与备份

- **个人错题**由使用者录入。复习与训练记录在提交状态后生成，学习分析根据这些记录计算。
- **内置练习**来自[四名成员各自维护的题目文件](src/data/exercises/)，每人 3 道，共 12 道。首次使用时加载[公共课程、章节与标签](src/data/courseCatalog.json)，可以直接进入强化训练。
- **本地存储**使用浏览器 `localStorage`，数据键为 `codereview.db.v4`。线上站点、本地开发地址和本地预览地址各自保存记录，换设备或换浏览器也不会自动同步。

**换设备或清理浏览器数据前，请先导出备份。** 在「备份与恢复」中点击「导出 JSON 备份」，将文件保存在个人设备上。恢复时点击「选择备份文件」，选择不超过 5 MiB 的 JSON 文件，核对预览后点击「确认覆盖当前数据」。恢复会替换当前学习空间的全部记录，请先备份目标设备上的数据。

## 技术栈与代码结构

前端使用 Vue 3 组合式 API、JavaScript 和响应式 CSS，采用 Vite 构建。Vue Router 管理页面路由，Pinia 在页面间共享学习数据和会话状态。图片拼接使用浏览器 Canvas。

| 目录                                                        | 职责                                             |
| ----------------------------------------------------------- | ------------------------------------------------ |
| [src/views](src/views/) · [src/router](src/router/)         | 页面入口、导航、路由参数和离页处理               |
| [src/components](src/components/) · [src/media](src/media/) | 公共组件、业务组件、代码编辑器和图片处理         |
| [src/stores](src/stores/) · [src/domain](src/domain/)       | 状态管理、错题操作、复习调度、训练规则与统计计算 |
| [src/services](src/services/) · [src/data](src/data/)       | 本地读写、备份校验与迁移、课程目录和训练题库     |
| [tests](tests/) · [scripts](scripts/)                       | 自动化测试和工程检查                             |
| [team](team/) · [handoff](handoff/)                         | 产品设计、接口约定、分工、验收和修复记录         |

以保存错题为例，表单先校验输入，错题本将操作交给 [workspace](src/stores/workspace.js)。业务函数修改数据副本，workspace 校验完整数据和版本，再通过[持久化服务](src/services/persistence.js)写入浏览器。保存成功后，各页面读取同一份更新后的数据。

## 小组分工

| 成员     | 主要交付                                                                       | 开发记录                     |
| -------- | ------------------------------------------------------------------------------ | ---------------------------- |
| A · 组长 | 公共工程、导航与学习总览、代码编辑器、图片拼接、备份界面、合并联调与部署       | [A 的交付与验收](handoff/A/) |
| B        | 错题列表、详情与录入编辑、目录和标签管理、题面分段、错题业务逻辑               | [B 的交付与验收](handoff/B/) |
| C        | 复习队列与调度、强化训练、作答与自评、AI 交互界面和前端客户端                  | [C 的交付与验收](handoff/C/) |
| D        | 共享数据管理、持久化与迁移、备份恢复校验、题库加载、学习分析及 AI 服务状态接口 | [D 的交付与验收](handoff/D/) |

### 版本记录

| 阶段     | 可追溯版本                                                                                                                                                                                                       |
| -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 公共工程 | [parallel-ready-v1](https://github.com/hershey0602/codereview-vue/tree/parallel-ready-v1) · 四人并行开发的共同起点                                                                                               |
| 页面开发 | [学习总览与公共组件](https://github.com/hershey0602/codereview-vue/pull/2) · [复习与训练](https://github.com/hershey0602/codereview-vue/pull/3) · [错题本](https://github.com/hershey0602/codereview-vue/pull/6) |
| 集成联调 | [共享存储与学习分析](https://github.com/hershey0602/codereview-vue/pull/5) · [个人题库与训练统计](https://github.com/hershey0602/codereview-vue/pull/9)                                                          |
| 公开部署 | [GitHub Pages 发布流程](https://github.com/hershey0602/codereview-vue/pull/10) · [首次使用直接创建个人空间](https://github.com/hershey0602/codereview-vue/pull/11)                                               |

[查看主分支完整提交历史](https://github.com/hershey0602/codereview-vue/commits/main/)

## 已知问题

- 公开站点尚未接入 AI 问答和 AI 出题服务。复习与训练通过参考实现对照和用户自评完成，编辑器不运行代码或自动判题。
- 内置题目仍在交叉核验中。「非负数组中的最长合规子数组」的样例输出应为 `2`，当前题面写作 `3`。「统计有序数组中目标值出现次数」的参考实现对超出 JavaScript 安全整数范围的目标值可能计数不准。
- 旧备份恢复时会提示补充题库所需目录。如果目录存在冲突，将保留备份原数据，训练题库可能无法加载。

## 参考资料与开发工具

- 框架与构建文档见 [Vue](https://cn.vuejs.org/) · [Vue Router](https://router.vuejs.org/zh/) · [Pinia](https://pinia.vuejs.org/zh/) · [Vite](https://cn.vite.dev/)
- 测试与代码规范见 [Vitest](https://vitest.dev/) · [Vue Test Utils](https://test-utils.vuejs.org/) · [ESLint](https://eslint.org/) · [Prettier](https://prettier.io/)
- 使用 Git 和 GitHub 管理版本、合并与自动检查。开发过程中使用 Codex 辅助编写代码、设计测试、排查缺陷、拟定部分练习题和整理文档。题目来源及核验状态记录在各题的 `sourceRef` 和 `verified` 字段中。
- [AI 功能接入任务](docs/AI功能接入任务.md)
