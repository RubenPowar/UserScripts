// ==UserScript==
// @name         rp·instavision
// @description  Instagram limited to the people you follow: their posts and stories, no ads, no suggestions, no Reels feed, Explore reduced to search
// @version      0.14
// @match        *://www.instagram.com/*
// @run-at       document-start
// @inject-into  content
// @noframes
// ==/UserScript==

// Settings. Edit and save; the change applies on the next load.
const SETTINGS = {
  followingFeed: false, // true: home opens the chronological Following feed instead
                        // (posts in time order, but Instagram shows no stories there)
  hideAds: true,        // sponsored posts in the feed
  hideSuggested: true,  // suggested posts, and suggested-account blocks
  noReelsFeed: true,    // no endless Reels scroller; a reel someone sends you opens on its own
  inlineVideo: true,    // tapping a video in the feed pauses or plays it instead of opening Reels
  hideReelsNav: true,   // Reels link in the side menu and the bottom bar
  hideExplore: true,    // Explore / search page shows only the search bar
  debug: false          // outline what would be hidden in red instead of hiding it
};

const FOLLOWING_URL = "/?variant=following";

// Instagram's class names are generated and change with every release, so
// nothing here relies on them. Matching is by URL, link targets and the
// visible English labels ("Ad", "Sponsored", "Follow", "Suggested for you").

// ---------------------------------------------------------------------------
// Redirects. Run before the page draws, and again on every navigation.
// ---------------------------------------------------------------------------

function redirectIfNeeded() {
  const path = location.pathname;

  // /reels/ with no reel in it is the endless scroller. Send it home.
  // /reels/<id>/ (a reel someone sent you) is left to open, with scrolling
  // locked (see lockReelScroll). It used to be redirected to /reel/<id>/,
  // but Instagram sends that straight back to /reels/<id>/, so the two
  // redirects looped.
  if (SETTINGS.noReelsFeed && /^\/reels\/?$/.test(path)) {
    location.replace(SETTINGS.followingFeed ? FOLLOWING_URL : "/");
    return true;
  }

  // The Following feed is Instagram's own chronological feed of accounts you
  // follow, with no recommended posts mixed in.
  if (SETTINGS.followingFeed && path === "/" &&
      new URLSearchParams(location.search).get("variant") !== "following") {
    location.replace(FOLLOWING_URL);
    return true;
  }
  return false;
}

// ---------------------------------------------------------------------------
// Hiding
// ---------------------------------------------------------------------------

// The home feed is a virtual list: only a handful of posts exist on the page
// at a time, and padding above and below stands in for the rest, sized from
// each post's measured height. A post taken out with display:none after it
// was measured keeps its old height in that model, so the list goes on
// reserving space for it and you scroll through blank screens to reach the
// next post (measured on the live feed: 13,000px of scrolling with nothing
// new appearing). Collapsing the post to an invisible 1px instead makes
// Instagram re-measure it and shrink the list.
//
// Two things have to hold for that to scroll smoothly (both measured on the
// live feed, where breaking them threw the page back about 700px every time
// it got near 2,400px, for ever):
//
// 1. The browser's scroll anchoring is off on the feed (FEED_CSS). Anchoring
//    moves the scroll position when content above changes size. As Instagram
//    swaps posts for padding it can move the page back up, Instagram then
//    swaps them back in, and you never get past that point.
// 2. A hidden post never reappears at full height. Instagram throws posts
//    away as they scroll off and builds them again when you return, so posts
//    are checked the moment they are added, before the page is drawn, and the
//    ones already judged are also collapsed by a style rule (rememberPost)
//    that applies before Instagram can measure them.
const COLLAPSE = [["height", "1px"], ["min-height", "0"], ["max-height", "1px"],
  ["overflow", "hidden"], ["visibility", "hidden"], ["margin", "0"],
  ["padding", "0"], ["border", "0"]];

const COLLAPSE_CSS = COLLAPSE.map(([prop, value]) => `${prop}: ${value} !important;`).join(" ");
const FEED_CSS = "html.rp-ig-feed, html.rp-ig-feed body, html.rp-ig-feed main { overflow-anchor: none !important; }";

