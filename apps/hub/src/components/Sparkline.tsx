// Malý graf v čistém SVG, bez knihovny.
// Princip: hodnoty rozložíme rovnoměrně na šířku a výšku přepočteme mezi min a max.

type SparklineProps = {
  values: number[];
  /** Pevné meze osy Y. Bez nich se graf roztáhne mezi nejmenší a největší hodnotu. */
  min?: number;
  max?: number;
  width?: number;
  height?: number;
  /** Graf přes celou šířku rodiče (pro detail nodu). */
  responsive?: boolean;
  className?: string;
  title?: string;
};

export function Sparkline({
  values,
  min,
  max,
  width = 64,
  height = 18,
  responsive = false,
  className = "text-accent/70",
  title,
}: SparklineProps) {
  const points = values.filter(Number.isFinite);
  const w = responsive ? 300 : width;

  if (points.length < 2) {
    return <svg width={responsive ? "100%" : width} height={height} className={className} aria-hidden />;
  }

  const lo = min ?? Math.min(...points);
  const hi = max ?? Math.max(...points);
  const span = hi - lo || 1;
  const stepX = w / (points.length - 1);
  const y = (v: number) => {
    const clamped = Math.min(Math.max(v, lo), hi);
    return height - 1 - ((clamped - lo) / span) * (height - 2);
  };

  const line = points.map((v, i) => `${(i * stepX).toFixed(1)},${y(v).toFixed(1)}`).join(" ");

  return (
    <svg
      width={responsive ? "100%" : width}
      height={height}
      viewBox={`0 0 ${w} ${height}`}
      preserveAspectRatio="none"
      className={`block ${className}`}
      role="img"
      aria-label={title}
    >
      {title && <title>{title}</title>}
      {/* Plocha pod čarou: stejná barva, jen průhledná. */}
      <polygon points={`0,${height} ${line} ${w},${height}`} fill="currentColor" opacity={0.15} />
      <polyline
        points={line}
        fill="none"
        stroke="currentColor"
        strokeWidth={1.25}
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}
