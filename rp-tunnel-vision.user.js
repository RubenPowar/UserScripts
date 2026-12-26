// ==UserScript==
// @name         rp·tunnel vision
// @description  Block YouTube distractions (userscript port of the Safari extension)
// @version      1.23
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

// "Focus, Ruben!" under the buttons on a video, and the pinning for the block
// it belongs to (see pinBelowPlayer).
const MOBILE_VIDEO_CSS = `
  ytm-watch ytm-slim-video-metadata-section-renderer::after {
    content: "Focus, Ruben!"; display: block; text-align: center;
    padding: 24px 20px; font: 15px Roboto, sans-serif; color: #717171;
    border-top: 1px solid #e5e5e5;
  }
  html.rp-tv-pinned ytm-watch ytm-slim-video-metadata-section-renderer {
    position: fixed !important; top: var(--rp-tv-top) !important;
    left: 0 !important; right: 0 !important; margin: 0 !important;
    box-sizing: border-box !important;
  }
  /* After a pull down, whatever holds the block is left shifted up by the height
     of the top bar (48px) with a transform. That is what hid the title behind the
     player, and a transform also stops anything inside from being pinned to the
     screen. Switch off everything that has that effect, on all of its parents. */
  html.rp-tv-pinned body,
  html.rp-tv-pinned :has(ytm-slim-video-metadata-section-renderer) {
    transform: none !important; translate: none !important; scale: none !important;
    rotate: none !important; perspective: none !important; filter: none !important;
    backdrop-filter: none !important; will-change: auto !important;
    contain: none !important; container-type: normal !important;
  }
  /* With the block out of the flow the page would shrink to the video's height,
     and iPhones can clip what's pinned to it. */
  html.rp-tv-pinned ytm-app {
    min-height: 100dvh !important; box-sizing: border-box !important; overflow: visible !important;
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

function getMobileCSS(pageType) {
  let css = "";
  if (pageType === "video") css += MOBILE_VIDEO_CSS;

  if (SETTINGS.suggested) {
    css += `
      ytm-rich-section-renderer:has(ytm-shorts-lockup-view-model),
      ytm-shorts-lockup-view-model,
      ytm-reel-shelf-renderer,
      ytm-reel-item-renderer,
      ytm-pivot-bar-item-renderer:has(.pivot-shorts) { display: none !important; }
    `;
  }

  if (SETTINGS.comments && pageType === "video") {
    css += `
      ytm-item-section-renderer:has(yt-video-metadata-carousel-view-model),
      yt-comment-input-box-carousel-item-view-model,
      yt-carousel-item-view-model,
      yt-carousel-title-view-model,
      yt-text-carousel-item-view-model,
      yt-video-metadata-carousel-view-model { display: none !important; }
    `;
  }

  if (SETTINGS.suggested && pageType === "video") {
    css += `
      /* Newer layout: one box holds everything suggested under the video. */
      ytm-watch .related-items-container,
      ytm-item-section-renderer:has(ytm-video-with-context-renderer),
      ytm-video-with-context-renderer,
      ytm-related-chip-cloud-renderer { display: none !important; }
      /* Sections that load later reserve their height while still empty, which
         leaves a long stretch of blank page. Hide them, and stop any of them
         reserving space. */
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

  if (SETTINGS.homepage && pageType === "home") {
    css += MOBILE_HOME_MESSAGE_CSS + `
      ytm-rich-grid-renderer,
      ytm-rich-item-renderer,
      ytm-rich-section-renderer,
      ytm-feed-filter-chip-bar-renderer { display: none !important; }
    `;
  }

  return css;
}

// On the mobile watch page the player is pinned to the screen and everything
// below it scrolls underneath. With comments and suggestions gone, all that
// does is slide the title out of sight behind the player. Locking or undoing
// the scroll doesn't work reliably on iPhones, which bounce the page past its
// ends. So the block under the player (title, buttons, message) is pinned to
// the screen too, directly below it, and no scroll can move it. The page itself
// stays free, which Safari needs for pull to refresh.

function belowPlayerBlock() {
  return document.querySelector("ytm-watch ytm-slim-video-metadata-section-renderer");
}

let pinned = false;
let touching = false; // the page may be mid-bounce, so don't measure

// Where the block goes: where the page's layout has it, but never above the
// bottom of the video. The block's container stays in the page when the block is
// pinned, and offsetTop ignores both scrolling and transforms. Vinegar leaves
// YouTube's own <video> parked off screen, so only count one that can be seen.
function belowPlayerTop(block) {
  let top = 0;
  for (let el = block.parentElement; el; el = el.offsetParent) top += el.offsetTop;
  for (const video of document.querySelectorAll("video")) {
    const r = video.getBoundingClientRect();
    if (r.top >= 0 && r.height > 50 && r.bottom < window.innerHeight * 0.9) top = Math.max(top, r.bottom);
  }
  return Math.round(top);
}

// Pins the block if it fits on screen, and unpins it if not (landscape).
function pinBelowPlayer() {
  if (touching) return;
  const onVideoPage = getPageType() === "video";
  // Only measure with the page at rest: mid-scroll, iPhones report pinned things
  // as having moved when they haven't. The title can't move, but the page behind
  // it can, and that looks wrong, so put it back to the top.
  if (pinned && onVideoPage && window.scrollY !== 0) {
    if (window.scrollY > 0) window.scrollTo(0, 0);
    return;
  }
  const root = document.documentElement;
  const block = belowPlayerBlock();
  const top = block ? belowPlayerTop(block) : 0;
  pinned = onVideoPage && SETTINGS.suggested && SETTINGS.comments && top > 0 &&
    top + block.offsetHeight <= window.innerHeight && !isPlayerFullscreen();
  root.classList.toggle("rp-tv-pinned", pinned);
  if (!pinned) return;
  // Go by where it lands, not by what was asked for: if something around the
  // block still moves it, make up the difference.
  const asked = parseFloat(root.style.getPropertyValue("--rp-tv-top"));
  const off = window.scrollY === 0 ? Math.round(top - block.getBoundingClientRect().top) : 0;
  root.style.setProperty("--rp-tv-top", `${isNaN(asked) ? top : asked + off}px`);
}

