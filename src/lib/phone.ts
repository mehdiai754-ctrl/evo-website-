// shortcut: allowed first digits follow PLAN.md §16 (2,3,4,5,7,9); re-check the Tunisian numbering plan before launch (B8).
const LOCAL = /^[234579]\d{7}$/;

/** Returns E.164 "+216XXXXXXXX", or null if the input is not a valid Tunisian number. */
export function normalizeTnPhone(input: string): string | null {
  let digits = input.replace(/[\s\-().]/g, "");
  if (digits.startsWith("+216")) digits = digits.slice(4);
  else if (digits.startsWith("00216")) digits = digits.slice(5);
  else if (digits.length === 11 && digits.startsWith("216")) digits = digits.slice(3);
  return LOCAL.test(digits) ? `+216${digits}` : null;
}

export function isValidTnPhone(input: string): boolean {
  return normalizeTnPhone(input) !== null;
}

/** "+21622123456" → "+216 22 123 456" */
export function formatTnPhone(e164: string): string {
  const d = e164.slice(4);
  return `+216 ${d.slice(0, 2)} ${d.slice(2, 5)} ${d.slice(5)}`;
}
