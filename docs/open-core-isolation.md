# sharkmd open-core 工程隔离方案（EN-01 落地）

> 状态：**方案已确定并落地开源侧基座**｜日期：2026-11-06｜依据：`docs/sharkmd-prd-review-r1.md` EN-01（P0，已采纳）｜上游：`docs/product-roadmap-v0.2.md` D-04 / D-09｜下游：`docs/sharkmd-prd-v1.1.md` FR-14 / 13.4 / TC-14b

## 一、要解决的问题

PRD 第六章边界规则① 要求「Pro 源码不进开源仓库、不进开源构建产物」。评审 EN-01 指出 v0.4 现状是**单仓库单构建**：

- `.github/workflows/release.yml` 直接 `pnpm build` → `tauri build`，产出全量安装包并上传公开 Release；
- `src/` 无隔离目录，`tsconfig` / `vite` 只有 `@ → src` 一个别名；
- 13.4 与 TC-14 只写了「扫描开源构建产物不含 Pro 代码/密钥」这句话，**没有脚本、没有 CI 落点**。

结论：在 v1.0 把订单 / 授权 / 支付 / 模板引擎写进 `src/` 的那一刻，就会同时违反 MIT 边界与「Pro 闭源」承诺，且无人能自动发现。因此**先有隔离方案，再写 Pro 代码**，这是 v1.0 开工闸门。

## 二、方案选型

| 方案 | 做法 | 优点 | 否决理由 / 结论 |
|---|---|---|---|
| A 双仓库全量复制 | 私有仓库复制整份开源代码再改 | 隔离最彻底 | 开源侧修复要手工同步两份，单人项目必然漂移 → 否决 |
| B git submodule 注入 | 公开仓库挂私有 submodule | 版本可钉死 | 公开仓库会暴露私有仓库地址与目录结构；公开 CI 拉 submodule 需要凭证；clone 失败影响贡献者 → 否决 |
| C 运行时插件加载 | 开源版运行时下载/加载 Pro 模块 | 构建完全隔离 | 违反离线优先（NFR-11）、需要出网与签名校验、逆向门槛更低 → 否决 |
| **D 独立私有仓库 + 构建期注入 + 单接缝 no-op** | 开源树只留一个 `ProBridge` 契约与空实现；私有仓库提供同一契约的实现，Pro 构建时通过环境变量注入别名 | 一份开源代码、一份私有实现；开源构建**结构上**不可能包含 Pro 代码；CI 可扫描 | **采用** |

## 三、拓扑与硬规则

```
┌──────────────────────── 公开仓库 sharkmd（MIT） ────────────────────────┐
│ src/pro/contract.ts     ProBridge 接口 + 能力枚举（纯类型，MIT）          │
│ src/pro/bridge.ts       单接缝：默认解析到 src/pro/noop.ts                │
│ src/pro/noop.ts         空实现：isEnabled=false / hasCapability=false     │
│ src/pro/bridge.test.ts  开源构建行为断言                                  │
│ vite.config.ts          @sharkmd/pro/bridge 别名 + 构建清单插件           │
│ scripts/verify-open-core.mjs  源码 / 产物扫描（CI 门禁）                  │
└───────────────────────────────┬────────────────────────────────────────┘
                                │ 构建期 SHARKMD_PRO_ENTRY（仅 Pro runner）
                                ▼
┌──────────────── 独立私有仓库 sharkmd-pro（闭源，DEP-11） ───────────────┐
│ src/bridge.ts           实现同一 ProBridge 契约，导出 getProBridge()      │
│ src/...                 模板引擎 / 中文排版 / 批量导出 / 授权校验等        │
│ server/...              订单、支付回调、对账、发码（服务端，不在客户端）    │
│ ci/                     Pro 专用 runner（持有签名与渠道凭证）              │
└────────────────────────────────────────────────────────────────────────┘
```

**三条硬规则**：