// Style rules for posts already hidden, by the post's own link, newest last.
const MAX_REMEMBERED = 300;
const remembered = new Set();
let rememberedStyle = null;

function rememberPost(article) {
  const link = article.querySelector(CONTENT_LINK);
  const id = link && (link.getAttribute("href").match(/\/(?:p|reels?)\/([A-Za-z0-9_-]+)/) || [])[1];
  if (!id || remembered.has(id) || SETTINGS.debug) return; // ads often have no link of their own
  if (!rememberedStyle) {
    rememberedStyle = document.createElement("style");
    document.documentElement.appendChild(rememberedStyle);
  }
  remembered.add(id);
  const sheet = rememberedStyle.sheet;
  sheet.insertRule(`html.rp-ig-feed main article:has(a[href*="/${id}/"]) { ${COLLAPSE_CSS} }`, sheet.cssRules.length);
  if (remembered.size > MAX_REMEMBERED) {
    remembered.delete(remembered.values().next().value);
    sheet.deleteRule(0);
  }
}

function hide(el, reason) {
  if (!el || el.dataset.rpHidden) return;
  el.dataset.rpHidden = reason;
  if (SETTINGS.debug) {
    el.style.setProperty("outline", "3px solid red", "important");
    el.title = "rp·instavision would hide: " + reason;
  } else if (isFeedPage() && el.closest("main")) {
    for (const [prop, value] of COLLAPSE) el.style.setProperty(prop, value, "important");
  } else {
    el.style.setProperty("display", "none", "important");
  }
}

// Hide an element together with any wrappers that hold nothing else, so a
// removed menu item doesn't leave an empty slot behind.
function hideWithWrappers(el, reason) {
  while (el.parentElement && el.parentElement !== document.body &&
         el.parentElement.childElementCount === 1) {
    el = el.parentElement;
  }
  hide(el, reason);
}

// Labels looked for on the page, matched against the whole text of an element
// with no element children.
const SUGGESTED_HEADINGS = ["Suggested for you", "Suggested reels", "Suggested posts"];
const LABELS = new Set(["Ad", "Sponsored", "Follow", ...SUGGESTED_HEADINGS]);

// Every label found under `root`, as label -> elements, in one pass.
function findLabels(root) {
  const found = new Map();
  for (const el of root.querySelectorAll("span, div, a, h2, h3, h4, button")) {
    if (el.childElementCount) continue;
    const text = el.textContent.trim();
    if (LABELS.has(text)) found.set(text, [...(found.get(text) || []), el]);
  }
  return found;
}

// ---- Feed posts -------------------------------------------------------------

// Ads carry an "Ad" label by the account name ("Sponsored" until late 2026).
// "Ad" is short enough to turn up as a whole caption or comment on an ordinary
// post, so it only counts when the post has no link of its own, as ads don't.
function isAd(article, labels) {
  return labels.has("Sponsored") || (labels.has("Ad") && !article.querySelector(CONTENT_LINK));
}

// Only on the home feed. A post someone sends you is often from an account
// you don't follow, so it has a Follow button, and would otherwise be taken
// for a suggested post and hidden.
function checkFeedPosts() {
  if (!(SETTINGS.hideAds || SETTINGS.hideSuggested) || !isFeedPage()) return;
  for (const article of document.querySelectorAll("main article")) checkPost(article);
}

// For the layout warning: the posts let through, and whether any were hidden.
const keptPosts = new Set();
let hiddenAny = false;

function checkPost(article) {
  if (article.dataset.rpHidden) return;
  const labels = findLabels(article);

  if (SETTINGS.hideAds && isAd(article, labels)) {
    hiddenAny = true;
    hide(article, "sponsored post");
    return;
  }
  if (!SETTINGS.hideSuggested) return;

  // Posts from accounts you follow never show a Follow button next to the
  // name. One that does is from someone you don't follow.
  const header = article.querySelector("header");
  if (SUGGESTED_HEADINGS.some(h => labels.has(h)) ||
      (header ? findLabels(header) : labels).has("Follow")) {
    hiddenAny = true;
    rememberPost(article);
    hide(article, "suggested, or from an account you don't follow");
    return;
  }
  const link = article.querySelector(CONTENT_LINK);
  if (link) keptPosts.add(link.getAttribute("href"));
}

