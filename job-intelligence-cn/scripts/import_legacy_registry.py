#!/usr/bin/env python3
"""Import the 2026-12-18 recruitment probes as unverified candidate seeds.

The input JSON files are historical, untrusted data.  This script only parses
explicitly named JSON files; it never imports or executes anything from the
input directory.  It uses only the Python standard library.
"""

from __future__ import annotations

import argparse
import collections
import hashlib
import json
import re
import sys
from pathlib import Path
from typing import Any, Iterable
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

LEGACY_VERIFIED_AT = "2026-12-18"
IMPORTED_ON = "2026-12-19"
VERIFICATION_STATUS = "needs_recheck"

SOURCE_TYPES = {
    "government",
    "public_platform",
    "employer_official",
    "industry_association",
    "vertical_site",
    "community",
    "aggregator",
}

INDUSTRY_PATTERNS = [
    ("公务员/机关招录", r"公务员|机关招录|人事考试|公考|国考|省考"),
    ("事业单位", r"事业单位"),
    ("教育/教师", r"教育|教师|高校|学校|教委|教体|jiaoshi|teacher"),
    ("医疗卫生", r"医疗|卫生|健康|卫健|医药|医院|医师|护士|卫人|康强|medrc|weiren"),
    ("法律/律所", r"法律|律所|律师|律协|律政|lawyers|lawfirm"),
    ("金融/证券/银行/会计", r"金融|证券|银行|会计|注会|保险|期货|基金|交易所|yinhang|jinrong"),
    ("铁路/交通/民航", r"铁路|铁道|交通|民航|航空|机场|中铁|铁建|航运|海事|地铁"),
    ("能源/电力", r"能源|电力|电网|华能|华电|国家电投|核电|煤炭|石油|石化"),
    ("建筑/工程/基建", r"建筑|建工|住建|城乡建设|工程|基建|buildjob|buildhr"),
    ("制造/工业", r"制造|工业|工信|机械|中车|工厂|蓝领|mecjob|michr"),
    ("农业/乡村振兴", r"农业|农科|乡村|农垦|畜牧"),
    ("文化/体育/传媒", r"文化|体育|传媒|文旅|广电|新闻|出版|电影|艺术"),
    ("水利/气象/自然资源", r"水利|气象|自然资源|林草|林业|地质|测绘|地震"),
    ("军队文职/军官招录", r"军队|军官|军转|武装部"),
    ("央企/国企/科研/财税/物流", r"央企|国企|国资|科研|科学院|社科院|税务|财税|财政|物流|快递|供应链"),
    ("IT/程序员", r"程序员|软件|互联网|开发者|v2ex|ruby[ -]?china|ruby-china|segmentfault|掘金|电鸭|\bIT\b"),
]
INDUSTRY_ORDER = ["综合就业"] + [name for name, _ in INDUSTRY_PATTERNS]

COMMERCIAL_DOMAINS = (
    "zhipin.com",       # BOSS直聘
    "zhaopin.com",      # 智联招聘
    "51job.com",        # 前程无忧
    "lagou.com",        # 拉勾
    "58.com",           # 58同城
    "ganji.com",        # 赶集
    "shixiseng.com",    # 实习僧
    "dxy.cn",           # 丁香人才
    "maimai.cn",        # 脉脉
)
COMMERCIAL_NAME_PATTERN = re.compile(
    r"BOSS直聘|智联招聘|前程无忧|51job|拉勾|58同城|赶集|实习僧|丁香人才|脉脉",
    re.I,
)

TRACKING_KEYS = {
    "spm", "scm", "from", "fromtype", "from_source", "fromsource",
    "source", "src", "ref", "referrer", "igshid", "gclid", "fbclid",
    "msclkid", "mc_cid", "mc_eid", "_hsenc", "_hsmi", "hsctatracking",
    "isappinstalled", "share_source", "share_token", "track_id",
}
CONTACT_KEY_PATTERN = re.compile(r"(?:^|_)(?:e-?mail|mail|phone|mobile|telephone|tel|contact)(?:$|_)", re.I)
EMAIL_PATTERN = re.compile(r"\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b", re.I)
PHONE_PATTERN = re.compile(r"(?<!\d)(?:\+?86[- ]?)?(?:1[3-9]\d{9}|0\d{2,3}[- ]?\d{7,8})(?!\d)")

