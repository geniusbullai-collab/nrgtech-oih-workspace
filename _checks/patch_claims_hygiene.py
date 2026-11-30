#!/usr/bin/env python3
"""Claims hygiene (2026-11-24): the approved rows of _team/reports/2026-11-24-oih-claims-hygiene.md, one patch.

NOT applied to worker.js (worker.js is frozen). Apply only when Rome says so, with --strict once HYGIENE_FACTS
is filled in from Narges's answers (Q3 years, Q5 P.Eng.).

Usage (the path is required on purpose, so worker.js is never patched by accident):
  python3 _checks/patch_claims_hygiene.py <worker.js>                  apply (idempotent: re-running = same file)
  python3 _checks/patch_claims_hygiene.py <worker.js> --strict         apply, but refuse while any __CONFIRM__ remains
  python3 _checks/patch_claims_hygiene.py <worker.js> --skip=3,36h     apply with these rows turned off (adds to SKIP_ROWS)
  python3 _checks/patch_claims_hygiene.py <worker.js> --remove         restore every touched line byte for byte
  python3 _checks/patch_claims_hygiene.py <worker.js> --check          per-row status; exit 0 applied, 1 absent, 2 partial

How it works. The table's fragments sit in the middle of lines, often inside JS string literals, so a marker comment
around them would break the string or show on the page. Each change is therefore made at line level: every touched
line of the ca62d93 worker.js is kept here verbatim; the patch finds that line (or its patched form, by matching the
unchanged parts around each fragment) and writes the original with the enabled rows' replacements. Re-running with
other facts or another skip list rewrites the same lines; --remove writes the originals back. One small top-level
block between "HYGIENE:BEGIN facts" / "HYGIENE:END facts" markers (above escapeHtml) records the facts and the row table
for _checks/smoke_hygiene.cjs and its deploy gate.

Not touched here (see --check): rows 22 and 23 (/narges meta and bio paragraph 1) moved to patch_vis_ab.py, which owns
those lines and shares yearsInvesting / licensedSince / pEngLicensed with this patch; rows 37-39 are "keep", rows 40-41
are out of scope. No anchor is shared with the blog, B5, B6,
mail-sync or vis patches.
"""
import json
import re
import sys

TAG = "HYGIENE"

# Narges's answers (Q3 years, Q5 P.Eng.). A value starting "__CONFIRM__" is a placeholder: the example after the
# prefix is used on copies so the preview shows the wording, --strict refuses, and smoke fails on the real worker.js.
# Years: a fixed whole number (or "over N" only if true); "" = use the row's no-number fallback.
HYGIENE_OWN_FACTS = {
    "yearsInOttawa": "23",  # years living in Ottawa (rows 26, 27); final-facts.md 2026-11-25
    "yearsInNepean": "23",  # years as a Nepean resident: Nepean throughout her 23 years (row 24); final-facts.md
}
# Shared with the visibility add-on (its rows 22/23 use them too): ONE value, kept in VIS_FACTS in
# _checks/patch_vis_ab.py and read from there at run time, so both patches always agree. Fill them there.
#   yearsInvesting (rows 2, 17, 19, 21), licensedSince (row 26; empty = row 26 left as is),
#   pEngLicensed ("yes" keeps P.Eng. on /buyers, row 8; "no" removes it), officeHours (rows 45-47).
SHARED_FROM_VIS = ("yearsInvesting", "licensedSince", "pEngLicensed", "officeHours")


def read_vis_facts():
    import os
    path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "patch_vis_ab.py")
    txt = open(path, encoding="utf-8").read()
    out = {}
    for k in SHARED_FROM_VIS:
        m = re.search(r'^\s*' + k + r': "([^"]*)",', txt, re.M)
        assert m, f"{k} not found in VIS_FACTS of {path}"
        out[k] = m.group(1)
    return out


HYGIENE_FACTS = dict(HYGIENE_OWN_FACTS, **read_vis_facts())

# Rows Roozbeh rejects after the preview, e.g. {"3", "36h"}.
# 49g: Roozbeh kept the Gatineau wording on 2026-11-20 (Rome, 2026-11-25), so the /buyers Gatineau line stays.
SKIP_ROWS = {"49g"}

