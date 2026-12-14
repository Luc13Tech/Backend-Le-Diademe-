import mongoose from 'mongoose';
import { createApp } from './app.js';
import { connectDB } from './config/db.js';
import { SERVER_KEYS, assertEnv, env } from './config/env.js';
import { bootstrapAdmin, bootstrapContent } from './services/bootstrap.js';

assertEnv(SERVER_KEYS);

async function main() {
  await connectDB();
  // Premier administrateur et contenu de départ (rien d'existant n'est écrasé).
  try {
    await bootstrapAdmin();
  } catch (err) {
    console.error('[admin] Création du premier administrateur impossible :', err.message);
  }
  try {
    await bootstrapContent();
  } catch (err) {
    console.error('[init] Contenu de départ impossible :', err.message);
  }
  const app = createApp();
  const server = app.listen(env.port, '0.0.0.0', () => {
    console.log(`[api] En écoute sur le port ${env.port} (${env.isProd ? 'production' : 'développement'})`);
    console.log(`[admin] Administration : ${env.admin.origin}/${env.isProd ? '••••' : env.admin.path}/ (lien secret ADMIN_PATH)`);
  });

  const shutdown = (signal) => {
    console.log(`[api] ${signal} reçu, arrêt en cours…`);
    server.close(async () => {
      await mongoose.connection.close();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10000).unref();
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

process.on('unhandledRejection', (err) => console.error('[api] unhandledRejection :', err));

main().catch((err) => {
  console.error('[api] Démarrage impossible :', err.message);
  process.exit(1);
});
