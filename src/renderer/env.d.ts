import type { DotaCompanionApi } from '../shared/ipc';

declare global {
  interface Window {
    dotaCompanion: DotaCompanionApi;
  }
}
