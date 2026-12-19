#!/usr/bin/env python3
"""
NicoDuo Local DW Learn German Wrapper Proxy (port 5174).
- Reverse-proxies live https://learngerman.dw.com/* cleanly using system proxy settings
- Injects Duolingo mobile skin CSS + real-time exercise/streak bridge JS into HTML pages
- Exposes /__nicoduo__/api/course?path=... returning REAL DW lessons parsed from Apollo SSR state
"""

from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, unquote, urlparse
import gzip
import json
import re
import time
import urllib.error
import urllib.request
import zlib

UPSTREAM = "https://learngerman.dw.com"
PORT = 5174
ROOT_DIR = Path(__file__).resolve().parent
INJECTED_DIR = ROOT_DIR / "injected"

COURSE_CACHE: dict[str, tuple[float, dict]] = {}
STATIC_CACHE: dict[str, tuple[str, bytes]] = {}
CACHE_TTL_SEC = 600

REAL_DW_COURSES = [
    {
        "id": "nicos-weg-a1",
        "level": "A1",
        "title": "Nicos Weg · A1",
        "titleEn": "Nicos Weg · A1",
        "subtitle": "零基础情景剧全 77 课 · DW 旗舰课",
        "subtitleEn": "77-lesson beginner telenovela · DW flagship",
        "path": "/en/nicos-weg/c-36519789",
        "color": "green",
    },
    {
        "id": "nicos-weg-a2",
        "level": "A2",
        "title": "Nicos Weg · A2",
        "titleEn": "Nicos Weg · A2",
        "subtitle": "初级进阶情景剧全 77 课",
        "subtitleEn": "77-lesson elementary continuation course",
        "path": "/en/nicos-weg/c-36519797",
        "color": "blue",
    },
    {
        "id": "nicos-weg-b1",
        "level": "B1",
        "title": "Nicos Weg · B1",
        "titleEn": "Nicos Weg · B1",
        "subtitle": "中级冲刺全套课程（德语界面）",
        "subtitleEn": "Full intermediate course (German UI)",
        "path": "/de/nicos-weg/c-36519718",
        "color": "purple",
    },
    {
        "id": "deutschtrainer",
        "level": "A1",
        "title": "Deutschtrainer",
        "titleEn": "Deutschtrainer",
        "subtitle": "日常高频词汇与短句训练",
        "subtitleEn": "High-frequency everyday words & phrases",
        "path": "/en/deutschtrainer/c-56705009",
        "color": "orange",
    },
    {
        "id": "abc",
        "level": "A1",
        "title": "ABC 德语字母",
        "titleEn": "ABC German Alphabet",
        "subtitle": "德语字母表与发音入门",
        "subtitleEn": "German alphabet & pronunciation starter",
        "path": "/en/abc/c-39621991",
        "color": "green",
    },
    {
        "id": "harry-a1",
        "level": "A1",
        "title": "Harry · A1",
        "titleEn": "Harry · A1",
        "subtitle": "《时间囚徒 Harry》互动闯关 A1",
        "subtitleEn": "Harry – gefangen in der Zeit interactive A1",
        "path": "/en/harry-gefangen-in-der-zeit-a1/c-55727738",
        "color": "blue",
    },
    {
        "id": "harry-a2",
        "level": "A2",
        "title": "Harry · A2",
        "titleEn": "Harry · A2",
        "subtitle": "《时间囚徒 Harry》互动闯关 A2",
        "subtitleEn": "Harry – gefangen in der Zeit interactive A2",
        "path": "/en/harry-gefangen-in-der-zeit-a2/c-60901596",
        "color": "orange",
    },
    {
        "id": "jojo-b1",
        "level": "B1",
        "title": "Jojo sucht das Glück",
        "titleEn": "Jojo sucht das Glück",
        "subtitle": "科隆留学生肥皂剧 B1 课程",
        "subtitleEn": "Cologne student telenovela B1 course",
        "path": "/de/jojo-sucht-das-gl%C3%BCck/c-53437698",
        "color": "purple",
    },
    {
        "id": "ticket-berlin",
        "level": "B1",
        "title": "Ticket nach Berlin",
        "titleEn": "Ticket nach Berlin",
        "subtitle": "穿越德国旅行真人秀 B1 课程",
        "subtitleEn": "Travel reality show across Germany (B1)",
        "path": "/de/ticket-nach-berlin/c-55320903",
        "color": "blue",
    },
]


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


