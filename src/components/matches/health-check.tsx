// List health check (spec F5, end of 2.3): what a good human consultant would say about the list.
import { Badge, Card, LEVEL_TONE } from "@/components/ui/ui";
import { matchesText as m } from "@/content/matches";
import { t } from "@/content/en";
import type { listHealth } from "./derive";

const LEVELS = ["ambitious", "target", "more_accessible"] as const;

export function HealthCheck({ health, matchCount }: { health: ReturnType<typeof listHealth>; matchCount: number }) {
  const { counts, saferNeeded } = health;
  const needsWork = matchCount === 0 || saferNeeded > 0;
  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold text-navy">{m.health.title}</h2>
        <Badge tone={needsWork ? "warn" : "ok"}>{needsWork ? m.health.needsAttention : m.health.looksGood}</Badge>
      </div>
      {matchCount === 0 ? (
        <p className="mt-2 text-sm text-ink">{m.health.noMatches}</p>
      ) : (
        <>
          <p className="mt-2 text-sm text-ink">
            {m.health.summary(counts.ambitious, counts.target, counts.more_accessible)}{" "}
            <span className={saferNeeded > 0 ? "font-semibold text-warn" : "font-medium text-ok"}>
              {saferNeeded > 0 ? m.health.addSafer(saferNeeded) : m.health.balanced}
            </span>
          </p>
          <ul className="mt-4 grid grid-cols-3 gap-2">
            {LEVELS.map((lvl) => (
              <li key={lvl} className="flex flex-col items-start gap-1 rounded-lg border border-line bg-page px-3 py-2">
                <span className="text-xl font-semibold text-navy">{counts[lvl]}</span>
                <Badge tone={LEVEL_TONE[lvl]}>{t.levels[lvl]}</Badge>
              </li>
            ))}
          </ul>
        </>
      )}
      <p className="mt-3 text-xs text-muted">{m.health.tip}</p>
    </Card>
  );
}
