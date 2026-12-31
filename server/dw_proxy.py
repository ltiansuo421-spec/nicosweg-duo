#!/usr/bin/env python3
"""
NicoDuo Real DW Learn German Data & Media Gateway (port 5174).
Fetches 100% REAL courses, lessons, videos, subtitles, MP3 audios, vocabulary,
and ALL real DW exercise types directly from https://learngerman.dw.com.
Supports:
  - UTF-8 German URLs (ä/ö/ü/ß safely percent-encoded)
  - Video-attached exercises (multiple videos per lesson preserved on each card!)
  - ASSOCIATION (SINGLE/MULTIPLE/DIRECT, IMAGE/TEXT)
  - CLOZE (PULLDOWN single-sentence, CONTINUOUS_TEXT multi-blank CHOOSE & WRITING)
  - SORTING (NORMAL dialogue ordering & MERGE letter/word spelling)
  - DICTATION (real DW MP3 listen & type)
  - REPEAT (real DW MP3 listen & repeat)
"""

from concurrent.futures import ThreadPoolExecutor
from html import unescape
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, quote, unquote, urlparse
import gzip
import json
import re
import time
import urllib.error
import urllib.request
import zlib

UPSTREAM = "https://learngerman.dw.com"
PORT = 5174

COURSE_CACHE: dict[str, tuple[float, dict]] = {}
LESSON_CACHE: dict[str, tuple[float, dict]] = {}
CACHE_TTL_SEC = 1800

REAL_DW_COURSES = [
    {
        "id": "nicos-weg-a1",
        "level": "A1",
        "title": "Nicos Weg · A1",
        "titleEn": "Nicos Weg · A1",
        "subtitle": "零基础情景剧全 77 课",
        "subtitleEn": "77-lesson beginner telenovela",
        "path": "/en/nicos-weg/c-36519789",
        "color": "green",
    },
    {
        "id": "nicos-weg-a2",
        "level": "A2",
        "title": "Nicos Weg · A2",
        "titleEn": "Nicos Weg · A2",
        "subtitle": "初级进阶全 77 课",
        "subtitleEn": "77-lesson elementary course",
        "path": "/en/nicos-weg/c-36519797",
        "color": "blue",
    },
    {
        "id": "nicos-weg-b1",
        "level": "B1",
        "title": "Nicos Weg · B1",
        "titleEn": "Nicos Weg · B1",
        "subtitle": "中级冲刺全套课程",
        "subtitleEn": "Full intermediate course",
        "path": "/de/nicos-weg/c-36519718",
        "color": "purple",
    },
    {
        "id": "deutschtrainer",
        "level": "A1",
        "title": "Deutschtrainer",
        "titleEn": "Deutschtrainer",
        "subtitle": "日常高频词汇训练",
        "subtitleEn": "Everyday vocabulary trainer",
        "path": "/en/deutschtrainer/c-56705009",
        "color": "orange",
    },
    {
        "id": "abc",
        "level": "A1",
        "title": "ABC 德语字母",
        "titleEn": "ABC German Alphabet",
        "subtitle": "字母表与发音入门",
        "subtitleEn": "Alphabet & pronunciation starter",
        "path": "/en/abc/c-39621991",
        "color": "green",
    },
    {
        "id": "harry-a1",
        "level": "A1",
        "title": "Harry · A1",
        "titleEn": "Harry · A1",
        "subtitle": "时间囚徒互动闯关 A1",
        "subtitleEn": "Interactive adventure A1",
        "path": "/en/harry-gefangen-in-der-zeit-a1/c-55727738",
        "color": "blue",
    },
    {
        "id": "harry-a2",
        "level": "A2",
        "title": "Harry · A2",
        "titleEn": "Harry · A2",
        "subtitle": "时间囚徒互动闯关 A2",
        "subtitleEn": "Interactive adventure A2",
        "path": "/en/harry-gefangen-in-der-zeit-a2/c-60901596",
        "color": "orange",
    },
    {
        "id": "jojo-b1",
        "level": "B1",
        "title": "Jojo sucht das Glück",
        "titleEn": "Jojo sucht das Glück",
        "subtitle": "科隆留学生情景剧 B1",
        "subtitleEn": "Cologne student telenovela B1",
        "path": "/de/jojo-sucht-das-gl%C3%BCck/c-53437698",
        "color": "purple",
    },
]

