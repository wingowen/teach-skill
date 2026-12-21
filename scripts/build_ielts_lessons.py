#!/usr/bin/env python3
"""从解析结果生成《雅思百句》课程页：每句拆两课（A 原句+语法+核心词 / B 主题词群）。

前置：先跑 scripts/parse_ielts_epub.py 生成 scripts/data/ielts_sentences.json

用法：
  .venv/bin/python scripts/build_ielts_lessons.py --to 10     # 只生成 Sentence 01–10（样课）
  .venv/bin/python scripts/build_ielts_lessons.py             # 全量 100 句（200 课）
  .venv/bin/python scripts/build_ielts_lessons.py --index-only
"""
from __future__ import annotations

import argparse
import html
import json
import random
import re
import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "scripts" / "data" / "ielts_sentences.json"
SLUG = "ielts-100-sentences"
CN = "雅思百句"
IMG_SRC = Path("/Users/wingo.wen/Downloads/100个句子记完7000个雅思单词.epub/OEBPS/Images")
IMG_DST = ROOT / "assets" / "img" / "ielts-100"
CREATED = "2026-12-21"

POS_RE = re.compile(r"^((?:[a-z]+\.\s*)+)")
SYN_RE = re.compile(r"^([A-Za-z][A-Za-z\-\. ]*?)\s+(adj|adv|n|v|vt|vi|prep)\.\s*(.*)$")
POS_MAP = {"vt": "v", "vi": "v", "v": "v"}

POOL: dict[str, list[tuple[str, str, int]]] = {}


# ---------- 基础工具 ----------

def e(t: str) -> str:
    return html.escape(t or "", quote=False)


def short_sentence(s: str, n: int = 9) -> str:
    words = s.split()
    return " ".join(words[:n]) + ("…" if len(words) > n else "")


def pos_of(w: dict) -> str:
    if not w["senses"]:
        return ""
    m = re.match(r"^([a-z]+)\.", w["senses"][0])
    if not m:
        return ""
    p = m.group(1)
    return POS_MAP.get(p, p)


def sense_core(s: str) -> str:
    return re.sub(POS_RE, "", s).strip()


def word_table(words: list[dict]) -> str:
    rows = "\n".join(
        f'<tr><td>{e(w["word"])}</td><td class="ipa">{e(w["ipa"])}</td>'
        f'<td>{e("；".join(w["senses"]))}</td></tr>'
        for w in words
    )
    return '<table class="wl">\n<tr><th>词</th><th>音标</th><th>释义</th></tr>\n' + rows + "\n</table>"


def note_details(words: list[dict], title: str = "记忆法与搭配") -> str:
    blocks = []
    for w in words:
        if not w["notes"]:
            continue
        items = "".join(
            f'<li><b>{e(n["tag"])}</b>：{e(n["text"])}</li>' for n in w["notes"]
        )
        blocks.append(
            f'<details class="recall"><summary>{e(w["word"])} '
            f'<span class="ipa">{e(w["ipa"])}</span></summary>'
            f'<div class="body"><ul>{items}</ul></div></details>'
        )
    if not blocks:
        return ""
    return f"<h3>{e(title)}</h3>\n" + "\n".join(blocks)


def figure(img: str, label: str) -> str:
    return (
        f'<figure class="figure"><img src="../../assets/img/ielts-100/{e(img)}" '
        f'alt="{e(label)}" loading="lazy">'
        f"<figcaption>{e(label)}</figcaption></figure>"
    )


def quiz(qid: str, question: str, options: list[tuple[str, bool, str]]) -> str:
    rnd = random.Random(qid)
    opts = options[:]
    rnd.shuffle(opts)
    labels = "\n".join(
        f'      <label><input type="radio" name="{e(qid)}" data-correct="{"1" if ok else "0"}"'
        + (f' data-explain="{html.escape(exp, quote=True)}"' if ok and exp else "")
        + f">{e(text)}</label>"
        for text, ok, exp in opts
    )
    return (
        '<div class="quiz">\n'
        f'  <p class="q">{question}</p>\n'
        f"{labels}\n"
        '  <div class="feedback"></div>\n'
        "</div>"
    )


def build_pool(data: list[dict]) -> None:
    seen = set()
    for d in data:
        for w in d["core"]:
            key = (w["word"].lower(), d["num"])
            if key in seen or not w["senses"]:
                continue
            seen.add(key)
            POOL.setdefault(pos_of(w), []).append(
                (w["word"], "；".join(w["senses"]), d["num"])
            )


