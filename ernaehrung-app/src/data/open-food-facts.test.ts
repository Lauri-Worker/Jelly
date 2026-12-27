import { LookupError, fetchProduct, parseProduct, searchProducts } from './open-food-facts';

// Erfundene Produkte im Format der Schnittstelle.
const oats = {
  code: '4006381333931', product_name: 'Oats', product_name_de: 'Haferflocken', brands: 'Beispielhof, Andere',
  quantity: '500 g', serving_quantity: '40',
  nutriments: { 'energy-kcal_100g': 372, carbohydrates_100g: '58.70', proteins_100g: 13.55, fat_100g: 7 },
};

describe('Produkt lesen', () => {
  test('vollständig', () => {
    expect(parseProduct(oats)!.food).toEqual({
      id: 'off:4006381333931', barcode: '4006381333931', name: 'Haferflocken', brand: 'Beispielhof', unit: 'g',
      per100: { kcal: 372, carbs: 58.7, protein: 13.6, fat: 7 }, portions: [{ label: 'serving', amount: 40 }],
    });
  });
  test('Getränke in Milliliter, Energie notfalls aus Kilojoule', () => {
    const { food } = parseProduct({ ...oats, quantity: '1,5 l', serving_quantity: undefined, nutriments: { energy_100g: 180 } })!;
    expect(food).toMatchObject({ unit: 'ml', per100: { kcal: 43 }, portions: [] });
    expect(food!.per100).toEqual({ kcal: 43 });
  });
  test('ohne Kalorien oder mit unmöglichen Werten bleibt nur der Name', () => {
    expect(parseProduct({ ...oats, nutriments: {} })).toEqual({ name: 'Haferflocken' });
    expect(parseProduct({ ...oats, nutriments: { 'energy-kcal_100g': 1556 } })).toEqual({ name: 'Haferflocken' });
  });
  test('zu wenig Kalorien für das angegebene Fett', () => {
    const values = { 'energy-kcal_100g': 81, carbohydrates_100g: 6.1, proteins_100g: 7.3, fat_100g: 12 };
    expect(parseProduct({ ...oats, nutriments: values })).toEqual({ name: 'Haferflocken' });
    // Erythrit: 100 g Kohlenhydrate, keine Kalorien. Das stimmt.
    expect(parseProduct({ ...oats, nutriments: { 'energy-kcal_100g': 0, carbohydrates_100g: 100 } })!.food).toBeDefined();
  });
  test('Unsinn', () => {
    expect(parseProduct(null)).toBeUndefined();
    expect(parseProduct({ ...oats, code: '123' })).toBeUndefined();
  });
});

describe('Abruf', () => {
  const original = globalThis.fetch;
  afterEach(() => { globalThis.fetch = original; });
  const reply = (status: number, body: unknown) => {
    const mock = jest.fn().mockResolvedValue({ status, ok: status < 400, json: async () => body });
    globalThis.fetch = mock as unknown as typeof fetch;
    return mock;
  };

  test('Suche lässt Unvollständiges und Doppeltes weg', async () => {
    const mock = reply(200, { products: [oats, oats, { ...oats, code: '96385074', nutriments: {} }, 7] });
    expect((await searchProducts('hafer & milch')).map((f) => f.name)).toEqual(['Haferflocken']);
    expect(mock.mock.calls[0][0]).toContain('search_terms=hafer+%26+milch');
  });
  test('passende Namen zuerst, erst Deutschland, dann überall', async () => {
    const other = { ...oats, code: '96385074', product_name_de: 'Müsliriegel' };
    const mock = reply(200, { products: [other, oats] });
    expect((await searchProducts('hafer')).map((f) => f.name)).toEqual(['Haferflocken', 'Müsliriegel']);
    expect(mock).toHaveBeenCalledTimes(1);
    expect(mock.mock.calls[0][0]).toContain('tag_0=germany');
    const empty = reply(200, { products: [] });
    expect(await searchProducts('hafer')).toEqual([]);
    expect(empty).toHaveBeenCalledTimes(2);
    expect(empty.mock.calls[1][0]).not.toContain('germany');
  });
  test('kurze Ablehnung wird einmal wiederholt, ein Limit nicht', async () => {
    jest.useFakeTimers();
    try {
      const mock = jest.fn()
        .mockResolvedValueOnce({ status: 503, ok: false, json: async () => ({}) })
        .mockResolvedValueOnce({ status: 200, ok: true, json: async () => ({ products: [oats] }) });
      globalThis.fetch = mock as unknown as typeof fetch;
      const result = searchProducts('hafer');
      await jest.advanceTimersByTimeAsync(3000);
      expect(await result).toHaveLength(1);
    } finally {
      jest.useRealTimers();
    }
    const limited = reply(429, {});
    await expect(searchProducts('hafer')).rejects.toMatchObject({ problem: 'busy' });
    expect(limited).toHaveBeenCalledTimes(1);
  });
  test('unbekanntes Produkt', async () => {
    reply(404, { status: 0 });
    expect(await fetchProduct('4006381333931')).toBeUndefined();
    reply(200, { status: 0 });
    expect(await fetchProduct('4006381333931')).toBeUndefined();
  });
  test('Überlastung und Ausfall werden unterschieden', async () => {
    reply(429, {});
    await expect(searchProducts('x')).rejects.toMatchObject({ problem: 'busy' });
    reply(500, {});
    await expect(searchProducts('x')).rejects.toMatchObject({ problem: 'unreachable' });
    globalThis.fetch = jest.fn().mockRejectedValue(new TypeError('Netz')) as unknown as typeof fetch;
    await expect(fetchProduct('4006381333931')).rejects.toBeInstanceOf(LookupError);
  });
});
