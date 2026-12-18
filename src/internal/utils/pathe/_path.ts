/*
Based on Node.js implementation:
 - Last synced with: https://github.com/nodejs/node/blob/c4429c85ecae65750fecb6c4c342fe2e9888317e/lib/path.js (2026-06-30)
 - Latest: https://github.com/nodejs/node/blob/main/lib/path.js
Check LICENSE file

*/

import type path from "node:path";

import { matchGlob } from "./_glob.js";
import { normalizeWindowsPath } from "./_internal.js";

const _UNC_REGEX = /^[/\\]{2}/;
const _IS_ABSOLUTE_RE = /^[/\\](?![/\\])|^[/\\]{2}(?!\.)|^[A-Za-z]:[/\\]/;
const _DRIVE_LETTER_RE = /^[A-Za-z]:$/;
const _ROOT_FOLDER_RE = /^\/([A-Za-z]:)?$/;
const _EXTNAME_RE = /.(\.[^./]+|\.)$/;
const _PATH_ROOT_RE = /^[/\\]|^[a-zA-Z]:[/\\]/;

/**
 * Constant for path separator.
 *
 * Always equals to `"/"`.
 */
export const sep = "/";

export const normalize: typeof path.normalize = function (path: string) {
  if (path.length === 0) {
    return ".";
  }

  // Normalize windows argument
  path = normalizeWindowsPath(path);

  const isUNCPath = path.match(_UNC_REGEX);
  const isPathAbsolute = isAbsolute(path);
  const trailingSeparator = path[path.length - 1] === "/";

  // Normalize the path
  path = normalizeString(path, !isPathAbsolute);

  if (path.length === 0) {
    if (isPathAbsolute) {
      return "/";
    }
    return trailingSeparator ? "./" : ".";
  }
  if (trailingSeparator) {
    path += "/";
  }
  if (_DRIVE_LETTER_RE.test(path)) {
    path += "/";
  }

  if (isUNCPath) {
    if (!isPathAbsolute) {
      return `//./${path}`;
    }
    return `//${path}`;
  }

  return isPathAbsolute && !isAbsolute(path) ? `/${path}` : path;
};

export const join: typeof path.join = function (...segments) {
  let path = "";

  for (const seg of segments) {
    if (!seg) {
      continue;
    }
    if (path.length > 0) {
      const pathTrailing = path[path.length - 1] === "/";
      const segLeading = seg[0] === "/";
      const both = pathTrailing && segLeading;
      if (both) {
        path += seg.slice(1);
      } else {
        path += pathTrailing || segLeading ? seg : `/${seg}`;
      }
    } else {
      path += seg;
    }
  }

  return normalize(path);
};

function cwd() {
  if (typeof process !== "undefined" && typeof process.cwd === "function") {
    return process.cwd().replace(/\\/g, "/");
  }
  return "/";
}

