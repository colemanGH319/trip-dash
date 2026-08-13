# Human / AI Division of Labor — Travel Platform Project Plan

This breaks the project into its major tasks across the full lifecycle — not just Phase 1 — and for each one looks at what's actually required, where a human is the right owner, where AI genuinely carries the work, and where the two working together produces something better than either could alone.

The short version, before the detail: AI is strongest wherever the task is generation at scale, first drafts, pattern-matching across lots of text or code, or exploring a wide option space quickly. Humans are strongest wherever the task requires taste, judgment under ambiguity, real-world relationships, accountability for a consequential decision, or knowing the user well enough to know what they actually want (as opposed to what's plausible). Most tasks below aren't purely one or the other — they're a sequence where AI produces breadth and a first pass, and a human applies judgment and closes the loop.

## Quick-reference summary

| # | Task | Primary owner |
|---|------|---------------|
| 1 | Product strategy & roadmap prioritization | Human-led, AI-assisted |
| 2 | Market, competitive & user research | Collaborative |
| 3 | UX / information architecture & visual design | Collaborative |
| 4 | Data modeling & system architecture | Collaborative |
| 5 | AI research assistant design (prompts, grounding, eval) | Collaborative |
| 6 | Frontend engineering & build | AI-led, human-reviewed |
| 7 | Backend, infrastructure & third-party API integration | Collaborative |
| 8 | Content, copywriting & brand voice | Collaborative |
| 9 | QA, testing & AI quality evaluation | Collaborative |
| 10 | Legal, compliance, trust & safety | Human-led |
| 11 | Business development & monetization | Human-led, AI-assisted |
| 12 | Launch, growth marketing & ongoing iteration | Collaborative |

## 1. Product strategy & roadmap prioritization

Deciding what the product actually is, who it's for, what gets built first, and what "done" looks like for each phase.

**Skills/knowledge needed:** product sense, ability to weigh trade-offs against limited time/money, understanding of your own risk tolerance and goals for the project (side project vs. something you want to eventually monetize or pitch).

**Human strengths:** this is fundamentally a judgment call about *your* priorities, appetite for scope, and what "success" means to you — an AI can lay out options but can't want anything for you. Deciding to cut a feature, delay monetization, or bet on a differentiator is a call only you can be accountable for.

**AI capabilities:** generating and structuring options quickly (which is what the last two brainstorm docs did), stress-testing a plan by pointing out gaps or inconsistencies, summarizing trade-offs so a decision is easier to make.

**Where collaboration matters most:** AI does the heavy lifting of laying out the option space and consequences clearly; you make the call. This is close to what we've been doing already — I generate structured options, you pick and redirect.

## 2. Market, competitive & user research

Understanding what Expedia, Kayak, Wanderlog, TripIt, and AI-native newcomers actually do well and poorly, and — eventually — talking to real potential users about what they'd actually use.

**Skills/knowledge needed:** competitive analysis, ability to read a market and spot an underserved wedge, and (for user research specifically) the ability to run an unbiased interview and pick up on things people don't say directly.

**Human strengths:** actually talking to people — reading tone, body language, hesitation, the gap between what someone says they want and what they'd actually pay for — is something AI cannot do. You also bring lived experience as a traveler that grounds the whole plan in something real rather than generic.

**AI capabilities:** fast structured competitor teardowns (feature comparison, pricing model comparison, positioning), synthesizing patterns across many user interview transcripts once they exist, drafting interview scripts and screening criteria.

**Where collaboration matters most:** AI (with web search) can do a first competitive scan quickly; you validate it against your own experience with these products and decide what's actually differentiating versus what just sounds good on paper. If you do user interviews, AI is a strong tool for synthesizing transcripts afterward but a poor substitute for running them.

## 3. UX / information architecture & visual design

Turning the feature list into an actual interface: how research flows into itinerary building, what a trip looks like on screen, navigation, visual identity.

**Skills/knowledge needed:** interaction design, visual design/branding sense, an understanding of how people actually behave when planning travel (not just what looks clean in a mockup).

**Human strengths:** taste. Two layouts can both be "correct" and only one feels right — that's a judgment AI can approximate but not reliably nail, especially for a distinctive visual identity rather than a generic template. You'll also have opinions from using competitor products that should shape this.

**AI capabilities:** generating multiple layout/flow options fast, building working HTML/CSS prototypes directly instead of static mockups (which makes it easy to react to something real), applying established UX patterns and accessibility conventions consistently.

**Where collaboration matters most:** this is a strong iterate-together task — AI builds a working prototype quickly, you react ("this feels cluttered," "the chat should be more prominent"), AI revises, repeat. Much faster than a traditional design-review cycle, but the taste calls are still yours.

## 4. Data modeling & system architecture

Defining what a "trip," "itinerary item," "destination," and "user" actually are as data structures, and how the pieces (research assistant, itinerary builder, eventually search/booking) fit together technically.

**Skills/knowledge needed:** software architecture, database design, API design, foresight about what the schema needs to support later (multi-city trips, collaboration, bookings) without over-engineering the first version.

**Human strengths:** deciding how much to build for the future versus keeping Phase 1 simple is a judgment call with real cost implications; over-engineering early is a classic way to waste time on a project like this.

**AI capabilities:** proposing a solid, conventional schema quickly, spotting edge cases you might not think of (what happens to an itinerary item that's a flight with two legs and a layover in a different day?), and explaining trade-offs between different architectural choices clearly.

**Where collaboration matters most:** AI proposes the schema and flags the trade-offs; you decide how much future-proofing is worth the added complexity right now. This is a place where a quick back-and-forth avoids costly rework later.

## 5. AI research assistant design (conversation design, prompts, grounding, evaluation)

Designing how the assistant behaves: what it's good at, how it handles ambiguous requests, how it stays honest about what's a general guideline versus something time-sensitive that needs verification, and how you'll know if it's actually giving good travel advice.

**Skills/knowledge needed:** prompt engineering, conversation design, enough travel-domain knowledge to judge whether an answer is actually good, and an evaluation mindset (how do you catch it being confidently wrong?).

**Human strengths:** judging output quality against real travel knowledge and your own sense of what a "best time to visit Japan" answer should actually contain; deciding where the assistant should be conservative (visa rules, safety) versus more free-form (restaurant vibes); setting the tone/personality so it doesn't feel generic.

**AI capabilities:** drafting and iterating on system prompts, generating a wide set of test questions to probe edge cases, proposing grounding strategies (when to search the web vs. rely on general knowledge), and — importantly — this is a task an AI can meaningfully help evaluate another AI's output on, though a human should still do a final quality pass rather than trusting that self-check as the last word.

**Where collaboration matters most:** this is probably the single highest-leverage collaboration point in the whole project. You know what a good travel recommendation feels like; iterating on prompts and test cases together, with you doing spot-checks on real answers, is far faster than either building this alone — you'd take much longer without AI drafting prompts, and AI alone would drift toward generic, unverified-feeling answers without your taste as a check.

## 6. Frontend engineering & build

Actually writing the HTML/CSS/JS (or framework code, later) for the chat UI, itinerary builder, and overall site.

**Skills/knowledge needed:** front-end development, and for a static site specifically, enough to build something clean without a heavy framework.

**Human strengths:** knowing what "feels right" once it's running, catching subtle UX friction by actually using it, and providing direction when something needs a fundamentally different approach rather than a tweak.

**AI capabilities:** this is squarely AI's strongest zone in the whole project — writing clean, working code quickly, applying consistent patterns, fixing bugs, and iterating fast based on feedback. For a project at this scale, AI can realistically do the large majority of the actual code-writing.

**Where collaboration matters most:** AI builds and iterates, you test it as a real user would and flag what feels off. This is a fast loop, not a heavy one — you shouldn't need to review code line-by-line so much as react to the running product.

## 7. Backend, infrastructure & third-party API integration

Phase 2+: auth, database, hosting, and wiring up real providers — an LLM API for the research assistant, flight/hotel search (Amadeus, Duffel, Skyscanner), maps, and eventually affiliate booking APIs.

**Skills/knowledge needed:** backend development, API integration experience, and (this part matters) the ability to actually read and understand a specific provider's terms, rate limits, and affiliate agreement — these vary a lot and often require applying for access, not just reading docs.

**Human strengths:** signing up for developer accounts, agreeing to terms of service, and making business-relationship decisions (which flight API, whether to pay for a paid tier) are things only you can do, since they involve real commitments and sometimes real money. You're also the one who'll notice if an integration is quietly costing more in API fees than it's worth.

**AI capabilities:** writing the integration code once you have API credentials, reading provider documentation to figure out the right approach, and handling the tedious parts (error handling, rate-limit backoff, data normalization across providers with different response formats).

**Where collaboration matters most:** you handle account setup and any commercial terms; AI handles almost all of the actual integration code once credentials exist. Worth flagging now: several of these providers (flight/hotel APIs especially) have application or approval processes that take real calendar time, so this is worth starting early even before the code is ready for it.

## 8. Content, copywriting & brand voice

Microcopy, onboarding text, marketing copy, the assistant's personality/tone, error messages — all the words a user actually reads.

**Skills/knowledge needed:** copywriting, brand voice definition, and enough restraint to keep travel copy from reading like generic AI marketing filler ("Discover your next adventure!").

**Human strengths:** defining what the brand should sound like and catching when copy reads as generic rather than distinctive — this is a taste judgment, similar to visual design.

**AI capabilities:** drafting copy at volume once a voice is defined, maintaining consistency across many pages/screens, and generating variations to choose from.

**Where collaboration matters most:** you set the voice with a few examples of tone you like/dislike, AI drafts everything else against that reference and you edit rather than write from scratch.

## 9. QA, testing & AI quality evaluation

Making sure the site works (functional QA) and, separately, making sure the AI assistant's travel advice is actually good and not confidently wrong.

**Skills/knowledge needed:** general QA/testing discipline for the functional side; for AI evaluation specifically, the same domain judgment called out in section 5.

**Human strengths:** the final judgment on whether an AI-generated travel answer is actually correct and useful — this can't be fully automated away, especially for anything safety- or money-adjacent (visa requirements, cancellation policies).

**AI capabilities:** generating test cases at volume (edge cases, malformed inputs, unusual trip requests), writing and running automated functional tests, and doing a first-pass review of its own or another AI's answers to flag likely issues for human review.

**Where collaboration matters most:** AI generates a broad test matrix and does first-pass functional testing; you do spot-check review of AI-generated travel content, especially anything a user might rely on for a real decision (dates, costs, requirements).

## 10. Legal, compliance, trust & safety

Terms of service, privacy policy, handling of user data, affiliate/booking liability questions, and being upfront with users about what the AI can and can't be trusted for.

**Skills/knowledge needed:** enough legal literacy to know when you need an actual lawyer versus a template (payment processing and any real booking/checkout flow is where this gets serious — PCI compliance, refund/cancellation liability), and a clear stance on data privacy.

**Human strengths:** this is the task category where you should trust AI the least as a final authority. Contract terms, real liability exposure, and compliance obligations carry real consequences if wrong, and this is exactly the kind of high-stakes, legally consequential area where AI-generated guidance should be treated as a starting draft to run past a professional, not a final answer.

**AI capabilities:** drafting a reasonable first version of a privacy policy or terms of service, summarizing what a given affiliate program's terms typically require, and flagging obvious risk areas so you know what to ask a lawyer about.

**Where collaboration matters most:** AI drafts and explains, you (and eventually a real lawyer, once money/bookings are actually involved) make the call. Phase 1 (static prototype, mock data) has essentially no real legal exposure — this becomes important starting around Phase 2/3 when real user data and real bookings enter the picture.

## 11. Business development & monetization

Setting up affiliate relationships (Booking.com, Skyscanner, etc.), deciding on pricing for any subscription tier, and any partnership conversations.

**Skills/knowledge needed:** negotiation, relationship-building, and business judgment about what monetization approach fits the product without undermining user trust in the recommendations.

**Human strengths:** actual relationships and negotiations with affiliate programs or partners happen between people (or at least require a human signing up and being accountable for the account) — this isn't something AI can do on your behalf, though it can prepare you well for it.

**AI capabilities:** researching which affiliate programs exist and their commission structures, drafting outreach messages, modeling out pricing scenarios and revenue projections.

**Where collaboration matters most:** AI does the research and prep work (which programs to pursue, what to ask for, revenue modeling), you handle the actual sign-ups and any relationship-building.

## 12. Launch, growth marketing & ongoing iteration

Getting the first users, gathering feedback, and deciding what to build next based on real usage.

**Skills/knowledge needed:** basic growth/marketing instincts, community-building if you go that route, and the discipline to actually listen to feedback rather than just keep building.

**Human strengths:** reading real user feedback with nuance, deciding what feedback to act on versus ignore, and any direct community engagement (a Reddit post, a Discord, friends you ask to try it) that depends on you being a real person people can talk to.

**AI capabilities:** drafting launch posts and marketing copy, synthesizing feedback themes across many responses, and helping prioritize a backlog based on that synthesis.

**Where collaboration matters most:** AI helps you process feedback at volume and draft the next round of changes; you stay the one deciding what actually matters and doing the human parts of outreach.

## A few patterns worth naming

Looking across all twelve: the tasks where AI can essentially lead outright are the ones that are pure execution once direction is set — writing code, drafting copy at volume, generating test cases, doing first-pass research. The tasks that should stay human-led are the ones with real accountability attached — legal exposure, financial commitments, and relationship-building with partners or users. Nearly everything else is genuinely collaborative, and the pattern repeats: AI is excellent at generating a well-structured first pass or a wide set of options quickly, and you're the one whose judgment decides which of those options is actually right for this product. That's roughly the same division we've used for the two brainstorm docs so far, and it's a reasonable default rhythm for the rest of the project too.

## Suggested next step

Given this breakdown, the highest-leverage place to spend your own time next is probably section 5 (AI research assistant design) and section 1 (locking the Phase 1 scope) — both are judgment-heavy and everything downstream depends on them. Once those are set, I can move fairly independently on the Phase 1 static-site build (sections 3 and 6) and bring back something concrete for you to react to.
