function normalizeText(text: string): string {
  return text
    .normalize("NFKC")
    .replace(/[\u200B-\u200D\uFEFF]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

export function containsObviousAbuse(
  text: string
): boolean {
  const normalized = normalizeText(text);

  return /\b(idiot|moron|fuck\w*|bastard|asshole|bitch|kill\s+yourself)\b/i
    .test(normalized);
}

// Explicitly approved, neutral cricket messages.
const approvedMessages = new Set([
  "hi",
  "hello",
  "hello everyone",
  "well played",
  "good luck",
  "great cricket match",
  "what an amazing cricket match",
  "what a match",
  "great shot",
  "good batting",
  "good bowling",
  "fantastic catch",
  "great partnership",
  "exciting match",
  "what a wicket",
  "great comeback",
  "keep going"
]);

export function isApprovedQuickChat(
  text: string
): boolean {
  const normalized = normalizeText(text)
    .replace(/[.!?]+$/g, "")
    .trim();

  if (approvedMessages.has(normalized)) {
    return true;
  }

  return /^(come on|well played|good luck|let's go) (bengaluru strikers|mumbai thunder)$/
    .test(normalized);
}

// Validate display names without using AI quota.
export function isValidDisplayName(
  name: string
): boolean {
  const normalized =
    name.normalize("NFKC").trim();

  if (
    normalized.length < 2 ||
    normalized.length > 100 ||
    containsObviousAbuse(normalized)
  ) {
    return false;
  }

  // Allow Unicode letters, marks, numbers,
  // spaces and common name punctuation.
  return /^[\p{L}\p{N}][\p{L}\p{M}\p{N} .'’-]*$/u
    .test(normalized);
}