DATA = json.loads(r'''{
 "units": [
  {
   "line": "    teaser: \"From first showing to closing day, get a clear, personalized roadmap and expert representation at every step.\",",
   "k": 0,
   "n": 1,
   "baseLine": 154,
   "rows": [
    {
     "id": "42",
     "route": "/services",
     "label": "Services, Residential Buy & Sell teaser",
     "subs": [
      {
       "old": "a clear, personalized roadmap and expert representation at every step.",
       "new": "a clear, personalized roadmap and someone representing you at every step."
      }
     ]
    }
   ]
  },
  {
   "line": "<p>We work alongside a network of trusted mortgage professionals to help find the right fit for your situation, whether you're a first-time buyer or refinancing.</p>`,",
   "k": 0,
   "n": 1,
   "baseLine": 197,
   "rows": [
    {
     "id": "43",
     "route": "/services",
     "label": "Services, Mortgage Consultation details (optional, third-party trusted)",
     "subs": [
      {
       "old": "We work alongside a network of trusted mortgage professionals",
       "new": "We work alongside a network of mortgage professionals"
      }
     ]
    }
   ]
  },
  {
   "line": "${ogTags({ title: `Search Listings — ${SITE_NAME}`, description: \"Search Ottawa-area homes by price, location, beds, and baths — powered by Narges Shahsavarani's local expertise.\", path: \"/search\" })}",
   "k": 0,
   "n": 1,
   "baseLine": 20521,
   "rows": [
    {
     "id": "5",
     "route": "/search",
     "label": "Search, meta description",
     "subs": [
      {
       "old": "Search Ottawa-area homes by price, location, beds, and baths — powered by Narges Shahsavarani's local expertise.",
       "new": "Search Ottawa-area homes by price, location, beds and baths, with local knowledge from Narges Shahsavarani, REALTOR®, Royal LePage Team Realty, Brokerage.",
       "legacy": [
        "Search Ottawa-area homes by price, location, beds and baths, with local knowledge from Narges Shahsavarani of Royal LePage Team Realty, Brokerage.",
        "Search Ottawa-area homes by price, location, beds and baths, with local knowledge from Narges Shahsavarani, REALTOR®."
       ]
      }
     ]
    }
   ]
  },
  {
   "line": "${ogTags({ title: `Contact Us — ${SITE_NAME}`, description: \"Get in touch with Narges Shahsavarani — trusted local real estate expertise in Ottawa, Kanata, Nepean, Barrhaven, Orleans, and Gatineau.\", path: \"/contact\" })}",
   "k": 0,
   "n": 1,
   "baseLine": 22528,
   "rows": [
    {
     "id": "3",
     "route": "/contact",
     "label": "Contact, meta description",
     "subs": [
      {
       "old": "Get in touch with Narges Shahsavarani — trusted local real estate expertise in Ottawa, Kanata, Nepean, Barrhaven, Orleans, and Gatineau.",
       "new": "Get in touch with Narges Shahsavarani, REALTOR®, Royal LePage Team Realty, Brokerage — local real estate knowledge in Ottawa, Kanata, Nepean, Barrhaven and Orléans.",
       "legacy": [
        "Get in touch with Narges Shahsavarani of Royal LePage Team Realty, Brokerage — local real estate knowledge in Ottawa, Kanata, Nepean, Barrhaven and Orléans.",
        "Get in touch with Narges Shahsavarani, REALTOR®, Royal LePage Team Realty, Brokerage — local real estate knowledge in Ottawa, Kanata, Nepean, Barrhaven and Orléans."
       ]
      }
     ]
    }
   ]
  },
  {
   "line": "  <p class=\"sub\">Trusted local expertise, helping you buy, sell, and invest with confidence.</p>",
   "k": 0,
   "n": 1,
   "baseLine": 22590,
   "rows": [
    {
     "id": "4",
     "route": "/contact",
     "label": "Contact, hero subline",
     "subs": [
      {
       "old": "Trusted local expertise, helping you buy, sell, and invest with confidence.",
       "new": "Local knowledge to help you buy, sell and invest with confidence."
      }
     ]
    }
   ]
  },
  {
   "line": "      <div class=\"info-body\">Monday &ndash; Friday<br>9:00 a.m. &ndash; 5:00 p.m.</div>",
   "k": 0,
   "n": 1,
   "baseLine": 22603,
   "rows": [
    {
     "id": "45",
     "route": "/contact",
     "label": "Contact, Business Hours",
     "subs": [
      {
       "old": "Monday &ndash; Friday<br>9:00 a.m. &ndash; 5:00 p.m.",
       "new": "{officeHours}"
      }
     ]
    }
   ]
  },
  {
   "line": "${ogTags({ title: `Ideal Buyer Program — ${SITE_NAME}`, description: \"Ottawa's buyer specialist, plus a $2,000 Welcome Home Gift given after closing: a gift card for the furniture, home-improvement, moving or cleaning company you choose, on qualifying purchases under an exclusive Buyer Representation Agreement. Conditions apply. Narges Shahsavarani, REALTOR®, Royal LePage Team Realty, Brokerage.\", path: \"/buyers\" })}",
   "k": 0,
   "n": 1,
   "baseLine": 23836,
   "rows": [
    {
     "id": "6",
     "route": "/buyers",
     "label": "Buyers, meta description",
     "subs": [
      {
       "old": "Ottawa's buyer specialist, plus a $2,000 Welcome Home Gift",
       "new": "Buyer representation from Narges Shahsavarani, plus a $2,000 Welcome Home Gift"
      }
     ]
    }
   ]
  },
  {
   "line": "        <p class=\"ibp-sub\">Expert, data-driven buyer representation from Narges Shahsavarani, REALTOR&reg;, Royal LePage Team Realty, Brokerage. Then, after closing, a $2,000 Welcome Home Gift: a gift card for the furniture, home-improvement, moving or cleaning company you choose.</p>",
   "k": 0,
   "n": 1,
   "baseLine": 23853,
   "rows": [
    {
     "id": "7",
     "route": "/buyers",
     "label": "Buyers, hero subline",
     "subs": [
      {
       "old": "Expert, data-driven buyer representation from Narges Shahsavarani, REALTOR&reg;",
       "new": "Data-driven buyer representation from Narges Shahsavarani, REALTOR&reg;"
      }
     ]
    }
   ]
  },
  {
   "line": "    <p>Narges brings a rare combination of analytical rigour and genuine warmth to Ottawa real estate. She represents buyers across Ottawa, Kanata, Nepean, Barrhaven, Orl&eacute;ans and Gatineau, and has been a Nepean resident for more than 20 years.</p>",
   "k": 0,
   "n": 1,
   "baseLine": 23868,
   "rows": [
    {
     "id": "49",
     "route": "/buyers",
     "label": "Buyers, Why Narges paragraph (years, rare combination)",
     "subs": [
      {
       "old": "Narges brings a rare combination of analytical rigour and genuine warmth",
       "new": "Narges brings analytical rigour and genuine warmth"
      },
      {
       "old": "and has been a Nepean resident for more than 20 years.",
       "new": "and has lived in Nepean for {yearsInNepean} years."
      }
     ]
    },
    {
     "id": "49g",
     "route": "/buyers",
     "label": "Buyers, Why Narges paragraph (Gatineau service area)",
     "subs": [
      {
       "old": "Barrhaven, Orl&eacute;ans and Gatineau,",
       "new": "Barrhaven and Orl&eacute;ans,"
      }
     ]
    }
   ]
  },
  {
   "line": "      <div class=\"ibp-card\"><h3>P.Eng., MBA, PhD</h3><p>A Professional Engineer, with an MBA from Carleton University&rsquo;s Sprott School of Business and a PhD in Information Management from Carleton.</p></div>",
   "k": 0,
   "n": 1,
   "baseLine": 23871,
   "rows": [
    {
     "id": "8",
     "route": "/buyers",
     "label": "Buyers, credential card (P.Eng.)",
     "subs": [
      {
       "old": "<h3>P.Eng., MBA, PhD</h3><p>A Professional Engineer, with an MBA from Carleton University&rsquo;s Sprott School of Business and a PhD in Information Management from Carleton.</p>",
       "new": {
        "gate": "pEngLicensed",
        "yes": "<h3>P.Eng., MBA, PhD</h3><p>A Professional Engineer, with an MBA and a PhD in Management from Carleton University.</p>",
        "no": "<h3>Engineering, MBA, PhD</h3><p>An engineering background, an MBA and a PhD in Management from Carleton University.</p>"
       },
       "legacy": [
        "<h3>MBA, PhD</h3><p>An MBA from Carleton University&rsquo;s Sprott School of Business and a PhD in Information Management from Carleton.</p>"
       ]
      }
     ]
    }
   ]
  },
  {
   "line": "    <h2>Expert buyer representation, plus a $2,000 Welcome Home Gift to make the home yours.</h2>",
   "k": 0,
   "n": 1,
   "baseLine": 24086,
   "rows": [
    {
     "id": "9",
     "route": "/buyers/terms",
     "label": "Buyers terms, section heading",
     "subs": [
      {
       "old": "Expert buyer representation, plus a $2,000 Welcome Home Gift to make",
       "new": "Data-driven buyer representation, plus a $2,000 Welcome Home Gift to make"
      }
     ]
    }
   ]
  },
  {
   "line": "    `If you would like to go through it with someone who has lived in Ottawa for about 20 years and helps people move here every week, book a free, no-obligation relocation call: ${OTTAWA_GUIDE_CALENDLY_URL}`,",
   "k": 0,
   "n": 1,
   "baseLine": 24214,
   "rows": [
    {
     "id": "50",
     "route": "/resources/ottawa-guide",
     "label": "Ottawa Guide email text (sent after the guide download)",
     "subs": [
      {
       "old": "someone who has lived in Ottawa for about 20 years",
       "new": "someone who has lived in Ottawa for {yearsInOttawa} years"
      }
     ]
    }
   ]
  },
  {
   "line": "      <a href=\"#program\"><span class=\"k\">01</span><span class=\"t\">The Ideal Buyer Program</span><span class=\"s\">Expert buyer representation, plus a $2,000 Welcome Home Gift given after closing.</span></a>",
   "k": 0,
   "n": 1,
   "baseLine": 24801,
   "rows": [
    {
     "id": "10",
     "route": "/buyer-guide",
     "label": "Buyer guide, contents card 01",
     "subs": [
      {
       "old": "Expert buyer representation, plus a $2,000 Welcome Home Gift given after closing.",
       "new": "Data-driven buyer representation, plus a $2,000 Welcome Home Gift given after closing."
      }
     ]
    }
   ]
  },
  {
   "line": "    <h2>Expert buyer representation. Plus a $2,000 Welcome Home Gift.</h2>",
   "k": 0,
   "n": 1,
   "baseLine": 24809,
   "rows": [
    {
     "id": "11",
     "route": "/buyer-guide",
     "label": "Buyer guide, section 01 heading",
     "subs": [
      {
       "old": "Expert buyer representation. Plus a $2,000 Welcome Home Gift.",
       "new": "Data-driven buyer representation. Plus a $2,000 Welcome Home Gift."
      }
     ]
    }
   ]
  },
  {
   "line": "        ${facts.note ? `<p class=\"ns-note\">${escapeHtml(facts.note)}</p>` : `<p class=\"ns-note\">${escapeHtml(facts.address)} was ${escapeHtml(dealWord.toLowerCase())} with Narges Shahsavarani, REALTOR&reg; with Royal LePage Team Realty.</p>`}",
   "k": 0,
   "n": 1,
   "baseLine": 25984,
   "rows": [
    {
     "id": "52",
     "route": "/listings",
     "label": "Sold listing page, sold-by line",
     "subs": [
      {
       "old": "Narges Shahsavarani, REALTOR&reg; with Royal LePage Team Realty.</p>",
       "new": "Narges Shahsavarani, REALTOR&reg; with Royal LePage Team Realty, Brokerage.</p>"
      }
     ]
    }
   ]
  },
  {
   "line": "${ogTags({ title: `Narges's Listings — ${SITE_NAME}`, description: \"Homes currently listed by Narges Shahsavarani, REALTOR® with Royal LePage Team Realty — with her own photos and video walkthroughs.\", path: \"/listings\", image: ogImage })}",
   "k": 0,
   "n": 1,
   "baseLine": 26010,
   "rows": [
    {
     "id": "53",
     "route": "/listings",
     "label": "Listings index, meta description",
     "subs": [
      {
       "old": "Narges Shahsavarani, REALTOR® with Royal LePage Team Realty — with her own",
       "new": "Narges Shahsavarani, REALTOR® with Royal LePage Team Realty, Brokerage — with her own"
      }
     ]
    }
   ]
  },
  {
   "line": "      <p style=\"color:#3a3a3c;font-size:clamp(14px,1.6vw,17px);font-weight:400;line-height:1.6;margin:14px 0 0 0\"><strong style=\"color:#1d1d1f\">Narges Shahsavarani</strong> &mdash; Founder &amp; CEO, brings over 20 years of investment experience and a passion for helping clients find their ideal Ottawa home.</p>",
   "k": 0,
   "n": 1,
   "baseLine": 38220,
   "rows": [
    {
     "id": "2",
     "route": "/",
     "label": "Homepage, founder section",
     "subs": [
      {
       "old": "brings over 20 years of investment experience and a passion",
       "new": {
        "gate": "yearsInvesting",
        "yes": "brings {yearsInvesting} years of investment experience and a passion",
        "no": "brings her own experience as an investor and a passion"
       }
      }
     ]
    }
   ]
  },
  {
   "line": "    <p style=\"text-align:center;color:#6e6e73;font-size:17px;line-height:1.6;margin:18px 0 0 0\">We provide expert real estate services tailored to every client's needs, including access to exclusive listings. Whether you are a first-time buyer, facilitating a luxury property transaction, or seeking seamless relocation assistance and strategic seller representation, we ensure a smooth and successful experience.</p>",
   "k": 0,
   "n": 1,
   "baseLine": 38233,
   "rows": [
    {
     "id": "1",
     "route": "/",
     "label": "Homepage, Our services intro",
     "subs": [
      {
       "old": "We provide expert real estate services tailored to every client's needs, including access to exclusive listings. Whether you are a first-time buyer, facilitating a luxury property transaction, or seeking seamless relocation assistance and strategic seller representation, we ensure a smooth and successful experience.",
       "new": "We provide real estate services tailored to every client's needs. Whether you are a first-time buyer, buying or selling a luxury property, relocating to Ottawa or selling your home, we guide you through every step, from the first conversation to closing day."
      }
     ]
    }
   ]
  },
  {
   "line": "    <p style=\"text-align:center;color:#3a3a3c;font-size:17px;line-height:1.6;margin:18px 0 0 0\">We stay ahead of market trends, bring two decades of investment experience to every deal, and measure our success the same way you do &mdash; by the outcome you walk away with.</p>",
   "k": 0,
   "n": 1,
   "baseLine": 38334,
   "rows": [
    {
     "id": "17",
     "route": "/about",
     "label": "About, mission paragraph",
     "subs": [
      {
       "old": "We stay ahead of market trends, bring two decades of investment experience to every deal",
       "new": {
        "gate": "yearsInvesting",
        "yes": "We follow market trends closely, bring {yearsInvesting} years of investment experience to every deal",
        "no": "We follow market trends closely, bring Narges's own experience as an investor to every deal"
       }
      }
     ]
    }
   ]
  },
  {
   "line": "        [\"Local Expertise\", \"Two decades of Ottawa-area investment and market experience, distilled into guidance you can actually act on.\"],",
   "k": 0,
   "n": 1,
   "baseLine": 38344,
   "rows": [
    {
     "id": "18",
     "route": "/about",
     "label": "About, card title",
     "subs": [
      {
       "old": "Local Expertise",
       "new": "Local Knowledge"
      }
     ]
    },
    {
     "id": "19",
     "route": "/about",
     "label": "About, card body",
     "subs": [
      {
       "old": "Two decades of Ottawa-area investment and market experience",
       "new": {
        "gate": "yearsInvesting",
        "yes": "{yearsInvestingCap} years of investment experience",
        "no": "Ottawa-area investment and market experience"
       },
       "legacy": [
        "{yearsInvesting} years of Ottawa-area investment and market experience"
       ]
      }
     ]
    }
   ]
  },
  {
   "line": "    <p style=\"text-align:center;color:#6e6e73;font-size:17px;line-height:1.6;margin:18px 0 0 0\">Whether you're buying your first home, selling a property you've loved for years, searching for a rental, investing commercially, or planning a renovation before you list &mdash; we bring the same level of care and expertise to every service.</p>",
   "k": 0,
   "n": 1,
   "baseLine": 38360,
   "rows": [
    {
     "id": "20",
     "route": "/about",
     "label": "About, How We Help intro",
     "subs": [
      {
       "old": "care and expertise to every service.",
       "new": "care and attention to every service."
      }
     ]
    }
   ]
  },
  {
   "line": "        [\"Mortgage Guidance\", \"Clear answers on options, eligibility, and financing strategy, alongside trusted lenders.\"],",
   "k": 0,
   "n": 1,
   "baseLine": 38367,
   "rows": [
    {
     "id": "36a",
     "route": "/about",
     "label": "About, Mortgage Guidance card (third-party trusted)",
     "subs": [
      {
       "old": "alongside trusted lenders.",
       "new": "alongside lenders we work with."
      }
     ]
    }
   ]
  },
  {
   "line": "    <p style=\"text-align:center;color:#6e6e73;font-size:17px;line-height:1.6;margin:18px 0 0 0\">With over 20 years of investment experience, Narges founded Ottawa Ideal Homes to bring a more personal, data-driven approach to real estate in the city she calls home. Every listing, every negotiation, and every client relationship reflects that same standard.</p>",
   "k": 0,
   "n": 1,
   "baseLine": 38390,
   "rows": [
    {
     "id": "21",
     "route": "/about",
     "label": "About, founder paragraph",
     "subs": [
      {
       "old": "With over 20 years of investment experience, Narges founded",
       "new": {
        "gate": "yearsInvesting",
        "yes": "With {yearsInvesting} years of investment experience, Narges founded",
        "no": "Drawing on her own experience as an investor, Narges founded"
       }
      }
     ]
    }
   ]
  },
  {
   "line": "  <p style=\"color:#3a3a3c;font-size:17px;line-height:1.7;margin:0 0 20px 0\">As Founder &amp; CEO of Ottawa Ideal Homes, Narges specializes in residential and commercial real estate, luxury properties, new condominiums, first-time buyers, investment properties, and military and RCMP relocations &mdash; a specialty rooted in her own 20 years as a Nepean resident and deep familiarity with the moves families and service members make across the region. Her dedication to clients was recognized with a Sales Achievement Award in 2022.</p>",
   "k": 0,
   "n": 1,
   "baseLine": 38463,
   "rows": [
    {
     "id": "24",
     "route": "/narges",
     "label": "Narges, bio paragraph 2",
     "subs": [
      {
       "old": "Narges specializes in residential",
       "new": "Narges focuses on residential"
      },
      {
       "old": "a specialty rooted in her own 20 years as a Nepean resident",
       "new": {
        "gate": "yearsInNepean",
        "yes": "a focus rooted in her own {yearsInNepean} years as a Nepean resident",
        "no": "a focus rooted in her own years as a Nepean resident"
       }
      },
      {
       "old": " Her dedication to clients was recognized with a Sales Achievement Award in 2022.",
       "new": ""
      }
     ]
    }
   ]
  },
  {
   "line": "  <p style=\"color:#3a3a3c;font-size:17px;line-height:1.7;margin:0 0 20px 0\">Narges's entrepreneurial energy extends beyond real estate: she is also a co-founder of PerPalate Inc., which operates <a href=\"https://bbcafeottawa.ca\" target=\"_blank\" rel=\"noopener\" style=\"color:#1d1d1f;text-decoration:underline\">BB Cafe Ottawa</a>, a Persian-inspired caf&eacute; and patisserie in Nepean known for its saffron, pistachio, and pomegranate creations. The caf&eacute; has been featured by the Ottawa Citizen and on CTV's Your Morning, and reflects the same hospitality and attention to detail Narges brings to every client relationship.</p>",
   "k": 0,
   "n": 1,
   "baseLine": 38465,
   "rows": [
    {
     "id": "56",
     "route": "/narges",
     "label": "Narges, PerPalate / BB Cafe paragraph removed",
     "subs": [
      {
       "old": "<p style=\"color:#3a3a3c;font-size:17px;line-height:1.7;margin:0 0 20px 0\">Narges's entrepreneurial energy extends beyond real estate: she is also a co-founder of PerPalate Inc., which operates <a href=\"https://bbcafeottawa.ca\" target=\"_blank\" rel=\"noopener\" style=\"color:#1d1d1f;text-decoration:underline\">BB Cafe Ottawa</a>, a Persian-inspired caf&eacute; and patisserie in Nepean known for its saffron, pistachio, and pomegranate creations. The caf&eacute; has been featured by the Ottawa Citizen and on CTV's Your Morning, and reflects the same hospitality and attention to detail Narges brings to every client relationship.</p>",
       "new": "<!-- claims hygiene row 56: paragraph removed (Rome, 2026-11-25) -->"
      }
     ]
    }
   ]
  },
  {
   "line": "      <p style=\"color:#3a3a3c;font-size:15px;line-height:1.6;margin:0\">Open today<br>9:00 a.m. &ndash; 5:00 p.m.</p>",
   "k": 0,
   "n": 1,
   "baseLine": 38488,
   "rows": [
    {
     "id": "46",
     "route": "/narges",
     "label": "Narges, Hours card",
     "subs": [
      {
       "old": "Open today<br>9:00 a.m. &ndash; 5:00 p.m.",
       "new": "{officeHours}"
      }
     ]
    }
   ]
  },
  {
   "line": "${ogTags({ title: `${AGENT_NAME} — ${SITE_NAME}`, description: `Ask ${AGENT_NAME} anything about buying, selling, or renting in Ottawa — instant, expert real estate guidance from Narges Shahsavarani.`, path: \"/hai\" })}",
   "k": 0,
   "n": 1,
   "baseLine": 41092,
   "rows": [
    {
     "id": "25",
     "route": "/hai",
     "label": "HAI, meta description",
     "subs": [
      {
       "old": "instant, expert real estate guidance from Narges Shahsavarani.",
       "new": "instant answers from Narges Shahsavarani's AI assistant."
      }
     ]
    }
   ]
  },
  {
   "line": "      <p class=\"oih-vband-sub\">We provide expert real estate services tailored to every client's needs. Swipe, use the arrows, or tap the dots to browse &mdash; tap + on any card for more detail.</p>",
   "k": 0,
   "n": 1,
   "baseLine": 41902,
   "rows": [
    {
     "id": "16",
     "route": "/services",
     "label": "Services, band intro",
     "subs": [
      {
       "old": "We provide expert real estate services tailored to every client's needs.",
       "new": "We provide real estate services tailored to every client's needs."
      }
     ]
    }
   ]
  },
  {
   "line": "      <li>We use trusted providers like Follow Up Boss, Mailchimp, Calendly, and Resend to manage inquiries, bookings, and emails &mdash; never to sell your data onward.</li>",
   "k": 0,
   "n": 1,
   "baseLine": 42344,
   "rows": [
    {
     "id": "36h",
     "route": "/privacy-policy",
     "label": "Privacy policy, providers (optional)",
     "subs": [
      {
       "old": "We use trusted providers like Follow Up Boss",
       "new": "We use providers such as Follow Up Boss"
      }
     ]
    }
   ]
  },
  {
   "line": "        a: \"Ottawa Ideal Homes is the real estate practice of Narges Shahsavarani, a licensed Realtor® with Royal LePage Team Realty. Narges has lived in Ottawa for 23 years and has been helping buyers and sellers across the city since 2021.\",",
   "k": 0,
   "n": 1,
   "baseLine": 42380,
   "rows": [
    {
     "id": "26",
     "route": "/faq",
     "label": "FAQ, Who is Ottawa Ideal Homes?",
     "subs": [
      {
       "old": "Narges Shahsavarani, a licensed Realtor® with Royal LePage Team Realty. Narges has lived in Ottawa for 23 years and has been helping buyers and sellers across the city since 2021.",
       "new": {
        "gate": "yearsInOttawa",
        "yes": "Narges Shahsavarani, a REALTOR® with Royal LePage Team Realty, Brokerage. Narges has lived in Ottawa for {yearsInOttawa} years and has been helping buyers and sellers across the city since {licensedSince}.",
        "no": "Narges Shahsavarani, a REALTOR® with Royal LePage Team Realty, Brokerage. Narges lives in Ottawa and has been helping buyers and sellers across the city since {licensedSince}."
       },
       "legacy": [
        "Narges Shahsavarani, a Sales Representative with Royal LePage Team Realty, Brokerage. Narges has lived in Ottawa for {yearsInOttawa} years and has been helping buyers and sellers across the city since {licensedSince}.",
        "Narges Shahsavarani, a Sales Representative with Royal LePage Team Realty, Brokerage. Narges lives in Ottawa and has been helping buyers and sellers across the city since {licensedSince}.",
        "Narges Shahsavarani, a REALTOR® with Royal LePage Team Realty, Brokerage. Narges has lived in Ottawa for {yearsInOttawa} years and has been helping buyers and sellers across the city since {licensedSince}.",
        "Narges Shahsavarani, a REALTOR® with Royal LePage Team Realty, Brokerage. Narges lives in Ottawa and has been helping buyers and sellers across the city since {licensedSince}."
       ]
      }
     ]
    }
   ]
  },
  {
   "line": "        a: \"Narges brings an MBA and a PhD in Information Management to every file, so decisions are grounded in data rather than guesswork. Clients also get tools most agents don't offer, including HAI, our AI home assistant, an online home evaluation tool and a Canadian mortgage calculator, all on ottawaidealhomes.ca.\",",
   "k": 0,
   "n": 1,
   "baseLine": 42388,
   "rows": [
    {
     "id": "48",
     "route": "/faq",
     "label": "FAQ, what makes Narges different (education)",
     "subs": [
      {
       "old": "Narges brings an MBA and a PhD in Information Management to every file",
       "new": "Narges brings an engineering background, an MBA and a PhD in Management to every file"
      }
     ]
    }
   ]
  },
  {
   "line": "        a: \"Our office is at 1723 Carling Avenue, Ottawa, Ontario K2A 1C8, and is open Monday to Friday, 8am to 5pm. HAI and our online tools are available any time.\",",
   "k": 0,
   "n": 1,
   "baseLine": 42416,
   "rows": [
    {
     "id": "47",
     "route": "/faq",
     "label": "FAQ, office hours answer",
     "subs": [
      {
       "old": "and is open Monday to Friday, 8am to 5pm.",
       "new": "and is open {officeHours}."
      }
     ]
    }
   ]
  },
  {
   "line": "        a: \"Both can work well. What matters is who you'll actually deal with day to day, how quickly they respond and whether they know your part of the city. With Ottawa Ideal Homes you work directly with Narges, supported by our brokerage and a trusted network of lenders, lawyers, inspectors and stagers.\",",
   "k": 0,
   "n": 1,
   "baseLine": 42428,
   "rows": [
    {
     "id": "36b",
     "route": "/faq",
     "label": "FAQ, team vs solo answer (third-party trusted)",
     "subs": [
      {
       "old": "a trusted network of lenders, lawyers, inspectors and stagers.",
       "new": "a network of lenders, lawyers, inspectors and stagers we work with."
      }
     ]
    }
   ]
  },
  {
   "line": "        a: \"Narges is a \" + VIS_PUBLIC_TITLE + \" with \" + VIS_FACTS.brokerageName + \". She has \" + VIS_EDUCATION + \", and is a member of Richard Robbins International. Read her full background on the <a href=\\\"/narges\\\">Meet Narges</a> page.\",",
   "k": 0,
   "n": 1,
   "baseLine": 42600,
   "rows": [
    {
     "id": "57",
     "route": "/faq",
     "label": "FAQ, Who is Narges (Richard Robbins International removed)",
     "subs": [
      {
       "old": "\", and is a member of Richard Robbins International. Read her full background",
       "new": "\". Read her full background"
      }
     ]
    }
   ],
   "requires": "vis"
  },
  {
   "line": "        a: \"Your bank knows your history and may offer relationship pricing. A broker can compare many lenders, including credit unions and monoline lenders, which helps if your situation is less straightforward. We can introduce you to trusted Ottawa professionals on both sides.\",",
   "k": 0,
   "n": 1,
   "baseLine": 42640,
   "rows": [
    {
     "id": "36c",
     "route": "/faq",
     "label": "FAQ, bank vs broker answer (third-party trusted)",
     "subs": [
      {
       "old": "We can introduce you to trusted Ottawa professionals on both sides.",
       "new": "We can introduce you to Ottawa professionals on both sides."
      }
     ]
    }
   ]
  },
  {
   "line": "        a: \"Let family choose keepsakes first, then use estate sale companies, donation services and junk removal. We can recommend trusted Ottawa providers who handle this sensitively.\",",
   "k": 0,
   "n": 1,
   "baseLine": 43056,
   "rows": [
    {
     "id": "36d",
     "route": "/faq",
     "label": "FAQ, estate contents answer (third-party trusted)",
     "subs": [
      {
       "old": "We can recommend trusted Ottawa providers who handle",
       "new": "We can recommend Ottawa providers who handle"
      }
     ]
    }
   ]
  },
  {
   "line": "    title: \"Ottawa's buyer specialist. Plus a $2,000 Welcome Home Gift.\",",
   "k": 0,
   "n": 2,
   "baseLine": 44919,
   "rows": [
    {
     "id": "12",
     "route": "/resources/buyers-guide",
     "label": "Buyers guide hub, program band title",
     "subs": [
      {
       "old": "Ottawa's buyer specialist. Plus",
       "new": "Your Ottawa buyer's agent. Plus"
      }
     ]
    }
   ]
  },
  {
   "line": "    sub: \"Expert, data-driven buyer representation from Narges Shahsavarani, REALTOR®, Royal LePage Team Realty, Brokerage. $2,000 Welcome Home Gift given after closing as a gift card from the retailer of your choice, on qualifying purchases under an exclusive Buyer Representation Agreement signed by March 31, 2027. Conditions apply.\",",
   "k": 0,
   "n": 2,
   "baseLine": 44920,
   "rows": [
    {
     "id": "13",
     "route": "/resources/buyers-guide",
     "label": "Buyers guide hub, program band subline",
     "subs": [
      {
       "old": "Expert, data-driven buyer representation from",
       "new": "Data-driven buyer representation from"
      }
     ]
    }
   ]
  },
  {
   "line": "      body: `<p>Ottawa is really a collection of very different markets. <strong>Kanata</strong> is the tech corridor &mdash; family-friendly, newer builds, strong schools. <strong>Nepean</strong> is established and offers some of the best value per square foot. <strong>Barrhaven</strong> is one of the fastest-growing suburbs, with a steady supply of new construction. <strong>Orleans</strong> is more affordable with a strong francophone community. <strong>Gatineau</strong>, just across the river in Quebec, often means significantly lower prices for a short commute downtown. Downtown and Centretown suit buyers who want walkability and condo living.</p>",
   "k": 0,
   "n": 1,
   "baseLine": 44966,
   "rows": [
    {
     "id": "35",
     "route": "/resources/buyers-guide",
     "label": "Buyers guide hub, Where to buy body",
     "subs": [
      {
       "old": "is established and offers some of the best value per square foot.",
       "new": "is established and offers competitive prices on resale homes."
      }
     ]
    }
   ]
  },
  {
   "line": "    { icon: \"pin\", color: \"#ff9f0a\", graphic: \"barrhavenGrowingSuburb\", title: \"Barrhaven — Fastest-Growing Suburb\", body: \"A steady supply of new construction, family amenities, and some of the best value for growing households.\", detailUrl: \"/resources/community-hub/barrhaven\" },",
   "k": 0,
   "n": 1,
   "baseLine": 45126,
   "rows": [
    {
     "id": "31",
     "route": "/resources/community-hub",
     "label": "Community hub, Barrhaven card",
     "subs": [
      {
       "old": "and some of the best value for growing households.",
       "new": "and good value for growing households."
      }
     ]
    }
   ]
  },
  {
   "line": "    { icon: \"dollar\", color: \"#30d158\", graphic: \"nepeanEstablishedValue\", title: \"Nepean — Established Value\", body: \"Mature streets, larger lots, and some of the best value per square foot on resale homes in the city.\", detailUrl: \"/resources/community-hub/nepean\" },",
   "k": 0,
   "n": 1,
   "baseLine": 45129,
   "rows": [
    {
     "id": "33",
     "route": "/resources/community-hub",
     "label": "Community hub, Nepean card",
     "subs": [
      {
       "old": "Mature streets, larger lots, and some of the best value per square foot on resale homes in the city.",
       "new": "Mature streets, larger lots, and competitive prices on resale homes."
      }
     ]
    }
   ]
  },
  {
   "line": "    title: \"Ottawa's buyer specialist. Plus a $2,000 Welcome Home Gift.\",",
   "k": 1,
   "n": 2,
   "baseLine": 45221,
   "rows": [
    {
     "id": "14",
     "route": "/resources/first-time-buyers",
     "label": "First-time buyers hub, program band title",
     "subs": [
      {
       "old": "Ottawa's buyer specialist. Plus",
       "new": "Your Ottawa buyer's agent. Plus"
      }
     ]
    }
   ]
  },
  {
   "line": "    sub: \"Expert, data-driven buyer representation from Narges Shahsavarani, REALTOR®, Royal LePage Team Realty, Brokerage. $2,000 Welcome Home Gift given after closing as a gift card from the retailer of your choice, on qualifying purchases under an exclusive Buyer Representation Agreement signed by March 31, 2027. Conditions apply.\",",
   "k": 1,
   "n": 2,
   "baseLine": 45222,
   "rows": [
    {
     "id": "15",
     "route": "/resources/first-time-buyers",
     "label": "First-time buyers hub, program band subline",
     "subs": [
      {
       "old": "Expert, data-driven buyer representation from",
       "new": "Data-driven buyer representation from"
      }
     ]
    }
   ]
  },
  {
   "line": "    { label: \"Curb Appeal & Landscaping\", pct: 100, note: \"Often 100%+ of cost recouped relative to its low upfront price.\" },",
   "k": 0,
   "n": 1,
   "baseLine": 45377,
   "rows": [
    {
     "id": "44",
     "route": "/resources/renovation-hub",
     "label": "Renovation hub, ROI chart: Curb Appeal & Landscaping bar removed",
     "subs": [
      {
       "old": "{ label: \"Curb Appeal & Landscaping\", pct: 100, note: \"Often 100%+ of cost recouped relative to its low upfront price.\" },",
       "new": "// Curb Appeal & Landscaping bar removed (claims hygiene row 44): its 100% figure had no source."
      }
     ]
    }
   ]
  },
  {
   "line": "  heroSub: \"Neighbourhoods, schools, home prices and the step-by-step buying process. Everything you need before you move to Ottawa, in one place, from someone who has called this city home for about 20 years.\",",
   "k": 0,
   "n": 1,
   "baseLine": 45718,
   "rows": [
    {
     "id": "51",
     "route": "/resources/ottawa-guide",
     "label": "Ottawa Guide, hero subline",
     "subs": [
      {
       "old": "from someone who has called this city home for about 20 years.",
       "new": "from someone who has called this city home for {yearsInOttawa} years."
      }
     ]
    }
   ]
  },
  {
   "line": "  <p>I'm Narges Shahsavarani, a licensed REALTOR&reg; with Ottawa Ideal Homes (Royal LePage Team Realty). I moved to Ottawa about two decades ago, so I know what it's like to arrive and not know where anything is. Read the highlights below, ask ${AGENT_NAME} anything, and <a href=\"#rh-guide\">request the full guide as a PDF</a>, then call me when you want a real tour.</p>`,",
   "k": 0,
   "n": 1,
   "baseLine": 45728,
   "rows": [
    {
     "id": "27",
     "route": "/resources/ottawa-guide",
     "label": "Ottawa Guide, intro",
     "subs": [
      {
       "old": "I moved to Ottawa about two decades ago, so",
       "new": {
        "gate": "yearsInOttawa",
        "yes": "I moved to Ottawa {yearsInOttawa} years ago, so",
        "no": "I moved to Ottawa myself, so"
       }
      }
     ]
    },
    {
     "id": "54",
     "route": "/resources/ottawa-guide",
     "label": "Ottawa Guide, intro (title line)",
     "subs": [
      {
       "old": "Narges Shahsavarani, a licensed REALTOR&reg; with Ottawa Ideal Homes (Royal LePage Team Realty).",
       "new": "Narges Shahsavarani, a REALTOR&reg; with Royal LePage Team Realty, Brokerage, and the founder of Ottawa Ideal Homes."
      }
     ]
    }
   ]
  },
  {
   "line": "    { icon: \"people\", color: \"#30d158\", title: \"You don't know anyone yet\", body: \"You're moving from another city or country and want a trusted local guide from day one.\" },",
   "k": 0,
   "n": 1,
   "baseLine": 45735,
   "rows": [
    {
     "id": "28",
     "route": "/resources/ottawa-guide",
     "label": "Ottawa Guide, Who this is for card",
     "subs": [
      {
       "old": "want a trusted local guide from day one.",
       "new": "want a local guide who knows the city from day one."
      }
     ]
    }
   ]
  },
  {
   "line": "    { title: \"Closing day\", body: \"Keys in hand, plus Narges's list of trusted movers, contractors and utility contacts.\" },",
   "k": 0,
   "n": 1,
   "baseLine": 45815,
   "rows": [
    {
     "id": "36e",
     "route": "/resources/ottawa-guide",
     "label": "Ottawa Guide, Closing day step (third-party trusted)",
     "subs": [
      {
       "old": "list of trusted movers",
       "new": "list of movers"
      }
     ]
    }
   ]
  },
  {
   "line": "        { title: \"Help you get pre-approved and set a real budget\", body: \"A good agent connects you with a trusted lender or broker early, so you're searching with a real number instead of a guess.\" },",
   "k": 0,
   "n": 1,
   "baseLine": 49420,
   "rows": [
    {
     "id": "36f",
     "route": "/resources/buyers-guide/working-with-a-realtor",
     "label": "Working with a REALTOR page (third-party trusted)",
     "subs": [
      {
       "old": "connects you with a trusted lender or broker early",
       "new": "connects you with a lender or broker early"
      }
     ]
    }
   ]
  },
  {
   "line": "      body: \"Book a free consultation with Narges — she can recommend a trusted real estate lawyer if you don't have one yet.\",",
   "k": 0,
   "n": 1,
   "baseLine": 49502,
   "rows": [
    {
     "id": "36g",
     "route": "/resources/buyers-guide/legal-and-title",
     "label": "Legal and title page (third-party trusted)",
     "subs": [
      {
       "old": "she can recommend a trusted real estate lawyer",
       "new": "she can recommend a real estate lawyer"
      }
     ]
    }
   ]
  },
  {
   "line": "    introHtml: `<p>A buyer's first impression forms before they ever step inside &mdash; the walk from the curb to the front door does real work in setting expectations for the rest of the showing. Curb appeal and landscaping projects consistently return 100%+ of cost relative to their price, the best ratio of any renovation category, precisely because they cost so little to start with.</p>",
   "k": 0,
   "n": 1,
   "baseLine": 51622,
   "rows": [
    {
     "id": "29",
     "route": "/resources/renovation-hub/curb-appeal-landscaping",
     "label": "Curb appeal page, intro",
     "subs": [
      {
       "old": "Curb appeal and landscaping projects consistently return 100%+ of cost relative to their price, the best ratio of any renovation category, precisely because they cost so little to start with.",
       "new": "Curb appeal and landscaping projects are among the least expensive ways to improve a buyer's first impression, precisely because they cost so little to start with."
      }
     ]
    }
   ]
  },
  {
   "line": "        { q: \"What's the ROI on curb appeal and landscaping?\", a: \"Often 100%+ of cost recouped relative to its low upfront price — the best return-to-cost ratio of any renovation category, since these projects are inexpensive to begin with.\", open: true },",
   "k": 0,
   "n": 1,
   "baseLine": 51652,
   "rows": [
    {
     "id": "30",
     "route": "/resources/renovation-hub/curb-appeal-landscaping",
     "label": "Curb appeal page, ROI FAQ answer",
     "subs": [
      {
       "old": "Often 100%+ of cost recouped relative to its low upfront price — the best return-to-cost ratio of any renovation category, since these projects are inexpensive to begin with.",
       "new": "It varies by home and market, and no project is certain to pay for itself. Because these projects are inexpensive, they are usually the lowest-risk way to improve first impressions before you list."
      }
     ]
    }
   ]
  },
  {
   "line": "    heroSub: \"A steady supply of new construction, family amenities, and some of the best value for growing households, on Ottawa's south-west edge.\",",
   "k": 0,
   "n": 1,
   "baseLine": 52398,
   "rows": [
    {
     "id": "32",
     "route": "/resources/community-hub/barrhaven",
     "label": "Barrhaven page, hero subline",
     "subs": [
      {
       "old": "and some of the best value for growing households, on",
       "new": "and good value for growing households, on"
      }
     ]
    }
   ]
  },
  {
   "line": "    heroSub: \"Mature streets, larger lots, and some of the best value per square foot on resale homes in the city.\",",
   "k": 0,
   "n": 1,
   "baseLine": 52728,
   "rows": [
    {
     "id": "34",
     "route": "/resources/community-hub/nepean",
     "label": "Nepean page, hero subline",
     "subs": [
      {
       "old": "Mature streets, larger lots, and some of the best value per square foot on resale homes in the city.",
       "new": "Mature streets, larger lots, and competitive prices on resale homes."
      }
     ]
    }
   ]
  }
 ],
 "notApplied": [
  {
   "id": "22",
   "status": "moved to vis",
   "note": "/narges meta description: built by patch_vis_ab.py (narges-head, VIS_NARGES_DESCRIPTION), same facts."
  },
  {
   "id": "23",
   "status": "moved to vis",
   "note": "/narges bio paragraph 1 (rare combination, P.Eng.): built by patch_vis_ab.py (narges-bio), same facts."
  },
  {
   "id": "37",
   "status": "keep",
   "note": "/faq trusted Quebec broker (Roozbeh 2026-11-20)."
  },
  {
   "id": "38",
   "status": "keep",
   "note": "Neighbourhood fit labels (Best areas for ..., Best for:)."
  },
  {
   "id": "39",
   "status": "keep",
   "note": "MLS listing disclaimers (not guaranteed)."
  },
  {
   "id": "40",
   "status": "out of scope",
   "note": "Homepage title/OG/hero tagline: handled by patch_vis_ab.py (home-head, home-hero)."
  },
  {
   "id": "41",
   "status": "out of scope",
   "note": "/360plan (gated, noindex)."
  }
 ]
}''')
CONFIRM = "__CONFIRM__"
ESCAPE_ANCHOR = "function escapeHtml(str) {\n"


