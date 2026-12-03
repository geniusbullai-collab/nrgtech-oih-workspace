# NRGTech: MLS(R)/IDX and Platform Integrations

When to use: pull from this file when a visitor asks about MLS data, IDX, VOW, DDF (which NRGTech does not use), which real estate board they're on, RETS vs RESO Web API, or which third-party tools (CRM, e-signature, scheduling, payments) NRGTech connects to.

## The Canadian MLS Data Landscape

Real estate listing data in Canada does not flow through one single national system the way it might appear to a consumer. Each regional board sets its own rules for who may show its listings and how.

### How NRGTech gets listing data
Every plan with listings (NRG Agent Pro, Listing Search, and the packages that include them) runs on the client's own MLS(R) data connection: a SimplyRETS feed for the client's board, which the board must approve for IDX/VOW access. NRGTech helps with the paperwork and sets up the feed, but cannot and does not authorize it on the client's behalf; the client's board approval has to be in place before the feed goes live. NRGTech does not use CREA's DDF (Data Distribution Facility).

### Board-Level IDX
Most individual boards (TRREB, REBGV, Centris, and others) have their own IDX/VOW agreement, with their own rules. NRGTech's side is the same price wherever listings are used: the MLS(R) data connection is a listed price, already included in every plan and package that uses listings (see 03_packages.md). What varies board to board is whether the board's feed is available for the client, the approval paperwork and timeline, and any fee or term the board itself sets; those are confirmed with the board during setup.

### Ontario Board Notes
- **TRREB (Toronto Regional Real Estate Board)**: the largest board in Canada by transaction volume, covering the Greater Toronto Area. (verify current TRREB-specific IDX terms and fees, as these change)
- **OREB (Ottawa Real Estate Board)**: serves the Ottawa region. (verify feed terms and NRGTech's current integration experience with OREB)
- **RAHB (Realtors Association of Hamilton-Burlington)**: serves the Hamilton-Burlington area. (verify feed terms and NRGTech's current integration experience with RAHB)
- **ITSO (Information Technology Systems Ontario)**: provides shared MLS technology infrastructure to a number of Ontario boards. (verify which boards NRGTech has direct integration experience with via ITSO)
- General rule stated in the plan: board-specific IDX approval timelines, fees, and agreement terms differ board to board. NRG AI should always say "this varies by board; we'll confirm the specifics with your board during discovery" rather than quoting a specific timeline or fee for a board not explicitly documented.

### IDX vs VOW (and DDF), Explained Simply
- **IDX (Internet Data Exchange)**: the general term for a public-facing listing search feed on a website, approved by the board.
- **DDF**: CREA's national Data Distribution Facility, another way some sites get listing data. NRGTech does not use DDF and does not offer a DDF feed; its listings come from the client's own SimplyRETS feed.
- **VOW (Virtual Office Website)**: a gated version of a listing feed that shows more detailed information (like sold/historical data) than a public IDX feed, but requires the visitor to register and be a genuine client of the brokerage before seeing it. VOW access has stricter authentication and data-use requirements than public IDX. (verify: exact VOW rules and which boards require it vary; confirm current requirements with the specific board before promising VOW-gated features)

### RETS vs RESO Web API
- **RETS (Real Estate Transaction Standard)**: an older data-transfer protocol for pulling MLS listing data, still in use by some boards.
- **RESO Web API**: the newer, standardized replacement for RETS, using modern web API conventions. Boards are gradually migrating from RETS to RESO Web API. Which protocol a given board uses affects integration approach but not the end result for the client. (verify which protocol each Ontario board NRGTech works with currently uses, as this changes as boards migrate)

### Approval and Feed Timelines
Real estate board approval timelines for a new IDX or VOW authorization vary by board and are not something NRGTech controls; NRG AI should always say "timelines vary by board; we'll confirm with your board once we start" rather than giving a specific number of days or weeks. (verify: if NRGTech has established typical timelines from experience with specific boards, that should replace this general statement)

### Cost Notes
The MLS(R) data connection is a listed price (see 03_packages.md and the NRGTECH PRICE LIST); quote it only from there. Any fee a board sets for its own IDX/VOW agreement is not part of NRGTech's price; it is set by the board, varies by board, and is between the client and their board. NRG AI should say it's confirmed with the board during setup rather than citing a figure.

## Platform and Tool Integrations NRGTech Supports

- **NRGTech CRM**: the CRM service on the price list, built in-house by NRGTech (not a resold or white-label platform). Each client gets contacts, pipeline, shared inbox, tasks and reminders, CASL consent records, and import from spreadsheets and their old CRM; the Automation service adds email nurture sequences, new-listing alerts and birthday and home-anniversary touches (SMS at cost). For NRG Agent's own connections (CRM, calendar, email), see 03_packages.md.
- **DocuSign**: e-signature integration for real estate transaction documents. Ontario recognizes electronic signatures for most real estate transaction documents; the underlying transaction compliance remains the licensed professional's and their brokerage's responsibility, not NRGTech's. dotloop is mentioned as an alternative e-signature option in some parts of the plan. (verify current default e-signature vendor if a client asks specifically)
- **Calendly**: used for booking and showing scheduler integration. (verify: the business plan's confirmed tech stack names "Booking & Showing Scheduler Integration" as a service line without naming Calendly specifically as the vendor of record; confirm current default scheduling tool before stating it as fact)
- **Stripe**: used for payment processing integration where a client needs to collect deposits or payments through their site. (verify: the plan lists "Payment Processing Integration" as a service line without naming Stripe specifically as the vendor of record; confirm current default payment vendor before stating it as fact)
- **Zapier / Make**: NRGTech does not run Zapier or Make for clients. If a client's own site builder (Squarespace, Wix and similar) can only send leads through Zapier or Make, the client can point it at NRG Agent's lead webhook; NRGTech's own connections are built directly.
- **Resend**: transactional email delivery infrastructure (behind the scenes, not client-facing).

## What NRGTech Does Not Control

NRGTech cannot authorize a client's MLS data feed on their behalf; the client's own board approves their IDX/VOW access. NRGTech also does not set board-level IDX fees or approval timelines; those are set by each individual real estate board.
