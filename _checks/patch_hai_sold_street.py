#!/usr/bin/env python3
"""HAI sold search by street (2026-11-30): "sold houses on Palsen St, Ottawa, past 12 months" returned 0 for every street.

Why: HAI's search_sold_listings only took propertyType / area / beds / baths. A street went into `area`, which geocodes
as a route, falls back to a citywide page and then keeps only rows whose city or MLS area name contains the word, so a
street never matched (Narges, 2026-11-30; the OIH D1 sold cache holds 24 closed sales within 600 m of Palsen in 18
months, e.g. X13735610 closed 2026-09-02 $850,000, X13785162 closed 2026-09-15 $945,000).

Fix (server only, HAI chat):
  schema       optional street, numberFrom / numberTo (house-number range) and months (lookback, default 12, max 24)
  helpers      street parsing / normalising, the post-filter and the result note (top level, before the tool)
  ask          the dispatcher reads the model's input once into haiSoldAsk (never throws)
  scope        inside the try, the capped fetch line (VOW-CONTRACT-DATE hai-sold-cap, unchanged) reads the street-ready
               copy: street -> addressQuery (the feed's q=, unit stripped, suffix spelled out as the feed writes it),
               no area / near (so no city / MLS-area word filter), sort newest
  post-filter  months window on the sale date, street name (suffix spelling, case, trailing direction tolerant) and
               house-number range, newest close first; runs before the cap's closePrice filter and 100 slice. Only
               with a street, or when the model passes months itself: an area search without months is untouched
               (same input, same list, same order, same tool result as before this patch; Rome 2026-11-30)
  result       the tool result says which street and window were searched, and on 0 sales how to answer
  prompt       one line after the "Sold (closed) prices" paragraph of SYSTEM_PROMPT (the line is its own marker: no
               comment can sit inside the prompt template)
Unchanged: the VOW gate branch (signed in -> email confirmed -> password fresh, VOW-HYGIENE hai-sold); the street path
is the same else-branch and the same fetch line, so vowCap (<= 3 feed calls), the closePrice != null filter and
VOW_SOLD_MAX_RESULTS all still apply. Needs VOW-CONTRACT-DATE (hai-sold-cap) and VOW-HYGIENE (hai-sold) in the file.

Every hunk is an insert except "result" (a one-line substitution kept here), so --remove gives back the input bytes.

Usage:
  python3 _checks/patch_hai_sold_street.py <in/worker.js> [<out/worker.js>]            apply (idempotent; out defaults to in)
  python3 _checks/patch_hai_sold_street.py <in/worker.js> [<out/worker.js>] --remove   take it back out (original bytes)
  python3 _checks/patch_hai_sold_street.py <in/worker.js> --check                      exit 0 applied, 1 absent, 2 partial
"""
import json
import sys

TAG = "HAI-SOLD-STREET"
NEEDS = ["// VOW-CONTRACT-DATE:BEGIN hai-sold-cap\n", "// VOW-CONTRACT-DATE:END hai-sold-cap\n", "// VOW-HYGIENE:BEGIN hai-sold\n", "\nfunction vowListingClass(l) {\n"]


def js(s):
    # A JS string literal that needs no backslash: single quotes when the text holds double quotes.
    out = "'" + s + "'" if '"' in s and "'" not in s else json.dumps(s, ensure_ascii=False)
    assert "\\" not in out and "`" not in out and "${" not in out, "string needs an escape: " + s
    return out


SCHEMA = (
    "      street: { type: \"string\", description: " + js(
        "One street name, when the visitor asks what sold on a particular street, e.g. \"Palsen Street\" or \"Palsen St\" "
        "(either spelling works). Street name only: no unit or apartment number, no city. When you use street, leave area "
        "empty; area is for neighbourhoods.") + " },\n"
    "      numberFrom: { type: \"integer\", description: " + js(
        "Lowest house number on that street to include. Only with street, and only if the visitor gave a number or range; "
        "for one house give the same number in numberFrom and numberTo.") + " },\n"
    "      numberTo: { type: \"integer\", description: " + js(
        "Highest house number on that street to include. Only with street, and only if the visitor gave a number or range.") + " },\n"
    "      months: { type: \"integer\", description: " + js(
        "How many months back to look, by sale date; at most 24. A street search looks back 12 months unless you pass "
        "months; an area search has no time limit unless you pass months.") + " },\n"
)

