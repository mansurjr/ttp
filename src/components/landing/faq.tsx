"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Icon, icons } from "@/components/ui/icons";

export interface FaqItem {
  id: string;
  q: string;
  a: string;
}

/** Opens and closes smoothly using a CSS grid-rows transition and rotating chevron. */
export function LandingFaq({ items }: { items: readonly FaqItem[] }) {
  const [openIds, setOpenIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const syncHash = () => {
      const id = window.location.hash.slice(1);
      if (id && items.some((item) => item.id === id)) {
        setOpenIds((prev) => ({ ...prev, [id]: true }));
      }
    };
    syncHash();
    window.addEventListener("hashchange", syncHash);
    return () => window.removeEventListener("hashchange", syncHash);
  }, [items]);

  const toggle = (id: string) => {
    setOpenIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="lp-faq-list">
      {items.map((item) => {
        const open = Boolean(openIds[item.id]);
        const answerId = `${item.id}-answer`;
        return (
          <div key={item.id} className="lp-faq-item">
            <h3>
              <Button
                variant="unstyled"
                id={item.id}
                aria-expanded={open}
                aria-controls={answerId}
                onClick={() => toggle(item.id)}
                className="lp-faq-q"
              >
                <span>{item.q}</span>
                <Icon icon={icons.expand} size={18} className="lp-faq-chev" />
              </Button>
            </h3>
            <div
              id={answerId}
              role="region"
              aria-labelledby={item.id}
              className={`lp-faq-panel ${open ? "is-open" : ""}`}
              inert={!open}
            >
              <div className="lp-faq-a">
                <p className="m-0">{item.a}</p>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
