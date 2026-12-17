import { Music } from "lucide-react";
import { type FormEvent, useState } from "react";
import { readFocusMusic, saveFocusMusic, spotifyEmbedUrl } from "../spotify";

/**
 * A Spotify player inside the focus timer. The user pastes a playlist (or
 * album, track, podcast) link once; it is kept in this browser only.
 */
export function FocusMusic() {
  const [embed, setEmbed] = useState<string | null>(() => readFocusMusic());
  const [editing, setEditing] = useState(false);
  const [link, setLink] = useState("");
  const [error, setError] = useState("");

  function handleSave(event: FormEvent): void {
    event.preventDefault();
    const url = spotifyEmbedUrl(link);
    if (!url) {
      setError("Paste a Spotify link, like open.spotify.com/playlist/…");
      return;
    }
    saveFocusMusic(url);
    setEmbed(url);
    setEditing(false);
    setLink("");
    setError("");
  }

  function handleRemove(): void {
    saveFocusMusic(null);
    setEmbed(null);
    setEditing(false);
  }

  if (embed && !editing) {
    return (
      <div className="focus-music">
        <iframe
          title="Spotify player"
          src={embed}
          width="100%"
          height="80"
          loading="lazy"
          allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
          sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox"
          referrerPolicy="strict-origin-when-cross-origin"
        />
        <div className="focus-music-actions">
          <button
            type="button"
            className="btn btn-ghost btn-small"
            onClick={() => setEditing(true)}
          >
            Change music
          </button>
          <button type="button" className="btn btn-ghost btn-small" onClick={handleRemove}>
            Remove
          </button>
        </div>
      </div>
    );
  }

  return (
    <form className="focus-music focus-music-form" onSubmit={handleSave}>
      <label htmlFor="focus-music-link">
        <Music className="i i-sm" aria-hidden="true" />
        Focus music
      </label>
      <div className="agent-row">
        <input
          id="focus-music-link"
          className="input"
          value={link}
          onChange={(e) => setLink(e.target.value)}
          placeholder="Paste a Spotify playlist link"
          inputMode="url"
          autoComplete="off"
        />
        <button type="submit" className="btn btn-secondary">
          Play
        </button>
      </div>
      {error ? (
        <p role="alert" className="error">
          {error}
        </p>
      ) : null}
    </form>
  );
}
