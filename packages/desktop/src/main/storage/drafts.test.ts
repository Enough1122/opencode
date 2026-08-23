import { expect, jest, test } from "bun:test"
import { mkdtemp, rm } from "node:fs/promises"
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

test("ignores writes after close instead of touching the closed database", async () => {
  const directory = await mkdtemp(join(tmpdir(), "opencode-drafts-"))
  try {
    const store = createDesktopDraftStore(join(directory, "drafts.sqlite"))
    jest.useFakeTimers()
    const draft = JSON.stringify({ text: "latest" })
    store.set("prompt", draft)
    store.close()
    store.set("prompt", JSON.stringify({ text: "ignored" }))
    jest.advanceTimersByTime(500)
    jest.useRealTimers()

    const reopened = createDesktopDraftStore(join(directory, "drafts.sqlite"))
    try {
      expect(reopened.get("prompt")).toBe(draft)
    } finally {
      reopened.close()
    }
  } finally {
    await rm(directory, { recursive: true, force: true })
  }
})
