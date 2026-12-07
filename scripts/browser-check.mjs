import { chromium, expect } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import { randomBytes } from 'node:crypto';
import assert from 'node:assert/strict';
import sharp from 'sharp';

const base = process.env.GELO_TEST_ORIGIN || 'http://127.0.0.1:5000';
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const organizer = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, permissions: ['clipboard-read', 'clipboard-write'] });
const visitor = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
await mkdir('docs/evidencias', { recursive: true });
const screen = (page, name) => page.screenshot({ path: `docs/evidencias/${name}.png`, fullPage: true });
const results = [];

try {
  const one = await organizer.newPage();
  const two = await visitor.newPage();
  const home = await browser.newPage({ viewport: { width: 1440, height: 1160 }, deviceScaleFactor: 1 });
  await home.goto(base);
  await home.evaluate(() => document.fonts.ready);
  await screen(home, 'inicio-desktop');
  await one.goto(base);
  await expect(one.getByRole('heading', { level: 1 })).toContainText('Quem levou');
  await one.evaluate(() => document.fonts.ready);
  await screen(one, 'inicio-mobile');
  await one.getByRole('button', { name: 'Montar a geladeira' }).click();
  await one.getByLabel('Nome da festa').fill('Festa no quintal');
  await one.getByLabel('Data', { exact: true }).fill('2026-12-19');
  await one.getByLabel('Local').fill('Casa da Júlia');
  await one.getByLabel('Item', { exact: true }).fill('Gelo');
  await one.getByLabel('Quantidade', { exact: true }).fill('5');
  await one.getByLabel('Unidade', { exact: true }).fill('sacos');
  await one.getByLabel('Unidade no singular').fill('saco');
  await screen(one, '01-montar-geladeira');
  await one.getByRole('button', { name: 'Criar geladeira' }).click();
  await expect(one.getByRole('heading', { name: 'Sua geladeira está pronta!' })).toBeVisible({ timeout: 20000 });
  const invite = await one.getByLabel('Link do convidado').inputValue();
  await one.getByRole('link', { name: 'Abrir como organizador' }).click();
  await two.goto(invite);
  await expect(two.getByRole('heading', { name: 'Gelo', exact: true })).toBeVisible({ timeout: 20000 });
  await expect(one.getByRole('button', { name: 'Editar Gelo' })).toBeVisible();
  await two.getByRole('button', { name: 'Eu levo' }).click();
  await two.getByLabel('Seu nome').fill('Júlia');
  await two.getByLabel('Quantidade', { exact: true }).fill('3');
  await screen(two, '02-assumir-item');
  await two.getByRole('button', { name: 'Confirmar reserva' }).click();
  await expect(two.getByText('Você prometeu 3')).toBeVisible({ timeout: 20000 });
  await expect(one.getByText('Faltam 2 sacos')).toBeVisible();
  await one.getByRole('button', { name: 'Editar Gelo' }).click();
  await one.getByLabel('Quantidade', { exact: true }).fill('2');
  await one.getByRole('button', { name: 'Salvar' }).click();
  await expect(one.getByRole('alert')).toContainText('Já prometeram 3');
  await screen(one, 'regra-quantidade-bloqueada');
  await one.getByRole('button', { name: 'Fechar' }).click();
  results.push('Criação, dois links, reserva, atualização em outro navegador e proteção de quantidade.');
  await two.getByRole('button', { name: 'Cheguei com isso' }).click();
  await two.getByLabel('Quanto você trouxe?').fill('2');
  const large = await sharp(randomBytes(2600 * 1300 * 3), { raw: { width: 2600, height: 1300, channels: 3 } })
    .png().toBuffer();
  assert.ok(large.length > 8 * 1024 * 1024);
  await two.getByLabel('Escolher foto da entrega').setInputFiles({ name: 'foto-teste-sintetica.png', mimeType: 'image/png', buffer: large });
  await expect(two.getByAltText('Prévia da foto de entrega')).toBeVisible({ timeout: 20000 });
  await screen(two, '03-confirmar-entrega');
  const [uploaded] = await Promise.all([
    two.waitForResponse((r) => r.url().endsWith('/deliver') && r.request().method() === 'POST'),
    two.getByRole('button', { name: 'Registrar entrega' }).click(),
  ]);
  assert.equal(uploaded.status(), 200, await uploaded.text());
  const { id } = await uploaded.json();
  await expect(one.getByText('Júlia trouxe 2 sacos de gelo').last()).toBeVisible({ timeout: 20000 });
  await expect(two.getByText('Você prometeu 3 · Entregou 2')).toBeVisible();
  await expect(two.getByRole('button', { name: 'Alterar reserva' })).toHaveCount(0);
  const photo = await one.request.get(invite.replace('/f/', '/api/events/') + '/photo/' + id);
  const jpeg = await photo.body();
  const metadata = await sharp(jpeg).metadata();
  assert.equal(photo.status(), 200);
  assert.equal(metadata.format, 'jpeg');
  assert.equal(Math.max(metadata.width, metadata.height), 1600);
  assert.ok(jpeg.length <= 5 * 1024 * 1024);
  results.push(`Foto sintética de ${large.length} bytes convertida em JPEG de ${jpeg.length} bytes com lado máximo de 1600 px. O mural atualizou em outro contexto sem recarga.`);
  await screen(one, 'mural-entrega-em-outro-navegador');
  const manifest = await (await one.request.get(base + '/manifest.webmanifest')).json();
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.start_url, '/');
  assert.deepEqual(manifest.icons.map((icon) => icon.sizes), ['192x192','512x512','512x512']);
  for (const icon of [...manifest.icons.map((icon) => icon.src), '/apple-touch-icon.png', '/sw.js']) {
    assert.equal((await one.request.get(base + icon)).status(), 200);
  }
  await one.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await visitor.setOffline(true);
  await expect(two.getByText('Sem internet.', { exact: false })).toBeVisible();
  await expect(two.getByRole('button', { name: 'Cheguei com isso' })).toBeDisabled();
  results.push('Manifesto, ícones, registro do service worker e escrita bloqueada offline.');
  await writeFile('docs/evidencias/resultado-local.txt', results.join('\n') + '\n');
  console.log(results.join('\n'));
} finally {
  await browser.close();
}

