// ==UserScript==
// @name         rp·tunnel vision
// @description  Block YouTube distractions (userscript port of the Safari extension)
// @version      1.13
// @match        *://www.youtube.com/*
// @match        *://m.youtube.com/*
// @run-at       document-start
// @inject-into  content
// @noframes
// ==/UserScript==

// Settings. The Safari extension exposes these as switches in its popup;
// here they are fixed. Edit and save; the change applies on the next load.
const SETTINGS = {
  comments: true,   // hide comment sections and live chat
  suggested: true,  // Shorts, suggestions, action buttons, top bar, sidebar menu
  homepage: true    // search-only home page
};

const isMobile = window.location.hostname === "m.youtube.com";

function getPageType() {
  const p = location.pathname;
  return p === "/" ? "home" : p.startsWith("/watch") ? "video" : "other";
}

// The fixed-panel layout with no panel open (see the comments rules).
const FIXED_PANEL_EMPTY = `ytd-watch-flexy[using-fixed-panel]:not([fixed-panel-watch-next]):not(:has(ytd-engagement-panel-section-list-renderer[visibility="ENGAGEMENT_PANEL_VISIBILITY_EXPANDED"]:not([target-id="engagement-panel-ads"])))`;

const DESKTOP_RULES = {
  comments: `
    ytd-comments#comments,
    ytd-item-section-renderer:has(ytd-comments),
    #below ytd-item-section-renderer:last-child { display: none !important; }
    /* Live chat. YouTube moves #chat-container depending on layout: into
       #secondary-inner on a wide window, under the video in #primary #below
       on a narrow one, and straight into #columns in theatre mode. Match it
       wherever it is. */
    ytd-watch-flexy #chat-container,
    ytd-live-chat-frame#chat,
    /* The "Live chat / Open panel" teaser card beside the description, and
       its comments equivalent. Hiding it lets the description fill the row. */
    ytd-watch-metadata #teaser-carousel:has([aria-label="Live chat" i]),
    ytd-watch-metadata #teaser-carousel:has([aria-label^="Comments" i]),
    ytd-watch-metadata #comment-teaser { display: none !important; }
    /* In theatre mode YouTube reserves a 550px slot beside the player for the
       chat (#panels-full-bleed-container). With the chat hidden the slot is
       left empty and the video is squeezed into what remains. Drop the slot
       unless something other than the chat is in it, so an Ask or transcript
       panel opened there still shows. See nudgePlayer for the resize. */
    ytd-watch-flexy #panels-full-bleed-container:not(:has(> :not(#chat-container))) { display: none !important; }
    /* YouTube's "fixed panel" layout (an experiment; ytd-watch-flexy gets
       [using-fixed-panel]). The chat floats over the right edge, and to keep
       it off the video YouTube adds an invisible block of the same width to
       the row (#columns::after, or #secondary-split-scroll-spacer in some
       variants), so the video stops short and leaves a gap. With the chat
       hidden, drop the block, and switch off the empty panel host, which
       would otherwise sit over the widened video and catch clicks. Only when
       no panel is open, so Ask or a transcript still shows (the ads
       panel, hidden below, doesn't count). Variants that put
       suggestions in that panel ([fixed-panel-watch-next]) are left alone. */
    ${FIXED_PANEL_EMPTY} #columns::after,
    ${FIXED_PANEL_EMPTY} #secondary-split-scroll-spacer { display: none !important; }
    ${FIXED_PANEL_EMPTY} #secondary { visibility: hidden !important; pointer-events: none !important; }
  `,
  // Hides what's *in* the sidebar rather than the sidebar itself, so the
  // Ask (Gemini) panel can still open there.
  suggested: `
    /* Shorts, everywhere. */
    ytd-rich-section-renderer:has(#title-text),
    ytd-rich-section-renderer:has(a[href*="/shorts/"]),
    ytd-reel-shelf-renderer, ytd-shorts, ytd-reel-item-renderer,
    ytd-guide-entry-renderer:has(a[href*="/shorts"]),
    ytd-mini-guide-entry-renderer:has(a[href*="/shorts"]),
    ytd-video-renderer:has(a[href*="/shorts/"]),
    ytd-rich-item-renderer:has(a[href*="/shorts/"]) { display: none !important; }
    /* Sidebar and end-screen suggestions. */
    #secondary #related,
    ytd-watch-next-secondary-results-renderer,
    ytd-engagement-panel-section-list-renderer[target-id="ytbc-related-shelf"],
    ytd-playlist-panel-renderer,
    #secondary #donation-shelf,
    .ytp-endscreen-content,
    .html5-endscreen,
    .videowall-endscreen,
    .ytp-ce-element,
    .ytp-autonav-endscreen-upnext-container,
    /* Suggestions drawn inside the player itself, at the end of a video and
       on pause. The end-of-video grid (.ytp-fullscreen-grid) is an overlay
       that does not contain the <video>, so hiding it leaves the last frame
       and the controls in place. */
    .ytp-fullscreen-grid,
    .ytp-modern-endscreen-content,
    .ytp-modern-videowall-still,
    .ytp-videowall-still,
    .ytp-upnext,
    .ytp-autonav-endscreen-countdown-overlay,
    .ytp-autonav-suggestion-card,
    .ytp-pause-overlay,
    .ytp-pause-overlay-container,
    .ytp-pause-overlay-backdrop,
    .ytp-more-videos-view,
    .ytp-more-videos-view-container,
    .ytp-more-videos-button,
    .ytp-suggestions,
    .ytp-suggestion-panel,
    .ytp-suggestions-container,
    .ytp-related-on-error-overlay,
    [class*="ytwPlayerEndscreen"] { display: none !important; }
    /* Collapse the column when nothing is left in it (see watchSidebar) */
    ytd-watch-flexy #secondary:has(> #secondary-inner.rp-tv-empty) {
      width: 0 !important; min-width: 0 !important;
      padding: 0 !important; overflow: hidden !important;
    }
    /* In theatre mode YouTube keeps a sponsored panel open in the sidebar
       (engagement-panel-ads). It counts as content, so the column never reads
       as empty. Hide it. */
    ytd-engagement-panel-section-list-renderer[target-id="engagement-panel-ads"],
    #secondary #player-ads { display: none !important; }
    /* Also in theatre mode ([fixed-panels]) YouTube pads the row under the
       player on the right by a sidebar's width, keeping room for a panel,
       which narrows the title and description. Give it back when the column
       is empty; the padding returns as soon as a panel opens. */
    ytd-watch-flexy:has(#secondary-inner.rp-tv-empty) #columns { padding-right: 0 !important; }
    /* With the column gone the player fills the page, and the ambient-mode
       glow (#cinematics), which extends well past the player on every side,
       spills off the right edge and, once comments are hidden, below the
       content too, adding empty scroll space. Clip it at the watch page's
       box; clip is not a scroll container, so sticky positioning is
       unaffected. */
    ytd-watch-flexy { overflow: clip !important; }
    /* Under-video action bar: Share, Save and the "..." menu go; the
       like/dislike pill becomes a plain like count (YouTube exposes no
       dislike count, so that button is removed rather than converted). */
    #top-level-buttons-computed yt-button-view-model:has(button[aria-label^="Share" i]),
    #top-level-buttons-computed ytd-button-renderer:has([aria-label^="Share" i]),
    #flexible-item-buttons yt-button-view-model:has(button[aria-label^="Save" i]),
    #flexible-item-buttons ytd-button-renderer:has([aria-label^="Save" i]),
    ytd-watch-metadata ytd-menu-renderer yt-icon-button#button,
    ytd-watch-metadata ytd-menu-renderer > yt-button-shape,
    segmented-like-dislike-button-view-model dislike-button-view-model,
    segmented-like-dislike-button-view-model yt-light-shape,
    segmented-like-dislike-button-view-model like-button-view-model yt-touch-feedback-shape { display: none !important; }
    segmented-like-dislike-button-view-model { pointer-events: none !important; }
    segmented-like-dislike-button-view-model like-button-view-model button {
      background: transparent !important; border-radius: 0 !important; padding-left: 0 !important;
    }
    /* Masthead: Create and Notifications. */
    ytd-masthead ytd-notification-topbar-button-renderer,
    ytd-masthead #buttons ytd-topbar-menu-button-renderer:has([aria-label^="Create" i]),
    ytd-masthead #buttons ytd-button-renderer:has([aria-label^="Create" i]),
    ytd-masthead #buttons yt-button-shape:has(button[aria-label^="Create" i]) { display: none !important; }
    /* Left guide (burger menu): keep only the You and Subscriptions sections,
       which are the two with a clickable header entry. */
    #sections.ytd-guide-renderer > ytd-guide-section-renderer:not(:has(#header ytd-guide-entry-renderer)),
    #sections.ytd-guide-renderer > ytd-guide-signin-promo-renderer,
    #footer.ytd-guide-renderer,
    .rp-tv-guide-hidden { display: none !important; }
  `,
  homepage: `
    ytd-browse[page-subtype="home"] ytd-rich-grid-renderer,
    ytd-browse[page-subtype="home"] yt-chip-cloud-renderer { display: none !important; }
    ytd-browse[page-subtype="home"] #primary::before {
      content: "Focus, Ruben!"; display: block; text-align: center;
      padding: 80px 20px; font-size: 16px; color: #717171; font-family: Roboto, sans-serif;
    }
  `
};

