"use client";
// The two email switches on the Account page: deadline reminders and the weekly plan email (opt-in, off by default).
// Each switch saves on its own; if saving fails, it goes back and says so.
import { useState, useTransition } from "react";
import { saveEmailSetting } from "@/app/(app)/account/actions";
import { Toggle } from "@/components/ui/toggle";
import { accountText } from "@/content/account";
import type { EmailSetting } from "@/logic/password-form";

const a = accountText.emails;
const ROWS: { setting: EmailSetting; label: string; text: string }[] = [
  { setting: "reminders", label: a.reminders.label, text: a.reminders.text },
  { setting: "digest", label: a.digest.label, text: a.digest.text },
];

type Note = { setting: EmailSetting; tone: "ok" | "bad"; text: string } | null;

export function EmailSwitches({ initial, canTurnOn }: { initial: Record<EmailSetting, boolean>; canTurnOn: boolean }) {
  const [values, setValues] = useState(initial);
  const [saving, setSaving] = useState<EmailSetting | null>(null);
  const [note, setNote] = useState<Note>(null);
  const [, startTransition] = useTransition();

  const change = (setting: EmailSetting, on: boolean) => {
    // One save at a time per switch. The switch stays enabled, so keyboard focus is not lost while it saves.
    if (saving === setting) return;
    const before = values[setting];
    setValues((v) => ({ ...v, [setting]: on }));
    setSaving(setting);
    setNote(null);
    startTransition(async () => {
      const result = await saveEmailSetting({ setting, on }).catch(() => null);
      setSaving(null);
      if (result?.success) {
        setNote({ setting, tone: "ok", text: a.saved });
      } else {
        setValues((v) => ({ ...v, [setting]: before }));
        setNote({ setting, tone: "bad", text: result?.error ?? a.saveFailed });
      }
    });
  };

  return (
    <ul className="flex flex-col divide-y divide-line">
      {ROWS.map(({ setting, label, text }) => {
        const on = values[setting];
        // A switch that is on can always be turned off, even before the email is confirmed.
        const locked = !canTurnOn && !on;
        const status = saving === setting ? a.saving : note?.setting === setting ? note.text : null;
        return (
          <li key={setting} className="flex flex-col gap-2 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-ink">{label}</p>
              <p className="text-sm text-muted">{text}</p>
            </div>
            <div className="flex shrink-0 items-center gap-3">
              <span aria-live="polite" className={`text-xs font-medium ${note?.setting === setting && note.tone === "bad" ? "text-bad" : "text-muted"}`}>
                {status}
              </span>
              <Toggle on={on} label={label} text={on ? a.on : a.off} disabled={locked} onChange={(next) => change(setting, next)} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
