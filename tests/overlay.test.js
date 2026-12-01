import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";

// Herdr's top-level View init receives no props argument; the host supplies it.
const events = [];
const host = {
  checking: () => false,
  props: () => ({ overlay: "mod-open-in-nvim" }),
  focused: () => null,
  spaces: () => [],
  pickFiles: async () => { events.push("picker opened"); return null; },
  closeOverlay: (id) => events.push(id),
};

const hooks = registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "gpui-kit") return stub("export class View {}; export function div() {};");
    if (specifier === "herdr") {
      return stub(Object.keys(host).map((name) => `export const ${name} = globalThis.herdrTestHost.${name};`).join("\n"));
    }
    return nextResolve(specifier, context);
  },
});

function stub(source) {
  return { url: `data:text/javascript,${encodeURIComponent(source)}`, shortCircuit: true };
}

test("launches the picker from a live overlay with no init argument", async () => {
  globalThis.herdrTestHost = host;
  try {
    const { default: OpenInNeovim } = await import("../mods/open-in-nvim/main.js");
    let task;
    new OpenInNeovim().init(undefined, { spawn: (fn) => { task = fn(); } });
    await task;
    assert.deepEqual(events, ["picker opened", "mod-open-in-nvim"]);
  } finally {
    hooks.deregister();
    delete globalThis.herdrTestHost;
  }
});