def distractors(pos: str, correct: str, exclude_lesson: int, k: int, seed: str,
                ban_words: set[str] | None = None,
                by: str = "word") -> list[tuple[str, str]]:
    """同类词性、跨课取干扰项；长度接近，避免与正确项语义重叠。"""
    ban = ban_words or set()
    cands = [
        (w, s) for w, s, lesson in POOL.get(pos, [])
        if lesson != exclude_lesson
        and w.lower() != correct.lower()
        and w.lower() not in ban
        and sense_core(s) != sense_core(correct)
        and sense_core(correct) not in sense_core(s)
        and sense_core(s) not in sense_core(correct)
    ]
    seen, uniq = set(), []
    for w, s in cands:
        if w.lower() in seen:
            continue
        seen.add(w.lower())
        uniq.append((w, s))
    if by == "sense":
        uniq.sort(key=lambda x: abs(len(x[1]) - len(correct)))
    else:
        uniq.sort(key=lambda x: abs(len(x[0]) - len(correct)))
    head = uniq[: max(k * 4, 12)]
    random.Random(seed).shuffle(head)
    return head[:k]


# ---------- 题目生成 ----------

def inflected_in(sentence: str, word: str) -> str | None:
    if not word or " " in word:
        return word if word in sentence else None
    forms = [word, word + "s", word + "es", word + "ed", word + "d", word + "ing",
             word.rstrip("e") + "ing", word.rstrip("e") + "ed", word.rstrip("y") + "ies"]
    for f in forms:
        m = re.search(r"\b" + re.escape(f) + r"\b", sentence, re.I)
        if m:
            return m.group(0)
    return None


def cloze_quiz(lesson: dict):
    lesson_words = {w["word"].lower() for w in lesson["core"]}
    lesson_words |= {w["word"].lower() for t in lesson["themes"] for w in t["words"]}
    for w in lesson["core"]:
        hit = inflected_in(lesson["sentence"], w["word"])
        if not hit:
            continue
        blank = re.sub(r"\b" + re.escape(hit) + r"\b", "______", lesson["sentence"],
                       count=1, flags=re.I)
        ds = distractors(pos_of(w), w["word"], lesson["num"], 3,
                         f"{lesson['num']}-cloze", ban_words=lesson_words)
        if len(ds) < 3:
            continue
        opts = [(w["word"], True, "；".join(w["senses"]))]
        opts += [(d[0], False, "") for d in ds]
        return ('句子挖空——原句里的 ______ 该填哪个词？<br>'
                f'<span class="ipa">{e(blank)}</span>', opts)
    return None


def meaning_quiz(lesson: dict, words: list[dict], idx: int):
    pool = [w for w in words if w["senses"] and pos_of(w) and w["ipa"]]
    if len(pool) < 2:
        return None
    rnd = random.Random(f"{lesson['num']}-m{idx}")
    target = rnd.choice(pool)
    correct = "；".join(target["senses"])
    ds = distractors(pos_of(target), sense_core(correct), lesson["num"], 3,
                     f"{lesson['num']}-m{idx}-opt", by="sense")
    if len(ds) < 3:
        return None
    mem = next((n["text"] for n in target["notes"] if n["tag"] in ("记忆", "搭配")), "")
    opts = [(correct, True, mem)]
    opts += [(s, False, "") for _, s in ds]
    q = (f'下面哪个释义对应 <b>{e(target["word"])}</b>'
         + (f' <span class="ipa">{e(target["ipa"])}</span>' if target["ipa"] else "") + '？')
    return (q, opts)


def parse_syns(text: str) -> list[tuple[str, str]]:
    out = []
    for seg in re.split(r"[；;]", text):
        m = SYN_RE.match(seg.strip())
        if m:
            out.append((m.group(1).strip(), m.group(3).strip()))
    return out


def synonym_quiz(lesson: dict):
    for w in lesson["core"]:
        for n in w["notes"]:
            if n["tag"] != "同义":
                continue
            syns = parse_syns(n["text"])
            if not syns:
                continue
            target = syns[0]
            ban = {s[0].lower() for s in syns} | {w["word"].lower()}
            ban |= {x["word"].lower() for x in lesson["core"]}
            ban |= {x["word"].lower() for t in lesson["themes"] for x in t["words"]}
            ds = distractors(pos_of(w), target[0], lesson["num"], 3,
                             f"{lesson['num']}-syn", ban_words=ban)
            if len(ds) < 3:
                continue
            opts = [(target[0], True, f'{target[1]}（{w["word"]} 的同义替换）')]
            opts += [(d[0], False, "") for d in ds]
            return (f'原句里的 <b>{e(w["word"])}</b> 可以换成下面哪个词而意思最接近？', opts)
    return None


