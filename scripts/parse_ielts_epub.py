#!/usr/bin/env python3
"""把《100个句子记完7000个雅思单词》EPUB 解析成结构化 JSON。

用法：
  uv run scripts/parse_ielts_epub.py            # 输出 scripts/data/ielts_sentences.json
  uv run scripts/parse_ielts_epub.py --stats    # 只打印统计

源文件：/Users/wingo.wen/Downloads/100个句子记完7000个雅思单词.epub（已解包的目录）
"""
from __future__ import annotations

import argparse
import json
import re
from pathlib import Path

EPUB = Path("/Users/wingo.wen/Downloads/100个句子记完7000个雅思单词.epub")
TEXT = EPUB / "OEBPS" / "Text"
OUT = Path(__file__).resolve().parent / "data" / "ielts_sentences.json"

TAG_RE = re.compile(r"<[^>]+>")
NOTE_RE = re.compile(r"^【(.+?)】(.*)$", re.S)
POS_RE = re.compile(r"^((?:[a-z]+\.\s*)+(?:&)?)")


def clean(s: str) -> str:
    s = TAG_RE.sub("", s)
    s = s.replace("&nbsp;", " ").replace("&amp;", "&").replace("&lt;", "<").replace("&gt;", ">")
    return re.sub(r"\s+", " ", s).strip()


def parse_blocks(body: str):
    """把 body 切成 (kind, payload) 序列。"""
    for m in re.finditer(
        r'<p class="(xian|text-title1|content-yinyong-1|blue-title|word-title|bodytext|bodytext-right|bodytext-right1)">(.*?)</p>'
        r'|<div class="img-center">.*?</div>',
        body,
        re.S,
    ):
        if m.group(1) is None:
            yield "img", m.group(0)
        else:
            yield m.group(1), m.group(2)


def parse_word(title_html: str, lines: list[str]) -> dict:
    plain = clean(title_html)
    ipa = ""
    mm = re.search(r'<span class="yinbiao">(.*?)</span>', title_html, re.S)
    if mm:
        ipa = clean(mm.group(1))
        plain = re.sub(r"\s*" + re.escape(ipa) + r"\s*", " ", plain).strip()
    word = plain
    senses, notes = [], []
    for line in lines:
        line = line.strip()
        if not line:
            continue
        nm = NOTE_RE.match(line)
        if nm:
            notes.append({"tag": nm.group(1), "text": nm.group(2).strip()})
        elif POS_RE.match(line):
            senses.append(line)
        elif notes:
            # 书里同一标签下的多条（同义 / 同根 / 搭配）各占一段，续接到上一条
            notes[-1]["text"] += "；" + line
        else:
            senses.append(line)
    return {"word": word, "ipa": ipa, "senses": senses, "notes": notes}


def parse_lesson(path: Path, num: int) -> dict:
    raw = path.read_text(encoding="utf-8")
    body = raw.split("<body>")[1].split("</body>")[0]

    sentence, translation, source = "", "", ""
    grammar = ""
    mode = "core"
    core: list[dict] = []
    themes: list[dict] = []
    cur_word: dict | None = None
    cur_group: dict | None = None

    def flush():
        nonlocal cur_word
        if cur_word:
            cur_word = parse_word(cur_word["_title"], cur_word["_lines"])
            (cur_group["words"] if cur_group else core).append(cur_word)
            cur_word = None

    for kind, payload in parse_blocks(body):
        if kind == "xian":
            continue
        if kind == "bodytext" or kind == "bodytext-right" or kind == "bodytext-right1":
            text = clean(payload)
            if not sentence:
                sentence = text
            elif not translation:
                translation = text
            elif not source and text:
                source = text
            elif cur_word is not None:
                cur_word["_lines"].append(text)
            continue
        if kind == "text-title1":
            title = clean(payload)
            flush()
            if title == "语法笔记":
                mode = "grammar"
            elif title == "主题归纳":
                mode = "theme"
            continue
        if kind == "content-yinyong-1":
            grammar = clean(payload)
            continue
        if kind == "blue-title":
            flush()
            cur_group = {"label": clean(payload), "imgs": [], "words": []}
            themes.append(cur_group)
            mode = "theme"
            continue
        if kind == "word-title":
            flush()
            cur_word = {"_title": payload, "_lines": []}
            continue
        if kind == "img":
            fm = re.search(r'src="\.\./Images/([^"]+)"', payload)
            if fm and cur_group is not None:
                cur_group["imgs"].append(fm.group(1))
            continue
    flush()

    return {
        "num": num,
        "sentence": sentence,
        "translation": translation,
        "source": source,
        "grammar": grammar,
        "core": core,
        "themes": [t for t in themes if t["words"]],
    }


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--stats", action="store_true")
    args = ap.parse_args()

    files = sorted(TEXT.glob("part0*.xhtml"))
    lesson_files = [f for f in files if f.stem >= "part0006"]
    data = [parse_lesson(f, i + 1) for i, f in enumerate(lesson_files)]

    if args.stats:
        core = [len(d["core"]) for d in data]
        theme = [sum(len(t["words"]) for t in d["themes"]) for d in data]
        words = [w["word"] for d in data for w in d["core"]]
        print(f"课程数：{len(data)}")
        print(f"核心词：{sum(core)}（每课 {min(core)}–{max(core)}）")
        print(f"主题词：{sum(theme)}（每课 {min(theme)}–{max(theme)}）")
        print(f"总词条：{sum(core) + sum(theme)}")
        from collections import Counter
        c = Counter(w.lower() for w in words)
        print(f"核心词去重：{len(c)}；跨课重复词：{sum(1 for k, v in c.items() if v > 1)}")
        print(f"缺音标：{sum(1 for d in data for w in d['core'] if not w['ipa'])}")
        print(f"缺语法笔记：{sum(1 for d in data if not d['grammar'])}")
        print(f"缺主题：{sum(1 for d in data if not d['themes'])}")
        print("前 3 课标题预览：")
        for d in data[:3]:
            print(f"  {d['num']:03d} | {d['sentence'][:60]}… | 核心 {len(d['core'])}")
        return

    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"写入 {OUT}（{len(data)} 课）")


if __name__ == "__main__":
    main()
