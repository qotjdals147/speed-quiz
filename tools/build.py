# -*- coding: utf-8 -*-
"""data.js와 index.html의 제시어 목록·개수를 content.py에서 생성한다.

    python3 tools/build.py
"""
import html
import json
import pathlib
import sys

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent
sys.path.insert(0, str(HERE))

import content  # noqa: E402


def build():
    seen_all = {}
    groups = []
    by_cat = {}
    for key, label in content.CATEGORIES:
        if key == "all":
            continue
        words = content.WORDS[key]
        if len(words) != len(set(words)):
            raise SystemExit("%s 카테고리에 중복 제시어가 있습니다." % key)
        if len(words) < 35:
            raise SystemExit("%s 카테고리 제시어가 35개 미만입니다: %d" % (key, len(words)))
        for w in words:
            if w in seen_all:
                print("WARNING: '%s'가 %s와 %s에 모두 있습니다." % (w, seen_all[w], key))
            seen_all[w] = key
        by_cat[key] = words
        items = "".join("<li>%s</li>" % html.escape(w) for w in words)
        groups.append('<h3>%s <span>%d</span></h3>\n<ul class="wordlist">%s</ul>' % (label, len(words), items))

    data = {
        "key": content.SITE_KEY,
        "storageKey": content.STORAGE_KEY,
        "categories": [{"key": k, "label": v} for k, v in content.CATEGORIES],
        "words": by_cat,
    }
    (ROOT / "data.js").write_text(
        "window.SPEED=" + json.dumps(data, ensure_ascii=False, separators=(",", ":")) + ";\n",
        encoding="utf-8",
    )

    total = len(seen_all)
    block = "\n".join(groups)
    html_path = ROOT / "index.html"
    doc = html_path.read_text(encoding="utf-8")
    start, end = "<!--WORDS_START-->", "<!--WORDS_END-->"
    if start in doc and end in doc:
        head, rest = doc.split(start, 1)
        _, tail = rest.split(end, 1)
        doc = head + start + "\n" + block + "\n" + end + tail
    doc = doc.replace("{{COUNT}}", str(total))
    html_path.write_text(doc, encoding="utf-8")

    print("categories:", ", ".join("%s=%d" % (k, len(v)) for k, v in by_cat.items()))
    print("total unique words: %d" % total)
    print("wrote data.js, index.html")


if __name__ == "__main__":
    build()
