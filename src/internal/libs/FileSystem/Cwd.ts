import { isFn } from "@yuyi919/shared-proto/JsTypes";
import { Effect, Layer } from "effect";
import * as Context from "../../../core/context.js";
import * as p from "../../utils/pathe/index.js";

const defaultCwd = () => p.normalize(process.cwd().replace(/\\/g, "/"));
const Tag = /**#__PURE__**/ Context.Reference<Effect.Effect<string | null>>(
  "@backend/CurrentWorkingDirectory",
  {
    defaultValue: () => Effect.sync(defaultCwd),
  }
);
export const CurrentWorkingDirectory = /**#__PURE__**/ Object.assign(
  Effect.suspend(() =>
    Effect.flatten(Effect.service(Tag)).pipe(
      Effect.map((cwd) => cwd ?? defaultCwd())
    )
  ),
  {
    defaultCwd,
    use<A, E, R>(fn: (cwd: string) => Effect.Effect<A, E, R>) {
      return Effect.flatMapEager(CurrentWorkingDirectory, fn);
    },
    useSync<A>(fn: (cwd: string) => A) {
      return Effect.mapEager(CurrentWorkingDirectory, fn);
    },
    layerWith(inject: (() => Effect.Effect<string>) | Effect.Effect<string>) {
      return Layer.succeed(
        Tag,
        (isFn(inject)
          ? Effect.suspend(inject)
          : inject) as Effect.Effect<string>
      );
    },
    layer(inject: (() => string) | string) {
      return Layer.succeed(
        Tag,
        isFn(inject) ? Effect.sync(inject) : Effect.succeed(inject)
      );
    },
  }
);
