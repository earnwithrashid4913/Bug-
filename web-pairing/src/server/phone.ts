import { createHash } from "node:crypto";
import {
  getCountries,
  getCountryCallingCode,
  parsePhoneNumberFromString,
  type CountryCode,
} from "libphonenumber-js/max";
import type { CountryOption } from "@/lib/types";
import { ApiError } from "./http";

let cached: CountryOption[] | null = null;

function flag(iso: string): string {
  return String.fromCodePoint(...[...iso].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65));
}

/** Countries supported for pairing (every region known to libphonenumber). */
export function listCountries(): CountryOption[] {
  if (cached) return cached;
  const names = new Intl.DisplayNames(["en"], { type: "region" });
  cached = getCountries()
    .map((iso) => ({
      iso,
      name: names.of(iso) ?? iso,
      dial: getCountryCallingCode(iso),
      flag: flag(iso),
    }))
    .filter((c) => c.name !== c.iso)
    .sort((a, b) => a.name.localeCompare(b.name));
  return cached;
}

export function hashPhone(digits: string): string {
  return createHash("sha256").update(digits).digest("hex");
}

export interface ParsedPhone {
  /** Digits only, including the country code (what Baileys expects). */
  digits: string;
  /** Safe-to-display masked number. */
  masked: string;
  hash: string;
}

export function maskDigits(dial: string, digits: string): string {
  return `+${dial} ••• ••${digits.slice(-3)}`;
}

/** Validates the client-supplied country + number on the server and normalises it. */
export function parsePhone(country: unknown, number: unknown): ParsedPhone {
  if (typeof country !== "string" || !/^[A-Za-z]{2}$/.test(country)) {
    throw new ApiError(400, "UNSUPPORTED_COUNTRY", "Please select a valid country.");
  }
  const iso = country.toUpperCase();
  if (!listCountries().some((c) => c.iso === iso)) {
    throw new ApiError(400, "UNSUPPORTED_COUNTRY", "This country is not supported.");
  }
  if (typeof number !== "string" || number.length > 24 || !/^[0-9+\-\s().]+$/.test(number)) {
    throw new ApiError(400, "INVALID_NUMBER", "Enter a valid phone number using digits only.");
  }
  const parsed = parsePhoneNumberFromString(number, iso as CountryCode);
  if (!parsed || !parsed.isValid()) {
    throw new ApiError(400, "INVALID_NUMBER", "That phone number does not look valid for the selected country.");
  }
  const type = parsed.getType();
  if (type && type !== "MOBILE" && type !== "FIXED_LINE_OR_MOBILE") {
    throw new ApiError(400, "INVALID_NUMBER", "Please enter a mobile number that is registered on WhatsApp.");
  }
  const digits = `${parsed.countryCallingCode}${parsed.nationalNumber}`;
  return {
    digits,
    masked: maskDigits(String(parsed.countryCallingCode), String(parsed.nationalNumber)),
    hash: hashPhone(digits),
  };
}
