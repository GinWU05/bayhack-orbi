#!/usr/bin/env python3
"""Public job-intelligence helper. Standard library only; no anti-bot bypass."""
from __future__ import annotations

import argparse
import concurrent.futures
import datetime as dt
import hashlib
import json
import re
import sys
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
import urllib.robotparser
from collections import Counter
from html.parser import HTMLParser
from pathlib import Path

VERSION = "1.1"
UA = "JobIntelligenceCN/1.1 (user-directed public-job research; respects robots.txt)"
MAX_BYTES = 4_000_000

REGION_GROUPS: dict[str, list[str]] = {
    "华北东北": ["北京", "天津", "河北", "山西", "内蒙古", "辽宁", "吉林", "黑龙江"],
    "华东": ["上海", "江苏", "浙江", "安徽", "福建", "江西", "山东"],
    "华南": ["广东", "广西", "海南"],
    "华中": ["河南", "湖北", "湖南"],
    "西南": ["重庆", "四川", "贵州", "云南", "西藏"],
    "西北": ["陕西", "甘肃", "青海", "宁夏", "新疆", "兵团"],
}

CLUSTER_ALIASES: dict[str, tuple[list[str], list[str]]] = {
    "京津冀": (["北京", "天津", "河北"], []),
    "长三角": (["上海", "江苏", "浙江", "安徽"], []),
    "珠三角": (["广东"], ["广州", "深圳", "珠海", "佛山", "东莞"]),
    "大湾区": (["广东"], ["广州", "深圳", "珠海", "佛山", "东莞"]),
    "成渝": (["四川", "重庆"], ["成都", "重庆"]),
}

INDUSTRY_SYNONYMS: dict[str, list[str]] = {
    "法律/律所": ["法律", "律所", "律师", "法务", "诉讼", "非诉", "非诉讼", "并购", "合规", "仲裁", "公证", "知识产权", "涉外", "法律科技", "法治", "法学生", "法学", "律师助理", "实习律师"],
    "公务员/机关招录": ["公务员", "考公", "机关", "选调", "选调生", "法检", "法官", "检察官", "法院", "检察院"],
    "事业单位": ["事业单位", "事业编", "编制", "公招"],
    "教育/教师": ["教师", "教育", "高校", "大学", "辅导员", "讲师"],
    "医疗卫生": ["医疗", "医院", "医生", "护士", "卫健", "医药"],
    "金融/证券/银行/会计": ["金融", "证券", "银行", "会计", "审计", "券商", "基金", "信托", "保险", "投行"],
    "建筑/工程/基建": ["建筑", "工程", "基建", "土木", "施工"],
    "制造/工业": ["制造", "工业", "新能源", "汽车", "半导体", "硬件"],
    "文化/体育/传媒": ["文化", "体育", "传媒", "媒体", "出版", "影视"],
    "央企/国企/科研/财税/物流": ["央企", "国企", "科研", "财税", "物流", "研究院"],
    "综合就业": ["综合", "人社", "公共就业", "就业网"],
}

EMPLOYMENT_TYPE_PATTERNS: list[tuple[str, re.Pattern[str]]] = [
    ("实习", re.compile(r"实习生|实习岗位|暑期实习|寒假实习|日常实习|法律实习|律师助理实习|实习")),
    ("校招", re.compile(r"校园招聘|校招|应届生|应届毕业|秋招|春招|管培生|毕业生招聘")),
    ("选调/公考", re.compile(r"选调生|公务员招录|公务员考试|省考|国考|招录公务员")),
    ("社招", re.compile(r"社会招聘|社招|执业律师|授薪律师|成熟律师|资深|经验优先")),
    ("编制", re.compile(r"事业单位.{0,6}公开招聘|事业编|入编|编制")),
]

DOMAIN_KEYWORDS: list[str] = [
    "非诉讼", "非诉", "诉讼", "争议解决", "并购", "资本市场", "上市", "IPO", "发债", "债券",
    "合规", "数据合规", "人工智能", "AI", "法律科技", "知识产权", "涉外", "海商", "劳动",
    "破产重整", "金融", "银行", "证券", "投行", "信托", "保险", "企业法务", "法务",
    "律师助理", "实习律师", "法检", "法院", "检察院", "仲裁", "公证", "公益法律", "政策研究",
    "国企", "央企", "事业单位", "选调生", "公务员", "实习", "校招", "社招", "管培",
    "程序员", "后端", "前端", "算法", "产品", "运营", "医生", "教师", "会计", "审计",
]

FIT_SCORE_RE = re.compile(r"(?:适合度|匹配度|契合度|胜任力|录用概率)\s*[:：为是约达]?\s*\d+(?:\.\d+)?\s*[%分]")
JOB_RE = re.compile(r"招聘|招录|选聘|岗位|职位|实习生|校园招聘|社会招聘|加入我们|招贤纳士|careers?|jobs?|recruit", re.I)
STRONG_JOB_RE = re.compile(r"招聘|招录|选聘|岗位|职位|实习生|校园招聘|社会招聘|招贤纳士|careers?|jobs?|recruit", re.I)
ANTI_RE = re.compile(r"_waf_|acw_sc|aliyun.{0,12}waf|cf-chl|cloudflare.{0,20}(challenge|verify)|geetest|g-recaptcha|captcha|滑块验证|人机验证|访问验证|安全验证|环境存在异常|just a moment|浏览器验证|非法请求", re.I)
LOGIN_RE = re.compile(r"登录后(?:查看|解锁|继续)|请先登录|注册后查看|登录解锁|账号异常", re.I)
COPYRIGHT_RE = re.compile(r"禁止转载|不得转载|谢绝转载|未经(?:许可|授权).{0,12}(?:转载|复制|抓取)|禁止抓取|不得抓取|禁止爬虫|谢绝爬虫", re.I)
NAV_RE = re.compile(r"^(?:更多|下一页|上一页|首页|返回|详情|查看|点击查看|登录|注册|加入我们|招聘岗位|招聘会|事业单位公开招聘|高校毕业生就业服务平台|重点行业重点企业招聘专栏|名企招聘信息|read more)$", re.I)
FILE_RE = re.compile(r"\.(?:pdf|docx?|xlsx?|pptx?|zip|rar|jpe?g|png|gif|mp4)(?:$|\?)", re.I)
JOB_PATH_RE = re.compile(r"(?:^|[/_.-])(?:jobs?|careers?|recruit(?:ment)?|jobinfo(?:list|detail)?|position)(?:[/_.-]|$)", re.I)
CHANNEL_RE = re.compile(r"^.{0,40}(?:招聘专区|招聘专栏|招聘频道|招聘平台|招聘系统|招聘网)$")
EMAIL_RE = re.compile(r"\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b", re.I)
MOBILE_RE = re.compile(r"(?<!\d)1[3-9]\d{9}(?!\d)")
LANDLINE_RE = re.compile(r"(?<!\d)0\d{2,3}(?:[-—– ]?\d{5,8})(?!\d)")
SERVICE_PHONE_RE = re.compile(r"(?<!\d)(?:(?:010|021|0\d{2})[-—– ]?)?(?:12333|12345)(?!\d)|(?<!\d)(?:400|800)[-—– ]?\d{3}[-—– ]?\d{4}(?!\d)")
ID_RE = re.compile(r"(?<!\d)\d{17}[\dXx](?!\d)")
WECHAT_RE = re.compile(r"(?:微信|wechat|vx)\s*[:：]?\s*[A-Za-z][A-Za-z0-9_-]{5,19}", re.I)
CONTACT_NAME_RE = re.compile(r"(?:联系人|招聘联系人|联系方式|联系电话|咨询电话)\s*[:：]\s*[\u4e00-\u9fff]{2,4}(?:老师|先生|女士)?")
REDACTED_CONTACT_NAME_RE = re.compile(r"((?:联系方式|联系人|联系电话|咨询电话)\s*[:：]?\s*(?:\[已省略(?:电话|手机号|邮箱)\]\s*)+)[\u4e00-\u9fff]{2,4}(?:老师|先生|女士)?")
DATE_RE = re.compile(r"(20\d{2})\s*[年./-]\s*(\d{1,2})\s*[月./-]\s*(\d{1,2})\s*日?")
TRACKING = {"utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content", "spm", "from", "source", "share", "share_source"}


