const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

const order1001 = {
  id: 1001,
  coupon: '',
  items: [
    { id: 1, name: 'Rice', price: 50, qty: 2, hsn: '1006' },
    { id: 2, name: 'Ghee', price: 200, qty: 1, hsn: '0405' }
  ]
};
const order1002 = {
  id: 1002,
  coupon: 'SAVE10',
  items: [{ id: 3, name: 'Pulses', price: 300, qty: 2, hsn: '0713' }]
};
const order1004 = {
  id: 1004,
  coupon: 'SAVE10',
  items: [{ id: 4, name: 'Tea', price: 1120, qty: 2, hsn: '0902' }]
};
const order1008 = {
  id: 1008,
  coupon: '',
  items: [{ id: 5, name: 'Coffee', price: 125, qty: 2, hsn: '0901', gstRate: 18 }]
};

function totals({ subtotal, discount, tax, cgst, sgst, total }) {
  return { subtotal, discount, tax, cgst, sgst, total };
}

function gst(lines, amountKey) {
  return lines.map(line => [line.gstPercent, line[amountKey]]);
}

test('CURRENT BEHAVIOUR: #1001 invoice uses the 5% and 12% HSN slabs', () => {
  const figures = invoice.computeInvoiceFigures(order1001);
  const checkout = pricing.computeTotals(order1001.items, order1001.coupon);
  assert.deepEqual(totals(figures), {
    subtotal: 300, discount: 0, tax: 29, cgst: 14.5, sgst: 14.5, total: 329
  });
  assert.deepEqual(gst(figures.rows, 'lineTax'), [[5, 5], [12, 24]]);
  assert.deepEqual(gst(checkout.lines, 'tax'), [[5, 5], [12, 24]]);
  assert.equal(checkout.total, 329);
});

test('CURRENT BEHAVIOUR: #1002 invoice applies SAVE10 before GST', () => {
  const figures = invoice.computeInvoiceFigures(order1002);
  const checkout = pricing.computeTotals(order1002.items, order1002.coupon);
  assert.deepEqual(totals(figures), {
    subtotal: 600, discount: 60, tax: 27, cgst: 13.5, sgst: 13.5, total: 567
  });
  assert.deepEqual(gst(figures.rows, 'lineTax'), [[5, 27]]);
  assert.equal(checkout.discount, 60);
  assert.equal(checkout.total, 567);
});

test('CURRENT BEHAVIOUR: #1004 invoice applies the ₹150 SAVE10 cap before GST', () => {
  const figures = invoice.computeInvoiceFigures(order1004);
  const checkout = pricing.computeTotals(order1004.items, order1004.coupon);
  assert.deepEqual(totals(figures), {
    subtotal: 2240, discount: 150, tax: 376.2, cgst: 188.1, sgst: 188.1, total: 2466.2
  });
  assert.deepEqual(gst(figures.rows, 'lineTax'), [[18, 376.2]]);
  assert.equal(checkout.discount, 150);
  assert.equal(checkout.total, 2466.2);
});

test('CURRENT BEHAVIOUR: #1008 invoice matches checkout for 18% GST without a coupon', () => {
  const figures = invoice.computeInvoiceFigures(order1008);
  const checkout = pricing.computeTotals(order1008.items, order1008.coupon);
  assert.deepEqual(totals(figures), {
    subtotal: 250, discount: 0, tax: 45, cgst: 22.5, sgst: 22.5, total: 295
  });
  assert.deepEqual(gst(figures.rows, 'lineTax'), [[18, 45]]);
  assert.deepEqual(totals(figures), totals(checkout));
});

test('invoice matches checkout totals and per-line GST for each order', () => {
  for (const order of [order1001, order1002, order1004, order1008]) {
    const checkout = pricing.computeTotals(order.items, order.coupon);
    const figures = invoice.computeInvoiceFigures(order);
    assert.deepEqual(totals(figures), totals(checkout), 'totals for order #' + order.id);
    assert.deepEqual(
      gst(figures.rows, 'lineTax'),
      gst(checkout.lines, 'tax'),
      'line GST for order #' + order.id
    );
  }
});
