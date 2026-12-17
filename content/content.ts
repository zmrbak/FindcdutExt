import api from './registry';
import panelCss from './panel.css?raw';
import panelHtml from './panel.html?raw';
import type { FeatureContext, FeatureState, PingResponse } from '../src/types';

function setup(): void {
  const STORAGE_KEY = 'featureStates';
  const LAUNCHER_FEATURE_ID = 'page-info';
  let featureStates: FeatureState = {};
  let disposed = false;
  let debounceTimer: number | undefined;

  const style = document.createElement('style');
  style.id = 'fc-ext-style';
  style.textContent = panelCss;

  const launcher = document.createElement('div');
  launcher.className = 'fc-ext-launcher';
  launcher.textContent = 'F';
  launcher.title = 'FindCDUT 助手';

  const panel = document.createElement('div');
  panel.className = 'fc-ext-panel fc-ext-hidden';
  panel.innerHTML = panelHtml;

  function syncLauncher(): void {
    const saved = featureStates[LAUNCHER_FEATURE_ID];
    const feature = api.features.find((item) => item.id === LAUNCHER_FEATURE_ID);
    const enabled = typeof saved === 'boolean' ? saved : feature?.enabledByDefault !== false;
    const mounted = launcher.isConnected;

    if (enabled && !mounted) {
      (document.head || document.documentElement).appendChild(style);
      (document.body || document.documentElement).appendChild(launcher);
      (document.body || document.documentElement).appendChild(panel);
    } else if (!enabled && mounted) {
      style.remove();
      launcher.remove();
      panel.remove();
    }
  }
  syncLauncher();

  function query<T extends Element>(selector: string): T {
    const element = panel.querySelector<T>(selector);
    if (!element) throw new Error(`面板元素缺失：${selector}`);
    return element;
  }

  const listEl = query<HTMLElement>('.fc-ext-list');
  const extrasEl = query<HTMLElement>('.fc-ext-extras');
  const countEl = query<HTMLElement>('.fc-ext-count');

  let toastEl: HTMLDivElement | null = null;
  let toastTimer: number | undefined;

  function toast(message: string): void {
    if (!toastEl) {
      toastEl = document.createElement('div');
      toastEl.className = 'fc-ext-toast';
      panel.appendChild(toastEl);
    }
    toastEl.textContent = message;
    toastEl.classList.add('fc-ext-show');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toastEl?.classList.remove('fc-ext-show'), 2000);
  }

  function waitForElement<T extends Element = Element>(
    selector: string,
    timeout = 10000
  ): Promise<T> {
    return new Promise((resolve, reject) => {
      const found = document.querySelector<T>(selector);
      if (found) {
        resolve(found);
        return;
      }
      let timer: number;
      const observer = new MutationObserver(() => {
        const element = document.querySelector<T>(selector);
        if (element) {
          observer.disconnect();
          window.clearTimeout(timer);
          resolve(element);
        }
      });
      timer = window.setTimeout(() => {
        observer.disconnect();
        reject(new Error(`等待元素超时：${selector}`));
      }, timeout);
      observer.observe(document.documentElement, { childList: true, subtree: true });
    });
  }

  function renderList(): void {
    listEl.replaceChildren();
    const features = api.list();
    if (!features.length) {
      const empty = document.createElement('div');
      empty.className = 'fc-ext-subtitle';
      empty.style.color = '#6b7280';
      empty.textContent = '暂无已注册功能';
      listEl.appendChild(empty);
    }
    features.forEach((feature) => {
      const row = document.createElement('label');
      row.className = 'fc-ext-row';
      const input = document.createElement('input');
      input.type = 'checkbox';
      input.checked = api.activeIds().includes(feature.id);
      input.addEventListener('change', async () => {
        featureStates[feature.id] = input.checked;
        await chrome.storage.sync.set({ [STORAGE_KEY]: featureStates });
      });
      const text = document.createElement('span');
      const title = document.createElement('strong');
      title.textContent = feature.name;
      const description = document.createElement('small');
      description.textContent = feature.description;
      text.append(title, description);
      row.append(input, text);
      listEl.appendChild(row);
    });
    countEl.textContent = `已启用 ${api.activeIds().length} 项`;
  }

  const ctx: FeatureContext = {
    panel: { root: panel, list: listEl, extras: extrasEl },
    waitForElement,
    toast,
    on: api.on,
    emit: api.emit,
    log: (...args: unknown[]) => console.log('[FindCDUT]', ...args)
  };

  launcher.addEventListener('click', () => {
    panel.classList.toggle('fc-ext-hidden');
    renderList();
  });
  panel.querySelector<HTMLButtonElement>('.fc-ext-close')!.addEventListener('click', () => {
    panel.classList.add('fc-ext-hidden');
  });
  panel
    .querySelector<HTMLButtonElement>('.fc-ext-reload')!
    .addEventListener('click', () => location.reload());

  function isOwnNode(node: Node): boolean {
    return (
      node === launcher ||
      node === panel ||
      (node.nodeType === Node.ELEMENT_NODE &&
        !!(node as Element).closest('.fc-ext-panel, .fc-ext-launcher'))
    );
  }

  const observer = new MutationObserver((mutations: MutationRecord[]) => {
    const relevant = mutations.some(
      (mutation) =>
        !isOwnNode(mutation.target) &&
        !Array.from(mutation.addedNodes).some(isOwnNode) &&
        !Array.from(mutation.removedNodes).some(isOwnNode)
    );
    if (!relevant) return;
    window.clearTimeout(debounceTimer);
    debounceTimer = window.setTimeout(() => api.emit('domChange', { document }), 200);
  });
  observer.observe(document.documentElement, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['class', 'id', 'style']
  });

  const onStorageChanged: Parameters<typeof chrome.storage.onChanged.addListener>[0] = (
    changes,
    areaName
  ) => {
    if (areaName !== 'sync' || !changes[STORAGE_KEY]) return;
    featureStates = (changes[STORAGE_KEY].newValue as FeatureState) || {};
    syncLauncher();
    api.initAll(featureStates, ctx);
    renderList();
    toast('功能配置已更新');
  };
  chrome.storage.onChanged.addListener(onStorageChanged);

  const onMessage: Parameters<typeof chrome.runtime.onMessage.addListener>[0] = (
    message: unknown,
    _sender,
    sendResponse
  ) => {
    if (message && typeof message === 'object' && (message as { type?: string }).type === 'PING') {
      const response: PingResponse = {
        ok: true,
        url: location.href,
        features: api.list(),
        active: api.activeIds()
      };
      sendResponse(response);
    }
  };
  chrome.runtime.onMessage.addListener(onMessage);

  async function boot(): Promise<void> {
    const data = await chrome.storage.sync.get({ [STORAGE_KEY]: {} });
    if (disposed) return;
    featureStates = (data[STORAGE_KEY] as FeatureState) || {};
    syncLauncher();
    api.initAll(featureStates, ctx);
    renderList();
    api.emit('ready', { document });
  }

  void boot();

  window.__fcExtCleanup = () => {
    disposed = true;
    observer.disconnect();
    window.clearTimeout(debounceTimer);
    window.clearTimeout(toastTimer);
    chrome.storage.onChanged.removeListener(onStorageChanged);
    chrome.runtime.onMessage.removeListener(onMessage);
    api.destroyAll();
    style.remove();
    launcher.remove();
    panel.remove();
    delete window.__fcExtCleanup;
  };
}

window.__fcExtCleanup?.();
setup();
