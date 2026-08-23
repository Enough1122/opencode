import { expect, test } from "bun:test"
import { mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { createDesktopDraftStore } from "./drafts"

test("flushes the latest buffered draft and stores blobs", () => {
  const store = createDesktopDraftStore(":memory:")
  store.set("prompt", "first")
  store.set("prompt", "latest")
  expect(store.get("prompt")).toBe("latest")
  store.flush()
  expect(store.get("prompt")).toBe("latest")

  const bytes = new TextEncoder().encode("image")
  const id = store.putBlob(bytes)
  expect(store.getBlob(id)).toEqual(bytes)
  store.close()
})

test("ignores drafts arriving after close", async () => {
  const dir = mkdtempSync(join(tmpdir(), "opencode-drafts-close-"))
  const file = join(dir, "drafts.sqlite")
  const store = createDesktopDraftStore(file)
  store.set("prompt", JSON.stringify({ text: "latest" }))
  store.close()

  store.set("prompt", JSON.stringify({ text: "late" }))
  await Bun.sleep(600)

  const reopened = createDesktopDraftStore(file)
  expect(reopened.get("prompt")).toBe(JSON.stringify({ text: "latest" }))
  reopened.close()
  rmSync(dir, { recursive: true, force: true })
})
