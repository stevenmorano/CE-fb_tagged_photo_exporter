const checkButton = document.getElementById("check-page");
const discoveryButton = document.getElementById("run-discovery");
const detailTestButton = document.getElementById("run-detail-test");
const limitedScannerButton = document.getElementById("run-limited-scanner");
const downloadMetadataButton = document.getElementById("download-metadata");
const downloadSampleExportButton = document.getElementById("download-sample-export");
const copySummaryButton = document.getElementById("copy-summary");
const copyButton = document.getElementById("copy-report");
const sampleLimitInput = document.getElementById("sample-limit");
const output = document.getElementById("output");
let latestReportText = "";
let latestSummaryText = "";

async function getActiveTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) {
    throw new Error("No active tab found.");
  }
  return tab;
}

function showError(error) {
  latestReportText = "";
  latestSummaryText = "";
  copySummaryButton.disabled = true;
  copyButton.disabled = true;
  output.textContent = error instanceof Error ? error.message : String(error);
}

function makeSummary(report) {
  const sampleLimit = getSampleLimit();
  const records = report?.networkProbe?.discoveredPhotoRecords || {};
  const detailRecords = report?.networkProbe?.discoveredDetailRecords || {};
  const datedPhotoRecords = report?.networkProbe?.discoveredDatedPhotoRecords || {};
  const requestSamples = report?.networkProbe?.requestSamples || [];
  const responseSamples = report?.networkProbe?.responseSamples || [];

  const paginationRequests = requestSamples
    .filter((sample) => sample.request?.friendlyName === "ProfileCometAppCollectionPhotosRendererPaginationQuery")
    .map((sample) => ({
      docId: sample.request.docIdSample,
      friendlyName: sample.request.friendlyName,
      variableKeys: sample.request.variableKeys
    }));

  const dateLikeResponses = responseSamples
    .filter((sample) => (sample.counts?.dateKeyHits || 0) > 0)
    .map((sample) => ({
      url: sample.url,
      dateKeys: sample.samples?.dateKeys || [],
      ownerKeys: sample.samples?.ownerKeys || [],
      snippets: sample.samples?.snippets || []
    }));

  const datedPhotoEndpointResponses = responseSamples
    .filter((sample) => (sample.samples?.extractedDatedPhotoRecords || []).length > 0)
    .map((sample) => ({
      docId: sample.request?.docIdSample || "",
      friendlyName: sample.request?.friendlyName || "",
      variableKeys: sample.request?.variableKeys || [],
      datedRecordCount: (sample.samples?.extractedDatedPhotoRecords || []).length,
      datedRecordSamples: (sample.samples?.extractedDatedPhotoRecords || []).slice(0, sampleLimit)
    }));

  return {
    generatedAt: report.generatedAt,
    page: report.page,
    counts: report.counts,
    photoEndpoint: {
      paginationRequestCount: paginationRequests.length,
      samples: paginationRequests.slice(0, 5)
    },
    discoveredPhotoRecords: {
      count: records.count || 0,
      samples: (records.samples || []).slice(0, sampleLimit)
    },
    discoveredDetailRecords: {
      count: detailRecords.count || 0,
      samples: (detailRecords.samples || []).slice(0, sampleLimit)
    },
    discoveredDatedPhotoRecords: {
      count: datedPhotoRecords.count || 0,
      samples: (datedPhotoRecords.samples || []).slice(0, sampleLimit)
    },
    datedPhotoEndpoint: {
      candidateResponseCount: datedPhotoEndpointResponses.length,
      samples: datedPhotoEndpointResponses.slice(0, sampleLimit)
    },
    dateLikeResponses: dateLikeResponses.slice(0, 5),
    testLimit: sampleLimit,
    nextQuestion: "Confirm datedPhotoEndpoint has a docId/friendlyName; then we can build a tiny background enrichment test for this many photos."
  };
}

function getSampleLimit() {
  const value = Number(sampleLimitInput.value);
  if (!Number.isFinite(value)) {
    return 5;
  }
  return Math.max(1, Math.min(25, Math.trunc(value)));
}

