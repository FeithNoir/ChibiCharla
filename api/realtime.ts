import { createChibiCharlaRuntime } from '../server';

const { server } = await createChibiCharlaRuntime({
  serveStatic: false,
  attachVite: false,
});

export default server;
