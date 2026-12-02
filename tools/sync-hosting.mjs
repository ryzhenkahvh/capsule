// Keep the checked-in hosting/site deployment tree in sync with the latest build.
// Retain old content-hashed assets for clients with an already-open older page.
import { cp, access } from 'node:fs/promises';
await access('dist/index.html');
await cp('dist', 'hosting/site', { recursive:true, force:true });
console.log('Updated hosting/site from dist; retained previous hashed assets.');
