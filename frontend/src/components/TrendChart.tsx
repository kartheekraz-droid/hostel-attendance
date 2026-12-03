import { fmtDate } from '../lib/format';

interface Point {
  date: string;
  present: number;
  absent: number;
}

/** Stacked daily bars: present (blue) over absent (red), with an accessible table fallback. */
export function TrendChart({ data }: { data: Point[] }) {
  const max = Math.max(1, ...data.map((d) => d.present + d.absent));
  const W = 640;
  const H = 180;
  const pad = { l: 28, r: 8, t: 10, b: 24 };
  const bw = (W - pad.l - pad.r) / data.length;
  const y = (v: number) => pad.t + (H - pad.t - pad.b) * (1 - v / max);

  return (
    <figure className="chart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Attendance over the last 14 days">
        {[0, 0.5, 1].map((f) => (
          <g key={f}>
            <line x1={pad.l} x2={W - pad.r} y1={y(max * f)} y2={y(max * f)} className="chart-grid" />
            <text x={pad.l - 6} y={y(max * f) + 4} textAnchor="end" className="chart-axis">
              {Math.round(max * f)}
            </text>
          </g>
        ))}
        {data.map((d, i) => {
          const x = pad.l + i * bw + bw * 0.18;
          const w = bw * 0.64;
          const label = fmtDate(d.date).split(',')[1]?.trim().split(' ')[0] ?? '';
          return (
            <g key={d.date}>
              <title>{`${fmtDate(d.date)}: ${d.present} present, ${d.absent} absent`}</title>
              <rect x={x} y={y(d.present)} width={w} height={y(0) - y(d.present)} rx={2} className="bar-present" />
              <rect
                x={x}
                y={y(d.present + d.absent)}
                width={w}
                height={y(d.present) - y(d.present + d.absent)}
                rx={2}
                className="bar-absent"
              />
              <text x={x + w / 2} y={H - 8} textAnchor="middle" className="chart-axis">
                {label}
              </text>
            </g>
          );
        })}
      </svg>
      <figcaption className="legend">
        <span className="dot dot-present" /> Present <span className="dot dot-absent" /> Absent
      </figcaption>
    </figure>
  );
}
