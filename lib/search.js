export const LATVIAN_LETTERS = "āčēģīķļņšūž";
export const PLAIN_LETTERS = "acegiklnsuz";

export function plainLowercase(text) {
  let result = "";
  for (const char of text.toLowerCase()) {
    const at = LATVIAN_LETTERS.indexOf(char);
    result += at === -1 ? char : PLAIN_LETTERS[at];
  }
  return result;
}

export function escapeLike(text) {
  return text.replace(/[!%_]/g, (char) => `!${char}`);
}

export function cleanQuery(raw) {
  return plainLowercase((raw ?? "").trim().replace(/\s+/g, " "));
}
