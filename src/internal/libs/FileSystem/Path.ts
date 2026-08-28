import { layer as layerNodePath } from "@effect/platform-node-shared/NodePath";
import { lazy } from "@yuyi919/shared-proto/Functions";
import { Path as PlatformPath } from "effect/Path";
import * as Eff from "../../../core/effect.js";
import * as Layer from "../../../core/layer.js";
import { proxyWithDefaultLayer } from "../ServiceProxy.js";
export type PathClass = typeof Path;

/**@deprecated */
export type PathNode = PlatformPath;
/**@deprecated */
export const PathNode = /*#__PURE__*/ lazy(() =>
  Object.assign(
    proxyWithDefaultLayer(
      PlatformPath,
      Layer.unwrap(
        Eff.mapEager(
          Eff.tryEvaluate(
            () => import("@effect/platform-node-shared/NodePath")
          ).catchAlt((e) =>
            Eff.dieMessage(
              `An error occurred while loading the ${PlatformPath.key}(node:path): ` +
                e
            )
          ),
          (_) => _.layer
        )
      )
    ),
    {
      layer: layerNodePath,
    }
  )
);

const makePathe = Eff.suspend(() =>
  Eff.flatMapEager(
    Eff.tryEvaluate(() => import("./internal/pathe.js")).catchAlt((e) =>
      Eff.dieMessage(
        `An error occurred while loading the ${PlatformPath.key}(pathe): ` + e
      )
    ),
    (_) => _.makePath()
  )
);
const layerPathe = /*#__PURE__*/ Layer.effect(PlatformPath, makePathe);

export type Path = PlatformPath;
export const Path = /*#__PURE__*/ Object.assign(
  proxyWithDefaultLayer(PlatformPath, layerPathe),
  {
    TAG: PlatformPath,
    layer: layerPathe,
    make: makePathe,
  }
);
