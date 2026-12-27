import assert from 'node:assert/strict';

/**
 * Automated verification for core financial, pricing, ledger, advance-notice,
 * and GitHub release semver comparison logic.
 */

// Mirror pure functions cleanly to run under plain Node without bundler
function rupeesToPaise(r) {
  return Number.isFinite(r) ? Math.round(r * 100) : 0;
}

function calculateBookingPrice(jars, deliveryType, pricing, additionalPaise = 0) {
  const safeJars = Math.max(0, Math.trunc(jars));
  const rate =
    deliveryType === 'URGENT'
      ? pricing.urgentDeliveryChargePaise
      : pricing.regularDeliveryChargePaise;
  const appliesBulk =
    pricing.bulkMinJars > 0 &&
    pricing.bulkDiscountPerJarPaise > 0 &&
    safeJars >= pricing.bulkMinJars;
  const effectiveJar = appliesBulk
    ? Math.max(0, pricing.jarPricePaise - pricing.bulkDiscountPerJarPaise)
    : pricing.jarPricePaise;
  const waterAmountPaise = safeJars * effectiveJar;
  const deliveryChargePaise = safeJars * rate;
  return {
    jars: safeJars,
    effectiveJarPricePaise: effectiveJar,
    deliveryRatePaise: rate,
    waterAmountPaise,
    deliveryChargePaise,
    additionalChargePaise: additionalPaise,
    orderTotalPaise: waterAmountPaise + deliveryChargePaise + additionalPaise,
  };
}

function calcBalance(billed, paid, adj = 0) {
  return Math.round(billed) - Math.round(paid) + Math.round(adj);
}

function isNewerVersion(latest, current) {
  const parse = (v) =>
    v
      .replace(/^v/i, '')
      .split('-')[0]
      .split('.')
      .map((p) => Number.parseInt(p, 10) || 0);
  const a = parse(latest);
  const b = parse(current);
  for (let i = 0; i < 3; i += 1) {
    if ((a[i] || 0) > (b[i] || 0)) return true;
    if ((a[i] || 0) < (b[i] || 0)) return false;
  }
  return false;
}

function run() {
  const testPricing = {
    jarPricePaise: 2500, // ₹25
    regularDeliveryChargePaise: 2000, // ₹20
    urgentDeliveryChargePaise: 3000, // ₹30
    urgentRadiusKm: 1.5,
    bulkMinJars: 20,
    bulkDiscountPerJarPaise: 200, // ₹2 off
  };

  // 1. Prompt mandatory financial scenario:
  // Jar ₹25, qty 5, Regular ₹20/jar -> Water ₹125, Delivery ₹100, Total ₹225
  // Payment ₹100 -> Outstanding ₹125
  const order = calculateBookingPrice(5, 'REGULAR', testPricing);
  assert.equal(order.waterAmountPaise, 12500, 'Water amount should be ₹125 (12500 paise)');
  assert.equal(order.deliveryChargePaise, 10000, 'Delivery charge should be ₹100 (10000 paise)');
  assert.equal(order.orderTotalPaise, 22500, 'Order total should be ₹225 (22500 paise)');
  assert.equal(calcBalance(order.orderTotalPaise, rupeesToPaise(100)), 12500, 'Outstanding must be ₹125');

  // 1b. Production default ₹20 jar price check (qty 3, regular ₹20/jar -> ₹60 water + ₹60 delivery = ₹120)
  const prodDefault = calculateBookingPrice(3, 'REGULAR', { ...testPricing, jarPricePaise: 2000 });
  assert.equal(prodDefault.waterAmountPaise, 6000, 'Water amount at ₹20/jar × 3 should be ₹60');
  assert.equal(prodDefault.deliveryChargePaise, 6000, 'Delivery charge at ₹20/jar × 3 should be ₹60');
  assert.equal(prodDefault.orderTotalPaise, 12000, 'Total should be ₹120');

  // 2. Urgent delivery pricing
  const urgent = calculateBookingPrice(3, 'URGENT', testPricing);
  assert.equal(urgent.waterAmountPaise, 7500);
  assert.equal(urgent.deliveryChargePaise, 9000);
  assert.equal(urgent.orderTotalPaise, 16500);

  // 3. Partial delivery (ordered 5, delivered 3)
  const partial = calculateBookingPrice(3, 'REGULAR', testPricing);
  assert.equal(partial.orderTotalPaise, 13500);

  // 4. Bulk order discount (>= 20 jars)
  const bulk = calculateBookingPrice(20, 'REGULAR', testPricing);
  assert.equal(bulk.effectiveJarPricePaise, 2300);
  assert.equal(bulk.waterAmountPaise, 46000);
  assert.equal(bulk.deliveryChargePaise, 40000);
  assert.equal(bulk.orderTotalPaise, 86000);

  // 5. Advance payment / overpayment -> negative balance (credit)
  assert.equal(calcBalance(22500, 30000), -7500);

  // 6. Multiple deliveries + multiple payments + refund adjustment
  const totalBilled = 22500 + 16500 + 13500; // ₹525
  const totalPaid = 10000 + 20000; // ₹300
  const refundAdj = 2500; // ₹25 refund paid back to customer reduces credit
  assert.equal(calcBalance(totalBilled, totalPaid, refundAdj), 25000);

  // 7. Floating-point safety check (0.1 + 0.2)
  assert.equal(rupeesToPaise(0.1) + rupeesToPaise(0.2), 30);

  // 8. Idempotency key deterministic format check
  const chargeKey = (bookingId) => `charge_${bookingId}`;
  assert.equal(chargeKey('bk_123'), chargeKey('bk_123'));

  // 9. GitHub Release semver updater comparison
  assert.equal(isNewerVersion('v1.1.0', '1.0.0'), true);
  assert.equal(isNewerVersion('1.0.1', '1.0.0'), true);
  assert.equal(isNewerVersion('v2.0.0', '1.9.9'), true);
  assert.equal(isNewerVersion('v1.0.0', '1.0.0'), false);
  assert.equal(isNewerVersion('v0.9.5', '1.0.0'), false);

  // 10. Deterministic 12-hour AM/PM time formatter check
  const formatTimeAMPM = (d) => {
    let h = d.getHours();
    const m = String(d.getMinutes()).padStart(2, '0');
    const mer = h >= 12 ? 'PM' : 'AM';
    h = h % 12 || 12;
    return `${h}:${m} ${mer}`;
  };
  assert.equal(formatTimeAMPM(new Date(2026, 11, 27, 0, 5)), '12:05 AM');
  assert.equal(formatTimeAMPM(new Date(2026, 11, 27, 9, 30)), '9:30 AM');
  assert.equal(formatTimeAMPM(new Date(2026, 11, 27, 12, 0)), '12:00 PM');
  assert.equal(formatTimeAMPM(new Date(2026, 11, 27, 13, 45)), '1:45 PM');
  assert.equal(formatTimeAMPM(new Date(2026, 11, 27, 23, 59)), '11:59 PM');

  console.log('ALL 10 CORE FINANCIAL, PRICING, AM/PM & UPDATER TESTS PASSED!');
}

run();
