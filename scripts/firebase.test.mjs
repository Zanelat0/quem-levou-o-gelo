import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { test } from 'node:test';

const host = process.env.GELO_TEST_ORIGIN || 'http://127.0.0.1:5000';
const firestore = process.env.GELO_TEST_FIRESTORE || 'http://127.0.0.1:8080';
const project = 'demo-quem-levou-o-gelo';
const random = (size = 16) => randomBytes(size).toString('hex');

test('10 visitantes disputam o último saldo; o total nunca passa da quantidade necessária', async () => {
  const eventId = random();
  const admin = random(32);
  const guest = random(32);
  const endpoint = `${host}/api/events`;
  const document = `${firestore}/v1/projects/${project}/databases/(default)/documents/events/${eventId}`;
  const post = (path, body, actor = guest, secret) => fetch(endpoint + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Gelo-Guest': actor, ...(secret && { 'X-Gelo-Admin': secret }) },
    body: JSON.stringify(body),
  });
  const created = await post('', { id: eventId, title: 'Corrida da festa', date: '2026-12-19', items: [
    { name: 'Gelo', unit: 'sacos', unitOne: 'saco', needed: 4 },
  ] }, guest, admin);
  assert.equal(created.status, 200, await created.text());
  const readItem = async () => {
    const read = await fetch(document + '/items');
    assert.equal(read.status, 200);
    return (await read.json()).documents[0];
  };
  const item = (await readItem()).name.split('/').at(-1);
  const route = `/${eventId}/items/${item}/add`;
  assert.equal((await post(route, { name: 'Primeira pessoa', quantity: 3, requestId: random() })).status, 200);
  const attempts = await Promise.all(Array.from({ length: 10 }, (_, i) =>
    post(route, { name: `Convidado ${i}`, quantity: 1, requestId: random() }, random(32))));
  const statuses = attempts.map((r) => r.status).sort();
  assert.deepEqual(statuses, [200, ...Array(9).fill(409)]);
  const losses = await Promise.all(attempts.filter((r) => r.status === 409).map((r) => r.json()));
  assert.ok(losses.every((entry) => entry.message.includes('Restam 0')));
  const final = (await readItem()).fields;
  assert.equal(final.promised.integerValue, final.needed.integerValue);
});
