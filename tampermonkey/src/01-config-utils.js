// =============================================================================
// 01-config-utils.js — Config, helpers, runtime, Notify
// Source lines 101-368 of youtube_script_new_ui.js
// =============================================================================

  let validoUrl = document.location.href;
  // When true (Chrome/Edge/Firefox extension), the in-page gear menu is hidden;
  // the extension popup is the only settings UI.
  const IS_EXTENSION = !!globalThis.__YT_TOOLS_EXTENSION__;
  const $e = (el) => document.querySelector(el); // any element
  const $id = (el) => document.getElementById(el); // element by id
  const $m = (el) => document.querySelectorAll(el); // multiple all elements
  const $cl = (el, pty) => document.createElement(el); // create element
  const $sp = (el, pty) => document.documentElement.style.setProperty(el, pty); // set property variable css
  const $ap = (el) => document.body.appendChild(el); // append element
  const apiDislikes = "https://returnyoutubedislikeapi.com/Votes?videoId="; // Api dislikes
  const apiGoogleTranslate = "https://translate.googleapis.com/translate_a/t"; // Api google translate
  let selectedBgColor = "#0c0c0c"; // Background color menu default
  let selectedTextColor = "#ffffff"; // Text color menu default
  let selectedBgAccentColor = "#ff0000"; // Accent color menu default
  const urlSharedCode = "https://greasyfork.org/es/scripts/460680-youtube-tools-all-in-one-local-download-mp3-mp4-higt-quality-return-dislikes-and-more";
  const API_URL_AUDIO_VIDEO = "https://p.savenow.to/ajax/download.php?copyright=0&allow_extended_duration=1&" // API URL AUDIO VIDEO
  const API_KEY_DEVELOPERMDCM = 'dfcb6d76f2f6a9894gjkege8a4ab232222';  // API KEY FOR DOWNLOAD AUDIO VIDEO
  // Download API fallbacks (region/session issues)
  const DOWNLOAD_API_FALLBACK_BASES = [
    "https://p.savenow.to",
    "https://p.lbserver.xyz",
  ];
  // Alternative provider fallback
  const DUBS_START_ENDPOINT = "https://dubs.io/wp-json/tools/v1/download-video";
  const DUBS_STATUS_ENDPOINT = "https://dubs.io/wp-json/tools/v1/status-video";

  // for translate comments video
  const languagesTranslate = {
    "af": "Afrikaans",
    "sq": "Albanian",
    "am": "Amharic",
    "ar": "Arabic",
    "hy": "Armenian",
    "az": "Azerbaijani",
    "eu": "Basque",
    "be": "Belarusian",
    "bn": "Bengali",
    "bs": "Bosnian",
    "bg": "Bulgarian",
    "ca": "Catalan",
    "ceb": "Cebuano",
    "zh-CN": "Chinese (Simplified)",
    "zh-TW": "Chinese (Traditional)",
    "co": "Corsican",
    "hr": "Croatian",
    "cs": "Czech",
    "da": "Danish",
    "nl": "Dutch",
    "en": "English",
    "eo": "Esperanto",
    "et": "Estonian",
    "fi": "Finnish",
    "fr": "French",
    "fy": "Frisian",
    "gl": "Galician",
    "ka": "Georgian",
    "de": "German",
    "el": "Greek",
    "gu": "Gujarati",
    "ht": "Haitian Creole",
    "ha": "Hausa",
    "haw": "Hawaiian",
    "iw": "Hebrew",
    "hi": "Hindi",
    "hmn": "Hmong",
    "hu": "Hungarian",
    "is": "Icelandic",
    "ig": "Igbo",
    "id": "Indonesian",
    "ga": "Irish",
    "it": "Italian",
    "ja": "Japanese",
    "jw": "Javanese",
    "kn": "Kannada",
    "kk": "Kazakh",
    "km": "Khmer",
    "ko": "Korean",
    "ku": "Kurdish",
    "ky": "Kyrgyz",
    "lo": "Lao",
    "la": "Latin",
    "lv": "Latvian",
    "lt": "Lithuanian",
    "lb": "Luxembourgish",
    "mk": "Macedonian",
    "mg": "Malagasy",
    "ms": "Malay",
    "ml": "Malayalam",
    "mt": "Maltese",
    "mi": "Maori",
    "mr": "Marathi",
    "mn": "Mongolian",
    "my": "Myanmar (Burmese)",
    "ne": "Nepali",
    "no": "Norwegian",
    "ny": "Nyanja (Chichewa)",
    "ps": "Pashto",
    "fa": "Persian",
    "pl": "Polish",
    "pt": "Portuguese",
    "pa": "Punjabi",
    "ro": "Romanian",
    "ru": "Russian",
    "sm": "Samoan",
    "gd": "Scots Gaelic",
    "sr": "Serbian",
    "st": "Sesotho",
    "sn": "Shona",
    "sd": "Sindhi",
    "si": "Sinhala",
    "sk": "Slovak",
    "sl": "Slovenian",
    "so": "Somali",
    "es": "Spanish",
    "su": "Sundanese",
    "sw": "Swahili",
    "sv": "Swedish",
    "tl": "Tagalog (Filipino)",
    "tg": "Tajik",
    "ta": "Tamil",
    "te": "Telugu",
    "th": "Thai",
    "tr": "Turkish",
    "uk": "Ukrainian",
    "ur": "Urdu",
    "uz": "Uzbek",
    "vi": "Vietnamese",
    "cy": "Welsh",
    "xh": "Xhosa",
    "yi": "Yiddish",
    "yo": "Yoruba",
    "zu": "Zulu"
  }


   // var for wave
  let currentVideo = null;

  let waveStyle = 'dinamica';
  let audioCtx = null;
  let analyser = null;
  let source = null;
  let animationId = null;
  let canvas = null;
  let ctx = null;
  let controlPanel = null;
  let bufferLength = 0;
  let dataArray = null;
  let smoothedData = [];
  let isSetup = false;
  const smoothingFactor = 0.05;
  const canvasHeight = 240;
  const scale = canvasHeight / 90;

  const PROCESSED_FLAG = 'wave_visualizer_processed';

  // ------------------------------
  // PERF: runtime guards + dynamic style (avoid style/event/interval leaks)
  // ------------------------------
  const __ytToolsRuntime = {
    dynamicStyleEl: null,
    dynamicCssLast: '',
    settingsLoaded: false,
    bookmarkClickHandlerInitialized: false,
    bookmarksPanelOpen: false,
    continueWatching: {
      enabled: false,
      map: null,
      flushT: null,
      boundVideo: null,
      boundVideoId: null,
      lastSaveAt: 0,
      lastSavedTime: -1,
      lastKnownVideoId: null,
      navHandlerInitialized: false,
      panelOpen: false,
      clickHandlerInitialized: false,
      pagehideHandlerInitialized: false,
      handlers: null,
    },
    shortsChannelName: {
      enabled: false,
      observer: null,
      io: null,
      scanT: null,
      cache: new Map(),        // videoId -> channelName
      inflight: new Map(),     // videoId -> Promise<string>
      fetchChain: Promise.resolve(),
    },
    dislikesCache: {
      videoId: null,
      dislikes: null,
      ts: 0,
    },
    downloadClickHandlerInitialized: false,
    transcriptClickHandlerInitialized: false,
    transcriptPanelOpen: false,
    shortsObserver: null,
    statsObserver: null,
    statsIntervalId: null,
    lockupCachedStatsObserver: null,
    lockupCachedStatsObserveTarget: null,
    lockupCachedStatsIntervalId: null,
    updateShortsViewsButton: function () {},
    updateShortsRatingButton: function () {},
    updateShortsDislikeButton: function () {},
    saveNowPow: { token: '', expiresAt: 0 },
  };

  // Compact sync SHA-256 (loader.to POW is difficulty ~3; async subtle would be too slow).
  function ytSha256Hex(text) {
    const K = [
      0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
      0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
      0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
      0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
      0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
      0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
      0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
      0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
    ];
    const bytes = [];
    for (let i = 0; i < text.length; i++) {
      const c = text.charCodeAt(i);
      if (c < 0x80) bytes.push(c);
      else if (c < 0x800) bytes.push(0xc0 | (c >> 6), 0x80 | (c & 63));
      else if (c < 0xd800 || c >= 0xe000) bytes.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
      else {
        i++;
        const cp = 0x10000 + (((c & 0x3ff) << 10) | (text.charCodeAt(i) & 0x3ff));
        bytes.push(0xf0 | (cp >> 18), 0x80 | ((cp >> 12) & 63), 0x80 | ((cp >> 6) & 63), 0x80 | (cp & 63));
      }
    }
    const withPadding = bytes.slice();
    withPadding.push(0x80);
    while (withPadding.length % 64 !== 56) withPadding.push(0);
    const bits = bytes.length * 8;
    withPadding.push(0, 0, 0, 0, (bits >>> 24) & 255, (bits >>> 16) & 255, (bits >>> 8) & 255, bits & 255);
    let h0 = 0x6a09e667, h1 = 0xbb67ae85, h2 = 0x3c6ef372, h3 = 0xa54ff53a;
    let h4 = 0x510e527f, h5 = 0x9b05688c, h6 = 0x1f83d9ab, h7 = 0x5be0cd19;
    const w = new Array(64);
    for (let offset = 0; offset < withPadding.length; offset += 64) {
      for (let i = 0; i < 16; i++) {
        const j = offset + i * 4;
        w[i] = (withPadding[j] << 24) | (withPadding[j + 1] << 16) | (withPadding[j + 2] << 8) | withPadding[j + 3];
      }
      for (let i = 16; i < 64; i++) {
        const s0 = ((w[i - 15] >>> 7) | (w[i - 15] << 25)) ^ ((w[i - 15] >>> 18) | (w[i - 15] << 14)) ^ (w[i - 15] >>> 3);
        const s1 = ((w[i - 2] >>> 17) | (w[i - 2] << 15)) ^ ((w[i - 2] >>> 19) | (w[i - 2] << 13)) ^ (w[i - 2] >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
      }
      let a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, hh = h7;
      for (let i = 0; i < 64; i++) {
        const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
        const ch = (e & f) ^ (~e & g);
        const t1 = (hh + S1 + ch + K[i] + w[i]) | 0;
        const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const t2 = (S0 + maj) | 0;
        hh = g; g = f; f = e; e = (d + t1) | 0;
        d = c; c = b; b = a; a = (t1 + t2) | 0;
      }
      h0 = (h0 + a) | 0; h1 = (h1 + b) | 0; h2 = (h2 + c) | 0; h3 = (h3 + d) | 0;
      h4 = (h4 + e) | 0; h5 = (h5 + f) | 0; h6 = (h6 + g) | 0; h7 = (h7 + hh) | 0;
    }
    return [h0, h1, h2, h3, h4, h5, h6, h7]
      .map((n) => ('00000000' + (n >>> 0).toString(16)).slice(-8))
      .join('');
  }

  function ytGmRequest({ method = 'GET', url, headers = {}, data, timeout = 10000 }) {
    const gmXhr =
      typeof GM_xmlhttpRequest === 'function'
        ? GM_xmlhttpRequest
        : typeof GM !== 'undefined' && typeof GM.xmlHttpRequest === 'function'
          ? GM.xmlHttpRequest.bind(GM)
          : typeof globalThis.GM_xmlhttpRequest === 'function'
            ? globalThis.GM_xmlhttpRequest.bind(globalThis)
            : null;
    if (gmXhr) {
      return new Promise((resolve, reject) => {
        gmXhr({
          method,
          url: String(url),
          headers,
          data,
          timeout,
          anonymous: true,
          onload: (res) =>
            resolve({
              status: Number(res.status) || 0,
              responseText: res.responseText ?? '',
              finalUrl: res.finalUrl || res.final_url || String(url),
            }),
          onerror: () => reject(new Error('Network error')),
          ontimeout: () => reject(new Error('Request timeout')),
        });
      });
    }
    return fetch(String(url), { method, headers, body: data })
      .then(async (res) => ({
        status: res.status,
        responseText: await res.text(),
        finalUrl: res.url || String(url),
      }));
  }

  // Without this Bearer token, SaveNow returns ad-gateway p.savenow.to links.
  // With it (same as loader.to), progress returns real CDN hosts (pauline27, bernice23, …).
  async function ensureSaveNowPowToken(origin = 'https://p.savenow.to') {
    const cache = __ytToolsRuntime.saveNowPow || { token: '', expiresAt: 0 };
    __ytToolsRuntime.saveNowPow = cache;
    if (cache.token && cache.expiresAt - 30000 > Date.now()) return cache.token;

    try {
      const challengeRes = await ytGmRequest({
        method: 'GET',
        url: `${origin}/api/pow/challenge`,
        headers: { Accept: 'application/json' },
        timeout: 8000,
      });
      if (challengeRes.status < 200 || challengeRes.status >= 300) return '';
      const challenge = JSON.parse(challengeRes.responseText || '{}');
      const salt = String(challenge.salt || '');
      const difficulty = Number(challenge.difficulty) || 0;
      if (!salt || !difficulty) return '';

      const prefix = '0'.repeat(difficulty);
      const budgetMs = 4000;
      const started = Date.now();
      let nonce = null;
      for (let n = 0; n < 2_000_000; n++) {
        if (ytSha256Hex(`${salt}:${n}`).startsWith(prefix)) {
          nonce = String(n);
          break;
        }
        if ((n & 1023) === 0 && Date.now() - started > budgetMs) break;
      }
      if (nonce == null) return '';

      const verifyRes = await ytGmRequest({
        method: 'POST',
        url: `${origin}/api/pow/verify`,
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
        data: JSON.stringify({
          salt: challenge.salt,
          difficulty: challenge.difficulty,
          expires_at: challenge.expires_at,
          signature: challenge.signature,
          nonce,
        }),
        timeout: 8000,
      });
      if (verifyRes.status < 200 || verifyRes.status >= 300) return '';
      const verified = JSON.parse(verifyRes.responseText || '{}');
      if (!verified?.success || typeof verified.token !== 'string') return '';
      cache.token = verified.token;
      cache.expiresAt = Number(verified.expires_at) * 1000 || Date.now() + 5 * 60 * 1000;
      return cache.token;
    } catch (e) {
      console.warn('SaveNow POW token failed', e);
      return '';
    }
  }

  __ytToolsRuntime.ensureSaveNowPowToken = ensureSaveNowPowToken;

  function setDynamicCss(cssText = '') {
    if (!__ytToolsRuntime.dynamicStyleEl) {
      const style = document.createElement('style');
      style.id = 'yt-tools-mdcm-dynamic-style';
      document.head.appendChild(style);
      __ytToolsRuntime.dynamicStyleEl = style;
    }
    if (__ytToolsRuntime.dynamicCssLast === cssText) return;
    __ytToolsRuntime.dynamicCssLast = cssText;
    __ytToolsRuntime.dynamicStyleEl.textContent = cssText;
  }

  const scheduleApplySettings = (() => {
    let t = null;
    return () => {
      // Prevent overwriting saved config with defaults before loadSettings finishes.
      if (!__ytToolsRuntime.settingsLoaded) return;
      clearTimeout(t);
      t = setTimeout(() => {
        try {
          applySettings();
        } catch (err) {
          console.error('applySettings error:', err);
        }
      }, 120);
    };
  })();

  function hideCanvas() {

    const canvas = $id('wave-visualizer-canvas');
    if (canvas) {
        canvas.style.opacity = '0';
        if (controlPanel) {
            controlPanel.style.opacity = '0';
        }
    }
  }

    function showCanvas() {
    const canvas = $id('wave-visualizer-canvas');
    if (audioCtx && audioCtx.state === 'suspended') {
        audioCtx.resume();
    }
    if (canvas) {
        canvas.style.opacity = '1';
        if (controlPanel) controlPanel.style.opacity = '1';
    }
}


  function Notify(type = 'info', message = '', title = '') {
    const defaultTitles = {
        success: 'Success',
        error: 'Error',
        info: 'Information',
        warning: 'Warning',
    };

    iziToast[type]({
        title: title || defaultTitles[type] || 'Notification',
        message: message,
        position: 'bottomLeft',
      });
  }