// ---- Suggestion blocks -------------------------------------------------------
// "Suggested for you" lists of accounts (right-hand column, feed carousels)
// and "Suggested reels" / "Suggested posts" carousels in the main feed. Walk
// up from the heading to the smallest block that also holds what the heading
// introduces: the "See all" link (to /explore/people/) for accounts, or links
// to posts or reels for a carousel.
//
// Fails safe: if that isn't found close by, or the block it reaches holds any
// notification, nothing is hidden. An earlier version also stopped at "two
// Follow buttons" and hid whatever it reached regardless; on the
// notifications page every "started following you" row has a Follow button,
// so it took the whole notifications list with it.

const NOTIFICATION_TEXT = /started following|liked your|commented|mentioned you|replied to|requested to follow|tagged you/i;

function hideSuggestedBlocks() {
  const labels = findLabels(document.body);
  for (const text of SUGGESTED_HEADINGS) {
    const target = text === "Suggested for you" ? 'a[href*="/explore/people"]' : CONTENT_LINK;
    for (const heading of labels.get(text) || []) {
      if (heading.closest("article") || heading.closest("[data-rp-hidden]")) continue;
      let box = heading;
      let found = false;
      for (let i = 0; i < 6 && box.parentElement; i++) {
        const parent = box.parentElement;
        if (parent === document.body || parent.tagName === "MAIN" ||
            parent.matches('[role="dialog"]') ||
            parent.querySelector("article, main")) break;
        box = parent;
        if (box.querySelector(target)) { found = true; break; }
      }
      if (!found || NOTIFICATION_TEXT.test(box.textContent)) continue;
      hide(box, text.toLowerCase());
    }
  }
}

// ---- Reels menu item ---------------------------------------------------------

function hideReelsLinks() {
  for (const a of document.querySelectorAll('a[href="/reels/"]')) {
    hideWithWrappers(a, "Reels menu item");
  }
}

// ---- Explore / search page ----------------------------------------------------
// On a phone /explore/ is the search page: a search box above a grid of
// recommended posts and reels. On a computer it's only the grid (search is a
// side panel). Keep the search box and the results of a search, and remove
// every block that holds a post or reel.
//
// Search results link to profiles (/<name>/) and tags (/explore/tags/...),
// never to posts or reels, so "contains a post or reel link" separates the
// recommendations from the search reliably.

const CONTENT_LINK = 'a[href*="/p/"], a[href*="/reel/"], a[href*="/reels/"]';

function isExplorePage() {
  return /^\/explore\/?$/.test(location.pathname);
}

function hideExploreGrid() {
  const main = document.querySelector("main") || document.body;
  const input = main.querySelector("input");

  if (input) {
    // Walk from the search box up to <main>. At each level, hide every
    // neighbouring block that holds a post or reel.
    for (let el = input; el && el !== main; el = el.parentElement) {
      for (const sib of el.parentElement ? el.parentElement.children : []) {
        if (sib !== el && !sib.dataset.rpHidden && sib.matches(`${CONTENT_LINK}, :has(${CONTENT_LINK})`)) {
          hide(sib, "Explore content");
        }
      }
    }
  } else {
    // No search box on the page (a computer): nothing in <main> is wanted.
    for (const child of main.children) {
      if (!child.classList.contains("rp-ig-message") && child.querySelector(CONTENT_LINK)) {
        hide(child, "Explore content");
      }
    }
  }

  if (!SETTINGS.debug) placeExploreMessage(main);
}

// One "Focus, Ruben!" on the page, a fixed distance below the search bar.
//
// It's positioned by measuring the search bar on screen rather than by where
// it sits in the page's structure: the block holding the search bar also
// holds the (now empty) space where the grid was, so "after the search bar's
// block" lands near the bottom of the page. Runs on every scan and on resize,
// because the search bar can load or move after the first one. The check is
// page-wide, so even two copies of the script running at once produce one.
const MESSAGE_GAP = 32;

