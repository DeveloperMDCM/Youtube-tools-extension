import { DEFAULT_YT_SETTINGS, YT_SETTINGS_KEY } from '../shared/ytSettings';

chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.local.get([YT_SETTINGS_KEY], (existing) => {
    if (existing[YT_SETTINGS_KEY] === undefined) {
      chrome.storage.local.set({
        [YT_SETTINGS_KEY]: JSON.stringify(DEFAULT_YT_SETTINGS),
      });
    }
  });
  void ensureLoaderReferer();
});

chrome.runtime.onStartup.addListener(() => {
  void ensureLoaderReferer();
});

// /api/v2/download returns api_key_required unless the request looks like it came from loader.to.
// Chrome fetch() cannot set Referer, so the service worker adds it with DNR.
const LOADER_REFERER_RULE_ID = 91001;
let loaderRefererSignature = '';

function needsLoaderReferer(url: string) {
  try {
    const host = new URL(url).hostname;
    return /(^|\.)savenow\.to$/i.test(host) || /(^|\.)lbserver\.xyz$/i.test(host);
  } catch {
    return false;
  }
}

function headerValue(headers: Record<string, string> | undefined, name: string) {
  if (!headers) return '';
  const wanted = name.toLowerCase();
  for (const [key, value] of Object.entries(headers)) {
    if (key.toLowerCase() === wanted && value) return value;
  }
  return '';
}

function ensureLoaderReferer(referer = 'https://en.loader.to/', origin = 'https://en.loader.to'): Promise<void> {
  const dnr = chrome.declarativeNetRequest;
  if (!dnr?.updateSessionRules) return Promise.resolve();
  const signature = `${referer}|${origin}`;
  if (loaderRefererSignature === signature) return Promise.resolve();
  return dnr
    .updateSessionRules({
      removeRuleIds: [LOADER_REFERER_RULE_ID],
      addRules: [
        {
          id: LOADER_REFERER_RULE_ID,
          priority: 1,
          action: {
            type: chrome.declarativeNetRequest.RuleActionType.MODIFY_HEADERS,
            requestHeaders: [
              { header: 'referer', operation: chrome.declarativeNetRequest.HeaderOperation.SET, value: referer },
              { header: 'origin', operation: chrome.declarativeNetRequest.HeaderOperation.SET, value: origin },
            ],
          },
          condition: {
            // Job create + gateway resolve need loader.to Referer on SaveNow hosts.
            regexFilter: '^https://([^/]+\\.)?(savenow\\.to|lbserver\\.xyz)/',
            resourceTypes: [
              chrome.declarativeNetRequest.ResourceType.XMLHTTPREQUEST,
              chrome.declarativeNetRequest.ResourceType.OTHER,
            ],
          },
        },
      ],
    })
    .then(() => {
      loaderRefererSignature = signature;
    });
}

const FORBIDDEN_FETCH_HEADERS = /^(referer|referrer|origin|cookie|host|connection|content-length|x-yt-referer|x-yt-origin)$/i;

function safeRequestHeaders(headers: Record<string, string> | undefined) {
  const safe: Record<string, string> = {};
  for (const [key, value] of Object.entries(headers || {})) {
    if (!FORBIDDEN_FETCH_HEADERS.test(key)) safe[key] = value;
  }
  return safe;
}

type GmXhrMessage = {
  type: 'GM_XHR';
  method?: string;
  url: string;
  headers?: Record<string, string>;
  data?: string;
  timeout?: number;
  anonymous?: boolean;
};

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type === 'YT_TOOLS_PING' || message?.message === 'YT_TOOLS_PING') {
    sendResponse({ ok: true, version: chrome.runtime.getManifest().version });
    return true;
  }

  // Privileged fetch (bypasses page CORS) — used by content GM_xmlhttpRequest polyfill
  if (message?.type === 'GM_XHR' && typeof message.url === 'string') {
    const req = message as GmXhrMessage;
    const ctrl = new AbortController();
    const timeoutMs = Number(req.timeout) || 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    if (timeoutMs > 0) {
      timer = setTimeout(() => ctrl.abort(), timeoutMs);
    }

    const headers = safeRequestHeaders(req.headers);
    const referer = headerValue(req.headers, 'X-Yt-Referer') || 'https://en.loader.to/';
    const origin = headerValue(req.headers, 'X-Yt-Origin') || 'https://en.loader.to';
    const prepare = needsLoaderReferer(req.url)
      ? ensureLoaderReferer(referer, origin).catch(() => undefined)
      : Promise.resolve();

    prepare.then(() =>
      fetch(req.url, {
        method: (req.method || 'GET').toUpperCase(),
        headers,
        body: req.data,
        signal: ctrl.signal,
        credentials: req.anonymous ? 'omit' : 'include',
      })
    )
      .then(async (res) => {
        const responseText = await res.text();
        sendResponse({
          ok: true,
          status: res.status,
          statusText: res.statusText,
          responseText,
          finalUrl: res.url,
        });
      })
      .catch((err) => {
        const aborted = ctrl.signal.aborted;
        sendResponse({
          ok: false,
          error: aborted ? 'timeout' : err instanceof Error ? err.message : String(err),
          aborted,
        });
      })
      .finally(() => {
        if (timer) clearTimeout(timer);
      });

    return true; // async sendResponse
  }

  return false;
});
