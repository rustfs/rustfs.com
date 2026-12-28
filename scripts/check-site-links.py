"""Check the static export without making network requests."""

from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urljoin, urlsplit

ORIGIN = "https://rustfs.com"
OUT = Path("out")


class Page(HTMLParser):
    def __init__(self, html):
        super().__init__()
        self.ids = set()
        self.links = set()
        self.images = set()
        self.feed(html)
        self.close()

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if attrs.get("id"):
            self.ids.add(attrs["id"])
        if tag == "a" and attrs.get("href"):
            self.links.add(attrs["href"])
        if tag == "img" and "src" in attrs:
            self.images.add(attrs["src"] or "")
        if tag == "meta" and (attrs.get("property") == "og:image" or attrs.get("name") == "twitter:image"):
            self.images.add(attrs.get("content") or "")


def check_links(out):
    pages = {}
    for file in out.rglob("index.html"):
        route = "/" + file.relative_to(out).as_posix().removesuffix("index.html")
        pages[route] = Page(file.read_text(encoding="utf-8"))
    if "/" not in pages:
        raise SystemExit("Missing exported homepage. Run pnpm run build first.")

    errors = []
    for route, page in pages.items():
        for link in sorted(page.links | page.images):
            url = urlsplit(urljoin(ORIGIN + route, link))
            if url.hostname != "rustfs.com":
                continue
            path = unquote(url.path) or "/"
            if link in page.images:
                if ".." in Path(path).parts or not (out / path.lstrip("/")).is_file():
                    errors.append(f"{route} -> {link}: missing image")
                continue
            if path == "/docker-compose.yml":  # Served by the site Worker.
                continue
            target = path.removesuffix("/index.html").rstrip("/") + "/"
            if (target in {"/404/", "/_not-found/"} or path == "/404.html") and not link.startswith("#"):
                errors.append(f"{route} -> {link}: links to error page")
            elif target in pages:
                fragment = unquote(url.fragment).split(":~:text=")[0]
                if fragment and fragment != "top" and fragment not in pages[target].ids:
                    errors.append(f"{route} -> {link}: missing anchor")
            elif ".." in Path(path).parts or not (out / path.lstrip("/")).is_file():
                errors.append(f"{route} -> {link}: missing page or asset")
    if errors:
        raise SystemExit("\n".join(sorted(errors)))
    print(f"Checked internal links, anchors and images on {len(pages)} exported pages.")


if __name__ == "__main__":
    check_links(OUT)
