const FACEBOOK_CDN_HOST_PATTERNS = [
  "fbcdn.net",
  "scontent"
];

const networkProbeEvents = [];
const discoveredPhotoRecords = new Map();
const discoveredDetailRecords = new Map();
const discoveredDatedPhotoRecords = new Map();
let lastLimitedScannerResult = null;

function injectPageProbe() {
  const script = document.createElement("script");
  script.src = chrome.runtime.getURL("src/content/page-probe.js");
  script.onload = () => script.remove();
  (document.documentElement || document.head).appendChild(script);
}

window.addEventListener("message", (event) => {
  if (event.source !== window || event.data?.source !== "FBTPE_PAGE_PROBE") {
    return;
  }

  if (event.data.type === "NETWORK_SIGNAL") {
    const payload = event.data.payload;

    networkProbeEvents.push(sanitizeNetworkEvent(payload));
    if (networkProbeEvents.length > 100) {
      networkProbeEvents.shift();
    }

    const extracted = payload?.samples?.extractedPhotoRecords || [];
    for (const record of extracted) {
      if (record?.id) {
        discoveredPhotoRecords.set(record.id, record);
      }
    }

    const detailRecords = payload?.samples?.extractedDetailRecords || [];
    for (const record of detailRecords) {
      if (record?.id) {
        discoveredDetailRecords.set(record.id, record);
      }
    }

    const datedPhotoRecords = payload?.samples?.extractedDatedPhotoRecords || [];
    for (const record of datedPhotoRecords) {
      if (record?.id) {
        discoveredDatedPhotoRecords.set(record.id, record);
      }
    }
  }
});

injectPageProbe();

function redactUrl(value) {
  if (!value) {
    return "";
  }

  try {
    const url = new URL(value, window.location.href);
    url.search = url.search ? "?<redacted>" : "";
    return url.toString();
  } catch {
    return String(value).slice(0, 180);
  }
}

function looksLikeFacebookImage(url) {
  if (!url) {
    return false;
  }

  const lower = url.toLowerCase();
  return FACEBOOK_CDN_HOST_PATTERNS.some((pattern) => lower.includes(pattern))
    || lower.includes(".jpg")
    || lower.includes(".jpeg");
}

function getImageCandidates() {
  return Array.from(document.images)
    .map((img) => ({
      src: img.currentSrc || img.src,
      alt: img.alt || "",
      width: img.naturalWidth || img.width || 0,
      height: img.naturalHeight || img.height || 0,
      loading: img.loading || ""
    }))
    .filter((img) => looksLikeFacebookImage(img.src))
    .map((img) => ({
      ...img,
      src: redactUrl(img.src),
      alt: img.alt.slice(0, 120)
    }));
}

function getPhotoLinks() {
  return Array.from(document.links)
    .map((link) => ({
      href: link.href,
      text: (link.innerText || link.getAttribute("aria-label") || "").trim()
    }))
    .filter((link) => /\/photo|fbid=|set=|photos/i.test(link.href))
    .slice(0, 100)
    .map((link) => ({
      href: redactUrl(link.href),
      text: link.text.slice(0, 120)
    }));
}

function getPhotoLinkParamKeys() {
  return Array.from(document.links)
    .map((link) => link.href)
    .filter((href) => /\/photo|fbid=|set=|photos/i.test(href))
    .slice(0, 100)
    .map((href) => {
      try {
        const url = new URL(href, window.location.href);
        return {
          pathname: url.pathname,
          paramKeys: Array.from(url.searchParams.keys()).sort()
        };
      } catch {
        return {
          pathname: "unparseable",
          paramKeys: []
        };
      }
    });
}

function getScriptSignals() {
  const scripts = Array.from(document.scripts);
  const signalNames = [
    "Comet",
    "Relay",
    "GraphQL",
    "Photo",
    "creation_time",
    "owner",
    "image",
    "feedback"
  ];

  const signals = Object.fromEntries(signalNames.map((name) => [name, 0]));

  for (const script of scripts) {
    const text = script.textContent || "";
    if (!text) {
      continue;
    }

    for (const name of signalNames) {
      if (text.includes(name)) {
        signals[name] += 1;
      }
    }
  }

  return {
    totalScripts: scripts.length,
    inlineScripts: scripts.filter((script) => Boolean(script.textContent?.trim())).length,
    signals
  };
}

function getVisibleTextSignals() {
  const bodyText = document.body?.innerText || "";
  const dateLikeMatches = bodyText.match(/\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{1,2},\s+\d{4}\b/g) || [];
  const withMatches = bodyText.match(/\bwith\s+[A-Z][^\n]{2,80}/g) || [];

  return {
    dateLikeSamples: Array.from(new Set(dateLikeMatches)).slice(0, 20),
    withTextSamples: Array.from(new Set(withMatches)).slice(0, 20)
  };
}