function searchBarRect(main) {
  const input = main.querySelector("input") ||
                document.querySelector('input[placeholder*="Search" i], input[type="search"]');
  if (!input) return null;
  // The rounded bar drawn around the box: the widest wrapper that is still
  // about the height of the box itself.
  let bar = input;
  const h = input.getBoundingClientRect().height;
  while (bar.parentElement && bar.parentElement !== main && bar.parentElement !== document.body &&
         bar.parentElement.getBoundingClientRect().height <= h + 40) {
    bar = bar.parentElement;
  }
  const r = bar.getBoundingClientRect();
  return r.width && r.height ? r : null;
}

function placeExploreMessage(main) {
  const all = document.querySelectorAll(".rp-ig-message");
  all.forEach((m, i) => { if (i > 0) m.remove(); });
  let msg = all[0];
  if (!msg) {
    msg = document.createElement("div");
    msg.className = "rp-ig-message";
    msg.textContent = "Focus, Ruben!";
    msg.style.cssText = "position:absolute;z-index:1;pointer-events:none;text-align:center;" +
      "font-size:15px;color:#737373;font-family:-apple-system,BlinkMacSystemFont,sans-serif;";
    document.body.appendChild(msg);
  }

  const bar = searchBarRect(main);
  const r = bar || main.getBoundingClientRect();
  const top = (bar ? bar.bottom + MESSAGE_GAP : r.top + 40) + window.scrollY;
  msg.style.top = `${Math.round(top)}px`;
  msg.style.left = `${Math.round(r.left + window.scrollX)}px`;
  msg.style.width = `${Math.round(r.width)}px`;
}

window.addEventListener("resize", () => {
  if (SETTINGS.hideExplore && !SETTINGS.debug && isExplorePage()) {
    placeExploreMessage(document.querySelector("main") || document.body);
  }
});

// ---------------------------------------------------------------------------
// Videos in the feed: tap to pause or play, never open the Reels viewer
// ---------------------------------------------------------------------------
// Instagram opens the Reels viewer when you tap a video in the feed. This
// listens on window in the capture phase, so it runs before Instagram's own
// handlers, and when the tap lands on a video inside a feed post it stops the
// tap from going any further and toggles the video instead. Taps on buttons
// over the video (sound, tags) still go through.

const VIDEO_CONTROL = /audio|mute|sound|volume|tag/i;

function videoUnderPoint(article, x, y) {
  for (const video of article.querySelectorAll("video")) {
    const r = video.getBoundingClientRect();
    if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) return video;
  }
  return null;
}

function isVideoControl(target, article) {
  for (let el = target; el && el !== article; el = el.parentElement) {
    if (VIDEO_CONTROL.test(el.getAttribute("aria-label") || "")) return true;
    if (el.tagName === "BUTTON") return true;
  }
  return false;
}

function onFeedClick(e) {
  if (!SETTINGS.inlineVideo || e.button !== 0) return;
  const article = e.target.closest && e.target.closest("article");
  if (!article) return;
  const video = videoUnderPoint(article, e.clientX, e.clientY);
  if (!video || isVideoControl(e.target, article)) return;

  e.preventDefault();
  e.stopImmediatePropagation();
  if (video.paused) video.play().catch(() => {});
  else video.pause();
}

// ---------------------------------------------------------------------------
// A post or reel opened on its own: viewable, but no scrolling on
// ---------------------------------------------------------------------------
// A post or reel someone sends you opens at /p/<id>/, /reel/<id>/ or
// /reels/<id>/, usually as a pop-up over Messages. The reel version sits in
// the same scroller as the Reels tab. Block the wheel, swipes and up/down
// keys there, and hide the next/previous reel buttons, so it shows that one
// thing and stops. Left and right (photos in a carousel) still work.

