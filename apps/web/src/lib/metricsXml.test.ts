import { describe, expect, it } from "vitest";
import {
  buildIdentifier,
  decodeXmlEntities,
  extractDocNumber,
  extractMsg,
  extractExtRef
} from "./metricsXml";

describe("metricsXml", () => {
  it("extracts MAG and message when present", () => {
    const xml =
      '<sdixmlreturn docnumber="MAG000062481" return="0" msg="Operacao concluida" />';
    expect(extractDocNumber(xml)).toBe("MAG000062481");
    expect(extractMsg(xml)).toBe("Operacao concluida");
    const id = buildIdentifier({ rowKey: "1", xmlReturn: xml });
    expect(id.kind).toBe("MAG");
    expect(id.missingMag).toBe(false);
    expect(id.label).toBe("MAG000062481");
  });

  it("falls back to ExtRef when docnumber is empty (msg contains extref)", () => {
    const xml =
      'docnumber="" return="1" msg="Cliente inexistente: ExtRef --&gt; 23185"';
    const id = buildIdentifier({ rowKey: "207805", xmlReturn: xml });
    expect(extractDocNumber(xml)).toBe("");
    expect(extractMsg(xml)).toBe("Cliente inexistente: ExtRef --> 23185");
    expect(extractExtRef(xml)).toBe("23185");
    expect(id.kind).toBe("EXTREF");
    expect(id.label).toBe("ExtRef: 23185");
    expect(id.missingMag).toBe(true);
  });

  it("falls back to ExtRef when docnumber is empty and extref is in XML Data", () => {
    const xmlReturn = 'docnumber="" return="1" msg="Cliente inexistente"';
    const xmlData = '<row extref="23185"></row>';
    const id = buildIdentifier({ rowKey: "207805", xmlReturn, xmlData });
    expect(id.kind).toBe("EXTREF");
    expect(id.label).toBe("ExtRef: 23185");
  });

  it("falls back to rowKey when no MAG or ExtRef exists", () => {
    const id = buildIdentifier({ rowKey: "207805", xmlReturn: "", xmlData: "" });
    expect(id.kind).toBe("ROWKEY");
    expect(id.label).toBe("rowKey: 207805");
    expect(id.missingMag).toBe(true);
  });

  it("decodes xml entities", () => {
    expect(decodeXmlEntities("ExtRef --&gt; 23185")).toBe("ExtRef --> 23185");
  });
});
