/* What a report can say: reddit.com's own report form
   (www.reddit.com/svc/shreddit/report-form), fetched by the extension's
   background page. */

// The report form: its steps and its own words around them
export interface Rules {
  steps: Step[];
  intro: string;
  help: { text: string; href?: string }[];   // "Not sure…", with its links
  thanks: { title: string; text: string };
}

// What a report says: one of the subreddit's rules, your own words (Custom
// response), or one of reddit's reasons (and a note, and who it's about, where reddit asks)
export type ReportReason =
  | { kind: 'rule'; text: string }
  | { kind: 'other'; text: string }
  | { kind: 'site'; text: string; notes: string; usernames: string | null };

// A choice in the report: a reason it sends, a question with more choices
// under it, or a form on reddit.com instead
export interface Step {
  label: string;
  about: string;                                  // a rule's meaning ('' none)
  question: string | null;                        // more to choose (next)
  next: Step[];
  reason: { kind: 'rule' | 'site' | 'other'; text: string; usernames: boolean } | null;  // what it sends (other: your words, typed in)
  notes: { title: string; limit: number } | null;  // a box for more, in your words
  complaint: { prompt: string; url: string; button: string } | null;
}

const step = (label: string): Step => ({ label, about: '', question: null, next: [], reason: null, notes: null, complaint: null });

// The longest reason reddit takes (r2's VLength): Custom response's limit too
export const REASON_LIMIT = 100;

// The steps chosen so far (by place in each list), each with its choices
export function stepsAt(flow: Step[], trail: number[]) {
  const steps: Step[] = [];
  let choices = flow;
  for (const at of trail) {
    const chosen = choices[at];
    if (!chosen) break;
    steps.push(chosen);
    choices = chosen.next;
  }
  return { steps, choices };
}

// A form's address on reddit.com, for what's reported
export const complaintUrl = (url: string, id: string) => url.replace(/\(thing\)|%28thing%29/gi, id);

const words = (node: Element | null | undefined) => (node?.textContent ?? '').replace(/\s+/g, ' ').trim();

// The report form's HTML: each reason by its next action (options, submit,
// url, subreddit_rules), and its words. Throws on anything missing
export function readReportForm(html: string): Rules {
  const page = new DOMParser().parseFromString(html, 'text/html');
  const templates = [...page.querySelectorAll('template')];
  const template = (slot: string | null) => (slot ? templates.find((each) => each.getAttribute('slot') === slot)?.content ?? null : null);
  const site = (text: string): Step['reason'] => ({ kind: 'site', text: text.slice(0, REASON_LIMIT), usernames: false });
  const link = (url: string | null) => (url && /^https:\/\//.test(url) ? { prompt: '', url, button: 'Submit' } : null);
  const first = template('REPORT_REASONS') ?? page;
  const steps = [...first.querySelectorAll<HTMLButtonElement>('button[name="REPORT_REASONS"]')].flatMap((button): Step[] => {
    const label = words(button);
    if (!label) return [];
    const about = button.dataset.description?.trim() ?? '';
    const action = button.getAttribute('data-nextaction');
    const under = template(button.getAttribute('data-next-step'));
    if (action === 'url') {
      const complaint = link(button.getAttribute('data-ref'));
      return complaint ? [{ ...step(label), about, complaint }] : [];
    }
    if ((action === 'options' || action === 'subreddit_rules') && under) {
      const rules = action === 'subreddit_rules';
      const next = [...under.querySelectorAll('faceplate-radio-input')].flatMap((radio): Step[] => {
        const choice = words(radio);
        const then = radio.getAttribute('data-nextaction');
        if (!choice) return [];
        if (then === 'url') {
          const complaint = link(radio.getAttribute('data-ref'));
          return complaint ? [{ ...step(choice), complaint }] : [];
        }
        if (rules && radio.getAttribute('value') === 'customResponse') {
          return [{ ...step(choice), reason: { kind: 'other', text: '', usernames: false }, notes: { title: words(under.querySelector('free-textbox [slot="label"]')) || choice, limit: REASON_LIMIT } }];
        }
        return [{ ...step(choice), reason: rules ? { kind: 'rule', text: choice, usernames: false } : site(`${label}: ${choice}`) }];
      });
      if (!next.length) return [];
      return [{ ...step(label), about, question: rules ? null : words(under.querySelector('.text-18')) || null, next }];
    }
    // submit, or a flow of reddit.com's own: a reason by its name
    return [{ ...step(label), about, reason: site(label) }];
  });
  const missing = (what: string) => { throw new Error(`reddit.com’s report form has no ${what}`); };
  if (!steps.length) missing('reasons');
  const intro = words(first.querySelector('policy-options > div > span')) || missing('intro');
  const info = first.querySelector('svg[icon-name="info"]')?.closest('div')?.parentElement?.querySelector(':scope > span') ?? missing('help line');
  const help = [...info.childNodes].flatMap((node) => {
    const text = (node.textContent ?? '').replace(/\s+/g, ' ');
    if (!text.trim()) return [];
    return node instanceof Element && node.tagName === 'A' ? [{ text: text.trim(), href: node.getAttribute('href') ?? missing('help link') }] : [{ text }];
  });
  const success = template('SUCCESS') ?? missing('thanks');
  const thanks = {
    title: words(success.querySelector('[data-testid="main-title"]')) || missing('thanks title'),
    text: words(success.querySelector('[data-testid="main-title-message"]')) || missing('thanks text'),
  };
  return { steps, intro, help, thanks };
}

// The report form for a thing; fails, with why, if it doesn't come
interface ExtensionRuntime { sendMessage: (message: unknown) => Promise<unknown> }

export async function fetchRules(thing: { id: string; kind: 'post' | 'comment'; subreddit: string }): Promise<Rules> {
  const runtime = (globalThis as { browser?: { runtime?: ExtensionRuntime } }).browser?.runtime;
  if (typeof runtime?.sendMessage !== 'function') throw new Error('Reporting needs the Safari extension (it reads reddit.com’s report form)');
  const permalink = thing.kind === 'post' ? `/r/${thing.subreddit}/comments/${thing.id.replace(/^t3_/, '')}/` : null;
  const answer = (await runtime.sendMessage({ type: 'report-form', thingId: thing.id, permalink })) as { html?: string; error?: string } | undefined;
  if (!answer?.html) throw new Error(`reddit.com’s report form didn’t come: ${answer?.error ?? 'no answer from the extension'}`);
  return readReportForm(answer.html);
}
