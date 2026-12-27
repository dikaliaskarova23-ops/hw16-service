import { expect, test } from "vitest";

// Нарочно красный тест: проверяем, что защита main не даст слить такой pull request.
test("нарочно падает", () => {
  expect(1 + 1).toBe(3);
});