checkButton.addEventListener("click", async () => {
  checkButton.disabled = true;
  output.textContent = "Checking active tab...";

  try {
    const tab = await getActiveTab();
    const response = await chrome.tabs.sendMessage(tab.id, {
      type: "PING_FACEBOOK_EXPORTER"
    });

    latestReportText = JSON.stringify(response, null, 2);
    latestSummaryText = latestReportText;
    output.textContent = latestReportText;
    copySummaryButton.disabled = false;
    copyButton.disabled = false;
  } catch (error) {
    showError(error);
  } finally {
    checkButton.disabled = false;
  }
});

discoveryButton.addEventListener("click", async () => {
  discoveryButton.disabled = true;
  output.textContent = "Building discovery report...";

  try {
    const tab = await getActiveTab();
    const response = await chrome.tabs.sendMessage(tab.id, {
      type: "RUN_DISCOVERY_REPORT"
    });

    const summary = makeSummary(response.report);
    latestSummaryText = JSON.stringify(summary, null, 2);
    latestReportText = JSON.stringify(response.report, null, 2);
    output.textContent = latestSummaryText;
    copySummaryButton.disabled = false;
    copyButton.disabled = false;
  } catch (error) {
    showError(error);
  } finally {
    discoveryButton.disabled = false;
  }
});

downloadMetadataButton.addEventListener("click", async () => {
  downloadMetadataButton.disabled = true;
  output.textContent = "Preparing metadata preview...";

  try {
    const metadata = await fetchMetadataPreview();
    await downloadJson(metadata, "facebook-tagged-photo-export/metadata-preview.json", true);

    latestSummaryText = JSON.stringify({
      ok: true,
      downloaded: "facebook-tagged-photo-export/metadata-preview.json",
      photoCount: metadata.photos.length,
      note: "This local file may contain full Facebook image URLs. Do not paste it into chat."
    }, null, 2);
    latestReportText = latestSummaryText;
    output.textContent = latestSummaryText;
    copySummaryButton.disabled = false;
    copyButton.disabled = false;
  } catch (error) {
    showError(error);
  } finally {
    downloadMetadataButton.disabled = false;
  }
});

downloadSampleExportButton.addEventListener("click", async () => {
  downloadSampleExportButton.disabled = true;
  output.textContent = "Preparing sample export...";

  try {
    const metadata = await fetchMetadataPreview();
    const zipBlob = await buildSampleExportZip(metadata);
    const zipUrl = URL.createObjectURL(zipBlob);

    try {
      await chrome.downloads.download({
        url: zipUrl,
        filename: "facebook-tagged-photo-export.zip",
        saveAs: true,
        conflictAction: "uniquify"
      });
    } finally {
      setTimeout(() => URL.revokeObjectURL(zipUrl), 30000);
    }

    latestSummaryText = JSON.stringify({
      ok: true,
      exportFile: "facebook-tagged-photo-export.zip",
      requestedPhotos: metadata.photos.length,
      note: "The zip contains metadata-preview.json and the sampled photos."
    }, null, 2);
    latestReportText = latestSummaryText;
    output.textContent = latestSummaryText;
    copySummaryButton.disabled = false;
    copyButton.disabled = false;
  } catch (error) {
    showError(error);
  } finally {
    downloadSampleExportButton.disabled = false;
  }
});

async function fetchMetadataPreview() {
  const tab = await getActiveTab();
  const response = await chrome.tabs.sendMessage(tab.id, {
    type: "GET_METADATA_PREVIEW"
  });

  if (!response?.ok) {
    throw new Error(response?.error || "Metadata preview is not ready.");
  }

  return response.metadata;
}

async function downloadJson(value, filename, saveAs) {
  const blob = new Blob([JSON.stringify(value, null, 2)], {
    type: "application/json"
  });
  const url = URL.createObjectURL(blob);

  try {
    return await chrome.downloads.download({
      url,
      filename,
      saveAs,
      conflictAction: "uniquify"
    });
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }
}