export const resolve: typeof path.resolve = function (...arguments_) {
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

/**
 * Resolves a string path, resolving '.' and '.' segments and allowing paths above the root.
 *
 * @param path - The path to normalise.
 * @param allowAboveRoot - Whether to allow the resulting path to be above the root directory.
 * @returns the normalised path string.
 */
export function normalizeString(path: string, allowAboveRoot: boolean) {
  let res = "";
  let lastSegmentLength = 0;
  let lastSlash = -1;
  let dots = 0;
  let char: string | null = null;
  for (let index = 0; index <= path.length; ++index) {
    if (index < path.length) {
      // casted because we know it exists thanks to the length check
      char = path[index] as string;
    } else if (char === "/") {
      break;
    } else {
      char = "/";
    }
    if (char === "/") {
      if (lastSlash === index - 1 || dots === 1) {
        // NOOP
      } else if (dots === 2) {
        if (
          res.length < 2 ||
          lastSegmentLength !== 2 ||
          res[res.length - 1] !== "." ||
          res[res.length - 2] !== "."
        ) {
          if (res.length > 2) {
            const lastSlashIndex = res.length - lastSegmentLength - 1;
            if (lastSlashIndex === -1) {
              res = "";
              lastSegmentLength = 0;
            } else {
              res = res.slice(0, lastSlashIndex);
              lastSegmentLength = res.length - 1 - res.lastIndexOf("/");
            }
            lastSlash = index;
            dots = 0;
            continue;
          } else if (res.length > 0) {
            res = "";
            lastSegmentLength = 0;
            lastSlash = index;
            dots = 0;
            continue;
          }
        }
        if (allowAboveRoot) {
          res += res.length > 0 ? "/.." : "..";
          lastSegmentLength = 2;
        }
      } else {
        if (res.length > 0) {
          res += `/${path.slice(lastSlash + 1, index)}`;
        } else {
          res = path.slice(lastSlash + 1, index);
        }
        lastSegmentLength = index - lastSlash - 1;
      }
      lastSlash = index;
      dots = 0;
    } else if (char === "." && dots !== -1) {
      ++dots;
    } else {
      dots = -1;
    }
  }
  return res;
}

export const isAbsolute: typeof path.isAbsolute = function (p) {
  return _IS_ABSOLUTE_RE.test(p);
};

export const toNamespacedPath: typeof path.toNamespacedPath = function (p) {
  return normalizeWindowsPath(p);
};

export const extname: typeof path.extname = function (p) {
  // Resolve the extension from the last path segment only, so a separator or
  // trailing slash earlier in the input does not leak into the result. This
  // keeps `extname()` in agreement with `parse().ext` and `node:path`.
  const base = basename(p);
  if (base === "..") return "";
  const match = _EXTNAME_RE.exec(base);
  return (match && match[1]) || "";
};

export const relative: typeof path.relative = function (from, to) {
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

const CHAR_FORWARD_SLASH = 47; // '/'
const CHAR_BACKWARD_SLASH = 92; // '\'
const CHAR_COLON = 58; // ':'

function isSlash(code: number): boolean {
  return code === CHAR_FORWARD_SLASH || code === CHAR_BACKWARD_SLASH;
}

function isAsciiLetter(code: number): boolean {
  const lower = code | 32;
  return lower >= 97 && lower <= 122; // 'a' - 'z'
}

function toForwardSlashes(
  str: string,
  end: number,
  firstBackslash: number,
): string {
  let result = str.slice(0, firstBackslash) + "/";
  let last = firstBackslash + 1;

  for (let i = last; i < end; i++) {
    if (str.charCodeAt(i) === CHAR_BACKWARD_SLASH) {
      result += str.slice(last, i) + "/";
      last = i + 1;
    }
  }

  return last < end ? result + str.slice(last, end) : result;
}

// 优化版的path.dirname
export const dirname: typeof path.dirname = function (p) {
  let end = p.length;

  // 去掉末尾连续的 '/' 或 '\'
  while (end > 0 && isSlash(p.charCodeAt(end - 1))) {
    end--;
  }

  if (end === 0) {
    return isAbsolute(p) ? "/" : ".";
  }

  // 从 end - 2 开始向前找最后一个分隔符（end - 1 已确认不是分隔符）
  let slashIndex = end - 2;
  while (slashIndex >= 0 && !isSlash(p.charCodeAt(slashIndex))) {
    slashIndex--;
  }

  if (slashIndex <= 0) {
    return isAbsolute(p) ? "/" : ".";
  }

  // 处理 Windows 盘符根目录，例如 "C:/foo" 或 "C:\foo" -> "C:/"
  if (
    slashIndex === 2 &&
    p.charCodeAt(1) === CHAR_COLON &&
    isAsciiLetter(p.charCodeAt(0))
  ) {
    return p.charCodeAt(2) === CHAR_FORWARD_SLASH
      ? p.slice(0, 3)
      : p.slice(0, 2) + "/";
  }

  // 快路径：前缀里没有 '\' 时直接 slice，跳过替换逻辑
  const firstBackslash = p.indexOf("\\");
  if (firstBackslash === -1 || firstBackslash >= slashIndex) {
    return p.slice(0, slashIndex);
  }

  return toForwardSlashes(p, slashIndex, firstBackslash);
};

export const format: typeof path.format = function (p) {
  const ext = p.ext ? (p.ext.startsWith(".") ? p.ext : `.${p.ext}`) : "";
  const segments = [p.root, p.dir, p.base ?? (p.name ?? "") + ext].filter(
    Boolean,
  ) as string[];
  return normalizeWindowsPath(
    p.root ? resolve(...segments) : segments.join("/"),
  );
};

export const basename: typeof path.basename = function (p, extension) {
  const segments = normalizeWindowsPath(p).split("/");

  // default to empty string
  let lastSegment = "";
  for (let i = segments.length - 1; i >= 0; i--) {
    const val = segments[i];
    if (val) {
      lastSegment = val;
      break;
    }
  }

  return extension && lastSegment.endsWith(extension)
    ? lastSegment.slice(0, -extension.length)
    : lastSegment;
};

export const parse: typeof path.parse = function (p) {
  // The root of the path such as '/' or 'c:\'
  const root = _PATH_ROOT_RE.exec(p)?.[0]?.replace(/\\/g, "/") || "";
  const base = basename(p);
  const extension = extname(base);
  // Node returns an empty `dir` (not ".") when the path has no directory segment.
  // A purely trailing separator (e.g. "b/") does not count as a directory segment.
  let dir = dirname(p);
  if (
    dir === "." &&
    !normalizeWindowsPath(p).replace(/\/+$/, "").includes("/")
  ) {
    dir = "";
  }
  return {
    root,
    dir,
    base,
    ext: extension,
    name: base.slice(0, base.length - extension.length),
  };
};

/**
 * The `path.matchesGlob()` method determines if `path` matches the `pattern`.
 * @param path The path to glob-match against.
 * @param pattern The glob to check the path against.
 */
export const matchesGlob = (
  path: string,
  pattern: string | string[],
): boolean => {
  return matchGlob(pattern, normalize(path));
};
