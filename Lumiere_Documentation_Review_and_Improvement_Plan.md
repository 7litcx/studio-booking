# Lumiere Studios Documentation Review & Improvement Plan

## Purpose
This document reviews the current project documentation and identifies missing logic, architectural gaps, and recommended improvements before production deployment.

> **Project Decision**
>
> - ❌ WhatsApp notifications have been removed from the project scope.
> - ⏳ Online payment methods will be implemented in a future version. The current documentation should be written so payment can be integrated later without redesigning the database.

---

# 1. Studio Booking Conflict Prevention

## Current Issue
The documentation states that double-booking is prevented, but it does not explain how.

## Risks
- Two users may reserve the same slot simultaneously.
- Race conditions during concurrent requests.

## Recommended Fix
Implement booking creation inside a database transaction.

Workflow:

1. Validate requested slot.
2. Lock the booking transaction.
3. Check overlapping bookings.
4. Insert booking.
5. Commit transaction.
6. Roll back if conflict exists.

The documentation should clearly state that availability is validated both on the client and again on the server before insertion.

---

# 2. Equipment Availability

## Current Issue

Equipment currently has a global status:

- Available
- Booked
- Maintenance

This cannot support future bookings.

Example:

Camera booked Aug 10–12

Another customer wants Aug 20–21.

The camera should still be available.

## Recommended Fix

Use status only for permanent states:

- Available
- Maintenance
- Disabled

Availability should instead be calculated dynamically from booking_equipment records using the requested date range.

---

# 3. Studio Capacity Validation

## Current Issue

Studios contain a capacity field but bookings do not store guest count.

## Recommended Fix

Add:

- guest_count INTEGER

Validation:

guest_count <= studio.capacity

---

# 4. Operating Hours

## Current Issue

No business hours are defined.

## Recommended Fix

Document:

- opening time
- closing time
- slot interval
- holidays
- maintenance closures

Example:

09:00–23:00

30-minute slots

---

# 5. Pending Booking Workflow

## Current Issue

Pending status is documented but its behavior is not.

## Recommended Fix

Recommended lifecycle:

Pending
→ Confirmed
→ Cancelled

If temporary reservation locking is added later, include:

Pending
→ Temporary Hold
→ Confirmed
→ Expired

The documentation should explain whether pending bookings reserve the slot.

---

# 6. Payment (Future Feature)

## Current Decision

Payment is intentionally postponed.

## Documentation Recommendation

Add a section titled:

Future Payment Integration

State that:

- bookings currently do not require online payment
- architecture is designed for future integration
- future payment states may include:

- Pending Payment
- Paid
- Refunded
- Failed

Do not implement payment logic now.

---

# 7. Invoice Logic

Current documentation allows invoice generation but does not explain when invoices become available.

Until payment exists:

- Generate booking confirmation PDF only.
- Rename references from "Tax Invoice" to "Booking Confirmation" where appropriate if no legal invoice is being issued.

When payments are added later:

Booking
→ Payment
→ Tax Invoice

---

# 8. Coupon Rules

Missing rules:

- expiry date
- active flag
- usage limit
- minimum amount
- percentage/fixed discount
- maximum discount

Recommend adding a coupons table later.

---

# 9. Favorites Table

Dashboard supports favorites, but no database schema exists.

Add:

favorites

Fields:

- id
- user_id
- studio_id
- created_at

---

# 10. User Roles

Current documentation references administrators but does not define roles.

Recommended profile roles:

- admin
- manager
- staff
- customer

Authorization should use Supabase Row Level Security.

---

# 11. User Profiles

Do not rely only on auth.users.

Create:

profiles

Store:

- full_name
- phone
- company
- avatar
- preferred_language

---

# 12. Remove WhatsApp

Since WhatsApp is no longer part of the project:

Remove:

- WhatsApp Integration section
- send-whatsapp API
- WhatsApp utility
- WhatsApp architecture references
- WhatsApp documentation
- WhatsApp feature list

Replace with:

Realtime Dashboard Notifications

Only document realtime booking updates.

---

# 13. Email Notifications (Optional)

Instead of WhatsApp, future versions may support:

- booking confirmation
- reminder
- cancellation

This section can remain marked as Future Enhancement.

---

# 14. Equipment Quantity

Current schema assumes one item per equipment.

Add:

quantity

Optionally:

available_quantity

This supports multiple identical cameras.

---

# 15. Booking Validation

Validate:

- end_time > start_time
- booking_date is not in the past
- duration > 0
- slot inside operating hours

---

# 16. Time Zone

Document timezone handling.

Recommendation:

Store UTC in database.

Display local timezone in UI.

---

# 17. Cancellation Policy

Document:

- who can cancel
- latest cancellation time
- booking release behavior

---

# 18. Studio Maintenance

Studios should also support maintenance scheduling.

Either:

maintenance_periods

or

maintenance_dates

---

# 19. Search & Filtering

Document support for:

- search
- categories
- price
- rating
- availability

---

# 20. Database Design Clarification

Bookings duplicate studio_name and studio_name_ar.

This is acceptable if intended to preserve historical booking information.

The documentation should explicitly explain this design decision.

---

# 21. Audit Logs

Create:

booking_logs

Suggested fields:

- booking_id
- previous_status
- new_status
- changed_by
- changed_at

---

# 22. Security

Document:

- authentication
- authorization
- RLS
- input validation
- API validation
- rate limiting
- secure environment variables

---

# 23. Database Diagram

Add an ER Diagram showing:

profiles

bookings

studios

equipment

booking_equipment

booking_services

favorites

booking_logs

This greatly improves maintainability.

---

# Priority Roadmap

## High Priority

- Booking conflict handling
- Equipment availability logic
- Pending booking workflow
- User profiles
- User roles
- Favorites table
- Booking validation
- Operating hours

## Medium Priority

- Audit logs
- Equipment quantity
- Cancellation policy
- Search & filtering
- Timezone documentation

## Future Enhancements

- Payment gateway integration
- Email notifications
- Coupon management improvements
- Advanced analytics

---

# Final Notes

The documentation is already well structured and technically strong. The recommended improvements focus on production readiness rather than redesigning the system.

After implementing these changes, the documentation will more accurately describe a scalable production architecture while remaining compatible with future payment integration and without relying on WhatsApp messaging.