def group_quiz(lesson: dict):
    groups = [g for g in lesson["themes"] if g["words"]]
    if len(groups) < 2:
        return None
    rnd = random.Random(f"{lesson['num']}-grp")
    g = rnd.choice(groups)
    w = rnd.choice(g["words"])
    opts = [(g["label"].rstrip("：:"), True, f'{w["word"]}：{"；".join(w["senses"])}')]
    opts += [(x["label"].rstrip("：:"), False, "") for x in groups if x is not g][:3]
    if len(opts) < 3:
        return None
    q = (f'<b>{e(w["word"])}</b>'
         + (f' <span class="ipa">{e(w["ipa"])}</span>' if w["ipa"] else "")
         + f'（{e("；".join(w["senses"]))}）属于下面哪个主题组？')
    return (q, opts)


def fill_quizzes(lesson: dict, first, extra_pool, extra_word="词"):
    items = [x for x in first if x]
    asked = {q for q, _ in items}
    idx = 4
    for _ in range(8):
        if len(items) >= 3:
            break
        got = meaning_quiz(lesson, extra_pool, idx)
        idx += 1
        if not got or got[0] in asked:
            continue
        asked.add(got[0])
        items.append(got)
    return "\n".join(
        quiz(f"s{lesson['num']:02d}-q{i}", f"{i}. {q}", opts)
        for i, (q, opts) in enumerate(items, 1)
    )


# ---------- 页面骨架 ----------

def head(num: int, seq: int, title: str, topic: str, objective: str, minutes: int) -> str:
    return f"""<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta type="lesson" subject="{CN}" seq="{seq}" topic="{html.escape(topic, quote=True)}"
        objective="{html.escape(objective, quote=True)}"
        mission_link="雅思 6–7 分：用真题句子攒 7000 词" est_minutes="{minutes}" status="new" record=""
        created="{CREATED}" cssclass="teach">
  <title>{seq:04d} Sentence {num:02d} {e(title)}</title>
  <link rel="stylesheet" href="../../assets/teach.css">
  <link rel="stylesheet" href="../../assets/mindmap.css">
  <script src="../../assets/mindmap-engine.js" defer></script>
  <script src="../../assets/quiz.js" defer></script>
  <script src="../../assets/config.js"></script>
  <script src="../../assets/review.js" defer></script>
  <script src="../../assets/ai.js" defer></script>
</head>
<body>
<div class="wrap">
<header class="lesson-head">
  <h1>{seq:04d} · Sentence {num:02d} · {e(title)}</h1>
"""


def review_block(num: int, kind: str) -> str:
    """学完自评：写入复习队列（assets/review.js）。
    lesson_id 用站点根相对路径，学科首页按 `subject/` 前缀截断成相对链接。"""
    a, b = lesson_files(num)
    fn = a if kind == "sentence" else b
    label = "原句与核心词" if kind == "sentence" else "主题词群"
    title = f"Sentence {num:02d} · {label}"
    return f"""
<section class="review" data-lesson="ielts-100-sentences/lessons/{fn}"
         data-subject="雅思百句" data-title="{e(title)}">
  <h2>学完打个分</h2>
  <p class="ipa">会了 / 有点糊 / 忘了：点一下进复习队列，按 1 / 3 / 7 / 15 / 30 天排下次。</p>
</section>
"""


def sentence_block(lesson: dict) -> str:
    return (
        '<div class="sent">'
        f'<p class="en">{e(lesson["sentence"])}</p>'
        f'<p class="zh">{e(lesson["translation"])}</p>'
        f'<p class="from">{e(lesson["source"])}</p>'
        "</div>"
    )


def src_line(lesson: dict, extra: str = "") -> str:
    src = lesson["source"].strip("（）()")
    return (
        f'<p class="src">《100个句子记完7000个雅思单词》· Sentence {lesson["num"]:02d}'
        + (f" · {e(src)}" if src else "")
        + f"{extra} — 原句、语法笔记、词表均出自本书，不做二次改写。</p>"
    )


