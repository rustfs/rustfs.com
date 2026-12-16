import Image from "next/image";

import s from "./experience.module.css";

const ALT =
  "RustFS bucket or site replication from one source to remote destinations in Virginia, Frankfurt, and Tokyo";

export default function Replication() {
  return (
    <Image
      src="/images/product/rustfs-replication-source-bucket-site-virginia-frankfurt-tokyo.png"
      alt={ALT}
      width={1200}
      height={800}
      priority
      loading="eager"
      fetchPriority="high"
      unoptimized
      data-example="replication"
      className={s.heroIllustration}
    />
  );
}