FLAG_GATE_PATTERN = re.compile(
    r"challenge|waf|captcha|cloudflare|geetest|acw_sc|verification|login|anti(?:bot)?[:_-]|"
    r"验证码|滑块|人机验证|安全验证|反爬|禁止转载|不得转载|未经授权|未经允许|未经许可|"
    r"登录墙|需登录|强制登录|robots_disallow|robots_unavailable|disallow_all",
    re.I,
)
NOTE_GATE_PATTERN = re.compile(
    r"challenge|js_challenge|waf|captcha|cloudflare|geetest|acw_sc__v2|"
    r"验证码|滑块|人机验证|反爬|禁止转载|不得转载|未经授权|未经允许|未经许可|侵权必究|"
    r"登录墙|强制登录|需要登录|需登录|登录后才|登录后可|仅登录可见",
    re.I,
)
NEGATED_GATE_PATTERN = re.compile(
    r"(?:无|未见|没有|不存在|未发现|并非|非)\s*(?:明确)?\s*"
    r"(?:waf|反爬|验证码(?:拦截)?|滑块(?:验证|拦截)?|人机验证|登录墙|禁止转载声明|禁止转载|版权限制)",
    re.I,
)
ROBOTS_DENIED_PATTERN = re.compile(
    r"robots.{0,24}(?:不允许|禁止|拒绝|disallow\s*:\s*/(?:\s|$)|屏蔽[^；;]*(?:bot|爬虫))|"
    r"robots_disallow|disallow_all",
    re.I,
)
ROBOTS_UNKNOWN_PATTERN = re.compile(
    r"robots.{0,30}(?:无法确认|不能确认|unavailable|http\s*5\d\d|5xx|500)|robots_unavailable",
    re.I,
)
ROBOTS_ALLOWED_PATTERN = re.compile(
    r"robots.{0,24}(?<!不)(?:允许|allow)|robots\.txt.{0,12}404|robots\s*404\s*允许|"
    r"robots\.txt返回HTML无有效限制|robots\s+404",
    re.I,
)
CONTENT_BLOCK_PATTERN = re.compile(
    r"纯\s*SPA|SPA\s*(?:空)?壳|spa_shell|nuxt_shell|JS\s*壳|无\s*SSR\s*招聘数据|"
    r"无招聘内容|无职位信息|无具体岗位|招聘页空|岗位.{0,8}为空|"
    r"第三方\s*ATS|职位.{0,20}JS(?:异步加载|渲染)|JS异步加载|JS渲染",
    re.I,
)
PARKED_OR_UNRELATED_PATTERN = re.compile(
    r"桑拿|品茶|博彩|棋牌|娱乐城|webblock\.html|DPTECH\s*ONLINE", re.I
)
SEVERE_HTTP_STATUSES = {202, 403, 410, 412, 421, 429, 451, 521}

PROVINCES = [
    "北京", "天津", "上海", "重庆", "河北", "山西", "内蒙古", "辽宁", "吉林",
    "黑龙江", "江苏", "浙江", "安徽", "福建", "江西", "山东", "河南", "湖北",
    "湖南", "广东", "广西", "海南", "四川", "贵州", "云南", "西藏", "陕西",
    "甘肃", "青海", "宁夏", "新疆", "兵团",
]
PROVINCE_ALIASES = {
    "北京市": "北京", "天津市": "天津", "上海市": "上海", "重庆市": "重庆",
    "内蒙古自治区": "内蒙古", "广西壮族自治区": "广西", "西藏自治区": "西藏",
    "宁夏回族自治区": "宁夏", "新疆维吾尔自治区": "新疆",
    "新疆生产建设兵团": "兵团", "新疆兵团": "兵团",
}
for _province in PROVINCES:
    PROVINCE_ALIASES.setdefault(_province, _province)
    PROVINCE_ALIASES.setdefault(_province + "省", _province)

CITY_GROUPS = {
    "河北": "石家庄 唐山 秦皇岛 邯郸 邢台 保定 张家口 承德 沧州 廊坊 衡水",
    "山西": "太原 大同 阳泉 长治 晋城 朔州 晋中 运城 忻州 临汾 吕梁",
    "内蒙古": "呼和浩特 包头 乌海 赤峰 通辽 鄂尔多斯 呼伦贝尔 巴彦淖尔 乌兰察布 兴安盟 锡林郭勒盟 阿拉善盟",
    "辽宁": "沈阳 大连 鞍山 抚顺 本溪 丹东 锦州 营口 阜新 辽阳 盘锦 铁岭 朝阳 葫芦岛",
    "吉林": "长春 吉林 四平 辽源 通化 白山 松原 白城 延边州",
    "黑龙江": "哈尔滨 齐齐哈尔 鸡西 鹤岗 双鸭山 大庆 伊春 佳木斯 七台河 牡丹江 黑河 绥化 大兴安岭",
    "江苏": "南京 无锡 徐州 常州 苏州 南通 连云港 淮安 盐城 扬州 镇江 泰州 宿迁",
    "浙江": "杭州 宁波 温州 嘉兴 湖州 绍兴 金华 衢州 舟山 台州 丽水",
    "安徽": "合肥 芜湖 蚌埠 淮南 马鞍山 淮北 铜陵 安庆 黄山 滁州 阜阳 宿州 六安 亳州 池州 宣城",
    "福建": "福州 厦门 莆田 三明 泉州 漳州 南平 龙岩 宁德",
    "江西": "南昌 景德镇 萍乡 九江 新余 鹰潭 赣州 吉安 宜春 抚州 上饶",
    "山东": "济南 青岛 淄博 枣庄 东营 烟台 潍坊 济宁 泰安 威海 日照 临沂 德州 聊城 滨州 菏泽",
    "河南": "郑州 开封 洛阳 平顶山 安阳 鹤壁 新乡 焦作 濮阳 许昌 漯河 三门峡 南阳 商丘 信阳 周口 驻马店 济源",
    "湖北": "武汉 黄石 十堰 宜昌 襄阳 鄂州 荆门 孝感 荆州 黄冈 咸宁 随州 恩施州",
    "湖南": "长沙 株洲 湘潭 衡阳 邵阳 岳阳 常德 张家界 益阳 郴州 永州 怀化 娄底 湘西州",
    "广东": "广州 韶关 深圳 珠海 汕头 佛山 江门 湛江 茂名 肇庆 惠州 梅州 汕尾 河源 阳江 清远 东莞 中山 潮州 揭阳 云浮",
    "广西": "南宁 柳州 桂林 梧州 北海 防城港 钦州 贵港 玉林 百色 贺州 河池 来宾 崇左",
    "海南": "海口 三亚 三沙 儋州",
    "四川": "成都 自贡 攀枝花 泸州 德阳 绵阳 广元 遂宁 内江 乐山 南充 眉山 宜宾 广安 达州 雅安 巴中 资阳 阿坝州 甘孜州 凉山州",
    "贵州": "贵阳 六盘水 遵义 安顺 毕节 铜仁 黔西南州 黔东南州 黔南州",
    "云南": "昆明 曲靖 玉溪 保山 昭通 丽江 普洱 临沧 楚雄州 红河州 文山州 西双版纳州 大理州 德宏州 怒江州 迪庆州",
    "西藏": "拉萨 日喀则 昌都 林芝 山南 那曲 阿里",
    "陕西": "西安 铜川 宝鸡 咸阳 渭南 延安 汉中 榆林 安康 商洛",
    "甘肃": "兰州 嘉峪关 金昌 白银 天水 武威 张掖 平凉 酒泉 庆阳 定西 陇南 临夏州 甘南州",
    "青海": "西宁 海东 海北州 黄南州 海南州 果洛州 玉树州 海西州",
    "宁夏": "银川 石嘴山 吴忠 固原 中卫",
    "新疆": "乌鲁木齐 克拉玛依 吐鲁番 哈密 昌吉州 博尔塔拉州 巴音郭楞州 克孜勒苏州 伊犁州 阿克苏 喀什 和田 塔城 阿勒泰 石河子 阿拉尔 图木舒克 五家渠 北屯 铁门关 双河 可克达拉 昆玉 胡杨河 新星",
}
CITY_TO_PROVINCE = {
    city: province
    for province, cities in CITY_GROUPS.items()
    for city in cities.split()
}
for _municipality in ("北京", "天津", "上海", "重庆"):
    CITY_TO_PROVINCE[_municipality] = _municipality


