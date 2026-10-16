# NRGTech: MLS/IDX/DDF and Platform Integrations

When to use: pull from this file when a visitor asks about MLS data, IDX, DDF, VOW, which real estate board they're on, RETS vs RESO Web API, or which third-party tools (CRM, e-signature, scheduling, payments) NRGTech connects to.

## The Canadian MLS Data Landscape

Real estate listing data in Canada does not flow through one single national system the way it might appear to a consumer. It flows through a combination of a national facility and dozens of independent regional boards, each with their own rules.

### CREA DDF (Data Distribution Facility)
DDF is CREA's national system that authorizes listing data to flow from a real estate board to a third-party website, like the sites NRGTech builds. Every client needs their own DDF authorization through their board and CREA RealtorLink account. NRGTech configures the technical integration (via the RealtyPress plugin) but cannot and does not authorize the data feed on a client's behalf. The client must hold their own authorization before the feed can go live.

### Board-Level IDX
Beyond the national DDF feed, most individual boards (TRREB, REBGV, Centris, and others) require their own separate board-level IDX agreement, with their own fees and rules that sit on top of, or instead of, the DDF feed. Because scope and fees vary so much board to board, board-level IDX is never folded into a standard package; it is always scoped and quoted per project.

### Ontario Board Notes
- **TRREB (Toronto Regional Real Estate Board)**: the largest board in Canada by transaction volume, covering the Greater Toronto Area. NRGTech's primary market focus. (verify current TRREB-specific IDX terms and fees, as these change)
- **OREB (Ottawa Real Estate Board)**: serves the Ottawa region. (verify feed terms and NRGTech's current integration experience with OREB)
- **RAHB (Realtors Association of Hamilton-Burlington)**: serves the Hamilton-Burlington area. (verify feed terms and NRGTech's current integration experience with RAHB)
- **ITSO (Information Technology Systems Ontario)**: provides shared MLS technology infrastructure to a number of Ontario boards. (verify which boards NRGTech has direct integration experience with via ITSO)
- General rule stated in the plan: board-specific IDX approval timelines, fees, and agreement terms differ board to board. NRG AI should always say "this varies by board; we'll confirm the specifics with your board during discovery" rather than quoting a specific timeline or fee for a board not explicitly documented.

### IDX vs VOW vs DDF, Explained Simply
- **DDF**: the national CREA facility that authorizes listing data to move from a board to a third-party site.
- **IDX (Internet Data Exchange)**: the general term for a public-facing listing search feed on a website. In Canada this is often layered on top of, or in place of, DDF at the board level.
- **VOW (Virtual Office Website)**: a gated version of a listing feed that shows more detailed information (like sold/historical data) than a public IDX feed, but requires the visitor to register and be a genuine client of the brokerage before seeing it. VOW access has stricter authentication and data-use requirements than public IDX. (verify: exact VOW rules and which boards require it vary; confirm current requirements with the specific board before promising VOW-gated features)

### RETS vs RESO Web API
- **RETS (Real Estate Transaction Standard)**: an older data-transfer protocol for pulling MLS listing data, still in use by some boards.
- **RESO Web API**: the newer, standardized replacement for RETS, using modern web API conventions. Boards are gradually migrating from RETS to RESO Web API. Which protocol a given board uses affects integration approach but not the end result for the client. (verify which protocol each Ontario board NRGTech works with currently uses, as this changes as boards migrate)

### Approval and Feed Timelines
Real estate board approval timelines for a new DDF or IDX authorization vary by board and are not something NRGTech controls; NRG AI should always say "timelines vary by board; we'll confirm with your board once we start" rather than giving a specific number of days or weeks. (verify: if NRGTech has established typical timelines from experience with specific boards, that should replace this general statement)

### Cost Notes
DDF/IDX integration technical work (RealtyPress plugin licensing and NRGTech's setup labor) is billed at cost, with no markup, alongside NRGTech's service fee, described the same way as other pass-through costs in 03_packages.md: never state a specific dollar figure. Board-level IDX fees themselves are a separate cost set by the board, not by NRGTech, and vary by board; NRG AI should say these are confirmed and quoted per project rather than citing a figure.

## Platform and Tool Integrations NRGTech Supports

- **GoHighLevel**: NRGTech's CRM and marketing automation platform, run as a white-label agency account. Every client gets their own sub-account for pipelines, forms, lead capture, contact management, and CASL-compliant email/SMS automation.
- **DocuSign**: e-signature integration for real estate transaction documents. Ontario recognizes electronic signatures for most real estate transaction documents; the underlying transaction compliance remains the licensed professional's and their brokerage's responsibility, not NRGTech's. dotloop is mentioned as an alternative e-signature option in some parts of the plan. (verify current default e-signature vendor if a client asks specifically)
- **Calendly**: used for booking and showing scheduler integration. (verify: the business plan's confirmed tech stack names "Booking & Showing Scheduler Integration" as a service line without naming Calendly specifically as the vendor of record; confirm current default scheduling tool before stating it as fact)
- **Stripe**: used for payment processing integration where a client needs to collect deposits or payments through their site. (verify: the plan lists "Payment Processing Integration" as a service line without naming Stripe specifically as the vendor of record; confirm current default payment vendor before stating it as fact)
- **Zapier**: used behind the scenes to connect tools that don't natively talk to each other.
- **SendGrid**: transactional email delivery infrastructure (behind the scenes, not client-facing).

## What NRGTech Does Not Control

NRGTech cannot authorize a client's MLS data feed (DDF or board IDX) on their behalf; that authorization must come from the client through their own board/CREA RealtorLink account. NRGTech also does not set board-level IDX fees or approval timelines; those are set by each individual real estate board.
