/**
 * Cầu nối "dữ liệu trên máy vừa đổi" → bộ đồng bộ.
 * Tách riêng để lớp repo không phải import cả phần mã hoá/mạng.
 */
type Listener = () => void;
let listener: Listener | null = null;

export function onLocalChange(fn: Listener) {
  listener = fn;
  return () => {
    if (listener === fn) listener = null;
  };
}

export function notifyLocalChange() {
  listener?.();
}