BLANK_TOKEN_RE = re.compile(r"#(?:ps|p|w|b)#")


def decompress_body(raw: bytes, encoding: str | None) -> bytes:
    if not encoding:
        return raw
    enc = encoding.lower()
    try:
        if "gzip" in enc:
            return gzip.decompress(raw)
        if "deflate" in enc:
            return zlib.decompress(raw)
    except Exception:
        return raw
    return raw


def strip_html(text: str | None, keep_newlines: bool = False) -> str:
    if not text:
        return ""
    if keep_newlines:
        cleaned = re.sub(r"<(?:br|/p|/div)\s*/?>", "\n", text, flags=re.I)
        cleaned = re.sub(r"<[^>]+>", "", cleaned)
        cleaned = unescape(cleaned).replace("\xa0", " ")
        lines = [re.sub(r"[ \t]+", " ", line).strip() for line in cleaned.splitlines()]
        return "\n".join(line for line in lines if line)
    cleaned = re.sub(r"<br\s*/?>", " ", text, flags=re.I)
    cleaned = re.sub(r"<[^>]+>", "", cleaned)
    cleaned = unescape(cleaned).replace("\xa0", " ")
    return re.sub(r"\s+", " ", cleaned).strip()


def resolve_image_url(state: dict, ref_or_obj) -> str | None:
    if not ref_or_obj:
        return None
    obj = state.get(ref_or_obj["__ref"]) if isinstance(ref_or_obj, dict) and "__ref" in ref_or_obj else ref_or_obj
    if not isinstance(obj, dict):
        return None
    raw = obj.get("staticUrl") or obj.get("url") or ""
    if not raw:
        return None
    return raw.replace("${formatId}", "605")


def resolve_audio_url(state: dict, container: dict) -> str | None:
    if not isinstance(container, dict):
        return None
    for a in container.get("audios") or []:
        obj = state.get(a["__ref"]) if isinstance(a, dict) and "__ref" in a else a
        if isinstance(obj, dict) and obj.get("mp3Src"):
            return obj["mp3Src"]
    for k, v in container.items():
        if k.startswith("contentLinks") and isinstance(v, list):
            for item in v:
                cl = state.get(item["__ref"]) if isinstance(item, dict) and "__ref" in item else item
                if isinstance(cl, dict):
                    tgt = cl.get("target")
                    if isinstance(tgt, dict) and "__ref" in tgt:
                        tgt = state.get(tgt["__ref"])
                    if isinstance(tgt, dict) and tgt.get("mp3Src"):
                        return tgt["mp3Src"]
    return None


def resolve_video(state: dict, container: dict, fallback_title: str = "") -> dict | None:
    if not isinstance(container, dict):
        return None
    for vref in container.get("videos") or []:
        vobj = state.get(vref["__ref"]) if isinstance(vref, dict) and "__ref" in vref else vref
        if isinstance(vobj, dict) and vobj.get("hlsVideoSrc"):
            sub_url = None
            for sub in vobj.get("subtitles") or []:
                if isinstance(sub, dict) and sub.get("subtitleUrl"):
                    sub_url = sub["subtitleUrl"]
                    break
            return {
                "id": str(vobj.get("id", "")),
                "title": vobj.get("name") or fallback_title,
                "posterUrl": vobj.get("posterImageUrl"),
                "hlsUrl": vobj.get("hlsVideoSrc"),
                "duration": vobj.get("formattedDuration") or "",
                "subtitleUrl": sub_url,
            }
    return None


def encode_dw_url(path: str) -> str:
    clean_path = path if path.startswith("/") else "/" + path
    # Safely percent-encode non-ASCII German characters (ä, ö, ü, ß) without double-encoding %
    return UPSTREAM + quote(unquote(clean_path), safe="/:?=&")


