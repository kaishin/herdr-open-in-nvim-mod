# Open in Neovim for Herdr

In a local Herdr space, press **Cmd+Shift+P** and choose **Open in Neovim…**. Select a file in the system picker. Herdr starts `nvim` in a right split beside the source terminal, or in a new tab if there is no source pane. Cancel leaves the workspace as it was.

This is a convenience for choosing a file without typing its path. It starts a fresh Neovim process with your usual config, just as `nvim -- path/to/file` does. It does not reuse an editor session, inspect agent logs, or make network requests. It needs Neovim on Herdr’s `PATH`. Tested with Herdr 0.1.18 on macOS.

## Install

Copy `mods/open-in-nvim/` into `~/.config/herdr-app/mods/` (or `$HERDR_APP_HOME/mods/`). Do not overwrite an existing folder. Run `herdr-app check` on the installed folder. No layout or key changes are needed.

## Optional: open terminal links

Copy the array in `link-rules.json` into the installed mod’s `mod.json` as the top-level `link_handlers` property, then run `herdr-app check` again. On a personal layout, Herdr adds the handler when it first sees the rules. Check that the layout’s own `link_handlers` list includes `open-in-nvim`; it controls order and can be edited to remove or reorder the handler. Keep this handler after any more specific handlers you want to take precedence.

Cmd-click a recognized local source or text path with an extension in the rules. For a diagnostic such as `src/main.rs:42:8`, Herdr supplies the line and column and Neovim jumps to them. Directories, remote terminals, and unresolved paths keep their normal Herdr behavior. The optional handler uses macOS’s `/usr/bin/test` to check that the resolved path is a regular file. It is off by default.

## Development

Run `npm test` and `herdr-app check mods/open-in-nvim`. To check the optional link rules, copy the mod to a temporary directory, add `link_handlers` there, and run `herdr-app check` on that copy too.

For a live check, open the palette in a local space and select a text file. Confirm that Neovim opens beside the original terminal. Repeat and cancel; no pane should open. If testing link rules, print an existing path with a `:line:column` suffix in a terminal and Cmd-click it.
