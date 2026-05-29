(() => {
  if (window.__FBTPE_PAGE_PROBE_INSTALLED__) {
    return;
  }

  window.__FBTPE_PAGE_PROBE_INSTALLED__ = true;

  const MAX_TEXT_CHARS = 750000;
  const SIGNAL_PATTERNS = [
    "Comet",
    "Relay",
    "GraphQL",
    "Photo",
    "creation_time",
    "owner",
    "image",
    "feedback",
    "actors",
    "attachments",
    "photo_image"
  ];
  const capturedGraphqlTemplates = new Map();

  function summarizeRequestBody(body) {
    if (!body) {
      return null;
    }

    const text = typeof body === "string" ? body : String(body);
    if (text.length > 200000) {
      return {
        bodyType: typeof body,
        tooLarge: true,
        length: text.length
      };
    }

    const params = new URLSearchParams(text);
    const paramKeys = Array.from(params.keys()).sort();
    const variablesText = params.get("variables") || "";
    let variableKeys = [];

    try {
      const variables = JSON.parse(variablesText);
      variableKeys = Object.keys(variables).sort();
    } catch {
      variableKeys = [];
    }

    return {
      bodyType: typeof body,
      length: text.length,
      paramKeys,
      docIdPresent: params.has("doc_id"),
      docIdSample: params.has("doc_id") ? params.get("doc_id") : "",
      friendlyName: params.get("fb_api_req_friendly_name") || params.get("__a") || "",
      variableKeys
    };
  }

  function captureRequestTemplate(url, body, summary) {
    if (!summary?.friendlyName || !String(url || "").includes("/api/graphql")) {
      return;
    }

    if (typeof body !== "string") {
      return;
    }

    capturedGraphqlTemplates.set(summary.friendlyName, {
      url: String(url || "https://www.facebook.com/api/graphql/"),
      body,
      capturedAt: new Date().toISOString(),
      docId: summary.docIdSample,
      variableKeys: summary.variableKeys
    });
  }

  function postSignal(payload) {
    window.postMessage({
      source: "FBTPE_PAGE_PROBE",
      type: "NETWORK_SIGNAL",
      payload
    }, "*");
  }

  window.addEventListener("message", (event) => {
    if (event.source !== window || event.data?.source !== "FBTPE_CONTENT") {
      return;
    }

    if (event.data.type === "RUN_DETAIL_REPLAY") {
      runDetailReplay(event.data.requestId, event.data.photoIds || []);
    }
  });

  async function runDetailReplay(requestId, photoIds) {
    const template = capturedGraphqlTemplates.get("CometPhotoRootContentQuery");
    const limitedPhotoIds = photoIds.slice(0, 25).filter(Boolean);

    if (!template) {
      postReplayResult(requestId, {
        ok: false,
        error: "No CometPhotoRootContentQuery template captured. Open a photo viewer first.",
        results: []
      });
      return;
    }

    const results = [];

    for (const photoId of limitedPhotoIds) {
      try {
        const body = buildReplayBody(template.body, photoId);
        const response = await fetch(template.url, {
          method: "POST",
          credentials: "include",
          headers: {
            "content-type": "application/x-www-form-urlencoded"
          },
          body
        });
        const text = await response.text();
        const extracted = extractPhotoPayload(text);

        results.push({
          photoId,
          ok: response.ok,
          status: response.status,
          datedPhotoRecords: extracted.datedPhotoRecords.slice(0, 3)
        });
      } catch (error) {
        results.push({
          photoId,
          ok: false,
          error: error instanceof Error ? error.message : String(error),
          datedPhotoRecords: []
        });
      }

      await delay(350);
    }

    postReplayResult(requestId, {
      ok: true,
      template: {
        friendlyName: "CometPhotoRootContentQuery",
        docId: template.docId,
        variableKeys: template.variableKeys
      },
      results
    });
  }

  function buildReplayBody(templateBody, photoId) {
    const params = new URLSearchParams(templateBody);
    const variables = JSON.parse(params.get("variables") || "{}");
    variables.nodeID = photoId;
    params.set("variables", JSON.stringify(variables));
    return params.toString();
  }

  function postReplayResult(requestId, payload) {
    window.postMessage({
      source: "FBTPE_PAGE_PROBE",
      type: "DETAIL_REPLAY_RESULT",
      requestId,
      payload
    }, "*");
  }

  function delay(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  function redactUrl(value) {
    try {
      const url = new URL(value, window.location.href);
      url.search = url.search ? "?<redacted>" : "";
      return url.toString();
    } catch {
      return String(value).slice(0, 180);
    }
  }

  function summarizeText(text, sourceUrl, method, requestSummary = null) {
    if (!text || typeof text !== "string") {
      return;
    }

    const trimmed = text.slice(0, MAX_TEXT_CHARS);
    const signals = Object.fromEntries(SIGNAL_PATTERNS.map((pattern) => [
      pattern,
      trimmed.includes(pattern)
    ]));

    const hasInterestingSignal = Object.values(signals).some(Boolean);
    const jpgMatches = trimmed.match(/https?:\\?\/\\?\/[^"'\\\s]+?(?:jpg|jpeg)[^"'\\\s]*/gi) || [];
    const dateKeyMatches = trimmed.match(/(?:creation_time|publish_time|created_time|taken_time|timestamp)/gi) || [];
    const ownerKeyMatches = trimmed.match(/(?:owner|actors|author|profile_owner|user)/gi) || [];

    if (!hasInterestingSignal && jpgMatches.length === 0 && dateKeyMatches.length === 0) {
      return;
    }

    const extracted = extractPhotoPayload(trimmed);

    postSignal({
      capturedAt: new Date().toISOString(),
      method,
      url: redactUrl(sourceUrl),
      request: requestSummary,
      textLength: text.length,
      scannedLength: trimmed.length,
      signals,
      counts: {
        jpgLikeUrls: jpgMatches.length,
        dateKeyHits: dateKeyMatches.length,
        ownerKeyHits: ownerKeyMatches.length
      },
      samples: {
        jpgLikeUrls: jpgMatches.slice(0, 5).map(redactUrl),
        dateKeys: Array.from(new Set(dateKeyMatches)).slice(0, 10),
        ownerKeys: Array.from(new Set(ownerKeyMatches)).slice(0, 10),
        snippets: getSignalSnippets(trimmed),
        extractedPhotoRecords: extracted.photoRecords.slice(0, 10),
        extractedDetailRecords: extracted.detailRecords.slice(0, 10),
        extractedDatedPhotoRecords: extracted.datedPhotoRecords.slice(0, 10),
        pageInfo: extracted.pageInfo.slice(0, 5)
      }
    });
  }

  function extractPhotoPayload(text) {
    const parsedValues = parseFacebookPayload(text);
    const photoRecords = [];
    const pageInfo = [];

    for (const value of parsedValues) {
      walkValue(value, (node) => {
        if (!node || typeof node !== "object" || Array.isArray(node)) {
          return;
        }

        if (node.viewer_image?.uri && node.id) {
          photoRecords.push({
            id: String(node.id),
            uri: node.viewer_image.uri,
            imageWidth: node.viewer_image.width || null,
            imageHeight: node.viewer_image.height || null,
            accessibilityCaption: String(node.accessibility_caption || "").slice(0, 120)
          });
        }

        if (
          typeof node.has_next_page === "boolean"
          || typeof node.end_cursor === "string"
          || typeof node.start_cursor === "string"
        ) {
          pageInfo.push({
            hasNextPage: node.has_next_page ?? null,
            hasPreviousPage: node.has_previous_page ?? null,
            endCursorPresent: Boolean(node.end_cursor),
            startCursorPresent: Boolean(node.start_cursor)
          });
        }
      });
    }

    return {
      photoRecords: dedupeBy(photoRecords, (record) => record.id).slice(0, 50),
      detailRecords: extractDetailRecords(parsedValues).slice(0, 25),
      datedPhotoRecords: extractDatedPhotoRecords(parsedValues).slice(0, 25),
      pageInfo: pageInfo.slice(0, 20)
    };
  }

  function extractDatedPhotoRecords(parsedValues) {
    const records = [];

    for (const value of parsedValues) {
      walkValueWithAncestors(value, [], (node, ancestors) => {
        if (!node || typeof node !== "object" || Array.isArray(node)) {
          return;
        }

        const imageUri = getString(node.viewer_image?.uri || node.image?.uri || node.photo_image?.uri);
        if (!imageUri) {
          return;
        }

        const context = getRecordContext(node, ancestors);
        const id = getString(node.id || node.legacy_fbid || node.photo_id || context.photoId);
        const timestamp =
          getTimestamp(node.created_time)
          || getTimestamp(node.creation_time)
          || getTimestamp(node.taken_time)
          || getTimestamp(node.publish_time)
          || context.timestamp;

        if (!id || !timestamp) {
          return;
        }

        records.push({
          id,
          timestamp,
          isoDate: new Date(timestamp * 1000).toISOString(),
          ownerName: context.ownerName || null,
          ownerIdPresent: Boolean(context.ownerId),
          uri: imageUri
        });
      });
    }

    return dedupeBy(records, (record) => `${record.id}:${record.timestamp}`);
  }

  function getRecordContext(node, ancestors) {
    const context = {
      timestamp: null,
      ownerName: "",
      ownerId: "",
      photoId: ""
    };
    const candidates = [node, ...ancestors.slice().reverse()];

    for (const candidate of candidates) {
      if (!context.timestamp) {
        context.timestamp =
          getTimestamp(candidate?.creation_time)
          || getTimestamp(candidate?.created_time)
          || getTimestamp(candidate?.taken_time)
          || getTimestamp(candidate?.publish_time);
      }

      if (!context.ownerName || !context.ownerId) {
        const actor = firstObject(candidate?.actors) || candidate?.owner || candidate?.author || candidate?.actor || candidate?.profile_owner;
        context.ownerName ||= getString(actor?.name || actor?.title?.text || actor?.short_name);
        context.ownerId ||= getString(actor?.id);
      }

      if (!context.photoId) {
        context.photoId = getTrackingPhotoId(candidate?.tracking);
      }
    }

    return context;
  }

  function firstObject(value) {
    if (Array.isArray(value)) {
      return value.find((item) => item && typeof item === "object") || null;
    }

    return value && typeof value === "object" ? value : null;
  }

  function getTrackingPhotoId(value) {
    if (!value || typeof value !== "string") {
      return "";
    }

    try {
      const parsed = JSON.parse(value);
      if (Array.isArray(parsed.photo_attachments_list) && parsed.photo_attachments_list.length > 0) {
        return getString(parsed.photo_attachments_list[0]);
      }
      return getString(parsed.photo_id);
    } catch {
      const match = value.match(/\\"photo_id\\":\\"(\d+)\\"|"photo_id":"(\d+)"/);
      return match?.[1] || match?.[2] || "";
    }
  }

  function extractDetailRecords(parsedValues) {
    const records = [];

    for (const value of parsedValues) {
      walkValue(value, (node) => {
        if (!node || typeof node !== "object" || Array.isArray(node)) {
          return;
        }

        const id = getString(node.id || node.legacy_fbid || node.photo_id);
        const timestamp =
          getTimestamp(node.creation_time)
          || getTimestamp(node.created_time)
          || getTimestamp(node.taken_time)
          || getTimestamp(node.publish_time);
        const owner = node.owner || node.author || node.actor || node.profile_owner;
        const ownerName = getString(owner?.name || owner?.title?.text || owner?.short_name);
        const ownerId = getString(owner?.id);
        const hasImage = Boolean(node.viewer_image?.uri || node.image?.uri || node.photo_image?.uri);

        if (!id || (!timestamp && !ownerName && !ownerId)) {
          return;
        }

        records.push({
          id,
          timestamp: timestamp || null,
          ownerName: ownerName || null,
          ownerIdPresent: Boolean(ownerId),
          hasImage
        });
      });
    }

    return dedupeBy(records, (record) => `${record.id}:${record.timestamp || ""}:${record.ownerName || ""}`);
  }

  function getTimestamp(value) {
    if (!value) {
      return null;
    }

    if (typeof value === "number") {
      return value;
    }

    if (typeof value === "string" && /^\d+$/.test(value)) {
      return Number(value);
    }

    if (typeof value === "object") {
      return getTimestamp(value.timestamp || value.time);
    }

    return null;
  }

  function getString(value) {
    if (typeof value === "string" && value.trim()) {
      return value.trim();
    }

    if (typeof value === "number") {
      return String(value);
    }

    return "";
  }

  function parseFacebookPayload(text) {
    const cleaned = text
      .replace(/^for\s*\(\s*;\s*;\s*\)\s*;\s*/, "")
      .trim();

    const values = [];

    try {
      values.push(JSON.parse(cleaned));
      return values;
    } catch {
      // Some Facebook responses are newline-delimited JSON-ish chunks.
    }

    for (const line of cleaned.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || (!trimmed.startsWith("{") && !trimmed.startsWith("["))) {
        continue;
      }

      try {
        values.push(JSON.parse(trimmed));
      } catch {
        // Keep probing other chunks.
      }
    }

    return values;
  }

  function walkValue(value, visit, seen = new WeakSet()) {
    if (!value || typeof value !== "object") {
      return;
    }

    if (seen.has(value)) {
      return;
    }

    seen.add(value);
    visit(value);

    if (Array.isArray(value)) {
      for (const item of value) {
        walkValue(item, visit, seen);
      }
      return;
    }

    for (const item of Object.values(value)) {
      walkValue(item, visit, seen);
    }
  }

  function walkValueWithAncestors(value, ancestors, visit, seen = new WeakSet()) {
    if (!value || typeof value !== "object") {
      return;
    }

    if (seen.has(value)) {
      return;
    }

    seen.add(value);
    visit(value, ancestors);

    if (Array.isArray(value)) {
      for (const item of value) {
        walkValueWithAncestors(item, ancestors, visit, seen);
      }
      return;
    }

    const nextAncestors = [...ancestors, value];
    for (const item of Object.values(value)) {
      walkValueWithAncestors(item, nextAncestors, visit, seen);
    }
  }

  function dedupeBy(items, getKey) {
    const seen = new Set();
    const result = [];

    for (const item of items) {
      const key = getKey(item);
      if (!key || seen.has(key)) {
        continue;
      }
      seen.add(key);
      result.push(item);
    }

    return result;
  }

  function getSignalSnippets(text) {
    const needles = [
      "creation_time",
      "taken_time",
      "owner",
      "image",
      ".jpg"
    ];

    return needles.flatMap((needle) => {
      const index = text.indexOf(needle);
      if (index < 0) {
        return [];
      }

      const start = Math.max(0, index - 120);
      const end = Math.min(text.length, index + 220);
      return [{
        needle,
        snippet: redactSnippet(text.slice(start, end))
      }];
    });
  }

  function redactSnippet(value) {
    return value
      .replace(/https?:\\?\/\\?\/[^"'\\\s]+/gi, "<url>")
      .replace(/"access_token":"[^"]+"/gi, "\"access_token\":\"<redacted>\"")
      .replace(/access_token=[^&"'\\\s]+/gi, "access_token=<redacted>")
      .replace(/"DTSGInitialData",\[\],\{"token":"[^"]+"/gi, "\"DTSGInitialData\",[],{\"token\":\"<redacted>\"")
      .slice(0, 420);
  }

  const originalFetch = window.fetch;
  window.fetch = async (...args) => {
    const response = await originalFetch(...args);
    const request = args[0];
    const url = typeof request === "string" ? request : request?.url || response.url;

    try {
      const cloned = response.clone();
      const contentType = cloned.headers.get("content-type") || "";
      const init = args[1] || {};
      const bodySummary = summarizeRequestBody(init.body);
      captureRequestTemplate(url, init.body, bodySummary);
      if (/json|text|html|javascript|x-www-form-urlencoded/i.test(contentType)) {
        cloned.text()
          .then((text) => {
            summarizeText(text, url, "fetch", bodySummary);
            if (bodySummary && String(url).includes("/api/graphql")) {
              postSignal({
                capturedAt: new Date().toISOString(),
                method: "fetch-request",
                url: redactUrl(url),
                request: bodySummary,
                textLength: 0,
                scannedLength: 0,
                signals: {},
                counts: {
                  jpgLikeUrls: 0,
                  dateKeyHits: 0,
                  ownerKeyHits: 0
                },
                samples: {
                  jpgLikeUrls: [],
                  dateKeys: [],
                  ownerKeys: [],
                  snippets: []
                }
              });
            }
          })
          .catch(() => {});
      }
    } catch {
      // Ignore probe failures. The page request itself must not be affected.
    }

    return response;
  };

  const originalOpen = XMLHttpRequest.prototype.open;
  const originalSend = XMLHttpRequest.prototype.send;

  XMLHttpRequest.prototype.open = function patchedOpen(method, url, ...rest) {
    this.__fbtpeProbeUrl = url;
    this.__fbtpeProbeMethod = method;
    return originalOpen.call(this, method, url, ...rest);
  };

  XMLHttpRequest.prototype.send = function patchedSend(...args) {
    const bodySummary = summarizeRequestBody(args[0]);
    this.__fbtpeProbeRequestSummary = bodySummary;
    captureRequestTemplate(this.__fbtpeProbeUrl || "", args[0], bodySummary);

    if (bodySummary && String(this.__fbtpeProbeUrl || "").includes("/api/graphql")) {
      postSignal({
        capturedAt: new Date().toISOString(),
        method: "xhr-request",
        url: redactUrl(this.__fbtpeProbeUrl || ""),
        request: bodySummary,
        textLength: 0,
        scannedLength: 0,
        signals: {},
        counts: {
          jpgLikeUrls: 0,
          dateKeyHits: 0,
          ownerKeyHits: 0
        },
        samples: {
          jpgLikeUrls: [],
          dateKeys: [],
          ownerKeys: [],
          snippets: []
        }
      });
    }

    this.addEventListener("load", () => {
      try {
        const contentType = this.getResponseHeader("content-type") || "";
        if (typeof this.responseText === "string" && /json|text|html|javascript|x-www-form-urlencoded/i.test(contentType)) {
          summarizeText(this.responseText, this.__fbtpeProbeUrl || "", "xhr", this.__fbtpeProbeRequestSummary || null);
        }
      } catch {
        // Ignore probe failures. The page request itself must not be affected.
      }
    });

    return originalSend.apply(this, args);
  };

  postSignal({
    capturedAt: new Date().toISOString(),
    method: "install",
    url: redactUrl(window.location.href),
    textLength: 0,
    scannedLength: 0,
    signals: {},
    counts: {
      jpgLikeUrls: 0,
      dateKeyHits: 0,
      ownerKeyHits: 0
    },
    samples: {
      jpgLikeUrls: [],
      dateKeys: [],
      ownerKeys: []
    }
  });
})();
