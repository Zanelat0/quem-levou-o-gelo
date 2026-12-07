import { initializeApp } from 'firebase/app';
import { collection, connectFirestoreEmulator, doc, getDocFromServer, getDocsFromServer, getFirestore, limit, onSnapshot, orderBy, query } from 'firebase/firestore';
import { id, type Delivery, type EventInfo, type Item } from './model';

const env = import.meta.env;
const emulator = env.VITE_FIREBASE_EMULATOR === 'true';
const projectId = emulator ? 'demo-quem-levou-o-gelo' : env.VITE_FIREBASE_PROJECT_ID;
export const configured = Boolean(projectId && (emulator || (env.VITE_FIREBASE_APP_ID && env.VITE_FIREBASE_API_KEY)));
export const writesAvailable = configured && env.VITE_FIREBASE_READONLY !== 'true';
const db = configured ? getFirestore(initializeApp({
  projectId,
  appId: emulator ? '1:123:web:demo' : env.VITE_FIREBASE_APP_ID,
  apiKey: emulator ? 'demo-key' : env.VITE_FIREBASE_API_KEY,
})) : null;
if (db && emulator) connectFirestoreEmulator(db, location.hostname, 8080);

export function guestId() {
  const existing = localStorage.getItem('gelo:guest');
  if (existing && /^[a-f0-9]{64}$/.test(existing)) return existing;
  const token = id(32);
  localStorage.setItem('gelo:guest', token);
  return token;
}

export function request<T>(path: string, method = 'GET', data?: unknown, admin?: string, progress?: (n: number) => void): Promise<T> {
  return new Promise((resolve, reject) => {
    if (method !== 'GET' && !navigator.onLine) {
      reject(new Error('Você está sem internet. Reconecte para continuar.'));
      return;
    }
    if (!writesAvailable) {
      reject(new Error('O ambiente Firebase desta versão ainda não foi configurado.'));
      return;
    }
    const xhr = new XMLHttpRequest();
    xhr.open(method, '/api/events' + path);
    xhr.timeout = 60000;
    xhr.setRequestHeader('X-Gelo-Guest', guestId());
    if (admin) xhr.setRequestHeader('X-Gelo-Admin', admin);
    if (data !== undefined) xhr.setRequestHeader('Content-Type', 'application/json');
    if (progress) xhr.upload.onprogress = (e) => { if (e.lengthComputable) progress(Math.round(100 * e.loaded / e.total)); };
    xhr.onload = () => {
      try {
        const result = JSON.parse(xhr.responseText);
        if (xhr.status >= 200 && xhr.status < 300) resolve(result as T);
        else reject(new Error(result.message || 'Não deu para completar a ação.'));
      } catch {
        reject(new Error('O servidor não respondeu como esperado. Tente de novo.'));
      }
    };
    xhr.onerror = xhr.ontimeout = () => reject(new Error('A conexão falhou. Tente de novo.'));
    xhr.send(data === undefined ? null : JSON.stringify(data));
  });
}

export function watch(eventId: string, handlers: {
  event: (data: EventInfo | null) => void;
  items: (data: Item[]) => void;
  deliveries: (data: Delivery[]) => void;
  sync: (warning: string) => void;
}) {
  if (!db) {
    handlers.sync('Esta versão ainda não está conectada ao Firebase.');
    handlers.event(null);
    return () => {};
  }
  const root = doc(db, 'events', eventId);
  const items = query(collection(root, 'items'), orderBy('createdAt'), limit(40));
  const deliveries = query(collection(root, 'deliveries'), orderBy('createdAt', 'desc'), limit(80));
  let timer: ReturnType<typeof setInterval> | undefined;
  let watchdog: ReturnType<typeof setTimeout> | undefined;
  let dispose: Array<() => void> = [];
  let stopped = false;
  const pack = <T>(docs: { id: string; data: () => unknown }[]) => docs.map((d) => ({ ...(d.data() as object), id: d.id }) as T);
  const poll = async () => {
    if (!navigator.onLine || stopped) return;
    try {
      const event = await getDocFromServer(root);
      if (stopped) return;
      handlers.event(event.exists() ? event.data() as EventInfo : null);
      if (!event.exists()) return;
      const [a, b] = await Promise.all([getDocsFromServer(items), getDocsFromServer(deliveries)]);
      if (stopped) return;
      handlers.items(pack<Item>(a.docs));
      handlers.deliveries(pack<Delivery>(b.docs));
      handlers.sync('Atualizando a cada 10 segundos.');
    } catch {
      if (!stopped) handlers.sync('Sem conexão com a geladeira. Tentando novamente.');
    }
  };
  const fallback = () => {
    if (stopped || timer) return;
    clearTimeout(watchdog);
    dispose.forEach((stop) => stop());
    dispose = [];
    handlers.sync('A conexão em tempo real caiu. Reconectando…');
    void poll();
    timer = setInterval(poll, 10000);
  };
  let connected = new Set<string>();
  const seen = (name: string, fromCache: boolean) => {
    if (!fromCache) connected.add(name);
    if (connected.size === 3) {
      clearTimeout(watchdog);
      handlers.sync('');
    }
  };
  const start = () => {
    if (stopped || dispose.length) return;
    clearInterval(timer);
    timer = undefined;
    connected = new Set();
    watchdog = setTimeout(fallback, 7000);
    dispose = [onSnapshot(root, { includeMetadataChanges: true }, (snap) => {
      if (snap.metadata.fromCache) return;
      handlers.event(snap.exists() ? snap.data() as EventInfo : null);
      seen('event', false);
      if (!snap.exists()) {
        clearTimeout(watchdog);
        return;
      }
      if (dispose.length === 1) {
        dispose.push(
          onSnapshot(items, { includeMetadataChanges: true }, (s) => {
            if (s.metadata.fromCache) return;
            handlers.items(pack<Item>(s.docs));
            seen('items', false);
          }, fallback),
          onSnapshot(deliveries, { includeMetadataChanges: true }, (s) => {
            if (s.metadata.fromCache) return;
            handlers.deliveries(pack<Delivery>(s.docs));
            seen('deliveries', false);
          }, fallback),
        );
      }
    }, fallback)];
  };
  start();
  window.addEventListener('online', start);
  return () => {
    stopped = true;
    clearInterval(timer);
    clearTimeout(watchdog);
    dispose.forEach((stop) => stop());
    window.removeEventListener('online', start);
  };
}
