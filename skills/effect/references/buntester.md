# BunTester Effect Testing

BunTester is a `bun:test`-native wrapper for testing Effect code. It provides `it.effect`, `it.live`, `it.gen`, `waitFor`, and `layer` helpers that align with `@effect/vitest` but are built for Bun.

## Core Imports

```ts
import { Effect, Context, Layer, TxRef, TestClock } from "@yuyi919/tslibs-effect/effect-next";
import { describe, expect, it, layer, waitFor } from "@yuyi919/tslibs-effect/BunTester";
```

## Writing Tests

### 1. `it.effect` — Standard Effect Test (Recommended)

Provides `TestClock`, `TestConsole`, and `Scope` automatically. Use for almost all Effect tests.

```ts
describe("基础功能", () => {
  it("普通同步测试", () => {
    expect(1 + 1).toBe(2);
  });

  it.effect("测试一个 Effect", () =>
    Effect.gen(function* () {
      const result = yield* Effect.succeed(42);
      expect(result).toBe(42);
    }),
  );

  it.effect.skip("跳过这个 Effect 测试", () => Effect.fail("不会执行到这里"));
});
```

**Time control with TestClock:**

```ts
it.effect("时间控制测试", () =>
  Effect.gen(function* () {
    let executed = false;
    const fiber = yield* Effect.sleep("10 seconds").pipe(
      Effect.tap(() => { executed = true; }),
      Effect.fork,
    );

    yield* TestClock.adjust("10 seconds");
    expect(executed).toBe(true);
  }),
);
```

### 2. `it.live` — Real-World Effect Test

No `TestClock` or `TestConsole` interception. Use for real HTTP calls, real delays, etc.

```ts
it.live("真实的延迟测试", () =>
  Effect.gen(function* () {
    const start = Date.now();
    yield* Effect.sleep("100 millis");
    const end = Date.now();
    expect(end - start).toBeGreaterThanOrEqual(100);
  }),
);
```

### 3. `it.flakyTest` — Retry Flaky Tests

```ts
it.effect("不稳定的测试", () =>
  it.flakyTest(
    Effect.gen(function* () {
      const result = yield* unstableCall();
      expect(result).toBe("ok");
    }),
    "5 seconds", // retry within 5 seconds
  ),
);
```

### 4. `it.gen` / `it.scopedGen` — Sugar Over `it.effect` + `Effect.gen`

```ts
// Standard: it.effect + Effect.gen
it.effect("普通的写法", () =>
  Effect.gen(function* () {
    expect(yield* Effect.succeed(1)).toBe(1);
  }),
);

// Sugar: it.gen (equivalent to above)
it.gen("更清爽的写法", function* () {
  expect(yield* Effect.succeed(1)).toBe(1);
});

// Scoped sugar
it.scopedGen("带作用域的更清爽的写法", function* () {
  // ...
});
```

## Dependency Injection with Layer

Use `layer()` at the top level or `it.layer()` inside a block to inject dependencies.

```ts
class Database extends Context.Tag("Database")<
  Database,
  { query: () => Effect.Effect<string> }
>() {}

const LiveDatabase = Layer.succeed(
  Database,
  Database.of({ query: () => Effect.succeed("data") }),
);

// Top-level layer
layer(LiveDatabase)("测试数据库相关功能", (it) => {
  it.effect("执行查询", () =>
    Effect.gen(function* () {
      const db = yield* Database;
      const result = yield* db.query();
      expect(result).toBe("data");
    }),
  );

  // Nested layers
  it.layer(SomeOtherLayer)("嵌套层", (it) => {
    // use nested (it) here, not the outer one
  });
});
```

**Important:** Inside `layer()`, always use the injected `(it)` parameter, not the imported global `it`.

### `BunTester.layer` — 顶层共享 Runtime（真实服务测试首选）

`layer` / `layerLive`（namespace 的 `BunTester.layer` 与 named 的 `import { layer }` 是同一个函数）每次调用新建一个 `ManagedRuntime`（beforeAll 构建、afterAll dispose）。一次构建、多个 `describe` 共用；`fs.spec.ts` / `dotenv.test.ts` 均用 namespace 写法：

