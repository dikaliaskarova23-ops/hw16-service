import { describe, expect, test } from "vitest";
import { deadlineFor, isLate } from "@/lib/deadline";

describe("срок подачи заявки", () => {
  test("25 число месяца перед периодом", () => {
    expect(deadlineFor("2027-03")).toBe("2027-02-25");
    expect(deadlineFor("2027-01")).toBe("2026-12-25");
    expect(deadlineFor("март")).toBeNull();
  });

  test("25 числа по Астане ещё успеваем, 26-го уже нет", () => {
    expect(isLate("2027-01", new Date("2026-12-25T18:59:00Z"))).toBe(false); // 23:59 в Астане
    expect(isLate("2027-01", new Date("2026-12-25T19:00:00Z"))).toBe(true); // 00:00 26-го
  });
});
