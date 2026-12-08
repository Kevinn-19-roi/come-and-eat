import assert from 'node:assert/strict';
import { test } from 'node:test';
import {getOrderAvailability} from '../src/lib/order-availability.ts';

test('legacy values and missing settings preserve the available modes',()=>{
 assert.deepEqual(getOrderAvailability({ordering_enabled:'on',delivery_enabled:'on',pickup_enabled:'on'}),{orderingEnabled:true,deliveryEnabled:true,pickupEnabled:true});
 assert.deepEqual(getOrderAvailability(null),getOrderAvailability({}));
});
test('platform switch disables both modes regardless of underlying values',()=>{
 assert.deepEqual(getOrderAvailability({ordering_enabled:'false',delivery_enabled:true,pickup_enabled:true}),{orderingEnabled:false,deliveryEnabled:false,pickupEnabled:false});
});
test('delivery and pickup settings are independent',()=>{
 assert.deepEqual(getOrderAvailability({delivery_enabled:false}),{orderingEnabled:true,deliveryEnabled:false,pickupEnabled:true});
 assert.deepEqual(getOrderAvailability({pickup_enabled:'off'}),{orderingEnabled:true,deliveryEnabled:true,pickupEnabled:false});
});
