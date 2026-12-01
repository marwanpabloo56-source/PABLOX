import cashier from './worker.js';
import schema from './schema.sql';

let initialized = false;

export default {
  async fetch(request, env) {
    // D1 serializes CREATE TABLE IF NOT EXISTS even on concurrent cold starts.
    if (!initialized && env.DB && env.CASHIER_KEY && request.method !== 'OPTIONS') {
      await env.DB.prepare(schema.trim()).run();
      initialized = true;
    }
    return cashier.fetch(request, env);
  }
};
