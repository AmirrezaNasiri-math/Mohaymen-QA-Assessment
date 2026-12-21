import { createServer } from 'node:http';
import { once } from 'node:events';

const catalogue = [
  { id: 1, name: 'Blue Top', brand: 'Polo', price: 'Rs. 500',
    category: { usertype: { usertype: 'Women' }, category: 'Tops' } },
  { id: 2, name: 'Men Tshirt', brand: 'H&M', price: 'Rs. 400',
    category: { usertype: { usertype: 'Men' }, category: 'Tshirts' } },
];

export async function startFixture() {
  const server = createServer(async (req, res) => {
    let products;
    if (req.method === 'GET' && req.url === '/api/productsList') {
      products = catalogue;
    } else if (req.method === 'POST' && req.url === '/api/searchProduct'
        && req.headers['content-type']?.startsWith('application/x-www-form-urlencoded')) {
      let body = '';
      for await (const chunk of req) body += chunk;
      const term = new URLSearchParams(body).get('search_product');
      if (term === 'tshirt') products = catalogue.filter(p => p.name.toLowerCase().includes(term));
    }
    res.writeHead(products ? 200 : 400, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(products ? { responseCode: 200, products } : { responseCode: 400 }));
  });
  server.listen(9095, '127.0.0.1');
  await once(server, 'listening');
  return server;
}

if (import.meta.main) await startFixture();