// With suggestions hidden, the right-hand column is empty unless the user
// opens a panel (Ask, transcript, chapters). Mark #secondary-inner empty when
// it has no height so CSS can collapse the column, and un-collapse it the
// moment a panel opens. The column is collapsed with width: 0 rather than
// display: none so its contents keep a measurable height.
let sidebarObserver = null;
let observedInner = null;

// Judge emptiness by what's inside the column, not the column's own height.
// On a livestream Safari gives #secondary-inner a height of its own (room
// reserved for the chat) even with every child hidden, so measuring the
// container reports content where there is none.
function sidebarIsEmpty(inner) {
  return [...inner.children].every(c => c.getBoundingClientRect().height < 1);
}

function watchSidebar() {
  const inner = document.querySelector("ytd-watch-flexy #secondary-inner");
  if (!inner) return;
  // A ResizeObserver only reports changes. If the column is already empty on
  // first paint (a livestream, where the chat is the only thing in it and is
  // hidden from the start) its size never changes and the callback never
  // runs, so the column is never collapsed. Check on every tick as well.
  inner.classList.toggle("rp-tv-empty", sidebarIsEmpty(inner));
  if (inner === observedInner) return;
  if (sidebarObserver) sidebarObserver.disconnect();
  observedInner = inner;
  sidebarObserver = new ResizeObserver(() => {
    inner.classList.toggle("rp-tv-empty", sidebarIsEmpty(inner));
  });
  sidebarObserver.observe(inner);
}

