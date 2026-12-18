import { isFn } from "@yuyi919/shared-proto/JsTypes";
import { type Cause, Context } from "effect";
import type { Effect } from "effect/Effect";
import * as core from "effect/Effect";
import { map, service } from "effect/Effect";
import { type LazyArg } from "effect/Function";
import type { Scope } from "effect/Scope";
import type {
  Contravariant,
  Covariant,
  NoExcessProperties,
} from "effect/Types";
import { deepAssignUnsafe } from "../_helper.js";
import { CurrentConcurrency } from "../context.js";
import { from } from "../effect.js";
import * as LayerX from "../layer.js";

const KDefaultWithoutDependencies = "DefaultWithoutDependencies";

/**
 * @internal
 */
export const EffectTypeId = "~effect/Effect";
export type EffectTypeId = typeof EffectTypeId;

/**
 * @since 2.0.0
 * @category Models
 */
export declare namespace Tag {
  /**
   * @since 2.0.0
   * @category Models
   */
  export interface ProhibitedType {
    Service?: `property "Service" is forbidden`;
    Identifier?: `property "Identifier" is forbidden`;
    _op?: `property "_op" is forbidden`;
    of?: `property "of" is forbidden`;
    context?: `property "context" is forbidden`;
    key?: `property "key" is forbidden`;
    stack?: `property "stack" is forbidden`;
    name?: `property "name" is forbidden`;
    pipe?: `property "pipe" is forbidden`;
    use?: `property "use" is forbidden`;
  }

  /**
   * @since 2.0.0
   * @category Models
   */
  export type AllowedType =
    | (Record<PropertyKey, any> & ProhibitedType)
    | string
    | number
    | symbol;

  /**
   * @since 3.9.0
   * @category Models
   */
  export type Proxy<Self, Type> = {
    [k in keyof Type as Type[k] extends (
      ...args: infer Args extends ReadonlyArray<any>
    ) => infer Ret
      ? ((...args: Readonly<Args>) => Ret) extends Type[k]
        ? k
        : never
      : k]: Type[k] extends (
      ...args: infer Args extends ReadonlyArray<any>
    ) => Effect<infer A, infer E, infer R>
      ? (...args: Readonly<Args>) => Effect<A, E, Self | R>
      : Type[k] extends (
            ...args: infer Args extends ReadonlyArray<any>
          ) => Promise<infer A>
        ? (...args: Readonly<Args>) => Effect<A, Cause.UnknownError, Self>
        : Type[k] extends (
              ...args: infer Args extends ReadonlyArray<any>
            ) => infer A
          ? (...args: Readonly<Args>) => Effect<A, never, Self>
          : Type[k] extends Effect<infer A, infer E, infer R>
            ? Effect<A, E, Self | R>
            : Effect<Type[k], never, Self>;
  };
}

/**
 * @since 3.9.0
 * @category Context
 */
export declare namespace Service {
  /**
   * @since 3.9.0
   */
  export interface ProhibitedType {
    Service?: `property "Service" is forbidden`;
    Identifier?: `property "Identifier" is forbidden`;
    Default?: `property "Default" is forbidden`;
    DefaultWithoutDependencies?: `property "DefaultWithoutDependencies" is forbidden`;
    _op_layer?: `property "_op_layer" is forbidden`;
    _op?: `property "_op" is forbidden`;
    of?: `property "of" is forbidden`;
    make?: `property "make" is forbidden`;
    context?: `property "context" is forbidden`;
    key?: `property "key" is forbidden`;
    stack?: `property "stack" is forbidden`;
    name?: `property "name" is forbidden`;
    pipe?: `property "pipe" is forbidden`;
    use?: `property "use" is forbidden`;
    _tag?: `property "_tag" is forbidden`;
  }

  /**
   * @since 3.9.0
   */
  export type AllowedType<Key extends string, Make> =
    MakeAccessors<Make> extends true
      ? Record<PropertyKey, any> & {
          readonly [K in Extract<
            keyof MakeService<Make>,
            keyof ProhibitedType
          >]: K extends "_tag" ? Key : ProhibitedType[K];
        }
      : Record<PropertyKey, any> & { readonly _tag?: Key };