function buildDiscoveryReport() {
  const imageCandidates = getImageCandidates();
  const mergedDatedPhotoRecords = getMergedDatedPhotoRecords();

  return {
    generatedAt: new Date().toISOString(),
    page: {
      href: redactUrl(window.location.href),
      title: document.title
    },
    counts: {
      images: document.images.length,
      facebookImageCandidates: imageCandidates.length,
      links: document.links.length
    },
    samples: {
      imageCandidates: imageCandidates.slice(0, 25),
      photoLinks: getPhotoLinks(),
      photoLinkParamKeys: getPhotoLinkParamKeys()
    },
    scriptSignals: getScriptSignals(),
    visibleTextSignals: getVisibleTextSignals(),
    networkProbe: {
      capturedSignals: networkProbeEvents.length,
      discoveredPhotoRecords: {
        count: discoveredPhotoRecords.size,
        samples: Array.from(discoveredPhotoRecords.values()).slice(0, 25).map(sanitizePhotoRecord)
      },
      discoveredDetailRecords: {
        count: discoveredDetailRecords.size,
        samples: Array.from(discoveredDetailRecords.values()).slice(0, 25)
      },
      discoveredDatedPhotoRecords: {
        count: mergedDatedPhotoRecords.length,
        samples: mergedDatedPhotoRecords.slice(0, 25).map(sanitizePhotoRecord)
      },
      requestSamples: networkProbeEvents
        .filter((event) => event.method === "xhr-request" || event.method === "fetch-request")
        .slice(-25),
      responseSamples: networkProbeEvents
        .filter((event) => event.method !== "xhr-request" && event.method !== "fetch-request")
        .slice(-25)
    }
  };
}

function sanitizeNetworkEvent(event) {
  const sanitized = structuredCloneSafe(event);
  const samples = sanitized?.samples;

  if (Array.isArray(samples?.extractedPhotoRecords)) {
    samples.extractedPhotoRecords = samples.extractedPhotoRecords.map(sanitizePhotoRecord);
  }

  if (Array.isArray(samples?.extractedDatedPhotoRecords)) {
    samples.extractedDatedPhotoRecords = samples.extractedDatedPhotoRecords.map(sanitizePhotoRecord);
  }

  return sanitized;
}

function structuredCloneSafe(value) {
  try {
    return structuredClone(value);
  } catch {
    return JSON.parse(JSON.stringify(value));
  }
}

function sanitizePhotoRecord(record) {
  if (!record || typeof record !== "object") {
    return record;
  }

  return {
    ...record,
    uri: record.uri ? redactUrl(record.uri) : record.uri,
    imageUrl: record.imageUrl ? redactUrl(record.imageUrl) : record.imageUrl
  };
}

function getMergedDatedPhotoRecords() {
  return Array.from(discoveredDatedPhotoRecords.values()).map((record) => {
    const detailMatch = discoveredDetailRecords.get(record.id);

    return {
      ...record,
      ownerName: record.ownerName || detailMatch?.ownerName || null,
      ownerIdPresent: record.ownerIdPresent || Boolean(detailMatch?.ownerIdPresent)
    };
  });
}

function runDetailReplayTest(limit) {
  const photoIds = getReplayPhotoIds(limit);
  const requestId = `detail-replay-${Date.now()}-${Math.random().toString(16).slice(2)}`;

  return new Promise((resolve) => {
    const timeout = window.setTimeout(() => {
      window.removeEventListener("message", onMessage);
      resolve({
        ok: false,
        error: "Detail replay timed out.",
        attemptedPhotoIds: photoIds
      });
    }, 30000);

    function onMessage(event) {
      if (
        event.source !== window
        || event.data?.source !== "FBTPE_PAGE_PROBE"
        || event.data?.type !== "DETAIL_REPLAY_RESULT"
        || event.data?.requestId !== requestId
      ) {
        return;
      }

      window.clearTimeout(timeout);
      window.removeEventListener("message", onMessage);
      resolve({
        attemptedPhotoIds: photoIds,
        ...event.data.payload
      });
    }

    window.addEventListener("message", onMessage);
    window.postMessage({
      source: "FBTPE_CONTENT",
      type: "RUN_DETAIL_REPLAY",
      requestId,
      photoIds
    }, "*");
  });
}

function getReplayPhotoIds(limit) {
  const ids = [
    ...Array.from(discoveredPhotoRecords.keys()),
    ...Array.from(discoveredDatedPhotoRecords.keys())
  ];

  return Array.from(new Set(ids)).slice(0, Math.max(1, Math.min(25, limit || 5)));
}

