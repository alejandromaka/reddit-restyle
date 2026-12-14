/* Reddit Restyle's background page (the Safari extension only): asks
   www.reddit.com for its report form, which old.reddit.com's page can't (a
   request across sites, and reddit.com allows none). Only that form, only for
   a post or comment: nothing else is fetched for the page. */

const THING = /^t[13]_[a-z0-9]+$/;
const PERMALINK = /^\/r\/[A-Za-z0-9_]+\/comments\/[a-z0-9]+\/$/;

browser.runtime.onMessage.addListener((message, sender) => {
  if (message?.type !== 'report-form' || !sender.url?.startsWith('https://old.reddit.com/')) return undefined;
  if (!THING.test(message.thingId ?? '') || (message.permalink != null && !PERMALINK.test(message.permalink))) {
    return Promise.resolve({ error: 'not a post or comment' });
  }
  const url = new URL('https://www.reddit.com/svc/shreddit/report-form');
  url.searchParams.set('is_desktop', 'true');
  url.searchParams.set('thing_id', message.thingId);
  url.searchParams.set('flow_type', 'INLINE_CONTENT');
  if (message.permalink) url.searchParams.set('permalink', message.permalink);
  return fetch(url, { credentials: 'include', headers: { Accept: 'text/vnd.reddit.partial+html, text/html;q=0.9' } })
    .then(async (response) => (response.ok ? { html: await response.text() } : { error: `${url.pathname}: ${response.status}` }))
    .catch((error) => ({ error: String(error) }));
});
