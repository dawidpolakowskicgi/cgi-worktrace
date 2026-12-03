"""Render a crawlable Pages site from a GitHub Releases API response on stdin."""
import html
import json
import shutil
import sys
from pathlib import Path

root = Path(__file__).resolve().parents[1]
out = root / "dist" / "pages"
out.mkdir(parents=True, exist_ok=True)
site = "https://dawidpolakowskicgi.github.io/tavri/"
repo = "https://github.com/dawidpolakowskicgi/tavri"
escape = html.escape
releases = sorted((r for r in json.load(sys.stdin) if not r["draft"] and not r["prerelease"]),
                  key=lambda r: r["published_at"], reverse=True)
latest = releases[0]
assets = {a["name"]: a["browser_download_url"] for a in latest["assets"] if a["state"] == "uploaded"}
downloads = []
for name, url in assets.items():
    label = {"tavri-windows.zip": ("Windows", "ZIP · source package"),
             "tavri-linux.tar.gz": ("Linux", "TAR.GZ · source package"),
             "tavri-macos.tar.gz": ("macOS", "TAR.GZ · source package")}.get(name)
    if name.endswith("-arm64.dmg"):
        label = ("Mac · Apple Silicon", "DMG · desktop app")
    if label:
        downloads.append(f'<a href="{escape(url)}">{label[0]} ↓<small>{label[1]}</small></a>')
summaries = {
    "v0.7.1": "Vacation dates now sync automatically from My Time on the same computer. Tavri refreshes the preview when you return to its window and every ten seconds while visible.",
    "v0.6.0": "Focus mode simplifies the daily workspace. Import a My Time snapshot to see vacation dates alongside your work.",
    "v0.5.0": "Follow tasks from Planned to In progress to Done. Task status changes create a linked journal entry for your weekly timesheet.",
}
history = []
for release in releases:
    tag = release["tag_name"]
    title = escape(release["name"] or tag)
    date = escape(release["published_at"][:10])
    summary = escape(summaries.get(tag) or next((line.strip("#* -") for line in (release["body"] or "").splitlines() if line.strip() and not line.startswith("#")), "View release details and archived downloads on GitHub."))
    history.append(f'<article class="release"><time datetime="{date}">{date}</time><div><h3><a href="{escape(release["html_url"])}">{title}</a></h3><p>{summary}</p></div></article>')
screens = ("timer", "timeline", "weekly-review", "notes-overview", "open-checklist")
schema = {"@context": "https://schema.org", "@type": "SoftwareApplication", "name": "Tavri",
          "url": site, "applicationCategory": "ProductivityApplication", "operatingSystem": "macOS, Linux, Windows",
          "softwareVersion": latest["tag_name"].lstrip("v"), "author": {"@type": "Person", "name": "Dawid Polakowski"},
          "screenshot": [site + name + ".png" for name in screens],
          "license": repo + "/blob/main/LICENSE", "downloadUrl": latest["html_url"],
          "description": "A local desktop and terminal work journal for tracking tasks and preparing weekly timesheets."}
page = (root / "site/index.html").read_text().replace("{{SCHEMA}}", json.dumps(schema).replace("<",r"\u003c"))
page = page.replace("{{VERSION}}", escape(latest["tag_name"])).replace("{{DOWNLOADS}}", "".join(downloads)).replace("{{RELEASES}}", "".join(history))
(out / "index.html").write_text(page)
(out / "sitemap.xml").write_text(f'<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>{site}</loc></url></urlset>')
(out / "llms.txt").write_text(f'# Tavri\n\n> {schema["description"]}\n\nA CGI open-source project by Dawid Polakowski, licensed under MIT.\n\n- [Downloads and release notes]({site})\n- [Source and documentation]({repo})\n- [Latest release]({latest["html_url"]})\n- [Release feed]({repo}/releases.atom)\n')
for source, target in [("site/style.css", "style.css"), ("assets/tavri-mark.svg", "mark.svg"), ("src/Screenshot-today-running.png", "today-running.png"), ("site/notes-overview-mobile.png", "notes-overview-mobile.png")]:
    shutil.copyfile(root / source, out / target)

for screen in screens:
    shutil.copyfile(root / "src" / f"Screenshot-{screen}.png", out / f"{screen}.png")