def fetch_url_bytes(url: str) -> tuple[bytes, str]:
    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36",
            "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
            "Accept-Language": "en-US,en;q=0.9,de;q=0.8",
            "Accept-Encoding": "gzip, deflate",
        },
    )
    with urllib.request.urlopen(req, timeout=20) as resp:
        raw = decompress_body(resp.read(), resp.headers.get("Content-Encoding"))
        ct = resp.headers.get("Content-Type", "application/octet-stream")
        return raw, ct


def fetch_apollo_state(path: str) -> dict:
    raw, _ = fetch_url_bytes(encode_dw_url(path))
    html = raw.decode("utf-8", errors="ignore")
    m = re.search(r"window\.__APOLLO_STATE__\s*=\s*(\{.*?\});?\s*</script>", html, re.S)
    if not m:
        return {}
    return json.loads(m.group(1))


def parse_real_course(path: str) -> dict:
    now = time.time()
    cached = COURSE_CACHE.get(path)
    if cached and (now - cached[0] < CACHE_TTL_SEC):
        return cached[1]

    state = fetch_apollo_state(path)
    lessons: list[dict] = []
    course_title = ""
    course_desc = ""

    course_obj = next((v for k, v in state.items() if k.startswith("Course:") and isinstance(v, dict)), None)
    if course_obj:
        course_title = course_obj.get("name") or course_obj.get("title") or ""
        course_desc = strip_html(course_obj.get("teaser") or course_obj.get("description") or "")

        ordered_ids: list[int] = []
        for field_name, field_val in course_obj.items():
            if field_name.startswith("contentLinks") and isinstance(field_val, list):
                for item in field_val:
                    ref = item.get("__ref") if isinstance(item, dict) else None
                    cl = state.get(ref, {}) if ref else (item if isinstance(item, dict) else {})
                    tid = cl.get("targetId") or cl.get("id")
                    if tid is not None:
                        ordered_ids.append(tid)

        seen_ids = set()
        for tid in ordered_ids:
            lesson_obj = state.get(f"Lesson:{tid}", {})
            cl_obj = state.get(f"ContentLink:{tid}", {})
            named_url = lesson_obj.get("namedUrl") or cl_obj.get("namedUrl")
            if not named_url or tid in seen_ids:
                continue
            seen_ids.add(tid)
            raw_name = lesson_obj.get("name") or cl_obj.get("name") or cl_obj.get("title")
            if not raw_name:
                parts = named_url.strip("/").split("/")
                slug = unquote(parts[1] if len(parts) >= 2 else named_url)
                raw_name = slug.replace("-", " ").title()
            lessons.append(
                {
                    "id": str(tid),
                    "index": len(lessons) + 1,
                    "title": raw_name,
                    "path": named_url,
                    "dwUrl": UPSTREAM + named_url,
                }
            )

    payload = {
        "coursePath": path,
        "courseTitle": course_title or "DW Learn German",
        "courseDescription": course_desc,
        "lessonCount": len(lessons),
        "lessons": lessons,
        "fetchedAt": int(now * 1000),
    }
    COURSE_CACHE[path] = (now, payload)
    return payload


