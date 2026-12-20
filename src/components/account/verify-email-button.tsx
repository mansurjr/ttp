"use client";
// Verification path button on Account when the inbox has not been verified by a link yet.
import { useState, useTransition } from "react";
import { requestEmailVerification } from "@/app/(app)/account/actions";
import { Button } from "@/components/ui/button";
import { accountText as a } from "@/content/account";

export function VerifyEmailButton() {
  const [message, setMessage] = useState<{ tone: "ok" | "info" | "bad"; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  const onClick = () => {
    setMessage(null);
    startTransition(async () => {
      const res = await requestEmailVerification().catch(() => ({
        success: false as const,
        data: null,
        error: a.email.verifyFailed,
      }));
      if (!res.success) {
        setMessage({ tone: "bad", text: res.error });
        return;
      }
      setMessage({
        tone: res.data.status === "unavailable" ? "info" : "ok",
        text: res.data.message,
      });
    });
  };

  return (
    <div className="space-y-2">
      <Button variant="secondary" onClick={onClick} disabled={pending} aria-busy={pending}>
        {pending ? a.email.verifying : a.email.verifyButton}
      </Button>
      {message ? (
        <p
          role={message.tone === "bad" ? "alert" : "status"}
          className={`text-sm ${message.tone === "bad" ? "font-medium text-bad" : message.tone === "ok" ? "font-medium text-ok" : "text-muted"}`}
        >
          {message.text}
        </p>
      ) : null}
    </div>
  );
}
