import { describe, expect, it, vi } from "bun:test";
import { Effect } from "effect";
import { normalizeWindowsPath } from "../../../utils/pathe/_internal.js";
import { makePath } from "./pathe.js";

await Effect.gen(function* () {
  let pathe = yield* makePath();
  const { delimiter, matchesGlob, normalizeString, win32, posix } = pathe.pathe;
  const {
    basename,
    dirname,
    extname,
    format,
    isAbsolute,
    join,
    normalize,
    parse,
    relative,
    resolve,
    sep: separator,
    toNamespacedPath,
  } = pathe;
  runTest("normalizeWindowsPath", normalizeWindowsPath, {
    // POSIX
    "/foo/bar": "/foo/bar",

    // Windows
    "c:\\foo\\bar": "C:/foo/bar",
    "c:/foo/bar": "C:/foo/bar",
    "C:/foo/bar": "C:/foo/bar",
    "\\foo\\bar": "/foo/bar",
    ".\\foo\\bar": "./foo/bar",
  });

  runTest("isAbsolute", isAbsolute, {
    // POSIX
    "/foo/bar": true,
    "/baz/..": true,
    "quax/": false,
    ".": false,

    // Windows
    "C:": false,
    "C:.": false,
    "C:/": true,
    "C:.\\temp\\": false,
    "//server": true,
    "\\\\server": true,
    "C:/foo/..": true,
    "bar\\baz": false,
    "bar/baz": false,
  });

  runTest("normalizeString", normalizeString, {
    // POSIX
    "/foo/bar": "foo/bar",
    "/foo/bar/.././baz": "foo/baz",
    "/foo/bar/../.well-known/baz": "foo/.well-known/baz",
    "/foo/bar/../..well-known/baz": "foo/..well-known/baz",
    "/a/../": "",
    "/a/./": "a",
    "./foobar/../a": "a",
    "./foo/be/bar/../ab/test": "foo/be/ab/test",
    // './foobar./../a/./': 'a',

    // Windows
    [normalizeWindowsPath(String.raw`C:\temp\..`)]: "C:",
    [normalizeWindowsPath(String.raw`C:\temp\..\.\Users`)]: "C:/Users",
    [normalizeWindowsPath(String.raw`C:\temp\..\.well-known\Users`)]:
      "C:/.well-known/Users",
    [normalizeWindowsPath(String.raw`C:\temp\..\..well-known\Users`)]:
      "C:/..well-known/Users",
    [normalizeWindowsPath("C:\\a\\..\\")]: "C:",
    [normalizeWindowsPath(String.raw`C:\temp\myfile.html`)]:
      "C:/temp/myfile.html",
    [normalizeWindowsPath(String.raw`\temp\myfile.html`)]: "temp/myfile.html",
    [normalizeWindowsPath(String.raw`.\myfile.html`)]: "myfile.html",
  });

  runTest("basename", basename, [
    // POSIX
    ["/temp/myfile.html", "myfile.html"],
    ["./myfile.html", "myfile.html"],
    ["./myfile.html", ".html", "myfile"],
    ["./undefined", undefined, "undefined"],

    // Trailing separators (issue https://github.com/unjs/pathe/issues/179)
    // POSIX
    ["/foo/bar/", "bar"],
    ["/foo/bar///", "bar"],
    ["./foo/bar/", "bar"],
    ["./foo/bar///", "bar"],
    // Windows
    ["C:\\foo\\bar\\", "bar"],
    ["C:\\foo\\bar\\\\\\", "bar"],
    [".\\foo\\bar\\", "bar"],
    [".\\foo\\bar\\\\\\", "bar"],

    // Empty string
    ["", ""],

    // Windows
    [String.raw`C:\temp\myfile.html`, "myfile.html"],
    [String.raw`\temp\myfile.html`, "myfile.html"],
    [String.raw`.\myfile.html`, "myfile.html"],
    [String.raw`.\myfile.html`, ".html", "myfile"],
    [String.raw`.\undefined`, undefined, "undefined"],
  ]);

  runTest("dirname", dirname, {
    // POSIX
    "test.html": ".",
    "/temp/": "/",
    "/temp/myfile.html": "/temp",
    "./myfile.html": ".",

    // Consecutive / trailing slashes (matches node posix)
    "aa//": ".",
    "x///": ".",
    "a/b//": "a",
    "a//b": "a/",
    "/foo//bar//": "/foo/",

    // Windows
    "C:\\temp\\": "C:/",
    "C:.\\temp\\": "C:.",
    "C:.\\temp\\bar\\": "C:./temp",
    "C:\\temp\\myfile.html": "C:/temp",
    "\\temp\\myfile.html": "/temp",
    ".\\myfile.html": ".",
  });

  runTest("extname", extname, {
    // POSIX
    "/temp/myfile.html": ".html",
    "./myfile.html": ".html",
    "./myfile.tar.gz": ".gz",
    "./myfile.tar.gz.br": ".br",

    ".foo": "",
    "..foo": ".foo",
    "foo.123": ".123",
    "..": "",
    ".": "",
    "./": "",
    "foo.": ".",
    "...": ".",

    // Multi-segment input: extension is resolved from the last segment only,
    // consistent with node:path and `parse().ext`.
    "dir/.bashrc": "",
    "foo/bar.tar.gz": ".gz",
    "a/..": "",
    "/foo/..": "",
    "a/.": "",
    "trailing.dir/": ".dir",

    // Windows
    "C:\\temp\\myfile.html": ".html",
    "\\temp\\myfile.html": ".html",
    ".\\myfile.html": ".html",
  });

  runTest("format", format, [
    // POSIX
    [
      { root: "/ignored", dir: "/home/user/dir", base: "file.txt" },
      "/home/user/dir/file.txt",
    ],
    [{ root: "/", base: "file.txt", ext: "ignored" }, "/file.txt"],
    [{ root: "/", name: "file", ext: ".txt" }, "/file.txt"],
    [{ name: "file", ext: ".txt" }, "file.txt"],
    [{ name: "file" }, "file"],
    [{ ext: "ext" }, ".ext"],
    [{ ext: ".ext" }, ".ext"],
    [{ dir: "/foo", name: "file" }, "/foo/file"],

    // Windows
    [{ name: "file", base: "file.txt" }, "file.txt"],
    [
      { dir: String.raw`C:\path\dir`, base: "file.txt" },
      "C:/path/dir/file.txt",
    ],
  ]);

  runTest("join", join, [
    ["."],
    [undefined, "."],
    ["", "."],
    ["./", "./"],
    ["", "/foo", "/foo"],
    ["/foo", "//bar", "/foo/bar"],
    ["/", "/path", "/path"],
    ["/test//", "//path", "/test/path"],
    ["some/nodejs/deep", "../path", "some/nodejs/path"],
    ["./some/local/unix/", "../path", "some/local/path"],
    [
      String.raw`./some\current\mixed`,
      String.raw`..\path`,
      "some/current/path",
    ],
    [
      "../some/relative/destination",
      String.raw`..\path`,
      "../some/relative/path",
    ],
    ["some/nodejs/deep", "../path", "some/nodejs/path"],
    ["/foo", "bar", "baz/asdf", "quux", "..", "/foo/bar/baz/asdf"],

    [
      String.raw`C:\foo`,
      "bar",
      String.raw`baz\asdf`,
      "quux",
      "..",
      "C:/foo/bar/baz/asdf",
    ],
    [String.raw`some/nodejs\windows`, "../path", "some/nodejs/path"],
    [String.raw`some\windows\only`, String.raw`..\path`, "some/windows/path"],
    // UNC paths
    [
      String.raw`\\server\share\file`,
      String.raw`..\path`,
      "//server/share/path",
    ],
    [String.raw`\\.\c:\temp\file`, String.raw`..\path`, "//./c:/temp/path"],
    [String.raw`\\server/share/file`, "../path", "//server/share/path"],
    [String.raw`//server/share/file`, "../path", "//server/share/path"],
  ]);

  runTest("normalize", normalize, {
    // POSIX
    "": ".",
    "/": "/",
    "/a/..": "/",
    "./a/../": "./",
    "./a/..": ".",
    "./": "./",
    "./../": "../",
    "happiness/ab/../": "happiness/",
    "happiness/a./../": "happiness/",
    "./../dep/": "../dep/",
    "path//dep\\": "path/dep/",
    "/foo/bar//baz/asdf/quux/..": "/foo/bar/baz/asdf",

    // Windows
    "C:\\": "C:/",
    "C:\\temp\\..": "C:/",
    "C:\\temp\\\\foo\\bar\\..\\": "C:/temp/foo/",
    "C:////temp\\\\/\\/\\/foo/bar": "C:/temp/foo/bar",
    "c:/windows/nodejs/path": "C:/windows/nodejs/path",
    "c:/windows/../nodejs/path": "C:/nodejs/path",

    "c:\\windows\\nodejs\\path": "C:/windows/nodejs/path",
    "c:\\windows\\..\\nodejs\\path": "C:/nodejs/path",

    "/windows\\unix/mixed": "/windows/unix/mixed",
    "\\windows//unix/mixed": "/windows/unix/mixed",
    "\\windows\\..\\unix/mixed/": "/unix/mixed/",
    ".//windows\\unix/mixed/": "windows/unix/mixed/",

    // UNC
    "\\\\server\\share\\file\\..\\path": "//server/share/path",
    "\\\\.\\c:\\temp\\file\\..\\path": "//./c:/temp/path",
    "\\\\server/share/file/../path": "//server/share/path",
    "\\\\C:\\foo\\bar": "//C:/foo/bar",
    "\\\\.\\foo\\bar": "//./foo/bar",
  });

  it("parse", () => {
    // POSIX
    expect(parse("/home/user/dir/file.txt")).toEqual({
      root: "/",
      dir: "/home/user/dir",
      base: "file.txt",
      ext: ".txt",
      name: "file",
    });
    expect(parse("./dir/file")).toEqual({
      root: "",
      dir: "./dir",
      base: "file",
      ext: "",
      name: "file",
    });
    // No directory segment -> empty `dir` (matches node, not ".")
    expect(parse("file.txt")).toEqual({
      root: "",
      dir: "",
      base: "file.txt",
      ext: ".txt",
      name: "file",
    });
    // A purely trailing separator is not a directory segment
    expect(parse("file.txt/")).toEqual({
      root: "",
      dir: "",
      base: "file.txt",
      ext: ".txt",
      name: "file",
    });
    expect(parse("foo")).toEqual({
      root: "",
      dir: "",
      base: "foo",
      ext: "",
      name: "foo",
    });
    expect(parse(".")).toEqual({
      root: "",
      dir: "",
      base: ".",
      ext: "",
      name: ".",
    });
    expect(parse("..")).toEqual({
      root: "",
      dir: "",
      base: "..",
      ext: "",
      name: "..",
    });
    expect(parse(".gitignore")).toEqual({
      root: "",
      dir: "",
      base: ".gitignore",
      ext: "",
      name: ".gitignore",
    });

    // Windows
    expect(parse(String.raw`C:\path\dir\file.txt`)).toEqual({
      root: "C:/",
      dir: "C:/path/dir",
      base: "file.txt",
      ext: ".txt",
      name: "file",
    });
    expect(parse(String.raw`.\dir\file`)).toEqual({
      root: "",
      dir: "./dir",
      base: "file",
      ext: "",
      name: "file",
    });
    // Windows path can have spaces
    expect(parse(String.raw`C:\pa th\dir\file.txt`)).toEqual({
      root: "C:/",
      dir: "C:/pa th/dir",
      base: "file.txt",
      ext: ".txt",
      name: "file",
    });
    // Test with normalized windows path
    expect(parse("C:/path/dir/file.txt")).toEqual({
      root: "C:/",
      dir: "C:/path/dir",
      base: "file.txt",
      ext: ".txt",
      name: "file",
    });
    expect(parse("C:/pa th/dir/file.txt")).toEqual({
      root: "C:/",
      dir: "C:/pa th/dir",
      base: "file.txt",
      ext: ".txt",
      name: "file",
    });
  });

  runTest("relative", relative, [
    // POSIX
    ["/data/orandea/test/aaa", "/data/orandea/impl/bbb", "../../impl/bbb"],
    ["/", "/foo/bar", "foo/bar"],
    ["/foo", "/", ".."],
    [
      () => pathe.cwd().replaceAll("/", "\\"),
      "./dist/client/b-scroll.d.ts",
      "dist/client/b-scroll.d.ts",
    ],

    // Windows
    [
      String.raw`C:\orandea\test\aaa`,
      String.raw`C:\orandea\impl\bbb`,
      "../../impl/bbb",
    ],
    [
      String.raw`C:\orandea\test\aaa`,
      String.raw`c:\orandea\impl\bbb`,
      "../../impl/bbb",
    ],
    ["C:\\", String.raw`C:\foo\bar`, "foo/bar"],
    [String.raw`C:\foo`, "C:\\", ".."],
    [String.raw`C:\foo`, String.raw`d:\bar`, "D:/bar"],
    [
      () => pathe.cwd(),
      "./dist/client/b-scroll.d.ts",
      "dist/client/b-scroll.d.ts",
    ],
    [
      () => pathe.cwd().replaceAll("/", "\\"),
      "./dist/client/b-scroll.d.ts",
      "dist/client/b-scroll.d.ts",
    ],
  ]);

  runTest("resolve", resolve, [
    // POSIX
    ["/", "/path", "/path"],
    ["/", "", undefined, null, "", "/path", "/path"],
    ["/foo/bar", "./baz", "/foo/bar/baz"],
    ["/foo/bar", "./baz", undefined, null, "", "/foo/bar/baz"],
    ["/foo/bar", "..", ".", "./baz", "/foo/baz"],
    ["/foo/bar", "/tmp/file/", "/tmp/file"],
    [
      "wwwroot",
      "static_files/png/",
      "../gif/image.gif",
      () => `${pathe.cwd()}/wwwroot/static_files/gif/image.gif`,
    ],

    // Windows
    [String.raw`C:\foo\bar`, String.raw`.\baz`, "C:/foo/bar/baz"],
    [String.raw`\foo\bar`, String.raw`.\baz`, "/foo/bar/baz"],
    [String.raw`\foo\bar`, "..", ".", String.raw`.\baz`, "/foo/baz"],
    [String.raw`\foo\bar`, "\\tmp\\file\\", "/tmp/file"],
    [String.raw`\foo\bar`, undefined, null, "", "\\tmp\\file\\", "/tmp/file"],
    [
      String.raw`\foo\bar`,
      undefined,
      null,
      "",
      "\\tmp\\file\\",
      undefined,
      null,
      "",
      "/tmp/file",
    ],
    [
      "wwwroot",
      "static_files\\png\\",
      String.raw`..\gif\image.gif`,
      () => `${pathe.cwd()}/wwwroot/static_files/gif/image.gif`,
    ],
    [String.raw`C:\Windows\path\only`, "../../reports", "C:/Windows/reports"],
    [
      String.raw`C:\Windows\long\path\mixed/with/unix`,
      "../..",
      String.raw`..\../reports`,
      "C:/Windows/long/reports",
    ],

    // UNC paths (https://github.com/unjs/pathe/issues/245)
    [String.raw`\\server\share\file`, "//server/share/file"],
    [String.raw`\\unc-server-name\unc-path`, "//unc-server-name/unc-path"],
    [
      String.raw`\\server\share\file`,
      String.raw`..\path`,
      "//server/share/path",
    ],
    [String.raw`\\server\share\file`, "sub", "//server/share/file/sub"],
    [String.raw`//server/share/file`, "../path", "//server/share/path"],
  ]);

  describe("resolve with catastrophic process.cwd() failure", () => {
    it("still works", () => {
      const popCwd = pathe.setCwd("");
      expect(resolve(".", "./")).toEqual(".");
      expect(resolve("..", "..")).toEqual("../..");
      popCwd();
    });
  });

  runTest("toNamespacedPath", toNamespacedPath, {
    // POSIX
    "/foo/bar": "/foo/bar",

    // Windows
    "\\foo\\bar": "/foo/bar",
    "C:\\foo\\bar": "C:/foo/bar",
  });

  describe("constants", () => {
    it("delimiter", () => {
      expect(delimiter).toBe(
        globalThis.process?.platform === "win32" ? ";" : ":"
      );
    });

    it("sep should equal /", () => {
      expect(separator).toBe("/");
    });
  });

  describe("mixed namespaces", () => {
    it("nested namespaces work", () => {
      expect(posix.win32.posix.delimiter).toEqual(":");
      expect(win32.posix.win32.delimiter).toEqual(";");
    });
  });

  runTest("matchesGlob", matchesGlob, [
    ["/foo/bar", "/foo/**", true],
    [String.raw`\foo\bar`, "/foo/**", true],
    ["/foo/bar", "/{bar,foo}/**", true],
  ]);

  function _s(item: unknown) {
    return JSON.stringify(_r(item)) || "undefined";
  }

  function _r(item: unknown) {
    return typeof item === "function" ? item() : item;
  }

  type AnyFunction<TArgs extends unknown[] = never> = (
    ...args: TArgs
  ) => unknown;
  type TestCaseArray<T extends AnyFunction> = [
    ...unknown[],
    ReturnType<T> | (() => ReturnType<T>),
  ];

  function runTest<T extends AnyFunction>(
    name: string,
    function_: T,
    items: Record<PropertyKey, ReturnType<T>> | Array<TestCaseArray<T>>
  ) {
    if (!Array.isArray(items)) {
      items = Object.entries(items).map((e) => e.flat()) as Array<
        TestCaseArray<T>
      >;
    }
    describe(`${name}`, () => {
      for (const item of items) {
        const expected = item.pop() as ReturnType<T>;
        const arguments_ = item as unknown as Parameters<T>;
        it(`${name}(${arguments_.map((i) => _s(i)).join(",")}) should be ${_s(expected)}`, () => {
          expect(
            (function_ as unknown as AnyFunction<unknown[]>)(
              ...arguments_.map((i) => _r(i))
            )
          ).toEqual(_r(expected));
        });
        it(`${name}(${arguments_.map((i) => _s(i)).join(",")}) should be ${_s(
          expected
        )} on Windows`, () => {
          const rev = pathe.setCwd(String.raw`C:\Windows\path\only`);
          expect(
            (function_ as unknown as AnyFunction<unknown[]>)(
              ...arguments_.map((i) => _r(i))
            )
          ).toEqual(_r(expected));
          rev();
        });
      }
    });
  }
}).pipe(Effect.runPromise);