// The player sizes its video and controls with JavaScript, recalculating on a
// window resize. When CSS takes away the chat slot or the sidebar, the player's
// box grows but the video inside stays at the old size until something resizes
// the window. Send a resize whenever either of those changes.
let lastLayout = "";

function nudgePlayer() {
  const flexy = document.querySelector("ytd-watch-flexy");
  if (!flexy) return;
  const panels = flexy.querySelector("#panels-full-bleed-container");
  const inner = flexy.querySelector("#secondary-inner");
  const layout = [
    flexy.hasAttribute("theater"),
    panels ? panels.offsetWidth === 0 : null,
    inner ? inner.classList.contains("rp-tv-empty") : null
  ].join("|");
  if (layout === lastLayout) return;
  lastLayout = layout;
  window.dispatchEvent(new Event("resize"));
}

// Applied on every mobile page; see clampWatchScroll for what sets the class.
const MOBILE_SCROLL_LOCK_CSS = `
  .rp-tv-locked { overflow: hidden !important; overscroll-behavior: none !important; }
  html.rp-tv-locked > body { overflow: hidden !important; }
`;

// "Focus, Ruben!" under the buttons on a video. Older layouts have the row of
// buttons on its own, outside the metadata section.
const MOBILE_VIDEO_MESSAGE_CSS = `
  ytm-watch ytm-slim-video-metadata-section-renderer::after,
  ytm-slim-video-action-bar-renderer:not(ytm-slim-video-metadata-section-renderer *)::after {
    content: "Focus, Ruben!"; display: block; text-align: center;
    padding: 24px 20px; font: 15px Roboto, sans-serif; color: #717171;
    border-top: 1px solid #e5e5e5;
  }
`;

const MOBILE_HOME_MESSAGE_CSS = `
  body::after {
    content: "Focus, Ruben!"; position: fixed; top: 56px; left: 0; right: 0;
    text-align: center; padding: 32px 20px; font: 15px Roboto, sans-serif;
    color: #717171; background: #fff; pointer-events: none; z-index: 9999;
  }
  @media (prefers-color-scheme: dark) { body::after { background: #0f0f0f; } }
`;