  /**
   * @since 3.9.0
   */
  export type Class<Self, Key extends string, Make> = {
    "~proxy": Tag.Proxy<Self, MakeService<Make>>;
    new (
      _: MakeService<Make>
    ): MakeService<Make> & {
      readonly _tag: Key;
    };
    readonly use: <X>(
      body: (_: Self) => X
    ) => [X] extends [Effect<infer A, infer E, infer R>]
      ? Effect<A, E, R | Self>
      : [X] extends [PromiseLike<infer A>]
        ? Effect<A, Cause.UnknownError, Self>
        : Effect<X, never, Self>;
    readonly make: (_: MakeService<Make>) => Self;
  } & Context.Service<Self, Self> &
    Effect<Self, never, Self> & {
      key: Key;
    } & (MakeAccessors<Make> extends true
      ? Tag.Proxy<Self, MakeService<Make>>
      : {}) & {
      readonly layer: HasArguments<Make> extends true
        ? (
            ...args: MakeArguments<Make>
          ) => LayerX.t<Self, MakeError<Make>, MakeContext<Make>>
        : LayerX.t<Self, MakeError<Make>, MakeContext<Make>>;

      readonly defaultLayer: HasArguments<Make> extends true
        ? (
            ...args: MakeArguments<Make>
          ) => LayerX.t<
            Self,
            MakeError<Make> | MakeDepsE<Make>,
            Exclude<MakeContext<Make>, MakeDepsOut<Make>> | MakeDepsIn<Make>
          >
        : LayerX.t<
            Self,
            MakeError<Make> | MakeDepsE<Make>,
            Exclude<MakeContext<Make>, MakeDepsOut<Make>> | MakeDepsIn<Make>
          >;
    } & (MakeDeps<Make> extends never
      ? {
          readonly Default: HasArguments<Make> extends true
            ? (
                ...args: MakeArguments<Make>
              ) => LayerX.t<Self, MakeError<Make>, MakeContext<Make>>
            : LayerX.t<Self, MakeError<Make>, MakeContext<Make>>;
        }
      : {
          readonly DefaultWithoutDependencies: HasArguments<Make> extends true
            ? (
                ...args: MakeArguments<Make>
              ) => LayerX.t<Self, MakeError<Make>, MakeContext<Make>>
            : LayerX.t<Self, MakeError<Make>, MakeContext<Make>>;

          readonly Default: HasArguments<Make> extends true
            ? (
                ...args: MakeArguments<Make>
              ) => LayerX.t<
                Self,
                MakeError<Make> | MakeDepsE<Make>,
                Exclude<MakeContext<Make>, MakeDepsOut<Make>> | MakeDepsIn<Make>
              >
            : LayerX.t<
                Self,
                MakeError<Make> | MakeDepsE<Make>,
                Exclude<MakeContext<Make>, MakeDepsOut<Make>> | MakeDepsIn<Make>
              >;
        });

  /**
   * @since 3.9.0
   */
  export type MakeService<Make> = Make extends {
    readonly effect: Effect<infer _A, infer _E, infer _R>;
  }
    ? _A
    : Make extends { readonly scoped: Effect<infer _A, infer _E, infer _R> }
      ? _A
      : Make extends {
            readonly effect: (
              ...args: infer _Args
            ) => Effect<infer _A, infer _E, infer _R>;
          }
        ? _A
        : Make extends {
              readonly scoped: (
                ...args: infer _Args
              ) => Effect<infer _A, infer _E, infer _R>;
            }
          ? _A
          : Make extends { readonly sync: LazyArg<infer A> }
            ? A
            : Make extends { readonly succeed: infer A }
              ? A
              : never;

  /**
   * @since 3.9.0
   */
  export type MakeError<Make> = Make extends {
    readonly effect: Effect<infer _A, infer _E, infer _R>;
  }
    ? _E
    : Make extends { readonly scoped: Effect<infer _A, infer _E, infer _R> }
      ? _E
      : Make extends {
            readonly effect: (
              ...args: infer _Args
            ) => Effect<infer _A, infer _E, infer _R>;
          }
        ? _E
        : Make extends {
              readonly scoped: (
                ...args: infer _Args
              ) => Effect<infer _A, infer _E, infer _R>;
            }
          ? _E
          : never;

