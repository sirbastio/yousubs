// @vitest-environment jsdom
import { render } from "preact";
import { expect, test, vi } from "vitest";
import { Popover } from "../src/ui/popover";

test("an open menu stops being placed as soon as its page goes away", async () => {
  const watching = new Set<object>();
  class FakeResizeObserver {
    observe() {
      watching.add(this);
    }
    disconnect() {
      watching.delete(this);
    }
  }
  vi.stubGlobal("ResizeObserver", FakeResizeObserver);
  const page = document.createElement("div");
  document.body.append(page);
  const menu = (
    <Popover label="Options" class="options" button="Options">
      {() => "Choices"}
    </Popover>
  );
  render(menu, page);
  const opened = Object.assign(new Event("toggle"), { newState: "open" });
  page.querySelector("[popover]")!.dispatchEvent(opened);
  await vi.waitFor(() => expect(watching.size).toBe(1));
  render(null, page);
  expect(watching.size).toBe(0);
});
