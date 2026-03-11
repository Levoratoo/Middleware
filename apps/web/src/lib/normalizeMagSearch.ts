export function normalizeMagSearch(input: string): {
  mag?: string;
  digits?: string;
  likeTerms: string[];
} {
  const trimmed = input.replace(/\s+/g, "");
  if (!trimmed) return { likeTerms: [] };

  const hasMag = /mag/i.test(trimmed);
  const digitsOnly = trimmed.replace(/\D/g, "");

  if (hasMag) {
    return { mag: trimmed.toUpperCase(), likeTerms: [trimmed.toUpperCase()] };
  }

  if (digitsOnly) {
    const padded = digitsOnly.padStart(9, "0");
    const mag = `MAG${padded}`;
    return { mag, digits: digitsOnly, likeTerms: [mag] };
  }

  return { likeTerms: [trimmed] };
}
