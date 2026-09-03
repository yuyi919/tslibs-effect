import { dirname } from "node:path";
import * as NodeUrl from "node:url";
import { lazy } from "@yuyi919/shared-proto/Functions";
import * as Eff from "effect/Effect";
import { Path, TypeId } from "effect/Path";
import { BadArgument } from "effect/PlatformError";
import { identity } from "es-toolkit";
import { CwdStack, makePathe, Pathe } from "../../../utils/pathe/effect.js";
import { CurrentWorkingDirectory } from "../Cwd.js";

export const getPathe = /**#__PURE__**/ lazy(() =>
  Eff.gen(function* () {
    let cwd = yield* CurrentWorkingDirectory;
    return yield* makePathe(() => cwd);
  })
);

export type { CwdStack, Pathe };

export const makePath = /**#__PURE__**/ lazy(() =>
  Eff.gen(function* () {
    const p = yield* getPathe();
    const { cwd, cwdOrigin, setCwd, unsetCwd } = p;
    return identity<Path & { pathe: Pathe } & Pick<Pathe, keyof CwdStack>>({
      [TypeId]: TypeId,
      pathe: p,
      cwd,
      cwdOrigin,
      setCwd,
      unsetCwd,
      basename: p.basename,
      dirname: (path) => p.normalize(dirname(path)),
      extname: p.extname,
      format: p.format,
      isAbsolute: p.isAbsolute,
      join: (...path) => p.join(...path),
      normalize: p.normalize,
      parse: p.parse,
      relative: (from, to) => p.relative(from, to),
      resolve: (...path) => p.resolve(...path),
      sep: p.sep,
      toNamespacedPath: p.toNamespacedPath,
      fromFileUrl: (url: URL): Eff.Effect<string, BadArgument> =>
        Eff.try({
          try: () => NodeUrl.fileURLToPath(url),
          catch: (cause) => catchU("fromFileUrl", cause),
        }),
      toFileUrl: (path: string): Eff.Effect<URL, BadArgument> =>
        Eff.try({
          try: () => NodeUrl.pathToFileURL(path),
          catch: (cause) => catchU("toFileUrl", cause),
        }),
    });
  })
);
function catchU(method: keyof Path, cause: unknown) {
  return badArgument({
    module: "Path",
    method,
    cause,
  });
}

export function badArgument(options: {
  readonly module: string;
  readonly method: string;
  readonly description?: string | undefined;
  readonly cause?: unknown;
}): BadArgument {
  return new BadArgument(options);
}
