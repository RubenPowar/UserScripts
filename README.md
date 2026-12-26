# Userscripts

Personal userscripts for Safari on macOS and iOS, run through the [Userscripts](https://apps.apple.com/app/userscripts/id1463298887) app. Each script is a single self-contained `.user.js` file with no build step and no dependencies.

| Script | Version | Runs on | What it does |
| --- | --- | --- | --- |
| [**rp·tunnel vision**](#rptunnel-vision) | 1.23 | `www.youtube.com`, `m.youtube.com` | Strips YouTube down to search, the video and its description. Removes Shorts, comments, live chat, suggestions, the home feed and most of the chrome around the player. |
| [**rp·instavision**](#rpinstavision) | 0.14 | `www.instagram.com` | Limits Instagram to the people you follow. Removes ads, suggested posts and the endless Reels feed, and reduces Explore to its search bar. |
| [**CamelButton**](#camelbutton) | 1.2 | Amazon (UK, US, DE, FR, ES, IT, CA, AU) | Adds a 🐪 button next to the price on Amazon product pages that opens the product's price history on CamelCamelCamel. |

---

## Contents

- [Installation](#installation)
- [rp·tunnel vision](#rptunnel-vision)
  - [Settings](#settings)
  - [What it hides on desktop](#what-it-hides-on-desktop)
  - [What it hides on mobile](#what-it-hides-on-mobile)
  - [How it works](#how-it-works)
  - [Known limitations](#known-limitations)
  - [Debugging a broken selector](#debugging-a-broken-selector)
- [rp·instavision](#rpinstavision)
  - [Settings](#settings-1)
  - [What it changes](#what-it-changes)
  - [How it works](#how-it-works-1)
  - [Known limitations](#known-limitations-1)
- [CamelButton](#camelbutton)
- [Working on these scripts](#working-on-these-scripts)
- [Version history](#version-history)

---

## Installation

### macOS

1. Install **Userscripts** from the Mac App Store.
2. Open the Userscripts app and set its scripts folder to this directory.
3. In Safari, go to **Settings → Extensions** and enable **Userscripts**.
4. Under the extension's website permissions, allow it on `youtube.com`, `instagram.com` and the Amazon domains you use, or on all websites.
5. Reload any open YouTube, Instagram or Amazon tabs.

### iOS and iPadOS

1. Install **Userscripts** from the App Store.
2. Open the app and point it at this folder. Keeping the folder in iCloud Drive lets the Mac and the phone share the same files.
3. Go to **Settings → Apps → Safari → Extensions → Userscripts**, turn it on, and allow it on the relevant sites.

### Keeping the files on disk

If this folder lives in iCloud Drive, macOS may offload the scripts to save space, and Userscripts can't load a file that isn't downloaded. In Finder, right-click the folder and choose **Keep Downloaded**.

---

## rp·tunnel vision

`rp-tunnel-vision.user.js`

YouTube is built to keep you watching. This script removes the parts of the page that exist to pull you onto the next video, so you can find what you came for, watch it and leave.

What stays:

- The search bar
- The video player
- The title, channel and subscribe button
- The like count
- The description
- Your subscriptions feed, untouched
- Panels you open on purpose, such as Ask and the transcript

Where something has been removed, the script shows a short message in its place: **Focus, Ruben!**

The script started life as a Safari App Extension with a popup of switches (versions 1.0 and 1.1). From version 1.2 it is a userscript, which needs no Xcode project, no signing and no rebuilding.

### Settings

Settings are constants at the top of the file. Edit them and save; the change applies on the next page load.

```js
const SETTINGS = {
  comments: true,   // hide comment sections and live chat
  suggested: true,  // Shorts, suggestions, action buttons, top bar, sidebar menu
  homepage: true    // search-only home page
};
```

| Setting | Scope | Effect |
| --- | --- | --- |
| `comments` | Video pages | Hides the comments section, the live chat on streams, and the teaser cards that link to either. |
| `suggested` | Everywhere | Hides Shorts, suggested videos (beside, below and inside the player), the share and save buttons, the top-bar extras and most of the side menu. |
| `homepage` | Home page only | Replaces the recommendation feed with the "Focus, Ruben!" message, leaving search as the way in. |

None of the settings affect the subscriptions feed, except that Shorts are removed from it when `suggested` is on.

### What it hides on desktop

**`comments`**

| Element | Notes |
| --- | --- |
| Comments section | Including the empty section wrapper that would otherwise leave a gap. |
| Live chat | Hidden wherever YouTube puts it: the right-hand column on a wide window, under the video on a narrow one, and beside the player in theatre mode. |
| Live chat and comments teaser cards | The "Live chat · Open panel" card beside the description. The description widens to fill the row. |
| Empty chat slot in theatre mode | The 550px column reserved for the chat beside a theatre-mode player. The video expands to full width. |
| Fixed-panel layout spacer | In YouTube's experimental fixed-panel layout, the invisible block that keeps the floating chat off the video. |

**`suggested`**

| Element | Notes |
| --- | --- |
| Shorts | Home page shelves, search results, channel tabs and the Shorts entry in the side menu. |
| Sidebar suggestions | The "Up next" list, related-video shelves, playlist panels and the donation shelf. |
| End screens | End cards, the video wall and the autoplay countdown. |
| Overlays inside the player | The end-of-video grid, the pause overlay, "More videos" and the suggestions panel. The last frame and the controls stay. |
| Sponsored sidebar panel | The ads panel YouTube opens in the sidebar in theatre mode. |
| Action bar | Share, Save and the "⋯" menu are removed. Dislike is removed (YouTube exposes no dislike count), and the like button becomes a plain, non-interactive count. |
| Top bar | Create and Notifications. |
| Side menu | Trimmed to Home, You (History, Playlists, Watch later and so on) and Subscriptions with your channels. Shorts, Movies & TV, Music, Live and More are hidden, and so is anything YouTube adds later. Shorts also goes from the slim icon rail. |

When the right-hand column is left with nothing in it, it collapses to zero width and the player grows to take the space. It reappears the moment you open a panel such as Ask or the transcript.

**`homepage`**

| Element | Notes |
| --- | --- |
| Recommendation grid | Replaced with "Focus, Ruben!". |
| Filter chips | The topic bar above the feed. |

### What it hides on mobile

On `m.youtube.com` every rule is scoped to the page it belongs on, using the URL. Mobile YouTube uses the same building blocks for the home page and the subscriptions feed, so this is the only reliable way to clear one without breaking the other.

| Setting | Page | Hidden |
| --- | --- | --- |
| `suggested` | Every page | Shorts shelves and items, and the Shorts tab in the bottom bar. The remaining tabs close up evenly. |
| `suggested` | Video | Suggested videos and topic chips under the player, plus any empty placeholder sections. |
| `comments` | Video | The comments card and its input box. |
| `homepage` | Home | The feed and filter chips. |

On a video page, "Focus, Ruben!" appears under the like and share row. On the home page it sits below the top bar, with a background that follows the system light or dark appearance.

**Title stays put.** On a phone, the player is pinned to the screen and the page scrolls underneath it, which slid the title out of sight. With comments and suggestions hidden, the script pins the title, buttons and message to the screen too, directly below the player. It unpins them when they don't fit, for example in landscape. Dragging up does nothing, because the page would move behind the title. Dragging down is left to Safari for pull to refresh.

**No drag to fullscreen.** Pulling down from below the video can send it fullscreen, and breaks the layout if the video hasn't loaded. So can dragging on the video in YouTube's own player. The script blocks both. Taps, progress bars and swiping out of fullscreen are left alone, and so are drags on Apple's player, which the Vinegar extension swaps in.

### How it works

**Styles, not deletion.** Almost everything is hidden with one injected `<style>` element using `display: none !important`. Nothing is removed from the page, so YouTube's own scripts keep working, and turning a setting off restores the element on the next load. A `MutationObserver` puts the style element back if YouTube's page rebuilds drop it.

**Separate desktop and mobile rule sets.** Desktop YouTube is built from `ytd-*` custom elements and mobile from `ytm-*`. The two share almost no selectors, so the script picks a rule set from the hostname.

**Page detection by URL.** `getPageType()` classifies the page from `location.pathname` as `home`, `video` or `other`. On mobile this is the only signal available, because the home page and the subscriptions feed have identical markup.

**Navigation polling.** YouTube is a single-page app: moving between videos changes the URL without loading a new page. A 300ms interval watches `location.href` and re-applies the rules after each navigation. Earlier versions used a `MutationObserver` for this and missed navigations.

**Collapsing the empty sidebar.** `watchSidebar()` checks the right-hand column on every tick and when it resizes. If none of its children has any height, it adds the class `rp-tv-empty`, and CSS collapses the column to zero width. The check looks at the children rather than the column itself, because on livestreams Safari gives the empty column a height of its own. The column is collapsed with `width: 0` rather than `display: none`, so anything that opens inside it still has a measurable height and reopens it.

**Resizing the player.** The player sizes its video with JavaScript and only recalculates when the window resizes. `nudgePlayer()` watches three things: theatre mode, the chat slot and the sidebar. When any of them changes, it fires a `resize` event so the video grows into the space that was freed.

**Filtering the side menu by name.** YouTube draws the menu as one flat list, and the Shorts entry has no link to match. `filterGuide()` reads each entry's label every 300ms and keeps only those in `GUIDE_KEEP`, plus links to channels.

**Blocking drags.** Fullscreen gestures are worked out from `touchmove` and `touchend`. The script listens on `window` in the capture phase and keeps those from the rest of the page during a drag. Safari still sees the drag, so scrolling and pull to refresh work, and taps go through as normal.

**Theatre mode and the fixed-panel layout.** In theatre mode, and in an experimental layout some accounts are served (`ytd-watch-flexy[using-fixed-panel]`), YouTube reserves room for a chat panel even when no chat is showing. It does this with an empty slot beside the player, padding on the row below it, and an invisible spacer element. The script removes each of these, but only when no real panel is open, so Ask and transcripts still get their space.

**Warning when YouTube changes.** Every five seconds the script looks for signs that a rule has stopped matching: the title block or side column is missing, four or more suggested videos are showing on a video or home page, or the side menu has no Home entry. If a problem lasts three checks in a row, a note appears at the bottom of the page. It shows at most once a day; tap it to dismiss.

### Known limitations

- **YouTube changes its markup.** Selectors are tied to YouTube's element names and attributes, and YouTube renames things and runs layout experiments that differ between accounts and browsers. When something reappears, a selector has stopped matching. The script shows a note when it notices (see below), but can't catch every change. See [Debugging a broken selector](#debugging-a-broken-selector).
- **Some matches use English labels.** Share, Save, Create, Comments and Live chat are found by their `aria-label`, and side menu entries by their name. If YouTube is set to another language, the buttons will show, and side menu entries you want to keep may be hidden.
- **Settings are fixed in the file.** There is no toggle in the browser. Change a setting by editing the constant and reloading.
- **The fixed-panel layout fix is partly untested.** Opening Ask inside YouTube's experimental fixed-panel layout hasn't been checked. If the panel doesn't appear, the open-panel check in the `comments` rules is the place to look.

### Debugging a broken selector

Guessing at YouTube's element names rarely works. Inspect what's actually on the page, then write the rule against that.

- **Mac:** open YouTube in Safari and press **⌥⌘I** for the Web Inspector.
- **iPhone:** turn on **Settings → Apps → Safari → Advanced → Web Inspector**, connect the phone to the Mac with a cable, and choose **Develop → [your iPhone] → [the YouTube tab]** in Safari on the Mac.

This lists every YouTube element on the page, which is usually enough to find the new name:

```js
copy([...new Set([...document.querySelectorAll("*")]
  .map(e => e.tagName.toLowerCase())
  .filter(t => t.startsWith("ytd-") || t.startsWith("ytm-") || t.startsWith("yt-")))]
  .sort().join("\n"));
```

It copies the list to the clipboard. Some notes from past debugging:

- **Detach the inspector into its own window** before measuring layout. When it's docked, the page gets a shorter window and YouTube changes its layout to suit.
- **Safari only allows `copy()` while the console is evaluating.** Inside a `setTimeout` it silently does nothing. Store the result in a variable such as `window.__rp` instead, then run `copy(window.__rp)` separately.
- **Check the attributes on `ytd-watch-flexy`.** YouTube switches layouts by setting attributes on it, such as `theater`, `fixed-panels` and `using-fixed-panel`, and most layout bugs trace back to one of them.

---

## rp·instavision

`rp·instavision.user.js`

Instagram mixes posts from people you follow with ads, suggestions and an endless stream of Reels. This script keeps the first and removes the rest.

What stays:

- Stories
- Posts from accounts you follow
- Messages, including posts and reels people send you
- Notifications and profiles
- Search

It runs on Instagram's website only. It can't change the Instagram app, and it doesn't run if you open Instagram from a Home Screen icon as a web app, because Safari extensions don't run there.

### Settings

Settings are constants at the top of the file. Edit them and save; the change applies on the next page load.

| Setting | Default | Effect |
| --- | --- | --- |
| `followingFeed` | `false` | Opens Instagram's chronological Following feed instead of the normal home feed. Instagram shows no stories there. |
| `hideAds` | `true` | Hides ads in the feed. |
| `hideSuggested` | `true` | Hides posts from accounts you don't follow, suggested accounts and suggested carousels. |
| `noReelsFeed` | `true` | Sends the Reels tab to the home page. A post or reel opened on its own can't be scrolled on to the next one. |
| `inlineVideo` | `true` | Tapping a video in the feed pauses or plays it instead of opening the Reels viewer. |
| `hideReelsNav` | `true` | Hides the Reels link in the side menu and bottom bar. |
| `hideExplore` | `true` | Reduces the Explore page to its search bar, with "Focus, Ruben!" underneath. |
| `debug` | `false` | Outlines in red what would be hidden, instead of hiding it. |

### What it changes

| Page | Change |
| --- | --- |
| Home | Ads and suggestions are hidden. Stories and posts from people you follow stay. |
| Reels | `/reels/` goes to the home page. |
| A single post or reel | Opens normally, but scrolling and the next and previous reel buttons are blocked. Swiping through the photos in a post still works. |
| Explore | Only the search bar and search results are shown. |

### How it works

**Matching without class names.** Instagram's class names are generated and change with each release. The script matches on URLs, link targets and visible English labels such as "Ad", "Follow" and "Suggested for you".

**Collapsing posts instead of removing them.** The home feed only keeps a handful of posts on the page and uses padding in place of the rest, sized from each post's measured height. A post hidden with `display: none` keeps its old height in that sum and leaves blank scrolling behind. Hidden posts are collapsed to an invisible 1px instead, so Instagram measures them again.

**Hiding posts before they are drawn.** Instagram throws posts away as they scroll off and rebuilds them when you return. New posts are checked as soon as they're added. Suggested posts already hidden are also collapsed by a style rule matching their link (`rememberPost`), so they never come back at full height.

**Scroll anchoring is off on the home feed.** Browsers adjust the scroll position when content above changes size. Combined with Instagram swapping posts in and out, that threw the page back up in a loop.

**Locking single reels.** In a reel view, any scrolling area that holds a video is frozen, and any scroll that gets through is put back.

**Warning when Instagram changes.** If 30 posts go by on the home feed with no ad or suggestion hidden, or the feed's posts can't be found, a note appears at the bottom of the page. It shows at most once a day; tap it to dismiss. It is off when `followingFeed` is on, or when `hideAds` or `hideSuggested` is off.

### Known limitations

- **English only.** With Instagram in another language, ads and suggestions won't be recognised.
- **Labels change.** Instagram renamed "Sponsored" to "Ad" in late 2026, and ads showed until the script was updated. If something reappears, set `debug` to `true` and check what gets outlined.
- **The scrollbar still shifts a little.** Instagram assumes 800px for each post it hasn't loaded yet.
- **Fast scrolling can pause at the bottom.** Much of each batch may be hidden, so you may wait briefly for the next one.

---

## CamelButton

`camelbutton.user.js`

Adds a 🐪 button right after the price on Amazon product pages. Clicking it opens the product's price history on [CamelCamelCamel](https://uk.camelcamelcamel.com) in a new tab, on the site for that Amazon country, so you can tell whether today's price is actually a good one before buying.

**Supported sites:** amazon.co.uk, amazon.com, amazon.de, amazon.fr, amazon.es, amazon.it, amazon.ca, amazon.com.au.

**How it works**

1. **Reads the ASIN.** It takes the product's 10-character ASIN from the URL, in any of the forms `/dp/`, `/gp/product/` or `/gp/aw/d/`.
2. **Builds the link.** It points the button at `https://uk.camelcamelcamel.com/product/<ASIN>`, using the subdomain for the store you're on (none for amazon.com).
3. **Finds the price.** It works through a list of Amazon's price containers, newest layout first, and places the button after the first one it finds.
4. **Keeps checking.** Every 500ms it makes sure there is a button and that it's for the product in the address. This covers prices that load late, switching colour or size, and Amazon redrawing the price.

**Limitations**

- **It relies on Amazon's price selectors.** If Amazon changes its price markup, the button won't appear until the selector list is updated.

---

## Working on these scripts

**Edit the files in this folder directly.** Userscripts reads them from disk, so saving and reloading the page is enough.

**Watch the Userscripts editor.** If a script is open in the Userscripts app's own editor, the app can save its copy over changes made elsewhere. This happened to rp·tunnel vision 1.6. Before editing a file outside the app, close it in the app's editor without saving. Before trusting a test, check the `@version` line in the file on disk.

**Bump `@version`** in the metadata block with every change, and add an entry to the version history below.

**Commit and push** after each change:

```bash
git add *.user.js README.md && git commit -m "rp-tunnel-vision 1.24: describe the change" && git push
```

The `Claude outputs` folder is ignored by git.

---

## Version history

### rp·tunnel vision

#### 1.23 · 26 December 2026

- Code cleanup, with no intended change in behaviour. Removed the check from 1.20 that unpinned a covered title, which is no longer needed now its position is corrected.

#### 1.22 · 26 December 2026

- Dragging up below the video does nothing again. The page was scrolling behind the pinned title.
- Fixed the title moving down as the page scrolled. iPhones report pinned elements in the wrong place mid-scroll, so positions are now only measured with the page at rest.

#### 1.21 · 26 December 2026

- Found the cause of the title sliding behind the video: after a pull down, the content under the player is left shifted up by the height of the top bar (48px) with a transform. It was never a scroll. The shift is now cancelled.
- The pinned title is placed by where it actually lands, so anything else that moves it is corrected.
- Drags on Apple's player (Vinegar) are left alone; only those on YouTube's own controls are blocked.

#### 1.20 · 26 December 2026

- Changed how the pinned title's position is worked out: from the page layout and the video, not YouTube's player box.
- If the pinned title ends up covered, it is unpinned.

#### 1.19 · 26 December 2026

- The title, buttons and message are now pinned to the screen below the player, so no scroll or bounce can move them. This replaces locking and undoing the scroll, which wasn't reliable on iPhones.
- Dropped support for the older mobile layout.

#### 1.18 · 26 December 2026

- Fixed the title ending up behind the player after letting go of a pull down. The script checked the wrong element for scrolling, so it never put the page back.
- Scrolls that get through are now undone as they happen, and the title is pushed clear of the player if the layout itself has shifted.

#### 1.17 · 26 December 2026

- Fixed pulling down from below the video going fullscreen, or breaking the layout when the video hadn't loaded. Earlier versions only blocked drags on the video itself.
- Drags on the bottom strip of Apple's player are left alone, so its progress bar works with the Vinegar extension.
- 1.16 was a temporary version with an on-screen log, used to find the cause.

#### 1.15 · 26 December 2026

- Fixed drags on the mobile player still going fullscreen. The script judged a drag by its first movement, so a finger that wobbled sideways first, or two fingers, got through. All moves on the player are now blocked except on the progress bar.
- Dragging out of YouTube's own full-window player is recognised and left alone.

#### 1.14 · 26 December 2026

- Removed the script's own pull to refresh and gave Safari's back. The page is no longer locked with `overflow: hidden` and `overscroll-behavior: none`, and only upward drags below the player are cancelled.

#### 1.13 · 26 December 2026

- Added a note that appears when YouTube's layout seems to have changed and a rule has stopped working.

#### 1.12 · 26 December 2026

- Code cleanup, with no intended change in behaviour. "Focus, Ruben!" on mobile is now drawn with CSS instead of being added by JavaScript, and rules update as soon as a page change is noticed.

#### 1.11 · 26 December 2026

- On mobile, blocked the vertical drag on the player that enlarges the video and goes fullscreen.
- Added pull to refresh below the player on mobile. It replaces Safari's own, which stopped working when 1.10 blocked the page bounce.

#### 1.10 · 26 December 2026

- Fixed the title sliding behind the player on mobile. YouTube had replaced `ytm-slim-video-action-bar-renderer`, which the scroll lock measured from, so the lock and the "Focus, Ruben!" message had silently stopped. Both layouts are now supported.
- Cancelled vertical drags while the page is locked, to stop the iPhone page bounce.
- Hid the new container for suggestions under the video (`.related-items-container`) and the empty comments section.
- The script now waits for the page to have an `<html>` element before starting, which avoids a possible crash.

#### 1.9 · 15 December 2026

- Updated the desktop side menu for YouTube's new layout, a flat list instead of sections. Hid Shorts, Movies & TV, Music, Live and More.
- Entries are now kept by name, so anything YouTube adds later is hidden by default.
- Hid Shorts in the slim icon rail.

#### 1.8 · 7 October 2026

- Fixed the title and description being narrowed in theatre mode.
- Hid the sponsored panel (`engagement-panel-ads`) that YouTube keeps open in the sidebar in theatre mode. It counted as content, so the sidebar never registered as empty and never collapsed.
- The fixed-panel rules from 1.7 now ignore the ads panel when checking whether a panel is open.
- Removed the right-hand padding YouTube adds under a theatre-mode player when the sidebar is empty. The description width went from 632px to the full row. The padding comes back as soon as a panel opens.

#### 1.7 · 7 October 2026

- Added support for YouTube's experimental fixed-panel layout (`ytd-watch-flexy[using-fixed-panel]`). In that layout the chat floats over the right edge of the page, and an invisible spacer (`#columns::after`) stopped the video short, leaving a gap on the right in default mode.
- The spacer is removed when no panel is open.
- The empty panel host is made invisible and non-clickable. Otherwise it would sit over the widened video and catch clicks.
- Included the 1.6 change, which never ran.

#### 1.6 · 7 October 2026

- The sidebar now counts as empty when none of its children has any height, instead of measuring the sidebar itself. On livestreams Safari gives the empty sidebar a height of its own, which kept it open.
- **This version never ran.** The Userscripts editor saved its open copy of 1.5 over it. The change shipped in 1.7.

#### 1.5 · 7 October 2026

- Fixed empty space beside the player in theatre mode on livestreams. YouTube reserves a 550px slot for the chat (`#panels-full-bleed-container`), and it stayed empty after the chat was hidden. The slot is now hidden unless something other than the chat is in it.
- Added `nudgePlayer()`. It fires a window `resize` event whenever theatre mode, the chat slot or the sidebar changes, so the player redraws its video at the new size. Without it, the player's box grew but the video stayed small.

#### 1.4 · 7 October 2026

- Hid the "Live chat · Open panel" teaser card beside the description, and the comments equivalents. The description fills the row.
- The empty-sidebar check now runs every 300ms as well as on resize. A `ResizeObserver` only reports changes, so a sidebar that was empty from the first paint, as on a livestream, was never collapsed.

#### 1.3 · 7 October 2026

- Live chat is hidden in all three places YouTube puts it, depending on layout: the sidebar on a wide window, under the video on a narrow window, and beside the player in theatre mode. 1.2 only caught the first.
- Moved live chat from the `suggested` setting to `comments`, since it's the livestream equivalent of a comment section.

#### 1.2 · 20 September 2026

Ported from a Safari extension to a userscript.

> These notes were reconstructed by comparing the 1.1 and 1.2 source. The conversation where 1.2 was written isn't on record.

- Ported to the Userscripts app, with `@run-at document-start`, `@inject-into content` and `@noframes`. No Xcode project, signing or rebuild needed.
- Replaced the popup switches with a `SETTINGS` constant: `comments`, `suggested` and `homepage`.
- Removed the `shorts` setting; Shorts are now part of `suggested`.
- Removed the `askai` setting. Instead of hiding the whole sidebar, the script now hides what's in it, so the Ask panel can still open there.
- Added collapsing of the empty sidebar (`rp-tv-empty`), so the player takes the space when nothing is in the column.
- Hid suggestion overlays inside the player: the end-of-video grid, the pause overlay, "More videos", the suggestions panel and the related-on-error screen.
- Hid Share, Save and the "⋯" menu. Removed dislike and turned the like button into a plain count.
- Hid Create and Notifications in the top bar, and trimmed the side menu to You and Subscriptions.
- Clipped the ambient-mode glow, which spilled past the edges once the sidebar collapsed.
- On mobile, added the scroll lock and hid empty suggestion sections that were reserving height.

#### 1.1 · 10 September 2026

Safari extension.

- Added a fifth popup switch, **Ask AI**. It hides the Gemini "Ask" button and panel on desktop and mobile, separately from suggested videos, which YouTube had bundled it with.

#### 1.0 · 27 May 2026

Safari extension, originally named **YT Focus**, for Safari on macOS and iOS. Wrapped with `safari-web-extension-converter`, with a popup of four switches: Shorts, Comments, Suggested Videos and Homepage Feed.

What was worked out during 1.0:

- **Mobile needs its own selectors.** `m.youtube.com` uses `ytm-*` elements, unlike desktop's `ytd-*`. The real names were found by injecting an element inspector into the live page.
- **Page detection by URL.** Mobile gives the home page and the subscriptions feed the same markup, so rules are scoped by `location.pathname`. This stopped the homepage setting from blanking the subscriptions feed.
- **Navigation polling.** A 300ms URL check replaced a `MutationObserver`, which was missing navigations within YouTube.
- **"Focus, Ruben!" message.** Added after the like and share row on video pages, and below the top bar on the home page, where it follows dark mode.
- **Shorts removed everywhere, including the bottom bar.** The whole tab is hidden, so the remaining tabs space out evenly.
- **Infinite scroll kept.** Hiding YouTube's "load more" trigger had stopped feeds from loading further.
- **End screen hidden on desktop.** The suggestions shown over the player when a video finishes.
- **Renamed** from YT Focus to **rp·tunnel vision**.

### rp·instavision

#### 0.14 · 26 December 2026

- Added a note that appears when ads and suggestions are no longer being recognised, or the feed's posts can't be found.

#### 0.13 · 26 December 2026

- Code cleanup, with no intended change in behaviour. Labels are found in one pass over each post instead of six.

#### 0.12 · 26 December 2026

- Fixed the home feed throwing you back up the page in a loop. Scroll anchoring is now off on the home feed.
- Hidden posts no longer come back at full height for a moment when Instagram rebuilds them.
- Ads are recognised by their new "Ad" label as well as "Sponsored".

#### 0.11 · 23 November 2026

- Reels opened from Messages can no longer be scrolled on to the next one. They can open as a pop-up that keeps the chat's address, which the earlier lock didn't recognise.
- Scrolling areas that hold a reel are now frozen, as well as blocking the gestures.

#### 0.10 · November 2026

- Hidden posts on the home feed collapse to 1px instead of using `display: none`, which left long blank stretches.

#### 0.1 to 0.9 · November 2026

> Grouped together because the individual version notes weren't kept.

- First versions: follows-only feed, no ads, no Reels feed or Reels link, and Explore reduced to the search bar.
- Tapping a feed video pauses or plays it. This replaced opening it in the Reels viewer.
- Removed a redirect on reel links that caused a reload loop.
- Placed "Focus, Ruben!" directly under the Explore search bar and stopped it appearing twice.
- Shared posts and reels open from Messages, without scrolling.
- Fixed the notifications page being hidden.
- Went back to the normal home feed by default, because the Following feed has no stories.

### CamelButton

#### 1.2 · 26 December 2026

- Links to the CamelCamelCamel site for the Amazon country you're on, instead of always the UK one.
- Works on `/gp/product/` and `/gp/aw/d/` pages as well as `/dp/`.

#### 1.1 · 26 December 2026

- Fixed the button sometimes linking to the previous product after switching colour or size before the price had loaded.
- Replaced the retry timer and `MutationObserver` with one check every 500ms. The button also comes back if Amazon redraws the price.

#### 1.0 · 12 September 2026

- First release as a userscript. Adds a 🐪 button next to the price on Amazon product pages, linking to the product on CamelCamelCamel.
- Matches eight Amazon regional domains.
- Retries for up to five seconds while Amazon's page loads.
- A `MutationObserver` rebuilds the button when switching variants changes the ASIN.

Before 1.0 it was built as a Safari App Extension in Xcode, then as a Safari web extension made with `safari-web-extension-converter`. It moved to a userscript because it only needs to run in one browser, and a userscript can be edited without rebuilding anything.
