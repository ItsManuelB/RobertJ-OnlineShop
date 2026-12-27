"use client";

import { useEffect, useState } from "react";

/** Slim promo bar that cross-fades between announcements every few seconds. */
export function AnnouncementBar({ messages }: { messages: string[] }) {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const timer = setInterval(
      () => setIndex((i) => (i + 1) % messages.length),
      4000,
    );
    return () => clearInterval(timer);
  }, [messages.length]);

  return (
    <div className="overflow-hidden bg-rj-red py-2 text-center text-[11px] font-semibold uppercase tracking-widest text-rj-white">
      <div key={index} style={{ animation: "fadeSlideIn 0.5s ease both" }} aria-live="polite">
        {messages[index]}
      </div>
    </div>
  );
}