SUFFIXES = {
    "st": "Street", "str": "Street", "street": "Street", "ave": "Avenue", "av": "Avenue", "avenue": "Avenue",
    "rd": "Road", "road": "Road", "dr": "Drive", "drive": "Drive", "cres": "Crescent", "cr": "Crescent",
    "crescent": "Crescent", "crt": "Court", "ct": "Court", "court": "Court", "blvd": "Boulevard", "boul": "Boulevard",
    "boulevard": "Boulevard", "pl": "Place", "place": "Place", "ln": "Lane", "lane": "Lane", "way": "Way",
    "ter": "Terrace", "terr": "Terrace", "terrace": "Terrace", "pvt": "Private", "private": "Private",
    "cir": "Circle", "circ": "Circle", "circle": "Circle", "pkwy": "Parkway", "parkway": "Parkway",
    "hwy": "Highway", "highway": "Highway", "sq": "Square", "square": "Square", "row": "Row", "walk": "Walk",
    "rdg": "Ridge", "ridge": "Ridge", "hts": "Heights", "heights": "Heights", "grv": "Grove", "grove": "Grove",
    "mews": "Mews", "gate": "Gate", "trl": "Trail", "trail": "Trail", "lndg": "Landing", "landing": "Landing",
    "gdns": "Gardens", "gardens": "Gardens", "cv": "Cove", "cove": "Cove", "pt": "Point", "point": "Point",
}
DIRECTIONS = {
    "n": "N", "north": "N", "s": "S", "south": "S", "e": "E", "east": "E", "w": "W", "west": "W",
    "ne": "NE", "northeast": "NE", "nw": "NW", "northwest": "NW", "se": "SE", "southeast": "SE", "sw": "SW", "southwest": "SW",
}

