type WaveEdgeProps = {
  /** Fill colour: the colour of the section this edge belongs to. */
  color: string;
  className?: string;
};

/**
 * A hand-cut wavy top edge. Place it as the first child of a `relative`
 * section so the section rolls in over the one above like a swell.
 */
export default function WaveEdge({ color, className }: WaveEdgeProps) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 1440 56"
      preserveAspectRatio="none"
      className={`pointer-events-none absolute left-0 top-0 h-10 w-full -translate-y-[calc(100%-1px)] md:h-14 ${className ?? ""}`}
      fill={color}
    >
      <path d="M0,56 L0,30 C120,8 260,44 420,26 C600,6 760,46 940,24 C1100,6 1260,40 1440,20 L1440,56 Z" />
    </svg>
  );
}