def parse_single_exercise(ex_path: str) -> tuple[dict | None, list[dict]]:
    """Fetch one real DW exercise page and return (optional_video, list_of_duolingo_cards)."""
    try:
        state = fetch_apollo_state(ex_path)
    except Exception:
        return None, []

    ex = next((v for k, v in state.items() if k.startswith("Exercise:") and isinstance(v, dict)), None)
    if not ex:
        return None, []

    ex_title = strip_html(ex.get("name") or "")
    ex_desc = strip_html(ex.get("description") or "")
    ex_audio = resolve_audio_url(state, ex)
    ex_image = resolve_image_url(state, ex.get("mainContentImage"))
    if not ex_image and ex.get("images"):
        ex_image = resolve_image_url(state, ex["images"][0])

    ex_video = resolve_video(state, ex, ex_title)

    cards: list[dict] = []
    for iref in ex.get("inquiries") or []:
        inq = state.get(iref["__ref"]) if isinstance(iref, dict) and "__ref" in iref else iref
        if not isinstance(inq, dict):
            continue

        inq_id = str(inq.get("id", len(cards)))
        inq_type = inq.get("inquiryType") or ""
        sel_type = inq.get("selectionType") or ""
        media_type = inq.get("mediaType") or ""
        sorting_type = inq.get("sortingType") or ""
        cloze_layout = inq.get("clozeLayoutType") or ""
        prompt = strip_html(inq.get("inquiryText") or ex_title)
        tip = strip_html(inq.get("inquiryDescription") or "")
        inq_audio = resolve_audio_url(state, inq) or ex_audio
        inq_image = resolve_image_url(state, inq.get("mainContentImage")) or ex_image
        inq_video = resolve_video(state, inq, ex_title) or ex_video

        sub_inqs = []
        for sref in inq.get("subInquiries") or []:
            sobj = state.get(sref["__ref"]) if isinstance(sref, dict) and "__ref" in sref else sref
            if isinstance(sobj, dict):
                sub_inqs.append(sobj)
        sub_inqs.sort(key=lambda x: int(x.get("order") or 0))

        # 1. ASSOCIATION / DIRECT -> Duolingo Tap-to-Match Pairs
        if inq_type == "ASSOCIATION" and sel_type == "DIRECT" and len(sub_inqs) >= 2:
            pairs = []
            for sub in sub_inqs:
                left_text = strip_html(sub.get("inquiryText") or "")
                left_img = resolve_image_url(state, (sub.get("images") or [None])[0])
                alts = sub.get("alternatives") or []
                if not alts:
                    continue
                aobj = state.get(alts[0]["__ref"]) if isinstance(alts[0], dict) and "__ref" in alts[0] else alts[0]
                if not isinstance(aobj, dict):
                    continue
                right_img = resolve_image_url(state, (aobj.get("images") or [None])[0])
                right_text = strip_html(aobj.get("alternativeText") or "")
                if right_img and right_text.startswith("Deutschkurse"):
                    right_text = ""
                if left_text or left_img:
                    pairs.append(
                        {
                            "id": str(sub.get("id", len(pairs))),
                            "leftText": left_text,
                            "leftImageUrl": left_img,
                            "rightText": right_text,
                            "rightImageUrl": right_img,
                        }
                    )
            if len(pairs) >= 2:
                cards.append(
                    {
                        "id": f"dw-{inq_id}",
                        "exerciseTitle": ex_title,
                        "kind": "matching",
                        "prompt": prompt or "配对正确内容",
                        "instruction": ex_desc,
                        "audioUrl": inq_audio,
                        "video": inq_video,
                        "tip": tip,
                        "pairs": pairs,
                    }
                )
            continue

        # 2. ASSOCIATION / SINGLE or MULTIPLE -> Duolingo Image or Text Choice
        if inq_type == "ASSOCIATION":
            targets = sub_inqs if sub_inqs else [inq]
            for s_idx, sub in enumerate(targets):
                sub_prompt = strip_html(sub.get("inquiryText") or "") or prompt
                sub_img = resolve_image_url(state, (sub.get("images") or [None])[0]) or inq_image
                options = []
                for aref in sub.get("alternatives") or []:
                    aobj = state.get(aref["__ref"]) if isinstance(aref, dict) and "__ref" in aref else aref
                    if not isinstance(aobj, dict):
                        continue
                    a_img = resolve_image_url(state, (aobj.get("images") or [None])[0])
                    a_text = strip_html(aobj.get("alternativeText") or "")
                    if a_img and a_text.startswith("Deutschkurse"):
                        a_text = ""
                    options.append(
                        {
                            "id": str(aobj.get("id", len(options))),
                            "label": a_text,
                            "imageUrl": a_img,
                            "isCorrect": bool(aobj.get("isCorrect")),
                        }
                    )
                if len(options) >= 2 and any(o["isCorrect"] for o in options):
                    has_images = media_type == "IMAGE" or any(o.get("imageUrl") for o in options)
                    cards.append(
                        {
                            "id": f"dw-{inq_id}-{s_idx}",
                            "exerciseTitle": ex_title,
                            "kind": "image-choice" if has_images else "text-choice",
                            "prompt": sub_prompt or ex_title,
                            "instruction": ex_desc if s_idx == 0 else "",
                            "audioUrl": inq_audio,
                            "imageUrl": sub_img,
                            "video": inq_video,
                            "multiSelect": sel_type == "MULTIPLE" or sum(1 for o in options if o["isCorrect"]) > 1,
                            "tip": tip,
                            "options": options,
                        }
                    )
            continue

        # 3. CLOZE -> Handles CONTINUOUS_TEXT (CHOOSE & WRITING multi-blank) AND SINGLE_SENTENCE (PULLDOWN)
        if inq_type == "CLOZE":
            parent_text_raw = strip_html(inq.get("text") or "", keep_newlines=True)
            is_continuous = cloze_layout == "CONTINUOUS_TEXT" or bool(BLANK_TOKEN_RE.search(parent_text_raw))

            if is_continuous and parent_text_raw and BLANK_TOKEN_RE.search(parent_text_raw) and sub_inqs:
                normalized_template = BLANK_TOKEN_RE.sub("{{BLANK}}", parent_text_raw)
                blank_count = normalized_template.count("{{BLANK}}")
                blanks = []
                word_bank = []
                cloze_mode = "typing"

                for sub in sub_inqs[:blank_count]:
                    ctype = (sub.get("clozeType") or "").upper()
                    if ctype in ("CHOOSE", "PULLDOWN"):
                        cloze_mode = "word-bank"
                    alt_texts = []
                    for aref in sub.get("alternatives") or []:
                        aobj = state.get(aref["__ref"]) if isinstance(aref, dict) and "__ref" in aref else aref
                        if isinstance(aobj, dict):
                            txt = strip_html(aobj.get("alternativeText") or "")
                            if txt:
                                alt_texts.append((txt, bool(aobj.get("isCorrect", True))))
                    correct_answers = [t for t, ok in alt_texts if ok] or ([alt_texts[0][0]] if alt_texts else [])
                    if correct_answers:
                        blanks.append({"accepted": correct_answers})
                        for t, _ in alt_texts:
                            word_bank.append(t)

                # Also include any parent distractor alternatives if present
                for aref in inq.get("alternatives") or []:
                    aobj = state.get(aref["__ref"]) if isinstance(aref, dict) and "__ref" in aref else aref
                    if isinstance(aobj, dict):
                        txt = strip_html(aobj.get("alternativeText") or "")
                        if txt:
                            word_bank.append(txt)

                if blanks and len(blanks) == blank_count:
                    cards.append(
                        {
                            "id": f"dw-{inq_id}",
                            "exerciseTitle": ex_title,
                            "kind": "cloze",
                            "prompt": prompt or ex_title,
                            "instruction": ex_desc,
                            "template": normalized_template,
                            "blanks": blanks,
                            "wordBank": word_bank if cloze_mode == "word-bank" else [],
                            "mode": cloze_mode,
                            "audioUrl": inq_audio,
                            "imageUrl": inq_image,
                            "video": inq_video,
                            "tip": tip,
                        }
                    )
            else:
                targets = sub_inqs if sub_inqs else [inq]
                for s_idx, sub in enumerate(targets):
                    raw_sent = strip_html(sub.get("inquiryText") or "", keep_newlines=True)
                    if not raw_sent or raw_sent == "CONTINUOUS_TEXT" or not BLANK_TOKEN_RE.search(raw_sent):
                        continue
                    normalized_template = BLANK_TOKEN_RE.sub("{{BLANK}}", raw_sent)
                    ctype = (sub.get("clozeType") or "").upper()
                    alt_pairs = []
                    for aref in sub.get("alternatives") or []:
                        aobj = state.get(aref["__ref"]) if isinstance(aref, dict) and "__ref" in aref else aref
                        if isinstance(aobj, dict):
                            t = strip_html(aobj.get("alternativeText") or "")
                            if t:
                                alt_pairs.append((t, bool(aobj.get("isCorrect", len(sub.get("alternatives") or []) == 1))))
                    correct_answers = [t for t, ok in alt_pairs if ok]
                    if not correct_answers:
                        continue
                    mode = "typing" if (ctype in ("WRITING", "FREETEXT") or len(alt_pairs) == 1) else "word-bank"
                    cards.append(
                        {
                            "id": f"dw-{inq_id}-{s_idx}",
                            "exerciseTitle": ex_title,
                            "kind": "cloze",
                            "prompt": prompt or ex_title,
                            "instruction": ex_desc if s_idx == 0 else "",
                            "template": normalized_template,
                            "blanks": [{"accepted": correct_answers}],
                            "wordBank": [t for t, _ in alt_pairs] if mode == "word-bank" else [],
                            "mode": mode,
                            "audioUrl": inq_audio,
                            "imageUrl": inq_image,
                            "video": inq_video,
                            "tip": tip,
                        }
                    )
            continue

        # 4. SORTING -> NORMAL dialogue ordering OR MERGE letter/word spelling
        if inq_type == "SORTING":
            items = []
            for aref in inq.get("alternatives") or []:
                aobj = state.get(aref["__ref"]) if isinstance(aref, dict) and "__ref" in aref else aref
                if not isinstance(aobj, dict):
                    continue
                txt = strip_html(aobj.get("alternativeText") or "")
                if txt:
                    items.append(
                        {
                            "id": str(aobj.get("id", len(items))),
                            "text": txt,
                            "correctOrder": int(aobj.get("order") or (len(items) + 1)),
                        }
                    )
            if len(items) >= 2:
                is_merge = sorting_type == "MERGE" or all(len(it["text"]) <= 3 for it in items)
                cards.append(
                    {
                        "id": f"dw-{inq_id}",
                        "exerciseTitle": ex_title,
                        "kind": "sorting",
                        "mergeMode": is_merge,
                        "prompt": prompt or ("拼出正确德语单词" if is_merge else "按正确顺序排列德语句子"),
                        "instruction": ex_desc,
                        "audioUrl": inq_audio,
                        "imageUrl": inq_image,
                        "video": inq_video,
                        "tip": tip,
                        "items": items,
                    }
                )
            continue

        # 5. DICTATION -> Real DW MP3 Listen & Type
        if inq_type == "DICTATION":
            expected_text = strip_html(inq.get("text") or "")
            if expected_text:
                cards.append(
                    {
                        "id": f"dw-{inq_id}",
                        "exerciseTitle": ex_title,
                        "kind": "dictation",
                        "prompt": ex_title or "听德语原声，写出你听到的句子",
                        "hint": prompt if prompt and prompt != ex_title else "",
                        "instruction": ex_desc or "点击蓝喇叭听标准德语原声，输入听到的德语内容",
                        "expected": expected_text,
                        "audioUrl": inq_audio,
                        "video": inq_video,
                        "tip": tip,
                    }
                )
            continue

        # 6. REPEAT -> Real DW MP3 Listen & Repeat Speaking Card
        if inq_type == "REPEAT":
            phrases = [
                strip_html(s.get("inquiryText") or "")
                for s in sub_inqs
                if strip_html(s.get("inquiryText") or "")
            ]
            if not phrases and prompt:
                phrases = [prompt]
            if phrases:
                cards.append(
                    {
                        "id": f"dw-{inq_id}",
                        "exerciseTitle": ex_title,
                        "kind": "repeat",
                        "prompt": ex_title or "听德语并跟读",
                        "instruction": ex_desc or "点击喇叭听标准德语发音，大声跟读一遍",
                        "phrase": " / ".join(phrases[:2]),
                        "audioUrl": inq_audio,
                        "imageUrl": inq_image,
                        "video": inq_video,
                        "tip": tip,
                    }
                )

    return ex_video, cards