def load_json(path: Path) -> Any:
    """Read data only; never import code from the historical directory."""
    with path.open("r", encoding="utf-8-sig") as handle:
        return json.load(handle)


def require_list(value: Any, label: str) -> list[dict[str, Any]]:
    if not isinstance(value, list) or not all(isinstance(row, dict) for row in value):
        raise ValueError(f"{label} must be a list of JSON objects")
    return value


def is_pass_verdict(value: Any) -> bool:
    verdict = str(value or "").strip()
    return verdict in {"PASS", "YES"} or verdict.startswith("✅")


def http_status(row: dict[str, Any], kind: str) -> int | None:
    value = row.get("status") if kind == "nation" else row.get("http_status")
    try:
        return int(str(value).strip())
    except (TypeError, ValueError):
        return None


def raw_urls(row: dict[str, Any], kind: str) -> list[str]:
    if kind == "lawfirm":
        keys = ("final_url", "recruit_url")
    elif kind == "nation":
        keys = ("final", "url")
    else:
        keys = ("final_url", "url")
    values = []
    for key in keys:
        value = row.get(key)
        if isinstance(value, str) and value.strip():
            values.append(value.strip())
    return values


def normalize_url(value: str) -> str | None:
    """Keep HTTP(S), remove fragments, tracking/contact parameters and PII."""
    try:
        parts = urlsplit(value.strip())
    except (ValueError, AttributeError):
        return None
    scheme = parts.scheme.lower()
    if scheme not in {"http", "https"}:
        return None
    try:
        hostname = (parts.hostname or "").encode("idna").decode("ascii").lower()
        port = parts.port
    except (ValueError, UnicodeError):
        return None
    if not hostname or parts.username is not None or parts.password is not None:
        return None
    if port and not ((scheme == "http" and port == 80) or (scheme == "https" and port == 443)):
        hostname = f"{hostname}:{port}"
    path = re.sub(r"/{2,}", "/", parts.path or "/")
    if len(path) > 1:
        path = path.rstrip("/")
    query = []
    for key, val in parse_qsl(parts.query, keep_blank_values=True):
        lowered = key.lower()
        if lowered.startswith("utm_") or lowered in TRACKING_KEYS:
            continue
        if CONTACT_KEY_PATTERN.search(lowered) or EMAIL_PATTERN.search(val):
            continue
        # Do not carry telephone numbers in free-form URL parameters.
        if PHONE_PATTERN.search(val):
            continue
        query.append((key, val))
    return urlunsplit((scheme, hostname, path, urlencode(query, doseq=True), ""))


def conflict_key(url: str) -> str:
    """Scheme-insensitive key makes an HTTPS WAF failure veto an HTTP pass."""
    parts = urlsplit(url)
    return urlunsplit(("", parts.netloc.lower(), parts.path, parts.query, ""))


def host_matches(hostname: str, domain: str) -> bool:
    return hostname == domain or hostname.endswith("." + domain)


def is_commercial(name: str, url: str) -> bool:
    hostname = urlsplit(url).hostname or ""
    return bool(COMMERCIAL_NAME_PATTERN.search(name)) or any(
        host_matches(hostname, domain) for domain in COMMERCIAL_DOMAINS
    )


def row_text(row: dict[str, Any], keys: Iterable[str]) -> str:
    values = []
    for key in keys:
        value = row.get(key)
        if value is None:
            continue
        if isinstance(value, (list, tuple)):
            values.extend(str(item) for item in value)
        else:
            values.append(str(value))
    return " ".join(values)


