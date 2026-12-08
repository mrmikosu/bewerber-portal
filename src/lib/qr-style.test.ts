import { describe, expect, it } from "vitest";
import { DEFAULT_QR_STYLE, isHexColor, parseQrStyle } from "@/lib/qr-style";

describe("qr-style", () => {
  it("validates hex colors", () => {
    expect(isHexColor("#fff")).toBe(true);
    expect(isHexColor("#112233")).toBe(true);
    expect(isHexColor("red")).toBe(false);
  });

  it("falls back to defaults for junk input", () => {
    expect(parseQrStyle(null)).toEqual(DEFAULT_QR_STYLE);
    expect(parseQrStyle("{not-json")).toEqual(DEFAULT_QR_STYLE);
  });

  it("parses partial style JSON", () => {
    const style = parseQrStyle({ fg: "#112233", logoSize: 0.5 });
    expect(style.fg).toBe("#112233");
    expect(style.logoSize).toBe(0.28);
  });
});
