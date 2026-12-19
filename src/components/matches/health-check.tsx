// List health check (spec F5, end of 2.3): what a good human consultant would say about the list.
import { InfoTip, Panel, Stat, TILE } from "@/components/ui/surface";
import { Badge, LEVEL_TONE } from "@/components/ui/ui";
import { matchesText as m } from "@/content/matches";
import { t } from "@/content/en";
import type { listHealth } from "./derive";

const LEVELS = ["ambitious", "target", "more_accessible"] as const;

export function HealthCheck({ health, matchCount }: { health: ReturnType<typeof listHealth>; matchCount: number }) {
  const { counts, saferNeeded } = health;
  const needsWork = matchCount === 0 || saferNeeded > 0;
  return (
    <Panel labelledBy="health-title">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <h2 id="health-title" className="font-display text-lg font-semibold text-navy">{m.health.title}</h2>
          <InfoTip text={m.health.tip} />
        </div>
        <Badge tone={needsWork ? "warn" : "ok"}>{needsWork ? m.health.needsAttention : m.health.looksGood}</Badge>
      </div>
      {matchCount === 0 ? (
        <p className="mt-3 text-sm text-ink">{m.health.noMatches}</p>
      ) : (
        <div className="mt-5 flex flex-col gap-5 md:flex-row md:items-center">
          <dl className="grid flex-1 grid-cols-3 gap-3">
            {LEVELS.map((lvl) => (
              <Stat key={lvl} className={TILE} size="big" value={counts[lvl]} label={<Badge tone={LEVEL_TONE[lvl]}>{t.levels[lvl]}</Badge>} />
            ))}
          </dl>
          <p className={`text-sm md:max-w-56 ${saferNeeded > 0 ? "font-semibold text-warn" : "font-medium text-ok"}`}>
            {saferNeeded > 0 ? m.health.addSafer(saferNeeded) : m.health.balanced}
          </p>
        </div>
      )}
    </Panel>
  );
}