function getMobileCSS(settings, pageType) {
  let css = MOBILE_SCROLL_LOCK_CSS;
  if (pageType === "video") css += MOBILE_VIDEO_MESSAGE_CSS;

  if (settings.suggested) {
    css += `
      ytm-rich-section-renderer:has(ytm-shorts-lockup-view-model),
      ytm-shorts-lockup-view-model,
      ytm-reel-shelf-renderer,
      ytm-reel-item-renderer,
      ytm-pivot-bar-item-renderer:has(.pivot-shorts) { display: none !important; }
    `;
  }

  if (settings.comments && pageType === "video") {
    css += `
      ytm-item-section-renderer:has(yt-video-metadata-carousel-view-model),
      yt-comment-input-box-carousel-item-view-model,
      yt-carousel-item-view-model,
      yt-carousel-title-view-model,
      yt-text-carousel-item-view-model,
      yt-video-metadata-carousel-view-model { display: none !important; }
    `;
  }

  if (settings.suggested && pageType === "video") {
    css += `
      /* Newer layout: one box holds everything suggested under the video. */
      ytm-watch .related-items-container,
      ytm-item-section-renderer:has(ytm-video-with-context-renderer),
      ytm-video-with-context-renderer,
      ytm-related-chip-cloud-renderer { display: none !important; }
      /* The suggestions under the video load lazily, and the sections that
         hold them reserve their height before anything arrives in them. The
         rules above only match a section once it has a video inside, so an
         unfilled section keeps its reserved height and the page ends up with
         a long scroll range containing nothing. That empty range is what lets
         the title slide up behind the pinned player. Take the height away:
         hide the sections that are still empty and the infinite-scroll
         continuation, and stop any of them reserving space. */
      ytm-item-section-renderer:has(ytm-compact-video-renderer),
      ytm-item-section-renderer:has(ytm-continuation-item-renderer),
      ytm-watch ytm-item-section-renderer:not(:has(*)),
      ytm-continuation-item-renderer,
      ytm-companion-slot { display: none !important; }
      ytm-watch ytm-item-section-renderer,
      ytm-single-column-watch-next-results-renderer {
        min-height: 0 !important; height: auto !important;
      }
    `;
  }

  if (settings.homepage && pageType === "home") {
    css += MOBILE_HOME_MESSAGE_CSS + `
      ytm-rich-grid-renderer,
      ytm-rich-item-renderer,
      ytm-rich-section-renderer,
      ytm-feed-filter-chip-bar-renderer { display: none !important; }
    `;
  }

  return css;
}

// On the mobile watch page the player is pinned to the top and everything
// below it scrolls underneath. That is right on an untouched video, where
// there is a page of comments and suggestions to scroll through. With those
// gone the only things left are the title, the action bar and the message,
// and any leftover scroll range does nothing except slide the title out of
// sight behind the player. The CSS above removes the reserved height that
// causes most of it; this is the backstop. When what remains fits on one
// screen the scroll container is pinned at the top and locked, and it is
// released again the moment something taller appears (a description sheet, a
// panel, a setting turned off).
let lockedScroller = null;

// The last thing under the player worth keeping: the title, the row of buttons
// below it, and the message. YouTube changed the elements in late 2026, so the
// older one is the fallback. Without a match here there is no scroll lock.
function belowPlayerBlock() {
  return document.querySelector("ytm-watch ytm-slim-video-metadata-section-renderer") ||
         document.querySelector("ytm-slim-video-action-bar-renderer");
}

function findScroller() {
  const anchor = belowPlayerBlock() || document.querySelector("ytm-watch");
  for (let el = anchor; el && el !== document.documentElement; el = el.parentElement) {
    const oy = getComputedStyle(el).overflowY;
    if ((oy === "auto" || oy === "scroll") && el.scrollHeight > el.clientHeight + 1) return el;
  }
  return document.scrollingElement || document.documentElement;
}

function unlockScroller() {
  if (!lockedScroller) return;
  lockedScroller.classList.remove("rp-tv-locked");
  lockedScroller = null;
}

