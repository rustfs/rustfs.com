"use client";

import { useEffect } from "react";

import { legacyDataManagementDestination } from "./legacy-fragments";

export default function LegacyFragmentRedirect() {
  useEffect(() => {
    const redirect = () => {
      const destination = legacyDataManagementDestination(window.location.hash);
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
