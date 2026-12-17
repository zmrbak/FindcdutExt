chrome.runtime.onInstalled.addListener(async (details) => {
  const { featureStates } = await chrome.storage.sync.get({ featureStates: null });
  if (!featureStates || typeof featureStates !== 'object') {
    await chrome.storage.sync.set({ featureStates: {} });
  }
  console.log('[FindCDUT] 插件已安装/更新：', details.reason);
});
