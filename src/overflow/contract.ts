/* What a report on a post or comment can say. First reddit.com's own report
   dialog: www.reddit.com/svc/shreddit/report-form, the very form reddit.com
   opens on Report (its reasons, each one's meaning, the question under it and
   its choices; the subreddit's rules for the thing). Asked for through the
   Safari extension's background page (src/extension/background.js): the page
   is old.reddit.com, and www.reddit.com doesn't answer it across sites.
   Without the extension, or if the form doesn't come: /r/name/about/rules.json,
   its own rules (each for posts, comments or both) and reddit's: site_rules_flow
   (else site_rules, a plain list). reportFlow lays them out as reddit.com
   does: "Breaks r/name rules" first, then reddit's. */

import { fetchJson } from '../core/http';

// One of reddit's report steps, as rules.json gives it
interface RedditStep {
  reasonTextToShow: string;          // its name
  reasonText?: string;               // what a report says ('' when it asks more)
  nextStepHeader?: string;           // the question under it
  nextStepReasons?: RedditStep[];
  fileComplaint?: boolean;           // not a report: a form on reddit.com
  complaintPrompt?: string;
  complaintUrl?: string;             // its "(thing)": what's reported
  complaintButtonText?: string;
  canWriteNotes?: boolean;           // more to say, in your words
  notesInputTitle?: string;
  isAbuseOfReportButton?: boolean;   // a shorter note
  canSpecifyUsernames?: boolean;     // who: its author
}

interface RedditRules {
  rules: { short_name: string; violation_reason?: string; description?: string; kind: 'link' | 'comment' | 'all' }[];
  site_rules: string[];
  site_rules_flow?: RedditStep[];
}

export interface Rule {
  label: string;                      // what a report by it says (its violation_reason, else its name), as reddit.com lists it
  about: string;                      // what it means, in the moderators' words
  on: 'post' | 'comment' | 'all';     // what it's for
}

export interface Rules {
  subreddit: Rule[];
  reddit: Step[];                     // reddit's report steps
  form?: Step[];                      // reddit.com's report, whole (its first step: these); else the two above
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

const ON = { link: 'post', comment: 'comment', all: 'all' } as const;

const step = (label: string): Step => ({ label, about: '', question: null, next: [], reason: null, notes: null, complaint: null });

function readStep(redditStep: RedditStep): Step {
  const next = (redditStep.nextStepReasons ?? []).map(readStep);
  const { complaintUrl, reasonText } = redditStep;
  return {
    ...step(redditStep.reasonTextToShow),
    question: next.length ? redditStep.nextStepHeader || null : null,
    next,
    // a last step without reasonText still reports (by its name, as reddit.com would show it): else Submit could never be tapped
    reason: !next.length && !redditStep.fileComplaint ? { kind: 'site', text: reasonText || redditStep.reasonTextToShow, usernames: Boolean(redditStep.canSpecifyUsernames) } : null,
    notes: redditStep.canWriteNotes ? { title: redditStep.notesInputTitle || 'Additional information (optional)', limit: redditStep.isAbuseOfReportButton ? 250 : 2000 } : null,
    complaint: redditStep.fileComplaint && complaintUrl
      ? { prompt: redditStep.complaintPrompt ?? '', url: complaintUrl, button: redditStep.complaintButtonText || 'Continue' }
      : null,
  };
}

export const readRules = (answer: RedditRules): Rules => ({
  subreddit: answer.rules.map((rule) => ({ label: rule.violation_reason || rule.short_name, about: rule.description ?? '', on: ON[rule.kind] })),
  reddit: answer.site_rules_flow?.length
    ? answer.site_rules_flow.map(readStep)
    : answer.site_rules.map((rule) => ({ ...step(rule), reason: { kind: 'site', text: rule, usernames: false } })),
});

// The longest reason reddit takes (r2's VLength): Custom response's limit too
export const REASON_LIMIT = 100;

// The report's first choices, as reddit.com's: the subreddit's rules for it
// (behind "Breaks r/name rules", a list with no question over it, Custom
// response last), then reddit's
export function reportFlow(rules: Rules, thing: { kind: 'post' | 'comment'; subreddit: string }): Step[] {
  if (rules.form?.length) return rules.form;
  const own = rules.subreddit.filter(({ on }) => on === 'all' || on === thing.kind);
  const custom: Step = { ...step('Custom response'), reason: { kind: 'other', text: '', usernames: false }, notes: { title: 'Custom response', limit: REASON_LIMIT } };
  const breaks: Step = {
    ...step(`Breaks r/${thing.subreddit} rules`),
    next: [...own.map((rule) => ({ ...step(rule.label), about: rule.about, reason: { kind: 'rule' as const, text: rule.label, usernames: false } })), custom],
  };
  return own.length ? [breaks, ...rules.reddit] : rules.reddit;
}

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

export const rulesUrl = (subreddit: string) => `/r/${subreddit}/about/rules.json?raw_json=1`;

export const fetchRulesJson = async (subreddit: string) => readRules(await fetchJson<RedditRules>(rulesUrl(subreddit)));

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

// reddit.com's report form for a thing, through the Safari extension (its
// HTML); null where there's no extension to ask
interface ExtensionRuntime { sendMessage: (message: unknown) => Promise<unknown> }
const extension = (): ExtensionRuntime | null => {
  const runtime = (globalThis as { browser?: { runtime?: ExtensionRuntime } }).browser?.runtime;
  return typeof runtime?.sendMessage === 'function' ? runtime : null;
};

export async function fetchReportForm(thing: { id: string; kind: 'post' | 'comment'; subreddit: string }): Promise<Step[] | null> {
  const runtime = extension();
  if (!runtime) return null;
  const permalink = thing.kind === 'post' ? `/r/${thing.subreddit}/comments/${thing.id.replace(/^t3_/, '')}/` : null;
  const answer = (await runtime.sendMessage({ type: 'report-form', thingId: thing.id, permalink })) as { html?: string; error?: string } | undefined;
  if (!answer?.html) throw new Error(answer?.error ?? 'no answer from the extension');
  return readReportForm(answer.html);
}

// What a report can say: reddit.com's form where it comes (and says
// anything), else rules.json (the console says why)
export async function fetchRules(thing: { id: string; kind: 'post' | 'comment'; subreddit: string }): Promise<Rules> {
  try {
    const form = await fetchReportForm(thing);
    if (form?.length) return { subreddit: [], reddit: [], form };
    if (form) console.warn('reddit.com’s report form had no reasons; using rules.json');
  } catch (error) {
    console.warn('reddit.com’s report form didn’t come; using rules.json:', error);
  }
  return fetchRulesJson(thing.subreddit);
}