def fetch_dw_html(path: str) -> str:
    clean_path = path if path.startswith("/") else "/" + path
    url = UPSTREAM + clean_path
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
        return raw.decode("utf-8", errors="ignore")


def parse_real_course(path: str) -> dict:
    now = time.time()
    cached = COURSE_CACHE.get(path)
    if cached and (now - cached[0] < CACHE_TTL_SEC):
        return cached[1]

    html = fetch_dw_html(path)
    m = re.search(r"window\.__APOLLO_STATE__\s*=\s*(\{.*?\});?\s*</script>", html, re.S)
    lessons: list[dict] = []
    course_title = ""
    course_desc = ""
    course_image = ""

    if m:
        state = json.loads(m.group(1))
        course_obj = None
        for k, v in state.items():
            if k.startswith("Course:") and isinstance(v, dict):
                course_obj = v
                break

        if course_obj:
            course_title = course_obj.get("name") or course_obj.get("title") or ""
            course_desc = re.sub(r"<[^>]+>", "", course_obj.get("teaser") or course_obj.get("description") or "").strip()
            img_ref = course_obj.get("mainContentImage")
            if isinstance(img_ref, dict) and "__ref" in img_ref:
                img_obj = state.get(img_ref["__ref"], {})
                course_image = img_obj.get("staticUrl") or img_obj.get("url") or ""

            # Preserve exact DW lesson order via contentLinks({"targetTypes":"LESSON"})
            ordered_ids: list[int] = []
            for field_name, field_val in course_obj.items():
                if field_name.startswith("contentLinks") and isinstance(field_val, list):
                    for item in field_val:
                        ref = item.get("__ref") if isinstance(item, dict) else None
                        if ref and ref in state:
                            cl = state[ref]
                            tid = cl.get("targetId") or cl.get("id")
                            if tid is not None:
                                ordered_ids.append(tid)
                        elif isinstance(item, dict) and item.get("targetId"):
                            ordered_ids.append(item["targetId"])

            seen_ids = set()
            for idx, tid in enumerate(ordered_ids):
                lesson_key = f"Lesson:{tid}"
                cl_key = f"ContentLink:{tid}"
                lesson_obj = state.get(lesson_key, {})
                cl_obj = state.get(cl_key, {})
                named_url = lesson_obj.get("namedUrl") or cl_obj.get("namedUrl")
                if not named_url or tid in seen_ids:
                    continue
                seen_ids.add(tid)
                raw_name = lesson_obj.get("name") or cl_obj.get("name") or cl_obj.get("title")
                if not raw_name:
                    # Derive readable title from DW slug e.g. /en/kein-problem/l-37251054
                    slug = unquote(named_url.strip("/").split("/")[1] if len(named_url.strip("/").split("/")) >= 2 else named_url)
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

            # Fallback if contentLinks had different shape
            if not lessons:
                for k, v in state.items():
                    if k.startswith("Lesson:") and isinstance(v, dict) and v.get("namedUrl"):
                        named_url = v["namedUrl"]
                        slug = unquote(named_url.strip("/").split("/")[1] if len(named_url.strip("/").split("/")) >= 2 else named_url)
                        lessons.append(
                            {
                                "id": str(v.get("id", len(lessons) + 1)),
                                "index": len(lessons) + 1,
                                "title": v.get("name") or slug.replace("-", " ").title(),
                                "path": named_url,
                                "dwUrl": UPSTREAM + named_url,
                            }
                        )

    # Also fallback to regex link extraction if Apollo didn't include Lesson objects
    if not lessons:
        found_links = list(dict.fromkeys(re.findall(r'href=["\'](/(?:en|de)/[^"\']+/l-\d+)["\']', html)))
        for idx, named_url in enumerate(found_links):
            slug = unquote(named_url.strip("/").split("/")[1] if len(named_url.strip("/").split("/")) >= 2 else named_url)
            lessons.append(
                {
                    "id": named_url.split("l-")[-1],
                    "index": idx + 1,
                    "title": slug.replace("-", " ").title(),
                    "path": named_url,
                    "dwUrl": UPSTREAM + named_url,
                }
            )

    payload = {
        "coursePath": path,
        "courseTitle": course_title or "DW Learn German",
        "courseDescription": course_desc,
        "courseImage": course_image,
        "lessonCount": len(lessons),
        "lessons": lessons,
        "fetchedAt": int(now * 1000),
    }
    COURSE_CACHE[path] = (now, payload)
    return payload