def gate_signal(row: dict[str, Any]) -> bool:
    flags = row_text(row, ("flags",))
    if FLAG_GATE_PATTERN.search(flags):
        return True
    notes = row_text(row, ("note", "reason", "reasons", "robots_note"))
    # Assertions such as "无WAF" are not a gate; qualified statements such as
    # "验证码仅用于登录" still are, and intentionally remain conservative.
    notes = NEGATED_GATE_PATTERN.sub("", notes)
    if NOTE_GATE_PATTERN.search(notes):
        return True
    return bool(re.search(r"(?:copyright|版权).{0,16}(?:禁止|不得转载|未经授权|未经许可)", notes, re.I))


def robots_decision(row: dict[str, Any], kind: str) -> str:
    if kind == "nation":
        text = str(row.get("robots") or "").strip()
        if not text:
            return "unconfirmed"
        if "禁" in text:
            return "denied"
        # In nation_results, "空" means an empty robots file and r200(...) is
        # the historical fetch result.  The source's explicit "禁" marker is
        # the denial signal used by this import.
        return "allowed"

    combined = row_text(row, ("flags", "note", "reason", "reasons", "robots_note"))
    combined = NEGATED_GATE_PATTERN.sub("", combined)
    if ROBOTS_DENIED_PATTERN.search(combined):
        return "denied"
    allow = row.get("robots_allow")
    normalized = str(allow).strip().lower() if allow is not None else ""
    if allow is False or normalized in {"false", "0", "deny", "denied", "禁止", "不允许"}:
        return "denied"
    if ROBOTS_UNKNOWN_PATTERN.search(combined):
        return "unconfirmed"
    if allow is True or normalized in {"true", "1", "允许", "默认允许", "allow", "allowed"}:
        return "allowed"

    status = str(row.get("robots_status") or "").strip().lower()
    if status in {"404", "http_404", "缺失"}:
        # A historical 404/missing robots file is positive evidence that no
        # robots rule denied the target, unlike an empty/unexamined field.
        return "allowed"
    if ROBOTS_ALLOWED_PATTERN.search(combined):
        return "allowed"
    return "unconfirmed"


def content_block_reason(row: dict[str, Any], kind: str) -> str | None:
    if row.get("spa") is True or row.get("has_recruit_content") is False:
        return "empty_or_no_jobs"
    text = row_text(row, ("flags", "note", "reason", "reasons", "ssr_data"))
    if CONTENT_BLOCK_PATTERN.search(text):
        return "empty_or_no_jobs"

    if kind == "nation":
        try:
            hints = int(row.get("hints") or 0)
            dates = int(row.get("dates") or 0)
            size = int(row.get("size") or 0)
        except (TypeError, ValueError):
            return "empty_or_no_jobs"
        title_and_final = f"{row.get('title', '')} {row.get('final', '')}"
        if PARKED_OR_UNRELATED_PATTERN.search(title_and_final):
            return "empty_or_no_jobs"
        if size < 1000 or (hints < 2 and dates < 1):
            return "empty_or_no_jobs"
        # Small client-side shells can contain many job keywords in JavaScript
        # but no dated, server-rendered vacancy evidence.
        if size < 5000 and dates < 1:
            return "empty_or_no_jobs"
        if dates < 1 and re.search(r"页面跳转|系统正在跳转|请稍候", str(row.get("title", ""))):
            return "empty_or_no_jobs"
    return None


def severe_conflict_signal(row: dict[str, Any], kind: str, failed: bool) -> bool:
    """Return whether this row is serious access/unparseable evidence."""
    if gate_signal(row) or robots_decision(row, kind) == "denied":
        return True
    if content_block_reason(row, kind) == "empty_or_no_jobs" and kind != "nation":
        # Only explicit shells/ATS/empty recruitment notes count here for
        # non-nation rows; there is no keyword-count threshold to over-trigger.
        text = row_text(row, ("flags", "note", "reason", "reasons", "ssr_data"))
        if CONTENT_BLOCK_PATTERN.search(text) or row.get("spa") is True or row.get("has_recruit_content") is False:
            return True
    if failed and ROBOTS_UNKNOWN_PATTERN.search(row_text(row, ("flags", "note", "robots_note"))):
        return True
    return failed and http_status(row, kind) in SEVERE_HTTP_STATUSES


def clean_public_name(value: Any) -> str:
    text = re.sub(r"\s+", " ", str(value or "")).strip()
    text = EMAIL_PATTERN.sub("[已移除联系方式]", text)
    text = PHONE_PATTERN.sub("[已移除联系方式]", text)
    return text[:240]


def normalize_province(value: Any) -> str:
    text = re.sub(r"\s+", "", str(value or ""))
    return PROVINCE_ALIASES.get(text, text)


def normalize_city(value: Any) -> str | None:
    text = re.sub(r"\s+", "", str(value or ""))
    if not text or text in {"全国", "省直属", "自治区直属", "省直", "自治区直"}:
        return None
    if text.endswith("市") and len(text) > 2:
        text = text[:-1]
    return text


def infer_region_from_name(name: str) -> dict[str, str | None] | None:
    compact = re.sub(r"\s+", "", name)
    for city in sorted(CITY_TO_PROVINCE, key=len, reverse=True):
        if city in compact:
            return {"province": CITY_TO_PROVINCE[city], "city": city}
    for province in PROVINCES:
        if province != "兵团" and province in compact:
            return {"province": province, "city": None}
    if "兵团" in compact:
        return {"province": "兵团", "city": None}
    return None


