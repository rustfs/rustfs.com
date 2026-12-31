'use client'

import { useEffect, useState } from "react";

import Link from "next/link";

import { HOMEPAGE_METRICS_API_PATH, isHomepageMetrics } from "@/lib/homepage-metrics";
import { cn } from "@/lib/utils";

const REPO = "rustfs/rustfs";
const GITHUB_REPO_API = `https://api.github.com/repos/${REPO}`;
const STAR_COUNT_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

function formatStarCount(stars: number) {
  return String(stars).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

function readStarCount(value: unknown): number | null {
  return typeof value === "number" && Number.isInteger(value) && value > 0 ? value : null;
}

async function loadStarsFromGitHub(signal: AbortSignal): Promise<number | null> {
  const response = await fetch(GITHUB_REPO_API, {
    cache: "no-cache",
    headers: { Accept: "application/vnd.github+json" },
    signal,
  });
  if (!response.ok) {
    return null;
  }

  const payload: unknown = await response.json();
  if (typeof payload !== "object" || payload === null) {
    return null;
  }

  return readStarCount((payload as Record<string, unknown>).stargazers_count);
}

async function loadStarsFromHomepageMetrics(signal: AbortSignal): Promise<number | null> {
  const response = await fetch(HOMEPAGE_METRICS_API_PATH, {
    cache: "no-cache",
    headers: { Accept: "application/json" },
    signal,
  });
  if (!response.ok) {
    return null;
  }

  const payload: unknown = await response.json();
  if (!isHomepageMetrics(payload)) {
    return null;
  }

  const updatedAt = Date.parse(payload.github.updatedAt);
  if (Number.isNaN(updatedAt) || Date.now() - updatedAt > STAR_COUNT_MAX_AGE_MS) {
    return null;
  }

  return payload.github.stars;
}

export default function LinkGitHub({
  className,
  showStars = false,
}: {
  className?: string;
  showStars?: boolean;
}) {
  const [stars, setStars] = useState<number | null>(null);

  useEffect(() => {
    if (!showStars) {
      return;
    }

    const controller = new AbortController();

    async function loadStars() {
      let liveStars: number | null = null;

      try {
        liveStars = await loadStarsFromGitHub(controller.signal);
      } catch {
        liveStars = null;
      }

      if (liveStars === null) {
        try {
          liveStars = await loadStarsFromHomepageMetrics(controller.signal);
        } catch {
          liveStars = null;
        }
      }

      if (liveStars !== null) {
        setStars(liveStars);
      }
    }

    void loadStars();
    return () => controller.abort();
  }, [showStars]);

  const starLabel = stars !== null ? formatStarCount(stars) : null;

  return (
    <Link
      href={`https://github.com/${REPO}`}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={starLabel ? `GitHub repository, ${starLabel} stars` : "GitHub repository"}
      className={cn(
        "motion-button inline-flex h-8 items-center gap-2 px-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground shadow-none",
        className
      )}
    >
      <GitHubIcon className="h-4 w-4" />
      <span className="text-xs text-muted-foreground">
        {starLabel ?? "GitHub"}
      </span>
    </Link>
  );
}

function GitHubIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 16 16"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.012 8.012 0 0 0 16 8c0-4.42-3.58-8-8-8z" />
    </svg>
  );
}