```ts
import { describe, expect } from "bun:test";
import * as BunTester from "@yuyi919/tslibs-effect/BunTester";
import { Effect } from "effect";
import { GracefulFileSystem } from "../fs/index.js";

const live = GracefulFileSystem.layerReal;

BunTester.layer(live)("GracefulFileSystem", ({ effect: it }) => {
  describe("group 1", () => {
    it(
      "should do something",
      Effect.gen(function* () {
        const fs = yield* GracefulFileSystem;
        const tmp = yield* fs.makeTempDirectoryScoped();
        yield* fs.writeFileString(fs.Path.join(tmp, "a.txt"), "hello");
        expect(yield* fs.readFileString(fs.Path.join(tmp, "a.txt"))).toBe(
          "hello",
        );
      }),
    );
  });
});
```

写法说明：

- 回调参数是 `MethodsNonLive<R>`，`({ effect: it })` **只是解构**：解构出的 `it` 就是对象上的 `.effect` 方法本身，`it("x", effect)` ≡ `it.effect("x", effect)`，传 `(it) => it.effect(...)` 完全等价。
- `it.effect` / 解构 `it` 接收 **`Effect` 值或返回 Effect 的函数**，二者皆可：`it("x", Effect.gen(...))` 或 `it("x", () => Effect.gen(...))`。
- 每个测试自动 `Effect.scoped` + `Effect.provide(context)`：`makeTempDirectoryScoped()`、`Effect.addFinalizer()` 等作用域资源在测试结束自动回收，**无需 beforeEach/afterAll 清理**。
- 默认 merge `TestEnv`（TestConsole + TestClock）。真实 IO（FS/网络/时间）需排除测试服务时用 `layerLive` 或 `excludeTestServices: true`。
- `TestLayerOptions`：`{ beforeAll?, afterAll?, excludeTestServices?, memoMap?, timeout? }`；`beforeAll`/`afterAll` 是 `Effect.Effect<unknown, unknown, R>`，可访问 layer 提供的服务。
- 嵌套层用注入的 `it.layer(nestedLayer)("...", (it) => ...)`，禁用全局 `it`。
- 真实 FS 测试：`const live = GracefulFileSystem.layerReal;`（提供 `FileSystem | Path | GracefulFileSystem`），测试内 `yield* GracefulFileSystem` 取服务，参考 `packages/internal/platform/src/fs/fs.spec.ts`、`src/env/dotenv.test.ts`。

陷阱：

- 全局 `console.warn` / `console.log` **不受 TestConsole 拦截**（TestConsole 只替换 `Console` service）；对全局 console 断言仍用 `vi.spyOn(console, "warn")` + `Effect.addFinalizer(() => Effect.sync(() => spy.mockRestore()))`。
- 拿到注入的 `it` 后，内部 `describe` 块里继续用它，不要 import 全局 `it`（顶层全局 `it.effect` 只提供 TestEnv，不含你的 layer）。

## Concurrency Testing with `waitFor`

Poll STM/Ref state without busy-waiting. Uses `Effect.txRetry` under the hood.

```ts
it.gen("测试并发事务", function* () {
  const counter = yield* TxRef.make(0);

  yield* Effect.fork(
    Effect.sleep("100 millis").pipe(
      Effect.andThen(TxRef.update(counter, (n) => n + 1)),
    ),
  );

  yield* waitFor(counter, (val) => {
    if (val !== 1) throw new Error("not ready");
  });

  expect(yield* TxRef.get(counter)).toBe(1);
});
```

## Differences from @effect/vitest

If migrating from `@effect/vitest`, see [vitest-migration-guide.md](vitest-migration-guide.md) (same directory) for full details. Key changes:

| Feature | @effect/vitest | BunTester |
|---------|---------------|-----------|
| Property test cases | `it.effect.for` | `it.effect.each` |
| Expected failure | `it.fails()` | `it.fails` |
| TestContext (`ctx`) | Full object | Stub `{}` (do not rely on) |
| `addEqualityTesters` | Supported | Removed |
| `describeWrapped` | Supported | Removed; use `layer()` instead |
| `it.prop` Schema fallback | Supported | Throws `"Schemas are not supported yet"`; use `it.effect.prop` |

## Common Pitfalls

1. **Always use `it.effect` (or `it.gen`) for Effect tests.** Returning a raw Effect from `it()` will not be executed by `bun:test`.
2. **Inside `layer()`, use the injected `it` parameter.** The global `it` is not bound to the Layer context.
3. **Do not rely on TestContext injection.** Bun's `bun:test` provides limited context access; BunTester stubs it as `{}`.
4. **For property testing with Schemas, use `it.effect.prop`.** The global `it.prop` fallback does not support Schema-to-Arbitrary conversion yet.
