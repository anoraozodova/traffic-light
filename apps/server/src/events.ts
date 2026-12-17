import { EventEmitter } from "node:events";
import type { WsMessage, WsPayloads, WsType } from "@status-light/shared";

/** Внутренняя шина событий. Всё, что публикуется здесь, уходит в WebSocket-хаб и в подписчиков (инциденты, healer). */
const emitter = new EventEmitter();
emitter.setMaxListeners(100);

export function publish<K extends WsType>(type: K, data: WsPayloads[K]): void {
  const msg = { type, data, at: Date.now() } as WsMessage;
  emitter.emit("msg", msg);
}

export function subscribe(fn: (msg: WsMessage) => void): () => void {
  emitter.on("msg", fn);
  return () => emitter.off("msg", fn);
}