def now_iso() -> str:
    return dt.datetime.now(dt.timezone.utc).replace(microsecond=0).isoformat()


def read_json(path: str | Path):
    with Path(path).open("r", encoding="utf-8") as f:
        return json.load(f)


def write_json(path: str | Path, value) -> None:
    p = Path(path)
    p.parent.mkdir(parents=True, exist_ok=True)
    with p.open("w", encoding="utf-8") as f:
        json.dump(value, f, ensure_ascii=False, indent=2)
        f.write("\n")


def clean_text(value: str) -> str:
    lines = [re.sub(r"[ \t\r\f\v]+", " ", line).strip() for line in value.splitlines()]
    return "\n".join(line for line in lines if line)


def redact(value: str) -> str:
    value = EMAIL_RE.sub("[已省略邮箱]", value)
    value = MOBILE_RE.sub("[已省略手机号]", value)
    value = LANDLINE_RE.sub("[已省略电话]", value)
    value = SERVICE_PHONE_RE.sub("[已省略电话]", value)
    value = ID_RE.sub("[已省略证件号]", value)
    value = WECHAT_RE.sub("[已省略微信]", value)
    value = REDACTED_CONTACT_NAME_RE.sub(r"\1[已省略联系人]", value)
    return CONTACT_NAME_RE.sub("[已省略联系人]", value)


def canonical_url(url: str) -> str:
    p = urllib.parse.urlsplit(url.strip())
    if p.scheme.lower() not in {"http", "https"} or not p.hostname or p.username or p.password:
        raise ValueError("only credential-free http/https URLs are supported")
    host = p.hostname.lower().rstrip(".")
    port = p.port
    netloc = host + (f":{port}" if port and not ((p.scheme == "http" and port == 80) or (p.scheme == "https" and port == 443)) else "")
    query = urllib.parse.urlencode([(k, v) for k, v in urllib.parse.parse_qsl(p.query, keep_blank_values=True) if k.lower() not in TRACKING])
    return urllib.parse.urlunsplit((p.scheme.lower(), netloc, p.path or "/", query, ""))


def url_key(url: str) -> str:
    try:
        return canonical_url(url).rstrip("/").lower()
    except ValueError:
        return ""


def decode_body(raw: bytes, content_type: str = "") -> str:
    candidates = []
    match = re.search(r"charset\s*=\s*[\"']?([\w-]+)", content_type or "", re.I)
    if match:
        candidates.append(match.group(1))
    head = raw[:4000].decode("ascii", "ignore")
    match = re.search(r"charset\s*=\s*[\"']?([\w-]+)", head, re.I)
    if match:
        candidates.append(match.group(1))
    candidates += ["utf-8", "gb18030"]
    for encoding in candidates:
        try:
            return raw.decode(encoding)
        except (LookupError, UnicodeDecodeError):
            pass
    return raw.decode("utf-8", "replace")


class PageParser(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.text = []
        self.anchors = []
        self.title = []
        self.h1 = []
        self.anchor = None
        self.skip = 0
        self.in_title = False
        self.in_h1 = False

    def handle_starttag(self, tag, attrs):
        tag = tag.lower()
        if tag in {"script", "style", "noscript", "template", "svg"}:
            self.skip += 1
            return
        if self.skip:
            return
        attrs = dict(attrs)
        if tag == "a":
            self.anchor = {"href": attrs.get("href", ""), "text": []}
        elif tag == "title":
            self.in_title = True
        elif tag == "h1":
            self.in_h1 = True
        if tag in {"br", "p", "div", "li", "tr", "section", "article", "h1", "h2", "h3", "h4"}:
            self.text.append("\n")

    def handle_endtag(self, tag):
        tag = tag.lower()
        if tag in {"script", "style", "noscript", "template", "svg"}:
            self.skip = max(0, self.skip - 1)
            return
        if self.skip:
            return
        if tag == "a" and self.anchor is not None:
            self.anchor["text"] = clean_text("".join(self.anchor["text"]))
            self.anchors.append(self.anchor)
            self.anchor = None
        elif tag == "title":
            self.in_title = False
        elif tag == "h1":
            self.in_h1 = False
        if tag in {"p", "div", "li", "tr", "section", "article", "h1", "h2", "h3", "h4"}:
            self.text.append("\n")

    def handle_data(self, data):
        if self.skip:
            return
        self.text.append(data)
        if self.in_title:
            self.title.append(data)
        if self.in_h1:
            self.h1.append(data)
        if self.anchor is not None:
            self.anchor["text"].append(data)


def parse_page(html: str):
    parser = PageParser()
    parser.feed(html)
    parser.close()
    return {
        "text": clean_text("".join(parser.text)),
        "anchors": parser.anchors,
        "title": clean_text("".join(parser.title)),
        "h1": [clean_text(x) for x in parser.h1 if clean_text(x)],
    }


def parse_date(text: str) -> str | None:
    match = DATE_RE.search(text or "")
    if not match:
        return None
    try:
        return dt.date(int(match.group(1)), int(match.group(2)), int(match.group(3))).isoformat()
    except ValueError:
        return None


def labelled_date(text: str, labels: str, choose_last=False, lookahead=0) -> str | None:
    lines = (text or "").splitlines()
    for index, line in enumerate(lines):
        if not re.search(labels, line):
            continue
        segment = line
        matches = list(DATE_RE.finditer(segment))
        if not matches and lookahead:
            segment = "\n".join(lines[index:index + lookahead + 1])
            matches = list(DATE_RE.finditer(segment))
        if choose_last:
            matches.reverse()
        for match in matches:
            try:
                return dt.date(int(match.group(1)), int(match.group(2)), int(match.group(3))).isoformat()
            except ValueError:
                continue
    return None


def date_after_title(text: str, title: str) -> str | None:
    pos = (text or "").find(title or "")
    if pos < 0:
        return None
    return parse_date(text[pos + len(title):pos + len(title) + 120])


def is_job_anchor(anchor: dict) -> bool:
    text = clean_text(anchor.get("text", ""))
    href = anchor.get("href", "")
    if not text or NAV_RE.match(text) or CHANNEL_RE.match(text) or len(text) < 4 or text.startswith("javascript"):
        return False
    if STRONG_JOB_RE.search(text):
        return True
    path = urllib.parse.urlsplit(href).path
    return bool(JOB_PATH_RE.search(path))


class Fetcher:
    def __init__(self, delay=2.0, timeout=15, max_bytes=MAX_BYTES):
        self.delay = delay
        self.timeout = timeout
        self.max_bytes = max_bytes
        self._locks = {}
        self._last = {}
        self._guard = threading.Lock()
        self._robots = {}

    def _host_lock(self, host):
        with self._guard:
            return self._locks.setdefault(host, threading.Lock())

    def fetch(self, url: str):
        url = canonical_url(url)
        host = urllib.parse.urlsplit(url).netloc
        with self._host_lock(host):
            wait = self.delay - (time.monotonic() - self._last.get(host, 0))
            if wait > 0:
                time.sleep(wait)
            self._last[host] = time.monotonic()
            request = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "text/html,application/xhtml+xml,text/plain;q=0.8", "Accept-Language": "zh-CN,zh;q=0.9", "Accept-Encoding": "identity"})
            try:
                with urllib.request.urlopen(request, timeout=self.timeout) as response:
                    raw = response.read(self.max_bytes + 1)
                    return {"status": response.status, "url": response.geturl(), "headers": dict(response.headers), "raw": raw, "too_large": len(raw) > self.max_bytes, "error": None}
            except urllib.error.HTTPError as exc:
                raw = exc.read(200_000)
                return {"status": exc.code, "url": exc.geturl() or url, "headers": dict(exc.headers or {}), "raw": raw, "too_large": False, "error": str(exc)}
            except Exception as exc:
                return {"status": None, "url": url, "headers": {}, "raw": b"", "too_large": False, "error": f"{type(exc).__name__}: {exc}"[:300]}

    def robots_check(self, url: str):
        p = urllib.parse.urlsplit(canonical_url(url))
        origin = f"{p.scheme}://{p.netloc}"
        with self._guard:
            cached = self._robots.get(origin)
        if cached is None:
            response = self.fetch(origin + "/robots.txt")
            cached = {"origin": origin, "status": response["status"], "parser": None, "error": response["error"]}
            if response["status"] == 200:
                text = decode_body(response["raw"], response["headers"].get("Content-Type", ""))
                if response["too_large"] or ANTI_RE.search(text[:10000]):
                    cached["error"] = "robots_blocked_or_oversized"
                else:
                    parser = urllib.robotparser.RobotFileParser()
                    parser.set_url(origin + "/robots.txt")
                    parser.parse(text.splitlines())
                    cached["parser"] = parser
            elif response["status"] in {404, 410}:
                cached["error"] = None
            else:
                cached["error"] = f"robots_unverified_http_{response['status']}"
            with self._guard:
                self._robots[origin] = cached
        if cached["error"]:
            return False, f"{cached['error']}", cached["status"]
        if cached["parser"] and not cached["parser"].can_fetch(UA, url):
            return False, "robots_disallow", cached["status"]
        return True, "robots_allow" if cached["parser"] else "robots_absent", cached["status"]


