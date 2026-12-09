const { onRequest } = require('firebase-functions/v2/https');
const { initializeApp, cert } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');
const { getStorage } = require('firebase-admin/storage');
const { createHash, randomBytes, timingSafeEqual } = require('node:crypto');
const sharp = require('sharp');

const credentials = process.env.GELO_FIREBASE_SERVICE_ACCOUNT;
initializeApp(credentials ? { credential: cert(JSON.parse(credentials)) } : undefined);
const db = getFirestore();
const MAX_PHOTO = 3 * 1024 * 1024;
const MAX_ITEMS = 40;
const idPattern = /^[a-f0-9]{32}$/;
const tokenPattern = /^[a-f0-9]{64}$/;
const random = (size = 16) => randomBytes(size).toString('hex');
const hash = (value) => createHash('sha256').update(value).digest('hex');

function fail(status, message) { throw Object.assign(new Error(message), { status }); }
function field(value, max, label, optional = false) {
  if (optional && (value === undefined || value === '')) return '';
  if (typeof value !== 'string' || !value.trim() || value.trim().length > max) {
    fail(400, `Informe ${label} com até ${max} caracteres.`);
  }
  return value.trim();
}
function valid(value, pattern) { return typeof value === 'string' && pattern.test(value); }
function amount(value, zero = false) {
  if (!Number.isInteger(value) || value < (zero ? 0 : 1) || value > 9999) {
    fail(400, 'Informe uma quantidade inteira válida.');
  }
  return value;
}
function itemInput(data) {
  const unit = field(data.unit, 22, 'a unidade');
  return {
    name: field(data.name, 55, 'o nome do item'),
    unit,
    unitOne: field(data.unitOne, 22, 'a unidade no singular', true) ||
      ({ sacos: 'saco', garrafas: 'garrafa', unidades: 'unidade', latas: 'lata', caixas: 'caixa' }[unit.toLowerCase()] ?? unit),
    needed: amount(data.needed),
  };
}
function caps(req) {
  const guest = req.headers['x-gelo-guest'];
  if (!valid(guest, tokenPattern)) fail(400, 'Atualize a página para recuperar sua identificação.');
  return { guest: hash(guest), admin: req.headers['x-gelo-admin'] };
}
function assertAdmin(value, stored) {
  if (!valid(value, tokenPattern) || !stored ||
      !timingSafeEqual(Buffer.from(hash(value), 'hex'), Buffer.from(stored, 'hex'))) {
    fail(403, 'Este link de administração não é válido.');
  }
}
function refs(eventId, itemId, guest) {
  const event = db.doc(`events/${eventId}`);
  return {
    event,
    secret: event.collection('private').doc('admin'),
    item: itemId ? event.collection('items').doc(itemId) : null,
    pledge: itemId && guest ? event.collection('pledges').doc(`${itemId}_${guest}`) : null,
  };
}
function photoBucket() {
  const configured = process.env.GELO_STORAGE_BUCKET;
  if (configured) return getStorage().bucket(configured);
  return getStorage().bucket();
}

async function rate(req, guest, route) {
  const now = Date.now();
  const minute = Math.floor(now / 60000);
  const identity = route === 'create' ? (req.ip || guest) : guest;
  const limit = route === 'create' ? 8 : route === 'photo' ? 12 : 45;
  // Fixed shards have bounded growth per identity and use atomic increments.
  const slot = db.doc(`rateLimits/${hash(`${route}:${identity}:${minute % 5}`)}`);
  await db.runTransaction(async (tx) => {
    const existing = (await tx.get(slot)).data();
    const count = existing?.minute === minute ? existing.count : 0;
    if (count >= limit) fail(429, 'Muitas ações seguidas. Aguarde um minuto e tente de novo.');
    tx.set(slot, { minute, count: count + 1, expiresAt: new Date(now + 3600000) });
  });
}

async function createEvent(body, caps) {
  const id = field(body.id, 32, 'a identificação do evento');
  if (!valid(id, idPattern) || !valid(caps.admin, tokenPattern)) fail(400, 'Link do evento inválido.');
  const date = body.date;
  const parsed = typeof date === 'string' && /^\d{4}-\d\d-\d\d$/.test(date) ? new Date(date) : null;
  if (!parsed || Number.isNaN(+parsed) || parsed.toISOString().slice(0, 10) !== date) {
    fail(400, 'Informe uma data válida para a festa.');
  }
  if (!Array.isArray(body.items) || body.items.length < 1 || body.items.length > MAX_ITEMS) {
    fail(400, 'Adicione entre 1 e 40 itens.');
  }
  const details = {
    title: field(body.title, 70, 'o nome da festa'), date,
    location: field(body.location, 100, 'o local', true),
  };
  const items = body.items.map(itemInput);
  const normalized = new Set(items.map((item) => item.name.toLocaleLowerCase('pt-BR')));
  if (normalized.size !== items.length) fail(400, 'Cada item precisa de um nome diferente.');
  const { event, secret } = refs(id);
  await db.runTransaction(async (tx) => {
    const current = await tx.get(secret);
    if (current.exists) {
      assertAdmin(caps.admin, current.get('hash'));
      return;
    }
    tx.create(event, { ...details, createdAt: Date.now() });
    tx.create(secret, { hash: hash(caps.admin), itemCount: items.length });
    for (const item of items) {
      tx.create(event.collection('items').doc(random()), {
        ...item, promised: 0, delivered: 0, createdAt: Date.now(),
      });
    }
  });
  return { id };
}