HELPERS = r"""// HAI sold search by street (2026-11-30, _checks/patch_hai_sold_street.py). A street asked about in HAI ("sold on
// Palsen St") went into area, which only matches a listing's city or MLS area name, so every street returned 0. A
// street now goes to the feed's q= address search, unit stripped (stripUnitFromStreetPart: never "unit 5" in q=) and
// its suffix spelled out the way the feed writes addresses ("91 Palsen Street", "570 Laurier Avenue W #2301"), and the
// answer is post-filtered on each listing's own street name, tolerant of "St" / "Street", case and a trailing
// direction. The VOW gate, the 3-call cap, the closePrice filter and VOW_SOLD_MAX_RESULTS are the dispatcher's, as before.
const HAI_SOLD_STREET_SUFFIXES = """ + json.dumps(SUFFIXES, separators=(", ", ": ")) + r""";
const HAI_SOLD_STREET_DIRECTIONS = """ + json.dumps(DIRECTIONS, separators=(", ", ": ")) + r""";
const HAI_SOLD_MONTHS_DEFAULT = 12;
const HAI_SOLD_MONTHS_MAX = 24;
// "Palsen St", "91 Palsen Street #5", "unit 5 - 91 palsen st., Ottawa", "183-185 Belmont Ave", "S Scrivens Dr S"
// -> { number, numberEnd, name, key, suffix, dir }, or null when no street name is left (only a number or a unit).
// Units come out here, token by token, and only when a unit word is followed by a unit value ("unit 5", "Apt B",
// "#5", "suite3"), so names such as "Unity Place" or "Aptos Street" stay whole (QA F3; the shared
// stripUnitFromStreetPart regex would cut them, so it is not used on a street name).
const HAI_SOLD_UNIT_WORDS = ["unit", "apt", "apartment", "suite", "ste", "ph"];
const HAI_SOLD_NOT_STREETS = ["ottawa", "gatineau", "ontario", "on", "quebec", "qc", "canada"];
function haiSoldParseStreet(text) {
  const isUnitWord = (t) => HAI_SOLD_UNIT_WORDS.indexOf(t.toLowerCase()) !== -1;
  const isUnitValue = (t) => /^[0-9]/.test(t) || /^[a-z]$/i.test(t) || /^[a-z][0-9]/i.test(t);
  const unitless = (part) => {
    const words = part.split(".").join(" ").split(/\s+/).filter(Boolean);
    const kept = [];
    for (let i = 0; i < words.length; i++) {
      const t = words[i];
      if (t.charAt(0) === "#") continue;
      if (isUnitWord(t) && i + 1 < words.length && isUnitValue(words[i + 1].split("#").join(""))) { i++; continue; }
      if (/^(unit|apt|suite|ste|ph)[0-9]/i.test(t)) continue;
      kept.push(t);
    }
    return kept;
  };
  const named = (ts) => ts.some((t) => /[a-z]/i.test(t) && !isUnitWord(t) && !/^[0-9]+[a-z]?(-[0-9]+[a-z]?)?$/i.test(t));
  let tokens = String(text == null ? "" : text).split(",").map(unitless).find(named) || [];
  // "5 - 91 Palsen" (unit, spaced dash, house number) -> drop the unit
  if (tokens.length >= 3 && /^[0-9]+[a-z]?$/i.test(tokens[0]) && tokens[1] === "-") tokens = tokens.slice(2);
  if (tokens[0] === "-") tokens = tokens.slice(1);
  let number = null;
  let numberEnd = null;
  const range = tokens.length ? /^([0-9]+)[a-z]?-([0-9]+)[a-z]?$/i.exec(tokens[0]) : null;
  if (range) {
    // "183-185 Belmont" (QA F4) is a range of house numbers; "5-91 Palsen" (Canada Post unit-number) is unit 5 at 91.
    const x = parseInt(range[1], 10);
    const y = parseInt(range[2], 10);
    if (y > x && y - x <= 20) { number = x; numberEnd = y; } else { number = y; }
    tokens = tokens.slice(1);
  } else if (tokens.length && /^[0-9]+[a-z]?$/i.test(tokens[0])) {
    number = parseInt(tokens[0], 10);
    tokens = tokens.slice(1);
  }
  // A leading direction letter ("S Scrivens Drive S", QA F4) is dropped; a spelled-out word ("North River") stays.
  if (tokens.length > 1 && /^(n|s|e|w|ne|nw|se|sw)$/i.test(tokens[0])) tokens = tokens.slice(1);
  let dir = null;
  if (tokens.length > 1 && HAI_SOLD_STREET_DIRECTIONS[tokens[tokens.length - 1].toLowerCase()]) dir = HAI_SOLD_STREET_DIRECTIONS[tokens.pop().toLowerCase()];
  let suffix = null;
  if (tokens.length > 1 && HAI_SOLD_STREET_SUFFIXES[tokens[tokens.length - 1].toLowerCase()]) suffix = HAI_SOLD_STREET_SUFFIXES[tokens.pop().toLowerCase()];
  // "Suite Road" is a street (a suffix follows); "unit" alone, or a city or province on its own, is not.
  if (!(suffix ? tokens.some((t) => /[a-z]/i.test(t)) : named(tokens))) return null;
  if (!suffix && HAI_SOLD_NOT_STREETS.indexOf(tokens.join(" ").toLowerCase()) !== -1) return null;
  let name = tokens.join(" ").slice(0, 60);
  // All lower case as typed ("palsen st"): capitalise each word, the way the feed mostly writes names.
  if (name === name.toLowerCase()) name = name.split(" ").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
  const key = name.toLowerCase().replace(/[^a-z0-9]/g, "");
  if (!/[a-z]/.test(key)) return null;
  return { number, numberEnd, name, key, suffix, dir };
}
function haiSoldInt(v) {
  const n = parseInt(v, 10);
  return Number.isFinite(n) && n >= 0 ? n : null;
}
function haiSoldDate(l) {
  const raw = l && (l.closeDate || l.contractDate);
  if (!raw) return null;
  const t = new Date(raw).getTime();
  return Number.isNaN(t) ? null : t;
}
// An area that names a neighbourhood (not empty, not citywide).
function haiSoldSpecificArea(area) {
  const a = typeof area === "string" ? area.trim().toLowerCase() : "";
  return !!a && a !== "ottawa" && a !== "anywhere";
}
// The model's search_sold_listings input -> what the capped fetch reads. Never throws: anything odd keeps the input.
//   street      parsed street (the street path); null otherwise
//   invalidStreet  a street was asked for but holds no street name ("123", "#5", "unit 5") and no neighbourhood was
//               given either: no feed call, the result asks for the street name (QA F2). With a neighbourhood the
//               street is ignored and the area search runs as before.
//   monthsGiven the model passed months itself. With no street and no months, nothing below changes the answer.
//   health      the street path's feed-failure counter (see the feed-health hunk); fetched: the capped fetch returned
function haiSoldStreetAsk(input) {
  const raw = input && typeof input === "object" ? input : {};
  const base = () => ({ months: HAI_SOLD_MONTHS_DEFAULT, monthsGiven: false, street: null, invalidStreet: false, numberFrom: null, numberTo: null, q: null, health: null, fetched: false, input: raw });
  const ask = base();
  try {
    const m = haiSoldInt(raw.months);
    if (m) { ask.months = Math.min(HAI_SOLD_MONTHS_MAX, m); ask.monthsGiven = true; }
    const given = raw.street;
    if (given == null || (typeof given === "string" && !given.trim())) return ask;
    const street = typeof given === "string" || typeof given === "number" ? haiSoldParseStreet(String(given)) : null;
    if (!street) {
      if (!haiSoldSpecificArea(raw.area)) ask.invalidStreet = true;
      return ask;
    }
    let from = haiSoldInt(raw.numberFrom);
    let to = haiSoldInt(raw.numberTo);
    if (from == null && to == null && street.number != null) { from = street.number; to = street.numberEnd != null ? street.numberEnd : street.number; }
    if (from != null && to != null && from > to) { const t = from; from = to; to = t; }
    ask.street = street;
    ask.numberFrom = from;
    ask.numberTo = to;
    ask.q = street.name + (street.suffix ? " " + street.suffix : "");
    ask.health = { failed: 0 };
    // Only the schema's own filters go along; no area / near, so the city / MLS-area word filter never runs.
    const next = { addressQuery: ask.q, sortBy: "newest", feedHealth: ask.health };
    for (const k of ["propertyType", "beds", "baths"]) if (raw[k] != null && raw[k] !== "") next[k] = raw[k];
    ask.input = next;
  } catch (err) {
    return base();
  }
  return ask;
}
function haiSoldOnStreet(l, ask) {
  const p = haiSoldParseStreet(l && l.address);
  const w = ask.street;
  if (!p || p.key !== w.key) return false;
  if (w.suffix && p.suffix && p.suffix !== w.suffix) return false;
  if (w.dir && p.dir && p.dir !== w.dir) return false;
  if (ask.numberFrom != null || ask.numberTo != null) {
    if (p.number == null) return false;
    const hi = p.numberEnd != null ? p.numberEnd : p.number;
    if (ask.numberFrom != null && hi < ask.numberFrom) return false;
    if (ask.numberTo != null && p.number > ask.numberTo) return false;
  }
  return true;
}
// Sales inside the months window (by close date, else contract date), on the asked street, newest close first.
// An area search with no months comes back exactly as the feed gave it (same list, same order), as before this patch.
function haiSoldStreetFilter(list, ask) {
  const a = ask || haiSoldStreetAsk({});
  if (!a.street && !a.monthsGiven) return list;
  const since = new Date();
  since.setUTCMonth(since.getUTCMonth() - a.months);
  const cutoff = since.getTime();
  const out = (Array.isArray(list) ? list : []).filter((l) => {
    const t = haiSoldDate(l);
    if (t == null || t < cutoff) return false;
    return a.street ? haiSoldOnStreet(l, a) : true;
  });
  out.sort((x, y) => haiSoldDate(y) - haiSoldDate(x));
  return out;
}
const HAI_SOLD_NO_STREET_NOTE = "No street name could be read from that request (it held only a number or a unit), so nothing was searched. Ask the visitor which street they mean, by name (for example Palsen Street), or which neighbourhood. Do not show, guess or estimate any price.";
// Extra fields on the tool result, so the model knows what was searched and how to answer a 0 or an outage.
function haiSoldStreetNote(ask, count) {
  const a = ask || haiSoldStreetAsk({});
  if (a.invalidStreet) return { street: null, note: HAI_SOLD_NO_STREET_NOTE };
  if (!a.street && !a.monthsGiven) return {};
  const out = { months: a.months };
  if (!a.street) return out;
  out.street = a.q + (a.street.dir ? " " + a.street.dir : "");
  if (a.numberFrom != null || a.numberTo != null) out.houseNumbers = a.numberFrom === a.numberTo ? String(a.numberFrom) : (a.numberFrom != null ? a.numberFrom : "") + "-" + (a.numberTo != null ? a.numberTo : "");
  // QA F1: a feed that threw, or a pass that gave up, is an outage, never "no sales".
  const failed = !a.fetched || !!(a.health && a.health.failed > 0);
  if (failed && !count) {
    out.unavailable = true;
    out.note = "Sold data is temporarily unavailable: the MLS feed did not answer, so nothing is known about sales on " + out.street + " right now. Tell the visitor sold data is temporarily unavailable and to try again shortly. Do not say there were no sales, and never guess or estimate a price.";
  } else if (failed) {
    out.incomplete = true;
    out.note = "Part of the MLS feed did not answer, so this list of sales on " + out.street + " may be incomplete; say so briefly. Never guess or estimate a price.";
  } else if (!count) {
    out.note = "No closed sales were found on " + out.street + (out.houseNumbers ? " (numbers " + out.houseNumbers + ")" : "") + " in the past " + a.months + " months in the MLS feed. Say exactly that, offer to check sales in the surrounding neighbourhood instead (search_sold_listings with area), and never guess or estimate a price.";
  }
  return out;
}
"""

