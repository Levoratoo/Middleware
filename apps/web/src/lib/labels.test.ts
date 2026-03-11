import { describe, expect, it } from "vitest";
import { LABELS } from "./labels";

describe("labels", () => {
  it("should not contain garbled ??", () => {
    for (const value of Object.values(LABELS)) {
      expect(value.includes("??")).toBe(false);
    }
  });

  it("should include correct pt-BR accents", () => {
    expect(LABELS.actions).toBe("Ações");
    expect(LABELS.integrationStatus).toBe("Status Integração");
  });
});