function clampWatchScroll() {
  const last = belowPlayerBlock();
  // An open panel or sheet (description, chapters, share) brings back real
  // content and its own scrolling; stay out of the way.
  if (getPageType() !== "video" || !(SETTINGS.suggested || SETTINGS.comments) ||
      document.querySelector('[visibility="ENGAGEMENT_PANEL_VISIBILITY_EXPANDED"], ' +
        "ytm-sheet-view-model, tp-yt-paper-dialog[opened], ytm-fullscreen-engagement-panel")) {
    unlockScroller();
    return;
  }
  if (!last) return;

  const scroller = lockedScroller || findScroller();
  const contentBottom = last.getBoundingClientRect().bottom + scroller.scrollTop;
  if (contentBottom <= 0 || contentBottom > window.innerHeight) {
    unlockScroller();
    return;
  }
  if (scroller.scrollTop > 0) scroller.scrollTop = 0;
  scroller.classList.add("rp-tv-locked");
  lockedScroller = scroller;
}

// ---- Drags on the mobile watch page ----------------------------------------
//
// On the player: YouTube enlarges the video as you drag up or down on it and
// goes fullscreen past 100px. Its handler works that out from touchmove, so
// vertical moves are stopped before they reach it. Touchstart and touchend
// still get through, so taps, double-tap to skip and the fullscreen button
// work, and drags that begin on the progress bar are left alone. Nothing is
// blocked while in fullscreen, where the drag is how you get out.
//
// Below the player: iPhones let a page bounce when dragged even if there is
// nothing to scroll, and overflow: hidden doesn't stop that. The player is
// pinned and stays put while the title bounces up behind it. So while the page
// is locked, vertical drags are cancelled. That also cancels Safari's own pull
// to refresh, so pulling down is handled here instead.
//
// Sideways drags, pinches, and drags in a panel or anything else that scrolls
// on its own are left alone.
const PLAYER = "#player-container-id, #movie_player, #player-control-overlay, .player-control-overlay";
const SCRUBBER = '[role="slider"], input, yt-progress-bar, [class*="progress-bar" i], [class*="progressbar" i]';
const PANEL = 'ytm-engagement-panel, ytm-sheet-view-model, ytm-menu, [role="dialog"]';
const REFRESH_PULL = 90; // px to pull before letting go refreshes

let drag = null;
let refreshPill = null;

function scrollsItself(target) {
  for (let el = target; el && el !== document.body && el !== document.documentElement; el = el.parentElement) {
    if (el === lockedScroller) return false;
    if (el.scrollHeight > el.clientHeight + 1 && /(auto|scroll)/.test(getComputedStyle(el).overflowY)) return true;
  }
  return false;
}

// iPhones have no fullscreen flag for YouTube's own full-window player, so
// also treat a player that fills the screen as fullscreen.
function isPlayerFullscreen() {
  if (document.fullscreenElement || document.webkitFullscreenElement) return true;
  const player = document.querySelector("#player-container-id");
  return !!player && player.getBoundingClientRect().height > window.innerHeight * 0.9;
}

function showRefreshPill(pull) {
  if (pull < 12) return hideRefreshPill();
  if (!refreshPill) {
    refreshPill = document.createElement("div");
    refreshPill.className = "rp-tv-refresh";
    refreshPill.style.cssText = "position:fixed;left:50%;z-index:3;pointer-events:none;" +
      "padding:8px 14px;border-radius:18px;background:#272727;color:#f1f1f1;" +
      "font:13px Roboto,sans-serif;white-space:nowrap;";
    document.body.appendChild(refreshPill);
  }
  const player = document.querySelector("#player-container-id");
  const top = player ? Math.max(0, player.getBoundingClientRect().bottom) : 48;
  refreshPill.textContent = pull >= REFRESH_PULL ? "Release to refresh" : "Pull to refresh";
  refreshPill.style.top = `${Math.round(top + Math.min(pull, REFRESH_PULL) / 3)}px`;
  refreshPill.style.opacity = String(Math.min(1, pull / REFRESH_PULL));
  refreshPill.style.transform = "translateX(-50%)";
}

function hideRefreshPill() {
  if (refreshPill) refreshPill.remove();
  refreshPill = null;
}

function endDrag(refresh) {
  const pulled = drag && drag.pull >= REFRESH_PULL;
  drag = null;
  hideRefreshPill();
  if (refresh && pulled) location.reload();
}

