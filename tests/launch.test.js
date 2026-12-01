import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { editorArgv, openLink, pickAndOpen } from "../mods/open-in-nvim/launch.js";

const origin = { space: "local", tab: "source-tab", pane: "source-pane", cwd: "/repo" };
const file = "/repo/-a quote's 雪.txt";

function app(overrides = {}) {
  const calls = [];
  const host = {
    calls,
    focused: () => origin,
    spaces: () => [{ id: "local", machine: null, folder: "/repo", active: true }],
    panes: () => [{ pane: "source-pane", tab: "source-tab", terminal: "t1" }],
    pickFiles: async () => [file],
    exec: async () => ({ code: 0 }),
    closeOverlay: (...args) => calls.push(["close", ...args]),
    notify: (...args) => calls.push(["notify", ...args]),
    run: (...args) => calls.push(["run", ...args]),
    ...overrides,
  };
  return host;
}

test("opens the selected path beside the source pane even if focus moves", async () => {
  let focused = origin;
  const host = app({
    focused: () => focused,
    pickFiles: async () => {
      focused = { ...origin, tab: "other-tab", pane: "other-pane" };
      return [file];
    },
  });
  await pickAndOpen(host, "picker");
  assert.deepEqual(host.calls, [
    ["close", "picker"],
    ["run", "pane.split", { direction: "right", pane: "source-pane", argv: ["nvim", "--", file] }],
  ]);
});

test("opens a tab in the original space when its pane is unavailable", async () => {
  const host = app({ panes: () => [] });
  await pickAndOpen(host, "picker");
  assert.deepEqual(host.calls.at(-1), [
    "run", "tab.new", { name: "nvim", space: "local", folder: "/repo", argv: ["nvim", "--", file] },
  ]);
});

test("cancel closes the picker without looking up or launching Neovim", async () => {
  const host = app({ pickFiles: async () => null, exec: () => assert.fail("unexpected program launch") });
  await pickAndOpen(host, "picker");
  assert.deepEqual(host.calls, [["close", "picker"]]);
});

test("reports a missing editor without creating a pane", async () => {
  const host = app({ exec: async () => { throw new Error("program not found"); } });
  await pickAndOpen(host, "picker");
  assert.deepEqual(host.calls.map(([call]) => call), ["notify", "close"]);
  assert.match(host.calls[0][1].body, /Neovim is on its PATH/);
});

test("does not offer a local picker in a remote space", async () => {
  const host = app({
    spaces: () => [{ id: "local", machine: "remote", active: true }],
    pickFiles: () => assert.fail("unexpected picker"),
  });
  await pickAndOpen(host, "picker");
  assert.deepEqual(host.calls.map(([call]) => call), ["notify", "close"]);
  assert.match(host.calls[0][1].body, /local Herdr space/);
});

test("opens a resolved diagnostic in the clicked pane at its line and column", async () => {
  const host = app({ focused: () => ({ ...origin, pane: "other-pane" }) });
  const source = { ...origin, machine: null };
  assert.equal(await openLink(host, { source, link: { kind: "file", path: file, line: 42, column: 8 } }), "handled");
  assert.deepEqual(host.calls, [["run", "pane.split", {
    direction: "right", pane: "source-pane", argv: ["nvim", "+call cursor(42, 8)", "--", file],
  }]]);
});

test("passes through remote, unresolved, and non-file targets", async () => {
  const host = app({ exec: async (program) => {
    assert.equal(program, "/usr/bin/test");
    return { code: 1 };
  } });
  const local = { ...origin, machine: null };
  assert.equal(await openLink(host, { source: local, link: { kind: "url", url: "https://example.com" } }), "pass");
  assert.equal(await openLink(host, { source: local, link: { kind: "file", path: null } }), "pass");
  assert.equal(await openLink(host, { source: { ...local, machine: "remote" }, link: { kind: "file", path: file } }), "pass");
  assert.equal(await openLink(host, { source: local, link: { kind: "file", path: "/repo/directory.rs" } }), "pass");
  assert.deepEqual(host.calls, []);
});

test("Neovim reads the filename literally and lands on the requested position", (t) => {
  const version = spawnSync("nvim", ["--version"]);
  if (version.error?.code === "ENOENT") return t.skip("Neovim is not installed");
  assert.equal(version.status, 0, String(version.stderr));

  const dir = realpathSync(mkdtempSync(join(tmpdir(), "open-in-nvim-")));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const path = join(dir, "-a quote's 雪.txt");
  writeFileSync(path, "first\nsecond\nthird\n");
  const [command, jump, separator, arg] = editorArgv(path, { line: 2, column: 3 });
  const result = spawnSync(command, [
    "--clean", "--headless", "-i", "NONE", "-n", jump,
    "-c", 'call assert_equal($NVIM_TEST_PATH, expand("%:p")) | call assert_equal([2,3], [line("."),col(".")]) | if !empty(v:errors) | echo v:errors | cquit | endif | qa!',
    separator, arg,
  ], { env: { ...process.env, NVIM_TEST_PATH: path }, encoding: "utf8", timeout: 5000 });
  assert.equal(result.status, 0, result.stderr || String(result.error));
});
