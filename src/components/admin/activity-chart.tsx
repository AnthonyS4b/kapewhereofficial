"use client";

import { useMemo, useState } from "react";
import type { ActivityBucket } from "@/lib/admin-data";

export interface ChartSeriesConfig {
  key: keyof Pick<
    ActivityBucket,
    "views" | "searches" | "directions" | "registrations" | "suggestions" | "saves"
  >;
  label: string;
  color: string;
}

interface ActivityChartProps {
  data: ActivityBucket[];
  series: ChartSeriesConfig[];
  height?: number;
  emptyLabel?: string;
}

export function ActivityChart({
  data,
  series,
  height = 240,
  emptyLabel = "No recorded activity in this timeframe yet.",
}: ActivityChartProps) {
  const [hiddenKeys, setHiddenKeys] = useState<ReadonlySet<string>>(
    () => new Set(),
  );
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  const visibleSeries = useMemo(
    () => series.filter((s) => !hiddenKeys.has(s.key)),
    [hiddenKeys, series],
  );

  const maxValue = useMemo(() => {
    let max = 0;
    for (const row of data) {
      for (const s of visibleSeries) {
        const val = row[s.key];
        if (val > max) max = val;
      }
    }
    return max;
  }, [data, visibleSeries]);

  const toggleSeries = (key: string) => {
    setHiddenKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else if (next.size < series.length - 1) next.add(key);
      return next;
    });
  };

  const viewWidth = 760;
  const viewHeight = height;
  const padLeft = 40;
  const padRight = 16;
  const padTop = 14;
  const padBottom = 30;
  const chartW = viewWidth - padLeft - padRight;
  const chartH = viewHeight - padTop - padBottom;

  const yMax = Math.max(4, Math.ceil(maxValue * 1.15));
  const yTicks = [0, Math.round(yMax / 2), yMax];

  const xFor = (index: number) => {
    if (data.length <= 1) return padLeft + chartW / 2;
    return padLeft + (index / (data.length - 1)) * chartW;
  };

  const yFor = (val: number) => padTop + chartH - (val / yMax) * chartH;

  const labelStep = Math.max(1, Math.ceil(data.length / 7));
  const activeHoveredIndex =
    hoveredIndex !== null && hoveredIndex >= 0 && hoveredIndex < data.length
      ? hoveredIndex
      : null;
  const hoveredRow =
    activeHoveredIndex !== null ? data[activeHoveredIndex] : null;

  return (
    <div>
      {/* Series Legend / Toggles */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {series.map((s) => {
            const active = !hiddenKeys.has(s.key);
            const total = data.reduce((sum, row) => sum + row[s.key], 0);
            return (
              <button
                key={s.key}
                type="button"
                aria-pressed={active}
                onClick={() => toggleSeries(s.key)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                  active
                    ? "border-espresso/15 bg-white text-espresso"
                    : "border-espresso/10 bg-stone-100/70 text-espresso/40"
                }`}
              >
                <span
                  aria-hidden="true"
                  className="size-2 rounded-full"
                  style={{
                    backgroundColor: active ? s.color : "#a8a29e",
                  }}
                />
                <span>{s.label}</span>
                <span className="font-mono text-[11px] tabular-nums text-espresso/60">
                  {total.toLocaleString()}
                </span>
              </button>
            );
          })}
        </div>

        {hoveredRow ? (
          <div className="flex flex-wrap items-center gap-3 rounded-lg bg-[#f4efe6] px-2.5 py-1 text-xs">
            <span className="font-semibold text-espresso">
              {hoveredRow.label}
            </span>
            {visibleSeries.map((s) => (
              <span
                key={s.key}
                className="inline-flex items-center gap-1 font-mono text-[11px] tabular-nums text-espresso/80"
              >
                <span
                  className="size-1.5 rounded-full"
                  style={{ backgroundColor: s.color }}
                />
                {s.label}: <strong>{hoveredRow[s.key]}</strong>
              </span>
            ))}
          </div>
        ) : (
          <span className="text-[11px] text-espresso/50">
            Hover any point to inspect counts
          </span>
        )}
      </div>

      {data.length === 0 ? (
        <div className="grid h-48 place-items-center rounded-xl border border-dashed border-espresso/15 bg-stone-50/60 text-xs text-espresso/55">
          {emptyLabel}
        </div>
      ) : (
        <div className="relative w-full overflow-x-auto">
          <svg
            viewBox={`0 0 ${viewWidth} ${viewHeight}`}
            className="h-auto w-full min-w-[460px] select-none"
            role="img"
            aria-label="Platform activity timeline chart"
            onMouseLeave={() => setHoveredIndex(null)}
          >
            {/* Horizontal grid lines */}
            {yTicks.map((tick) => {
              const y = yFor(tick);
              return (
                <g key={tick}>
                  <line
                    x1={padLeft}
                    x2={viewWidth - padRight}
                    y1={y}
                    y2={y}
                    stroke="rgba(35,26,18,0.09)"
                    strokeDasharray={tick === 0 ? undefined : "3 3"}
                  />
                  <text
                    x={padLeft - 8}
                    y={y + 4}
                    textAnchor="end"
                    className="fill-espresso/50 font-mono text-[10px]"
                  >
                    {tick}
                  </text>
                </g>
              );
            })}

            {/* Area + Line paths (or single-point dots when data.length === 1) */}
            {visibleSeries.map((s) => {
              if (data.length === 1) {
                return (
                  <circle
                    key={s.key}
                    cx={xFor(0)}
                    cy={yFor(data[0][s.key])}
                    r={4}
                    fill={s.color}
                  />
                );
              }

              const points = data.map((row, idx) => `${xFor(idx)},${yFor(row[s.key])}`);
              const linePath = `M ${points.join(" L ")}`;
              const areaPath = `${linePath} L ${xFor(data.length - 1)},${yFor(0)} L ${xFor(0)},${yFor(0)} Z`;

              return (
                <g key={s.key}>
                  <path d={areaPath} fill={s.color} fillOpacity={0.07} />
                  <path
                    d={linePath}
                    fill="none"
                    stroke={s.color}
                    strokeWidth={2.2}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </g>
              );
            })}

            {/* Active hover indicator */}
            {activeHoveredIndex !== null && hoveredRow !== null && (
              <g>
                <line
                  x1={xFor(activeHoveredIndex)}
                  x2={xFor(activeHoveredIndex)}
                  y1={padTop}
                  y2={padTop + chartH}
                  stroke="rgba(35,26,18,0.22)"
                  strokeDasharray="3 3"
                />
                {visibleSeries.map((s) => (
                  <circle
                    key={s.key}
                    cx={xFor(activeHoveredIndex)}
                    cy={yFor(hoveredRow[s.key])}
                    r={4}
                    fill="#ffffff"
                    stroke={s.color}
                    strokeWidth={2.2}
                  />
                ))}
              </g>
            )}

            {/* X-axis labels (avoid crowding the penultimate label against the last label) */}
            {data.map((row, idx) => {
              const isLast = idx === data.length - 1;
              const minGapBeforeLast = Math.max(1, Math.ceil(labelStep * 0.7));
              const show =
                isLast ||
                (idx % labelStep === 0 && idx <= data.length - 1 - minGapBeforeLast);
              if (!show) return null;
              return (
                <text
                  key={row.key}
                  x={xFor(idx)}
                  y={viewHeight - 8}
                  textAnchor={
                    idx === 0
                      ? "start"
                      : idx === data.length - 1
                        ? "end"
                        : "middle"
                  }
                  className="fill-espresso/55 font-mono text-[10px]"
                >
                  {row.label}
                </text>
              );
            })}

            {/* Invisible hover columns for crisp pointer hit-testing */}
            {data.map((row, idx) => {
              const colWidth = data.length > 1 ? chartW / (data.length - 1) : chartW;
              const x = Math.max(padLeft, xFor(idx) - colWidth / 2);
              return (
                <rect
                  key={`hit-${row.key}`}
                  x={x}
                  y={padTop}
                  width={Math.min(colWidth, viewWidth - padRight - x)}
                  height={chartH}
                  fill="transparent"
                  onMouseEnter={() => setHoveredIndex(idx)}
                  onClick={() =>
                    setHoveredIndex((prev) => (prev === idx ? null : idx))
                  }
                />
              );
            })}
          </svg>
        </div>
      )}

      {data.length > 0 && maxValue === 0 && (
        <p className="mt-2 text-xs text-espresso/55">{emptyLabel}</p>
      )}
    </div>
  );
}