if (isMobile) {
  window.addEventListener("touchstart", e => {
    endDrag(false); // a second finger cancels the pull
    if (e.touches.length !== 1 || getPageType() !== "video" || !e.target.closest) return;
    clampWatchScroll(); // so a drag right after a page change is covered too
    const onPlayer = !!e.target.closest(PLAYER);
    if (onPlayer && (!SETTINGS.suggested || isPlayerFullscreen() || e.target.closest(SCRUBBER))) return;
    if (!onPlayer && (e.target.closest(PANEL) || scrollsItself(e.target))) return;
    drag = { x: e.touches[0].clientX, y: e.touches[0].clientY, onPlayer, vertical: null, pull: 0 };
  }, { capture: true, passive: true });

  window.addEventListener("touchmove", e => {
    if (!drag || e.touches.length !== 1) return;
    const dx = e.touches[0].clientX - drag.x;
    const dy = e.touches[0].clientY - drag.y;
    // The first movement decides: Safari commits to scrolling straight away.
    if (drag.vertical === null && (dx || dy)) drag.vertical = Math.abs(dy) >= Math.abs(dx);
    if (!drag.vertical) return;
    if (drag.onPlayer) {
      e.stopImmediatePropagation();
      if (e.cancelable) e.preventDefault();
    } else if (lockedScroller && e.cancelable) {
      e.preventDefault();
      drag.pull = dy;
      showRefreshPill(dy);
    }
  }, { capture: true, passive: false });

  window.addEventListener("touchend", () => endDrag(true), { capture: true, passive: true });
  window.addEventListener("touchcancel", () => endDrag(false), { capture: true, passive: true });
}

let styleEl = null;

function applyRules() {
  if (!styleEl) {
    styleEl = document.createElement("style");
    styleEl.id = "rp-tunnel-vision-styles";
    document.documentElement.appendChild(styleEl);
  }
  styleEl.textContent = isMobile
    ? getMobileCSS(SETTINGS, getPageType())
    : Object.keys(DESKTOP_RULES).filter(key => SETTINGS[key]).map(key => DESKTOP_RULES[key]).join("");
}

// Left guide (burger menu). YouTube now draws it as one flat list (Home,
// Shorts, You, Subscriptions, Movies & TV, Music, Live, More) rather than in
// separate sections, so the section rule above no longer catches the extras,
// and the Shorts entry has no link to match. Go by each entry's label
// instead, and keep only what's listed here; anything YouTube adds later is
// hidden by default. Channels under Subscriptions are kept by their link.
const GUIDE_KEEP = new Set([
  "home", "you", "subscriptions", "all subscriptions", "show more", "show fewer",
  "history", "playlists", "watch later", "liked videos", "your videos",
  "your channel", "your clips", "your courses", "your podcasts", "downloads"
]);
// YouTube's own sections that link to a channel page, so they would otherwise
// pass for a subscription.
const GUIDE_BLOCK = new Set([
  "music", "live", "movies & tv", "films", "gaming", "news", "sport", "sports",
  "learning", "podcasts", "shopping", "fashion & beauty"
]);
const GUIDE_ROW_TAGS = "ytd-guide-entry-renderer, ytd-guide-collapsible-entry-renderer, " +
  "ytd-guide-collapsible-section-entry-renderer > #header, ytd-mini-guide-entry-renderer";
const GUIDE_CLICKABLE = 'a[href], [role="link"], [role="button"], button, tp-yt-paper-item';

function textOf(el) {
  return (el.textContent || "").replace(/\s+/g, " ").trim();
}

function guideLabel(el) {
  const title = el.querySelector(".title, yt-formatted-string, [class*='title']");
  return ((title && textOf(title)) || el.getAttribute("aria-label") ||
          el.getAttribute("title") || textOf(el)).toLowerCase();
}

// The whole row an entry sits in: a known renderer if there is one, else
// climb from the link while the parent shows no other text.
function guideRow(clickable, root) {
  const known = clickable.closest(GUIDE_ROW_TAGS);
  if (known && root.contains(known)) return known;
  const own = textOf(clickable);
  let row = clickable;
  while (row.parentElement && row.parentElement !== root && textOf(row.parentElement) === own) {
    row = row.parentElement;
  }
  return row;
}

function filterGuide() {
  const roots = document.querySelectorAll("ytd-guide-renderer, ytd-mini-guide-renderer, tp-yt-app-drawer#guide");
  for (const root of roots) {
    for (const el of root.querySelectorAll(GUIDE_CLICKABLE)) {
      if (el.closest(".rp-tv-guide-hidden")) continue;
      const label = guideLabel(el);
      if (!label) continue;
      const isChannel = /^\/(@|channel\/)/.test(el.getAttribute("href") || "");
      if (GUIDE_KEEP.has(label) || (isChannel && !GUIDE_BLOCK.has(label))) continue;
      const row = guideRow(el, root);
      // Never hide a block that holds a kept entry (the You group, say).
      if ([...row.querySelectorAll(GUIDE_CLICKABLE)].some(c => c !== el &&
          GUIDE_KEEP.has(guideLabel(c)))) continue;
      row.classList.add("rp-tv-guide-hidden");
    }
  }
}

