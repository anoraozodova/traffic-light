export const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
export const randInt = (min: number, max: number) => Math.floor(min + Math.random() * (max - min + 1));