PROMPT_ANCHOR = "Sold (closed) prices: you also have a search_sold_listings tool for when a visitor specifically asks about recently SOLD prices"
PROMPT_LINE = ("Sold prices on one street: when the visitor asks what sold on a particular street (for example \"sold houses on "
               "Palsen St in the past 12 months\"), put the street name in search_sold_listings' street field (no unit number; a "
               "house-number range goes in numberFrom and numberTo) and the lookback in months (12 unless they say otherwise, 24 at "
               "most), and leave area empty, since area is for neighbourhoods. If it comes back with no sales, say no sold homes were "
               "found on that street in that window and offer to check the surrounding neighbourhood instead; never guess or "
               "estimate a price.")
assert "\\" not in PROMPT_LINE and "`" not in PROMPT_LINE and "${" not in PROMPT_LINE

# (name, kind, anchor, content). kind: before = whole line(s) above the anchor line; after = below the anchor line;
# after_in = below the first line starting with anchor[1] after the line starting with anchor[0].
INSERTS = [
    ("helpers", "before", "// VOW sold-data tool (2026-08-17) — only usable for a signed-in visitor", HELPERS),
    ("schema", "after_in", ("const SEARCH_SOLD_LISTINGS_TOOL = {", "      baths: {"), SCHEMA),
    ("ask", "after", "              let soldListings = [];",
     "              // The model's input, read once: a street goes to the feed's q= (see haiSoldStreetAsk); months, street and\n"
     "              // house numbers are applied by the post-filter below. Same gate branch, same capped fetch line.\n"
     "              const haiSoldAsk = haiSoldStreetAsk(block.input);\n"
     "              const haiSoldBlock = block;\n"),
    # Inside the try, the unchanged capped fetch line reads block.input: here that is the street-ready copy (the
    # tool block's other fields, id included, are kept). A street with no street name in it stops here: the catch
    # below leaves 0 listings and the result asks for the street name; the feed is never called (QA F2).
    ("scope", "before", "                // VOW-CONTRACT-DATE:BEGIN hai-sold-cap",
     "                const block = Object.assign({}, haiSoldBlock, { input: haiSoldAsk.input });\n"
     "                if (haiSoldAsk.invalidStreet) throw new Error(\"HAI sold search: no street name in the request\");\n"),
    ("post-filter", "after", "                // VOW-CONTRACT-DATE:END hai-sold-cap",
     "                haiSoldAsk.fetched = true;\n"
     "                soldListings = haiSoldStreetFilter(soldListings, haiSoldAsk);\n"
     "                // Compliance hardening (QA F8): closed records only, whatever the feed sends back, on every HAI sold\n"
     "                // search (street or area): a Pending / Conditional / Expired / Withdrawn record never reaches the visitor.\n"
     "                soldListings = soldListings.filter((l) => vowListingClass(l) === \"closed\");\n"),
    # QA F1: the street path counts feed pages that gave up (a 2-pass search returns [] on failure, it does not throw),
    # so an outage is reported as an outage. Only the street path sets criteria.feedHealth.
    ("feed-health", "before", "    if (firstPage) throw new Error(`SimplyRETS ${lastStatus || \"unreachable\"}`);",
     "    if (criteria.feedHealth) criteria.feedHealth.failed++;\n"),
]
# (name, line, old, new): one-line substitutions, wrapped in markers.
SUBSTS = [
    ("result",
     "                content: JSON.stringify({ authenticated: true, matchCount: soldListings.length, shown }),",
     "JSON.stringify({ authenticated: true, matchCount: soldListings.length, shown })",
     "JSON.stringify(Object.assign({ authenticated: true, matchCount: soldListings.length, shown }, haiSoldStreetNote(haiSoldAsk, soldListings.length)))"),
]


