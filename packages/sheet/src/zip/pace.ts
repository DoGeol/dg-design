const SLICE_MS = 8;

/** 읽기·쓰기 한 번에 하나를 만들고, 끝나면(실패해도) `close()`를 부른다. */
export interface Pace {
  /** 진행(0~1). 부르는 쪽이 고쳐 두면 다음 양보 때 알린다. */
  fraction: number;
  /** 앞 양보에서 8ms가 지났으면 양보한다. 긴 일의 사이마다 `await`한다. */
  tick(): Promise<void> | undefined;
  close(): void;
}

export function createPace(onProgress?: (fraction: number) => void): Pace {
  // setTimeout(0)은 겹쳐 부르면 4ms씩 늦고, scheduler.yield()는 Safari에 없고 타이머를 굶긴다.
  const { port1, port2 } = new MessageChannel();
  let last = performance.now();
  let reported = 0;
  let pending: Promise<void> | undefined;

  return {
    fraction: 0,
    tick() {
      if (pending || performance.now() - last < SLICE_MS) return pending;
      const fraction = Math.min(this.fraction, 1);
      if (fraction > reported) onProgress?.((reported = fraction));
      return (pending = new Promise((resolve) => {
        port1.onmessage = () => {
          last = performance.now();
          pending = undefined;
          resolve();
        };
        port2.postMessage(null);
      }));
    },
    // 닫지 않으면 Node 프로세스가 끝나지 않는다.
    close: () => port1.close(),
  };
}
