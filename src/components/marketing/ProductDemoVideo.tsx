"use client";

import * as React from "react";
import { Play } from "lucide-react";
import { Badge } from "@/components/ui/badge";

export function ProductDemoVideo() {
  const videoRef = React.useRef<HTMLVideoElement | null>(null);
  const [hasStarted, setHasStarted] = React.useState(false);

  function handlePlayClick() {
    const el = videoRef.current;
    if (!el) return;
    setHasStarted(true);
    void el.play().catch(() => {
      // Browser autoplay/policy block — native controls remain visible.
    });
  }

  return (
    <section
      id="demo"
      aria-labelledby="demo-heading"
      className="mx-auto max-w-6xl px-4 pb-16 pt-4 sm:px-6 sm:pb-20"
    >
      <div className="mx-auto max-w-2xl text-center">
        <Badge variant="secondary" className="mb-3 font-mono text-[11px]">
          40s Walkthrough
        </Badge>
        <h2
          id="demo-heading"
          className="text-balance text-2xl font-bold tracking-tight text-foreground sm:text-3xl"
        >
          Watch HireLens ATS in Action
        </h2>
        <p className="mt-2.5 text-pretty text-sm leading-relaxed text-muted-foreground sm:text-base">
          40-second walkthrough: 2 free guest scans, 50+ bulk shortlisting, blind
          screening &amp; AI rewrites.
        </p>
      </div>

      <div className="relative mx-auto mt-8 aspect-video w-full max-w-5xl overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        <video
          ref={videoRef}
          src="/videos/hirelens-demo.mp4"
          poster="/videos/hirelens-demo-poster.jpg"
          preload="metadata"
          playsInline
          controls
          onPlay={() => setHasStarted(true)}
          aria-label="HireLens ATS 40-second product walkthrough video"
          className="h-full w-full object-cover"
        />

        {!hasStarted ? (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-slate-950/15">
            <button
              type="button"
              onClick={handlePlayClick}
              aria-label="Play HireLens ATS 40-second demo video"
              className="pointer-events-auto flex h-16 w-16 cursor-pointer items-center justify-center rounded-full border border-white/30 bg-primary text-primary-foreground shadow-lg transition-transform hover:scale-105 focus-visible:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background sm:h-20 sm:w-20"
            >
              <Play
                className="ml-1 h-7 w-7 fill-current sm:h-8 sm:w-8"
                aria-hidden="true"
              />
            </button>
          </div>
        ) : null}
      </div>
    </section>
  );
}