def indent_of(line):
    return line[: len(line) - len(line.lstrip())]


def markers(name, indent):
    return f"{indent}// {TAG}:BEGIN {name}\n", f"{indent}// {TAG}:END {name}\n"


def find_block(s, name):
    b = s.find(f"// {TAG}:BEGIN {name}\n")
    if b == -1:
        return None
    assert s.find(f"// {TAG}:BEGIN {name}\n", b + 1) == -1, f"{name}: BEGIN marker found twice"
    e = s.find(f"// {TAG}:END {name}\n", b)
    assert e != -1, f"{name}: BEGIN without END"
    return s.rfind("\n", 0, b) + 1, e + len(f"// {TAG}:END {name}\n")


def remove(s):
    n = s.count(PROMPT_LINE)
    assert n <= 1, f"prompt line found {n} times"
    assert not n or s.count("\n" + PROMPT_LINE + "\n") == 1, "prompt line is not on a line of its own"
    if n:
        s = s.replace("\n" + PROMPT_LINE + "\n", "\n", 1)
    for name, _, _, _ in INSERTS:
        loc = find_block(s, name)
        if loc:
            s = s[: loc[0]] + s[loc[1]:]
    for name, line, old, new in SUBSTS:
        loc = find_block(s, name)
        if loc:
            body = s[s.find("\n", loc[0]) + 1: s.rfind("\n", loc[0], loc[1] - 1) + 1]
            assert body.count(new) == 1, f"{name}: changed line not found inside its markers"
            s = s[: loc[0]] + body.replace(new, old, 1) + s[loc[1]:]
    return s


