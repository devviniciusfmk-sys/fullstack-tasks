/**
 * The name shown next to the avatar: the display name when set, otherwise
 * the part of the email before "@" (e.g. "viniciusfmk36").
 */
export function displayNameFor(displayName: string | null, email: string): string {
  if (displayName) return displayName;
  const prefix = email.split("@")[0];
  return prefix === "" ? email : prefix;
}

/**
 * Initials for the avatar circle: first letters of the first two words of
 * the display name ("Ana Souza" -> "AS"), or of the email prefix when
 * there is no display name ("viniciusfmk36" -> "V").
 */
export function initialsFor(displayName: string | null, email: string): string {
  const name = displayNameFor(displayName, email);
  const words = name.split(/[\s._-]+/).filter((w) => w.length > 0);
  if (words.length === 0) return "?";
  if (words.length === 1) return words[0][0].toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
}
