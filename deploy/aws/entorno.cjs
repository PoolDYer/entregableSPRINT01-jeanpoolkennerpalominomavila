function urlPostgres(host) {
  const url = new URL(`postgresql://${host}:5432/sifitur`);
  url.username = encodeURIComponent(process.env.AWS_DB_USER);
  url.password = encodeURIComponent(process.env.AWS_DB_PASSWORD);
  url.searchParams.set('sslmode', 'verify-full');
  return url.href;
}

if (process.env.AWS_DB_HOST) {
  for (const variable of ['AWS_DB_USER', 'AWS_DB_PASSWORD']) {
    if (!process.env[variable]) throw new Error(`Falta ${variable}`);
  }
  process.env.DATABASE_URL = urlPostgres(process.env.AWS_DB_HOST);
  if (process.env.AWS_DB_READER_HOST) {
    process.env.DB_LECTURA_URL = urlPostgres(process.env.AWS_DB_READER_HOST);
  }
}

if (process.env.AWS_MQ_ENDPOINT) {
  if (!process.env.AWS_MQ_PASSWORD) throw new Error('Falta AWS_MQ_PASSWORD');
  const url = new URL(process.env.AWS_MQ_ENDPOINT);
  if (url.protocol !== 'amqps:') throw new Error('Amazon MQ debe usar AMQPS');
  url.username = 'sifitur';
  url.password = encodeURIComponent(process.env.AWS_MQ_PASSWORD);
  process.env.AMQP_URL = url.href;
}