function isReelPage() {
  return /^\/reels?\/[A-Za-z0-9_-]+\/?$/.test(location.pathname);
}

// A reel opened from Messages can show as a full-screen pop-up that has no
// <article> and keeps the /direct/ URL, so look for a video in a pop-up too.
function isReelView() {
  return isReelPage() || !!document.querySelector('[role="dialog"] video');
}

function isSingleView() {
  return isReelView() || /^\/p\/[A-Za-z0-9_-]+\/?$/.test(location.pathname) ||
         !!document.querySelector('[role="dialog"] article');
}

// The home feed, where suggested posts and ads are mixed in. Everywhere else
// a post is one you went to on purpose (a profile, or something sent to you).
function isFeedPage() {
  return location.pathname === "/";
}

const REEL_NAV_KEYS = new Set(["ArrowUp", "ArrowDown", "PageUp", "PageDown", "j", "k"]);

function lockReelScroll() {
  const block = e => {
    if (SETTINGS.noReelsFeed && isSingleView()) {
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  };
  window.addEventListener("wheel", block, { capture: true, passive: false });
  window.addEventListener("touchmove", block, { capture: true, passive: false });
  window.addEventListener("keydown", e => {
    if (REEL_NAV_KEYS.has(e.key) && !/^(INPUT|TEXTAREA)$/.test(e.target.tagName) &&
        !e.target.isContentEditable) block(e);
  }, { capture: true });
}

// Blocking gestures isn't always enough: swipe momentum, scroll snapping or
// Instagram's own code can still move the reel scroller. So in a reel view,
// freeze every scrollable box that holds a video where it is, and put back
// any scroll that gets through. Boxes without a video (comments) are left be.
const frozenScrollers = new Map(); // element -> scrollTop when frozen

function isScrollable(el) {
  if (el.scrollHeight <= el.clientHeight + 1) return false;
  if (el === document.scrollingElement) return true;
  return /(auto|scroll)/.test(getComputedStyle(el).overflowY);
}

function freezeReelScrollers() {
  if (!(SETTINGS.noReelsFeed && isReelView())) return unfreezeReelScrollers();
  const videos = document.querySelectorAll(isReelPage() ? "video" : '[role="dialog"] video');
  for (const video of videos) {
    const dialog = video.closest('[role="dialog"]');
    for (let el = video.parentElement; el; el = el.parentElement) {
      if (dialog && !dialog.contains(el)) break;
      if (frozenScrollers.has(el) || !isScrollable(el)) continue;
      frozenScrollers.set(el, el.scrollTop);
      el.style.setProperty("overflow-y", "hidden", "important");
      el.style.setProperty("overscroll-behavior", "none", "important");
    }
  }
  for (const [el] of frozenScrollers) if (!el.isConnected) frozenScrollers.delete(el);
}

function unfreezeReelScrollers() {
  for (const [el] of frozenScrollers) {
    el.style.removeProperty("overflow-y");
    el.style.removeProperty("overscroll-behavior");
  }
  frozenScrollers.clear();
}

function onFrozenScroll(e) {
  const el = e.target === document ? document.scrollingElement : e.target;
  const top = frozenScrollers.get(el);
  if (top !== undefined && el.scrollTop !== top) el.scrollTop = top;
}

function hideReelNavButtons() {
  for (const el of document.querySelectorAll('[aria-label*="reel" i]')) {
    // Only buttons that move between reels. Plain "Next" / "Go back" also page
    // through the photos in a carousel post, which should keep working.
    if (/\b(next|previous)\b.*\breel/i.test(el.getAttribute("aria-label"))) {
      hide(el.closest("button, [role='button']") || el, "next / previous reel button");
    }
  }
}

// ---------------------------------------------------------------------------
// Warning when Instagram changes its layout
// ---------------------------------------------------------------------------
// When Instagram renames a label or an element, a rule stops matching and
// nothing says so. Ads and suggestions make up about half the home feed, so a
// long run of posts with none hidden means they are no longer recognised.

const CLEAN_RUN = 30;

function layoutProblem() {
  if (!isFeedPage() || SETTINGS.followingFeed || !(SETTINGS.hideAds && SETTINGS.hideSuggested)) return null;
  const main = document.querySelector("main");
  if (main && main.scrollHeight > window.innerHeight * 2 && !main.querySelector("article")) {
    return "can't find the posts in the feed";
  }
  if (!hiddenAny && keptPosts.size >= CLEAN_RUN) return `no ads or suggestions found in ${CLEAN_RUN} posts`;
  return null;
}

// At most once a day, so a false alarm isn't a nuisance. Tap to dismiss.
function warnLayoutChanged(problem) {
  const today = new Date().toDateString();
  try {
    if (localStorage.getItem("rp-ig-warned") === today) return;
    localStorage.setItem("rp-ig-warned", today);
  } catch {} // storage can be blocked; show the note anyway
  const note = document.createElement("div");
  note.className = "rp-ig-warning";
  note.textContent = `instavision: ${problem}. The script may need updating.`;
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

// ---------------------------------------------------------------------------
// Driver
// ---------------------------------------------------------------------------

function scan() {
  if (SETTINGS.hideReelsNav) hideReelsLinks();
  checkFeedPosts();
  if (SETTINGS.hideSuggested) hideSuggestedBlocks();
  if (SETTINGS.hideExplore && isExplorePage()) hideExploreGrid();
  if (SETTINGS.noReelsFeed && isSingleView()) hideReelNavButtons();
  freezeReelScrollers();
}

let scanQueued = false;
function queueScan() {
  if (scanQueued) return;
  scanQueued = true;
  setTimeout(() => { scanQueued = false; scan(); }, 150);
}

function start() {
  // Hide the Reels link, and every post and reel tile on Explore, before
  // first paint, so they never flash up while the script finds their blocks.
  if (!SETTINGS.debug) {
    const style = document.createElement("style");
    style.textContent = FEED_CSS +
      (SETTINGS.hideReelsNav ? 'a[href="/reels/"] { display: none !important; }' : "") +
      (SETTINGS.hideExplore ? `html.rp-ig-explore main :is(${CONTENT_LINK}) { display: none !important; }` : "");
    document.documentElement.appendChild(style);
  }
  const markPage = () => {
    document.documentElement.classList.toggle("rp-ig-explore", isExplorePage());
    document.documentElement.classList.toggle("rp-ig-feed", isFeedPage());
  };
  markPage();

  window.addEventListener("click", onFeedClick, true);
  lockReelScroll();
  document.addEventListener("scroll", onFrozenScroll, true);
  // Freeze the reel scroller the moment a finger or wheel touches it, before
  // the first scroll, in case the 150ms scan hasn't caught it yet.
  for (const type of ["touchstart", "wheel"]) {
    window.addEventListener(type, freezeReelScrollers, { capture: true, passive: true });
  }

  // Instagram builds the page, and every post, after load. Feed posts are
  // checked straight away, before the browser draws them (see COLLAPSE);
  // everything else can wait for the batched scan.
  new MutationObserver(() => { checkFeedPosts(); queueScan(); }).observe(document.documentElement, {
    childList: true, subtree: true
  });

  // Instagram is a single-page app: moving around changes the URL without
  // loading a new page. Check for that and redirect or re-scan as needed.
  let lastUrl = location.href;
  setInterval(() => {
    if (location.href === lastUrl) return;
    lastUrl = location.href;
    if (redirectIfNeeded()) return;
    markPage();
    if (!isExplorePage()) document.querySelectorAll(".rp-ig-message").forEach(e => e.remove());
    queueScan();
  }, 300);

  queueScan();
  watchLayout();
}

// Entry point. Kept at the end of the file so every constant above exists
// before anything runs.
// At document-start the page can be so new it has no <html> element yet;
// wait for it before adding styles and observers.
function whenRootExists(fn) {
  if (document.documentElement) return fn();
  new MutationObserver((_, obs) => {
    if (document.documentElement) { obs.disconnect(); fn(); }
  }).observe(document, { childList: true });
}

if (!redirectIfNeeded()) whenRootExists(start);