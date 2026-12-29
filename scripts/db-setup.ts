import { ensureSchema } from "../lib/schema";
ensureSchema().then(() => { console.log("✔ បានបង្កើតតារាងរួចរាល់"); process.exit(0); }).catch((e) => { console.error(e); process.exit(1); });