def line_index(lines, pred, what):
    hits = [i for i, l in enumerate(lines) if pred(l)]
    assert len(hits) == 1, f"{what}: anchor found {len(hits)} times (expected 1)"
    return hits[0]


def apply(s):
    for need in NEEDS:
        assert s.count(need) == 1, f"prerequisite missing or duplicated: {need.strip()}"
    s = remove(s)
    for name, kind, anchor, content in INSERTS:
        lines = s.split("\n")
        if kind == "after_in":
            start = line_index(lines, lambda l: l.startswith(anchor[0]), name + " scope")
            end = next((j for j in range(start + 1, len(lines)) if lines[j] == "};"), None)
            assert end is not None, f"{name}: scope end not found"
            inside = [j for j in range(start + 1, end) if lines[j].startswith(anchor[1])]
            assert len(inside) == 1, f"{name}: anchor found {len(inside)} times inside its scope (expected 1)"
            i = inside[0]
        else:
            i = line_index(lines, lambda l: l.startswith(anchor), name)
        b, e = markers(name, indent_of(lines[i]))
        block = (b + content + e).rstrip("\n")
        if kind == "before":
            lines[i] = block + "\n" + lines[i]
        else:
            lines[i] = lines[i] + "\n" + block
        s = "\n".join(lines)
    for name, line, old, new in SUBSTS:
        lines = s.split("\n")
        i = line_index(lines, lambda l: l == line, name)
        assert lines[i].count(old) == 1, f"{name}: text to change found {lines[i].count(old)} times on its line"
        b, e = markers(name, indent_of(lines[i]))
        lines[i] = b + lines[i].replace(old, new, 1) + "\n" + e.rstrip("\n")
        s = "\n".join(lines)
    lines = s.split("\n")
    i = line_index(lines, lambda l: l.startswith(PROMPT_ANCHOR), "prompt")
    p = s.find("const SYSTEM_PROMPT = `")
    assert p != -1 and p < s.find(lines[i]) < s.find("`;", p), "prompt: anchor is not inside SYSTEM_PROMPT"
    lines[i] = lines[i] + "\n" + PROMPT_LINE
    return "\n".join(lines)


