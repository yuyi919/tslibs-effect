/**
 * @since 1.0.0
 */

import { lazy } from "@yuyi919/shared-proto/Functions";
import { Effect } from "effect";
import { FileSystem } from "effect/FileSystem";
import * as Layer from "effect/Layer";
import { proxyWithDefaultLayer } from "../ServiceProxy.js";
import { makeOfficialFileSystem } from "./factory.js";
import { Path } from "./Path.js";
import { BackendPlatformProvider } from "./Platform.js";

/**
 * @since 1.0.0
 * @category Layers
 */
export const layerRealFs: () => Layer.Layer<FileSystem | Path> = lazy(() =>
  makeLayer({ path: Path.layer })
);

export { BackendPlatformProvider };

export function makeLayer<E = never, R = never>({
  cwd,
  path,
}: {
  cwd?: string;
  path?: Path | Layer.Layer<Path, E, R> | Effect.Effect<Path, E, R>;
} = {}) {
  return Layer.effect(FileSystem, makeOfficialFileSystem(cwd)).pipe(
    Layer.provideMerge(
      path
        ? Layer.isLayer(path)
          ? (path as Layer.Layer<Path>)
          : Effect.isEffect(path)
            ? Layer.effect(Path, path)
            : Layer.succeed(Path, path as Path)
        : Path.layer
    )
  );
}

const fs = /*#__PURE__*/ proxyWithDefaultLayer(FileSystem, layerRealFs());
type fs = FileSystem;

export { fs as FileSystem };
