import { dirname } from "node:path";
import * as NodeUrl from "node:url";
import { lazy } from "@yuyi919/shared-proto/Functions";
import * as Eff from "effect/Effect";
import * as PathNS from "effect/Path";

type Path = PathNS.Path;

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
    const baseImpl = {
      cwd,
      cwdOrigin,
      setCwd,
      unsetCwd,
      basename: p.basename,
      dirname: (path: string) => p.normalize(dirname(path)),
      extname: p.extname,
      format: p.format,
      isAbsolute: p.isAbsolute,
      join: (...path: string[]) => p.join(...path),
      normalize: p.normalize,
      parse: p.parse,
      relative: (from: string, to: string) => p.relative(from, to),
      resolve: (...path: string[]) => p.resolve(...path),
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
    };
    return identity<Path & { pathe: Pathe } & Pick<Pathe, keyof CwdStack>>({
      ...PathNS.make(baseImpl),
      pathe: p,
      cwd,
      cwdOrigin,
      setCwd,
      unsetCwd,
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
