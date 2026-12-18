// Ponte do Amigo Doce: recebe o aviso "fulano já viu" do site e repassa ao ntfy.sh.
// Necessária porque o ntfy.sh recusa publicações feitas direto por páginas de outros sites.
// Só aceita canais do Amigo Doce e mensagens pequenas, para não virar um relay aberto.
const ALLOWED = [/^https:\/\/eddcortinas\.com\.br$/, /^https:\/\/eddcortinas\.github\.io$/, /^http:\/\/localhost(:\d+)?$/];
const TOPIC = /^amigodoce-[a-z0-9]{10,40}$/;

export default {
  async fetch(req) {
    const origin = req.headers.get('Origin') || '';
    const cors = {
      'Access-Control-Allow-Origin': ALLOWED.some((r) => r.test(origin)) ? origin : 'https://eddcortinas.com.br',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      Vary: 'Origin',
    };
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    const topic = new URL(req.url).pathname.slice(1);
    if (req.method !== 'POST' || !TOPIC.test(topic) || !ALLOWED.some((r) => r.test(origin))) {
      return new Response('recusado', { status: 400, headers: cors });
    }
    const body = await req.text();
    if (body.length > 300) return new Response('grande demais', { status: 413, headers: cors });
    // o ntfy às vezes recusa a primeira tentativa: tenta até 4 vezes
    let status = 0;
    for (let i = 0; i < 4; i++) {
      try {
        const r = await fetch('https://ntfy.sh/' + topic, { method: 'POST', body });
        status = r.status;
        if (r.ok) return new Response(null, { status: 204, headers: cors });
      } catch (e) {
        status = -1;
      }
      await new Promise((ok) => setTimeout(ok, 300 * (i + 1)));
    }
    return new Response(null, { status: 502, headers: { ...cors, 'X-Ntfy-Status': String(status) } });
  },
};
