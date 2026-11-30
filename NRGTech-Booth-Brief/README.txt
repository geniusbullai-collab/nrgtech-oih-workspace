NRGTech — booth brief (INTERNAL)
==================================

NRGTech-booth-brief-A5.pdf      One A5 page (5.83" x 8.27"), single sided, white background.
preview-booth-brief.png         Quick-review image.

WHAT IT IS
  A crib sheet for whoever is working booth 26 at the Ottawa Real Estate Show on October 22, 2026.
  It is a summary of the pitch deck at nrgtech.ca/pitch: who we are, what makes us different, what we
  offer — plus the parts a deck doesn't give you: an opening line, a qualifying question, answers to the
  five questions visitors actually ask, and how to close every conversation the same way.

  INTERNAL ONLY. It says so in the footer. Don't leave it on the table or hand it to a visitor —
  it's written as instructions to staff, not as marketing.

PRINTING
  White background on purpose: it's a reference sheet people read at arm's length under bad lighting,
  and staff may print it themselves. Print at 100% / "Actual size". Two copies fit on one A4 sheet
  (print 2-up) if you want one per person.
  Everything is legible at A5, but if someone prefers a larger copy, printing it on A4 at "Fit to page"
  enlarges it cleanly — it's vector, not an image.

WHAT'S IN IT, AND WHERE IT CAME FROM
  Every claim is lifted from the live pitch deck (nrgtech.ca/pitch) or the live site — nothing invented:
  the problem/solution framing, the five "after the lead arrives" steps, the 11 service categories
  grouped into three clusters, the four differentiators, the three segments, and the three real clients
  (Ottawa Ideal Homes, Pouya Davoudi, Sonya Schirmacher).

  NO PRICES, deliberately. The sheet tells staff how to handle "what does it cost?" instead — we don't
  quote on the floor, the assessment produces a tailored plan, and there's a live demo before anyone
  pays. That matches NRG AI's own rule and the draw flyer, which carries no dollar figure either.
  (The separate RRI show flyer from September is the one deliberate exception to that rule.)

TO CHANGE ANYTHING
  Edit _source/build_brief.py — the OFFER, DIFF, FLOW, PROOF and ASKS lists near the top hold all the
  copy — then run:   python3 _source/build_brief.py
  Needs Google Chrome and PyMuPDF (both already installed here).
  Watch the length: the layout is two columns on one page, and adding more than a couple of lines will
  push it onto a second page. The build prints the page count, so check it says "pages: 1".
