/// <reference types="vite/client" />

declare module '*.vue' {
  import type { DefineComponent } from 'vue';
  const component: DefineComponent<Record<string, unknown>, Record<string, unknown>, unknown>;
  export default component;
}

declare module '*.css' {
  const content: string;
  export default content;
}

/** Feuilles de style de la charte commune (exports du paquet sans extension .css). */
declare module '@ksa-syndic/charte/css';
