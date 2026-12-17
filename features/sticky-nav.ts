import api from '../content/registry';
import styles from './sticky-nav.css?raw';
import type { FeatureContext } from '../src/types';

const HEADER_SELECTOR = 'header.ant-layout-header';
const MENU_SELECTOR = '.ant-menu-horizontal';
const SCROLLER_SELECTOR = '#layoutContent';

api.register({
  id: 'sticky-nav',
  name: '滚动保留资源检索栏',
  description: '头部随滚动收起，保留导航行，回滚时平滑恢复',
  enabledByDefault: true,

  init(ctx: FeatureContext) {
    const style = document.createElement('style');
    style.id = 'fc-ext-sticky-nav-style';
    style.textContent = styles;
    document.head.appendChild(style);

    let header: HTMLElement | null = null;
    let scroller: HTMLElement | null = null;
    let maxShift = 0;
    let frame = 0;

    function findElements(): void {
      header = document.querySelector<HTMLElement>(HEADER_SELECTOR);
      if (!header) return;

      const menu = header.querySelector<HTMLElement>(MENU_SELECTOR);
      const headerRect = header.getBoundingClientRect();
      const menuRect = menu?.getBoundingClientRect();
      maxShift = menuRect
        ? Math.round(menuRect.top - headerRect.top)
        : Math.max(0, header.offsetHeight - 40);

      const preferred = document.querySelector<HTMLElement>(SCROLLER_SELECTOR);
      const isScrollable = (element: HTMLElement): boolean =>
        element.scrollHeight > element.clientHeight + 20 &&
        getComputedStyle(element).overflowY === 'auto';

      scroller =
        preferred && isScrollable(preferred)
          ? preferred
          : (Array.from(document.querySelectorAll<HTMLElement>('body *')).find(isScrollable) ??
            null);
    }

    function applyShift(): void {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (!header || !scroller) return;
        const shift = Math.min(Math.max(scroller.scrollTop, 0), maxShift);
        header.style.transform = `translateY(-${shift}px)`;
      });
    }

    const onScroll = (): void => applyShift();
    const offDomChange = ctx.on('domChange', () => {
      findElements();
      applyShift();
    });

    window.addEventListener('scroll', onScroll, true);
    findElements();
    applyShift();

    return {
      destroy() {
        cancelAnimationFrame(frame);
        window.removeEventListener('scroll', onScroll, true);
        offDomChange();
        if (header) header.style.transform = '';
        style.remove();
      }
    };
  }
});
