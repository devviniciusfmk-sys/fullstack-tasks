/** A real capture of the app (scripts/landing-shots.mjs), framed like a window. */
export function Shot({
  name,
  alt,
  width,
  height,
  className = "",
}: {
  name: string;
  alt: string;
  width: number;
  height: number;
  className?: string;
}) {
  return (
    <img
      className={`l-shot ${className}`.trim()}
      src={`/landing/shots/${name}.png`}
      alt={alt}
      width={width}
      height={height}
      loading="lazy"
      decoding="async"
    />
  );
}

/** A mood picture for a scene. Illustration only: it never shows the app. */
export function Scene({ name, className = "" }: { name: string; className?: string }) {
  return (
    <img
      className={`l-scene-img ${className}`.trim()}
      src={`/landing/scenes/${name}.webp`}
      alt=""
      width={1200}
      height={900}
      loading="lazy"
      decoding="async"
    />
  );
}