def evaluate_page(response: dict):
    raw = response["raw"]
    content_type = response["headers"].get("Content-Type", "")
    if response["status"] != 200:
        return "fail", [f"http_{response['status']}"], {}
    if response["too_large"]:
        return "fail", ["content_too_large"], {}
    if content_type and not re.search(r"text/html|application/xhtml\+xml|text/plain", content_type, re.I):
        return "fail", [f"unsupported_content_type:{content_type[:60]}"], {}
    html = decode_body(raw, content_type)
    page = parse_page(html)
    text = page["text"]
    job_links = [a for a in page["anchors"] if is_job_anchor(a)]
    reasons = []
    if COPYRIGHT_RE.search(text):
        reasons.append("explicit_reuse_prohibition")
    if LOGIN_RE.search(text):
        reasons.append("login_wall")
    anti = ANTI_RE.search(html[:300000]) or ANTI_RE.search(page["title"])
    if anti:
        reasons.append("anti_bot_marker:" + anti.group(0)[:50])
    marker_count = len(JOB_RE.findall(text + " " + page["title"]))
    if len(text) < 80 and not job_links:
        reasons.append("spa_or_empty_page")
    elif not job_links and marker_count < 2:
        reasons.append("no_job_evidence")
    if any(x.startswith(("explicit_", "login_", "spa_", "no_job")) for x in reasons):
        status = "fail"
    elif reasons:
        status = "review"
    else:
        status = "pass"
    return status, reasons, {"page": page, "job_links": job_links, "marker_count": marker_count}


def probe_one(source: dict, fetcher: Fetcher):
    result = {"source": source, "status": "fail", "reasons": [], "checked_at": now_iso(), "url": source.get("url"), "final_url": None, "http_status": None, "robots_status": None, "robots": None, "title": "", "text_len": 0, "job_link_count": 0}
    try:
        allowed, reason, status = fetcher.robots_check(source["url"])
        result.update(robots=reason, robots_status=status)
        if not allowed:
            result["reasons"].append(reason)
            return result
        response = fetcher.fetch(source["url"])
        result.update(http_status=response["status"], final_url=response.get("url"))
        if response["status"] != 200:
            result["reasons"].append(f"http_{response['status']}" if response["status"] else "network_error:" + str(response["error"]))
            return result
        final_url = canonical_url(response["url"])
        if urllib.parse.urlsplit(final_url).netloc != urllib.parse.urlsplit(canonical_url(source["url"])).netloc:
            allowed, reason, status = fetcher.robots_check(final_url)
            result["robots_final"] = reason
            if not allowed:
                result["reasons"].append("final_" + reason)
                return result
        page_status, reasons, extra = evaluate_page(response)
        result["status"] = page_status
        result["reasons"].extend(reasons)
        if extra:
            result.update(title=extra["page"]["title"], text_len=len(extra["page"]["text"]), job_link_count=len(extra["job_links"]))
        return result
    except Exception as exc:
        result["reasons"].append(f"probe_error:{type(exc).__name__}: {exc}"[:250])
        return result


def registry_sources(registry_path):
    data = read_json(registry_path)
    return data.get("sources", data) if isinstance(data, dict) else data


def _split_csv(values) -> list[str]:
    items: list[str] = []
    if not values:
        return items
    if isinstance(values, str):
        values = [values]
    for raw in values:
        for part in re.split(r"[,，、;；\s]+", str(raw or "").strip()):
            if part and part not in items:
                items.append(part)
    return items


def _known_places(sources: list[dict] | None) -> tuple[set[str], set[str]]:
    provinces = {p for group in REGION_GROUPS.values() for p in group}
    cities = set()
    for src in (sources or []):
        for r in (src.get("regions") or []):
            p = str(r.get("province", "")).strip()
            c = str(r.get("city", "")).strip()
            if p and p not in {"全国", "国家"}:
                provinces.add(p)
            if c and c not in {"全国", "不限"}:
                cities.add(c)
    return provinces, cities


