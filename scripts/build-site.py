#!/usr/bin/env python3
"""Build the AIONEX landing pages from one template and one text file per language.

    python scripts/build-site.py

Sources
    src/page.html        page template ({{key}} = escaped text, {{{name}}} = generated HTML)
    src/i18n/de.json     German texts (reference language)
    src/i18n/en.json     English texts
    src/i18n/ru.json     Russian texts

Output
    index.html, en.html, ru.html   (do not edit by hand, they are overwritten)
    ionos-deploy/                  copy of everything that is uploaded to the web host

Uses only the Python standard library.
"""

from __future__ import annotations

import hashlib
import html
import json
import re
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "src"
DEPLOY = ROOT / "ionos-deploy"
SITE_URL = "https://aionex.studio/"
LANGS = ["de", "en", "ru"]

# Everything the static web host needs. Directories are copied whole.
DEPLOY_FILES = [
    "index.html",
    "en.html",
    "ru.html",
    "styles.css",
    "script.js",
    "cookies.css",
    "cookies.js",
    "legal.css",
    "impressum.html",
    "datenschutz.html",
    "cookies.html",
    "favicon.ico",
    "robots.txt",
    "sitemap.xml",
    ".htaccess",
]
DEPLOY_ASSETS = [
    "assets/aionex-logo.png",
    "assets/aionex-social-preview.png",
    "assets/apple-touch-icon.png",
    "assets/favicon-48.png",
    "assets/favicon-192.png",
    "assets/favicon-512.png",
    "assets/sezam-site.webp",
    "assets/fonts/montserrat-latin.woff2",
    "assets/fonts/montserrat-cyrillic.woff2",
    "assets/fonts/manrope-latin.woff2",
    "assets/fonts/manrope-cyrillic.woff2",
    "assets/fonts/OFL.txt",
]
# Hand-written pages (German). The build only refreshes the ?v= cache keys in them.
LEGAL_PAGES = ["impressum.html", "datenschutz.html", "cookies.html"]
# Kept in ionos-deploy although it is not copied from the project root.
DEPLOY_KEEP = {"IONOS-HOSTING-INSTRUCTIONS.txt"}


def esc(value: object) -> str:
    return html.escape(str(value), quote=True)


def file_version(name: str) -> str:
    return hashlib.sha1((ROOT / name).read_bytes()).hexdigest()[:8]


def page_url(doc: dict) -> str:
    return SITE_URL if doc["file"] == "index.html" else SITE_URL + doc["file"]


def shape(value: object, path: str = "") -> list[str]:
    """Flat list of key paths, used to check that all languages have the same texts."""
    if isinstance(value, dict):
        out: list[str] = []
        for key in sorted(value):
            out += shape(value[key], f"{path}.{key}" if path else key)
        return out
    if isinstance(value, list):
        out = []
        for index, item in enumerate(value):
            out += shape(item, f"{path}.{index}")
        return out
    return [path]


def lookup(context: dict, path: str) -> object:
    node: object = context
    for part in path.split("."):
        if isinstance(node, list):
            node = node[int(part)]
        elif isinstance(node, dict):
            node = node[part]
        else:
            raise KeyError(path)
    return node


def head_links(doc: dict, docs: dict[str, dict]) -> str:
    lines = [f'  <link rel="canonical" href="{esc(page_url(doc))}">']
    for lang in LANGS:
        lines.append(f'  <link rel="alternate" hreflang="{lang}" href="{esc(page_url(docs[lang]))}">')
    lines.append(f'  <link rel="alternate" hreflang="x-default" href="{SITE_URL}">')
    return "\n".join(lines)


def font_preloads(doc: dict) -> str:
    subset = "cyrillic" if doc["lang"] == "ru" else "latin"
    return "\n".join(
        f'  <link rel="preload" href="assets/fonts/{family}-{subset}.woff2" as="font" type="font/woff2" crossorigin>'
        for family in ("montserrat", "manrope")
    )


def lang_switch(doc: dict, docs: dict[str, dict]) -> str:
    parts = []
    for lang in LANGS:
        current = ' aria-current="page"' if lang == doc["lang"] else ""
        parts.append(
            f'<a href="{esc(docs[lang]["file"])}" hreflang="{lang}" lang="{lang}"{current}>{lang.upper()}</a>'
        )
    return "".join(parts)


