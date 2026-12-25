// Optional usage counts. Nothing is loaded or sent while provider is ''.
// Never pass nicknames, look codes or anything else a player typed.
export const CONFIG = {
  provider: '', // '' (off) | 'plausible' | 'ga4' | 'cloudflare'
  plausibleDomain: '', // e.g. 'kwchenm.github.io/glam360'
  ga4Id: '', // e.g. 'G-XXXXXXXXXX'
  cloudflareToken: '', // Cloudflare Web Analytics counts page views only; other events are ignored
  debug: false, // print events to the console
};
export const EVENTS = ['page_view', 'first_equip', 'theme_score', 'share_card_saved', 'native_share', 'friend_challenge_opened', 'duo_card_saved'];

const optedOut = () => navigator.globalPrivacyControl === true || navigator.doNotTrack === '1';
function script(src, attrs = {}) {
  const s = document.createElement('script');
  s.async = true; s.src = src;
  for (const [k, v] of Object.entries(attrs)) s.setAttribute(k, v);
  document.head.append(s);
}
let send = null;
export function initAnalytics() {
  if (!CONFIG.provider || optedOut()) return;
  // the address without its hash, which can hold a look or a nickname
  const url = location.origin + location.pathname;
  if (CONFIG.provider === 'plausible' && CONFIG.plausibleDomain) {
    window.plausible = window.plausible || function () { (window.plausible.q = window.plausible.q || []).push(arguments); };
    script('https://plausible.io/js/script.manual.js', { 'data-domain': CONFIG.plausibleDomain });
    send = (e, p) => window.plausible(e === 'page_view' ? 'pageview' : e, { u: url, props: p });
  } else if (CONFIG.provider === 'ga4' && CONFIG.ga4Id) {
    window.dataLayer = window.dataLayer || [];
    const gtag = function () { window.dataLayer.push(arguments); };
    gtag('js', new Date());
    gtag('config', CONFIG.ga4Id, { send_page_view: false, page_location: url, allow_google_signals: false });
    script(`https://www.googletagmanager.com/gtag/js?id=${CONFIG.ga4Id}`);
    send = (e, p) => gtag('event', e, { ...p, page_location: url });
  } else if (CONFIG.provider === 'cloudflare' && CONFIG.cloudflareToken) {
    script('https://static.cloudflareinsights.com/beacon.min.js', { 'data-cf-beacon': JSON.stringify({ token: CONFIG.cloudflareToken }) });
  }
}
export function track(event, props = {}) {
  if (CONFIG.debug) console.info('[track]', event, props);
  if (!EVENTS.includes(event)) { console.warn('unknown event', event); return; }
  try { send?.(event, props); } catch { /* counting must never break the game */ }
}
export const scoreBand = (n) => (n >= 90 ? '90-100' : n >= 80 ? '80-89' : n >= 70 ? '70-79' : n >= 58 ? '58-69' : '0-57');
