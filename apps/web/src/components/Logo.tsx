/**
 * The NextUp mark: a check mark whose long stroke turns into an arrow.
 * "Done, and on to the next one." Drawn on a 32px grid so it stays sharp
 * at favicon size.
 */
export function LogoMark({ size = 24, animate = false }: { size?: number; animate?: boolean }) {
  return (
    <svg
      className={`logo-mark${animate ? " logo-draw" : ""}`}
      width={size}
      height={size}
      viewBox="0 0 32 32"
      aria-hidden="true"
    >
      <rect width="32" height="32" rx="9" className="logo-bg" />
      <path
        className="logo-stroke"
        d="M8.5 16.5l5 5L23.5 10.5"
        pathLength={1}
        fill="none"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        className="logo-stroke logo-head"
        d="M17.75 10.5h5.75v5.75"
        pathLength={1}
        fill="none"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