def ind_chips(doc: dict) -> str:
    return "".join(
        f'<button class="chip" type="button" data-ind="{i}" aria-pressed="{"true" if i == 0 else "false"}">{esc(item["chip"])}</button>'
        for i, item in enumerate(doc["js"]["ind"])
    )


def svc_tabs(doc: dict) -> str:
    rows = []
    for i, svc in enumerate(doc["js"]["svc"]):
        rows.append(
            f'          <button class="svc-tab" type="button" data-svc="{i}" aria-pressed="{"true" if i == 0 else "false"}">'
            f'<span class="svc-tab-top"><span class="svc-tab-name">{esc(svc["name"])}</span>'
            f'<span class="svc-tab-price">{esc(svc["price"])}</span></span>'
            f'<span class="svc-tab-sub">{esc(svc["sub"])}</span>'
            f'<span class="svc-tab-desc">{esc(svc["desc"])}</span></button>'
        )
    return "\n".join(rows)


def cfg_opts(doc: dict) -> str:
    rows = []
    for opt in doc["js"]["opts"]:
        checked = "true" if opt["key"] == "ki" else "false"
        rows.append(
            f'          <button class="cfg-opt" type="button" role="checkbox" aria-checked="{checked}" data-opt="{esc(opt["key"])}">'
            '<span class="cfg-box" aria-hidden="true"><svg class="ic-tick"><use href="#ax-check"/></svg></span>'
            f'<span class="cfg-txt"><b>{esc(opt["label"])}</b> <span data-opt-hint>{esc(opt["hint"])}</span></span></button>'
        )
    return "\n".join(rows)


def d_rail(doc: dict) -> str:
    rows = []
    times = ["21:47", "21:48", "21:52", "8:00"]
    for i, time in enumerate(times):
        rows.append(
            f'      <button class="vd-stop" type="button" data-d-stop="{i}" aria-pressed="{"true" if i == 0 else "false"}">'
            f'<span class="vd-stop-t">{time}</span>'
            '<span class="vd-stop-mark" aria-hidden="true"><span class="vd-dot"></span><span class="vd-line"></span></span>'
            '<span class="vd-railtitle"></span></button>'
        )
    return "\n".join(rows)


def faq_items(doc: dict) -> str:
    rows = []
    for i, item in enumerate(doc["t"]["faq"]["items"]):
        is_open = " open" if i == 0 else ""
        rows.append(
            f'      <details{is_open}><summary><span>{esc(item["q"])}</span>'
            '<svg class="ic-chev" aria-hidden="true"><use href="#ax-chev"/></svg></summary>'
            f'<p>{esc(item["a"])}</p></details>'
        )
    return "\n".join(rows)


def jsonld(doc: dict) -> str:
    business = {
        "@context": "https://schema.org",
        "@type": "ProfessionalService",
        "name": "AIONEX",
        "url": page_url(doc),
        "logo": {
            "@type": "ImageObject",
            "url": SITE_URL + "assets/aionex-logo.png",
            "width": 743,
            "height": 214,
        },
        "image": SITE_URL + "assets/aionex-social-preview.png",
        "description": doc["meta"]["description"],
        "email": "info@aionex.studio",
        "telephone": "+491622674557",
        "address": {
            "@type": "PostalAddress",
            "streetAddress": "Himmelsruh 14",
            "postalCode": "37085",
            "addressLocality": "Göttingen",
            "addressCountry": "DE",
        },
        "areaServed": "DE",
        "availableLanguage": ["de", "en", "ru"],
        "priceRange": "€€",
        "sameAs": [
            "https://www.instagram.com/aionex_studio/",
            "https://www.facebook.com/profile.php?id=61591053249852",
        ],
    }
    faq = {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        "mainEntity": [
            {
                "@type": "Question",
                "name": item["q"],
                "acceptedAnswer": {"@type": "Answer", "text": item["a"]},
            }
            for item in doc["t"]["faq"]["items"]
        ],
    }
    return "\n".join(
        '  <script type="application/ld+json">' + json_for_script(block) + "</script>"
        for block in (business, faq)
    )


def json_for_script(value: object) -> str:
    """JSON that is safe inside a <script> element."""
    text = json.dumps(value, ensure_ascii=False, separators=(",", ":"))
    return text.replace("<", "\\u003c").replace("\u2028", "\\u2028").replace("\u2029", "\\u2029")


