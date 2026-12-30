# Sovkora — information architecture

> How Sovkora's menus are organised on every surface, who each one serves, and why. One structure, the same words on
> the public site, the signed-in web app, the phone and the Mac. Feedback:
> [Discussion #182](https://github.com/krizaka/orazaka/discussions/182).
>
> The public bar and the home follow the boards approved on 2026-12-24 (krizaka-internal#3339): logo · **The Studios** ·
> **Packs**, the theme and the language on the right. This document says why, and adds the signed-in app.

## 1. Who comes, and what for

| Audience                                                                                          | Arrives on                                           | Top jobs                                                                                      | Where the answer is                                                         |
| :------------------------------------------------------------------------------------------------ | :--------------------------------------------------- | :-------------------------------------------------------------------------------------------- | :-------------------------------------------------------------------------- |
| **Evaluator** — a developer or an ops lead at a firm judging a self-hosted, sovereign AI engine   | the public site, from a referral, LinkedIn or GitHub | _What does it do? Does it run on our hardware? Which models? Is it real?_                     | Product ▾ (How it works, Models, Demo) · Platforms ▾ (Self-host) · Docs     |
| **Business user** — a firm that runs Studios and packs (contract review, Loi 25, image and video) | the public site, then the app                        | _What can it do for my trade? What does a run cost?_ then _run it, follow it, get the result_ | Product ▾ (Studios, Packs) → the app: Studios, Jobs, Usage & credits        |
| **Krizaka's own products** — Yomizaka and Akinaza using Sovkora as a service                      | the docs (API, packs, CLI)                           | _How do I call it, with which pack, under which limits?_                                      | Docs                                                                        |
| **Signed-in user** (today: QA accounts only, sign-up closed)                                      | the app                                              | chat, run a Studio, follow jobs, install packs, watch usage and credits, change settings      | the rail: Home · Studios · Chat · Jobs · Packs · Usage & credits · Settings |

Sources: the landing and docs issues of `orazaka-web-client` (#72, #74, #75, #85, #88, #89, #90), the pack catalogue work
(`orazaka-packs#16`), the locomotive decision (Sovkora for Québec firms and SMEs, Yomizaka as the showcase).

## 2. The public site

```
Sovkora   The Studios   Packs                                 theme  language  (dev only: Sign in)
          │             └ /catalogue  → what is coming and what the packs made, then the packs offered today
          │               └ /catalogue/<pack>  → its recorded result, only for a pack that has one
          └ #studios    → what the Studios made, on the home
footer: Home · Packs · Documentation — Contact · Krizaka — the legal line
```

- **One page file per page**: `src/app/page.tsx` and `src/app/catalogue/page.tsx` serve the dev app and the export of
  www.sovkora.com (`apps/web/scripts/public-routes.mjs`; its test names a second version). A signed-in user gets the
  dashboard at `/`: the proxy rewrites it (`src/proxy.ts`).
- **`/catalogue`, not `/packs`**: `/packs` is the signed-in « Plan & packs »; a visitor of it is sent to `/catalogue`.
- **What offers a result leads to one**: « See the result » and the dots of the home are links to `/catalogue/<pack>`: the piece, its sentence, its model
  and its time (`apps/web/src/features/landing/utils/pack-results.ts`). A pack without a recorded run has no line, no dot and no address.
- **One main action**: « Contact us », the form on krizaka.com. Sign-up is closed, so the public pages offer no account,
  no price, no download, no setup step and no link to the code.
- **One item lit**: Packs on `/catalogue`, nothing on the home.
- **Phone**: the theme and the language stay in the bar; the panel holds the two entries and, on dev, the sign-in.

Source of truth: `apps/web/src/features/landing/utils/site-nav.ts` (the bar, the panel and the footer of the dev pages);
tests: `LandingNav.test.tsx`, `nav-shape.test.ts`, `public-routes.test.ts`.

## 3. The signed-in app — web, phone, Mac

### Before

```
rail:   [mark] Dashboard · Chat Sessions · Studios · Packs · Task History · Credits · (Admin Panel) … Log out
header: [mark] Sovkora  [sovereign]                    EN▾  theme  bell  [name + avatar → /profile]
palette (⌘K): the same list again, in its own words
phone tabs: Studios · Chat · Jobs · Profile
```

Problems: three names for the same places (Chat Sessions / Chat, Task History / Jobs, Credits / Usage, Profile /
Settings); the rail, the palette and the phone each with their own list; Sign out on the rail, the account behind a bare
link; the language as a third control in the header.

### After

```
rail (desktop) / drawer (phone web):
  Home · Studios · Chat · Jobs · Plan · Usage & credits
  ───
  Settings · (Admin, admins only)
header: [≡ phone] [mark] Sovkora  [sovereign]                 theme  bell  [avatar ▾]
                                                                           ├ avatar · name · e-mail
                                                                           ├ Language: English / Français
                                                                           └ Sign out
⌘K palette: the rail's sections, same words, same order
phone tabs (Expo):  Studios · Chat · Jobs · Settings
Mac (Tauri): embeds the web client — the same rail and user menu
```

- **One list** — `orazaka-web-client/src/core/config/app-sections.ts` — read by the rail, the drawer and the palette;
  the phone's tabs are the same list without Home, Plan and Usage, in the same order and words.
- **Where you work on the rail, who you are under the avatar**: nothing appears in both (Settings is on the rail, Sign
  out only in the user menu).
- **Gallery is not a section**: the results of your runs are in Jobs (its gallery view); one concept, one place.
- **Automation** (`/automation`, connectors and approvals) is reachable by URL only today; it joins the rail (or
  Settings › Connectors, as on the phone) when it leaves preview — a decision for the automation work, not for this pass.
- **URLs kept** (`/dashboard/jobs`, `/billing`, `/profile`): renaming them to `/jobs`, `/usage`, `/settings` with 308s is
  a follow-up once the run-progress work on the Jobs page (#85/#86) has landed, to avoid two sessions moving the same
  files.

Tests: `Sidebar.test.tsx` (order snapshot, one section current per route, no Sign out on the rail),
`Header.test.tsx` (avatar first, the menu's content, nothing the rail holds), `AppCommandPalette.test.tsx`,
the phone's `app.test.tsx` / `app.fr.test.tsx` (the Settings tab).

### Studios and « Plan & packs » (2026-10-20)

What is true in the code: a **plan** (krizaka-billing) grants monthly credits and `studio.*` entitlements; a **pack**
(the Studio catalogue, priced by billing) bundles Studios, a toolkit pack is had through the plan, a vertical pack is
added to the account; a **Studio** is open when billing or an operator grant allows its entitlement key; an
**installation** exists for vertical Studios only, pinning a version and keeping the Studio's settings. For one person
a Studio is in one of four states, all decided by the server: Ready, Needs a pack, Not on your plan, Not checked
(billing down).

```
/studios  [Free plan · 500 credits a month · 28 Studios ready · 5 more …          Plan & packs]
          [Search 33 Studios      ] [All 33 | Ready 28 | Get more 5] [All trades ▾]
          Creative 8
            Golden hour          Included in your plan · …        Ready          [Run]
            Creator suggestions  Data & analytics pack, CA$49.00  Needs a pack   [Get pack] → drawer ?pack=
          General 14 …
/packs    Plan & packs: Your plan · Your packs · More packs, one line each, Details → the same drawer
```

- **One list, plan on top**: the three questions in order on one screen (what my plan gives, what runs now, what else
  exists and how to get it), filters in the address (`?q=`, `?show=`, `?trade=`, `?pack=`).
- **No Install step**: a vertical Studio is installed by its first run; only a Studio whose blueprint declares settings
  asks them once (« Set up »). Upgrades stay explicit (ADR-034 §5).
- Mockups and the option not taken (two tabs, Ready / Get more grouped by pack): the PR orazaka-web-client#192.

## 4. The home page — results first

The home shows our films and what the Studios made before it explains anything. One section per question, in the visitor's order:

| #   | Question             | Section                        | Proof on screen                                                                                                                                                                                                                                                                                                                                                           |
| :-- | :------------------- | :----------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | What do I get?       | `HomeHero`                     | one carousel: a silent loop of the brand film, then our films and what Sovkora made in turn, each with its credit; our films in 1920 pixels from a window of 1024, in 1280 below, upright on a phone; there the carousel comes right under the title, whole in the first screen, and the introduction after it; a button on the brand film opens it whole, with its sound |
| 2   | What do you film?    | `OurFilms` (`#films`)          | our two films in one row, each whole with its sound behind a press; then `Techniques` (`#techniques`): silent excerpts named by what they show. Credited as ours                                                                                                                                                                                                          |
| 3   | What comes next?     | `CinematicPack` (`#cinematic`) | the mock-up of the cinematic pack and of its export, said to come soon, with nothing to press                                                                                                                                                                                                                                                                             |
| 4   | How does it work?    | `HowItWorks`                   | words: start with a sentence, choose the model, see what happened                                                                                                                                                                                                                                                                                                         |
| 5   | From what?           | `StudioResults` (`#studios`)   | three real results of a night in Montreal, one at a time: the sentence given, large, then the image or the video it gave; a link to the packs                                                                                                                                                                                                                             |
| 6   | Where do I use it?   | `Everywhere` (`#apps`)         | a real capture of the phone app; the Mac app in words, with its state                                                                                                                                                                                                                                                                                                     |
| 7   | Is it used?          | `#at-work`                     | one fact                                                                                                                                                                                                                                                                                                                                                                  |
| 8   | What does it not do? | `#limits`                      | three plain lines                                                                                                                                                                                                                                                                                                                                                         |
| 9   | How do I ask?        | `#contact`                     | the one action, and the state of the product                                                                                                                                                                                                                                                                                                                              |

Rows 6 to 8 are folded on a phone (`FoldedSection`, a native `<details>`): the text stays in the page, and a link to a section opens it. From
`40rem` they are plain sections.

Honest media: every picture is an entry of `apps/web/content/media-registry.json` (`pictures`) with its files on the CDN. A
result, or a section, without its real files is not drawn: no placeholder. Each entry declares its `credit`: a film of ours
is « Our film », never « Created in Sovkora », and a mock-up says it is coming. Nothing waits for a scroll to appear, and under
reduced motion the recordings stay stills.

## 5. /desktop — Sovkora for Mac

One sentence (run it here, or connect it to your workspace) and the app in a macOS window; **one** Download with its
facts quiet and the SHA-256 in « Verify the download »; « First launch » in three steps (the build is not yet signed
by Apple) with the quarantine fix folded in a `bash` block; the two modes and the folder scope; the services « Start »
brings up (from the CLI's own start phases); troubleshooting (Run doctor, logs). Removed: a drawn « showcase » with
figures nothing measured (« 0.8 ms vs 19 ms », « 18.4 tok/s ») and jargon (« studio sagas », « Metal acceleration »).

## 6. Decisions

| Decision                                                                | Problem                                                                                                      | Principle                                                                                                                                                                              | Refused                                                                             | Cost                                                          | Signal we are wrong                                                             |
| :---------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :---------------------------------------------------------------------------------- | :------------------------------------------------------------ | :------------------------------------------------------------------------------ |
| One list of sections for rail, palette and phone                        | the same place under three names                                                                             | Consistency and standards (Nielsen 1994); the same word everywhere builds one mental model (Norman, _The Design of Everyday Things_, 2013)                                             | separate per-surface wording                                                        | Studios moves before Chat on the web rail (the phone's order) | users of both surfaces look for « Profile » or « Task History »                 |
| Results first, two entries in the bar                                   | a page that explained the platform before it showed anything it makes                                        | Show, then tell; Hick's law — choice time grows with the number of options (Hick 1952)                                                                                                 | menus by product, platform and docs for a site with two pages                       | the documentation is one click away, in the footer            | visitors ask « what is it? » after the first screen, or never open Packs        |
| Account under the avatar, sections on the rail                          | Sign out on the rail, language as a third header control                                                     | Spatial memory — controls in conventional places (Fitts' law on corners; Jakob's law, Nielsen 2000)                                                                                    | a Settings entry in both the rail and the menu                                      | the language is one click deeper in the app                   | people ask where to sign out or change the language                             |
| One Studio list with its state and one action per row, pack in a drawer | a 2-column grid of cards, three per screen; nobody could tell installed from available from « needs a pack » | Visibility of system status and recognition over recall (Nielsen 1994); information scent, each row says what you get and what it costs (Pirolli & Card, _Information Foraging_, 1999) | two tabs Ready / Get more (the same Studio in two places depending on what you own) | the cards' descriptions are one truncated line                | people search for a Studio and open the wrong trade, or never open « Get more » |

_Owner: the UX lead session. Change a section here first, then in `site-nav.ts` / `app-sections.ts` and the phone's tab
bar, in the same pull requests._
