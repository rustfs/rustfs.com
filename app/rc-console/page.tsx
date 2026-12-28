import type { Metadata } from "next";

import RcConsole from "@/components/business/rc-console";

export const metadata: Metadata = {
  alternates: { canonical: "rc-console/" },
  title: "Try rc | RustFS Client CLI Console",
  description:
    "Run the latest RustFS rc client against the public play.rustfs.com demo from a browser console.",
};

export default function RcConsolePage() {
  return (
    <main className="relative flex-1">
      <RcConsole />
    </main>
  );
}