def build_sentence_lesson(lesson: dict, seq: int, prev_href: str, next_href: str) -> str:
    num = lesson["num"]
    words = lesson["core"]
    grammar = lesson["grammar"]
    core_list = "、".join(w["word"] for w in words[:3])
    goal = f"拆开本句主干，记住 {len(words)} 个核心词：{core_list} 等"
    out = [head(num, seq, "原句·语法·核心词", f"Sentence {num:02d} 原句与核心词", goal, 15)]
    out.append(f'<p class="lead">一句话结论：{e(lesson["translation"])}</p>\n</header>\n')

    out.append(f"""
<section>
  <h2>先回忆</h2>
  <details class="recall">
    <summary>先只看页首那句中文，试着说出英文原句，点开核对</summary>
    <div class="body">{e(lesson["sentence"])}</div>
  </details>
</section>
""")

    out.append('<section>\n<h2>知识</h2>\n<h3>原句</h3>\n' + sentence_block(lesson))
    out.append(f'<h3>语法笔记</h3>\n<p>{e(grammar)}</p>')
    out.append(f'<h3>核心词（{len(words)} 个）</h3>\n' + word_table(words))
    nd = note_details(words)
    if nd:
        out.append(nd)
    out.append("</section>\n")

    quizzes = fill_quizzes(lesson, [cloze_quiz(lesson), meaning_quiz(lesson, words, 1),
                                    synonym_quiz(lesson)], words)
    steps = [
        "出声朗读原句 3 遍，第 3 遍不看原文。",
        "遮住译文把原句译成中文，再遮住原句按译文回译。",
        f'用 {e(words[0]["word"])} 和 {e(words[-1]["word"])} 各写一句雅思写作或口语会用到的句子；'
        "写完自己核对搭配（老师不代跑）。",
    ]
    out.append('<section>\n<h2>技能练习</h2>\n' + quizzes)
    out.append("<ol>\n" + "\n".join(f"<li>{s}</li>" for s in steps) + "\n</ol>\n</section>\n")

    q1 = (grammar.rstrip("。").split("，")[0] + "。") if grammar else "（本书未给语法笔记）"
    w0 = words[0]
    mem = next((n for n in w0["notes"] if n["tag"] in ("记忆", "搭配")), None)
    q2 = (f'记 <b>{e(w0["word"])}</b> 靠什么线索？' if mem else f'<b>{e(w0["word"])}</b> 的释义是什么？')
    a2 = f'{e(mem["tag"])}：{e(mem["text"])}' if mem else e("；".join(w0["senses"]))
    syn_note = next((n for n in w0["notes"] if n["tag"] == "同义"), None)
    syns = parse_syns(syn_note["text"]) if syn_note else []
    q3 = (f'说出 <b>{e(w0["word"])}</b> 的 2 个同义替换。' if syns
          else f'说出 <b>{e(w0["word"])}</b> 的两个常见搭配或派生词。')
    a3 = (e("、".join(s[0] for s in syns[:3])) if syns
          else e("；".join(f'{n["tag"]}：{n["text"]}' for n in w0["notes"][:2]) or "见词表"))
    out.append(f"""
<section>
  <h2>自测与追问</h2>
  <details class="recall">
    <summary>1. 不看原文，说出这个句子的主干。</summary>
    <div class="body">{e(q1)}</div>
  </details>
  <details class="recall">
    <summary>2. {q2}</summary>
    <div class="body">{a2}</div>
  </details>
  <details class="recall">
    <summary>3. {q3}</summary>
    <div class="body">{a3}</div>
  </details>
</section>
""")

    prev_link = (f'<a href="{prev_href}">上一课</a>'
                 if prev_href != "../index.html" else "")
    dic = ("https://dictionary.cambridge.org/dictionary/english/"
           + w0["word"].replace(" ", "-").lower())
    out.append(review_block(num, "sentence"))
    out.append(f"""
<section>
  <h2>一手资源</h2>
  {src_line(lesson)}
  <p class="src"><a href="{dic}">Cambridge Dictionary · {e(w0["word"])}</a> — 音标与释义以剑桥词典为准；书上释义与之冲突时以词典为先。</p>
</section>

<nav class="links">
  <a href="../index.html">学科首页</a>{prev_link}
  <a href="{next_href}">下一课：主题词群</a>
</nav>

<footer class="ask">有卡点可直接向老师追问。</footer>
</div>
</body>
</html>
""")
    return "".join(out)