async function buildSampleExportZip(metadata) {
  const files = [{
    name: "facebook-tagged-photo-export/metadata-preview.json",
    data: new TextEncoder().encode(JSON.stringify(metadata, null, 2))
  }, {
    name: "facebook-tagged-photo-export/fix_dates.bat",
    data: new TextEncoder().encode(buildFixDatesBat())
  }, {
    name: "facebook-tagged-photo-export/fix_dates.ps1",
    data: new TextEncoder().encode(buildFixDatesPowerShell())
  }];

  for (const photo of metadata.photos) {
    if (!photo.imageUrl || !photo.localFilename) {
      continue;
    }

    const response = await fetch(photo.imageUrl, {
      credentials: "include"
    });

    if (!response.ok) {
      throw new Error(`Failed to fetch ${photo.photoId}: HTTP ${response.status}`);
    }

    files.push({
      name: `facebook-tagged-photo-export/${photo.localFilename}`,
      data: new Uint8Array(await response.arrayBuffer())
    });
  }

  return new Blob([createZip(files)], {
    type: "application/zip"
  });
}

function buildFixDatesBat() {
  return [
    "@echo off",
    "setlocal",
    "cd /d \"%~dp0\"",
    "powershell -NoProfile -ExecutionPolicy Bypass -File \"%~dp0fix_dates.ps1\"",
    "echo.",
    "pause",
    ""
  ].join("\r\n");
}

function buildFixDatesPowerShell() {
  return [
    "$ErrorActionPreference = \"Stop\"",
    "",
    "$metadataPath = Join-Path $PSScriptRoot \"metadata-preview.json\"",
    "if (!(Test-Path -LiteralPath $metadataPath)) {",
    "  Write-Host \"metadata-preview.json was not found next to this script.\"",
    "  exit 1",
    "}",
    "",
    "$exiftool = Get-Command exiftool -ErrorAction SilentlyContinue",
    "if (!$exiftool) {",
    "  Write-Host \"ExifTool was not found on PATH.\"",
    "  Write-Host \"Install it first, then run this file again:\"",
    "  Write-Host \"  https://exiftool.org/\"",
    "  exit 1",
    "}",
    "",
    "$metadata = Get-Content -LiteralPath $metadataPath -Raw | ConvertFrom-Json",
    "$fixed = 0",
    "$skipped = 0",
    "",
    "foreach ($photo in $metadata.photos) {",
    "  if (!$photo.dateIso -or !$photo.localPath) {",
    "    $skipped += 1",
    "    continue",
    "  }",
    "",
    "  $photoPath = Join-Path $PSScriptRoot $photo.localPath",
    "  if (!(Test-Path -LiteralPath $photoPath)) {",
    "    Write-Host \"Missing file: $($photo.localPath)\"",
    "    $skipped += 1",
    "    continue",
    "  }",
    "",
    "  $date = [DateTimeOffset]::Parse($photo.dateIso).LocalDateTime",
    "  $exifDate = $date.ToString(\"yyyy:MM:dd HH:mm:ss\")",
    "",
    "  & $exiftool.Source \"-overwrite_original\" \"-DateTimeOriginal=$exifDate\" \"-CreateDate=$exifDate\" \"-ModifyDate=$exifDate\" \"-FileCreateDate=$exifDate\" \"-FileModifyDate=$exifDate\" $photoPath | Out-Host",
    "",
    "  if ($LASTEXITCODE -eq 0) {",
    "    $fixed += 1",
    "  } else {",
    "    $skipped += 1",
    "  }",
    "}",
    "",
    "Write-Host \"\"",
    "Write-Host \"Done. Fixed $fixed photo(s), skipped $skipped.\"",
    ""
  ].join("\r\n");
}

