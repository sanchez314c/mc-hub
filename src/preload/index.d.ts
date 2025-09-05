import type { McHubApi } from './index';

declare global {
  interface Window {
    mchub: McHubApi;
  }
}

export {};
