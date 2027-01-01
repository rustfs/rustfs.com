import sharedPaths from "@/data/localized-routes.json";

const paths = new Set(sharedPaths);

/** Pair reviewed translations only. Articles may ship in one language first. */
export function localizedAlternates(canonical: string) {
  const path = new URL(canonical, "https://rustfs.com/").pathname;
  const isContact = path === "/contact-us/";
  if (!isContact && !paths.has(path)) return { canonical };

  const en = "https://rustfs.com" + (isContact ? "/contact-us/" : path);
  const zh = "https://rustfs.com.cn" + (isContact ? "/contact/" : path);
  return {
    canonical,
    languages: { "en-US": en, "zh-CN": zh, "x-default": en },
  };
}
