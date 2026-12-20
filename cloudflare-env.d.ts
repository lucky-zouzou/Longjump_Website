declare namespace Cloudflare {
  interface Env {
    normalizeOemJpeg?: (encoded: string) => Promise<Uint8Array>;
    DB?: D1Database;
    SALES_ADMIN_EMAILS?: string;
  }
}
