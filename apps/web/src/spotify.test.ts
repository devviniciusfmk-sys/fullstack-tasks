import { beforeEach, describe, expect, it } from "vitest";
import { readFocusMusic, saveFocusMusic, spotifyEmbedUrl } from "./spotify";

const ID = "37i9dQZF1DX8NTLI2TtZa6";

describe("spotifyEmbedUrl", () => {
  it("accepts share links, localized links, embed links and URIs", () => {
    const embed = `https://open.spotify.com/embed/playlist/${ID}`;
    expect(spotifyEmbedUrl(`https://open.spotify.com/playlist/${ID}?si=abc123`)).toBe(embed);
    expect(spotifyEmbedUrl(`https://open.spotify.com/intl-pt/playlist/${ID}`)).toBe(embed);
    expect(spotifyEmbedUrl(`  https://open.spotify.com/embed/playlist/${ID}  `)).toBe(embed);
    expect(spotifyEmbedUrl(`spotify:playlist:${ID}`)).toBe(embed);
    expect(spotifyEmbedUrl(`https://open.spotify.com/album/${ID}`)).toBe(
      `https://open.spotify.com/embed/album/${ID}`,
    );
  });

  it("refuses anything that is not a Spotify link", () => {
    expect(spotifyEmbedUrl("lofi beats")).toBeNull();
    expect(spotifyEmbedUrl(`https://evil.example/playlist/${ID}`)).toBeNull();
    expect(spotifyEmbedUrl(`http://open.spotify.com/playlist/${ID}`)).toBeNull();
    expect(spotifyEmbedUrl(`https://open.spotify.com/user/${ID}`)).toBeNull();
    expect(spotifyEmbedUrl("https://open.spotify.com/playlist/short")).toBeNull();
  });

  it("refuses a link with a login part, another port or extra path", () => {
    expect(spotifyEmbedUrl(`https://user:pass@open.spotify.com/playlist/${ID}`)).toBeNull();
    expect(spotifyEmbedUrl(`https://user@open.spotify.com/playlist/${ID}`)).toBeNull();
    expect(spotifyEmbedUrl(`https://open.spotify.com:8443/playlist/${ID}`)).toBeNull();
    expect(spotifyEmbedUrl(`https://open.spotify.com/playlist/${ID}/extra`)).toBeNull();
  });
});

describe("focus music storage", () => {
  beforeEach(() => localStorage.clear());

  it("remembers the player and ignores a tampered value", () => {
    saveFocusMusic(`https://open.spotify.com/embed/playlist/${ID}`);
    expect(readFocusMusic()).toBe(`https://open.spotify.com/embed/playlist/${ID}`);
    localStorage.setItem("nextup-focus-music", "javascript:alert(1)");
    expect(readFocusMusic()).toBeNull();
    saveFocusMusic(null);
    expect(readFocusMusic()).toBeNull();
  });
});
