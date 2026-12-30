import { TelemetryClient, createLocalStorageStorage } from './index';

/** 应用运行时共用的匿名埋点客户端。未配置接收端时不会产生网络请求。 */
export const telemetry = new TelemetryClient({
  storage: createLocalStorageStorage(),
  platform: typeof navigator === 'undefined' ? 'unknown' : navigator.platform || 'unknown',
  version: typeof __APP_VERSION__ === 'undefined' ? 'dev' : __APP_VERSION__,
});
