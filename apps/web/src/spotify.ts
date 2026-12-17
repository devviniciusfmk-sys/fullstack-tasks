/**
 * Focus music with the Spotify embed player. The embed needs no API key and
 * no app review: the user pastes a link, and Spotify's own player plays it
 * (full tracks when they are logged in to Spotify in the browser, previews
 * otherwise). The Web API would need Spotify's approval for more than 5
 * users and a Premium account, so it is not used.
 */
const KINDS = ["playlist", "album", "track", "episode", "show", "artist"] as const;
type Kind = (typeof KINDS)[number];

const STORAGE_KEY = "nextup-focus-music";

/** Turns a Spotify link or URI into the embed player URL, or null if it is not one. */
export function spotifyEmbedUrl(input: string): string | null {
  const text = input.trim();
  let kind: string | undefined;
  let id: string | undefined;
  const uri = /^spotify:([a-z]+):([A-Za-z0-9]{22})$/.exec(text);
  if (uri) {
    [, kind, id] = uri;
  } else {
    let url: URL;
    try {
      url = new URL(text);
    } catch {
      return null;
    }
    // Only the plain Spotify host: no login part, no other port.
    if (
      url.protocol !== "https:" ||
      url.hostname !== "open.spotify.com" ||
      url.username ||
      url.password ||
      url.port
    ) {
      return null;
    }
    // Paths look like /playlist/ID, /intl-pt/playlist/ID or /embed/playlist/ID.
    const parts = url.pathname
      .split("/")
      .filter((p) => p && !p.startsWith("intl-") && p !== "embed");
    if (parts.length !== 2) return null;
    [kind, id] = parts;
  }
  if (!kind || !id || !KINDS.includes(kind as Kind) || !/^[A-Za-z0-9]{22}$/.test(id)) {
    return null;
  }
  return `https://open.spotify.com/embed/${kind}/${id}`;
}

export function readFocusMusic(): string | null {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved ? spotifyEmbedUrl(saved) : null;
  } catch {
    return null;
  }
}

export function saveFocusMusic(embedUrl: string | null): void {
  try {
    if (embedUrl) localStorage.setItem(STORAGE_KEY, embedUrl);
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Private mode or storage full: the music just is not remembered.
  }
}
