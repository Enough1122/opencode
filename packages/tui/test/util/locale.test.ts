import { expect, test } from "bun:test"
import { Locale } from "../../src/util/locale"

test("truncates text from the right by terminal width", () => {
  expect(Locale.truncateWidth("abcdefgh", 5)).toBe("abcd…")
  expect(Locale.truncateWidth("ab界cd", 5)).toBe("ab界…")
  expect(Locale.truncateWidth("abcdefgh", 1)).toBe("…")
  expect(Locale.truncateWidth("abcdefgh", 0)).toBe("")
})

test("takes whole graphemes within terminal width", () => {
  expect(Locale.takeWidth("ab界cd", 4)).toBe("ab界")
  expect(Locale.graphemes("a👨‍👩‍👧‍👦b")).toEqual(["a", "👨‍👩‍👧‍👦", "b"])
})

const loneSurrogate = (value: string) =>
  /[\uD800-\uDFFF]/.test(value.replace(/[\uD800-\uDBFF][\uDC00-\uDFFF]/g, ""))

test("truncates emoji by code points without splitting surrogate pairs", () => {
  expect("👍".length).toBe(2)
  expect(Locale.truncate("👍👍👍👍", 2)).toBe("👍…")
  expect(Locale.truncate("a👍b👍c", 3)).toBe("a👍…")
  expect(Locale.truncateLeft("👍👍👍👍", 2)).toBe("…👍")
  expect(Locale.truncateMiddle("a👍ccccccccccccc", 5)).toBe("a👍…cc")
})

test("truncates cjk and mixed strings on whole characters", () => {
  expect(Locale.truncate("中文标题测试", 5)).toBe("中文标题…")
  expect(Locale.truncateLeft("中文标题测试", 5)).toBe("…标题测试")
  expect(Locale.truncateMiddle("中文标题很长需要截断处理", 9)).toBe("中文标题…截断处理")
  expect(Locale.truncate("ab👍cd界", 4)).toBe("ab👍…")
})

test("keeps short strings untouched regardless of utf-16 length", () => {
  expect(Locale.truncate("👍", 2)).toBe("👍")
  expect(Locale.truncateLeft("中界", 2)).toBe("中界")
  expect(Locale.truncateMiddle("a界b", 35)).toBe("a界b")
})

test("truncated results contain no lone surrogates and keep expected widths", () => {
  const results = [
    Locale.truncate("👍👍👍👍", 2),
    Locale.truncateLeft("👍👍👍👍", 2),
    Locale.truncateMiddle("a👍ccccccccccccc", 5),
    Locale.truncate("中文标题测试", 5),
    Locale.truncate("ab👍cd界", 4),
  ]
  for (const result of results) {
    expect(loneSurrogate(result)).toBe(false)
  }
  expect(Bun.stringWidth(results[0])).toBe(3)
  expect(Bun.stringWidth(results[3])).toBe(9)
})
