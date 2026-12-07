import React, { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { ArrowDownRight, ArrowLeft, ArrowUpRight, CalendarDays, Camera, Check, Copy, IceCreamBowl, ImagePlus, Link2, MapPin, Pencil, Plus, Share2, Smartphone, Snowflake, Trash2, X } from 'lucide-react';
import { registerSW } from 'virtual:pwa-register';
import '@fontsource/bodoni-moda/latin-700.css';
import '@fontsource/kalam/latin-700.css';
import '@fontsource-variable/dm-sans';
import { request, watch, writesAvailable } from './api';
import { installation } from './install-content';
import { adminLink, emptyItem, eventLink, id, longDate, photoLink, sampleEvent, sampleItems, type Delivery, type EventInfo, type Item, type ItemInput, type Pledge } from './model';
import { encodePhoto, preparePhoto } from './photo';
import './style.css';

registerSW({ immediate: true });
const message = (error: unknown) => error instanceof Error ? error.message : 'Não deu para completar a ação.';
const urlId = location.pathname.match(/^\/f\/([a-f0-9]{32})\/?$/)?.[1] || '';
const demo = location.pathname === '/exemplo';
const desktop = !/android|iphone|ipod|ipad/i.test(navigator.userAgent) && !(navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const platform = /android/i.test(navigator.userAgent) ? 'android' : desktop ? 'desktop' : 'ios';

function Button({ children, className = '', ...props }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button className={`button ${className}`} {...props}>{children}</button>;
}
function Modal({ title, children, close }: { title: string; children: ReactNode; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
    const before = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = before; };
  }, []);
  return <dialog ref={ref} onCancel={(e) => { e.preventDefault(); close(); }} aria-labelledby="modal-heading">
    <div className="dialog-heading"><h2 id="modal-heading">{title}</h2><button className="icon-button" onClick={close} aria-label="Fechar"><X size={21} /></button></div>
    {children}
  </dialog>;
}

async function copyLink(url: string, share = false) {
  if (share && navigator.share) {
    try { await navigator.share({ title: 'Quem Levou o Gelo?', url }); return 'Link compartilhado.'; }
    catch (error) { if (error instanceof Error && error.name === 'AbortError') return ''; }
  }
  await navigator.clipboard.writeText(url);
  return 'Link copiado.';
}

function ItemFields({ value, set, locked = false }: { value: ItemInput; set: (value: ItemInput) => void; locked?: boolean }) {
  return <div className="item-fields">
    <label>Item<input required maxLength={55} value={value.name} onChange={(e) => set({ ...value, name: e.target.value })} placeholder="Ex.: Gelo" /></label>
    <label>Quantidade<input required type="number" inputMode="numeric" min={1} max={9999} value={value.needed || ''} onChange={(e) => set({ ...value, needed: Number(e.target.value) })} /></label>
    <label>Unidade<input required maxLength={22} disabled={locked} value={value.unit} onChange={(e) => set({ ...value, unit: e.target.value })} placeholder="Ex.: sacos" /></label>
    <label>Unidade no singular <span>(opcional)</span><input maxLength={22} disabled={locked} value={value.unitOne} onChange={(e) => set({ ...value, unitOne: e.target.value })} placeholder="Ex.: saco" /></label>
  </div>;
}

