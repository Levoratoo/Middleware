import { describe, expect, it } from "vitest";
import { clampInt } from "../utils/validate";
import { AppError } from "../utils/errors";
import {
  resolveRowKeyStrategy,
  validateFilterDependencies,
  type ImportListFilters,
  type ResolvedColumns
} from "../services/importsService";

describe("clampInt", () => {
  it("clamps within bounds", () => {
    expect(clampInt(10, 1, 20)).toBe(10);
    expect(clampInt(-5, 1, 20)).toBe(1);
    expect(clampInt(999, 1, 20)).toBe(20);
  });
});

describe("resolveRowKeyStrategy", () => {
  it("prefers hash when configured", () => {
    expect(resolveRowKeyStrategy("id", "hash")).toBe("hash");
  });

  it("uses pk when available", () => {
    expect(resolveRowKeyStrategy("id", "")).toBe("pk");
  });

  it("falls back to hash when no pk", () => {
    expect(resolveRowKeyStrategy(null, "")).toBe("hash");
  });
});

describe("validateFilterDependencies", () => {
  const baseFilters: ImportListFilters = {
    page: 1,
    limit: 50,
    lookbackDays: 30
  };

  const columns: ResolvedColumns = {
    pkColumn: null,
    orderNumberColumn: null,
    xmlReturnColumn: null,
    xmlDataColumn: null,
    rowKeyStrategy: "hash"
  };

  it("throws when orderNumber filter used without column", () => {
    expect(() =>
      validateFilterDependencies({ ...baseFilters, orderNumber: "123" }, columns)
    ).toThrow(AppError);
  });

  it("throws when xmlReturn filter used without column", () => {
    expect(() =>
      validateFilterDependencies({ ...baseFilters, xmlReturn: "abc" }, columns)
    ).toThrow(AppError);
  });

  it("throws when xmlData filter used without column", () => {
    expect(() =>
      validateFilterDependencies({ ...baseFilters, xmlData: "abc" }, columns)
    ).toThrow(AppError);
  });
});