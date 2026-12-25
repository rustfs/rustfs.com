"use client";

import { useEffect } from "react";

import { legacyHighAvailabilityDestination } from "./legacy-high-availability";

export default function LegacyHighAvailabilityRedirect() {
  useEffect(() => {
    const redirect = () => {
      const destination = legacyHighAvailabilityDestination(window.location.hash);
      if (!destination) return;

      const target = new URL(destination, window.location.origin);
      target.search = window.location.search;
      window.location.replace(target.href);
    };

    redirect();
    window.addEventListener("hashchange", redirect);
    return () => window.removeEventListener("hashchange", redirect);
  }, []);

  return null;
}