def build_theme_lesson(lesson: dict, seq: int, prev_href: str, next_href: str) -> str:
    num = lesson["num"]
    groups = [g for g in lesson["themes"] if g["words"]]
    total = sum(len(g["words"]) for g in groups)
    labels = "、".join(g["label"].rstrip("：:") for g in groups)
    goal = f"按主题收拢 {total} 个词：{labels}"
    out = [head(num, seq, "主题词群", f"Sentence {num:02d} 主题词群", goal, 20)]
    out.append(
        f'<p class="lead">一句话结论：这 {total} 个词按 {len(groups)} 个主题挂在本句语境下，'
        "按组记比按字母表记牢。</p>\n</header>\n"
    )

    out.append("""
<section>
  <h2>先回忆</h2>
  <details class="recall">
    <summary>上一课的核心词还记得吗？点开核对</summary>
    <div class="body">""" + e("、".join(w["word"] for w in lesson["core"])) + """</div>
  </details>
</section>
""")

    out.append('<section>\n<h2>知识</h2>\n<h3>本句</h3>\n' + sentence_block(lesson))
    for g in groups:
        label = g["label"].rstrip("：:")
        out.append(f"<h3>{e(label)}（{len(g['words'])} 个）</h3>")
        if g["imgs"]:
            out.append(figure(g["imgs"][0], label))
        out.append(word_table(g["words"]))
    nd = note_details([w for g in groups for w in g["words"]],
                      "词根与搭配（只列书里给了记忆法的词）")
    if nd:
        out.append(nd)
    out.append("</section>\n")

    all_words = [w for g in groups for w in g["words"]]
    quizzes = fill_quizzes(lesson, [
        meaning_quiz(lesson, groups[0]["words"], 2),
        meaning_quiz(lesson, groups[1]["words"] if len(groups) > 1 else groups[0]["words"], 3),
        group_quiz(lesson),
    ], all_words)
    out.append('<section>\n<h2>技能练习</h2>\n' + quizzes)
    out.append("""<ol>
<li>遮住中文，逐个读出主题词并说释义；卡住的词做记号，只重看这些。</li>
<li>按组默写：每组至少写 5 个词，写完再对表。</li>
<li>从卡住的词里挑 3 个造句，写完自己核对搭配（老师不代跑）。</li>
</ol>
</section>
""")

    out.append(f"""
<section>
  <h2>自测与追问</h2>
  <details class="recall">
    <summary>1. 本句的词一共分了哪几个主题组？</summary>
    <div class="body">{e(labels)}</div>
  </details>
  <details class="recall">
    <summary>2. 每组各说出 3 个词，并说出中文。</summary>
    <div class="body">{"；".join(f'{e(g["label"].rstrip("：:"))}：' + e("、".join(w["word"] for w in g["words"][:3])) for g in groups)}</div>
  </details>
  <details class="recall">
    <summary>3. 哪几个词书里给了搭配？各是什么搭配？</summary>
    <div class="body">{e("；".join(list(f'{w["word"]}：{n["text"]}' for g in groups for w in g["words"] for n in w["notes"] if n["tag"] == "搭配")[:5]) or "见词表")}</div>
  </details>
</section>
""")

    dw = groups[0]["words"][0]
    dic = ("https://dictionary.cambridge.org/dictionary/english/"
           + dw["word"].replace(" ", "-").lower())
    out.append(review_block(num, "theme"))
    out.append(f"""
<section>
  <h2>一手资源</h2>
  {src_line(lesson, " 主题归纳")}
  <p class="src"><a href="{dic}">Cambridge Dictionary · {e(dw["word"])}</a> — 释义与搭配以剑桥词典为准。</p>
</section>

<nav class="links">
  <a href="../index.html">学科首页</a>
  <a href="{prev_href}">上一课：原句与核心词</a>
  <a href="{next_href}">下一课</a>
</nav>

<footer class="ask">有卡点可直接向老师追问。</footer>
</div>
</body>
</html>
""")
    return "".join(out)


# ---------- 输出 ----------

def lesson_files(num: int) -> tuple[str, str]:
    return (f"{num * 2 - 1:04d}-s{num:02d}-sentence.html",
            f"{num * 2:04d}-s{num:02d}-theme.html")