1. **单接缝**：开源树里允许引用 Pro 的位置只有一个 —— `@sharkmd/pro/bridge`。任何 `@sharkmd/pro/*` 的其他子路径、任何相对 import 到私有目录，扫描脚本一律判失败。
2. **默认 no-op**：不设置 `SHARKMD_PRO_ENTRY` 时，别名固定指向 `src/pro/bridge.ts` → `noop.ts`。开源构建在结构上拿不到 Pro 实现，而不是靠「记得别提交」。
3. **凭证不进开源树**：渠道密钥、签名私钥、`.env*`、`*.pem/p12/pfx/key` 由 `.gitignore` 排除，并由扫描脚本对已跟踪文件与工作区可见文件双重检查。Pro runner 用 CI secret 注入环境变量，不落盘到公开仓库。

## 四、构建期注入机制

| 项 | 开源构建（公开 CI / Release / 本地默认） | Pro 构建（私有 runner，DEP-11 就绪后） |
|---|---|---|
| 环境变量 | **禁止设置** `SHARKMD_PRO_ENTRY` | `SHARKMD_PRO_ENTRY=<私有仓库>/src/bridge.ts`（绝对路径） |
| Vite alias `@sharkmd/pro/bridge` | `src/pro/bridge.ts` | `SHARKMD_PRO_ENTRY` 指向的文件 |
| TypeScript paths | `src/pro/bridge.ts`（契约类型） | 私有仓库自带 tsconfig，paths 指向自己的 bridge |
| Vitest alias | 固定 `src/pro/bridge.ts`（开源仓库只测开源行为） | 私有仓库自带 vitest 配置 |
| 构建清单 | `dist/open-core-manifest.json`：`{"edition":"oss","proInjected":false,"bridge":"src/pro/bridge.ts"}` | `{"edition":"pro","proInjected":true,"bridge":"external"}` |
| 发布通道 | GitHub Releases（公开） | 私有流水线产物，不与公开产物混发 |

**注入守卫（vite.config.ts）**：私有入口必须是存在的文件，且**不得位于本仓库 `src/` 内**——防止有人图省事把 Pro 实现放进开源树再「注入」。不满足直接抛错终止构建。

**类型边界**：私有 `bridge.ts` 必须导出 `getProBridge(): ProBridge` 并满足开源 `contract.ts` 的接口。开源代码只依赖契约成员；私有实现若新增能力，应先在公开契约里加能力枚举，不能让开源侧引用私有专有符号（`tsc` 会在 Pro 仓库自检时报错）。

**sourcemap 风险**：仓库开启了 `build.sourcemap: true`。Pro 构建的 sourcemap 可能包含私有源码，因此 Pro 产物**不得上传公开 Release**；扫描脚本对 `dist/**/*.map` 同样检查私有标记与凭证特征。

## 五、可执行校验：`scripts/verify-open-core.mjs`

零依赖 Node ESM 脚本，CI 与本地同一套判定。用法：

```bash
node scripts/verify-open-core.mjs              # 源码侧（路径 + 内容 + .gitignore + 环境）
node scripts/verify-open-core.mjs --dist      # 追加 dist/ 产物与构建清单校验（构建后跑）
node scripts/verify-open-core.mjs --self-test # 扫描规则自检（合成正/负例，不落盘）
node scripts/verify-open-core.mjs --json      # 机器可读输出
node scripts/verify-open-core.mjs --dist --allow-pro  # 仅私有 Pro runner 使用
```

**检查项**：

| 类别 | 内容 |
|---|---|
| 环境 | 开源模式下若检测到 `SHARKMD_PRO_ENTRY` → 失败（防止公开 CI 误注入） |
| 路径（已跟踪 + 未忽略的未跟踪文件） | 禁止 `pro/`、`private/`、`secrets/`、`.env*`、私钥/证书扩展名、`*signing*` 材料进入仓库；`src/pro/**` 是公开接缝，显式白名单 |
| `.gitignore` | 必须包含 `pro/`、`.env*`、`*.pem`、`*.p12`、`*.pfx`、`*.key`、`secrets/` 等排除项 |
| 源码内容 | 扫描 `src/**`、`src-tauri/src/**` 与根配置：禁止 `__SHARKMD_PRIVATE__` 私有标记、私钥字面量、渠道凭证赋值、渠道名、资金业务动作键、Pro 实现符号、以及非 `bridge` 的 `@sharkmd/pro/*` 引用 |
| 白名单 | `src/telemetry/types.ts` 的 PII 禁用键是**字符串数组**（`'licenseKey'`、`'apiKey'` 等），不是实现；规则用「赋值 / 函数调用 / 业务动作键」精确匹配，不误伤 |
| 产物（`--dist`） | 必须有 `dist/open-core-manifest.json` 且开源模式 `proInjected === false`；扫描 `dist/**/*.{js,css,html,json,map}` 的私有标记与凭证特征 |
| 退出码 | 0 通过；1 有违规；2 参数或运行环境错误 |

