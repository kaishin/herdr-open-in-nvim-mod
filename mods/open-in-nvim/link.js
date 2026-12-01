import * as host from "herdr";
import { openLink } from "./launch.js";

export function handleLink(click) {
  return openLink(host, click);
}