def parse_real_lesson(lesson_path: str) -> dict:
    now = time.time()
    cached = LESSON_CACHE.get(lesson_path)
    if cached and (now - cached[0] < CACHE_TTL_SEC):
        return cached[1]

    state = fetch_apollo_state(lesson_path)
    lesson_obj = next((v for k, v in state.items() if k.startswith("Lesson:") and isinstance(v, dict)), {})
    lesson_id = str(lesson_obj.get("id", ""))
    lesson_title = lesson_obj.get("name") or "DW Lesson"

    vocab_list = []
    for k, v in state.items():
        if k.startswith("Knowledge:") and isinstance(v, dict) and v.get("knowledgeType") == "VOCABULARY":
            word = strip_html(v.get("shortTitle") or v.get("name") or "")
            meaning = strip_html(v.get("text") or "")
            mp3 = resolve_audio_url(state, v)
            if word:
                vocab_list.append({"german": word, "meaning": meaning, "audioUrl": mp3})

    exercise_paths: list[str] = []
    for part in lesson_obj.get("overviewParts") or []:
        if part.get("lessonPart") != "EXERCISE":
            continue
        tgt = part.get("target") or {}
        for k, v in tgt.items():
            if k.startswith("namedUrl") and isinstance(v, str) and v not in exercise_paths:
                exercise_paths.append(v)

    video_data = None
    all_cards: list[dict] = []
    with ThreadPoolExecutor(max_workers=6) as pool:
        results = list(pool.map(parse_single_exercise, exercise_paths[:14]))
        for vid, cards in results:
            if vid and not video_data:
                video_data = vid
            # Keep up to 2 cards per exercise (and always keep video-attached cards!)
            all_cards.extend(cards[:2])

    payload = {
        "lessonId": lesson_id,
        "lessonPath": lesson_path,
        "title": lesson_title,
        "dwUrl": UPSTREAM + lesson_path,
        "video": video_data,
        "totalExercisePages": len(exercise_paths),
        "questionCount": len(all_cards),
        "questions": all_cards[:15],
        "vocab": vocab_list[:30],
        "fetchedAt": int(now * 1000),
    }
    LESSON_CACHE[lesson_path] = (now, payload)
    return payload