function Create({ close, offline }: { close: () => void; offline: boolean }) {
  const [info, setInfo] = useState<EventInfo>({ title: '', date: '', location: '' });
  const [items, setItems] = useState([{ key: id(), value: emptyItem() }]);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<{ event: string; admin: string }>();
  const [copied, setCopied] = useState('');
  const identity = useRef({ event: id(), admin: id(32) });
  async function submit(e: FormEvent) {
    e.preventDefault();
    setPending(true);
    setError('');
    try {
      const { event, admin } = identity.current;
      await request('', 'POST', { ...info, id: event, items: items.map(({ value }) => value) }, admin);
      setResult({ event, admin });
    } catch (error) { setError(message(error)); }
    finally { setPending(false); }
  }
  const copy = (value: string, share = false) => copyLink(value, share).then(setCopied).catch(() => setCopied('Selecione o link e copie manualmente.'));
  if (result) return <Modal title="Sua geladeira está pronta!" close={() => location.assign(eventLink(result.event))}>
    <p>Envie o convite para a turma e guarde o link secreto para editar a lista depois.</p>
    <label>Link do convidado<input readOnly value={eventLink(result.event)} onFocus={(e) => e.target.select()} /></label>
    <Button className="secondary" onClick={() => void copy(eventLink(result.event), true)}><Share2 size={17} /> Compartilhar convite</Button>
    <label>Link de administração<input readOnly value={adminLink(result.event, result.admin)} onFocus={(e) => e.target.select()} /></label>
    <p className="alert">Guarde este link agora. Qualquer pessoa com ele pode editar a lista e o app não consegue recuperá-lo.</p>
    <div className="actions"><Button className="secondary" onClick={() => void copy(adminLink(result.event, result.admin))}><Copy size={17} /> Copiar link secreto</Button><a className="button" href={adminLink(result.event, result.admin)}>Abrir como organizador <ArrowUpRight size={18} /></a></div>
    <p role="status">{copied}</p>
  </Modal>;
  return <Modal title="Montar a geladeira" close={() => { if (!pending) close(); }}>
    <form onSubmit={submit} className="stack">
      <label>Nome da festa<input required maxLength={70} placeholder="Ex.: Festa no quintal" value={info.title} onChange={(e) => setInfo({ ...info, title: e.target.value })} /></label>
      <div className="form-grid">
        <label>Data<input type="date" required value={info.date} onChange={(e) => setInfo({ ...info, date: e.target.value })} /></label>
        <label>Local <span>(opcional)</span><input placeholder="Ex.: Casa da Júlia" maxLength={100} value={info.location} onChange={(e) => setInfo({ ...info, location: e.target.value })} /></label>
      </div>
      <fieldset><legend>O que precisa levar?</legend>
        {items.map(({ key, value }) => <div className="form-item" key={key}>
          <ItemFields value={value} set={(next) => setItems((current) => current.map((entry) => entry.key === key ? { key, value: next } : entry))} />
          {items.length > 1 && <button type="button" className="text-button" onClick={() => setItems((current) => current.filter((entry) => entry.key !== key))}><Trash2 size={15} /> Remover item</button>}
        </div>)}
      </fieldset>
      {items.length < 40 && <button type="button" className="text-button" onClick={() => setItems((current) => [...current, { key: id(), value: emptyItem() }])}><Plus size={18} /> Adicionar item</button>}
      {error && <p className="alert error" role="alert">{error}</p>}
      <Button disabled={offline || pending || !writesAvailable}>{pending ? 'Montando…' : 'Criar geladeira'} <ArrowUpRight size={18} /></Button>
      {!writesAvailable && <p className="alert">Esta prévia permite explorar o exemplo e os formulários. As festas reais ficam disponíveis no ambiente de demonstração local.</p>}
    </form>
  </Modal>;
}

