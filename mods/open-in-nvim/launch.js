const TITLE = "Open in Neovim";
const EDITOR = "nvim";

function position(value) {
  return Number.isInteger(value) && value > 0 && value <= 2147483647;
}

export function editorArgv(path, { line, column } = {}) {
  const args = [EDITOR];
  if (position(line)) {
    args.push(`+call cursor(${line}, ${position(column) ? column : 1})`);
  }
  return [...args, "--", path];
}

function localSpace(host, context) {
  const spaces = host.spaces();
  const space = context?.space
    ? spaces.find((s) => s.id === context.space)
    : spaces.find((s) => s.active);
  if (context?.space && !space) throw new Error("The original space is no longer open.");
  if (space?.machine) throw new Error("Open files from a local Herdr space.");
  return space;
}

async function checkEditor(host) {
  let result;
  try {
    result = await host.exec(EDITOR, ["--version"], { timeout: 3000 });
  } catch (error) {
    throw new Error(`Herdr could not run nvim. Check that Neovim is on its PATH. ${error.message}`);
  }
  if (result.code !== 0) throw new Error("nvim --version failed. Check your Neovim installation.");
}

function launchCommand(host, context, path, location) {
  const space = localSpace(host, context);
  const argv = editorArgv(path, location);
  const pane = context?.pane && host.panes().find((p) =>
    p.pane === context.pane && p.tab === context.tab && p.terminal);
  if (pane) return ["pane.split", { direction: "right", pane: pane.pane, argv }];

  const args = { name: EDITOR, argv };
  if (space) args.space = space.id;
  const folder = context?.cwd || space?.folder;
  if (folder) args.folder = folder;
  return ["tab.new", args];
}

export async function pickAndOpen(host, overlay) {
  const focused = host.focused();
  const space = focused?.space ?? host.spaces().find((s) => s.active)?.id;
  const context = { ...focused, space };
  let command;
  try {
    localSpace(host, context);
    const [path] = (await host.pickFiles({ prompt: TITLE })) ?? [];
    if (!path) return;
    await checkEditor(host);
    command = launchCommand(host, context, path);
  } catch (error) {
    host.notify({ title: TITLE, body: error.message, level: "error" });
  } finally {
    host.closeOverlay(overlay);
  }
  if (command) host.run(...command);
}

export async function openLink(host, { link, source }) {
  if (link.kind !== "file" || !link.path || source.machine) return "pass";
  try {
    localSpace(host, source);
    // Herdr resolves existing paths, including directories. Edit regular files only.
    if ((await host.exec("/usr/bin/test", ["-f", link.path], { timeout: 3000 })).code !== 0) return "pass";
    await checkEditor(host);
    host.run(...launchCommand(host, source, link.path, link));
    return "handled";
  } catch {
    return "pass";
  }
}