def status(s):
    # A broken file (BEGIN without END, a doubled BEGIN, a doubled prompt line) is "partial", never a traceback.
    try:
        found = [find_block(s, n) is not None for n, _, _, _ in INSERTS + SUBSTS]
    except AssertionError:
        return "partial"
    n = s.count(PROMPT_LINE)
    if n > 1 or (n == 1 and s.count("\n" + PROMPT_LINE + "\n") != 1):
        return "partial"
    found.append(n == 1)
    return "applied" if all(found) else ("absent" if not any(found) else "partial")


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    flags = [a for a in sys.argv[1:] if a.startswith("--")]
    if len(args) not in (1, 2) or ("--check" in flags and len(args) != 1):
        print(__doc__)
        sys.exit(64)
    src, dst = args[0], args[-1]
    s = open(src, encoding="utf-8").read()
    if "--check" in flags:
        st = status(s)
        print(f"{TAG} {st}: {src}")
        sys.exit({"applied": 0, "absent": 1, "partial": 2}[st])
    try:
        out = remove(s) if "--remove" in flags else apply(s)
    except AssertionError as err:
        print(f"{TAG} refused, nothing written: {err}")
        sys.exit(1)
    verb = "remove" if "--remove" in flags else "apply"
    if out == s and dst == src:
        print(f"{TAG} {verb}: no change ({status(s)}): {src}")
        return
    open(dst, "w", encoding="utf-8").write(out)
    print(f"{TAG} {verb}: {src} -> {dst} ({status(out)}{', unchanged' if out == s else ''})")


if __name__ == "__main__":
    main()