def regions_for(row: dict[str, Any], kind: str, name: str) -> list[dict[str, str | None]]:
    if kind == "lawfirm":
        province = normalize_province(row.get("province"))
        city = normalize_city(row.get("city"))
        if province:
            return [{"province": province, "city": city}]
    if kind == "nation":
        province = normalize_province(row.get("prov")) or "全国"
        return [{"province": province, "city": None}]

    city = normalize_city(row.get("city"))
    if city:
        province = CITY_TO_PROVINCE.get(city, normalize_province(row.get("province")))
        if not province:
            inferred = infer_region_from_name(city)
            province = inferred["province"] if inferred else ""
        if province:
            return [{"province": province, "city": city}]
    inferred = infer_region_from_name(name)
    return [inferred or {"province": "全国", "city": None}]


def industries_for(row: dict[str, Any], kind: str, name: str, url: str) -> list[str]:
    if kind == "lawfirm":
        return ["法律/律所"]
    text = " ".join(
        [name, row_text(row, ("industry", "cat", "category")), url]
    )
    lowered = text.lower()
    tags = {
        industry for industry, pattern in INDUSTRY_PATTERNS
        if re.search(pattern, lowered, re.I)
    }
    name_text = f"{name} {url}".lower()
    name_tags = {
        industry for industry, pattern in INDUSTRY_PATTERNS
        if re.search(pattern, name_text, re.I)
    }
    category = row_text(row, ("cat", "category", "industry"))
    specialized_name_tags = name_tags - {"综合就业", "公务员/机关招录", "事业单位"}
    if "人事考试" in category or "人事考试" in name or "人才考评" in name:
        # A broad legacy "人事考试" bucket must not turn a clearly named
        # education/medical site into a civil-service source.  Likewise, a
        # specifically named public-institution board is not automatically a
        # civil-service board.
        if not specialized_name_tags:
            if "事业单位" in name and "人事考试" not in name:
                tags.add("事业单位")
                tags.discard("公务员/机关招录")
            else:
                tags.update({"公务员/机关招录", "事业单位"})
        elif "人事考试" not in name and "人才考评" not in name:
            tags.discard("公务员/机关招录")
            if "事业单位" not in name:
                tags.discard("事业单位")
    if "事业单位" in name:
        tags.add("事业单位")
    broad_blue_collar_tags = {"制造/工业", "央企/国企/科研/财税/物流"}
    if name_tags & broad_blue_collar_tags:
        # agent6 used one broad "蓝领/物流/制造" label for unlike sites.  When
        # the actual name is specific (for example logistics or machinery),
        # do not propagate the other members of that coarse bucket.
        tags.difference_update(broad_blue_collar_tags - name_tags)
    if re.search(r"医疗|卫生", category):
        tags.add("医疗卫生")
    if "律协" in category:
        tags.add("法律/律所")
    if not tags and re.search(r"人社|人力资源|人才|招聘|就业|求职|招考|考评|job|rc\.|hr\.", lowered, re.I):
        tags.add("综合就业")
    if not tags:
        tags.add("综合就业")
    return [tag for tag in INDUSTRY_ORDER if tag in tags]


def source_type_for(row: dict[str, Any], kind: str, name: str, url: str, industries: list[str]) -> str:
    if kind == "lawfirm":
        return "employer_official"
    hostname = (urlsplit(url).hostname or "").lower()
    text = f"{name} {row_text(row, ('cat', 'category', 'type'))}"
    if hostname.endswith(".gov.cn") or hostname == "gov.cn":
        return "government"
    if re.search(r"v2ex|ruby[ -]?china|ruby-china|segmentfault|掘金|电鸭|社区", text, re.I):
        return "community"
    if re.search(r"协会|学会|联合会|律协|交易所", text):
        return "industry_association"
    if re.search(r"中铁|铁建|中车|华能|国家电投|电网|国资委|科学院|社科院", text):
        return "employer_official"
    if re.search(r"公共招聘|公共就业|人事考试|人才考评|国家人才|军队人才|公共求职|全国事业单位", text):
        return "public_platform"
    if re.search(r"垂直|英才网|教师|医疗|卫生|银行|金融|建筑|机械|法律|律政|物流|教育", text):
        return "vertical_site"
    if any(tag not in {"综合就业", "公务员/机关招录", "事业单位"} for tag in industries):
        return "vertical_site"
    return "aggregator"


def provenance_for(filename: str, row: dict[str, Any], kind: str) -> dict[str, Any]:
    source_file = filename
    if kind == "aggregate":
        original = row.get("_src")
        if isinstance(original, str) and re.fullmatch(r"agent[1-7]\.json", original):
            source_file = original
    item: dict[str, Any] = {
        "file": source_file,
        "legacy_verified_at": LEGACY_VERIFIED_AT,
    }
    if kind != "nation":
        item["legacy_verdict"] = str(row.get("verdict") or "")
    else:
        item["legacy_signal"] = "http_200_surface_probe"
    return item


class ImportStats:
    def __init__(self) -> None:
        self.record_exclusions: collections.Counter[str] = collections.Counter()
        self.url_exclusions: dict[str, set[str]] = collections.defaultdict(set)
        self.accepted_records = 0

    def reject(self, reason: str, url: str | None) -> None:
        self.record_exclusions[reason] += 1
        if url:
            self.url_exclusions[reason].add(url)