**负例演练（TC-14b）**：`--self-test` 用合成字符串验证每条规则都能命中、干净字符串不命中；另可在工作区临时放一个含 `__SHARKMD_PRIVATE__` 的文件后跑脚本，确认非零退出并列出命中路径（演练后删除）。

## 六、CI / Release 门禁落点

| 工作流 | 步骤 | 命令 | 作用 |
|---|---|---|---|
| `ci.yml` build-test | 安装依赖后 | `node scripts/verify-open-core.mjs` | 源码侧门禁，任何 PR 先过边界 |
| `ci.yml` build-test | `tauri build --debug` 之后 | `node scripts/verify-open-core.mjs --dist` | 产物侧门禁（`beforeBuildCommand: pnpm build` 会生成 dist 与构建清单） |
| `release.yml` build | `tauri build` 之后、上传 artifact 之前 | `node scripts/verify-open-core.mjs --dist` | 公开 Release 前的最后一道闸；失败即阻断发布 |

> 公开 CI 里 **`pnpm lint` 仍是 `continue-on-error: true`**，但 open-core 校验步骤**不是**，它必须硬失败。

## 七、贡献者与密钥规则

- 贡献者只需开源仓库即可 `pnpm install && pnpm test && pnpm build`；不需要任何私有凭证，也不会遇到「找不到 Pro 模块」。
- 禁止提交：`.env*`、`*.pem/p12/pfx/key`、`secrets/`、渠道回调凭证、签名私钥、Pro 实现源码。
- 需要新增 Pro 能力时：**先改公开契约（`src/pro/contract.ts`）加能力枚举 → 再在私有仓库实现**。开源侧功能判断只走 `bridge.hasCapability(...)`，禁止 `import` 私有路径。
- 公开仓库的 Issue / PR / 日志里禁止粘贴激活码、订单号与渠道流水号。

## 八、残留风险与如实说明

| 风险 | 说明与应对 |
|---|---|
| MIT 核心被 fork 后自行实现同类 Pro 功能 | open-core 的固有代价，护城河是商标、迭代速度、模板资产与信任，不是代码保密；见 roadmap 第六章 |
| 私有实现被人手工复制进开源 PR | 单接缝 + 扫描脚本 + code review 三层；脚本只做「可自动发现」的部分，不宣称能防住所有人为泄露 |
| Pro 构建产物误上传公开 Release | Release 门禁 + 构建清单 + 私有 runner 与公开 runner 物理分离 |
| sourcemap 泄露私有源码 | Pro 产物不外发；扫描覆盖 `.map` |
| 离线激活码被逆向 | 已接受风险（RK-11），禁止因此引入强制联网校验 |

## 九、验收与后续

- **TC-14b（本轮已落地）**：`node scripts/verify-open-core.mjs --dist` 在开源构建后退出码 0；注入负例后非零退出并列出命中项；CI / Release 两步门禁生效。
- **DEP-11（未就绪，阻塞 v1.0 开工）**：建立独立私有仓库 `sharkmd-pro` 与其 runner，注入凭证与签名材料。在此之前**不写任何订单 / 授权 / 支付 / 模板引擎实现代码**，开源树只保留契约与空实现。
- **状态机与资金链路（FS-01 / FS-02）**：定义已回写 PRD v1.1 与 roadmap 第八章；实现归私有仓库服务端，不在本仓库。
- **复核时机**：每次新增 `src/` 子目录、修改 `vite.config.ts` 别名、或改动 CI/Release 工作流时，重跑源码侧与产物侧校验。

---

**合规说明**：本文为工程隔离设计，MIT 授权范围、商标边界、依赖许可证兼容性与闭源分发合规需由专业法务确认；方案不宣称能替代法务审查。
