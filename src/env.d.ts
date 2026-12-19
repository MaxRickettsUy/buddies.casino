/** The release version from package.json, set at build time by vite.config.ts. */
declare const __APP_VERSION__: string;
/** Branch and short commit SHA on staging builds, or the SHA alone if the branch isn't known (null on production/local), set at build time by vite.config.ts. */
declare const __APP_COMMIT__: string | null;