def inject_duolingo_skin(html: str, raw_mode: bool = False, lang: str = "en") -> str:
    # Keep media CDN URLs intact; rewrite canonical learngerman.dw.com links to stay inside local wrapper
    html = html.replace("https://learngerman.dw.com/", "/")

    # Strip any meta CSP tags if present
    html = re.sub(
        r'<meta[^>]+http-equiv=["\']Content-Security-Policy["\'][^>]*>',
        "",
        html,
        flags=re.I,
    )

    safe_lang = "zh" if lang == "zh" else "en"
    lang_script = f'<script>window.__NICODUO_LANG__ = "{safe_lang}";</script>'
    skin_class_script = (
        ""
        if raw_mode
        else '<script>document.documentElement.classList.add("nicoduo-skin-on");</script>'
    )
    head_injection = (
        '\n<link rel="preconnect" href="https://fonts.googleapis.com" />'
        '\n<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />'
        '\n<link href="https://fonts.googleapis.com/css2?family=Nunito:wght@600;700;800;900&family=Noto+Sans+SC:wght@500;700;900&display=swap" rel="stylesheet" />'
        '\n<link id="nicoduo-skin-css" rel="stylesheet" href="/__nicoduo__/duo-skin.css?v=1" />'
        f"\n{lang_script}"
        f"\n{skin_class_script}\n"
    )
    body_injection = '\n<script src="/__nicoduo__/duo-bridge.js?v=1" defer></script>\n'

    if "</head>" in html:
        html = html.replace("</head>", head_injection + "</head>", 1)
    else:
        html = head_injection + html

    if "</body>" in html:
        html = html.replace("</body>", body_injection + "</body>", 1)
    else:
        html = html + body_injection

    return html


