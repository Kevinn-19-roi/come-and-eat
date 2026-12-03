import test from 'node:test';
import assert from 'node:assert/strict';
import {buildRestaurantContactWhatsAppLink,normalizeWhatsAppNumber} from '../src/lib/whatsapp.ts';

test('public contact uses the approved restaurant number in local or international form', () => {
  for (const number of ['07 11 45 97 23','+225 07 11 45 97 23','002250711459723']) {
    const url = new URL(buildRestaurantContactWhatsAppLink(number,'Chez A & B'));
    assert.equal(url.hostname,'wa.me');
    assert.equal(url.pathname,'/2250711459723');
    assert.match(url.searchParams.get('text'),/Chez A & B/);
  }
});
test('contact button is absent for missing or malformed numbers', () => {
  for (const number of [null, '', '123', 'https://example.test/2250711459723', '+225 07114597', '00000000', 2250711459723]) {
    assert.equal(buildRestaurantContactWhatsAppLink(number,'Chez A'),'');
  }
});
test('existing operational formatter is unchanged', () => {
  assert.equal(normalizeWhatsAppNumber('07-11-45-97-23'),'2250711459723');
});
