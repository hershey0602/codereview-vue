# D给AI的输入清单

AI须打开仓库根，顺序读取：

1. `team/01_全员共同规则/全员必须遵守.md`
2. `team/01_全员共同规则/ENVIRONMENT_LOCK.md`
3. `team/06_产品UI与原型/产品PRD_V3.1.md`
4. `team/06_产品UI与原型/tokens.css`
5. `team/06_产品UI与原型/CodeReview_交互原型.html`
6. `team/07_冻结接口与联调/架构基线_V3.1.md`
7. `team/07_冻结接口与联调/执行补充契约.md`
8. `team/07_冻结接口与联调/domain-contracts.d.ts`
9. `team/07_冻结接口与联调/ports.d.ts`
10. `team/07_冻结接口与联调/API_REGISTRY.json`
11. `team/07_冻结接口与联调/FILE_OWNERSHIP.json`
12. `team/07_冻结接口与联调/fixture.schema4.json`
13. `team/07_冻结接口与联调/fixture预期.md`
14. `team/07_冻结接口与联调/CONTRACT_LOCK.json`
15. `team/07_冻结接口与联调/调用示例与交接场景.md`
16. `team/08_验收与交付/阶段验收计划.md`
17. `team/05_D数据分析任务/D_共享数据学习分析与接口服务_完整任务书.md`

G0之后还要读实际源码（下列是未来工程路径，不是声称本包已含实现）：

- `package.json`
- `src/main.js`
- `src/router/index.js`
- `src/domain/contracts.d.ts`
- `src/domain/ports.d.ts`
- `src/stores/workspace.js`
- `src/domain/commands/import.js`
- `src/domain/commands/index.js`
- `src/domain/dates.js`
- `src/domain/statistics.js`
- `src/domain/query/analysis.js`
- `src/services/importService.js`
- `src/services/persistence.js`
- `src/services/exerciseRepository.js`
- `src/domain/validation.js`

若只有旧产品包而没有本启动包与当前源码，不开始生成另一工程。缺文件先向owner说明路径和期望接口，能继续的本角色纯函数/测试继续做。

补充必读：`team/07_冻结接口与联调/COMPONENT_REGISTRY.json`，包含AI包装组件与高风险公共Props/Emits。
