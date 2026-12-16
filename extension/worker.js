chrome.action.onClicked.addListener(async tab => {
  if (tab.id != null) await chrome.tabs.create({url:chrome.runtime.getURL('studio.html')+'?tab='+tab.id});
});