async function runLimitedScanner(limit) {
  const safeLimit = Math.max(1, Math.min(25, limit || 5));
  const gridRecords = Array.from(discoveredPhotoRecords.values()).slice(0, safeLimit);

  if (gridRecords.length === 0) {
    return {
      ok: false,
      error: "No grid photo records captured yet. Reload Photos of You and scroll a little first.",
      records: []
    };
  }

  const replayResult = await runDetailReplayTest(safeLimit);
  const enrichedById = new Map();

  for (const result of replayResult.results || []) {
    const datedRecord = result.datedPhotoRecords?.find((record) => record.id === result.photoId)
      || result.datedPhotoRecords?.[0];
    if (datedRecord?.id) {
      enrichedById.set(result.photoId, datedRecord);
    }
  }

  const rawRecords = gridRecords.map((gridRecord) => {
    const enriched = enrichedById.get(gridRecord.id);
    return {
      photoId: gridRecord.id,
      status: enriched ? "enriched" : "missing_detail",
      dateIso: enriched?.isoDate || null,
      timestamp: enriched?.timestamp || null,
      ownerName: enriched?.ownerName || null,
      ownerIdPresent: Boolean(enriched?.ownerIdPresent),
      imageWidth: gridRecord.imageWidth,
      imageHeight: gridRecord.imageHeight,
      accessibilityCaption: gridRecord.accessibilityCaption,
      imageUrl: enriched?.uri || gridRecord.uri
    };
  });
  const records = rawRecords.map(sanitizePhotoRecord);

  lastLimitedScannerResult = {
    generatedAt: new Date().toISOString(),
    sourcePage: window.location.href,
    template: replayResult.template || null,
    requested: safeLimit,
    gridRecords: gridRecords.length,
    enriched: rawRecords.filter((record) => record.status === "enriched").length,
    records: rawRecords
  };

  return {
    ok: replayResult.ok,
    template: replayResult.template || null,
    requested: safeLimit,
    gridRecords: gridRecords.length,
    enriched: records.filter((record) => record.status === "enriched").length,
    records
  };
}

function getMetadataPreview() {
  if (!lastLimitedScannerResult) {
    return {
      ok: false,
      error: "Run Limited Scanner before downloading metadata preview."
    };
  }

  return {
    ok: true,
    metadata: {
      schemaVersion: 1,
      generatedAt: lastLimitedScannerResult.generatedAt,
      sourcePage: lastLimitedScannerResult.sourcePage,
      template: lastLimitedScannerResult.template,
      summary: {
        requested: lastLimitedScannerResult.requested,
        gridRecords: lastLimitedScannerResult.gridRecords,
        enriched: lastLimitedScannerResult.enriched
      },
      photos: lastLimitedScannerResult.records.map((record) => ({
        photoId: record.photoId,
        status: record.status,
        localFilename: getPhotoFilename(record),
        localPath: getPhotoFilename(record).replace(/\//g, "\\"),
        timestamp: record.timestamp,
        dateIso: record.dateIso,
        ownerName: record.ownerName,
        ownerIdPresent: record.ownerIdPresent,
        imageWidth: record.imageWidth,
        imageHeight: record.imageHeight,
        accessibilityCaption: record.accessibilityCaption,
        imageUrl: record.imageUrl
      }))
    }
  };
}

function getPhotoFilename(record) {
  const extension = getImageExtension(record.imageUrl);
  return `photos/${record.photoId}${extension}`;
}

function getImageExtension(url) {
  if (!url) {
    return ".jpg";
  }

  try {
    const pathname = new URL(url).pathname.toLowerCase();
    if (pathname.endsWith(".jpeg")) {
      return ".jpeg";
    }
    if (pathname.endsWith(".webp")) {
      return ".webp";
    }
    if (pathname.endsWith(".png")) {
      return ".png";
    }
  } catch {
    // Fall through to jpg.
  }

  return ".jpg";
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type === "PING_FACEBOOK_EXPORTER") {
    sendResponse({
      ok: true,
      href: redactUrl(window.location.href),
      title: document.title
    });
    return true;
  }

  if (message?.type === "RUN_DISCOVERY_REPORT") {
    sendResponse({
      ok: true,
      report: buildDiscoveryReport()
    });
    return true;
  }

  if (message?.type === "RUN_DETAIL_REPLAY_TEST") {
    runDetailReplayTest(message.limit).then((result) => {
      sendResponse({
        ok: true,
        result
      });
    });
    return true;
  }

  if (message?.type === "RUN_LIMITED_SCANNER") {
    runLimitedScanner(message.limit).then((result) => {
      sendResponse({
        ok: true,
        result
      });
    });
    return true;
  }

  if (message?.type === "GET_METADATA_PREVIEW") {
    sendResponse(getMetadataPreview());
    return true;
  }

  return false;
});
