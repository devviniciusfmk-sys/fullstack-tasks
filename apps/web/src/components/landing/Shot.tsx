export interface PhoneShot {
  name: string;
  width: number;
  height: number;
}

/**
 * A real capture of the app (scripts/landing-shots.mjs), framed like a window.
 * `phone` is the same screen captured at 360 px, used on small screens.
 */
export function Shot({
  name,
  alt,
  width,
  height,
  phone,
  className = "",
}: {
  name: string;
  alt: string;
  width: number;
  height: number;
  phone?: PhoneShot;
  className?: string;
}) {
  const img = (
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
  if (!phone) return img;
  return (
    <picture>
      <source
        media="(max-width: 640px)"
        srcSet={`/landing/shots/${phone.name}.png`}
        width={phone.width}
        height={phone.height}
      />
      {img}
    </picture>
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
