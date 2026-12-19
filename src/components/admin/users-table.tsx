"use client";
// The admin users table: All / Registered / Guests and an email search, over the rows the server sent
// (src/logic/admin.ts filterUsers). Dates come formatted from the server, so both sides draw the same text.
// Full emails are shown for registered users: the owner chose this (user decision, 20 Dec 2026). Only admins get here.
import { useState } from "react";
import { Icon, icons } from "@/components/ui/icons";
import { adminText } from "@/content/admin";
import { filterUsers, type UserFilter, type UserKind } from "@/logic/admin";

const u = adminText.users;

export interface UserView {
  id: string;
  kind: UserKind;
  email: string | null;
  joined: string;
  citizenship: string | null;
  livesIn: string | null;
  major: string | null;
  plan: "yes" | "no" | "demo";
  advisor: number;
  lastActive: string | null;
}

const FILTERS: UserFilter[] = ["all", "registered", "guests"];
const KIND_TONE: Record<UserKind, string> = { guest: "text-muted", google: "text-blue-ink", email: "text-navy" };
const PLAN_TONE = { yes: "text-ok", no: "text-muted", demo: "text-muted" } as const;
const CELL = "px-3 py-2.5 align-top";

/** A missing value: a quiet dash, read out as "Not given". */
function Missing() {
  return (
    <>
      <span aria-hidden="true" className="text-muted">—</span>
      <span className="sr-only">{u.notGiven}</span>
    </>
  );
}

export function UsersTable({ rows, limit, loadedAll }: { rows: UserView[]; limit: number; loadedAll: boolean }) {
  const [filter, setFilter] = useState<UserFilter>("all");
  const [query, setQuery] = useState("");
  const counts = { all: rows.length, registered: filterUsers(rows, "registered", "").length, guests: filterUsers(rows, "guests", "").length };
  const matching = filterUsers(rows, filter, query);
  const shown = matching.slice(0, limit);
  const c = u.columns;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex w-fit flex-wrap rounded-full bg-page p-1" role="group" aria-label={u.filterLabel}>
          {FILTERS.map((key) => (
            <button
              key={key}
              type="button"
              aria-pressed={filter === key}
              onClick={() => setFilter(key)}
              className={`cursor-pointer rounded-full px-4 py-1.5 text-sm font-medium ${filter === key ? "bg-card text-navy shadow-sm" : "text-muted hover:text-navy"}`}
            >
              {u.filters[key]} <span className="tabular-nums">{counts[key].toLocaleString("en-US")}</span>
            </button>
          ))}
        </div>
        <div className="relative w-full sm:max-w-xs">
          <label htmlFor="admin-email-search" className="sr-only">{u.searchLabel}</label>
          <Icon icon={icons.search} size={18} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-muted" />
          <input
            id="admin-email-search"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={u.searchPlaceholder}
            autoComplete="off"
            spellCheck={false}
            className="h-10 w-full appearance-none rounded-full border border-line bg-card pr-4 pl-10 text-sm text-ink outline-none placeholder:text-muted hover:border-blue/40 focus:border-blue"
          />
        </div>
      </div>

      <p className="text-sm text-muted" role="status">
        {u.showing(shown.length, matching.length)}
        {loadedAll ? "" : ` ${u.loadedOnly(rows.length)}`}
      </p>

      {/* Wide on a phone: the table scrolls inside its box, never the page. "relative" keeps the sr-only caption
          (absolutely placed) inside that box too. */}
      <div className="relative overflow-x-auto rounded-xl ring-1 ring-line" role="region" aria-label={u.caption} tabIndex={0}>
        <table className="w-full min-w-[1080px] border-collapse text-left text-sm">
          <caption className="sr-only">{u.caption}</caption>
          <thead className="bg-page text-navy">
            <tr>
              {[c.joined, c.type, c.email, c.citizenship, c.livesIn, c.major, c.plan, c.advisor, c.lastActive].map((label) => (
                <th key={label} scope="col" className={`${CELL} font-semibold whitespace-nowrap`}>{label}</th>
              ))}
            </tr>
          </thead>
          <tbody className="text-ink">
            {shown.map((row) => (
              <tr key={row.id} className="border-t border-line">
                <td className={`${CELL} whitespace-nowrap tabular-nums`}>{row.joined}</td>
                <td className={`${CELL} font-medium whitespace-nowrap ${KIND_TONE[row.kind]}`}>{u.kinds[row.kind]}</td>
                <td className={`${CELL} max-w-[300px] break-all`}>{row.email ?? <span className="text-muted">{u.guestEmail}</span>}</td>
                <td className={CELL}>{row.citizenship ?? <Missing />}</td>
                <td className={CELL}>{row.livesIn ?? <Missing />}</td>
                <td className={CELL}>{row.major ?? <Missing />}</td>
                <td className={`${CELL} whitespace-nowrap ${PLAN_TONE[row.plan]}`}>{u.plan[row.plan]}</td>
                <td className={`${CELL} tabular-nums`}>{row.advisor.toLocaleString("en-US")}</td>
                <td className={`${CELL} whitespace-nowrap tabular-nums`}>{row.lastActive ?? <Missing />}</td>
              </tr>
            ))}
            {shown.length === 0 ? (
              <tr className="border-t border-line">
                <td colSpan={9} className="px-3 py-8 text-center text-sm font-medium text-muted">{u.noMatch}</td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}
