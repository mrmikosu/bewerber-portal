/** Editable Soft-Launch legal copy — fill before public hosting. */
export const LEGAL = {
  siteName: "Mappenwerk",
  operatorName: "Michael Wollgramm",
  street: "Krokusstrasse 86",
  postalCode: "12357",
  city: "Berlin",
  country: "Deutschland",
  email: "bewerbung@wollgramm.de",
  phone: "030-66623236",
  /** Optional: USt-ID, Handelsregister, etc. */
  extras: [] as string[],
} as const;

export function legalAddressLines(): string[] {
  return [
    LEGAL.operatorName,
    LEGAL.street,
    `${LEGAL.postalCode} ${LEGAL.city}`.trim(),
    LEGAL.country,
  ].filter(Boolean);
}
