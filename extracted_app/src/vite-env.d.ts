// Removed reference to missing type definition: /// <reference types="vite/client" />

declare module '*.svg' {
  const content: string;
  export default content;
}

declare module '*.png' {
  const content: string;
  export default content;
}

declare module '*.jpg' {
  const content: string;
  export default content;
}

declare module '*.jpeg' {
  const content: string;
  export default content;
}

declare module '*.gif' {
  const content: string;
  export default content;
}

declare module '*.webp' {
  const content: string;
  export default content;
}

declare module '*.ico' {
  const content: string;
  export default content;
}

declare module '*.bmp' {
  const content: string;
  export default content;
}

declare module '*.avif' {
  const content: string;
  export default content;
}

declare module 'bs58';

interface ImportMetaEnv {
  readonly VITE_API_URL: string;
  readonly VITE_USE_MOCK: string;
  readonly VITE_STRIPE_PK: string;
  readonly VITE_PAYSTACK_PK: string;
  readonly VITE_OPAY_PK: string;
  readonly VITE_MYFATOORAH_TOKEN: string;
  readonly VITE_SOLANA_TREASURY_PK: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}