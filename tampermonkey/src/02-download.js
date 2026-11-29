// =============================================================================
// 02-download.js — MP3/MP4 download + paramsVideoURL
// Source lines 370-611 of youtube_script_new_ui.js
// =============================================================================

  const DOWNLOAD_HISTORY_KEY = 'YT_DOWNLOAD_HISTORY';
  const DOWNLOAD_HISTORY_MAX = 12;
  const DOWNLOAD_TOUR_SEEN_KEY = 'YT_DOWNLOAD_TOUR_SEEN';

  function getDownloadHistory() {
    try {
      const raw = GM_getValue(DOWNLOAD_HISTORY_KEY, []);
      if (Array.isArray(raw)) return raw;
      if (typeof raw === 'string') {
        const parsed = JSON.parse(raw || '[]');
        return Array.isArray(parsed) ? parsed : [];
      }
    } catch (e) {}
    return [];
  }

  function saveDownloadHistoryEntry(entry) {
    if (!entry?.downloadUrl) return;
    const next = [
      entry,
      ...getDownloadHistory().filter((item) => item.downloadUrl !== entry.downloadUrl),
    ].slice(0, DOWNLOAD_HISTORY_MAX);
    GM_setValue(DOWNLOAD_HISTORY_KEY, next);
    try {
      renderDownloadHistoryPanel();
    } catch (e) {}
  }

  function clearDownloadHistory() {
    GM_setValue(DOWNLOAD_HISTORY_KEY, []);
    try {
      renderDownloadHistoryPanel();
    } catch (e) {}
  }

  function formatHistoryTime(ts) {
    try {
      return new Date(ts).toLocaleString();
    } catch (e) {
      return '';
    }
  }

  function renderDownloadHistoryPanel() {
    const panel = document.getElementById('yt-download-history-panel');
    if (!panel) return;
    const list = getDownloadHistory();
    if (!list.length) {
      panel.innerHTML = `
        <div class="yt-dl-history-head">
          <strong>Download history</strong>
          <button type="button" class="yt-dl-history-clear" disabled>Clear</button>
        </div>
        <div class="yt-dl-history-empty">No downloads yet. Convert a video or audio file to see it here.</div>
      `;
      return;
    }
    panel.innerHTML = `
      <div class="yt-dl-history-head">
        <strong>Download history</strong>
        <button type="button" class="yt-dl-history-clear">Clear</button>
      </div>
      <div class="yt-dl-history-list">
        ${list
          .map((item, index) => {
            const thumb = item.thumbnail
              ? `<img class="yt-dl-history-thumb" src="${String(item.thumbnail).replace(/"/g, '&quot;')}" alt="" loading="lazy" />`
              : `<div class="yt-dl-history-thumb yt-dl-history-thumb--empty"></div>`;
            const title = String(item.title || 'Untitled').replace(/</g, '&lt;');
            const meta = [item.format, formatHistoryTime(item.at)].filter(Boolean).join(' · ');
            return `
              <div class="yt-dl-history-item" data-index="${index}">
                ${thumb}
                <div class="yt-dl-history-meta">
                  <div class="yt-dl-history-title" title="${title}">${title}</div>
                  <div class="yt-dl-history-sub">${meta.replace(/</g, '&lt;')}</div>
                </div>
                <button type="button" class="yt-dl-history-open" data-url="${String(item.downloadUrl || '').replace(/"/g, '&quot;')}" title="Open last link">
                  <i class="fa-solid fa-download"></i>
                </button>
              </div>
            `;
          })
          .join('')}
      </div>
    `;
  }

  function openDownloadHistoryPanel(forceShow) {
    const panel = document.getElementById('yt-download-history-panel');
    if (!panel) return;
    renderDownloadHistoryPanel();
    if (forceShow === true) panel.style.display = 'block';
    else if (forceShow === false) panel.style.display = 'none';
    else panel.style.display = panel.style.display === 'none' ? 'block' : 'none';
  }

  function closeDownloadTour() {
    const overlay = document.getElementById('yt-dl-tour');
    if (!overlay) return;
    try {
      if (typeof overlay.__cleanup === 'function') overlay.__cleanup();
    } catch (e) {}
    overlay.remove();
  }

  function startDownloadTour() {
    closeDownloadTour();
    const steps = [
      {
        selector: '.containerButtons .btn1',
        title: 'Download video',
        text: 'Open the MP4 quality menu for the current video.',
      },
      {
        selector: '.containerButtons .btn2',
        title: 'Download audio',
        text: 'Open the audio format menu (MP3, M4A, FLAC, and more).',
      },
      {
        prepare: () => {
          // Show the video quality menu so the highlight has a real target.
          try {
            document.querySelector('.containerButtons .btn1')?.click();
          } catch (e) {}
        },
        selector: '.formulariodescarga:not(.ocultarframe) .selectcalidades',
        fallback: '.formulariodescarga .selectcalidades',
        title: 'Pick a quality',
        text: 'Choose the quality or audio format, then the download card appears.',
      },
      {
        prepare: () => {
          const select = document.querySelector('.formulariodescarga .selectcalidades');
          const option = select?.querySelector('option[value="720"]') || select?.querySelector('option[value]');
          if (select && option) {
            select.value = option.value;
            select.dispatchEvent(new Event('change', { bubbles: true }));
          }
        },
        selector: '#descargando:not(.ocultarframe) .download-btn, #descargando.video .download-btn',
        fallback: '#descargando .download-btn',
        title: 'Start the download',
        text: 'Press Download and wait for the progress bar. Allow pop-ups so the file can open.',
      },
      {
        selector: '#yt-dl-history-toggle',
        title: 'Download history',
        text: 'Reopen the last file link and see covers and titles from recent downloads.',
      },
    ];

    let index = 0;
    const overlay = document.createElement('div');
    overlay.id = 'yt-dl-tour';
    overlay.innerHTML = `
      <div class="yt-dl-tour-backdrop"></div>
      <div class="yt-dl-tour-card">
        <div class="yt-dl-tour-step"></div>
        <strong class="yt-dl-tour-title"></strong>
        <p class="yt-dl-tour-text"></p>
        <div class="yt-dl-tour-actions">
          <button type="button" class="yt-dl-tour-skip">Skip</button>
          <button type="button" class="yt-dl-tour-next">Next</button>
        </div>
      </div>
      <div class="yt-dl-tour-highlight"></div>
    `;
    document.body.appendChild(overlay);

    const highlight = overlay.querySelector('.yt-dl-tour-highlight');
    const titleEl = overlay.querySelector('.yt-dl-tour-title');
    const textEl = overlay.querySelector('.yt-dl-tour-text');
    const stepEl = overlay.querySelector('.yt-dl-tour-step');
    const nextBtn = overlay.querySelector('.yt-dl-tour-next');

    const findVisible = (selector) => {
      const nodes = Array.from(document.querySelectorAll(selector));
      return (
        nodes.find((el) => {
          const rect = el.getBoundingClientRect();
          const style = window.getComputedStyle(el);
          return (
            rect.width > 2 &&
            rect.height > 2 &&
            style.display !== 'none' &&
            style.visibility !== 'hidden' &&
            style.opacity !== '0'
          );
        }) || null
      );
    };

    const paintHighlight = (target) => {
      if (!target) {
        highlight.style.display = 'none';
        return;
      }
      const rect = target.getBoundingClientRect();
      // Overlay is position:fixed, so use viewport coords (no scrollY/scrollX).
      highlight.style.display = 'block';
      highlight.style.top = `${Math.max(0, rect.top - 8)}px`;
      highlight.style.left = `${Math.max(0, rect.left - 8)}px`;
      highlight.style.width = `${Math.max(36, rect.width + 16)}px`;
      highlight.style.height = `${Math.max(36, rect.height + 16)}px`;
    };

    const placeStep = () => {
      const step = steps[index];
      try {
        if (typeof step.prepare === 'function') step.prepare();
      } catch (e) {}

      stepEl.textContent = `Step ${index + 1} of ${steps.length}`;
      titleEl.textContent = step.title;
      textEl.textContent = step.text;
      nextBtn.textContent = index === steps.length - 1 ? 'Done' : 'Next';

      const resolveTarget = () =>
        findVisible(step.selector) ||
        (step.fallback ? findVisible(step.fallback) : null) ||
        document.querySelector(step.selector) ||
        (step.fallback ? document.querySelector(step.fallback) : null);

      let target = resolveTarget();
      paintHighlight(target);
      if (!target) return;

      try {
        target.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
      } catch (e) {}

      // Re-measure after layout/scroll so the box stays on the real button.
      requestAnimationFrame(() => {
        target = resolveTarget();
        paintHighlight(target);
        setTimeout(() => paintHighlight(resolveTarget()), 180);
      });
    };

    overlay.querySelector('.yt-dl-tour-skip').addEventListener('click', () => {
      GM_setValue(DOWNLOAD_TOUR_SEEN_KEY, true);
      closeDownloadTour();
    });
    overlay.querySelector('.yt-dl-tour-backdrop').addEventListener('click', () => {
      GM_setValue(DOWNLOAD_TOUR_SEEN_KEY, true);
      closeDownloadTour();
    });
    nextBtn.addEventListener('click', () => {
      if (index >= steps.length - 1) {
        GM_setValue(DOWNLOAD_TOUR_SEEN_KEY, true);
        closeDownloadTour();
        return;
      }
      index += 1;
      placeStep();
    });

    const onReposition = () => paintHighlight(
      findVisible(steps[index].selector) ||
        (steps[index].fallback ? findVisible(steps[index].fallback) : null) ||
        document.querySelector(steps[index].selector)
    );
    placeStep();
    window.addEventListener('resize', onReposition);
    window.addEventListener('scroll', onReposition, true);
    overlay.__cleanup = () => {
      window.removeEventListener('resize', onReposition);
      window.removeEventListener('scroll', onReposition, true);
    };
  }

  function maybeShowDownloadTourOnce() {
    if (GM_getValue(DOWNLOAD_TOUR_SEEN_KEY, false)) return;
    setTimeout(() => {
      if (!document.querySelector('.btn1') || !document.querySelector('.btn2')) return;
      startDownloadTour();
    }, 1200);
  }

  async function startDownloadVideoOrAudio(format, container) {
    const videoURL = window.location.href;
    // Notify('info', 'Starting download...');

    // Check if already downloading
    if (container.dataset.downloading === 'true') {
      return;
    }

    // Stop any previous poller (avoid leaks on retry)
    try {
      if (container.__ytDownloadPoll) {
        clearInterval(container.__ytDownloadPoll);
        container.__ytDownloadPoll = null;
      }
    } catch (e) {}

    // Get UI elements from the container
    const downloadBtn = container.querySelector('.download-btn');
    const retryBtn = container.querySelector('.retry-btn');
    const progressRetryBtn = container.querySelector('.progress-retry-btn');
    const downloadAgainBtn = container.querySelector('.download-again-btn');
    const progressContainer = container.querySelector('.progress-container');
    const progressFill = container.querySelector('.progress-fill');
    const progressText = container.querySelector('.progress-text');
    const downloadText = container.querySelector('.download-text');
    const downloadQuality = container.querySelector('.download-quality');

    // Set downloading flag
    container.dataset.downloading = 'true';
    container.dataset.urlOpened = 'false';
    container.dataset.lastDownloadUrl = '';
    container.__ytDownloadMeta = {
      title: document.title.replace(/ - YouTube$/i, '').trim() || 'YouTube video',
      thumbnail: '',
      format: String(format),
      videoUrl: videoURL,
      videoId: paramsVideoURL() || '',
    };

    // Update UI to show progress
    downloadBtn.style.display = 'none';
    retryBtn.style.display = 'none';
    progressRetryBtn.style.display = 'block';
    progressRetryBtn.title = 'Retry';
    if (downloadAgainBtn) downloadAgainBtn.style.display = 'none';
    progressContainer.style.display = 'flex';
    progressFill.style.width = '0%';
    progressText.textContent = '0%';
    container.classList.remove('completed');

    // Keep the UI branded as Youtube Tools — never show provider names.
    const setStatus = (statusText, detail) => {
      const label = detail || String(format);
      if (downloadText) downloadText.textContent = statusText;
      if (downloadQuality) downloadQuality.textContent = label;
    };
    setStatus('Preparing download...', String(format));

    // Opening /api/v2/download in the address bar has no loader.to Referer, so SaveNow
    // answers api_key_required. The same request from loader.to starts the job, and
    // /api/progress returns the file on a host like bernice23.savenow.to.
    const providerHeaders = (targetUrl) => {
      const headers = { Accept: 'application/json, text/plain, */*' };
      try {
        const host = new URL(String(targetUrl)).hostname;
        if (/(^|\.)(savenow\.to|lbserver\.xyz)$/i.test(host)) {
          headers.Referer = 'https://en.loader.to/';
          headers.Origin = 'https://en.loader.to';
          headers['X-Yt-Referer'] = 'https://en.loader.to/';
          headers['X-Yt-Origin'] = 'https://en.loader.to';
        }
      } catch (e) {}
      return headers;
    };

    // Prefer GM_xmlhttpRequest so provider calls are not blocked by page CORS.
    const fetchJsonWithTimeout = (url, timeoutMs = 20000) => {
      const gmXhr =
        typeof GM_xmlhttpRequest === 'function'
          ? GM_xmlhttpRequest
          : typeof globalThis.GM_xmlhttpRequest === 'function'
            ? globalThis.GM_xmlhttpRequest.bind(globalThis)
            : typeof GM !== 'undefined' && typeof GM.xmlHttpRequest === 'function'
              ? GM.xmlHttpRequest.bind(GM)
              : typeof globalThis.GM?.xmlHttpRequest === 'function'
                ? globalThis.GM.xmlHttpRequest.bind(globalThis.GM)
                : null;

      if (gmXhr) {
        return new Promise((resolve, reject) => {
          let settled = false;
          const done = (fn, value) => {
            if (settled) return;
            settled = true;
            fn(value);
          };
          gmXhr({
            method: 'GET',
            url: String(url),
            timeout: timeoutMs,
            anonymous: true,
            headers: providerHeaders(url),
            onload: (res) => {
              const status = Number(res.status) || 0;
              if (status < 200 || status >= 300) {
                done(reject, new Error(`HTTP ${status}`));
                return;
              }
              try {
                const text = res.responseText ?? '';
                done(resolve, text ? JSON.parse(text) : {});
              } catch (err) {
                done(reject, err instanceof Error ? err : new Error(String(err)));
              }
            },
            onerror: () => done(reject, new Error('Network error')),
            ontimeout: () => done(reject, new Error('Request timeout')),
            onabort: () => done(reject, new Error('Request aborted')),
          });
        });
      }

      // Fallback (extension polyfill should provide GM_xmlhttpRequest)
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), timeoutMs);
      return fetch(url, { signal: ctrl.signal })
        .then(async (res) => {
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          return res.json();
        })
        .finally(() => clearTimeout(t));
    };

    const setErrorState = () => {
      retryBtn.style.display = 'block';
      progressContainer.style.display = 'none';
      progressRetryBtn.style.display = 'none';
      if (downloadAgainBtn) downloadAgainBtn.style.display = 'none';
      container.dataset.downloading = 'false';
      container.dataset.urlOpened = 'false';
      container.dataset.lastDownloadUrl = '';
      setStatus('Download failed. Retry?', String(format));
    };

    const rememberMeta = (payload) => {
      const meta = container.__ytDownloadMeta || {};
      const info = payload?.info || {};
      meta.title = payload?.title || info.title || meta.title;
      meta.thumbnail =
        payload?.thumbnail_url || info.image || info.thumbnail || meta.thumbnail || '';
      meta.format = payload?.full_format || payload?.format || meta.format || String(format);
      container.__ytDownloadMeta = meta;
      return meta;
    };

    const markCompleteAndOpen = (downloadUrl) => {
      if (!downloadUrl) {
        setErrorState();
        return;
      }
      // Save for the \"download again\" button
      container.dataset.lastDownloadUrl = String(downloadUrl);
      // Check if URL was already opened
      if (container.dataset.urlOpened === 'true') return;
      // Mark URL as opened
      container.dataset.urlOpened = 'true';
      // Update UI to show completion
      container.classList.add('completed');
      container.classList.remove('video', 'audio');
      const meta = container.__ytDownloadMeta || {};
      setStatus('Download Complete!', meta.format || String(format));
      progressFill.style.width = '100%';
      progressText.textContent = '100%';
      // Keep retry available after success (restart conversion) + download-again (reopen link)
      progressRetryBtn.style.display = 'block';
      progressRetryBtn.title = 'Retry conversion';
      if (downloadAgainBtn) {
        downloadAgainBtn.style.display = 'flex';
        downloadAgainBtn.title = 'Open last download link';
      }
      container.dataset.downloading = 'false';
      saveDownloadHistoryEntry({
        title: meta.title || 'YouTube download',
        thumbnail: meta.thumbnail || '',
        format: meta.format || String(format),
        downloadUrl: String(downloadUrl),
        videoUrl: meta.videoUrl || videoURL,
        videoId: meta.videoId || paramsVideoURL() || '',
        at: Date.now(),
      });
      try {
        window.open(downloadUrl);
      } catch (e) {
        console.warn('Could not open download URL:', e);
      }
    };

    const pollProgressUrl = (progressURL) => {
      setStatus('Converting...', String(format));
      container.__ytDownloadPoll = setInterval(async () => {
        try {
          const progressData = await fetchJsonWithTimeout(progressURL, 15000);

          const progress = Math.min((Number(progressData.progress) || 0) / 10, 100);
          progressFill.style.width = `${progress}%`;
          progressText.textContent = `${Math.round(progress)}%`;
          const meta = rememberMeta(progressData);
          setStatus(progress >= 100 ? 'Finishing...' : 'Converting...', meta.format || String(format));

          if (Number(progressData.progress) >= 1000 && progressData.download_url) {
            clearInterval(container.__ytDownloadPoll);
            container.__ytDownloadPoll = null;
            markCompleteAndOpen(progressData.download_url);
          }
        } catch (e) {
          console.error('Error in progress:', e);
          clearInterval(container.__ytDownloadPoll);
          container.__ytDownloadPoll = null;
          setErrorState();
        }
      }, 3000);
    };

    const trySaveNowProvider = async (baseUrl) => {
      setStatus('Preparing download...', String(format));
      const url = new URL('/api/v2/download', baseUrl);
      url.searchParams.set('format', String(format));
      url.searchParams.set('url', videoURL);
      url.searchParams.set('apikey', API_KEY_DEVELOPERMDCM);
      url.searchParams.set('allow_extended_duration', '1');
      const data = await fetchJsonWithTimeout(url.toString(), 25000);
      const progressUrl =
        data?.progress_url ||
        (data?.id ? new URL(`/api/progress?id=${encodeURIComponent(data.id)}`, baseUrl).toString() : '');
      if (!data?.success || !progressUrl) {
        throw new Error(data?.message || data?.error_code || 'SaveNow provider did not return success/progress_url');
      }
      rememberMeta(data);
      return { ...data, progress_url: progressUrl };
    };

    const tryDubsProvider = async () => {
      const videoId = paramsVideoURL();
      if (!videoId) throw new Error('Missing videoId');

      const startUrl = new URL(DUBS_START_ENDPOINT);
      startUrl.searchParams.set('id', videoId);
      startUrl.searchParams.set('format', String(format));

      setStatus('Preparing download...', String(format));
      const startData = await fetchJsonWithTimeout(startUrl.toString(), 25000);
      if (!startData?.success || !startData?.progressId) {
        throw new Error('Dubs provider did not return success/progressId');
      }

      const statusUrl = new URL(DUBS_STATUS_ENDPOINT);
      statusUrl.searchParams.set('id', startData.progressId);

      container.__ytDownloadPoll = setInterval(async () => {
        try {
          const st = await fetchJsonWithTimeout(statusUrl.toString(), 20000);
          const rawProgress = Number(st?.progress) || 0; // 0..1000
          const progress = Math.min(rawProgress / 10, 100);
          progressFill.style.width = `${progress}%`;
          progressText.textContent = `${Math.round(progress)}%`;
          setStatus(progress >= 100 ? 'Finishing...' : 'Converting...', String(format));

          if (st?.finished && st?.downloadUrl) {
            clearInterval(container.__ytDownloadPoll);
            container.__ytDownloadPoll = null;
            markCompleteAndOpen(st.downloadUrl);
          }
        } catch (e) {
          console.error('❌ Error polling dubs status:', e);
          clearInterval(container.__ytDownloadPoll);
          container.__ytDownloadPoll = null;
          setErrorState();
        }
      }, 3000);
    };

    try {
        let started = null;
        let lastErr = null;

        for (const base of DOWNLOAD_API_FALLBACK_BASES) {
          try {
            started = await trySaveNowProvider(base);
            break;
          } catch (e) {
            lastErr = e;
          }
        }

        if (started?.success && started?.progress_url) {
          pollProgressUrl(started.progress_url);
          return;
        }

        console.warn('SaveNow providers failed, falling back to dubs.io', lastErr);
        await tryDubsProvider();
    } catch (error) {
        setErrorState();
        console.error('❌ Error starting download:', error);
    }
}


  const UPDATE_INTERVAL = 1000;
    const STORAGE = {
        USAGE: 'YT_TOTAL_USAGE',
        VIDEO: 'YT_VIDEO_TIME',
        SHORTS: 'YT_SHORTS_TIME'
    };

    let usageTime = GM_getValue(STORAGE.USAGE, 0);
    let videoTime = GM_getValue(STORAGE.VIDEO, 0);
    let shortsTime = GM_getValue(STORAGE.SHORTS, 0);
    let lastUpdate = Date.now();
    let activeVideo = null;
    let activeType = null;

    // Inicializar almacenamiento
    GM_setValue(STORAGE.USAGE, usageTime);
    GM_setValue(STORAGE.VIDEO, videoTime);
    GM_setValue(STORAGE.SHORTS, shortsTime);

  function FormatterNumber(num, digits) {
    const lookup = [
      {
        value: 1,
        symbol: '',
      },
      {
        value: 1e3,
        symbol: ' K',
      },
      {
        value: 1e6,
        symbol: ' M',
      },
    ];
    const rx = /\.0+$|(\.[0-9]*[1-9])0+$/;
    const item = lookup
      .slice()
      .reverse()
      .find((item) => {
        return num >= item.value;
      });
    return item
      ? (num / item.value).toFixed(digits).replace(rx, '$1') + item.symbol
      : '0';
  }

  function paramsVideoURL() {
    const parametrosURL = new URLSearchParams(window.location.search); // Url parametros
    return parametrosURL.get('v');
  }