def build_index(data: list[dict], built: set[int]) -> str:
    rows = []
    for start in range(0, len(data), 10):
        end = min(start + 10, len(data))
        rows.append(f"<h3>Sentence {start + 1:02d}–{end:02d}</h3>\n<table>")
        rows.append("<tr><th>句</th><th>原句（开头）</th><th>词量（核心 + 主题）</th><th>课程</th></tr>")
        for d in data[start:end]:
            a, b = lesson_files(d["num"])
            cell = (f'<a href="lessons/{a}">原句</a> · <a href="lessons/{b}">主题词群</a>'
                    if d["num"] in built else '<span class="ipa">待生成</span>')
            tw = sum(len(g["words"]) for g in d["themes"])
            rows.append(
                f'<tr><td>{d["num"]:02d}</td><td>{e(short_sentence(d["sentence"], 8))}</td>'
                f'<td>{len(d["core"])} + {tw}</td><td>{cell}</td></tr>'
            )
        rows.append("</table>")
    return f"""<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>雅思百句 — 课程</title>
  <link rel="stylesheet" href="../assets/teach.css">
  <script src="../assets/config.js"></script>
  <script src="../assets/review.js" defer></script>
</head>
<body>
<div class="wrap">
<header class="lesson-head">
  <h1>雅思百句：100 个句子记完 7000 词</h1>
  <p class="lead">取材《100个句子记完7000个雅思单词》：每句来自剑桥雅思真题，配语法笔记、核心词与主题词群。每句拆两课——先拆句子记核心词，再按主题收拢词群，一课 15–20 分钟。</p>
  <nav class="links">
    <a href="../index.html">← 站点首页</a>
    <a href="MISSION.md">学习目标</a>
    <a href="RESOURCES.md">资源清单</a>
  </nav>
</header>

<section>
  <h2>怎么学</h2>
  <table>
    <tr><th>课型</th><th>内容</th><th>目标</th></tr>
    <tr><td>A · 原句</td><td>原句 + 译文 + 语法笔记 + 核心词（6 个上下）+ 记忆法 / 搭配</td><td>能拆主干、能回译、核心词能主动用</td></tr>
    <tr><td>B · 主题词群</td><td>按主题分组的 20–100 个词 + 配图 + 词根搭配</td><td>按主题回想，不按字母表硬背</td></tr>
  </table>
  <p>进度：<b>{len(built)} / {len(data)}</b> 句已生成（{len(built) * 2} 课）。学完一句就在学习记录里登记，复习按 1 / 3 / 7 / 15 / 30 天走。</p>
</section>

<section data-due data-subject="ielts-100-sentences">
  <h2>今日到期</h2>
  <p class="ipa">读取中…</p>
</section>

<section>
  <h2>课程清单</h2>
  {"".join(rows)}
</section>

<footer class="ask">有卡点可直接向老师追问。</footer>
</div>
</body>
</html>
"""


def copy_images(data: list[dict], nums: set[int]) -> int:
    IMG_DST.mkdir(parents=True, exist_ok=True)
    n = 0
    for d in data:
        if d["num"] not in nums:
            continue
        for g in d["themes"]:
            for img in g["imgs"]:
                src = IMG_SRC / img
                if src.exists():
                    shutil.copy2(src, IMG_DST / img)
                    n += 1
    return n


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--to", type=int, default=0, help="只生成到第 N 句（含）")
    ap.add_argument("--index-only", action="store_true")
    args = ap.parse_args()

    data = json.loads(DATA.read_text(encoding="utf-8"))
    build_pool(data)
    subj = ROOT / SLUG
    lessons = subj / "lessons"
    lessons.mkdir(parents=True, exist_ok=True)

    built = {int(p.name[6:8]) for p in lessons.glob("*-s??-sentence.html")}

    if not args.index_only:
        todo = [d for d in data if not args.to or d["num"] <= args.to]
        for d in todo:
            num = d["num"]
            a, b = lesson_files(num)
            has_next = num < len(data) and (not args.to or num < args.to)
            nxt = lesson_files(num + 1)[0] if has_next else "../index.html"
            prv = lesson_files(num - 1)[1] if num > 1 else "../index.html"
            (lessons / a).write_text(build_sentence_lesson(d, num * 2 - 1, prv, b), encoding="utf-8")
            (lessons / b).write_text(build_theme_lesson(d, num * 2, a, nxt), encoding="utf-8")
            built.add(num)
        copied = copy_images(data, {d["num"] for d in todo})
        print(f"图片复制 {copied} 张 → {IMG_DST}")

    (subj / "index.html").write_text(build_index(data, built), encoding="utf-8")
    print(f"已生成 {len(built)} 句 / {len(built) * 2} 课；索引 → {subj / 'index.html'}")


if __name__ == "__main__":
    main()