async function manageItem(eventId, itemId, caps, method, body) {
  const { event, secret, item } = refs(eventId, itemId);
  const values = method === 'DELETE' ? null : itemInput(body);
  return db.runTransaction(async (tx) => {
    const metadata = (await tx.get(secret)).data();
    assertAdmin(caps.admin, metadata?.hash);
    if (values) {
      const items = await tx.get(event.collection('items'));
      if (items.docs.some((doc) => doc.id !== itemId &&
          doc.get('name').toLocaleLowerCase('pt-BR') === values.name.toLocaleLowerCase('pt-BR'))) {
        fail(409, 'Já existe um item com esse nome.');
      }
    }
    if (method === 'POST') {
      if (metadata.itemCount >= MAX_ITEMS) fail(409, 'Esta geladeira já tem 40 itens.');
      tx.create(event.collection('items').doc(random()), {
        ...values, promised: 0, delivered: 0, createdAt: Date.now(),
      });
      tx.update(secret, { itemCount: metadata.itemCount + 1 });
    } else {
      const current = (await tx.get(item)).data();
      if (!current) fail(404, 'Esse item saiu da lista.');
      if (method === 'DELETE') {
        if (current.promised) fail(409, 'Esse item tem reservas e não pode ser removido.');
        tx.delete(item);
        tx.update(secret, { itemCount: metadata.itemCount - 1 });
      } else {
        if (values.needed < current.promised) fail(409, `Já prometeram ${current.promised}. Informe essa quantidade ou mais.`);
        if (current.promised && (values.unit !== current.unit || values.unitOne !== current.unitOne)) {
          fail(409, 'A unidade de um item com reserva não pode ser alterada.');
        }
        tx.update(item, values);
      }
    }
    return { ok: true };
  });
}

async function reserve(eventId, itemId, caps, body, operation) {
  const { event, item, pledge } = refs(eventId, itemId, caps.guest);
  const quantity = amount(body.quantity, operation === 'reduce');
  const name = operation === 'add' ? field(body.name, 45, 'seu nome') : '';
  if (!valid(body.requestId, idPattern)) fail(400, 'Identificação da reserva inválida.');
  const receipt = event.collection('receipts').doc(hash(`${caps.guest}:${body.requestId}`));
  return db.runTransaction(async (tx) => {
    if ((await tx.get(receipt)).exists) return { ok: true };
    const current = (await tx.get(item)).data();
    const mine = (await tx.get(pledge)).data();
    if (!current) fail(404, 'Esse item saiu da lista.');
    const old = mine?.quantity ?? 0;
    const delivered = mine?.delivered ?? 0;
    const next = operation === 'add' ? old + quantity : quantity;
    if (operation === 'reduce' && (!mine || delivered > 0 || next > old)) {
      fail(409, 'Só dá para reduzir ou cancelar uma reserva que ainda não tem entrega.');
    }
    const left = current.needed - current.promised;
    if (next - old > left) fail(409, `Alguém acabou de pegar parte disso. Restam ${left}.`);
    tx.update(item, { promised: current.promised + next - old });
    if (next === 0) tx.delete(pledge);
    else tx.set(pledge, { itemId, owner: caps.guest, quantity: next, delivered, name: name || mine.name });
    tx.create(receipt, { expiresAt: new Date(Date.now() + 86400000) });
    return { ok: true };
  }, { maxAttempts: 10 });
}

