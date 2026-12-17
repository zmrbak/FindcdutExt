import type {
  Feature,
  FeatureContext,
  FeatureInstance,
  FeatureMeta,
  FeatureState,
  FindcdutExtApi
} from '../src/types';

declare global {
  interface Window {
    FindcdutExt?: FindcdutExtApi;
    __fcExtCleanup?: () => void;
  }
}

type Handler = (payload?: unknown) => void;

const events = new Map<string, Set<Handler>>();
const instances = new Map<string, FeatureInstance>();

const api: FindcdutExtApi = {
  features: [],

  register(feature: Feature): void {
    if (!feature?.id || typeof feature.init !== 'function') {
      console.warn('[FindCDUT] 无效的功能定义：', feature);
      return;
    }
    const index = api.features.findIndex((item) => item.id === feature.id);
    if (index >= 0) {
      api.features[index] = feature;
    } else {
      api.features.push(feature);
    }
  },

  on(name: string, handler: Handler): () => void {
    let handlers = events.get(name);
    if (!handlers) {
      handlers = new Set();
      events.set(name, handlers);
    }
    handlers.add(handler);
    return () => {
      handlers?.delete(handler);
    };
  },

  emit(name: string, payload?: unknown): void {
    events.get(name)?.forEach((handler) => {
      try {
        handler(payload);
      } catch (error) {
        console.error(`[FindCDUT] 事件 ${name} 处理失败：`, error);
      }
    });
  },

  initAll(featureStates: FeatureState, ctx: FeatureContext): void {
    api.destroyAll();
    api.features.forEach((feature) => {
      const saved = featureStates[feature.id];
      const enabled = typeof saved === 'boolean' ? saved : feature.enabledByDefault !== false;
      if (!enabled) return;
      try {
        const instance = feature.init(ctx);
        if (instance) instances.set(feature.id, instance);
      } catch (error) {
        console.error(`[FindCDUT] 功能 ${feature.id} 启动失败：`, error);
      }
    });
    api.emit('featuresChanged', api.list());
  },

  destroyAll(): void {
    instances.forEach((instance) => {
      try {
        instance.destroy?.();
      } catch (error) {
        console.error('[FindCDUT] 功能销毁失败：', error);
      }
    });
    instances.clear();
  },

  list(): FeatureMeta[] {
    return api.features.map(({ id, name, description, enabledByDefault }) => ({
      id,
      name: name || id,
      description: description || '',
      enabledByDefault: enabledByDefault !== false
    }));
  },

  activeIds(): string[] {
    return Array.from(instances.keys());
  }
};

window.FindcdutExt = api;

export default api;
