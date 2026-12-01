# 全组真实环境与基线锁定

资料版本CR-TEAM-1.1，产品V3.1，schema4。下列未知事实留待实际操作填写，不猜测或伪造。

| 项目 | 实际值 |
|---|---|
| GitHub仓库HTTPS地址 | https://github.com/hershey0602/codereview-vue （用户确认公开） |
| A/B/C/D GitHub用户名 | 待四人填写 |
| Node精确版本 | 24.13.0；已实测，见根 .nvmrc |
| npm精确版本 | 11.6.2；全员 npm ci |
| Vue/Vite/Router/Pinia/Vitest/ESLint/Prettier版本 | 以G0 package-lock为准，不口头写latest |
| 四人操作系统/浏览器 | 待填写 |
| parallel-ready-v1 SHA及日期 | 2026-12-01；发布后的真实 SHA 用 git rev-parse parallel-ready-v1^{} 查询，标签注释记录目标 SHA；检查记录见 handoff/准备工作 |
| 当前接口锁 | team/07_冻结接口与联调/CONTRACT_LOCK.json |

Vite官方当前要求Node20.19+或22.12+，部分模板可能要求更高；A安装时核对https://vite.dev/guide/与实际engine报错，选满足要求且四台都可用的LTS，锁精确补丁版本，不为降Node而偷偷换旧模板。仅A第一次生成模板时用latest，之后全员只用锁文件npm ci，不能每台再跑npm create。

没有真实GitHub地址不阻断离线撰写代码，但不能假称PR已提交；没有共同基线不开始四人各自建工程。无AI账号/密钥不阻断P0，只保持真实AI能力关闭。
