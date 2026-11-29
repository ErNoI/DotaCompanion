import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron';
import { IPC, type AppState, type DotaCompanionApi } from '../shared/ipc';

const api: DotaCompanionApi = {
  getState: () => ipcRenderer.invoke(IPC.getState),
  onStateChanged: (listener) => {
    const handler = (_event: IpcRendererEvent, state: AppState) =>
      listener(state);
    ipcRenderer.on(IPC.stateChanged, handler);
    return () => {
      ipcRenderer.removeListener(IPC.stateChanged, handler);
    };
  },
  installGsiAuto: () => ipcRenderer.invoke(IPC.installGsiAuto),
  installGsiManual: () => ipcRenderer.invoke(IPC.installGsiManual),
  minimizeWindow: () => ipcRenderer.send(IPC.windowMinimize),
  closeWindow: () => ipcRenderer.send(IPC.windowClose),
  setPreferences: (patch) => ipcRenderer.invoke(IPC.setPreferences, patch),
};

contextBridge.exposeInMainWorld('dotaCompanion', api);
