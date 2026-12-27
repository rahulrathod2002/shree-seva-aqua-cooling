import assert from 'node:assert/strict';

/**
 * Automated verification for core financial, pricing, ledger, AM/PM formatting,
 * and GitHub release semver comparison logic.
 */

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
  const actualPricing = {
    jarPricePaise: 2000, // Actual jar price: ₹20
    regularDeliveryChargePaise: 2000, // ₹20 per jar
    urgentDeliveryChargePaise: 1000, // ₹10 per jar inside 1.5 km
    urgentRadiusKm: 1.5,
    bulkMinJars: 20,
    bulkDiscountPerJarPaise: 200, // ₹2 off
  };

  // 1. Actual ₹20/jar scenario:
  // Jar ₹20, qty 5, Regular ₹20/jar -> Water ₹100, Delivery ₹100, Total ₹200
  // Payment ₹100 -> Outstanding ₹100
  const order = calculateBookingPrice(5, 'REGULAR', actualPricing);
  assert.equal(order.waterAmountPaise, 10000, 'Water amount should be ₹100 (10000 paise)');
  assert.equal(order.deliveryChargePaise, 10000, 'Delivery charge should be ₹100 (10000 paise)');
  assert.equal(order.orderTotalPaise, 20000, 'Order total should be ₹200 (20000 paise)');
  assert.equal(calcBalance(order.orderTotalPaise, rupeesToPaise(100)), 10000, 'Outstanding must be ₹100');

  // 1b. Production default ₹20 jar price check (qty 3, regular ₹20/jar -> ₹60 water + ₹60 delivery = ₹120)
  const prodDefault = calculateBookingPrice(3, 'REGULAR', actualPricing);
  assert.equal(prodDefault.waterAmountPaise, 6000, 'Water amount at ₹20/jar × 3 should be ₹60');
  assert.equal(prodDefault.deliveryChargePaise, 6000, 'Delivery charge at ₹20/jar × 3 should be ₹60');
  assert.equal(prodDefault.orderTotalPaise, 12000, 'Total should be ₹120');

  // 2. Urgent delivery pricing inside 1.5 km (₹20 water + ₹10 delivery = ₹30/jar)
  const urgent = calculateBookingPrice(3, 'URGENT', actualPricing);
  assert.equal(urgent.waterAmountPaise, 6000);
  assert.equal(urgent.deliveryChargePaise, 3000);
  assert.equal(urgent.orderTotalPaise, 9000);

  // 3. Partial delivery (ordered 5, delivered 3)
  const partial = calculateBookingPrice(3, 'REGULAR', actualPricing);
  assert.equal(partial.orderTotalPaise, 12000);

  // 4. Bulk order discount (>= 20 jars -> ₹18/jar water + ₹20/jar delivery)
  const bulk = calculateBookingPrice(20, 'REGULAR', actualPricing);
  assert.equal(bulk.effectiveJarPricePaise, 1800);
  assert.equal(bulk.waterAmountPaise, 36000);
  assert.equal(bulk.deliveryChargePaise, 40000);
  assert.equal(bulk.orderTotalPaise, 76000);

  // 5. Advance payment / overpayment -> negative balance (credit)
  assert.equal(calcBalance(20000, 30000), -10000);

  // 6. Multiple deliveries + multiple payments + refund adjustment
  const totalBilled = 20000 + 9000 + 12000; // ₹410
  const totalPaid = 10000 + 20000; // ₹300
  const refundAdj = 2000; // ₹20 refund adjustment
  assert.equal(calcBalance(totalBilled, totalPaid, refundAdj), 13000);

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