def fact(k):
    v = HYGIENE_FACTS[k]
    return v[len(CONFIRM):] if v.startswith(CONFIRM) else v


def fill(tpl):
    """Template -> text. An empty licensedSince drops the whole " since {licensedSince}" clause (the licence year is
    never shown); {yearsInvestingCap} is yearsInvesting with a capital first letter (sentence start)."""
    if not fact("licensedSince"):
        tpl = tpl.replace(" since {licensedSince}", "")
    vals = {k: fact(k) for k in HYGIENE_FACTS}
    vals["yearsInvestingCap"] = vals["yearsInvesting"][:1].upper() + vals["yearsInvesting"][1:]
    return tpl.format(**vals)


def resolve(sub):
    """New text for one fragment (or the old text when the row resolves to 'no change')."""
    new = sub["new"]
    if isinstance(new, str):
        return fill(new) if "{" in new else new
    gate = new["gate"]
    if gate == "pEngLicensed":
        t = new["yes"] if fact(gate).lower() != "no" else new["no"]
        return sub["old"] if t is None else t
    return fill(new["yes"] if fact(gate) else new["no"])


def enabled(row, skip):
    return row["id"] not in skip


def unit_new_line(u, skip):
    line = u["line"]
    for row in u["rows"]:
        if enabled(row, skip):
            for sub in row["subs"]:
                line = line.replace(sub["old"], resolve(sub), 1)
    return line


