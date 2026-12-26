/** The file a build saves a picture of the database in, or "" for an address that isn't one. Used by vite.config.ts too, so keep browser code out of here. */
export const fileOf = (src: string) => { const m = /^\/api\/pic\/([a-z0-9-]+)(?:\?v=(\d+))?$/.exec(src); return m ? `pics/${m[1]}-${m[2] ?? 0}.jpg` : ""; };
