import { APIRequestContext, APIResponse, expect } from '@playwright/test';
import { productsPayload } from '../schemas/product';

export class Products {
  constructor(private readonly request: APIRequestContext) {}

  async list() {
    return this.parse(await this.request.get('/api/productsList'));
  }

  async search(query: string) {
    return this.parse(await this.request.post('/api/searchProduct', {
      form: { search_product: query },
    }));
  }

  private async parse(response: APIResponse) {
    expect(response.status(), response.url()).toBe(200);
    const { products } = productsPayload.parse(await response.json());
    expect(new Set(products.map(p => p.id)).size, 'Unique product IDs').toBe(products.length);
    return products;
  }
}
