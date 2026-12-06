import { describe, expect, it } from "vitest";
import { formatTnPhone, normalizeTnPhone } from "@/lib/phone";

describe("normalizeTnPhone", () => {
  it.each([
    ["22 123 456", "+21622123456"],
    ["+216 98-765-432", "+21698765432"],
    ["0021655123456", "+21655123456"],
    ["21671234567", "+21671234567"],
    ["(40) 123.456", "+21640123456"],
  ])("%s → %s", (input, out) => expect(normalizeTnPhone(input)).toBe(out));

  it.each(["", "1234567", "123456789", "12345678", "62345678", "+33612345678", "2212345a"])("rejects %s", (input) =>
    expect(normalizeTnPhone(input)).toBeNull(),
  );

  it("formats for display", () => expect(formatTnPhone("+21622123456")).toBe("+216 22 123 456"));
});
