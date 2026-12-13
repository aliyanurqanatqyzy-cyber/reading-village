/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Address of the real friends API, e.g. https://reading-tracker-api.example.com/api. Without it, mocks are used. */
  readonly VITE_API_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
