import type { FeatureMeta, FeatureState, PingResponse } from '../src/types';

const SITE_PATTERN = /^https?:\/\/findcdut\.libsp\.cn\//;
const statusEl = document.getElementById('status') as HTMLDivElement;
const featuresEl = document.getElementById('features') as HTMLDivElement;

function setStatus(text: string, ok: boolean): void {
  statusEl.textContent = text;
  statusEl.classList.toggle('bad', !ok);
}

function showEmpty(text: string): void {
  featuresEl.replaceChildren();
  const box = document.createElement('div');
  box.className = 'pop-empty';
  box.textContent = text;
  featuresEl.appendChild(box);
}

function renderFeatures(features: FeatureMeta[], active: string[]): void {
  featuresEl.replaceChildren();
  if (!features.length) {
    showEmpty('当前没有已注册的功能');
    return;
  }
  features.forEach((feature) => {
    const row = document.createElement('label');
    row.className = 'pop-row';

    const input = document.createElement('input');
    input.type = 'checkbox';
    input.checked = active.includes(feature.id);
    input.addEventListener('change', async () => {
      const { featureStates = {} } = await chrome.storage.sync.get({ featureStates: {} });
      const states = featureStates as FeatureState;
      states[feature.id] = input.checked;
      await chrome.storage.sync.set({ featureStates: states });
    });

    const text = document.createElement('span');
    const title = document.createElement('strong');
    title.textContent = feature.name;
    const description = document.createElement('small');
    description.textContent = feature.description;
    text.append(title, description);

    row.append(input, text);
    featuresEl.appendChild(row);
  });
}

async function load(): Promise<void> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.url || !SITE_PATTERN.test(tab.url)) {
    setStatus('当前不在 findcdut.libsp.cn，开关需在该站点使用', false);
    showEmpty('请打开 https://findcdut.libsp.cn/ 后重试');
    return;
  }

  setStatus('已连接到页面', true);
  try {
    if (typeof tab.id !== 'number') throw new Error('获取标签页失败');
    const result = (await chrome.tabs.sendMessage(tab.id, { type: 'PING' })) as
      PingResponse | undefined;
    if (!result?.ok) throw new Error('invalid response');
    renderFeatures(result.features || [], result.active || []);
  } catch {
    setStatus('内容脚本未就绪，请刷新页面后重试', false);
    showEmpty('页面可能尚未加载完成');
  }
}

(document.getElementById('open-site') as HTMLButtonElement).addEventListener('click', () => {
  void chrome.tabs.create({ url: 'https://findcdut.libsp.cn/' });
});

(document.getElementById('reload-page') as HTMLButtonElement).addEventListener(
  'click',
  async () => {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (typeof tab?.id === 'number') await chrome.tabs.reload(tab.id);
    window.close();
  }
);

void load();