type Action = 'add' | 'reduce' | 'deliver' | 'manage';
function ItemAction({ item, action, mine, close, done, offline, admin }: { item?: Item; action: Action; mine?: Pledge; close: () => void; done: (text: string) => Promise<void>; offline: boolean; admin: string }) {
  const [quantity, setQuantity] = useState(action === 'reduce' ? mine?.quantity || 0 : 1);
  const [name, setName] = useState(localStorage.getItem('gelo:name') || '');
  const [value, setValue] = useState<ItemInput>(item || emptyItem());
  const [pending, setPending] = useState(false);
  const [preparing, setPreparing] = useState(false);
  const [photo, setPhoto] = useState<Blob>();
  const [photoName, setPhotoName] = useState('');
  const [preview, setPreview] = useState('');
  const [progress, setProgress] = useState(-1);
  const [error, setError] = useState('');
  const requestId = useRef(id());
  const max = action === 'deliver' ? (mine?.quantity || 0) - (mine?.delivered || 0) :
    action === 'reduce' ? mine?.quantity || 0 : (item?.needed || 0) - (item?.promised || 0);
  useEffect(() => {
    if (!photo) { setPreview(''); return; }
    const url = URL.createObjectURL(photo);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);
  const heading = action === 'manage' ? (item ? 'Editar item' : 'Adicionar item') :
    action === 'add' ? 'Eu levo!' : action === 'reduce' ? 'Alterar minha reserva' : 'Cheguei com isso';
  async function choose(file?: File) {
    setPhoto(undefined);
    setPhotoName('');
    setError('');
    if (!file) return;
    setPreparing(true);
    try { setPhoto(await preparePhoto(file)); setPhotoName(file.name); requestId.current = id(); }
    catch (e) { setError(message(e)); }
    finally { setPreparing(false); }
  }
  async function submit(remove = false) {
    setError('');
    setPending(true);
    try {
      const path = `/${urlId}/items${item ? '/' + item.id : ''}`;
      if (action === 'manage') {
        await request(path, remove ? 'DELETE' : item ? 'PATCH' : 'POST', remove ? undefined : value, admin);
      } else {
        const payload = { quantity, name, requestId: requestId.current, photo: photo ? await encodePhoto(photo) : undefined };
        if (action === 'deliver') setProgress(0);
        await request(`${path}/${action}`, 'POST', payload, undefined, action === 'deliver' ? setProgress : undefined);
        if (action === 'add') localStorage.setItem('gelo:name', name.trim());
      }
      await done(remove ? 'Item removido.' : action === 'deliver' ? 'Entrega registrada!' : action === 'manage' ? 'Lista atualizada.' : quantity === 0 ? 'Reserva cancelada.' : 'Reserva salva!');
    } catch (error) { setError(message(error)); setProgress(-1); }
    finally { setPending(false); }
  }
  return <Modal title={heading} close={() => { if (!pending) close(); }}>
    {item && action !== 'manage' && <p><strong>{item.name}</strong> · {action === 'add' ? `Faltam prometer ${max} ${max === 1 ? item.unitOne : item.unit}.` : `Você prometeu ${mine?.quantity || 0} ${item.unit}.`}</p>}
    <form className="stack" onSubmit={(e) => { e.preventDefault(); void submit(); }}>
      {action === 'manage' ? <ItemFields locked={!!item?.promised} value={value} set={setValue} /> :
        <>
          {action === 'add' && <label>Seu nome<input required value={name} maxLength={45} placeholder="Como a turma te chama?" autoComplete="given-name" onChange={(e) => { setName(e.target.value); requestId.current = id(); }} /></label>}
          <label>{action === 'deliver' ? 'Quanto você trouxe?' : 'Quantidade'}<input required type="number" inputMode="numeric" min={action === 'reduce' ? 0 : 1} max={max} value={quantity} onChange={(e) => { setQuantity(Number(e.target.value)); requestId.current = id(); }} />{action === 'reduce' && <small>Use 0 para cancelar.</small>}</label>
        </>}
      {action === 'deliver' && <>
        <label className="file-label"><ImagePlus size={23} /> {preparing ? 'Preparando foto…' : photoName || 'Tirar foto ou abrir galeria'}<input aria-label="Escolher foto da entrega" type="file" accept="image/*,.heic,.heif" disabled={pending || preparing} onChange={(e) => void choose(e.target.files?.[0])} /></label>
        {preview && <img className="photo-preview" src={preview} alt="Prévia da foto de entrega" />}
        <p className="small">As fotos ficam visíveis para quem tiver o link do evento.</p>
        {progress >= 0 && <div role="status"><progress max={100} value={progress} /> {progress < 100 ? `${progress}%` : 'Salvando entrega…'}</div>}
      </>}
      {error && <p className="alert error" role="alert">{error}</p>}
      <div className="actions">
        <Button disabled={offline || pending || preparing || (action === 'deliver' && !photo) || (action === 'add' && max === 0)}>{pending ? 'Salvando…' : action === 'deliver' ? 'Registrar entrega' : action === 'add' ? 'Confirmar reserva' : 'Salvar'} <Check size={18} /></Button>
        {action === 'manage' && item && <Button type="button" className="secondary" disabled={offline || pending || item.promised > 0} onClick={() => { if (window.confirm(`Remover ${item.name} da geladeira?`)) void submit(true); }}><Trash2 size={17} /> Remover</Button>}
      </div>
    </form>
  </Modal>;
}

function ItemCard({ item, index, mine, admin, offline, action, sample = false }: {
  item: Item; index: number; mine?: Pledge; admin?: boolean; offline?: boolean; action?: (type: Action, item: Item) => void; sample?: boolean;
}) {
  const missing = item.needed - item.promised;
  return <article className={`note note-${index % 3}`}>
    <span className="magnet" aria-hidden="true" />
    <div className="note-top"><h3>{item.name}</h3>{admin && <button className="icon-button" aria-label={`Editar ${item.name}`} disabled={offline} onClick={() => action?.('manage', item)}><Pencil size={18} /></button>}</div>
    <div className="note-meta">{missing ? `Faltam ${missing} ${missing === 1 ? item.unitOne : item.unit}` : <><Check size={15} /> Reservas completas</>}</div>
    <div className="meter" role="meter" aria-label="Quantidade prometida" aria-valuemin={0} aria-valuemax={item.needed} aria-valuenow={item.promised}>
      <span className="meter-promised" style={{ width: `${100 * item.promised / item.needed}%` }} />
      <span className="meter-delivered" style={{ width: `${100 * item.delivered / item.needed}%` }} />
    </div>
    <dl className="reaction"><div><dt>Necessário</dt><dd>{item.needed}</dd></div><div><dt>Prometido</dt><dd>{item.promised}</dd></div><div><dt>Já chegou</dt><dd>{item.delivered}</dd></div></dl>
    {item.latest && <figure className="polaroid miniature"><img src={photoLink(urlId, item.latest.id)} alt={item.latest.caption} loading="lazy" /><figcaption>{item.latest.caption}</figcaption></figure>}
    {mine && <p className="own-pledge">Você prometeu {mine.quantity} · Entregou {mine.delivered}</p>}
    {!sample && <div className="note-actions">
      {missing > 0 && <Button className="ink-button" disabled={offline} onClick={() => action?.('add', item)}><Plus size={17} /> Eu levo</Button>}
      {mine && mine.quantity > mine.delivered && <Button className="secondary" disabled={offline} onClick={() => action?.('deliver', item)}><Camera size={17} /> Cheguei com isso</Button>}
      {mine && !mine.delivered && <button className="text-button" disabled={offline} onClick={() => action?.('reduce', item)}>Alterar reserva</button>}
    </div>}
  </article>;
}

function Fridge({ items, render }: { items: Item[]; render: (item: Item, i: number) => ReactNode }) {
  return <div className="fridge"><div className="fridge-label"><Snowflake size={15} /> Quem leva o quê</div>
    <div className="notes">{items.length ? items.map(render) : <p className="empty">A geladeira está vazia. Os itens aparecem aqui quando o organizador adiciona algum.</p>}</div>
  </div>;
}

function Home({ create }: { create: () => void }) {
  return <>
    <section className="hero">
      <div className="wrap hero-grid">
        <div className="hero-copy">
          <h1>Quem levou<br />o gelo<span>?</span></h1>
          <p>Uma geladeira coletiva para combinar quem leva o quê. Monte a lista, mande o link e deixe a turma escolher.</p>
          <div className="actions"><Button onClick={create}>Montar a geladeira <ArrowUpRight size={21} /></Button><a className="example-link" href="/exemplo">Ver exemplo <ArrowDownRight size={17} /></a></div>
        </div>
        <div className="collage" aria-hidden="true">
          <div className="press-paper" /><div className="ink-paper" />
          <span className="asterisk asterisk-one">✷</span><span className="asterisk asterisk-two">✦</span>
          <div className="camera-cutout"><img src="/camera-recorte.webp" alt="" width="420" height="495" /></div>
          <div className="ice-sticker"><Snowflake size={71} strokeWidth={2.2} /></div>
          <div className="scribble">Já chegou!</div>
          <span className="cut-cross">✕</span>
        </div>
      </div>
    </section>
    <section className="wrap board-section" aria-label="Exemplo de geladeira">
      <div className="section-heading"><div><h2>Na porta da geladeira</h2><p>O que falta, o que prometeram e o que já chegou.</p></div><a className="text-button" href="/exemplo">Abrir exemplo <ArrowUpRight size={18} /></a></div>
      <Fridge items={sampleItems} render={(item, i) => <ItemCard key={item.id} item={item} index={i} sample />} />
    </section>
  </>;
}

function Board({ offline }: { offline: boolean }) {
  const [event, setEvent] = useState<EventInfo | null | undefined>(demo ? sampleEvent : undefined);
  const [items, setItems] = useState<Item[]>(demo ? sampleItems : []);
  const [deliveries, setDeliveries] = useState<Delivery[]>([]);
  const [mine, setMine] = useState<Pledge[]>([]);
  const [sync, setSync] = useState('');
  const [notice, setNotice] = useState('');
  const [admin, setAdmin] = useState('');
  const [action, setAction] = useState<{ type: Action; item?: Item }>();
  const token = useRef(new URLSearchParams(location.hash.slice(1)).get('admin') || '');
  const refreshMine = async () => {
    try { setMine(await request<Pledge[]>(`/${urlId}/mine`)); }
    catch (error) { if (navigator.onLine) setNotice(message(error)); }
  };
  useEffect(() => {
    if (demo || !urlId) return;
    if (token.current && navigator.onLine) {
      request(`/${urlId}/admin`, 'GET', undefined, token.current)
        .then(() => setAdmin(token.current)).catch((error) => setNotice(message(error)));
    }
    return watch(urlId, { event: setEvent, items: setItems, deliveries: setDeliveries, sync: setSync });
  }, []);
  useEffect(() => {
    if (event && !demo && !offline) void refreshMine();
  }, [event?.title, items, offline]);
  if (event === undefined) return <main className="wrap board-section"><p className="alert" role="status">{sync || 'Abrindo a geladeira…'}</p></main>;
  if (!event) return <main className="wrap board-section"><h1 className="page-title">Geladeira indisponível</h1><p>{sync || 'Confira o link com quem organizou a festa.'}</p><a className="text-button" href="/"><ArrowLeft size={18} /> Voltar ao início</a></main>;
  const set = (type: Action, item?: Item) => setAction({ type, item });
  return <main>
    <section className="event-banner"><div className="wrap event-content">
      <div><a className="back" href="/"><ArrowLeft size={16} /> Início</a><h1>{event.title}</h1>
        <div className="event-meta"><span><CalendarDays size={17} /> {longDate(event.date)}</span>{event.location && <span><MapPin size={17} />{event.location}</span>}</div>
      </div>
      {!demo && <Button onClick={() => void copyLink(eventLink(urlId), true).then(setNotice).catch(() => setNotice('Copie o link de convidado pela barra de endereço, sem o fragmento de administração.'))}><Share2 size={18} /> Compartilhar convite</Button>}
    </div></section>
    <section className="wrap board-section">
      {demo && <p className="alert">Este é um exemplo. Monte sua geladeira na página inicial para convidar a turma.</p>}
      {sync && <p className="alert" role="status">{sync}</p>}
      {notice && <p className="alert" role="status">{notice}</p>}
      <div className="section-heading"><div><h2>A geladeira</h2><p>Escolha um item ou confira o que já chegou.</p></div>{admin && <Button className="ink-button" disabled={offline} onClick={() => set('manage')}><Plus size={18} /> Adicionar item</Button>}</div>
      <Fridge items={items} render={(item, i) => <ItemCard key={item.id} item={item} index={i} mine={mine.find((p) => p.itemId === item.id)} admin={Boolean(admin)} offline={offline} action={set} sample={demo || !writesAvailable} />} />
      <div className="section-heading gallery-heading"><div><h2>Mural de entregas</h2><p>As fotos ficam visíveis para quem tiver o link do evento.</p></div><Camera size={24} /></div>
      {deliveries.length ? <div className="gallery">{deliveries.map((d) => <figure key={d.id} className="polaroid"><img src={photoLink(urlId, d.id)} alt={d.caption} loading="lazy" /><figcaption>{d.caption}</figcaption></figure>)}</div> :
        <div className="empty"><Camera size={24} /><p>A primeira foto aparece aqui quando alguém confirmar uma entrega.</p></div>}
    </section>
    {action && <ItemAction item={items.find((i) => i.id === action.item?.id) || action.item} action={action.type} mine={mine.find((p) => p.itemId === action.item?.id)} close={() => setAction(undefined)} done={async (text) => { await refreshMine(); setNotice(text); setAction(undefined); }} offline={offline} admin={admin} />}
  </main>;
}

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
function InstallGuide({ prompt, run }: { prompt?: InstallEvent; run: () => void }) {
  const [device, setDevice] = useState<'ios' | 'android'>(platform === 'ios' ? 'ios' : 'android');
  return <div className="stack">
    <div className="actions" role="group" aria-label="Escolher aparelho">
      <Button type="button" className={device === 'ios' ? 'ink-button' : 'secondary'} aria-pressed={device === 'ios'} onClick={() => setDevice('ios')}>iPhone</Button>
      <Button type="button" className={device === 'android' ? 'ink-button' : 'secondary'} aria-pressed={device === 'android'} onClick={() => setDevice('android')}>Android</Button>
    </div>
    <ol className="steps">{installation[device].map((step) => <li key={step}>{step}</li>)}</ol>
    {device === 'android' && prompt && platform !== 'ios' && <Button onClick={run}>Instalar app <Smartphone size={18} /></Button>}
  </div>;
}

function App() {
  const [create, setCreate] = useState(false);
  const [install, setInstall] = useState(false);
  const [prompt, setPrompt] = useState<InstallEvent>();
  const [standalone, setStandalone] = useState(matchMedia('(display-mode: standalone)').matches || Boolean((navigator as Navigator & { standalone?: boolean }).standalone));
  const [offline, setOffline] = useState(!navigator.onLine);
  const [lastEvent, setLastEvent] = useState(localStorage.getItem('gelo:last') || '');
  useEffect(() => {
    if (urlId) { localStorage.setItem('gelo:last', urlId); setLastEvent(urlId); }
    const online = () => setOffline(!navigator.onLine);
    const offer = (e: Event) => { e.preventDefault(); setPrompt(e as InstallEvent); };
    const installed = () => { setPrompt(undefined); setStandalone(true); setInstall(false); };
    window.addEventListener('online', online);
    window.addEventListener('offline', online);
    window.addEventListener('beforeinstallprompt', offer);
    window.addEventListener('appinstalled', installed);
    return () => {
      window.removeEventListener('online', online);
      window.removeEventListener('offline', online);
      window.removeEventListener('beforeinstallprompt', offer);
      window.removeEventListener('appinstalled', installed);
    };
  }, []);
  const runInstall = () => {
    if (!prompt) return;
    const offer = prompt;
    setPrompt(undefined);
    void offer.prompt().then(() => offer.userChoice).then(({ outcome }) => { if (outcome === 'accepted') setInstall(false); }).catch(() => {});
  };
  return <>
    <header className="site-header"><div className="wrap header-inner">
      <a href="/" className="brand"><Snowflake size={24} strokeWidth={2.5} /> <span>Quem Levou o Gelo?</span></a>
      <nav aria-label="Navegação principal">{!standalone && <button className="install-button" onClick={() => setInstall(true)}><Smartphone size={17} /> <span>Instalar no celular</span></button>}</nav>
    </div></header>
    {offline && <p className="offline" role="status">Sem internet. Reconecte para atualizar a geladeira e enviar alterações.</p>}
    {urlId || demo ? <Board offline={offline} /> : location.pathname === '/' ?
      <main>{standalone && /^[a-f0-9]{32}$/.test(lastEvent) && <a className="recent" href={eventLink(lastEvent)}>Reabrir minha última geladeira <ArrowUpRight size={17} /></a>}<Home create={() => setCreate(true)} /></main> :
      location.pathname.replace(/\/$/, '') === '/instalar' ?
        <main className="wrap board-section install-page"><a className="text-button" href="/"><ArrowLeft size={17} /> Voltar ao início</a><h1 className="page-title">Instalar no celular</h1><InstallGuide prompt={standalone ? undefined : prompt} run={runInstall} /></main> :
      <main className="wrap board-section"><h1 className="page-title">Link não encontrado</h1><a className="text-button" href="/"><ArrowLeft size={17} /> Voltar ao início</a></main>}
    <footer className="wrap site-footer"><span><IceCreamBowl size={16} /> Quem Levou o Gelo?</span><span>Convide a turma pelo link. Sem cadastro.</span></footer>
    {create && <Create close={() => setCreate(false)} offline={offline} />}
    {install && <Modal title="Instalar no celular" close={() => setInstall(false)}>
      <InstallGuide prompt={prompt} run={runInstall} />
      <a className="text-button" href="/instalar">Abrir página de instalação <ArrowUpRight size={16} /></a>
    </Modal>}
  </>;
}

createRoot(document.getElementById('root')!).render(<App />);
