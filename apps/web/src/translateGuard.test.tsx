import { act, useState } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it } from "vitest";
import { guardAgainstTranslators } from "./translateGuard";

/** What Chrome's translator does: wrap each text node in two <font> elements. */
function translate(root: HTMLElement) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const texts: Text[] = [];
  while (walker.nextNode()) texts.push(walker.currentNode as Text);
  for (const text of texts) {
    const outer = document.createElement("font");
    const inner = document.createElement("font");
    inner.textContent = `[pt] ${text.data}`;
    outer.appendChild(inner);
    text.parentNode?.replaceChild(outer, text);
  }
}

let toggle: () => void = () => {};
function Status() {
  const [done, setDone] = useState(false);
  toggle = () => setDone((d) => !d);
  return <p>{done ? <b>Done</b> : "Working"} on it</p>;
}

describe("guardAgainstTranslators", () => {
  it("keeps React running after a translator replaced its text nodes", () => {
    guardAgainstTranslators();
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    act(() => root.render(<Status />));
    translate(host);

    expect(() => act(() => toggle())).not.toThrow();
    expect(host.querySelector("p")).not.toBeNull();
    act(() => root.unmount());
  });

  it("still removes a node that is really a child", () => {
    const parent = document.createElement("div");
    const child = document.createElement("span");
    parent.appendChild(child);
    parent.removeChild(child);
    expect(parent.childNodes).toHaveLength(0);
  });
});
