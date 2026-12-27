import { expect, test } from "vitest";
import { parseAmount } from "@/lib/requests";

test("сумма заявки: больше нуля и не более двух знаков", () => {
  expect(parseAmount("1 250 000,50")).toBe(1250000.5);
  expect(parseAmount("0")).toBeNull();
  expect(parseAmount("10,555")).toBeNull();
  expect(parseAmount("-5")).toBeNull();
});
