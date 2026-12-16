// A loopback-only sandbox. Never opens the deployment's database, even with DATABASE_PATH set.
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const server = new URL('../apps/server/dist/index.js', import.meta.url);
const web = fileURLToPath(new URL('../apps/web/dist/', import.meta.url));
if (!existsSync(server) || !existsSync(web + 'index.html')) {
  console.error('缺少构建产物。请先在项目根目录运行 pnpm build。');
  process.exit(1);
}

const { createApp } = await import(server.href);
const { fastify } = await createApp({
  dbPath: ':memory:',
  staticDir: web,
  policy: { mode: 'minutes', minutes: 45 },
});

try {
  const url = await fastify.listen({ port: 43620, host: '127.0.0.1' });
  console.log('凑一桌 · 本机体验 ' + url);
  console.log('可用不同浏览器或无痕窗口模拟桌友。关闭预览后，体验数据会清空。');
} catch (error) {
  await fastify.close();
  if (error.code !== 'EADDRINUSE') throw error;
  console.error('本机 43620 端口已被占用。请检查预览是否已经开启。');
  process.exitCode = 1;
}
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, async () => {
    await fastify.close();
    process.exit(0);
  });
}
