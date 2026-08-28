/**
 * @since 4.0.0
 */

import type { Buffer } from "node:buffer";
import { lazy } from "@yuyi919/shared-proto/Functions";
import { Cause, Stream } from "effect";
import * as Context from "effect/Context";
import { FileSystem } from "effect/FileSystem";
import * as Layer from "effect/Layer";
import { fromEntries } from "effect/Record";
import { type IFs, memfs, type Volume } from "memfs";
import * as Eff from "../../../Effect.js";
import { normalizeWindowsPath } from "../../utils/pathe/_internal.js";
import { CurrentWorkingDirectory } from "./Cwd.js";
import { makeOfficialFileSystem } from "./factory.js";
import { Path } from "./Path.js";
import { BackendPlatformProvider } from "./Platform.js";

export { type IFs, memfs, type Volume };

/**
 * @category Layers
 */
export const layerMemWithMount = (
  options: {
    cwd?: string;
    mount?: NestedDirectoryJSON | Eff.t<NestedDirectoryJSON>;
  } = {}
): Layer.Layer<FileSystem | Path> => {
  return Layer.unwrap(
    Eff.gen(function* () {
      const backend = yield* Eff.flatten(MemFsInitializeMount);
      const { cwd = backend.cwd, mount } = options.mount
        ? {
            cwd: options.cwd,
            mount: yield* Eff.isEffect(options.mount)
              ? options.mount
              : Eff.from(options.mount),
          }
        : backend;
      return Layer.effect(
        FileSystem,
        Eff.gen(function* () {
          const { fs, vol } = memfs(
            {
              [cwd]: mount,
              tmp: {},
            },
            {}
          );
          return yield* makeOfficialFileSystem(cwd).pipe(
            Eff.provide(
              layerMemBackend({
                fs,
                vol,
                tmpdir: () => "/tmp",
                cwd,
              })
            )
          );
        })
      ).pipe(
        Layer.provideMerge(Path.layer),
        Layer.provideMerge(CurrentWorkingDirectory.layer(cwd))
      );
    })
  );
};

export interface BackendMemoryFSOptions {
  fs: IFs;
  vol: Volume;
  tmpdir?: () => string;
  cwd?: string;
}

/**
 * @category Layers
 */
export const layerMemWith = (
  deps: BackendMemoryFSOptions
): Layer.Layer<FileSystem | Path, never, never> =>
  Layer.effect(
    FileSystem,
    makeOfficialFileSystem(
      deps.cwd?.startsWith(".") ? "/" + deps.cwd.slice(1) : deps.cwd
    )
  ).pipe(Layer.provide(layerMemBackend(deps)), Layer.provideMerge(Path.layer));

export function layerMemBackend(options: BackendMemoryFSOptions) {
  return layerMemWithoutBackend().pipe(
    Layer.provide(Layer.succeed(MemFsBackend, options))
  );
}

export const layerMemWithoutBackend = /**#__PURE__**/ lazy(() =>
  Layer.effect(
    BackendPlatformProvider,
    Eff.gen(function* () {
      const deps = yield* MemFsBackend;
      return yield* BackendPlatformProvider.make({
        fs: deps.fs as never,
        os: {
          tmpdir:
            deps.tmpdir ??
            (() => deps.vol.mkdtempSync("tmp").toString("utf-8")),
          homedir:
            deps.homedir ??
            (() => deps.vol.mkdtempSync("home").toString("utf-8")),
        },
      });
    })
  )
);

export type MemFsBackend = {
  fs: IFs;
  vol: Volume;
  tmpdir?: () => string;
  homedir?: () => string;
};

/**
 * @since 1.0.0
 * @category Layers
 */
export const MemFsBackend = /**#__PURE__**/ Context.Service<
  MemFsBackend,
  MemFsBackend
>("@tslibs/effect/internal/FileSystem/MemFsBackend");

/**
 * @since 1.0.0
 * @category Layers
 */
export class MemFsInitializeMount extends /**#__PURE__**/ Context.Reference<
  Eff.t<{
    mount: NestedDirectoryJSON;
    cwd: string;
  }>
>("@tslibs/effect/internal/FileSystem/MemFsInitializeMount", {
  defaultValue: () => Eff.succeed({ mount: {}, cwd: "/memory" }),
}) {
  static fromBunGlob(glob: Bun.Glob, cwd = process.cwd()) {
    return Layer.sync(MemFsInitializeMount, () =>
      Eff.gen(function* () {
        const globs = Stream.fromAsyncIterable(
          glob.scan({
            cwd: import.meta.dirname,
            absolute: true,
          }),
          (error) =>
            new Cause.UnknownError(
              error,
              (error as Error).message ?? String(error)
            )
        ).pipe(Stream.catch((e) => Stream.empty));
        const kv = yield* globs.pipe(
          Stream.mapEffect((path) =>
            Eff.promise(() =>
              import("node:path").then((_) =>
                normalizeWindowsPath(_.relative(cwd, path))
              )
            ).pipe(
              // Effect.tap((rel) => Console.log(path, rel)),
              Eff.flatMap((path) =>
                Eff.all([
                  Eff.succeed(path),
                  Eff.promise(() => Bun.file(path).text()),
                ])
              )
            )
          ),
          Stream.runCollect
        );
        return {
          cwd,
          mount: fromEntries(kv) as NestedDirectoryJSON,
        };
      })
    );
  }
}

export type DirectoryContent = string | Buffer | null;
export interface DirectoryJSON<T extends DirectoryContent = DirectoryContent> {
  [key: string]: T;
}
export interface NestedDirectoryJSON<
  T extends DirectoryContent = DirectoryContent,
> {
  [key: string]: T | NestedDirectoryJSON;
}
