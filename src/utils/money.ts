import type { DeliveryType, PricingSettings } from '@/types/models';

/**
 * All financial calculations strictly use integer paise (₹1 = 100 paise)
 * to eliminate IEEE-754 floating-point rounding defects.
 */

export function rupeesToPaise(rupees: number): number {
  if (!Number.isFinite(rupees)) return 0;
  return Math.round(rupees * 100);
}

export function paiseToRupees(paise: number): number {
  return Math.round(paise) / 100;
}

export function formatINR(paise: number, showDecimals = false): string {
  const safe = Number.isFinite(paise) ? Math.round(paise) : 0;
  const negative = safe < 0;
  const absPaise = Math.abs(safe);
  const rupees = Math.floor(absPaise / 100);
  const remPaise = absPaise % 100;

  const formattedRupees = formatIndianNumber(rupees);
  const prefix = negative ? '-₹' : '₹';

  if (showDecimals || remPaise > 0) {
    return `${prefix}${formattedRupees}.${String(remPaise).padStart(2, '0')}`;
  }
  return `${prefix}${formattedRupees}`;
}

export function formatIndianNumber(num: number): string {
  const s = Math.trunc(Math.abs(num)).toString();
  if (s.length <= 3) return s;
  const lastThree = s.slice(-3);
  const rest = s.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',');
  return `${rest},${lastThree}`;
}

export interface PriceBreakdown {
  jars: number;
  jarPricePaise: number;
  effectiveJarPricePaise: number;
  deliveryRatePaise: number;
  bulkDiscountTotalPaise: number;
  waterAmountPaise: number;
  deliveryChargePaise: number;
  additionalChargePaise: number;
  orderTotalPaise: number;
}

export function calculateBookingPrice(
  jars: number,
  deliveryType: DeliveryType,
  pricing: PricingSettings,
  additionalChargePaise = 0,
  overrideDeliveryRatePaise?: number,
): PriceBreakdown {
  const safeJars = Math.max(0, Math.trunc(jars));
  const deliveryRatePaise =
    overrideDeliveryRatePaise !== undefined
      ? Math.max(0, Math.trunc(overrideDeliveryRatePaise))
      : deliveryType === 'URGENT'
        ? Math.max(0, Math.trunc(pricing.urgentDeliveryChargePaise))
        : Math.max(0, Math.trunc(pricing.regularDeliveryChargePaise));

  const jarPricePaise = Math.max(0, Math.trunc(pricing.jarPricePaise));
  const appliesBulkDiscount =
    pricing.bulkMinJars > 0 &&
    pricing.bulkDiscountPerJarPaise > 0 &&
    safeJars >= pricing.bulkMinJars;
  const effectiveJarPricePaise = appliesBulkDiscount
    ? Math.max(0, jarPricePaise - Math.trunc(pricing.bulkDiscountPerJarPaise))
    : jarPricePaise;

  const waterAmountPaise = safeJars * effectiveJarPricePaise;
  const bulkDiscountTotalPaise = appliesBulkDiscount
    ? safeJars * (jarPricePaise - effectiveJarPricePaise)
    : 0;
  const deliveryChargePaise = safeJars * deliveryRatePaise;
  const safeAdditional = Math.max(0, Math.trunc(additionalChargePaise));
  const orderTotalPaise = waterAmountPaise + deliveryChargePaise + safeAdditional;

  return {
    jars: safeJars,
    jarPricePaise,
    effectiveJarPricePaise,
    deliveryRatePaise,
    bulkDiscountTotalPaise,
    waterAmountPaise,
    deliveryChargePaise,
    additionalChargePaise: safeAdditional,
    orderTotalPaise,
  };
}

/**
 * Computes net customer balance from billed charges, recorded payments, and adjustments.
 * Positive = customer owes business. Negative = advance credit.
 */
export function calculateOutstandingBalancePaise(
  totalBilledPaise: number,
  totalPaidPaise: number,
  totalRefundsAdjustmentsPaise = 0,
): number {
  return (
    Math.round(totalBilledPaise) -
    Math.round(totalPaidPaise) +
    Math.round(totalRefundsAdjustmentsPaise)
  );
}