def render(template: str, doc: dict, docs: dict[str, dict], versions: dict[str, str]) -> str:
    raw = {
        "head_links": head_links(doc, docs),
        "font_preloads": font_preloads(doc),
        "jsonld": jsonld(doc),
        "lang_switch": lang_switch(doc, docs),
        "ind_chips": ind_chips(doc),
        "svc_tabs": svc_tabs(doc),
        "cfg_opts": cfg_opts(doc),
        "d_rail": d_rail(doc),
        "faq_items": faq_items(doc),
        "js_data": json_for_script({"lang": doc["lang"], **doc["js"]}),
    }
    context = {
        "lang": doc["lang"],
        "meta": doc["meta"],
        "t": doc["t"],
        "js": doc["js"],
        "v": versions,
        "page_url": page_url(doc),
    }

    def substitute(match: re.Match) -> str:
        if match.group(1):
            return raw[match.group(1)]
        return esc(lookup(context, match.group(2)))

    # One pass, so generated HTML and JSON are never scanned for placeholders.
    out = re.sub(r"\{\{\{(\w+)\}\}\}|\{\{([\w.]+)\}\}", substitute, template)
    notice = (
        "<!-- Generated by scripts/build-site.py from src/page.html and "
        f"src/i18n/{doc['lang']}.json. Edit those files, not this one. -->\n"
    )
    head, rest = out.split("\n", 1)
    return head + "\n" + notice + rest


def sync_deploy() -> None:
    DEPLOY.mkdir(exist_ok=True)
    wanted = set(DEPLOY_FILES) | set(DEPLOY_ASSETS) | DEPLOY_KEEP
    for name in DEPLOY_FILES + DEPLOY_ASSETS:
        target = DEPLOY / name
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(ROOT / name, target)
    for path in sorted(DEPLOY.rglob("*"), reverse=True):
        if path.is_file() and path.relative_to(DEPLOY).as_posix() not in wanted:
            path.unlink()
        elif path.is_dir() and not any(path.iterdir()):
            path.rmdir()


def stamp_legal_pages() -> None:
    """Point the legal pages at the current legal.css / cookies.css / cookies.js."""
    pattern = re.compile(r'((?:href|src)=")(legal\.css|cookies\.css|cookies\.js)(?:\?v=[^"]*)?(")')
    for name in LEGAL_PAGES:
        path = ROOT / name
        text = path.read_text(encoding="utf-8")
        stamped = pattern.sub(lambda m: f"{m[1]}{m[2]}?v={file_version(m[2])}{m[3]}", text)
        if stamped != text:
            path.write_text(stamped, encoding="utf-8", newline="\n")
            print("stamped", name)


def main() -> int:
    template = (SRC / "page.html").read_text(encoding="utf-8")
    docs = {lang: json.loads((SRC / "i18n" / f"{lang}.json").read_text(encoding="utf-8")) for lang in LANGS}

    reference = shape({k: docs["de"][k] for k in ("meta", "t", "js")})
    problems = []
    for lang in LANGS:
        if docs[lang].get("lang") != lang:
            problems.append(f"{lang}.json: \"lang\" must be \"{lang}\"")
        own = shape({k: docs[lang][k] for k in ("meta", "t", "js")})
        missing = sorted(set(reference) - set(own))
        extra = sorted(set(own) - set(reference))
        if missing:
            problems.append(f"{lang}.json is missing: {', '.join(missing[:12])}")
        if extra:
            problems.append(f"{lang}.json has unknown texts: {', '.join(extra[:12])}")
    if problems:
        print("\n".join(problems), file=sys.stderr)
        return 1

    versions = {
        "css": file_version("styles.css"),
        "js": file_version("script.js"),
        "cookies_css": file_version("cookies.css"),
        "cookies_js": file_version("cookies.js"),
    }
    for lang in LANGS:
        doc = docs[lang]
        (ROOT / doc["file"]).write_text(render(template, doc, docs, versions), encoding="utf-8", newline="\n")
        print("built", doc["file"])
    stamp_legal_pages()
    sync_deploy()
    print("synced", DEPLOY.name + "/")
    return 0


if __name__ == "__main__":
    sys.exit(main())
