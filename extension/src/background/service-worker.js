chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.local.set({
    exporterStatus: {
      phase: "installed",
      updatedAt: new Date().toISOString()
    }
  });
});

