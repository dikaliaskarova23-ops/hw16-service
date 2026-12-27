import { expect, test } from "vitest";
import { isEnabled } from "@/lib/flags";

test("новая функция включена вне продакшена", () => {
  expect(isEnabled("deadline_check", { VERCEL_ENV: "preview" })).toBe(true);
  expect(isEnabled("deadline_check", {})).toBe(true);
});

test("в продакшене выключена, пока владелец не включит", () => {
  expect(isEnabled("deadline_check", { VERCEL_ENV: "production" })).toBe(false);
  expect(isEnabled("deadline_check", { VERCEL_ENV: "production", FEATURE_DEADLINE_CHECK: "on" })).toBe(true);
});