// ---- Warning when YouTube changes its layout --------------------------------
//
// When YouTube renames something, a rule stops matching and nothing says so.
// This looks for the signs: a part the script relies on is missing, or things
// it should have hidden are on screen.
const THUMBNAILS = 'a[href*="/watch?v="]:has(img), a[href*="/shorts/"]:has(img)';
// Places a video link is expected: descriptions, open panels, the player.
const THUMBNAILS_OK_IN = "ytd-watch-metadata, ytd-engagement-panel-section-list-renderer, ytd-comments, " +
  "ytd-miniplayer, ytm-engagement-panel, ytm-slim-video-metadata-section-renderer, " +
  "#movie_player, #player-container-id";

function layoutProblem() {
  const page = getPageType();
  if (page === "video" && SETTINGS.suggested) {
    if (isMobile && !belowPlayerBlock()) return "can't find the title under the video";
    if (!isMobile && !document.querySelector("ytd-watch-flexy #secondary-inner")) return "can't find the side column";
  }
  if ((page === "video" && SETTINGS.suggested) || (page === "home" && SETTINGS.homepage)) {
    const showing = [...document.querySelectorAll(THUMBNAILS)]
      .filter(a => a.offsetHeight > 0 && !a.closest(THUMBNAILS_OK_IN));
    if (showing.length >= 4) return "suggested videos are showing";
  }
  if (!isMobile && SETTINGS.suggested) {
    const labels = [...document.querySelectorAll(`ytd-guide-renderer :is(${GUIDE_CLICKABLE})`)].map(guideLabel);
    if (labels.length > 3 && !labels.includes("home")) return "the side menu has changed";
  }
  return null;
}

// At most once a day, so a false alarm isn't a nuisance. Tap to dismiss.
function warnLayoutChanged(problem) {
  const today = new Date().toDateString();
  try {
    if (localStorage.getItem("rp-tv-warned") === today) return;
    localStorage.setItem("rp-tv-warned", today);
  } catch {} // storage can be blocked; show the note anyway
  const note = document.createElement("div");
  note.className = "rp-tv-warning";
  note.textContent = `tunnel vision: ${problem}. The script may need updating.`;
  note.style.cssText = "position:fixed;left:50%;bottom:80px;transform:translateX(-50%);z-index:99999;" +
    "box-sizing:border-box;width:max-content;max-width:90vw;padding:10px 16px;border-radius:12px;" +
    "background:#7a4b00;color:#fff;font:13px -apple-system,sans-serif;text-align:center;cursor:pointer;";
  note.addEventListener("click", () => note.remove());
  document.body.appendChild(note);
}

// A problem has to last three checks in a row on the same page, so a slow load
// doesn't set it off.
function watchLayout() {
  let lastProblem = null;
  let count = 0;
  const timer = setInterval(() => {
    if (document.hidden) return;
    const problem = layoutProblem();
    const key = problem && location.href + problem;
    count = key && key === lastProblem ? count + 1 : 1;
    lastProblem = key;
    if (!problem || count < 3) return;
    clearInterval(timer);
    warnLayoutChanged(problem);
  }, 5000);
}

let lastUrl = location.href;
setInterval(() => {
  if (location.href !== lastUrl) {
    lastUrl = location.href;
    unlockScroller();
    applyRules();
  }
  if (isMobile) {
    clampWatchScroll();
  } else {
    if (SETTINGS.suggested) filterGuide();
    watchSidebar();
    nudgePlayer();
  }
}, 300);

const observer = new MutationObserver(() => {
  if (styleEl && !document.getElementById("rp-tunnel-vision-styles")) {
    document.documentElement.appendChild(styleEl);
  }
});

// At document-start the page can be so new it has no <html> element yet;
// wait for it before adding styles.
function whenRootExists(fn) {
  if (document.documentElement) return fn();
  new MutationObserver((_, obs) => {
    if (document.documentElement) { obs.disconnect(); fn(); }
  }).observe(document, { childList: true });
}

whenRootExists(() => {
  observer.observe(document.documentElement, { childList: true, subtree: false });
  applyRules();
  watchLayout();
});