SLOT = re.compile(r"(\{\w+\})")


def fragment_regex(sub):
    """Every form this fragment can take: the original, the replacement, or a gated template whose fact slots
    ({yearsInvesting} ...) may hold any short value. Nothing else matches, so short lines stay unambiguous."""
    new = sub["new"]
    forms = [re.escape(sub["old"])]
    temps = ([new] if isinstance(new, str) else [x for x in (new["yes"], new["no"]) if x]) + sub.get("legacy", [])
    temps += [t.replace(" since {licensedSince}", "") for t in temps if " since {licensedSince}" in t]
    for t in temps:
        forms.append("".join(r"[^\n<>\"]{0,40}?" if SLOT.fullmatch(p) else re.escape(p) for p in SLOT.split(t)))
    return "(?:" + "|".join(forms) + ")"


def unit_pattern(u):
    """Regex for this line in any state: the unchanged parts literal, each fragment one of its known forms."""
    subs = sorted(((u["line"].index(s["old"]), s) for r in u["rows"] for s in r["subs"]), key=lambda x: x[0])
    out, pos = "^", 0
    for at, sub in subs:
        out += re.escape(u["line"][pos:at]) + fragment_regex(sub)
        pos = at + len(sub["old"])
    return re.compile(out + re.escape(u["line"][pos:]) + "$", re.M)