  /**
   * @since 3.9.0
   */
  export type MakeContext<Make> = Make extends {
    readonly effect: Effect<infer _A, infer _E, infer _R>;
  }
    ? _R
    : Make extends { readonly scoped: Effect<infer _A, infer _E, infer _R> }
      ? Exclude<_R, Scope>
      : Make extends {
            readonly effect: (
              ...args: infer _Args
            ) => Effect<infer _A, infer _E, infer _R>;
          }
        ? _R
        : Make extends {
              readonly scoped: (
                ...args: infer _Args
              ) => Effect<infer _A, infer _E, infer _R>;
            }
          ? Exclude<_R, Scope>
          : never;

  export type ResolveDepLayer<I extends LayerInput> =
    I extends (() => infer L extends LayerX.Any) ? L : I;

  /**
   * @since 3.9.0
   */
  export type MakeDeps<Make> = Make extends {
    readonly dependencies: ReadonlyArray<LayerInput>;
  }
    ? ResolveDepLayer<Make["dependencies"][number]>
    : never;

  /**
   * @since 3.9.0
   */
  export type MakeDepsOut<Make> = Contravariant.Type<
    MakeDeps<Make>[LayerX.LayerTypeId]["_ROut"]
  >;

  /**
   * @since 3.9.0
   */
  export type MakeDepsE<Make> = Covariant.Type<
    MakeDeps<Make>[LayerX.LayerTypeId]["_E"]
  >;

  /**
   * @since 3.9.0
   */
  export type MakeDepsIn<Make> = Covariant.Type<
    MakeDeps<Make>[LayerX.LayerTypeId]["_RIn"]
  >;

  /**
   * @since 3.9.0
   */
  export type MakeAccessors<Make> = Make extends { readonly accessors: true }
    ? true
    : false;

  /**
   * @since 3.16.0
   */
  export type MakeArguments<Make> = Make extends {
    readonly effect: (
      ...args: infer Args
    ) => Effect<infer _A, infer _E, infer _R>;
  }
    ? Args
    : Make extends {
          readonly scoped: (
            ...args: infer Args
          ) => Effect<infer _A, infer _E, infer _R>;
        }
      ? Args
      : never;

  /**
   * @since 3.16.0
   */
  export type HasArguments<Make> = Make extends {
    readonly scoped: (
      ...args: ReadonlyArray<any>
    ) => Effect<infer _A, infer _E, infer _R>;
  }
    ? true
    : Make extends {
          readonly effect: (
            ...args: ReadonlyArray<any>
          ) => Effect<infer _A, infer _E, infer _R>;
        }
      ? true
      : false;
}

type LayerInput = LayerX.Any | (() => LayerX.Any);
type MissingSelfGeneric =
  `Missing \`Self\` generic - use \`class Self extends Effect.Service<Self>()...\``;

/**
 * Simplifies the creation and management of services in Effect by defining both
 * a `Tag` and a `Layer`.
 *
 * **Details**
 *
 * This function allows you to streamline the creation of services by combining
 * the definition of a `Context.Tag` and a `Layer` in a single step. It supports
 * various ways of providing the service implementation:
 * - Using an `effect` to define the service dynamically.
 * - Using `sync` or `succeed` to define the service statically.
 * - Using `scoped` to create services with lifecycle management.
 *
 * It also allows you to specify dependencies for the service, which will be
 * provided automatically when the service is used. Accessors can be optionally
 * generated for the service, making it more convenient to use.
 *
 * **Example**
 *
 * ```ts
 * import { Effect } from 'effect';
 *
 * class Prefix extends Effect.Service<Prefix>()("Prefix", {
 *  sync: () => ({ prefix: "PRE" })
 * }) {}
 *
 * class Logger extends Effect.Service<Logger>()("Logger", {
 *  accessors: true,
 *  effect: Effect.gen(function* () {
 *    const { prefix } = yield* Prefix
 *    return {
 *      info: (message: string) =>
 *        Effect.sync(() => {
 *          console.log(`[${prefix}][${message}]`)
 *        })
 *    }
 *  }),
 *  dependencies: [Prefix.Default]
 * }) {}
 * ```
 *
 * @since 3.9.0
 * @category Context
 * @experimental might be up for breaking changes
 */
