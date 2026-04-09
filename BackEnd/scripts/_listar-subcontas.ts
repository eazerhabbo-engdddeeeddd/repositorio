import 'dotenv/config';
import { env } from '../src/config/env.js';

async function main() {
  const baseUrl = env.ASAAS_ENVIRONMENT === 'production'
    ? 'https://www.asaas.com/api/v3'
    : 'https://sandbox.asaas.com/api/v3';

  const res = await fetch(`${baseUrl}/accounts`, {
    headers: { 'access_token': env.ASAAS_API_KEY! },
  });

  const data = await res.json() as any;
  console.log(`Status: ${res.status}`);
  console.log(JSON.stringify(data, null, 2));
}

main();