VIS_MARK = "VIS-AB:BEGIN faq-who"


def locate(s, u):
    """(start, end) of the unit's line, or None for a vis-dependent unit while vis is not applied."""
    hits = list(unit_pattern(u).finditer(s))
    if u.get("requires") == "vis" and not hits and VIS_MARK not in s:
        return None
    assert len(hits) == u["n"], f"line {u['baseLine']}: found {len(hits)} candidate lines (expected {u['n']}); the base changed, re-derive"
    m = hits[u["k"]]
    return m.start(), m.end()


def facts_block(skip):  # noqa: E302
    rows = []
    for u in DATA["units"]:
        for r in u["rows"]:
            rows.append({"id": r["id"], "route": r["route"], "label": r["label"], "on": enabled(r, skip), "requires": u.get("requires", ""),
                         "subs": [{"before": s["old"], "after": resolve(s)} for s in r["subs"]]})
    info = {"facts": HYGIENE_FACTS, "skipped": sorted(skip), "rows": rows, "notApplied": DATA["notApplied"]}
    body = json.dumps(info, ensure_ascii=False, separators=(",", ":"))
    return ("// Claims hygiene (2026-11-24): facts and row table from _checks/patch_claims_hygiene.py, read only by\n"
            "// _checks/smoke_hygiene.cjs (its deploy gate fails while a fact starts __CONFIRM__). Not used by any page.\n"
            "const HYGIENE = " + body + ";\n")