def source_name(row: dict[str, Any], kind: str, url: str) -> str:
    if kind == "lawfirm":
        firm = clean_public_name(row.get("firm"))
        return f"{firm} - 招聘" if firm else f"{urlsplit(url).hostname} - 律所招聘"
    return clean_public_name(row.get("name")) or (urlsplit(url).hostname or "未命名来源")


def build_notes(stats: dict[str, Any]) -> str:
    candidate_count = stats["candidate_count"]
    industry_stats = stats["industries"]
    type_stats = stats["source_types"]
    region_stats = stats["regions"]
    excluded = stats["exclusions"]["unique_urls_by_primary_reason"]
    lines = [
        "# 历史招聘来源导入说明",
        "",
        "## 数据性质与使用边界",
        "",
        "- 本库整理自 **2026-12-18 历史初筛**，只是候选种子库，**不是当前已验证白名单，也不代表已经获得访问、抓取或转载许可**。所有条目均为 `verification_status: needs_recheck`。",
        "- 每次运行前都必须重新检查：目标 URL 与当前 User-Agent 的 robots.txt、JS challenge/WAF/captcha/滑块等反爬、登录墙、版权与转载条款，以及静态 HTML 是否仍可解析并含实质职位信息。历史 HTTP 200、PASS 或 ✅ 不能替代这些检查。",
        "- 仅保留 HTTP/HTTPS URL，已去除 fragment、常见追踪参数和联系方式参数；未复制 HR 邮箱、电话、联系人、原始正文或其他 PII。`provenance` 只保留历史文件名与判定信息。",
        "",
        "## 筛选与冲突处理",
        "",
        "- 剔除了 HTTP 非 200、robots 明确禁止或无法确认允许、存在反爬/验证码/版权禁止等 flags 或备注、纯 SPA 空壳及无实质职位信息的记录。备注称“验证码仅用于登录/发布”也按保守规则剔除。",
        "- 对同一规范化 URL 采用严重失败优先：bad/FAIL 中的 WAF、challenge、captcha、robots 禁止、严重 HTTP 门禁、纯 SPA/ATS 渲染等证据会否决其他历史表面通过记录；同一 URL 其他记录里的明确风险 flags/备注也按冲突处理。冲突比较不区分 HTTP/HTTPS，普通 404 等非严重失败不自动否决另一条有效路径。",
        "- 默认排除 BOSS直聘、智联招聘、前程无忧 51job、拉勾、58同城、赶集、实习僧、丁香人才、脉脉。地方或全国律所共用招聘 URL 时，只合并通过严格筛选的记录所对应地区。",
        "",
        "## 实际导入统计",
        "",
        f"- 候选库条目：**{candidate_count}**（这是候选库条目数，不是“当前可爬站数”）。",
        f"- 覆盖行业标签：**{industry_stats['count']}**；来源类型：**{type_stats['count']}**。",
        f"- 地区：**{region_stats['region_pair_count']}** 个 `{{province,city}}` 组合，涉及 **{region_stats['province_count']}** 个省级地区、**{region_stats['city_count']}** 个城市；含全国范围条目的来源 **{region_stats['nationwide_source_count']}** 个。",
        f"- 接受的历史记录在 URL 合并前为 **{stats['accepted_records_before_dedup']}** 条，合并重复/多地区记录 **{stats['deduplicated_records']}** 条。",
        "",
        "### 行业分布（按条目计，多标签重复计入）",
        "",
        "| 行业 | 候选条目数 |",
        "|---|---:|",
    ]
    for name, count in industry_stats["counts"].items():
        lines.append(f"| {name} | {count} |")
    lines.extend([
        "",
        "### 来源类型分布",
        "",
        "| 来源类型 | 候选条目数 |",
        "|---|---:|",
    ])
    for name, count in type_stats["counts"].items():
        lines.append(f"| {name} | {count} |")
    lines.extend([
        "",
        "### 省级地区覆盖（按条目计，跨地区条目重复计入）",
        "",
        "| 地区 | 候选条目数 |",
        "|---|---:|",
    ])
    for name, count in region_stats["by_province"].items():
        lines.append(f"| {name} | {count} |")
    lines.extend([
        "",
        "### 本次剔除数量（按候选 URL、首要原因）",
        "",
        "| 首要原因 | 剔除 URL 数 |",
        "|---|---:|",
    ])
    reason_labels = {
        "invalid_url": "无效或非 HTTP(S) URL",
        "commercial_platform": "统一排除的商业平台",
        "non_200": "HTTP 非 200",
        "robots_denied": "robots 明确禁止",
        "robots_unconfirmed": "robots 无法确认允许",
        "access_gate": "反爬、验证码、登录墙或版权限制",
        "empty_or_no_jobs": "SPA 空壳、停放/劫持/无关页或无职位信息",
        "severe_conflict": "严重失败或同 URL 风险证据否决",
    }
    for reason, label in reason_labels.items():
        lines.append(f"| {label} | {excluded.get(reason, 0)} |")
    lines.extend([
        "",
        "以上剔除计数按每条候选记录的首要拒绝原因统计，再对 URL 去重；不是对昨天全部失败记录的重新计数。行业与地区均允许一个条目多值，因此各分项之和可能大于候选库条目数。",
        "",
        f"导入日期：{IMPORTED_ON}。历史探测日期：{LEGACY_VERIFIED_AT}。",
        "",
    ])
    return "\n".join(lines)


