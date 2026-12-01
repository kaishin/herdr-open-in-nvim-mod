import { View, div } from "gpui-kit";
import * as host from "herdr";
import { pickAndOpen } from "./launch.js";

export default class OpenInNeovim extends View {
  init(_props, cx) {
    if (host.checking()) return;
    const overlay = host.props()?.overlay;
    if (overlay) cx.spawn(async () => pickAndOpen(host, overlay));
  }

  render() {
    return div().size_full().flex().items_center().justify_center()
      .text_size(13).text_color(host.theme().foreground)
      .child("Choose a file to open in Neovim");
  }
}
