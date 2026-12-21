// Loaded only by the demo and tests. Keep the entire CLI on synthetic data.
process.env.DATAFORSEO_AUTH = Buffer.from('offline:example').toString('base64');

globalThis.fetch = async (url, init) => {
  if (process.env.FIXTURE_STATUS) {
    return Response.json({}, { status: Number(process.env.FIXTURE_STATUS) });
  }
  const endpoint = new URL(url).pathname;
  const [query] = JSON.parse(init.body);
  if (process.env.SHOW_REQUEST === '1') {
    process.stderr.write(JSON.stringify({ endpoint, query }) + '\n');
  }
  const items = [
    { type: 'paid', title: 'Sponsored result' },
    { type: 'organic', rank_group: 1, title: 'Print an arm', url: 'https://example.org/arm', description: 'Parts and assembly' },
    { type: 'organic', rank_group: 2, title: 'Choose a servo', url: 'https://example.org/servo', description: 'Torque and load' },
  ];
  const result = endpoint === '/v3/on_page/instant_pages'
    ? [{ items: [{ checks: { is_https: true, no_title: false, no_h1_tag: false } }] }]
    : [{ items }];
  return Response.json({
    status_code: 20000,
    status_message: 'Ok.',
    cost: 0,
    tasks: [{ status_code: 20000, status_message: 'Ok.', result }],
  });
};
