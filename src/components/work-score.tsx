import { getScoreTone } from "@/lib/cafes";

export function WorkScoreBadge({ score }: { score: number }) {
  const tone = getScoreTone(score);

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full ${tone.bg} ${tone.text} px-2.5 py-1 text-[11px] font-bold shadow-sm ring-2 ring-white/60`}
      title={`Work score ${score.toFixed(1)} out of 5`}
    >
      {score.toFixed(1)}
      <span className="text-[9px] font-semibold uppercase tracking-wider">
        work
      </span>
    </span>
  );
}

export function WorkScorePanel({ score }: { score: number }) {
  const tone = getScoreTone(score);
  const label =
    score >= 4.5
      ? "Excellent for focused work"
      : score >= 4
        ? "Good for a work session"
        : score >= 3
          ? "Workable, with trade-offs"
          : "Better for a quick stop";

  return (
    <div className={`rounded-2xl border p-5 ${tone.soft}`}>
      <p className="text-[10px] font-semibold uppercase tracking-[0.18em]">
        Work score
      </p>
      <p className="mt-1 font-display text-5xl font-semibold leading-none">
        {score.toFixed(1)}
        <span className="text-lg">/5</span>
      </p>
      <p className="mt-2 text-xs font-medium">{label}</p>
    </div>
  );
}
