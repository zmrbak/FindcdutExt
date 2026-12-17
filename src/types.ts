export interface FeatureInstance {
  destroy?: () => void;
}

export interface FeatureContext {
  panel: {
    root: HTMLElement;
    list: HTMLElement;
    extras: HTMLElement;
  };
  waitForElement<T extends Element = Element>(selector: string, timeout?: number): Promise<T>;
  toast(message: string): void;
  on(name: string, handler: (payload?: unknown) => void): () => void;
  emit(name: string, payload?: unknown): void;
  log(...args: unknown[]): void;
}

export interface Feature {
  id: string;
  name?: string;
  description?: string;
  enabledByDefault?: boolean;
  init(ctx: FeatureContext): FeatureInstance | void;
}

export interface FeatureMeta {
  id: string;
  name: string;
  description: string;
  enabledByDefault: boolean;
}

export type FeatureState = Record<string, boolean>;

export interface FindcdutExtApi {
  features: Feature[];
  register(feature: Feature): void;
  on(name: string, handler: (payload?: unknown) => void): () => void;
  emit(name: string, payload?: unknown): void;
  initAll(featureStates: FeatureState, ctx: FeatureContext): void;
  destroyAll(): void;
  list(): FeatureMeta[];
  activeIds(): string[];
}

export interface PingResponse {
  ok: boolean;
  url: string;
  features: FeatureMeta[];
  active: string[];
}