def find_block(s):
    b = s.find(f"// {TAG}:BEGIN facts\n")
    if b == -1:
        return None
    e = s.find(f"// {TAG}:END facts\n", b)
    assert e != -1, "BEGIN without END"
    return b, e + len(f"// {TAG}:END facts\n")


def apply(s, skip):
    for u in DATA["units"]:
        loc = locate(s, u)
        if loc is None:
            continue
        a, z = loc
        s = s[:a] + unit_new_line(u, skip) + s[z:]
    block = f"// {TAG}:BEGIN facts\n" + facts_block(skip) + f"// {TAG}:END facts\n"
    loc = find_block(s)
    if loc:
        s = s[:loc[0]] + block + s[loc[1]:]
    else:
        assert s.count(ESCAPE_ANCHOR) == 1, "escapeHtml anchor not found once"
        at = s.index(ESCAPE_ANCHOR)
        s = s[:at] + block + s[at:]
    return s


def remove(s):
    for u in DATA["units"]:
        loc = locate(s, u)
        if loc is None:
            continue
        a, z = loc
        s = s[:a] + u["line"] + s[z:]
    loc = find_block(s)
    if loc:
        s = s[:loc[0]] + s[loc[1]:]
    return s


def report(s, skip):
    states = []
    print("row  status    page")
    for u in DATA["units"]:
        loc = locate(s, u)
        if loc is None:
            for r in u["rows"]:
                print(f"{r['id']:<4} needs vis  {r['route']}  ({r['label']}): applies once patch_vis_ab.py is applied")
            continue
        a, z = loc
        cur = s[a:z]
        for r in u["rows"]:
            if not enabled(r, skip):
                st = "skipped"
            elif all(resolve(x) == x["old"] for x in r["subs"]):
                st = "no-op"  # gated row whose answer keeps today's text (e.g. P.Eng. yes)
            elif all(resolve(x) in cur for x in r["subs"]):
                st = "applied"
            elif all(x["old"] in cur for x in r["subs"]):
                st = "pending"
            else:
                st = "stale"
            gated = [x["new"]["gate"] for x in r["subs"] if isinstance(x["new"], dict)]
            states.append(st)
            print(f"{r['id']:<4} {st:<9} {r['route']}  ({r['label']}){'  [gated: ' + ', '.join(gated) + ']' if gated else ''}")
    for n in DATA["notApplied"]:
        print(f"{n['id']:<4} {n['status']:<9} {n['note']}")
    todo = [k for k, v in HYGIENE_FACTS.items() if v.startswith(CONFIRM)]
    print(f"placeholders ({len(todo)}): {', '.join(todo) if todo else 'none'}; skip list: {', '.join(sorted(skip)) or 'none'}")
    live = [x for x in states if x not in ("skipped", "no-op")]
    block = find_block(s) is not None
    if live and all(x == "applied" for x in live) and block:
        return "applied"
    if all(x == "pending" for x in live) and not block:
        return "absent"
    return "partial"


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    flags = [a for a in sys.argv[1:] if a.startswith("--")]
    if len(args) != 1:
        print(__doc__)
        sys.exit(64)
    skip = set(SKIP_ROWS)
    for f in flags:
        if f.startswith("--skip="):
            skip |= {x.strip() for x in f[len("--skip="):].split(",") if x.strip()}
    known = {r["id"] for u in DATA["units"] for r in u["rows"]}
    assert skip <= known, f"unknown row id(s) in skip list: {sorted(skip - known)}"
    path = args[0]
    s = open(path, encoding="utf-8").read()
    if "--check" in flags:
        st = report(s, skip)
        print(f"HYGIENE {st}: {path}")
        sys.exit({"applied": 0, "absent": 1, "partial": 2}[st])
    todo = [k for k, v in HYGIENE_FACTS.items() if v.startswith(CONFIRM)]
    if "--strict" in flags and todo and "--remove" not in flags:
        print(f"HYGIENE --strict: refusing to apply, {len(todo)} placeholder(s) still start __CONFIRM__: {', '.join(todo)}")
        sys.exit(3)
    out = remove(s) if "--remove" in flags else apply(s, skip)
    if out == s:
        print(f"HYGIENE {'remove' if '--remove' in flags else 'apply'}: no change: {path}")
        return
    open(path, "w", encoding="utf-8").write(out)
    print(f"HYGIENE {'removed from' if '--remove' in flags else 'applied to'} {path}" + (f" (skipped rows: {', '.join(sorted(skip))})" if skip else ""))
    if todo and "--remove" not in flags:
        print(f"WARNING: {len(todo)} placeholder(s) still start __CONFIRM__ (example values used); smoke fails on the real worker.js until they are filled.")


if __name__ == "__main__":
    main()
