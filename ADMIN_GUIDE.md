# Admin Guide — Shree Seva Aqua Cooling

## Getting Started

1. Sign in on the main Login screen using your owner-provisioned Admin email & password.
2. First-time setup:
   - Go to **Manage → Pricing Management** and confirm the water jar selling price (₹20), Regular delivery charge (₹20), Urgent delivery charge (₹10 inside 1.5 km), and urgent radius (1.5 km).
   - Go to **Manage → Business Settings & Info** and update the real business phone number, WhatsApp number, and opening hours.
   - Go to **Manage → Promotional Banners** and tap **Load 5 Default Banners** (or create custom HTTPS banners).

## Daily Operations

- **Confirm / Reject Bookings**: Open **Bookings**, tap a `PENDING` booking, verify the address/rate (especially if flagged `RATE CHECK` outside 1.5 km), adjust charges if needed, and tap **Confirm Booking**.
- **Assign Delivery Boy**: On a `CONFIRMED` booking, choose an active delivery partner (e.g., `DB001`).
- **Finalize Delivered Orders**: When a partner marks an order `DELIVERED`, open it and tap **Finalize & Post to Ledger**. Confirm actual jars delivered and any collected cash/UPI. This posts the charge **exactly once** to the customer's ledger.
- **Record Payments**: Open **Customers → [Customer] → Record Payment / Adjustment** to post Cash, UPI, Bank Transfer, Advance, Refund, or Adjustment entries.
- **Delivery Boy Accounts**: Open **Delivery → + Add Partner** to assign a unique ID (`DB001`), login email, and initial password. Use **Reset Password** to send a Firebase reset link or **Deactivate** to immediately block access.
- **Availability & Holidays**: Open **Manage → Daily Availability & Capacity** to close a day, set slot caps, or pause urgent/regular delivery.
- **Audit Logs**: Open **Manage → Audit Logs** to review all critical actions.
