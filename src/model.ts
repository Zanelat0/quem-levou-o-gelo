export type ItemInput = { name: string; unit: string; unitOne: string; needed: number };
export type Item = ItemInput & { id: string; promised: number; delivered: number; createdAt: number; latest?: { id: string; caption: string } };
export type Delivery = { id: string; itemId: string; quantity: number; caption: string; createdAt: number };
export type EventInfo = { title: string; date: string; location: string };
export type Pledge = { itemId: string; name: string; quantity: number; delivered: number };
export const emptyItem = (): ItemInput => ({ name: '', unit: '', unitOne: '', needed: 1 });
export const id = (size = 16) => Array.from(crypto.getRandomValues(new Uint8Array(size)), (byte) => byte.toString(16).padStart(2, '0')).join('');
export const eventLink = (eventId: string) => `${location.origin}/f/${eventId}`;
export const adminLink = (eventId: string, token: string) => `${eventLink(eventId)}#admin=${token}`;
export const photoLink = (eventId: string, photoId: string) => `/api/events/${eventId}/photo/${photoId}`;
export const longDate = (date: string) => new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(date));
export const sampleEvent: EventInfo = { title: 'Festa no quintal', date: '2026-12-19', location: 'Casa da Júlia' };
export const sampleItems: Item[] = [
  { id: 'gelo', name: 'Gelo', unit: 'sacos', unitOne: 'saco', needed: 5, promised: 3, delivered: 2, createdAt: 1 },
  { id: 'refri', name: 'Refrigerante', unit: 'garrafas', unitOne: 'garrafa', needed: 6, promised: 2, delivered: 0, createdAt: 2 },
  { id: 'chips', name: 'Salgadinhos', unit: 'pacotes', unitOne: 'pacote', needed: 4, promised: 4, delivered: 0, createdAt: 3 },
];
