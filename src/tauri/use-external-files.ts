import { useEffect, useRef } from 'react';
import { isTauri } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { tauri, errorMessage } from './client';
import i18n from '../i18n';

export const markdownExtensions = ['md', 'markdown', 'mdown', 'mkd', 'mdx'];

export function useExternalFiles(open: (path: string) => Promise<void>) {
  const callback = useRef(open);
  useEffect(() => { callback.current = open; }, [open]);

  useEffect(() => {
    if (!isTauri()) return;
    let disposed = false;
    let queue = Promise.resolve();
    const report = (error: unknown) => window.alert(i18n.t('message.cannotOpen', { error: errorMessage(error) }));
    const drain = () => {
      queue = queue.then(async () => {
        if (disposed) return;
        for (const path of await tauri.takeOpenFiles()) await callback.current(path);
      }).catch(report);
    };
    // 先订阅再取走启动参数，消除界面初始化期间的事件空窗。
    const listener = listen('files:open', drain);
    void listener.then(drain, (error) => { report(error); drain(); });
    return () => {
      disposed = true;
      void listener.then((off) => off(), () => undefined);
    };
  }, []);
}