export const Service: <Self = never>() => [Self] extends [never]
  ? MissingSelfGeneric
  : {
      <
        const Key extends string,
        const Make extends
          | {
              readonly scoped:
                | Effect<Service.AllowedType<Key, Make>, any, any>
                | ((
                    ...args: any
                  ) => Effect<Service.AllowedType<Key, Make>, any, any>);
              readonly dependencies?: ReadonlyArray<LayerInput>;
              readonly accessors?: boolean;
              readonly deepAssign?: boolean;
            }
          | {
              readonly effect:
                | Effect<Service.AllowedType<Key, Make>, any, any>
                | ((
                    ...args: any
                  ) => Effect<Service.AllowedType<Key, Make>, any, any>);
              readonly dependencies?: ReadonlyArray<LayerInput>;
              readonly accessors?: boolean;
              readonly deepAssign?: boolean;
            }
          | {
              readonly sync: LazyArg<Service.AllowedType<Key, Make>>;
              readonly dependencies?: ReadonlyArray<LayerInput>;
              readonly accessors?: boolean;
              readonly deepAssign?: boolean;
            }
          | {
              readonly succeed: Service.AllowedType<Key, Make>;
              readonly dependencies?: ReadonlyArray<LayerInput>;
              readonly accessors?: boolean;
              readonly deepAssign?: boolean;
            },
      >(
        key: Key,
        make: Make
      ): Service.Class<Self, Key, Make>;
      <
        const Key extends string,
        const Make extends NoExcessProperties<
          {
            readonly scoped:
              | Effect<Service.AllowedType<Key, Make>, any, any>
              | ((
                  ...args: any
                ) => Effect<Service.AllowedType<Key, Make>, any, any>);
            readonly dependencies?: ReadonlyArray<LayerX.Any>;
            readonly accessors?: boolean;
            readonly deepAssign?: boolean;
          },
          Make
        >,
      >(
        key: Key,
        make: Make
      ): Service.Class<Self, Key, Make>;
      <
        const Key extends string,
        const Make extends NoExcessProperties<
          {
            readonly effect:
              | Effect<Service.AllowedType<Key, Make>, any, any>
              | ((
                  ...args: any
                ) => Effect<Service.AllowedType<Key, Make>, any, any>);
            readonly dependencies?: ReadonlyArray<LayerX.Any>;
            readonly accessors?: boolean;
            readonly deepAssign?: boolean;
          },
          Make
        >,
      >(
        key: Key,
        make: Make
      ): Service.Class<Self, Key, Make>;
      <
        const Key extends string,
        const Make extends NoExcessProperties<
          {
            readonly sync: LazyArg<Service.AllowedType<Key, Make>>;
            readonly dependencies?: ReadonlyArray<LayerX.Any>;
            readonly accessors?: boolean;
            readonly deepAssign?: boolean;
          },
          Make
        >,
      >(
        key: Key,
        make: Make
      ): Service.Class<Self, Key, Make>;
      <
        const Key extends string,
        const Make extends NoExcessProperties<
          {
            readonly succeed: Service.AllowedType<Key, Make>;
            readonly dependencies?: ReadonlyArray<LayerX.Any>;
            readonly accessors?: boolean;
            readonly deepAssign?: boolean;
          },
          Make
        >,
      >(
        key: Key,
        make: Make
      ): Service.Class<Self, Key, Make>;
    } = () => _Service as any;
