import { localizedAlternates } from "@/lib/localized-routes";
import type { Metadata } from "next";
import ErasureCodeCalculator from "@/components/business/erasure-code-calculator";

export const metadata: Metadata = {
  alternates: localizedAlternates("erasure-code-calculator/"),
  title: "RustFS Erasure Code Calculator",
  description: "Calculate raw capacity, usable capacity, storage efficiency, and drive failure tolerance for RustFS erasure-coding configurations.",
};

export default function ErasureCodeCalculatorPage() {
  return (
    <main className="flex-1">
      <ErasureCodeCalculator />
    </main>
  );
}
