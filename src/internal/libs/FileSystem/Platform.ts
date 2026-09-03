import { flow, identity, Layer } from "effect";
import * as Context from "../../../core/context.js";
import * as Eff from "../../../core/effect.js";

export declare namespace BackendPlatformProvider {
  export interface Interface {
    /** @deprecated use `_.os` */
    readonly Os: Eff.Effect<BackendPlatformProvider.Os>;
    readonly os: Eff.Effect<BackendPlatformProvider.SystemInfo>;
    readonly fs: Eff.Effect<typeof import("node:fs")>;
  }
  /**
   * @deprecated use {@link SystemInfo} instead
   */
  export type Os = SystemInfo;
  export type NFS = typeof import("node:fs");
  export type SystemInfo = {
    tmpdir: () => string;
    homedir: () => string;
  };
  export interface MakeOptions {
    fs?: NFS;
    Os?: Os;
    os?: SystemInfo;
  }
}
export class BackendPlatformProvider extends Context.Reference<BackendPlatformProvider.Interface>(
  "@backend-adapter/providers",
  {
    defaultValue: () =>
      ((p) => ({
        Os: p.os,
        ...p,
      }))({
        fs: Eff.promise(() => import("node:fs")),
        os: Eff.promise(() => import("node:os")),
      }),
  }
) {
  static get os() {
    return this.use((_) => _.os);
  }

  static make = Eff.fn(function* (
    options?: BackendPlatformProvider.MakeOptions
  ) {
    return identity<BackendPlatformProvider.Interface>({
      os: Eff.fromNullishOrElse(options?.os, () =>
        Eff.promise(() => import("node:os"))
      ),
      get Os() {
        return this.os;
      },
      fs: Eff.fromNullishOrElse(options?.fs, () =>
        Eff.promise(() => import("node:fs"))
      ),
    });
  });

  static makeLayer = flow(
    BackendPlatformProvider.make,
    Layer.effect(BackendPlatformProvider)
  );

  /**
   * @deprecated 不再使用
   */
  static Real = Layer.empty;
}
