/* The few WebExtension calls the Safari extension makes (no @types/chrome
   here): Safari has them as browser.*, with promises. */

export interface Sender { url?: string; tab?: { id?: number }; frameId?: number }

export interface Extension {
  runtime: {
    sendMessage(message: unknown): Promise<unknown>;
    onMessage: { addListener(listener: (message: unknown, sender: Sender) => unknown): void };
  };
  scripting: {
    executeScript<A extends unknown[], R>(options: {
      target: { tabId: number; frameIds?: number[] };
      world: 'MAIN';
      injectImmediately?: boolean;
      func: (...args: A) => R;
      args: A;
    }): Promise<{ result?: R }[]>;
  };
  storage: { local: {
    get(key: string): Promise<Record<string, unknown>>;
    set(items: Record<string, unknown>): Promise<void>;
  } };
  declarativeNetRequest: {
    getDynamicRules(): Promise<{ id: number }[]>;
    updateDynamicRules(options: { removeRuleIds: number[]; addRules: unknown[] }): Promise<void>;
    updateEnabledRulesets(options: { disableRulesetIds?: string[]; enableRulesetIds?: string[] }): Promise<void>;
  };
}

export const extension = () => {
  const global = globalThis as { browser?: Extension; chrome?: Extension };
  return (global.browser ?? global.chrome)!;
};
