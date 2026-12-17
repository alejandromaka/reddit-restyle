/* What a report on a post or comment can say. First reddit.com's own report
   dialog: www.reddit.com/svc/shreddit/report-form, the very form reddit.com
   opens on Report (its reasons, each one's meaning, the question under it and
   its choices; the subreddit's rules for the thing). Asked for through the
   Safari extension's background page (src/extension/background.js): the page
   is old.reddit.com, and www.reddit.com doesn't answer it across sites.
   Without the extension, or if the form doesn't come, reporting fails and the
   sheet says why: no fallback. */

// What a report can say: reddit.com's report form, its first step
export type Rules = Step[];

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

// reddit.com's report form (its HTML) as steps: the first step's reasons (its
// buttons, each with its meaning), and under each, by its next action:
// options (a question and its choices: its template), submit (a reason),
// url (a form on reddit's help site), subreddit_rules (the rules for it, then
// Custom response). A choice's report says its reason and the choice
// ("Spam: Other"), as reddit's text reasons go. None found: [] (not a form)
export function readReportForm(html: string): Step[] {
  const page = new DOMParser().parseFromString(html, 'text/html');
  const templates = [...page.querySelectorAll('template')];
  const template = (slot: string | null) => (slot ? templates.find((each) => each.getAttribute('slot') === slot)?.content ?? null : null);
  const site = (text: string): Step['reason'] => ({ kind: 'site', text: text.slice(0, REASON_LIMIT), usernames: false });
  const link = (url: string | null) => (url && /^https:\/\//.test(url) ? { prompt: '', url, button: 'Submit' } : null);
  const first = template('REPORT_REASONS') ?? page;  // its first step: a template, as each step after it
  return [...first.querySelectorAll<HTMLButtonElement>('button[name="REPORT_REASONS"]')].flatMap((button): Step[] => {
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
    // submit, or a flow of reddit.com's own (self-harm's): a reason by its name
    return [{ ...step(label), about, reason: site(label) }];
  });
}

// What a report can say: reddit.com's own report form for the thing, asked
// for through the Safari extension (its HTML). No fallback: without the
// extension, or when the form doesn't come or says nothing, it fails, and the
// report sheet shows why
interface ExtensionRuntime { sendMessage: (message: unknown) => Promise<unknown> }

export async function fetchRules(thing: { id: string; kind: 'post' | 'comment'; subreddit: string }): Promise<Rules> {
  const runtime = (globalThis as { browser?: { runtime?: ExtensionRuntime } }).browser?.runtime;
  if (typeof runtime?.sendMessage !== 'function') throw new Error('Reporting needs the Safari extension (it reads reddit.com’s report form)');
  const permalink = thing.kind === 'post' ? `/r/${thing.subreddit}/comments/${thing.id.replace(/^t3_/, '')}/` : null;
  const answer = (await runtime.sendMessage({ type: 'report-form', thingId: thing.id, permalink })) as { html?: string; error?: string } | undefined;
  if (!answer?.html) throw new Error(`reddit.com’s report form didn’t come: ${answer?.error ?? 'no answer from the extension'}`);
  const form = readReportForm(answer.html);
  if (!form.length) throw new Error('reddit.com’s report form came with no reasons in it');
  return form;
}
