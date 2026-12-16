# Reddit Restyle

old.reddit.com, redrawn to look and feel like reddit.com's mobile site, as a
userscript for Safari on iPhone ([Userscripts](https://github.com/quoid/userscripts)).
It's built for an iPhone mini on iOS 16, and it also works on an iPad or a
computer's window.

You keep old reddit's speed and your account, and lose its desktop layout,
ads and trackers. Listings, posts and comments, and profiles are drawn from
reddit's own JSON, fetched as you. Voting, joining, commenting, hiding,
reporting and blocking all go through old reddit's API. Pages it doesn't
draw yet (settings, messages…) come up broken on purpose, so it's
obvious what's missing.

This is a personal project, shared as is. It isn't affiliated with reddit.

## Screenshots

Taken on the mock (`npm run screenshots`): made-up posts, people and
pictures from test/fixtures, signed in as a made-up u/you.

<table>
  <tr>
    <td><img src="docs/screenshots/feed.png" width="250" alt="The front page"></td>
    <td><img src="docs/screenshots/subreddit.png" width="250" alt="A subreddit, with its banner and Join"></td>
    <td><img src="docs/screenshots/post.png" width="250" alt="A post and its comments"></td>
  </tr>
  <tr>
    <td align="center">Front page</td>
    <td align="center">Subreddit</td>
    <td align="center">Post and comments</td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/menu.png" width="250" alt="The menu: Home, Popular, All and your communities"></td>
    <td><img src="docs/screenshots/account.png" width="250" alt="Your account: profile, settings, dark mode, blocked domains, log out"></td>
    <td><img src="docs/screenshots/profile.png" width="250" alt="Someone's profile"></td>
  </tr>
  <tr>
    <td align="center">Menu</td>
    <td align="center">Account</td>
    <td align="center">Profile</td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/dark.png" width="250" alt="A post in dark mode"></td>
    <td colspan="2"><img src="docs/screenshots/wide.png" width="520" alt="The front page on a computer, with the sidebar"></td>
  </tr>
  <tr>
    <td align="center">Dark mode</td>
    <td colspan="2" align="center">A computer's window (1280px)</td>
  </tr>
</table>

## What works

Everything here is old reddit's own JSON and API, called as you with your
cookies (no API key, no OAuth).

What the statuses mean. **Works**: reads or draws something, in daily use
on the phone with nothing reported broken. **Untested
live**: the request matches old reddit's own code (reddit's open-source r2)
or reddit's API docs, and the automated tests pass, but those tests run
against hand-written copies of reddit's answers, not reddit itself, so it
hasn't been confirmed on reddit. Comment posting passed those tests while
broken on reddit (its copy of reddit's answer was wrong), which is why
nothing that sends something is marked Works until it's been tried.

| Feature | Status | Reddit endpoint |
| --- | --- | --- |
| Front page, Popular, All, subreddits (one or several: r/pics+funny) | Works | `/[r/name/][sort/].json` |
| Sorts: Best, Hot, New, Top (with its span), Rising | Works | same, with `?t=` |
| More posts (next page in place) | Works | same, with `?after=` |
| Subreddit header: banner, icon, members | Works | `/r/name/about.json` |
| Join, leave | Untested live | `POST /api/subscribe` |
| Your communities (strip, menu, sidebar) | Works | `/subreddits/mine/subscriber.json` |
| Media in the feed: pictures, galleries, reddit videos, gifs, link cards | Works | from the listing |
| A post and its comments, a comment's thread | Works | `/comments/id/….json` |
| Comment sorts: Best, Top, New, Controversial, Old, Q&A | Works | same, with `?sort=` |
| "N more replies" | Untested live | the page of the comment they're under, `.json` (`/api/morechildren` answers 403) |
| Search posts: all of reddit, or in a subreddit; by Relevance, Hot, Top, New, Comments, with a span | Untested live | `/search.json`, `/r/name/search.json?restrict_sr=on` |
| Search comments (the ones loaded) | Works | none: on the page |
| Pictures and gifs in comments | Works | from the comment's links |
| RedGifs in the feed: reddit's copy, else RedGifs' own player once tapped | Untested live | the listing's `preview.reddit_video_preview`; `redgifs.com/ifr/id` |
| A reddit video refused (403): its MP4 instead, else "can't be played" | Untested live | the listing's `fallback_url` |
| Vote | Untested live | `POST /api/vote` |
| Comment, reply | Fixed in 0.3.4, untested live (reddit's answer has no body or author: they come from what you sent) | `POST /api/comment` |
| Hide, unhide a post | Untested live | `POST /api/hide`, `/api/unhide` |
| Report, as reddit.com's: pills for what's happening (the chosen one's name beside Next or Submit), then its question as a list (a subreddit's rules by the reason each reports, and Custom response), a note where reddit asks, Submit; reddit's answer shown: accepted, or why not; block them after | Untested live | `/r/name/about/rules.json`, `POST /api/report` |
| Block, unblock someone | Untested live | `POST /api/block_user`, `/api/unfriend` |
| Block a site (this device only) | Works | none: reddit keeps no such list |
| Mute words: posts with one in their title or text don't show (this device only) | Works | none: on the page |
| Bot-likeness on posts ("Bot 12%"; tap it for why): a guess from the author's account (age, post vs comment karma, verified email, avatar, bio, name; suspended or gone), asked only for posts you scroll near, two at a time, each author kept on this device for a day | New in 0.3.6, untested live | `/user/name/about.json` |
| r/all filters: add (there, or a post's "…" on r/all), remove | Untested live | `/api/filter/user/you/f/all` (GET, PUT, DELETE) |
| Profiles: Overview, Posts, Comments; yours also Saved, Hidden, Upvoted, Downvoted | Works | `/user/name/about.json`, `/user/name/[tab]/.json` |
| Share | Fixed in 0.3.4, untested live: the phone's share sheet; if Safari won't open it, a sheet with the link and Copy link | none |
| Dark mode | Works | none: this device, or your system's |
| Your account (name, avatar), log out | Untested live | `/api/me.json`, `POST /logout` |
| Save, unsave | Not yet | |
| Edit or delete your posts and comments | Not yet | |
| Posting (submit) | Not yet | |
| Messages, inbox, notifications | Not yet (old reddit's page, broken) | |
| Settings | Not yet (old reddit's page, broken) | |
| Moderation | Not planned | |

## Install

You need the free [Userscripts](https://github.com/quoid/userscripts)
app, turned on in Safari and allowed on old.reddit.com.

1. In Safari, open **https://alejandromaka.github.io/reddit-restyle/**.
2. Open each of the two scripts linked there, then tap **AA** (or the puzzle
   piece) → **Userscripts** → **Install**:
   - **reddit-restyle.user.js**: the restyle.
   - **reddit-blocker.user.js**: keeps old reddit's own scripts and stylesheets from loading.
3. Open old.reddit.com.

## Updating

Nothing updates on its own. When you open the Userscripts popup, it checks
whether a newer version is published and offers it. It installs only when
you tap **Update**.

## As a Safari extension (trial)

The same restyle can also be built as a Safari Web Extension: one install,
no Userscripts app, and Safari starts it before old reddit's own code
loads. Its network rules are the same ones as Reddit Blocker's
(src/blocker.json). It needs a Mac with Xcode, and an Apple ID. A free
Apple ID works, but the app it installs stops after 7 days until you run it
from Xcode again. A paid developer account ($99 a year) makes installs last
a year.

Once:

1. Install Xcode from the Mac App Store and open it once.
2. In Xcode → Settings → Accounts, add your Apple ID.
3. `npm ci`, then `npm run safari`. It builds the extension and opens an
   Xcode project in `safari/` (not in git: Xcode writes your team into it).
4. Plug the iPhone into the Mac and tap Trust on it. Then on the iPhone:
   Settings → Privacy & Security → Developer Mode on (the switch only shows
   up once Xcode has seen the phone; it restarts). Wait until it shows in
   Xcode → Window → Devices and Simulators, and pick it as the run destination.
   (A free Apple ID can only sign for a device Xcode has seen: sign before
   this and you get "Your team has no devices".)
5. In Xcode, pick each iOS target → Signing & Capabilities → Team: your
   Apple ID.
6. Run (⌘R). The first time, on the iPhone: Settings → General → VPN &
   Device Management → trust your Apple ID.
7. Settings → Safari → Extensions → Reddit Restyle: on, and allow
   old.reddit.com. Turn the two userscripts off in Userscripts.

### Updating the extension

The extension keeps itself on the latest version: every time an
old.reddit.com page opens, it checks GitHub Pages (the same files the
Publish workflow puts there for the userscripts, at most once a minute). A
newer restyle is saved on the phone and runs from the next page you open;
newer Reddit Blocker rules replace the built-in ones. If the check fails
(no connection, Pages down), the last saved version keeps running, or the
one built into the extension. So after a merge to main, open old.reddit.com,
then open it again a moment later. To see which version ran: `<html
data-restyle-from>` in Web Inspector.

Xcode is still needed for two things: with a free Apple ID, Run (⌘R) at
least once a week so the app keeps working, and after a change to the
extension itself (its manifest or src/extension/), `npm run extension` and
Run. A version built on the Mac with a newer package.json version than the
one published wins over the published one, so a branch can still be tried
that way.

## Privacy

There are no analytics, no API key and no server of ours. The script talks
only to reddit (as you, with your own cookies). The Userscripts app itself
checks GitHub Pages for updates when you open its popup; the Safari
extension checks it when an old.reddit.com page opens. What you block or choose on this device (blocked sites,
muted words, dark mode) stays in Safari's storage for old.reddit.com. So do the last few
pages you left, for going back to them: in that tab only, gone when it's
closed.

## Development

```
npm run watch      # rebuild on every change (into the iCloud folder, if there is one)
npm run check      # typecheck, test, build
npm run bundle     # the build, plus what's published (dist/): reddit-restyle.user.js,
                   # reddit-blocker.user.js (with update URLs), index.html
npm run mock [path] # a WebKit iPhone mini on a mock old.reddit.com (fixtures), reloading on every build;
                    # MOCK_WIDTH=1280: a computer's window
npm run screenshots # the README's pictures (docs/screenshots/), on the mock; after a build
                    # (MOCK_BROWSER=chromium where there's no WebKit)
```

The build writes `Reddit Restyle.user.js`, which carries its own stylesheet,
and `Reddit Blocker.user.js` to dist/, and to the Userscripts app's iCloud
folder when that exists (`REDDIT_RESTYLE_OUT` picks another). Keep only
one copy of the restyle installed (the published one or the folder's): if
both are in, the first to start wins.

Every push to main publishes to GitHub Pages (.github/workflows/publish.yml;
Pages on, with GitHub Actions as its source). The published copies carry
`@updateURL`/`@downloadURL` (this repository's Pages, or
`REDDIT_RESTYLE_SITE`) and a version ending in the workflow's run number, so
each publish reads as newer to the Userscripts app.

### How it works

On the pages it owns, the script removes reddit's CSS and every reddit
script (ads and trackers with them) as the HTML parses, and draws the page
itself from reddit's own JSON: the same address with `.json` added, fetched
as you (your cookies), so your subscriptions and settings apply. No API key:
reddit closed self-service API access in November 2025.

Userscripts injects the script only after the HTML's head is parsed, too late
to stop what's there, so old reddit's own JS bundle and stylesheets are
blocked at the network instead (Reddit Blocker: Safari's
declarativeNetRequest, through Userscripts; rules in src/blocker.json, picked
up when a Safari window regains focus). Old reddit's own pages can't work
without them, on purpose: every page we don't draw yet comes up broken, so
what's missing shows. Nothing redirects, nothing falls back.

### Layout

```
src/
  main.ts            entry: shell → page set-up (at document start)
  blocker.json       network rules: old reddit's own scripts and CSS never load
  shell/
    pages.ts         owned pages, by path
    blocker.ts       takes over an owned page: reddit's CSS and scripts out,
                     the viewport fixed, our root in place of reddit's markup
  core/
    store.ts         createStore: a page's state (Preact draws from it)
    http.ts, text.ts, theme.ts (light or dark), domains.ts (sites you block),
                     words.ts (words you mute)
    html.ts          reddit's rendered markdown, rebuilt safe, with our classes
  pages/<page>/      listing (the front page, subreddits), post (a post and its comments)
    contract.ts      reddit's requests and answers (its JSON), read into our
                     types
    types.ts         state and actions
    reducer.ts       pure: state + action → state
    effects.ts       network → actions
    index.tsx        set-up: the first request, then mount and draw
    views/           Preact components: our markup from the state (utility
                     classes); DOM events → actions
  account/           you on reddit (me.json: name, avatar, modhash); vote,
                     join, leave, comment, block, log out
  nav/               what every page shares: its frame (strip, bar, search, sidebar,
                     column), the menu, your account, your communities, and
                     their data (chrome.ts)
  components/        ours, reused anywhere (Preact): busy (the one loader),
                     icon, logo, avatar, sheet (slides over the page: the
                     menu, your account); ui.ts: recipes (utility bundles) and cx
  styles/            index.css @imports tokens → base → utilities; nested,
                     flattened by the build for iOS 16
    utilities.css    our markup's classes: Tailwind's names, rr- prefixed
test/                reducers as pure functions; contracts on saved JSON
                     (test/fixtures); pages in jsdom
docs/
  reddit-vars.json   www.reddit.com's CSS variables (light), where the tokens
                     come from; reddit-vars.js captures them again
```

### Pages

- **listing**: the front page, Popular, All and subreddits (several too:
  r/pics+funny), by sort (a dropdown: Best on the front page, Hot, New, Top
  with a second for its span, Rising). Under the bar, a subreddit's header
  as reddit.com has it: banner, icon, name and members (its about.json),
  with Join or Joined (tap to leave); wider than a phone, a taller rounded
  banner with a big icon over its edge and the name large; the front page,
  Popular, All and several subreddits at once have none. A search's
  results (/search/?q=…, /r/name/search/?q=…&restrict_sr=on: reddit's
  search.json) are a listing too, under their words and where they looked
  (all of reddit, or the subreddit only, the other a tap away), by
  Relevance, Hot, Top, New or Comments, with a span. More posts loads
  the next page in place. Each post: its subreddit with its icon (a listing
  of several) and its author, and its media, as
  reddit.com's feed: a video (reddit's own, or a gif) plays where it is
  (nothing of it loads until played; reddit's own are HLS, which Safari
  plays itself, and Chrome or Brave through hls.js, fetched then from
  jsDelivr, pinned and checked by its hash: core/hls.ts); pictures (one, or a gallery to swipe
  through) open big when tapped (components/lightbox.tsx); a link's card
  opens the link (an outside video: ▶; RedGifs plays here: reddit's copy
  of it, else RedGifs' own player, loaded only once tapped). A stream reddit
  refuses (403) gives way to its MP4 (no sound), else says it can't be
  played. Else its text's opening. NSFW too;
  none for spoilers. Only its title and its comments open its page: a tap
  anywhere else on it (its media, its text) doesn't.

What you do (vote, join, leave, block) shows at once and goes to old
reddit's own API as you (src/account: /api/vote, /api/subscribe,
/api/block_user, with your modhash from /api/me.json); one reddit refuses
goes back, and the console says why. Blocking someone (Block u/name in a
post's or comment's "…", or Block on their profile; asked first) turns
their posts into a line with Undo and folds their comments, marked Blocked
(as reddit says, too); Unblock is in the same places. Blocking a site (Block
site.com in a link post's "…") is this device's (core/domains.ts: reddit
keeps no such list): its posts, and its subdomains', turn into a line with
Undo, and from then on are left out; your account's Blocked Domains lists
them, each with Unblock. Muted words are this device's too
(core/words.ts): in your account's Muted Words you add a word or a phrase,
and a post with it in its title or text, as a whole word in any case
(cat, not category), is left out of listings and profiles, with no line;
each is listed with Unmute. A post you open still shows.

- **post**: a post and its comments (or one comment's thread), as
  reddit.com's: where, when, who, Join; its title, tags and all of it (text,
  a gallery to swipe, a video Safari plays, a link); votes, comments, Share.
  Then "Join the conversation" (your comment), Sort by (a dropdown: Best,
  Top, New, Controversial, Old, Q&A) and Search Comments (the loaded ones),
  then the comments along their threads: votes, Reply (a box under it), ⊖
  to fold; "N more replies" loads them, a thread too deep continues on its
  own page. Text and comments are reddit's markdown, rebuilt safe
  (core/html.ts): spoilers stay hidden until tapped. A comment's link to a
  picture (reddit's own, or any https picture file) shows the picture in the
  comment, loaded only as it nears the screen (reddit's: a phone's width of
  it, its room kept before it comes); a tap opens it big. A gif with a video
  of itself (reddit's, Giphy's, imgur's .gifv: a fraction of the gif's size)
  is that video, muted and looping, loading and playing only while it's on
  screen (components/markdown.tsx); reddit's markdown for comment media, if
  old reddit leaves it as written (![gif](giphy|id)), shows it too.

On top, as old reddit has it, a strip: Home, Popular, All, then your
communities (favorites first, A–Z, fetched alongside the page's posts), side
by side, swiped for more; it scrolls away. Under it the bar, which stays, as
reddit.com's: ☰ slides in the menu under it (the same, as a list; ☰ again
closes it), our wordmark ("restyle", not reddit's logo) goes home, search
(on a phone 🔍 opens the field over the bar, with Cancel; wider, it's always
there; in a subreddit it starts in it, a chip whose × or ⌫ makes it all of
reddit's; Enter goes to the results), and your avatar opens your account
(a sheet from the bottom on a phone, a dropdown on a wide screen): View
Profile and Settings (old reddit's pages, which break until we build them),
Dark Mode (this device remembers it; else your system's), Blocked Domains,
Muted Words, Log Out. The page
is a column (732px, as reddit.com's) centered in the window; on a screen
1024px and up (an iPad mini across, 1133px) the menu is also a sidebar,
always there, at the left edge: from 1280px over the column's margin, and
narrower the column moves over beside it.

### Rules

- Styles: utility classes only (`rr-` prefix, Tailwind's names), values from
  tokens; bundles that repeat are recipes in components/ui.ts. No component
  or BEM classes, no IDs in our markup.
- Look: www.reddit.com's own. Tokens take its values under its variable
  names (docs/reddit-vars.json), so colors read `rr-text-neutral-content-weak`,
  `rr-bg-secondary-background`, as reddit's do.
- Views: Preact, written as if eslint-plugin-react and react-hooks were on:
  stable keys, complete effect dependencies, no components inside
  components, children and compound components over components as props.
- One loader: components/busy (a ring in reddit's loader color).
- Keep it personal: no bulk fetching, no automated actions.