def import_registry(input_root: Path) -> tuple[list[dict[str, Any]], dict[str, Any]]:
    aggregated = load_json(input_root / "aggregated.json")
    if not isinstance(aggregated, dict):
        raise ValueError("aggregated.json must contain an object with ok/bad lists")
    aggregate_ok = require_list(aggregated.get("ok"), "aggregated.ok")
    aggregate_bad = require_list(aggregated.get("bad"), "aggregated.bad")
    nation = require_list(load_json(input_root / "nation_results.json"), "nation_results.json")

    agent_rows: list[tuple[str, dict[str, Any]]] = []
    for index in range(1, 8):
        filename = f"agent{index}.json"
        for row in require_list(load_json(input_root / filename), filename):
            agent_rows.append((filename, row))

    lawfirm_rows: list[tuple[str, dict[str, Any]]] = []
    for index in range(1, 9):
        filename = f"lawfirm{index}.json"
        for row in require_list(load_json(input_root / filename), filename):
            lawfirm_rows.append((filename, row))

    # Build the veto set from both the deduplicated view and original agents.
    # This retains severe failures that an earlier aggregation may have hidden.
    severe_urls: set[str] = set()

    def add_conflict_evidence(rows: Iterable[dict[str, Any]], kind: str, failed: bool | None = None) -> None:
        for row in rows:
            is_failed = failed if failed is not None else not is_pass_verdict(row.get("verdict"))
            if not severe_conflict_signal(row, kind, is_failed):
                continue
            for raw in raw_urls(row, kind):
                url = normalize_url(raw)
                if url:
                    severe_urls.add(conflict_key(url))

    add_conflict_evidence(aggregate_bad, "aggregate", failed=True)
    add_conflict_evidence(aggregate_ok, "aggregate", failed=False)
    add_conflict_evidence((row for _, row in agent_rows), "aggregate")
    add_conflict_evidence(nation, "nation")
    add_conflict_evidence((row for _, row in lawfirm_rows), "lawfirm")

    stats = ImportStats()
    merged: dict[str, dict[str, Any]] = {}
    candidates: list[tuple[str, str, dict[str, Any]]] = []
    candidates.extend(("aggregate", "aggregated.json", row) for row in aggregate_ok)
    candidates.extend(("nation", "nation_results.json", row) for row in nation)
    candidates.extend(
        ("lawfirm", filename, row)
        for filename, row in lawfirm_rows
        if is_pass_verdict(row.get("verdict"))
    )

    for kind, filename, row in candidates:
        if kind != "nation" and not is_pass_verdict(row.get("verdict")):
            continue
        urls = [url for raw in raw_urls(row, kind) if (url := normalize_url(raw))]
        url = urls[0] if urls else None
        provisional_name = clean_public_name(row.get("firm") if kind == "lawfirm" else row.get("name"))
        if not url:
            stats.reject("invalid_url", None)
            continue
        if is_commercial(provisional_name, url):
            stats.reject("commercial_platform", url)
            continue
        if http_status(row, kind) != 200:
            stats.reject("non_200", url)
            continue
        robots = robots_decision(row, kind)
        if robots == "denied":
            stats.reject("robots_denied", url)
            continue
        if robots != "allowed":
            stats.reject("robots_unconfirmed", url)
            continue
        if gate_signal(row):
            stats.reject("access_gate", url)
            continue
        content_reason = content_block_reason(row, kind)
        if content_reason:
            stats.reject(content_reason, url)
            continue
        if any(conflict_key(item) in severe_urls for item in urls):
            stats.reject("severe_conflict", url)
            continue

        stats.accepted_records += 1
        name = source_name(row, kind, url)
        key = conflict_key(url)
        industries = industries_for(row, kind, name, url)
        source_type = source_type_for(row, kind, name, url, industries)
        regions = regions_for(row, kind, name)
        provenance = provenance_for(filename, row, kind)
        if key not in merged:
            merged[key] = {
                "id": "src-" + hashlib.sha256(key.encode("utf-8")).hexdigest()[:16],
                "name": name,
                "url": url,
                "source_type": source_type,
                "industries": set(industries),
                "regions": set(),
                "legacy_verified_at": LEGACY_VERIFIED_AT,
                "verification_status": VERIFICATION_STATUS,
                "provenance": [],
                "_employers": set(),
            }
        entry = merged[key]
        entry["industries"].update(industries)
        entry["regions"].update((item["province"], item["city"]) for item in regions)
        if kind == "lawfirm":
            entry["source_type"] = "employer_official"
            employer = clean_public_name(row.get("firm"))
            if employer:
                entry["_employers"].add(employer)
        # Prefer a more specific non-generic source type on merged records.
        if entry["source_type"] == "aggregator" and source_type != "aggregator":
            entry["source_type"] = source_type
        if provenance not in entry["provenance"]:
            entry["provenance"].append(provenance)

    sources: list[dict[str, Any]] = []
    for entry in merged.values():
        industries = [tag for tag in INDUSTRY_ORDER if tag in entry["industries"]]
        regions = [
            {"province": province, "city": city}
            for province, city in sorted(entry["regions"], key=lambda item: (item[0], item[1] or ""))
        ] or [{"province": "全国", "city": None}]
        employers = sorted(entry.pop("_employers"))
        entry["industries"] = industries
        entry["regions"] = regions
        entry["provenance"] = sorted(
            entry["provenance"],
            key=lambda item: (item["file"], item.get("legacy_verdict", ""), item.get("legacy_signal", "")),
        )
        if employers:
            # Shared national recruitment pages can name several branch firms;
            # retain public organisation names only, never contact details.
            entry["employer"] = " / ".join(employers)
        entry["source_type"] = entry["source_type"] if entry["source_type"] in SOURCE_TYPES else "aggregator"
        sources.append(entry)
    sources.sort(key=lambda item: (item["name"], item["url"], item["id"]))

    industry_counts: collections.Counter[str] = collections.Counter()
    type_counts: collections.Counter[str] = collections.Counter()
    province_counts: collections.Counter[str] = collections.Counter()
    city_counts: collections.Counter[str] = collections.Counter()
    region_pairs: set[tuple[str, str | None]] = set()
    nationwide_source_count = 0
    for source in sources:
        industry_counts.update(source["industries"])
        type_counts[source["source_type"]] += 1
        pairs = {(r["province"], r["city"]) for r in source["regions"]}
        region_pairs.update(pairs)
        if any(province == "全国" for province, _ in pairs):
            nationwide_source_count += 1
        province_counts.update({province for province, _ in pairs if province != "全国"})
        city_counts.update({city for _, city in pairs if city})

    stats_document = {
        "registry_kind": "historical_candidate_seed_registry",
        "is_current_whitelist": False,
        "legacy_verified_at": LEGACY_VERIFIED_AT,
        "imported_on": IMPORTED_ON,
        "verification_status": VERIFICATION_STATUS,
        "candidate_count": len(sources),
        "accepted_records_before_dedup": stats.accepted_records,
        "deduplicated_records": stats.accepted_records - len(sources),
        "industries": {
            "count": len(industry_counts),
            "counts": {name: industry_counts[name] for name in INDUSTRY_ORDER if industry_counts[name]},
        },
        "source_types": {
            "count": len(type_counts),
            "counts": dict(sorted(type_counts.items())),
        },
        "regions": {
            "region_pair_count": len(region_pairs),
            "province_count": len(province_counts),
            "city_count": len(city_counts),
            "nationwide_source_count": nationwide_source_count,
            "by_province": dict(sorted(province_counts.items())),
            "by_city": dict(sorted(city_counts.items())),
        },
        "inputs": {
            "aggregated_ok_records": len(aggregate_ok),
            "aggregated_bad_records": len(aggregate_bad),
            "agent_records": len(agent_rows),
            "nation_records": len(nation),
            "lawfirm_records": len(lawfirm_rows),
            "lawfirm_surface_pass_records": sum(is_pass_verdict(row.get("verdict")) for _, row in lawfirm_rows),
            "candidate_records_evaluated": len(candidates),
        },
        "exclusions": {
            "records_by_primary_reason": dict(sorted(stats.record_exclusions.items())),
            "unique_urls_by_primary_reason": {
                reason: len(urls) for reason, urls in sorted(stats.url_exclusions.items())
            },
            "commercial_platform_policy": [
                "BOSS直聘", "智联招聘", "前程无忧51job", "拉勾", "58同城",
                "赶集", "实习僧", "丁香人才", "脉脉",
            ],
        },
        "notes": "Counts describe historical candidate seeds only; every source requires fresh compliance and parse checks.",
    }
    return sources, stats_document