async function deliver(eventId, itemId, caps, body) {
  const quantity = amount(body.quantity);
  if (!valid(body.requestId, idPattern)) fail(400, 'Identificação da entrega inválida.');
  const { event, item, pledge } = refs(eventId, itemId, caps.guest);
  const deliveryId = hash(`${caps.guest}:${body.requestId}`).slice(0, 32);
  const delivery = event.collection('deliveries').doc(deliveryId);
  if ((await delivery.get()).exists) return { id: deliveryId };
  const mine = (await pledge.get()).data();
  if (!mine || quantity > mine.quantity - mine.delivered) fail(409, 'A quantidade excede o que falta entregar.');
  const photo = body.photo;
  if (typeof photo !== 'string' || photo.length > Math.ceil(MAX_PHOTO / 3) * 4) {
    fail(400, 'A foto precisa ter até 3 MB após compressão.');
  }
  const input = Buffer.from(photo, 'base64');
  if (input.length > MAX_PHOTO || input[0] !== 0xff || input[1] !== 0xd8) {
    fail(400, 'Escolha uma foto válida para converter em JPEG.');
  }
  let jpeg;
  try {
    jpeg = await sharp(input, { limitInputPixels: 20_000_000 }).rotate()
      .resize(1600, 1600, { fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 82 }).toBuffer();
  } catch {
    fail(400, 'Não conseguimos ler esta foto. Escolha outra imagem.');
  }
  if (jpeg.length > MAX_PHOTO) fail(400, 'Escolha uma imagem menor.');
  await db.runTransaction(async (tx) => {
      const [current, reservation, saved] = await tx.getAll(item, pledge, delivery);
      if (saved.exists) return false;
      const data = reservation.data();
      if (!current.exists || !data || quantity > data.quantity - data.delivered) {
        fail(409, 'A reserva mudou. Confira quanto ainda falta entregar.');
      }
      const unit = current.get(quantity === 1 ? 'unitOne' : 'unit');
      const caption = `${data.name} trouxe ${quantity} ${unit} de ${current.get('name').toLocaleLowerCase('pt-BR')}`;
      tx.create(delivery, { itemId, quantity, caption, createdAt: Date.now() });
      const photoRef = event.collection('photos').doc(deliveryId);
      const chunkSize = 700 * 1024;
      const count = Math.ceil(jpeg.length / chunkSize);
      tx.create(photoRef, { count });
      for (let i = 0; i < count; i++) {
        tx.create(photoRef.collection('chunks').doc(String(i)), {
          bytes: jpeg.subarray(i * chunkSize, (i + 1) * chunkSize),
        });
      }
      tx.update(pledge, { delivered: data.delivered + quantity });
      tx.update(item, { delivered: current.get('delivered') + quantity, latest: { id: deliveryId, caption } });
  });
  return { id: deliveryId };
}

async function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  try {
    const url = new URL(req.url, 'http://localhost');
    const route = req.query?.route || url.searchParams.get('route') || url.pathname;
    const [events, eventId, kind, itemId, action, extra] = route.replace(/^\/api(?=\/)/, '').split('/').filter(Boolean);
    const method = req.method;
    if (events !== 'events' || extra) fail(404, 'Caminho não encontrado.');
    if (!eventId && method === 'POST') {
      const c = caps(req);
      await rate(req, c.guest, 'create');
      res.json(await createEvent(req.body || {}, c));
      return;
    }
    if (!valid(eventId, idPattern)) fail(404, 'Evento não encontrado.');
    if (kind === 'photo' && valid(itemId, idPattern) && method === 'GET' && !action) {
      const photo = (await refs(eventId).event.collection('photos').doc(itemId).get()).data();
      if (!photo) fail(404, 'Foto não encontrada.');
      const ref = refs(eventId).event.collection('photos').doc(itemId);
      const image = photo.path
        ? (await photoBucket().file(photo.path).download())[0]
        : Buffer.concat(await Promise.all(Array.from({ length: photo.count }, async (_, i) => {
          const chunk = await ref.collection('chunks').doc(String(i)).get();
          return chunk.get('bytes');
        })));
      res.setHeader('Content-Type', 'image/jpeg');
      res.end(image);
      return;
    }
    const c = caps(req);
    if (kind === 'mine' && method === 'GET' && !itemId) {
      const snap = await refs(eventId).event.collection('pledges').where('owner', '==', c.guest).get();
      res.json(snap.docs.map((doc) => {
        const { itemId, quantity, delivered, name } = doc.data();
        return { itemId, quantity, delivered, name };
      }));
      return;
    }
    if (kind === 'admin' && method === 'GET' && !itemId) {
      assertAdmin(c.admin, (await refs(eventId).secret.get()).get('hash'));
      res.json({ ok: true });
      return;
    }
    if (kind !== 'items' || (itemId && !valid(itemId, idPattern))) fail(404, 'Item não encontrado.');
    const isManage = (!itemId && method === 'POST') || (itemId && !action && ['PATCH', 'DELETE'].includes(method));
    if (!isManage && !(itemId && method === 'POST' && ['add','reduce','deliver'].includes(action))) {
      fail(404, 'Ação não encontrada.');
    }
    await rate(req, c.guest, action === 'deliver' ? 'photo' : 'write');
    const body = req.body || {};
    if (isManage) res.json(await manageItem(eventId, itemId, c, method, body));
    else if (action === 'deliver') res.json(await deliver(eventId, itemId, c, body));
    else res.json(await reserve(eventId, itemId, c, body, action));
  } catch (error) {
    if (!error.status) console.error(error.code || error.name);
    res.status(error.status || 500).json({ message: error.status ? error.message : 'Não deu para salvar agora. Tente de novo.' });
  }
}
exports.handler = handler;
exports.api = onRequest({ region: 'us-central1', maxInstances: 5, concurrency: 20, memory: '512MiB' }, handler);
