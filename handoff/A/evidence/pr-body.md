实现 A 的首页和公共组件：知识地图及目录表单、共享统计/复习队列调用、导航与手机抽屉、安全深色代码编辑器、可取消的图片纵向拼接、备份导出及预览确认。

沿用产品 V3.1、CR-API-1.0、schema4 和 parallel-ready-v1（d9f036e）。冻结资料、模型和 B/C/D 实现未改动；测试替身仅在 tests/a。当前 main 的日期/统计/队列、目录写入和导入仍为 G0 占位，生产显示实际失败，相关 G1/G2 联调在 handoff/A/接口请求.md 登记。因此保留 Draft，待对应 owner 合入后联调。

验证：锁文件 npm ci 成功；38 项测试通过；lint、format:check、check:contracts、A 所有权检查及 build 全部退出 0；Vite 实际启动并完成 HTTP 检查。Chrome 验证了 375/768/1440 无整页横滚、导航/弹窗焦点、代码原文/HTML安全/Tab撤销/超限粘贴，以及 8 项真实 Canvas 图片检查。原始记录位于 handoff/A/evidence，逐项状态见验收记录.csv。

附三道 A/Codex 辅助拟定的编程题草稿，已做独立算法对照测试，verified=false，等待 D 交叉复核。请 B 或 D 按任务书审查本 PR；G0 单次审核例外未延伸至本 PR。

实现提交：0aeb2ef8947f05da7a8d638ac051b64351695a30。未生成视频、课程报告或最终 README。
