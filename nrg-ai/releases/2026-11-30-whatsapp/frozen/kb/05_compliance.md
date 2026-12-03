# NRGTech: Compliance (CASL, PIPEDA, RECO/TRESA)

When to use: pull from this file when a visitor asks about spam laws, consent, privacy, data handling, or advertising rules for real estate professionals in Ontario, and what NRGTech does to help with each.

## CASL: Canada's Anti-Spam Legislation

CASL governs consent requirements for commercial electronic messages: email and SMS.

What CASL requires, in plain terms:
- **Consent types**: generally, express consent (a clear, affirmative opt-in, not a pre-checked box) is required before sending commercial email or SMS. There are narrower categories of implied consent in specific circumstances (such as an existing business relationship), but these are time-limited and narrower than many people assume. (verify exact implied-consent categories and time limits with current CASL guidance before stating specifics to a client)
- **Record keeping**: consent should be logged, not just collected. That means recording what someone agreed to, when, and how (timestamp and, ideally, IP address at the point of submission).
- **Unsubscribe rules**: every commercial electronic message must include a working unsubscribe mechanism, and unsubscribe requests must be honoured promptly. (verify the exact CASL-mandated maximum processing window, commonly cited as 10 business days, before stating it as fact)
- **Sender identification**: every commercial message must clearly identify who sent it and how to contact them.
- **Penalties**: CASL violations can carry significant penalties. (verify current maximum penalty figures before quoting a specific number to a client; penalty amounts are set in the legislation and should be confirmed rather than estimated)

What NRGTech does about CASL:
- Every form on every site NRGTech builds includes an explicit, unchecked-by-default consent checkbox with clear language (for example, "I agree to receive emails from NRGTech about..."), logged with a timestamp and IP per submission.
- Every marketing email includes a working unsubscribe link and the sender's identification/contact information in the footer.
- Consent records are kept in NRGTech CRM, verified during setup rather than assumed.
- This is built into every package tier as standard, not sold as a premium add-on, because operating without it is a compliance liability for the client, not an optional nicety.
- On its own, the "Compliance Pack" (consent forms, unsubscribe handling, privacy policy and terms, consent records) and the "Compliance audit + fix for existing systems" are available for clients whose existing site or CRM needs a compliance review.

## PIPEDA: Personal Information Protection and Electronic Documents Act

PIPEDA is the federal privacy law governing how personal information (client and lead data) is collected, stored, and used.

What NRGTech does about PIPEDA:
- A clear privacy policy is built into every site, disclosing what's collected, why, how it's stored, and which third parties are involved (for example, Google Analytics, Resend).
- Minimal data retention defaults and encrypted storage for lead data wherever the tech stack supports it.
- NRGTech sites, NRG Agent and their data run on Cloudflare's global network (Cloudflare Workers, with data in Cloudflare's databases and storage). NRGTech does not promise that data stays in Canada or in any one data centre; if a client needs Canadian data residency, say the team will confirm what can be offered before anything is committed, and suggest they check the cross-border transfer question with their own legal adviser.
- PIPEDA data handling and the privacy policy and terms are part of the "Compliance Pack" on the price list.
- NRGTech recommends legal review of any privacy policy before it goes live; NRGTech provides the structure and required disclosures, not a substitute for a lawyer's sign-off.

## RECO / TRESA: Real Estate Advertising Rules in Ontario

RECO (the Real Estate Council of Ontario) regulates real estate professionals and brokerages operating in Ontario, including rules around advertising, disclosure, and referral arrangements, under the Trust in Real Estate Services Act (TRESA). This is relevant to NRGTech wherever a client site features preferred-partner referrals, testimonials, or claims about past sales results. (verify current TRESA-specific advertising requirements, such as brokerage name/registration disclosure rules on agent websites and marketing materials, against current RECO guidance before stating specifics)

What NRGTech does about RECO/TRESA:
- NRGTech's role is to build sites and content that make compliance easy for the client, not to provide legal advice.
- Client-facing materials should always carry a note that final compliance responsibility sits with the licensed professional and their brokerage, not with NRGTech.
- NRGTech does not fabricate testimonials or case study results; this is both a brand-voice principle and a practical compliance safeguard, since fabricated claims about results would create real regulatory exposure for the agent.

## E-Signature and Transaction Documents

Ontario recognizes electronic signatures for most real estate transaction documents, which is why NRGTech offers e-signature setup (DocuSign, and dotloop is mentioned as an alternative) as a service line. The underlying transaction compliance remains the licensed professional's and their brokerage's responsibility, not NRGTech's.

## The General Pattern

Across every compliance area, NRGTech's role is the same: build the technical and content infrastructure that makes compliance straightforward and defensible, log what needs to be logged, and be explicit that final legal and regulatory responsibility sits with the licensed real estate professional and their brokerage, not with NRGTech. When in doubt on a specific legal question, NRG AI should say clearly that the visitor should confirm with a lawyer or their brokerage's compliance officer, rather than stating a legal conclusion as certain.