class DwWrapperHandler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.0"

    def log_message(self, format: str, *args) -> None:
        # Keep proxy logs compact
        pass

    def _send_cors(self) -> None:
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, Authorization, X-Requested-With")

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

        # 1. Serve injected Duolingo Skin CSS & Bridge JS
        if parsed.path == "/__nicoduo__/duo-skin.css":
            data = (INJECTED_DIR / "duo-skin.css").read_bytes()
            self.send_response(200)
            self._send_cors()
            self.send_header("Content-Type", "text/css; charset=utf-8")
            self.send_header("Cache-Control", "no-cache")
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)
            return

        if parsed.path == "/__nicoduo__/duo-bridge.js":
            data = (INJECTED_DIR / "duo-bridge.js").read_bytes()
            self.send_response(200)
            self._send_cors()
            self.send_header("Content-Type", "application/javascript; charset=utf-8")
            self.send_header("Cache-Control", "no-cache")
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)
            return

        # 2. Serve health + real DW course catalog API
        if parsed.path == "/__nicoduo__/health":
            self._send_json({"ok": True, "upstream": UPSTREAM, "port": PORT})
            return

        if parsed.path == "/__nicoduo__/api/courses":
            self._send_json({"courses": REAL_DW_COURSES})
            return

        if parsed.path == "/__nicoduo__/api/course":
            qs = parse_qs(parsed.query)
            course_path = qs.get("path", ["/en/nicos-weg/c-36519789"])[0]
            try:
                data = parse_real_course(course_path)
                self._send_json(data)
            except Exception as exc:
                self._send_json({"error": str(exc), "coursePath": course_path, "lessons": []}, status=502)
            return

        # 3. Proxy everything else directly to live learngerman.dw.com
        self._proxy_request("GET")

    def do_POST(self) -> None:
        self._proxy_request("POST")

    def _proxy_request(self, method: str) -> None:
        parsed = urlparse(self.path)
        qs = parse_qs(parsed.query)
        raw_mode = qs.get("nicoduo_raw", ["0"])[0] == "1"
        lang_param = qs.get("nicoduo_lang", ["en"])[0].lower()
        ui_lang = "zh" if lang_param.startswith("zh") else "en"

        # Strip our internal query params before forwarding upstream
        upstream_path = self.path
        for internal_key in ("nicoduo_raw", "nicoduo_lang", "_r"):
            if f"{internal_key}=" in upstream_path:
                upstream_path = re.sub(
                    rf"([?&]){internal_key}=[^&]*&?",
                    r"\1",
                    upstream_path,
                ).rstrip("?&")
        if upstream_path == "/":
            upstream_path = "/en/learn-german/s-9528"

        target_url = UPSTREAM + upstream_path
        if method == "GET" and upstream_path.startswith("/static/") and upstream_path in STATIC_CACHE:
            cached_ct, cached_bytes = STATIC_CACHE[upstream_path]
            self.send_response(200)
            self._send_cors()
            self.send_header("Content-Type", cached_ct)
            self.send_header("Cache-Control", "public, max-age=3600")
            self.send_header("Content-Length", str(len(cached_bytes)))
            self.end_headers()
            self.wfile.write(cached_bytes)
            return

        content_len = int(self.headers.get("Content-Length", "0") or "0")
        req_body = self.rfile.read(content_len) if content_len > 0 else None

        forward_headers = {
            "User-Agent": self.headers.get(
                "User-Agent",
                "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36",
            ),
            "Accept": self.headers.get("Accept", "*/*"),
            "Accept-Language": self.headers.get("Accept-Language", "en-US,en;q=0.9,de;q=0.8"),
            "Accept-Encoding": "gzip, deflate",
            "Origin": UPSTREAM,
            "Referer": UPSTREAM + "/en/learn-german/s-9528",
        }
        if self.headers.get("Content-Type"):
            forward_headers["Content-Type"] = self.headers["Content-Type"]
        if self.headers.get("Cookie"):
            forward_headers["Cookie"] = self.headers["Cookie"]

        req = urllib.request.Request(target_url, data=req_body, headers=forward_headers, method=method)

        try:
            with urllib.request.urlopen(req, timeout=25) as resp:
                status = resp.status
                resp_headers = resp.headers
                raw_bytes = decompress_body(resp.read(), resp_headers.get("Content-Encoding"))
        except urllib.error.HTTPError as err:
            status = err.code
            resp_headers = err.headers
            raw_bytes = decompress_body(err.read(), resp_headers.get("Content-Encoding"))
        except Exception as exc:
            err_title = "无法连接到 DW Learn German" if ui_lang == "zh" else "Unable to connect to DW Learn German"
            err_hint = (
                "请确认网络/代理可正常访问 learngerman.dw.com 后点击重试。"
                if ui_lang == "zh"
                else "Please check your network or proxy access to learngerman.dw.com and retry."
            )
            err_html = f"""<!doctype html><html><body style="font-family:sans-serif;padding:24px;text-align:center;">
            <h2 style="color:#EA2B2B;">{err_title}</h2>
            <p style="color:#666;font-size:14px;">{exc}</p>
            <p style="color:#888;font-size:12px;">{err_hint}</p>
            </body></html>""".encode("utf-8")
            self.send_response(502)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(err_html)))
            self.end_headers()
            self.wfile.write(err_html)
            return

        content_type = resp_headers.get("Content-Type", "application/octet-stream")

        if "text/html" in content_type.lower():
            html = raw_bytes.decode("utf-8", errors="ignore")
            html = inject_duolingo_skin(html, raw_mode=raw_mode, lang=ui_lang)
            out_bytes = html.encode("utf-8")
        else:
            out_bytes = raw_bytes
            if method == "GET" and status == 200 and upstream_path.startswith("/static/"):
                STATIC_CACHE[upstream_path] = (content_type, out_bytes)

        self.send_response(status)
        self._send_cors()
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(out_bytes)))

        # Forward Set-Cookie rewritten for localhost
        for cookie_val in resp_headers.get_all("Set-Cookie") or []:
            cleaned = re.sub(r";\s*Domain=[^;]+", "", cookie_val, flags=re.I)
            cleaned = re.sub(r";\s*Secure", "", cleaned, flags=re.I)
            self.send_header("Set-Cookie", cleaned)

        if resp_headers.get("Location"):
            loc = resp_headers["Location"].replace(UPSTREAM, "")
            self.send_header("Location", loc)

        self.end_headers()
        self.wfile.write(out_bytes)


def main() -> None:
    server = ThreadingHTTPServer(("127.0.0.1", PORT), DwWrapperHandler)
    print(f"[NicoDuo DW Proxy] Listening on http://127.0.0.1:{PORT} -> {UPSTREAM}", flush=True)
    server.serve_forever()


if __name__ == "__main__":
    main()