def write_json(path: Path, value: Any) -> None:
    serialized = json.dumps(value, ensure_ascii=False, indent=2) + "\n"
    json.loads(serialized)  # Validate before replacing the destination.
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(serialized, encoding="utf-8")


def parse_args(argv: list[str] | None = None) -> argparse.Namespace:
    skill_root = Path(__file__).resolve().parent.parent
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input-root", type=Path, default=Path("/tmp/jobprobe"), help="Directory containing the historical JSON files")
    parser.add_argument("--registry-output", type=Path, default=skill_root / "references" / "source_registry.json")
    parser.add_argument("--stats-output", type=Path, default=skill_root / "references" / "registry_stats.json")
    parser.add_argument("--notes-output", type=Path, default=skill_root / "references" / "legacy-source-notes.md")
    return parser.parse_args(argv)


def main(argv: list[str] | None = None) -> int:
    args = parse_args(argv)
    sources, stats = import_registry(args.input_root)
    notes = build_notes(stats)
    write_json(args.registry_output, sources)
    write_json(args.stats_output, stats)
    args.notes_output.parent.mkdir(parents=True, exist_ok=True)
    args.notes_output.write_text(notes, encoding="utf-8")
    print(json.dumps({
        "candidate_count": len(sources),
        "industry_count": stats["industries"]["count"],
        "region_pair_count": stats["regions"]["region_pair_count"],
        "province_count": stats["regions"]["province_count"],
        "city_count": stats["regions"]["city_count"],
        "severe_conflict_exclusions": stats["exclusions"]["unique_urls_by_primary_reason"].get("severe_conflict", 0),
        "commercial_exclusions": stats["exclusions"]["unique_urls_by_primary_reason"].get("commercial_platform", 0),
    }, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except (OSError, ValueError, json.JSONDecodeError) as exc:
        print(f"import failed: {exc}", file=sys.stderr)
        raise SystemExit(1)