def parse_user_prompt(prompt: str, sources: list[dict] | None = None) -> dict:
    """Parse a free-form user job-search prompt into deterministic filter criteria (zero scoring)."""
    text = clean_text(prompt or "")
    known_provinces, known_cities = _known_places(sources)
    provinces: list[str] = []
    cities: list[str] = []
    region_groups: list[str] = []
    for cluster, (c_provs, c_cities) in CLUSTER_ALIASES.items():
        if cluster in text:
            region_groups.append(cluster)
            for p in c_provs:
                if p not in provinces:
                    provinces.append(p)
            for c in c_cities:
                if c not in cities:
                    cities.append(c)
    for gname, g_provs in REGION_GROUPS.items():
        if gname in text:
            region_groups.append(gname)
            for p in g_provs:
                if p not in provinces:
                    provinces.append(p)
    for city in sorted(known_cities, key=len, reverse=True):
        if len(city) >= 2 and city in text and city not in cities:
            cities.append(city)
    for prov in sorted(known_provinces, key=len, reverse=True):
        if len(prov) >= 2 and prov in text and prov not in provinces:
            # Avoid duplicating direct-controlled city already captured in cities unless explicitly broad
            if prov not in cities or f"{prov}市" in text or f"{prov}地区" in text:
                provinces.append(prov)
    if "北上广深" in text:
        for c in ["北京", "上海", "广州", "深圳"]:
            if c not in cities:
                cities.append(c)
    nationwide = ("全国" in text or "各地" in text or "不限地区" in text or "不限城市" in text) or (not provinces and not cities)

    industries: list[str] = []
    for ind, synonyms in INDUSTRY_SYNONYMS.items():
        if any(tok.lower() in text.lower() for tok in synonyms):
            if ind not in industries:
                industries.append(ind)

    employment_types: list[str] = []
    for label, pattern in EMPLOYMENT_TYPE_PATTERNS:
        if pattern.search(text) and label not in employment_types:
            employment_types.append(label)

    keywords: list[str] = []
    for kw in sorted(DOMAIN_KEYWORDS, key=len, reverse=True):
        if kw.lower() in text.lower() and kw not in keywords:
            keywords.append(kw)

    days = 45
    m_days = re.search(r"近\s*(\d{1,3})\s*天", text)
    if m_days:
        days = max(1, min(365, int(m_days.group(1))))
    elif re.search(r"近一周|近七天|本周", text):
        days = 7
    elif re.search(r"近两周|近半月|半个月", text):
        days = 14
    elif re.search(r"近一月|近一个月|一个月内", text):
        days = 30
    elif re.search(r"近三月|近三个月|一个季度", text):
        days = 90

    career_track = None
    for track in ["顺流延展", "换个视角", "保留好奇"]:
        if track in text:
            career_track = track
            break

    return {
        "raw_prompt": text,
        "nationwide": nationwide,
        "region_groups": region_groups,
        "provinces": provinces,
        "cities": cities,
        "industries": industries,
        "employment_types": employment_types,
        "keywords": keywords,
        "days": days,
        "career_track": career_track,
    }


def detect_employment_type(text: str) -> str | None:
    sample = (text or "")[:800]
    for label, pattern in EMPLOYMENT_TYPE_PATTERNS:
        if pattern.search(sample):
            return label
    return None


def province_to_shard(province: str) -> str:
    for group, members in REGION_GROUPS.items():
        if province in members:
            return group
    return "全国与其他"


def select_sources(sources, args):
    parsed = parse_user_prompt(getattr(args, "prompt", None) or "", sources) if getattr(args, "prompt", None) else None
    provinces = _split_csv(getattr(args, "province", None)) + _split_csv(getattr(args, "provinces", None))
    cities = _split_csv(getattr(args, "city", None)) + _split_csv(getattr(args, "cities", None))
    industries = _split_csv(getattr(args, "industry", None)) + _split_csv(getattr(args, "industries", None))
    if parsed:
        for p in parsed["provinces"]:
            if p not in provinces:
                provinces.append(p)
        for c in parsed["cities"]:
            if c not in cities:
                cities.append(c)
        for ind in parsed["industries"]:
            if ind not in industries:
                industries.append(ind)
        # If nationwide prompt explicitly requested with no region limit, ignore empty region list
        if parsed["nationwide"] and not getattr(args, "province", None) and not getattr(args, "provinces", None) and not getattr(args, "city", None) and not getattr(args, "cities", None):
            provinces = []
            cities = []

    selected = []
    for source in sources:
        regions = source.get("regions") or []
        national = not regions or any(str(r.get("province", "")) in {"全国", "国家"} for r in regions)
        haystack = json.dumps(
            [source.get("name", ""), source.get("url", ""), source.get("employer", ""), source.get("industries", []), regions],
            ensure_ascii=False,
        ).lower()
        if getattr(args, "id", None) and source.get("id") not in args.id:
            continue
        if getattr(args, "query", None) and args.query.lower() not in haystack:
            continue
        if industries:
            src_inds = set(source.get("industries") or [])
            if not (src_inds & set(industries)):
                continue
        if provinces or cities:
            prov_match = any(p in str(r.get("province", "")) for p in provinces for r in regions)
            city_match = any(c in str(r.get("city", "")) for c in cities for r in regions)
            if not (prov_match or city_match) and not (args.include_national and national):
                continue
        selected.append(source)
    limit = getattr(args, "limit", 0)
    return selected[:limit] if limit and limit > 0 else selected


def add_source_filters(parser):
    parser.add_argument("--registry", default=str(Path(__file__).resolve().parents[1] / "references" / "source_registry.json"))
    parser.add_argument("--id", action="append")
    parser.add_argument("--province")
    parser.add_argument("--provinces", help="Comma-separated province list")
    parser.add_argument("--city")
    parser.add_argument("--cities", help="Comma-separated city list")
    parser.add_argument("--industry")
    parser.add_argument("--industries", help="Comma-separated industry labels")
    parser.add_argument("--prompt", help="Free-form user job-search prompt to derive region/industry filters")
    parser.add_argument("--query")
    parser.add_argument("--limit", type=int, default=0)
    parser.add_argument("--include-national", action=argparse.BooleanOptionalAction, default=True)


def near_context(text: str, title: str, size=180):
    pos = text.find(title)
    if pos < 0:
        return text[:size * 2]
    return text[max(0, pos - size):pos + len(title) + size]