// ---- Drags on the mobile watch page ----------------------------------------
//
// Dragging can send the video fullscreen in two ways: a drag on the video in
// YouTube's own player, and a pull down from below the video (seen on an iPhone
// with the Vinegar extension, which swaps in Apple's player). If the video
// hasn't loaded, fullscreen fails and the layout is left broken. Both work it out
// from touchmove and touchend, so on a drag those are kept from everything
// else on the page. Safari still sees them, so scrolling isn't affected.
// Don't try to judge the direction first: a finger often wobbles sideways, and
// that lets drags through.
//
// On YouTube's player: moves are cancelled too. Left alone are taps, the
// progress bar, pinches, and everything while in fullscreen, where a drag is how
// you get out. Apple's player is left alone altogether.
//
// Below the player: upward drags are cancelled, or the page would scroll behind
// the pinned title. Downward ones are hidden from the page but not cancelled, so
// Safari can still use them for pull to refresh. Don't lock the page with overflow:
// hidden or overscroll-behavior: none; that turns it off. Drags in a panel or
// anything else that scrolls on its own are left alone.
const PLAYER = "#player-container-id, #movie_player, #player-control-overlay, .player-control-overlay";
const SCRUBBER = '[role="slider"], input, yt-progress-bar, [class*="progress-bar" i], [class*="progressbar" i]';
const PANEL = 'ytm-engagement-panel, ytm-sheet-view-model, ytm-menu, [role="dialog"]';
const OPEN_PANEL = '[visibility="ENGAGEMENT_PANEL_VISIBILITY_EXPANDED"], ytm-sheet-view-model, ' +
  "tp-yt-paper-dialog[opened], ytm-fullscreen-engagement-panel";

function scrollsItself(target) {
  const block = belowPlayerBlock();
  for (let el = target; el && el !== document.body && el !== document.documentElement; el = el.parentElement) {
    if (el.contains(block)) return false; // this is the page, not a box in it
    if (el.scrollHeight > el.clientHeight + 1 && /(auto|scroll)/.test(getComputedStyle(el).overflowY)) return true;
  }
  return false;
}

// iPhones have no fullscreen flag for YouTube's own full-window player, so
// also treat a player that fills the screen as fullscreen.
function isPlayerFullscreen() {
  if (document.fullscreenElement || document.webkitFullscreenElement ||
      document.body.getAttribute("faux-fullscreen") === "true") return true;
  const player = document.querySelector("#player-container-id");
  return !!player && player.getBoundingClientRect().height > window.innerHeight * 0.9;
}

const DRAG_MIN = 10; // px moved before a touch counts as a drag, not a tap

// Whether a touch starting here is one whose drag should be kept from the page.
function takesDrag(target) {
  if (getPageType() !== "video" || !target.closest) return false;
  if (target.closest(PLAYER)) {
    // Only YouTube's own controls. Apple's player (Vinegar) needs its drags.
    return SETTINGS.suggested && !!target.closest("#player-control-overlay") &&
           !target.closest(SCRUBBER) && !isPlayerFullscreen();
  }
  return pinned && !target.closest(PANEL) && !document.querySelector(OPEN_PANEL) && !scrollsItself(target);
}

if (isMobile) {
  // Copy the numbers: iPhones update the same touch object as the finger moves.
  let start = null;

  window.addEventListener("touchstart", e => {
    touching = true;
    const { clientX: x, clientY: y } = e.touches[0];
    if (e.touches.length > 1) return; // a second finger joining: keep the first one's start
    start = takesDrag(e.target) ? { x, y, onPlayer: !!e.target.closest(PLAYER) } : null;
  }, { capture: true, passive: true });

  window.addEventListener("touchmove", e => {
    if (!start) return;
    e.stopImmediatePropagation();
    if (e.touches.length > 1 || !e.cancelable) return;
    const dx = e.touches[0].clientX - start.x;
    const dy = e.touches[0].clientY - start.y;
    if (start.onPlayer || (dy < 0 && -dy >= Math.abs(dx))) e.preventDefault();
  }, { capture: true, passive: false });

  window.addEventListener("touchcancel", () => { touching = false; }, { capture: true, passive: true });

  window.addEventListener("touchend", e => {
    touching = e.touches.length > 0;
    if (!start) return;
    const { clientX, clientY } = e.changedTouches[0];
    const dragged = Math.hypot(clientX - start.x, clientY - start.y) >= DRAG_MIN;
    // YouTube's own controls need the end of every touch, or a long press
    // stays on. Without the moves they don't treat it as a drag.
    if (dragged && !start.onPlayer) e.stopImmediatePropagation();
    if (!e.touches.length) start = null;
  }, { capture: true, passive: true });
}

let styleEl = null;

function applyRules() {
  if (!styleEl) {
    styleEl = document.createElement("style");
    styleEl.id = "rp-tunnel-vision-styles";
    document.documentElement.appendChild(styleEl);
  }
  styleEl.textContent = isMobile
    ? getMobileCSS(getPageType())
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
    applyRules();
  }
  if (isMobile) {
    pinBelowPlayer();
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
