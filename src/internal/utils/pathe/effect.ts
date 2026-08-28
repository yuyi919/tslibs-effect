/*
Based on Node.js implementation:
 - Last synced with: https://github.com/nodejs/node/blob/c4429c85ecae65750fecb6c4c342fe2e9888317e/lib/path.js (2026-06-30)
 - Latest: https://github.com/nodejs/node/blob/main/lib/path.js
Check LICENSE file

*/

import type path from "node:path";
import { lazy } from "@yuyi919/shared-proto/Functions";
import { Effect } from "effect";
import { identity, last } from "es-toolkit";
import { normalizeWindowsPath } from "./_internal.js";
import {
  basename,
  dirname,
  extname,
  isAbsolute,
  join,
  matchesGlob,
  normalize,
  normalizeString,
  parse,
  sep,
  toNamespacedPath,
} from "./_path.js";

type NodePath = typeof import("node:path");

export interface Pathe extends NodePath, CwdStack {
  normalizeString: typeof normalizeString;
}

export interface CwdStack {
  setCwd(cwd: string): () => void;
  unsetCwd(): void;
  cwd(): string;
  cwdOrigin(): string;
}

export const makePathe = (initialCwd: () => string) =>
  Effect.gen(function* () {
    let _setCwd: string[] = [];
    const cwd = () => last(_setCwd) ?? initialCwd().replace(/\\/g, "/");
    const cwdStack: CwdStack = {
      setCwd(cwd: string): () => void {
        _setCwd = [..._setCwd, cwd.replace(/\\/g, "/")];
        return () => {
          _setCwd = _setCwd.slice(0, _setCwd.length - 1);
        };
      },
      unsetCwd(): void {
        _setCwd = [];
      },
      cwd,
      cwdOrigin: initialCwd,
    };

    const _UNC_REGEX = /^[/\\]{2}/;
    const _ROOT_FOLDER_RE = /^\/([A-Za-z]:)?$/;

    /** 完全照抄 {@link import("./_path.js").resolve} */
    const resolve: typeof path.resolve = function (...arguments_) {
      // Normalize windows arguments
      arguments_ = arguments_.map((argument) => normalizeWindowsPath(argument));

      let resolvedPath = "";
      let resolvedAbsolute = false;
      // Whether the base (last absolute) segment is a UNC path (e.g. `\\server\share`).
      // Tracked on the source segment rather than the concatenated `resolvedPath`,
      // which can start with `//` as an artifact of joining a `/` root.
      let resolvedUNC = false;

      for (
        let index = arguments_.length - 1;
        index >= -1 && !resolvedAbsolute;
        index--
      ) {
        const path = index >= 0 ? arguments_[index] : cwd();

        // Skip empty entries
        if (!path || path.length === 0) {
          continue;
        }

        resolvedPath = `${path}/${resolvedPath}`;
        resolvedAbsolute = isAbsolute(path);
        resolvedUNC = _UNC_REGEX.test(path);
      }

      // At this point the path should be resolved to a full absolute path, but
      // handle relative paths to be safe (might happen when process.cwd() fails)

      // Normalize the path
      resolvedPath = normalizeString(resolvedPath, !resolvedAbsolute);

      // Preserve a leading UNC prefix (e.g. `\\server\share`), matching `normalize`
      // and node's `path.win32.resolve`. `normalizeString` collapses the consecutive
      // slashes, so it is re-applied here.
      if (resolvedUNC) {
        return `//${resolvedPath}`;
      }

      if (resolvedAbsolute && !isAbsolute(resolvedPath)) {
        return `/${resolvedPath}`;
      }

      return resolvedPath.length > 0 ? resolvedPath : ".";
    };

    /** 完全照抄 {@link import("./_path.js").relative} */
    const relative: typeof path.relative = function (from, to) {
      // we cast these because `split` will always be at least one string
      const _from = resolve(from).replace(_ROOT_FOLDER_RE, "$1").split("/") as [
        string,
        ...string[],
      ];
      const _to = resolve(to).replace(_ROOT_FOLDER_RE, "$1").split("/") as [
        string,
        ...string[],
      ];

      // Different windows drive letters
      if (_to[0][1] === ":" && _from[0][1] === ":" && _from[0] !== _to[0]) {
        return _to.join("/");
      }

      const _fromCopy = [..._from];
      for (const segment of _fromCopy) {
        if (_to[0] !== segment) {
          break;
        }
        _from.shift();
        _to.shift();
      }
      return [..._from.map(() => ".."), ..._to].join("/");
    };
    const format: typeof path.format = function (p) {
      const ext = p.ext ? (p.ext.startsWith(".") ? p.ext : `.${p.ext}`) : "";
      const segments = [p.root, p.dir, p.base ?? (p.name ?? "") + ext].filter(
        Boolean
      ) as string[];
      return normalizeWindowsPath(
        p.root ? resolve(...segments) : segments.join("/")
      );
    };

    const _path = identity({
      normalize,
      matchesGlob,
      relative,
      resolve,
      parse,
      dirname,
      toNamespacedPath,
      format,
      join,
      isAbsolute,
      basename,
      extname,
      normalizeString,
      sep,
    });

    /**
     * The platform-specific file delimiter.
     *
     * Equals to `";"` in windows and `":"` in all other platforms.
     */
    const delimiter: ";" | ":" = /* @__PURE__ */ (() =>
      globalThis.process?.platform === "win32" ? ";" : ":")();

    // Mix namespaces without side-effects of object to allow tree-shaking

    const _platforms = { posix: undefined, win32: undefined } as unknown as {
      posix: NodePath["posix"];
      win32: NodePath["win32"];
      [key: PropertyKey]: unknown;
    };

    const mix = (del: ";" | ":") => {
      return new Proxy(_path, {
        get(_, prop: keyof Pathe) {
          if (prop === "delimiter") return del;
          if (prop === "posix") return posix();
          if (prop === "win32") return win32();
          if (
            prop === "setCwd" ||
            prop === "unsetCwd" ||
            prop === "cwd" ||
            prop === "cwdOrigin"
          )
            return cwdStack[prop];
          return _platforms[prop] || _path[prop as keyof typeof _path];
        },
      }) as unknown as NodePath;
    };

    const posix = /* @__PURE__ */ lazy(() => mix(":") as NodePath["posix"]);

    const win32 = /* @__PURE__ */ lazy(() => mix(";") as NodePath["win32"]);

    return mix(delimiter) as Pathe;
  });