def content_excerpt(text: str, title: str, size=700):
    match = re.search(r"发布时间|发布日期|发文日期|^日期\s*[:：]|招聘对象|招聘岗位|报名时间|工作职责|职位描述|任职要求", text, re.M)
    if match:
        start = max(0, match.start() - 120)
        return text[start:start + size]
    return near_context(text, title, size // 2)[:size]


def extract_record(source: dict, list_url: str, detail_url: str, list_title: str, page: dict, evidence_path: Path, list_text: str):
    title = list_title
    if page.get("h1"):
        candidate = page["h1"][0]
        if 4 <= len(candidate) <= 180 and not NAV_RE.match(candidate):
            title = candidate
    title = redact(clean_text(title))[:240]
    text = redact(page["text"])
    published = labelled_date(text, r"发布时间|发布日期|发文日期|发布于|^日期\s*[:：]") or date_after_title(list_text, list_title)
    deadline = labelled_date(text, r"报名截止|截止日期|截止时间|报名时间|报名.{0,12}(?:至|到)|即日起\s*至|应聘截止", choose_last=True, lookahead=1)
    fingerprint = hashlib.sha256((url_key(detail_url) + "|" + title + "|" + str(published)).encode()).hexdigest()[:20]
    record = {
        "id": fingerprint,
        "record_type": "job_notice",
        "title": title,
        "list_title": redact(list_title)[:240],
        "employer": source.get("employer"),
        "source_name": source.get("name"),
        "source_type": source.get("source_type"),
        "source_url": source.get("url"),
        "url": detail_url,
        "application_url": detail_url,
        "regions": source.get("regions") or [],
        "industries": source.get("industries") or ["综合就业"],
        "published_at": published,
        "deadline": deadline,
        "retrieved_at": now_iso(),
        "location_text": None,
        "salary_text": None,
        "employment_type": detect_employment_type(title + "\n" + text[:600]),
        "matched_keywords": [],
        "extraction_confidence": "medium" if published else "low",
        "evidence_excerpt": redact(content_excerpt(text, title))[:700],
        "evidence_file": str(evidence_path),
        "notes": [] if published else ["发布日期未识别，请在原页面核对是否为当前有效信息"],
    }
    evidence_path.write_text(f"来源：{source.get('name')}\n列表页：{list_url}\n详情页：{detail_url}\n抓取时间：{record['retrieved_at']}\n\n{text[:30000]}\n", encoding="utf-8")
    return record


def collect_one(probe: dict, fetcher: Fetcher, args, evidence_dir: Path):
    source = probe["source"]
    issues = []
    records = []
    try:
        checked = dt.datetime.fromisoformat(probe["checked_at"])
        age = dt.datetime.now(dt.timezone.utc) - checked
        if age > dt.timedelta(hours=args.max_probe_age_hours):
            return [], [{"source": source.get("name"), "reason": "stale_probe"}]
        list_url = probe.get("final_url") or source["url"]
        allowed, reason, _ = fetcher.robots_check(list_url)
        if not allowed:
            return [], [{"source": source.get("name"), "reason": reason}]
        response = fetcher.fetch(list_url)
        status, reasons, extra = evaluate_page(response)
        if status != "pass":
            return [], [{"source": source.get("name"), "reason": "collection_recheck:" + ";".join(reasons)}]
        list_page = extra["page"]
        anchors = []
        seen = set()
        for anchor in extra["job_links"]:
            try:
                detail = canonical_url(urllib.parse.urljoin(response["url"], anchor["href"]))
            except ValueError:
                continue
            if url_key(detail) == url_key(response["url"]) or FILE_RE.search(detail):
                continue
            if urllib.parse.urlsplit(detail).path in {"", "/"}:
                continue
            if urllib.parse.urlsplit(detail).netloc != urllib.parse.urlsplit(response["url"]).netloc:
                continue
            if url_key(detail) in seen:
                continue
            seen.add(url_key(detail))
            anchors.append((detail, clean_text(anchor["text"])))
        if not anchors:
            synthetic = {"text": list_page["text"], "h1": list_page["h1"], "title": list_page["title"]}
            title = list_page["h1"][0] if list_page["h1"] else list_page["title"] or source.get("name")
            evidence = evidence_dir / (hashlib.sha256(url_key(list_url).encode()).hexdigest()[:20] + ".txt")
            record = extract_record(source, list_url, list_url, title, synthetic, evidence, list_page["text"])
            record["record_type"] = "recruitment_page"
            records.append(record)
        for detail_url, anchor_title in anchors[:args.max_details_per_source]:
            allowed, reason, _ = fetcher.robots_check(detail_url)
            if not allowed:
                issues.append({"source": source.get("name"), "url": detail_url, "reason": reason})
                continue
            detail_response = fetcher.fetch(detail_url)
            if urllib.parse.urlsplit(detail_response["url"]).netloc != urllib.parse.urlsplit(response["url"]).netloc:
                issues.append({"source": source.get("name"), "url": detail_url, "reason": "cross_host_redirect"})
                continue
            detail_status, detail_reasons, detail_extra = evaluate_page(detail_response)
            if detail_status != "pass":
                detail_error = detail_response.get("error") if detail_response.get("status") is None else None
                issues.append({"source": source.get("name"), "url": detail_url, "reason": ";".join(detail_reasons) + ((":" + detail_error) if detail_error else "")})
                continue
            evidence = evidence_dir / (hashlib.sha256(url_key(detail_url).encode()).hexdigest()[:20] + ".txt")
            records.append(extract_record(source, response["url"], canonical_url(detail_response["url"]), anchor_title, detail_extra["page"], evidence, list_page["text"]))
        cutoff = dt.date.today() - dt.timedelta(days=args.days) if args.days else None
        fresh = []
        for record in records:
            published = dt.date.fromisoformat(record["published_at"]) if record["published_at"] else None
            if cutoff and published and published < cutoff:
                continue
            if args.require_date and not published:
                continue
            fresh.append(record)
        return fresh, issues
    except Exception as exc:
        return [], [{"source": source.get("name"), "reason": f"collect_error:{type(exc).__name__}: {exc}"[:250]}]


def _source_priority(record: dict) -> int:
    order = {
        "employer_official": 0,
        "government": 1,
        "public_platform": 2,
        "industry_association": 3,
        "vertical_site": 4,
        "community": 5,
        "aggregator": 6,
    }
    return order.get(str(record.get("source_type") or ""), 9)


def dedupe(records):
    merged = {}
    for record in records:
        key = url_key(record["url"]) or hashlib.sha256((record["title"] + str(record.get("published_at")) + record.get("source_name", "")).encode()).hexdigest()
        existing_also = list(record.get("also_seen_on") or [])
        if key not in merged:
            record["also_seen_on"] = existing_also
            merged[key] = record
        else:
            current = merged[key]
            seen_names = {(x.get("source_name"), x.get("source_url")) for x in current.get("also_seen_on") or []}
            if _source_priority(record) < _source_priority(current):
                prev_info = {"source_name": current.get("source_name"), "source_url": current.get("source_url")}
                record["also_seen_on"] = list(current.get("also_seen_on") or [])
                if (prev_info["source_name"], prev_info["source_url"]) not in seen_names:
                    record["also_seen_on"].append(prev_info)
                merged[key] = record
            else:
                cand_info = {"source_name": record.get("source_name"), "source_url": record.get("source_url")}
                if cand_info["source_name"] != current.get("source_name") and (cand_info["source_name"], cand_info["source_url"]) not in seen_names:
                    current["also_seen_on"].append(cand_info)
            for item in existing_also:
                tup = (item.get("source_name"), item.get("source_url"))
                cur_set = {(x.get("source_name"), x.get("source_url")) for x in merged[key]["also_seen_on"]}
                if tup not in cur_set and item.get("source_name") != merged[key].get("source_name"):
                    merged[key]["also_seen_on"].append(item)
    return list(merged.values())


def annotate_keyword_matches(records: list[dict], keywords: list[str] | None = None, employment_types: list[str] | None = None) -> list[dict]:
    kws = [k.strip() for k in (keywords or []) if k and k.strip()]
    emp_set = {e.strip() for e in (employment_types or []) if e and e.strip()}
    for record in records:
        hay = " ".join([
            str(record.get("title") or ""),
            str(record.get("list_title") or ""),
            str(record.get("employer") or ""),
            str(record.get("source_name") or ""),
            str(record.get("evidence_excerpt") or ""),
            " ".join(record.get("industries") or []),
            str(record.get("employment_type") or ""),
        ]).lower()
        hits = [kw for kw in kws if kw.lower() in hay]
        if emp_set and record.get("employment_type") in emp_set and record["employment_type"] not in hits:
            hits.insert(0, record["employment_type"])
        record["matched_keywords"] = hits
    return records


def load_jsonl(path):
    with Path(path).open("r", encoding="utf-8") as f:
        return [json.loads(line) for line in f if line.strip()]


def region_label(record):
    regions = record.get("regions") or []
    if not regions:
        return "全国/未限定"
    return "；".join(sorted({"/".join(x for x in [str(r.get("province", "")), str(r.get("city", ""))] if x) for r in regions})) or "未标注"


def sort_records(records, keywords=None, employment_types=None):
    if keywords or employment_types:
        annotate_keyword_matches(records, keywords, employment_types)
    today = dt.date.today().isoformat()
    def key(record):
        deadline = record.get("deadline") or "9999-12-31"
        actionable = 0 if today <= deadline < "9999-12-31" else 1
        has_kw_hit = 0 if (record.get("matched_keywords") or []) else 1
        return (has_kw_hit, actionable, deadline, record.get("published_at") or "0000-00-00")
    return sorted(records, key=key)


def plan_shards(sources: list[dict], output_dir: str | Path) -> dict:
    """Split selected sources into non-overlapping geographic shards (deduped by URL)."""
    out_dir = Path(output_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    buckets: dict[str, list[dict]] = {}
    seen_urls: set[str] = set()
    for src in sources:
        uk = url_key(src.get("url", ""))
        if not uk or uk in seen_urls:
            continue
        seen_urls.add(uk)
        regions = src.get("regions") or []
        if not regions or any(str(r.get("province", "")) in {"全国", "国家"} for r in regions):
            shard = "全国与其他"
        else:
            shard = province_to_shard(str(regions[0].get("province", "")))
        buckets.setdefault(shard, []).append(src)
    manifest = {"created_at": now_iso(), "total_sources": sum(len(v) for v in buckets.values()), "shards": []}
    for idx, (name, items) in enumerate(sorted(buckets.items()), 1):
        fname = f"shard_{idx:02d}_{name}.json"
        fpath = out_dir / fname
        write_json(fpath, items)
        manifest["shards"].append({"name": name, "count": len(items), "file": str(fpath)})
    write_json(out_dir / "shard_manifest.json", manifest)
    return manifest


def merge_shards(shard_dirs: list[str], output_dir: str | Path) -> dict:
    out_dir = Path(output_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    all_probes, all_records, all_issues = [], [], []
    probe_seen: set[str] = set()
    for sd in shard_dirs:
        p = Path(sd)
        probes_file = p / "probes.json"
        if probes_file.is_file():
            for pr in read_json(probes_file):
                uk = url_key((pr.get("source") or {}).get("url", ""))
                if uk and uk not in probe_seen:
                    probe_seen.add(uk)
                    all_probes.append(pr)
        jobs_file = p / "jobs.jsonl"
        if jobs_file.is_file():
            all_records.extend(load_jsonl(jobs_file))
        col_file = p / "collection.json"
        if col_file.is_file():
            col = read_json(col_file)
            all_issues.extend(col.get("issues") or [])
    merged_records = dedupe(all_records)
    write_json(out_dir / "probes.json", all_probes)
    with (out_dir / "jobs.jsonl").open("w", encoding="utf-8") as f:
        for rec in merged_records:
            f.write(json.dumps(rec, ensure_ascii=False) + "\n")
    summary = {
        "created_at": now_iso(),
        "shard_count": len(shard_dirs),
        "probes_merged": len(all_probes),
        "input_records": len(all_records),
        "deduped_records": len(merged_records),
        "issues": all_issues,
    }
    write_json(out_dir / "collection.json", summary)
    return summary


def render_report(records, probes, args):
    prompt_text = getattr(args, "prompt", None) or ""
    keywords = _split_csv(getattr(args, "keywords", None))
    emp_types = _split_csv(getattr(args, "employment_types", None))
    career_context = getattr(args, "career_context", None) or ""
    if prompt_text:
        parsed = parse_user_prompt(prompt_text)
        for k in parsed["keywords"]:
            if k not in keywords:
                keywords.append(k)
        for e in parsed["employment_types"]:
            if e not in emp_types:
                emp_types.append(e)
    records = sort_records(records, keywords=keywords, employment_types=emp_types)
    lines = [
        f"# {args.title}",
        "",
        "> 本报告只整理公开招聘信息，是本次来源与时间范围内的样本，不代表完整就业市场；不打分、不算适合度百分比、不作录用概率或职业判决；岗位有效性、编制、薪酬与截止日期请以原页面为准。",
        "",
        "## 一、检索范围与本期概览",
        "",
        f"- **生成时间**：{now_iso()}",
    ]
    if prompt_text:
        lines.append(f"- **用户主动提示词**：{redact(prompt_text)}")
    if career_context:
        lines.append(f"- **关联探索方向（非判决，仅作行动参照）**：{redact(career_context)}")
    lines += [
        f"- **检索范围**：{args.scope}",
        f"- **时间窗口**：近 {args.days} 天；未识别发布日期的条目单独标注，未擅自补日期。" if args.days else "- **时间窗口**：未限制；请重点核对发布日期。",
        f"- **去重后信息条目**：{len(records)} 条，其中公告/职位线索 {sum(1 for r in records if r.get('record_type') == 'job_notice')} 条、招聘汇总页 {sum(1 for r in records if r.get('record_type') == 'recruitment_page')} 个；均不直接等同于招聘人数。",
        f"- **实际贡献条目来源**：{len({r.get('source_name') for r in records})} 个；完成门禁探测：{len(probes)} 个。",
        f"- **发布日期未识别**：{sum(1 for r in records if not r.get('published_at'))} 条。",
    ]
    if keywords or emp_types:
        kw_hits = sum(1 for r in records if r.get("matched_keywords"))
        lines.append(f"- **提示词关键词命中（仅前置排序，不打分）**：{kw_hits} / {len(records)} 条命中（关键词：{'、'.join(emp_types + keywords)}）。")
    lines += [f"- **结构化数据**：`{args.data_link}`。", "", "## 二、优先核对的招聘机会", ""]
    if not records:
        lines += ["本次没有取得符合门禁与时间条件的条目。这不代表目标地区或行业没有招聘；请根据第五节的未覆盖原因改用官方人工检索。", ""]
    for index, record in enumerate(records[:args.max_items], 1):
        lines += [
            f"### {index}. {record['title']}",
            "",
            f"- **条目类型**：{'招聘汇总页，不按多个岗位计数' if record.get('record_type') == 'recruitment_page' else '公告/职位线索'}",
            f"- **来源**：{record.get('source_name') or '未标注'}",
            f"- **地区（来源归属，不一定是工作地）**：{region_label(record)}",
            f"- **行业标签**：{'、'.join(record.get('industries') or ['综合就业'])}",
        ]
        if record.get("employment_type"):
            lines.append(f"- **就业类型（原文识别）**：{record['employment_type']}")
        if record.get("matched_keywords"):
            lines.append(f"- **命中提示词关键词**：{'、'.join(record['matched_keywords'])}")
        lines += [
            f"- **发布日期**：{record.get('published_at') or '未识别，请核对'}",
            f"- **截止日期**：{record.get('deadline') or '未识别，请核对'}",
            f"- **原文与申请入口**：{record['url']}",
            f"- **提取说明**：{'已定位详情页并识别日期' if record.get('extraction_confidence') == 'medium' else '信息仍需人工核对；未补全未知字段'}",
            "",
        ]
    if len(records) > args.max_items:
        lines += [f"其余 {len(records) - args.max_items} 条保留在结构化数据中，未在正文省略来源。", ""]
    industry = Counter(label for record in records for label in (record.get("industries") or ["综合就业"]))
    regions = Counter(region_label(record) for record in records)
    lines += ["## 三、行业与地区分布（仅本次样本）", "", "### 行业标签", "", "> 多标签条目会分别计数，因此合计可能大于去重条目数；该表不能外推为市场占比。", "", "| 行业 | 条目数 |", "|---|---:|"]
    lines += [f"| {name} | {count} |" for name, count in industry.most_common()]
    lines += ["", "### 来源地区", "", "| 地区 | 条目数 |", "|---|---:|"]
    lines += [f"| {name} | {count} |" for name, count in regions.most_common()]
    lines += ["", "## 四、情报解读与行动建议", "", "- 先核对有明确截止日期且临近的岗位，再处理长期有效或未标日期的招聘页面。", "- 对日期未识别、仅有招聘汇总页或提取置信度较低的条目，打开官方原文核实，不把旧页面当作新增岗位。", "- 地区字段默认是来源归属，不等于实际工作地；工作地点、编制、薪酬和学历要求未识别时保持未知。", "- 若用于个人投递，应结合你的实际意愿、报告中的探索方向与原文条件做二次核验；不打分、不编造“最适合”结论。", "", "## 五、来源门禁与未覆盖范围", ""]
    status_counts = Counter(p.get("status", "unknown") for p in probes)
    lines += [f"门禁结果：通过 {status_counts.get('pass', 0)}；需人工复核（未采集） {status_counts.get('review', 0)}；剔除或失败 {status_counts.get('fail', 0)}。", "", "| 未覆盖/需复核来源 | 状态 | 原因 |", "|---|---|---|"]
    for probe in probes:
        if probe.get("status") == "pass":
            continue
        reason = "；".join(probe.get("reasons") or []) or "未说明"
        lines.append(f"| {probe.get('source', {}).get('name', '未命名')} | {probe.get('status')} | {reason.replace('|', '/')} |")
    lines += ["", "## 六、来源与使用限制", "", "- 只访问公开页面并重新检查 robots.txt；遇到验证码、WAF、登录墙、禁止抓取/转载、跨站跳转或无法确认的规则即停止，不绕过技术措施。", "- 已过滤邮箱、电话、微信号、联系人姓名等字段；申请请通过官方原文或官方招聘系统完成。", "- 报告中的数量只描述本次采集样本。没有采集到不等于没有岗位，样本分布不等于市场趋势，也不提供录用概率、适合度打分或“保过”判断。", "- 历史来源库只是候选索引，不代表网站今天仍允许自动化访问；每次运行都要以本次门禁结果为准。", ""]
    return "\n".join(lines)


def has_unsupported_claim(report: str) -> bool:
    for match in re.finditer(r"保证录取|录用概率|百分百就业|保过|内部渠道", report):
        prefix = report[max(0, match.start() - 16):match.start()]
        if re.search(r"不提供|不作|不做|不能|无法|避免|禁止|并非|不$", prefix):
            continue
        return True
    for match in FIT_SCORE_RE.finditer(report):
        prefix = report[max(0, match.start() - 16):match.start()]
        if re.search(r"不提供|不作|不做|不算|禁止|并非|绝不", prefix):
            continue
        return True
    return False


def audit(report_path, jobs_path):
    report = Path(report_path).read_text(encoding="utf-8")
    records = load_jsonl(jobs_path) if jobs_path else []
    errors = []
    for heading in ["检索范围", "招聘机会", "行业与地区分布", "来源门禁", "使用限制"]:
        if heading not in report:
            errors.append(f"报告缺少板块：{heading}")
    for label, pattern in [("邮箱", EMAIL_RE), ("手机号", MOBILE_RE), ("座机", LANDLINE_RE), ("证件号", ID_RE), ("微信", WECHAT_RE), ("联系人", CONTACT_NAME_RE)]:
        if pattern.search(report):
            errors.append(f"报告可能包含未脱敏{label}")
    if has_unsupported_claim(report):
        errors.append("报告含不恰当录用承诺或概率表述")
    for i, record in enumerate(records, 1):
        for field in ["title", "url", "source_name", "retrieved_at"]:
            if not record.get(field):
                errors.append(f"第 {i} 条缺少字段 {field}")
        if not url_key(record.get("url", "")):
            errors.append(f"第 {i} 条 URL 无效")
        for field in ["title", "evidence_excerpt"]:
            value = str(record.get(field) or "")
            if EMAIL_RE.search(value) or MOBILE_RE.search(value) or LANDLINE_RE.search(value) or ID_RE.search(value):
                errors.append(f"第 {i} 条 {field} 可能含联系方式")
    result = {"status": "PASS" if not errors else "FAIL", "report": str(report_path), "jobs": len(records), "errors": errors, "checked_at": now_iso()}
    print(json.dumps(result, ensure_ascii=False, indent=2))
    return 0 if not errors else 1


def self_test():
    html = """<html><head><title>事业单位公开招聘</title></head><body><h1>2026年公开招聘公告</h1><p>发布时间：2026年12月18日</p><a href='/a/1?utm_source=x'>公开招聘工作人员公告</a><a href='/next'>下一页</a><p>联系人：张三 13812345678 test@example.com</p></body></html>"""
    page = parse_page(html)
    assert page["title"] == "事业单位公开招聘"
    assert len([a for a in page["anchors"] if is_job_anchor(a)]) == 1
    safe = redact(page["text"])
    assert "13812345678" not in safe and "test@example.com" not in safe and "张三" not in safe
    assert parse_date("发布时间：2026年12月18日") == "2026-12-18"
    assert canonical_url("HTTPS://Example.COM/a?utm_source=x&id=1#top") == "https://example.com/a?id=1"
    assert COPYRIGHT_RE.search("未经许可不得转载")
    assert evaluate_page({"status": 200, "raw": html.encode(), "headers": {"Content-Type": "text/html"}, "too_large": False})[0] == "pass"
    assert not is_job_anchor({"text": "高校毕业生就业服务平台", "href": "http://job.mohrss.gov.cn/202008gx/"})
    assert not is_job_anchor({"text": "名企招聘信息", "href": "/zdqyzpxx/index.jhtml"})
    assert not is_job_anchor({"text": "制造业招聘专区", "href": "/cjobs/lkysudiZ?pageNO=1"})
    assert labelled_date("日期：2026-12-16", r"^日期\s*[:：]") == "2026-12-16"
    assert labelled_date("报名时间\n即日起至2026年12月29日。", r"报名时间|即日起\s*至", choose_last=True, lookahead=1) == "2026-12-29"
    assert labelled_date("1.报名时间：2026年12月18日至2027年1月8日17:30。\n2.审核时间：2026年12月18日至2027年1月11日17:30。", r"报名时间", choose_last=True, lookahead=1) == "2027-01-08"
    assert not has_unsupported_claim("不提供录用概率或保过判断")
    assert has_unsupported_claim("我们保证录取")
    assert has_unsupported_claim("该岗位适合度 85%")
    assert not has_unsupported_claim("不算适合度 85%")
    parsed = parse_user_prompt("我是大三法学生，想在全国或长三角找非诉、并购相关的实习，近30天", [{"regions": [{"province": "上海", "city": "上海"}]}])
    assert parsed["nationwide"] is True
    assert "法律/律所" in parsed["industries"]
    assert "实习" in parsed["employment_types"]
    assert "非诉" in parsed["keywords"] and "并购" in parsed["keywords"]
    assert parsed["days"] == 30
    assert detect_employment_type("2026年暑期实习生招聘公告") == "实习"
    sample_records = [
        {"title": "律师助理招聘", "url": "https://a.example.com/1", "source_name": "汇总站", "source_type": "aggregator", "source_url": "https://a.example.com", "industries": ["法律/律所"], "employment_type": "社招", "published_at": "2026-12-18"},
        {"title": "某所实习生招聘", "url": "https://b.example.com/2", "source_name": "官网", "source_type": "employer_official", "source_url": "https://b.example.com", "industries": ["法律/律所"], "employment_type": "实习", "published_at": "2026-12-10"},
    ]
    sorted_recs = sort_records(sample_records, keywords=["实习"], employment_types=["实习"])
    assert sorted_recs[0]["url"] == "https://b.example.com/2"
    deduped = dedupe([
        {"title": "同岗位", "url": "https://dup.example.com/1", "source_name": "聚合", "source_type": "aggregator", "source_url": "https://agg.example.com"},
        {"title": "同岗位", "url": "https://dup.example.com/1", "source_name": "用人单位官网", "source_type": "employer_official", "source_url": "https://emp.example.com"},
    ])
    assert len(deduped) == 1 and deduped[0]["source_type"] == "employer_official" and len(deduped[0]["also_seen_on"]) == 1
    print(json.dumps({"status": "PASS", "tests": 24, "version": VERSION}, ensure_ascii=False))
    return 0


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest="command", required=True)
    p_parse = sub.add_parser("parse-prompt", help="Parse a free-form user prompt into deterministic search filters")
    p_parse.add_argument("--prompt", required=True)
    p_parse.add_argument("--registry", default=str(Path(__file__).resolve().parents[1] / "references" / "source_registry.json"))
    p_parse.add_argument("--output")
    p_sources = sub.add_parser("sources", help="Filter the historical candidate registry")
    add_source_filters(p_sources)
    p_sources.add_argument("--output", required=True)
    p_shards = sub.add_parser("plan-shards", help="Split selected sources into non-overlapping geographic shards")
    add_source_filters(p_shards)
    p_shards.add_argument("--output-dir", required=True)
    p_merge = sub.add_parser("merge", help="Merge shard outputs with cross-source dedupe")
    p_merge.add_argument("--shard-dir", action="append", required=True)
    p_merge.add_argument("--output-dir", required=True)
    p_probe = sub.add_parser("probe", help="Recheck robots and page gates; does not collect jobs")
    add_source_filters(p_probe)
    p_probe.add_argument("--output", required=True)
    p_probe.add_argument("--workers", type=int, default=4)
    p_probe.add_argument("--delay", type=float, default=2.0)
    p_probe.add_argument("--timeout", type=float, default=15)
    p_collect = sub.add_parser("collect", help="Collect only sources whose fresh probe passed")
    p_collect.add_argument("--probes", required=True)
    p_collect.add_argument("--output", required=True)
    p_collect.add_argument("--collection-log", required=True)
    p_collect.add_argument("--evidence-dir", required=True)
    p_collect.add_argument("--workers", type=int, default=3)
    p_collect.add_argument("--delay", type=float, default=2.0)
    p_collect.add_argument("--timeout", type=float, default=15)
    p_collect.add_argument("--days", type=int, default=45)
    p_collect.add_argument("--require-date", action="store_true")
    p_collect.add_argument("--max-details-per-source", type=int, default=12)
    p_collect.add_argument("--max-sources", type=int, default=0)
    p_collect.add_argument("--max-probe-age-hours", type=float, default=24)
    p_render = sub.add_parser("render", help="Render an evidence-linked Markdown baseline report")
    p_render.add_argument("--jobs", required=True)
    p_render.add_argument("--probes", required=True)
    p_render.add_argument("--output", required=True)
    p_render.add_argument("--title", default="求职情报｜公开招聘信息监测")
    p_render.add_argument("--scope", default="用户指定范围；详见结构化数据与来源门禁")
    p_render.add_argument("--prompt", help="Original user prompt shown in report and used for non-scoring keyword prioritization")
    p_render.add_argument("--keywords", help="Comma-separated keywords for objective match annotation")
    p_render.add_argument("--employment-types", help="Comma-separated employment types (e.g. 实习,校招)")
    p_render.add_argument("--career-context", help="Optional odyssey path note from cyber-shaobing-career-report")
    p_render.add_argument("--days", type=int, default=45)
    p_render.add_argument("--max-items", type=int, default=30)
    p_render.add_argument("--data-link", default="jobs.jsonl")
    p_audit = sub.add_parser("audit", help="Audit report structure, source fields and PII")
    p_audit.add_argument("--report", required=True)
    p_audit.add_argument("--jobs")
    sub.add_parser("self-test", help="Run offline helper checks")
    args = parser.parse_args(argv)
    if args.command == "self-test":
        return self_test()
    if args.command == "parse-prompt":
        sources = registry_sources(args.registry) if Path(args.registry).is_file() else []
        parsed = parse_user_prompt(args.prompt, sources)
        if args.output:
            write_json(args.output, parsed)
        print(json.dumps(parsed, ensure_ascii=False, indent=2))
        return 0
    if args.command == "sources":
        selected = select_sources(registry_sources(args.registry), args)
        write_json(args.output, selected)
        print(json.dumps({"selected": len(selected), "output": args.output}, ensure_ascii=False))
        return 0
    if args.command == "plan-shards":
        selected = select_sources(registry_sources(args.registry), args)
        manifest = plan_shards(selected, args.output_dir)
        print(json.dumps(manifest, ensure_ascii=False, indent=2))
        return 0
    if args.command == "merge":
        summary = merge_shards(args.shard_dir, args.output_dir)
        print(json.dumps(summary, ensure_ascii=False, indent=2))
        return 0
    if args.command == "probe":
        selected = select_sources(registry_sources(args.registry), args)
        fetcher = Fetcher(args.delay, args.timeout)
        with concurrent.futures.ThreadPoolExecutor(max_workers=max(1, args.workers)) as pool:
            results = list(pool.map(lambda source: probe_one(source, fetcher), selected))
        write_json(args.output, results)
        print(json.dumps({"probed": len(results), "status": dict(Counter(r["status"] for r in results)), "output": args.output}, ensure_ascii=False))
        return 0
    if args.command == "collect":
        probes = read_json(args.probes)
        passed = [p for p in probes if p.get("status") == "pass"]
        if args.max_sources:
            passed = passed[:args.max_sources]
        evidence_dir = Path(args.evidence_dir)
        evidence_dir.mkdir(parents=True, exist_ok=True)
        fetcher = Fetcher(args.delay, args.timeout)
        all_records, issues = [], []
        with concurrent.futures.ThreadPoolExecutor(max_workers=max(1, args.workers)) as pool:
            for records, source_issues in pool.map(lambda p: collect_one(p, fetcher, args, evidence_dir), passed):
                all_records.extend(records)
                issues.extend(source_issues)
        records = dedupe(all_records)
        output_path = Path(args.output)
        output_path.parent.mkdir(parents=True, exist_ok=True)
        with output_path.open("w", encoding="utf-8") as f:
            for record in records:
                f.write(json.dumps(record, ensure_ascii=False) + "\n")
        write_json(args.collection_log, {"created_at": now_iso(), "input_records": len(all_records), "deduped_records": len(records), "passed_sources": len(passed), "issues": issues})
        print(json.dumps({"records": len(records), "issues": len(issues), "output": args.output}, ensure_ascii=False))
        return 0
    if args.command == "render":
        records = load_jsonl(args.jobs)
        probes = read_json(args.probes)
        output = Path(args.output)
        output.parent.mkdir(parents=True, exist_ok=True)
        output.write_text(render_report(records, probes, args), encoding="utf-8")
        print(json.dumps({"records": len(records), "output": str(output)}, ensure_ascii=False))
        return 0
    if args.command == "audit":
        return audit(args.report, args.jobs)
    return 2


if __name__ == "__main__":
    sys.exit(main())
