import { createApp } from './presentation/http/app.js';
import { readEnvironment } from './infrastructure/config/env.js';

const environment = readEnvironment();
const app = createApp();

app.listen(environment.port, environment.host, () => {
  console.log(`API listening at http://${environment.host}:${environment.port}`);
});