function _Service() {
  const [id, maker] = arguments;
  const proxy = "accessors" in maker ? maker["accessors"] : false;

  const TagClass: any = class extends Context.Service()(id, {
    make(this: any, ...args) {
      return new this(...(args as any[]));
    },
  }) {
    constructor(self: any) {
      super(void 0 as never);
      if (maker.deepAssign) {
        deepAssignUnsafe(this, self);
      } else {
        Object.assign(this, self);
      }
    }
  };
  const hasDeps = "dependencies" in maker && maker.dependencies.length > 0;
  const layerName = hasDeps ? KDefaultWithoutDependencies : "Default";
  let layerCache: LayerX.Any | undefined;
  let isFunction = false;
  if ("effect" in maker) {
    isFunction = typeof maker.effect === "function";
    Object.defineProperty(TagClass, layerName, {
      get(this: any) {
        if (isFunction) {
          return function (this: typeof TagClass) {
            return LayerX.effect(
              TagClass,
              map(maker.effect.apply(null, arguments), (_) => new this(_))
            );
          }.bind(this);
        }
        return (layerCache ??= LayerX.effect(
          TagClass,
          map(maker.effect, (_) => new this(_))
        ));
      },
    });
  } else if ("scoped" in maker) {
    isFunction = typeof maker.scoped === "function";
    Object.defineProperty(TagClass, layerName, {
      get(this: any) {
        if (isFunction) {
          return function (this: typeof TagClass) {
            return LayerX.effect(
              TagClass,
              map(maker.scoped.apply(null, arguments), (_) => new this(_))
            );
          }.bind(this);
        }
        return (layerCache ??= LayerX.effect(
          TagClass,
          map(maker.scoped, (_) => new this(_))
        ));
      },
    });
  } else if ("sync" in maker) {
    Object.defineProperty(TagClass, layerName, {
      get(this: any) {
        return (layerCache ??= LayerX.sync(
          TagClass,
          () => new this(maker.sync())
        ));
      },
    });
  } else {
    Object.defineProperty(TagClass, layerName, {
      get(this: any) {
        return (layerCache ??= LayerX.succeed(
          TagClass,
          new this(maker.succeed)
        ));
      },
    });
  }

  if (hasDeps) {
    let layerWithDepsCache: LayerX.Any | undefined;
    Object.defineProperty(TagClass, "Default", {
      get(this: any) {
        if (isFunction) {
          return function (this: typeof TagClass) {
            return LayerX.provide(
              this.DefaultWithoutDependencies.apply(null, arguments),
              maker.dependencies.map((input: LayerInput) =>
                isFn(input) ? input() : input
              )
            );
          };
        }
        return (layerWithDepsCache ??= LayerX.provide(
          this.DefaultWithoutDependencies,
          maker.dependencies.map((input: LayerInput) =>
            isFn(input) ? input() : input
          )
        ));
      },
    });
  }
  // deepAssign(TagClass, TagClass.asEffect());
  return proxy === true ? makeProxyWithClass(TagClass, true) : TagClass;
}

/**
 * @internal
 * @param ClassConstructor
 * @returns
 */
export const makeProxyWithClass = (
  ClassConstructor: (Context.Service<any, any> | Context.Reference<any>) &
    Record<PropertyKey, any>,
  layerPattern = false
) => {
  const cache = new Map();
  return new Proxy(ClassConstructor, {
    get(target: any, prop: any, receiver) {
      if (prop in target) {
        const value = Reflect.get(target, prop, receiver);
        // v4 Context.Service's `[evaluate]` reads the context key via `this`.
        // Binding to `receiver` (the Proxy) makes the lookup miss because the
        // layer was built with the original class as key. Bind to `target`.
        return isFn(value) ? value.bind(target) : value;
      }
      if (cache.has(prop)) {
        return cache.get(prop);
      }
      if (layerPattern && prop === "defaultLayer") {
        return target.Default;
      }
      if (layerPattern && prop === "layer") {
        return KDefaultWithoutDependencies in target
          ? target.DefaultWithoutDependencies
          : target.Default;
      }
      const fn = (...args: Array<any>) => {
        return core.flatMap(service(target), (s: any) => {
          if (typeof s[prop] === "function") {
            cache.set(prop, (...args: Array<any>) =>
              core.flatMap(service(target), (s: any) =>
                from(() => s[prop](...args))
              )
            );
            return from(() => s[prop](...args));
          }
          cache.set(
            prop,
            core.flatMap(service(target), (s: any) => from(() => s[prop]))
          );
          return from(s[prop]);
        });
      };
      const cn = target.use((s: any) => from(() => s[prop]));
      // @effect-diagnostics-next-line floatingEffect:off
      Object.assign(fn, cn);
      const apply = fn.apply;
      const bind = fn.bind;
      const call = fn.call;
      const proto = Object.setPrototypeOf({}, Object.getPrototypeOf(cn));
      proto.apply = apply;
      proto.bind = bind;
      proto.call = call;
      Object.setPrototypeOf(fn, proto);
      cache.set(prop, fn);
      return fn;
    },
    set(target, p, newValue, receiver) {
      return Reflect.set(target, p, newValue, receiver);
    },
  });
};

/**
 *
 * @deprecated v4已废弃api，请直接显式声明并发或自己接一个ContextReference
 * @param arg
 * @returns
 */
export function withConcurrency(
  arg: "unbounded" | number
): <A extends core.Effect<any, any, any>>(a: A) => A {
  return (a) =>
    core.provideService<any, any, any, any, any>(
      a,
      CurrentConcurrency,
      arg
    ) as any;
}

/**
 *
 * @deprecated v4已废弃api，最好直接显式声明并发或自己接一个ContextReference
 * @param arg
 * @returns
 */
export function currentConcurrency() {
  return core.service(CurrentConcurrency);
}
