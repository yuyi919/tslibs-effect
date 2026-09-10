# `@yuyi919/tslibs-effect` — 项目私有 effect 扩展层

`tslibs/effect`（git subtree，`subtree:push/pull:tslibs-effect`，发布名 `@yuyi919/tslibs-effect`）是对官方 `effect` 的便利再导出 + 项目私有封装。**不是**另一个 Effect 实现——官方 `effect` 提供语言内核，`@yuyi919/tslibs-effect` 在其上补测试基建、平台 FS/Path 服务和类式服务实现工具。

## 与官方 `effect` 的分工

| 场景 | 用哪个 |
|------|--------|
| 纯 Effect 逻辑（`Effect.gen`、`Data`、`Context`、`Schema`、`Layer`、`PlatformError`） | 官方 `effect` |
| Effect 测试（bun:test） | `@yuyi919/tslibs-effect/BunTester` |
| 真实/内存 FileSystem + Path 层 | `@yuyi919/tslibs-effect/Backend`（`layerRealFs`/`makeLayer`/`InMemory`） |
| 类式服务实现（生命周期 + 静态缓存 layer） | `@yuyi919/tslibs-effect/ServiceProxy` + `libs/decorators` |
| 简写 Effect API（`X.gen`/`X.all`/`X.cached`） | `@yuyi919/tslibs-effect/Effect` |

## 子路径模块地图

- **主入口** `@yuyi919/tslibs-effect` — Effect 再导出（如 `dotenv.ts` 的 `import { Effect } from "@yuyi919/tslibs-effect"`，搭配官方 `effect` 的 `Data`/`PlatformError` 混用）。
- **`/BunTester`** — bun:test 的 Effect 测试适配：`layer` / `layerLive` / `it.effect` / `gen` / `scopedGen` / `waitFor` / `flakyTest` / `prop` / `afterAll`/`beforeAll`/`describe`/`expect`。用法见 [buntester.md](buntester.md)。
- **`/Backend`** — 平台服务层：`FileSystem`、`Path`、`layerRealFs()`、`makeLayer()`、`InMemory`、`CurrentWorkingDirectory`、`BackendPlatformProvider`、`PlatformError`、`PathClass`。内部实现位于 `internal/libs/FileSystem/`（`Backend.ts`/`Cwd.ts`/`MemFs.ts`/`Path.ts`/`Platform.ts`/`factory.ts`）。
- **`/Effect`** — 简写 API：`X.gen`、`X.all`（`{ concurrency }`）、`X.cached`、`X.succeed`、`X.map`、`X.tryEvaluate`、`X.orDie` 等（`GracefulFileSystem.ts` 用 `import * as X from "@yuyi919/tslibs-effect/Effect"`）。
- **`/Layer`** — Layer 工具：`LayerX.effect`、`provide`/`provideMerge`、`makeCompute`、`effectDiscard`、`context`、`succeed`。
- **`/ServiceProxy`** — `WrapClass`（把 `Context.Service` + 工厂类合成为带静态成员的类）、`proxyWithDefaultLayer`（带默认 layer 的 service 代理，`Backend.ts` 里 `FileSystem` 的导出方式）。
- **`/libs/decorators`** — `Memoize`（静态 getter 结果缓存，`GracefulFileSystem.layer`/`layerReal`/`defaultLayer` 用）。
- **`/effect-next`** — 聚合导出 `Effect`/`Context`/`Layer`/`TxRef`/`TestClock`。[INFERENCE：完整导出清单未逐一核对；见 `buntester.md` 的 Core Imports 示例]

## 平台包内的转发约定

`@internal/platform` 的 `fs/foundation`、`env/foundation` 只是 `tslibs-effect/Backend` 的转发层：

```ts
// packages/internal/platform/src/fs/foundation/index.ts
export { Backend, BackendPlatformProvider, CurrentWorkingDirectory,
  FileSystem, InMemory, layerRealFs, makeLayer, Path, PlatformError } from "@yuyi919/tslibs-effect/Backend";
```

包内消费方优先从 `foundation` 导入，跨包消费走 `@internal/platform/fs/...` 子路径。

## 选择指引（参考实现）

- 写 Effect 测试 → `BunTester.layer(live)("...", ({ effect: it }) => ...)`；真实 FS 测试用 `GracefulFileSystem.layerReal`（见 `fs.spec.ts`、`env/dotenv.test.ts`）。
- 需要 FileSystem/Path 真实或内存实现 → `Backend` 的 `layerRealFs()` / `makeLayer()` / `InMemory.layerMemWithMount`（见 `memfs.spec.ts`）。
- 实现带生命周期 + 静态缓存 layer 的类式服务 → `ServiceProxy.WrapClass` + `@Memoize` 静态 getter（模板：`GracefulFileSystem`）。
- 需要当前工作目录/平台信息 → `CurrentWorkingDirectory` / `BackendPlatformProvider`。