function createZip(files) {
  const chunks = [];
  const centralDirectory = [];
  let offset = 0;

  for (const file of files) {
    const nameBytes = new TextEncoder().encode(file.name.replace(/\\/g, "/"));
    const data = file.data instanceof Uint8Array ? file.data : new Uint8Array(file.data);
    const crc = crc32(data);
    const localHeader = concatUint8Arrays(
      u32(0x04034b50),
      u16(20),
      u16(0),
      u16(0),
      u16(0),
      u16(0),
      u32(crc),
      u32(data.length),
      u32(data.length),
      u16(nameBytes.length),
      u16(0),
      nameBytes
    );

    chunks.push(localHeader, data);

    centralDirectory.push(concatUint8Arrays(
      u32(0x02014b50),
      u16(20),
      u16(20),
      u16(0),
      u16(0),
      u16(0),
      u16(0),
      u32(crc),
      u32(data.length),
      u32(data.length),
      u16(nameBytes.length),
      u16(0),
      u16(0),
      u16(0),
      u16(0),
      u32(0),
      u32(offset),
      nameBytes
    ));

    offset += localHeader.length + data.length;
  }

  const centralDirectoryOffset = offset;
  const centralDirectoryData = concatUint8Arrays(...centralDirectory);
  const endRecord = concatUint8Arrays(
    u32(0x06054b50),
    u16(0),
    u16(0),
    u16(files.length),
    u16(files.length),
    u32(centralDirectoryData.length),
    u32(centralDirectoryOffset),
    u16(0)
  );

  return concatUint8Arrays(...chunks, centralDirectoryData, endRecord);
}

function concatUint8Arrays(...arrays) {
  const totalLength = arrays.reduce((total, array) => total + array.length, 0);
  const result = new Uint8Array(totalLength);
  let offset = 0;

  for (const array of arrays) {
    result.set(array, offset);
    offset += array.length;
  }

  return result;
}

function u16(value) {
  const bytes = new Uint8Array(2);
  const view = new DataView(bytes.buffer);
  view.setUint16(0, value, true);
  return bytes;
}

function u32(value) {
  const bytes = new Uint8Array(4);
  const view = new DataView(bytes.buffer);
  view.setUint32(0, value >>> 0, true);
  return bytes;
}

function crc32(data) {
  let crc = 0xffffffff;

  for (const byte of data) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
    }
  }

  return (crc ^ 0xffffffff) >>> 0;
}

detailTestButton.addEventListener("click", async () => {
  detailTestButton.disabled = true;
  output.textContent = "Testing detail enrichment on a small sample...";

  try {
    const tab = await getActiveTab();
    const response = await chrome.tabs.sendMessage(tab.id, {
      type: "RUN_DETAIL_REPLAY_TEST",
      limit: getSampleLimit()
    });

    latestSummaryText = JSON.stringify(response.result, null, 2);
    latestReportText = latestSummaryText;
    output.textContent = latestSummaryText;
    copySummaryButton.disabled = false;
    copyButton.disabled = false;
  } catch (error) {
    showError(error);
  } finally {
    detailTestButton.disabled = false;
  }
});

limitedScannerButton.addEventListener("click", async () => {
  limitedScannerButton.disabled = true;
  output.textContent = "Running limited scanner...";

  try {
    const tab = await getActiveTab();
    const response = await chrome.tabs.sendMessage(tab.id, {
      type: "RUN_LIMITED_SCANNER",
      limit: getSampleLimit()
    });

    latestSummaryText = JSON.stringify(response.result, null, 2);
    latestReportText = latestSummaryText;
    output.textContent = latestSummaryText;
    copySummaryButton.disabled = false;
    copyButton.disabled = false;
  } catch (error) {
    showError(error);
  } finally {
    limitedScannerButton.disabled = false;
  }
});

copySummaryButton.addEventListener("click", async () => {
  if (!latestSummaryText) {
    return;
  }

  await navigator.clipboard.writeText(latestSummaryText);
  copySummaryButton.textContent = "Copied";
  setTimeout(() => {
    copySummaryButton.textContent = "Copy Summary";
  }, 1200);
});

copyButton.addEventListener("click", async () => {
  if (!latestReportText) {
    return;
  }

  await navigator.clipboard.writeText(latestReportText);
  copyButton.textContent = "Copied";
  setTimeout(() => {
    copyButton.textContent = "Copy Report";
  }, 1200);
});
