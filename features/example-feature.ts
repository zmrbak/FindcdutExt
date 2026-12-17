import api from '../content/registry';
import cardHtml from './example-feature.html?raw';
import type { FeatureContext } from '../src/types';

api.register({
  id: 'page-info',
  name: '页面速览（示例）',
  description: '显示当前页面标题，并可复制页面地址',
  enabledByDefault: true,

  init(ctx: FeatureContext) {
    const card = document.createElement('div');
    card.className = 'fc-ext-card';
    card.innerHTML = cardHtml;

    const value = card.querySelector<HTMLElement>('.fc-ext-card-value')!;
    const copyButton = card.querySelector<HTMLButtonElement>('.fc-ext-copy')!;

    const update = (): void => {
      value.textContent = document.title || location.href;
    };
    update();
    ctx.panel.extras.appendChild(card);

    const off = ctx.on('domChange', update);
    copyButton.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(location.href);
        ctx.toast('页面地址已复制');
      } catch {
        ctx.toast('复制失败，请手动复制');
      }
    });

    return {
      destroy() {
        off();
        card.remove();
      }
    };
  }
});
