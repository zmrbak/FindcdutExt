import api from '../content/registry';
import styles from './menu-colors.css?raw';
import type { FeatureContext } from '../src/types';

const MENU_LABELS = ['资源检索', '图书推荐', '电子资源库', '期刊导航', '资源荐购'];
const ITEM_CLASS = 'fc-ext-menu-item';

api.register({
  id: 'menu-colors',
  name: '导航标签选中态强调',
  description: '选中的导航标签高亮，未选中的弱化显示',
  enabledByDefault: true,

  init(ctx: FeatureContext) {
    const style = document.createElement('style');
    style.id = 'fc-ext-menu-colors-style';
    style.textContent = styles;
    document.head.appendChild(style);

    function apply(): void {
      document.querySelectorAll<HTMLElement>('.ant-menu-horizontal li').forEach((item) => {
        const anchor = item.querySelector<HTMLElement>('a');
        const label = (anchor?.textContent ?? item.textContent ?? '').trim();
        const matched = MENU_LABELS.includes(label);
        item.classList.toggle(ITEM_CLASS, matched);
        anchor?.classList.toggle(ITEM_CLASS, matched);
      });
    }

    const offDomChange = ctx.on('domChange', apply);
    apply();

    return {
      destroy() {
        offDomChange();
        document.querySelectorAll<HTMLElement>('.ant-menu-horizontal li').forEach((item) => {
          item.classList.remove(ITEM_CLASS);
          item.querySelector('a')?.classList.remove(ITEM_CLASS);
        });
        style.remove();
      }
    };
  }
});
