import { Cache, Exit, SynchronizedRef } from "effect";
import * as core from "effect/Effect";
import { type Equivalence } from "effect/Equivalence";
import { identity } from "effect/Function";
import { Effect } from "../../effect-next.js";
import * as Option from "../option.js";

/**
 *
 * @param f
 * @param eq
 * @returns
 * @since 2.0.0
 * @category Caching
 */
export const cachedFunction = <A, B, E, R>(
  f: (a: A) => Effect<B, E, R>,
  eq?: Equivalence<A>
): Effect<(a: A) => Effect<B, E, R>> => {
  return core.gen(function* () {
    const cache = yield* Cache.make({
      lookup: f,
      capacity: eq ? 1 : Infinity,
      requireServicesAt: "lookup",
    });
    const equals = eq;
    if (equals) {
      const none = Option.none<{ key: A; a: B }>();
      type CH = Option.Option<{ key: A; a: B }>;
      type CE = [Exit.Exit<B, E>, CH];
      const kv: SynchronizedRef.SynchronizedRef<CH> =
        yield* SynchronizedRef.make(none);
      return (key) =>
        core.gen(function* () {
          const called = yield* SynchronizedRef.modifyEffect(kv, (called) =>
            core.gen(function* () {
              if (Option.isNone(called) || !equals(called.value.key, key)) {
                return yield* Cache.get(cache, key).pipe(
                  core.matchCause({
                    onSuccess: (a) =>
                      identity<CE>([
                        Exit.succeed(a),
                        Option.isSome(called) && a !== called.value
                          ? called
                          : Option.some({ key, a }),
                      ]),
                    onFailure: (cause) =>
                      identity<CE>([Exit.failCause(cause), none]),
                  })
                );
              }
              return [Exit.succeed(called.value.a), called];
            })
          );
          return Exit.isFailure(called)
            ? yield* core.failCause(called.cause)
            : called.value;
        });
    }
    return (a) => Cache.get(cache, a);
  });
};