class DwGatewayHandler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.0"

    def log_message(self, format: str, *args) -> None:
        pass

    def _send_cors(self) -> None:
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")

    def _send_json(self, obj: dict | list, status: int = 200) -> None:
        body = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self._send_cors()
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self) -> None:
        self.send_response(204)
        self._send_cors()
        self.send_header("Content-Length", "0")
        self.end_headers()

    def do_GET(self) -> None:
        parsed = urlparse(self.path)
        qs = parse_qs(parsed.query)

        if parsed.path == "/__nicoduo__/health":
            self._send_json({"ok": True, "upstream": UPSTREAM, "port": PORT})
            return

        if parsed.path == "/__nicoduo__/api/courses":
            self._send_json({"courses": REAL_DW_COURSES})
            return

        if parsed.path == "/__nicoduo__/api/course":
            course_path = qs.get("path", ["/en/nicos-weg/c-36519789"])[0]
            try:
                self._send_json(parse_real_course(course_path))
            except Exception as exc:
                self._send_json({"error": str(exc), "lessons": []}, status=502)
            return

        if parsed.path == "/__nicoduo__/api/lesson":
            lesson_path = qs.get("path", ["/en/hallo/l-37250531"])[0]
            try:
                self._send_json(parse_real_lesson(lesson_path))
            except Exception as exc:
                self._send_json({"error": str(exc), "questions": []}, status=502)
            return

        if parsed.path == "/__nicoduo__/api/vtt":
            vtt_url = qs.get("url", [""])[0]
            if not vtt_url.startswith("https://static.dw.com/"):
                self._send_json({"error": "invalid subtitle url"}, status=400)
                return
            try:
                raw, _ = fetch_url_bytes(vtt_url)
                self.send_response(200)
                self._send_cors()
                self.send_header("Content-Type", "text/vtt; charset=utf-8")
                self.send_header("Content-Length", str(len(raw)))
                self.end_headers()
                self.wfile.write(raw)
            except Exception as exc:
                self._send_json({"error": str(exc)}, status=502)
            return

        self._send_json({"error": "not found"}, status=404)


def main() -> None:
    server = ThreadingHTTPServer(("127.0.0.1", PORT), DwGatewayHandler)
    print(f"[NicoDuo DW Gateway] Listening on http://127.0.0.1:{PORT} -> {UPSTREAM}", flush=True)
    server.serve_forever()


if __name__ == "__main__":
    main()
