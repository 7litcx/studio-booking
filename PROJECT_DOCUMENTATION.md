# 🎬 Lumiere Studios — Comprehensive Project Documentation & Architecture Specification

A luxury creative space, production service, and equipment reservation platform built for photographers, videographers, podcasters, and production agencies.

---

## 📌 Table of Contents
1. [Project Overview](#1-project-overview)
2. [Key Features](#2-key-features)
3. [Technology Stack](#3-technology-stack)
4. [System Architecture](#4-system-architecture)
5. [Database Schemas, Audit Logging & ER Diagram](#5-database-schemas-audit-logging--er-diagram)
   - [5.1 Entity Relationship Diagram (9 Entities)](#51-entity-relationship-diagram-9-entities)
   - [5.2 Complete Database Schemas](#52-complete-database-schemas)
   - [5.3 Database Design Rationale: Historical Snapshotting](#53-database-design-rationale-historical-snapshotting)
   - [5.4 Audit Logging System (`booking_logs`)](#54-audit-logging-system-booking_logs)
6. [Security, Authentication & User Roles](#6-security-authentication--user-roles)
   - [6.1 Authentication & Authorization Framework](#61-authentication--authorization-framework)
   - [6.2 User Roles & Hierarchy](#62-user-roles--hierarchy)
   - [6.3 Row Level Security (RLS) Authorization Matrix](#63-row-level-security-rls-authorization-matrix)
   - [6.4 Input Validation, Rate Limiting & Environment Variables](#64-input-validation-rate-limiting--environment-variables)
7. [Studio Booking System & Conflict Prevention Engine](#7-studio-booking-system--conflict-prevention-engine)
   - [7.1 Operating Hours & Slot Granularity](#71-operating-hours--slot-granularity)
   - [7.2 Studio Capacity & Guest Count Validation](#72-studio-capacity--guest-count-validation)
   - [7.3 Dual Validation (Client & Server)](#73-dual-validation-client--server)
   - [7.4 Atomic Database Locking & Exclusion Constraints](#74-atomic-database-locking--exclusion-constraints)
8. [Equipment Availability & Inventory Management](#8-equipment-availability--inventory-management)
   - [8.1 Fleet Quantity & Available Quantity Architecture](#81-fleet-quantity--available-quantity-architecture)
   - [8.2 Dynamic Date-Range Availability Engine](#82-dynamic-date-range-availability-engine)
   - [8.3 Permanent Status Flags vs. Date Rentals](#83-permanent-status-flags-vs-date-rentals)
9. [Pending Booking Workflow & Lifecycle](#9-pending-booking-workflow--lifecycle)
   - [9.1 Booking Lifecycle State Machine](#91-booking-lifecycle-state-machine)
   - [9.2 Slot Reservation & Hold Rules](#92-slot-reservation--hold-rules)
10. [Future Payment Integration & Invoice Logic](#10-future-payment-integration--invoice-logic)
    - [10.1 Deferred Payment Model & Schema Readiness](#101-deferred-payment-model--schema-readiness)
    - [10.2 Future Payment States](#102-future-payment-states)
    - [10.3 Document Generation Transition: Confirmation vs. Tax Invoice](#103-document-generation-transition-confirmation-vs-tax-invoice)
    - [10.4 Pure Memory 2D Canvas PDF Engine](#104-pure-memory-2d-canvas-pdf-engine)
11. [Coupon & Discount Engine](#11-coupon--discount-engine)
    - [11.1 Schema & Validation Engine](#111-schema--validation-engine)
    - [11.2 Percentage vs. Fixed Discount Rules](#112-percentage-vs-fixed-discount-rules)
12. [User Profiles & Favorites System](#12-user-profiles--favorites-system)
    - [12.1 `profiles` Table & `auth.users` Auto-Sync](#121-profiles-table--authusers-auto-sync)
    - [12.2 `favorites` Schema & Management API](#122-favorites-schema--management-api)
13. [Search, Filtering, Timezone & Maintenance Engine](#13-search-filtering-timezone--maintenance-engine)
    - [13.1 Search & Multi-Param Filtering](#131-search--multi-param-filtering)
    - [13.2 Time Zone Standardization (UTC vs Local)](#132-time-zone-standardization-utc-vs-local)
    - [13.3 Studio Maintenance Scheduling](#133-studio-maintenance-scheduling)
14. [Realtime Dashboard Notifications & Future Email Messaging](#14-realtime-dashboard-notifications--future-email-messaging)
    - [14.1 Supabase Realtime WebSocket Notification Architecture](#141-supabase-realtime-websocket-notification-architecture)
    - [14.2 Future Enhancement: Transactional Email Workflows](#142-future-enhancement-transactional-email-workflows)
15. [Cancellation Policy & Slot Release Engine](#15-cancellation-policy--slot-release-engine)
    - [15.1 Cancellation Rules & Authorization](#151-cancellation-rules--authorization)
    - [15.2 Lead Time Window & Automatic Slot Release](#152-lead-time-window--automatic-slot-release)
16. [API Route Specifications](#16-api-route-specifications)
17. [Project Directory Structure](#17-project-directory-structure)
18. [Environment Setup & Installation](#18-environment-setup--installation)

---

## 1. 🌟 Project Overview

**Lumiere Studios** is a high-end production booking and resource scheduling application engineered for creative professionals, production companies, photographers, podcasters, and film crews.

The platform provides an end-to-end reservation solution across three core verticals:
1. **Studio Room Reservations**: Hourly and half-hourly stage booking with real-time slot conflict prevention.
2. **Equipment Rentals**: Multi-day camera, lens, lighting, and audio equipment rental management with dynamic inventory availability.
3. **Production Services**: Turnkey creative services (e.g., commercial video production, portrait sessions, podcast audio mastering).

### Primary Objectives:
- **For Clients**: Discover spaces, filter equipment, select non-conflicting time slots, manage guest capacity, apply valid coupons, track real-time booking approvals, and download localized PDF booking confirmations.
- **For Administrators & Staff**: Approve or decline pending reservations, schedule studio maintenance, track inventory utilization, inspect change audit logs, and manage customer roles with granular permissions.

---

## 2. ✨ Key Features

### 🏢 Studio Booking System (`/book/[id]`)
- **Interactive Availability Calendar**: Dynamic check of reserved versus available half-hour time slots.
- **Slot Time Calculations**: Configurable 30-minute slot allocations (e.g., `09:00 - 11:30`).
- **Atomicity & Conflict Prevention**: Dual client/server validation combined with PostgreSQL exclusion constraints (`bookings_no_overlap`) and atomic RPC locking (`create_booking_atomic()`) to block concurrent double-bookings.
- **Capacity Enforcement**: Client guest count validation against studio capacity thresholds (`guest_count <= capacity`).
- **Add-on Gear Bundle**: Integrated equipment add-ons appended directly to studio reservation sessions.

### 🎥 Equipment Rental Engine (`/book-equipment`)
- **Multi-Item Rental Cart**: Rent multiple items across distinct categories (`Cameras & Lenses`, `Lighting & Grip`, `Audio & Sound`) in a single workflow.
- **Dynamic Date-Range Availability**: Calculated dynamically from overlapping active rentals rather than static status flags.
- **Multi-Quantity Inventory**: Fleet tracking supporting multiple identical items (`quantity` and `available_quantity`).

### 🎞️ Creative Production Services (`/service/[id]`)
- Turnkey service packages with deliverables, turnaround times, and fixed or hourly pricing structure.

### 🎟️ Coupon & Discount Engine
- Database-backed promotional codes with rules for expiry dates, active toggles, global usage limits, minimum booking totals, percentage vs. fixed discounts, and maximum discount caps.

### 📑 User Dashboard & Profiles (`/dashboard`)
- **Unified Reservation View**: Grouped views for studio bookings, equipment rentals, and service packages.
- **Pulsing Live Status Badges**: Real-time status indicators (`Pending`, `Confirmed`, `Cancelled`, `Expired`).
- **PDF Confirmation Download**: Client-side memory 2D Canvas PDF engine delivering Arabic or English receipts (`lumiere-confirmation-ar-XXXX.pdf`).
- **Favorites & Saved Studios**: Bookmarked studios synced between browser state and `favorites` database table.

### 🛡️ Admin & Staff Control Panel (`/admin`)
- **Real-Time Booking Management**: One-click status transitions (`Pending` ➔ `Confirmed` / `Cancelled`).
- **Audit Log Inspection**: Track historical status changes, modifying user ID, and timestamps.
- **Studio & Equipment Maintenance**: Toggle operational flags or schedule date-bounded maintenance windows (`maintenance_periods`).

---

## 3. 🛠️ Technology Stack

| Layer | Technology | Technical Details |
|---|---|---|
| **Framework** | Next.js 15 (App Router) | React 19, Server & Client Components, Route Handlers |
| **Styling** | Vanilla CSS + Tailwind CSS | Custom design tokens, glassmorphism UI, responsive layouts |
| **Icons & Motion** | Lucide Icons + Framer Motion | Dynamic animations, interactive transitions, micro-interactions |
| **Database** | Supabase Postgres | PostgreSQL 15, Row-Level Security (RLS), RPC stored procedures, GIST exclusion constraints |
| **Authentication** | Supabase Auth + JWT | Email/password authentication, Bearer JWT tokens, role claims |
| **Realtime Engine** | Supabase Realtime | WebSocket channels monitoring PostgreSQL `INSERT` and `UPDATE` events |
| **PDF Generation** | 2D Canvas Memory Engine + jsPDF | Pure memory canvas buffer rendering (0 server font dependencies) |
| **Type Safety** | TypeScript | Strict type checking (`tsc --noEmit`) |

---

## 4. 🏗️ System Architecture

```
                                ┌────────────────────────────────────────┐
                                │            User Browser Client         │
                                │  (Next.js App Router / React 19 App)   │
                                └──────────────────┬─────────────────────┘
                                                   │
                       ┌───────────────────────────┼───────────────────────────┐
                       ▼                           ▼                           ▼
         ┌───────────────────────────┐ ┌───────────────────────┐ ┌───────────────────────────┐
         │ Next.js Server API Routes │ │ Supabase Client (SDK) │ │ Client PDF Canvas Engine │
         │  (/api/bookings, /coupons)│ │ (Database, Auth, RLS) │ │ (24-bit 2D Canvas + jsPDF)│
         └─────────────┬─────────────┘ └───────────┬───────────┘ └─────────────┬─────────────┘
                       │                           │                           │
                       ▼                           ▼                           ▼
         ┌───────────────────────────┐ ┌───────────────────────┐ ┌───────────────────────────┐
         │ PostgreSQL Database       │ │ Supabase Realtime     │ │ Native PDF Download       │
         │ (bookings, studios, gear) │ │ WebSockets (Live UI)  │ │ (Confirmation Receipts)   │
         └───────────────────────────┘ └───────────────────────┘ └───────────────────────────┘
```

---

## 5. 🗄️ Database Schemas, Audit Logging & ER Diagram

### 5.1 Entity Relationship Diagram (9 Entities)

The system architecture comprises **9 primary database entities**: `profiles`, `studios`, `bookings`, `equipment`, `booking_equipment`, `booking_services`, `favorites`, `booking_logs`, and `coupons`.

```mermaid
erDiagram
    profiles ||--o{ bookings : "places"
    profiles ||--o{ booking_equipment : "rents"
    profiles ||--o{ booking_services : "requests"
    profiles ||--o{ favorites : "marks"
    profiles ||--o{ booking_logs : "triggers"
    studios ||--o{ bookings : "hosts"
    studios ||--o{ favorites : "bookmarked_in"
    equipment ||--o{ booking_equipment : "included_in"
    bookings ||--o{ booking_logs : "audited_by"

    profiles {
        uuid id PK
        text full_name
        text phone
        text company
        text avatar_url
        text preferred_language
        text role
        timestamptz updated_at
    }

    studios {
        uuid id PK
        text name
        text name_ar
        text category
        text category_ar
        text desc
        text desc_ar
        numeric price
        integer capacity
        numeric rating
        text_array images
        text_array amenities
        text_array amenities_ar
        text location
        text location_ar
        jsonb maintenance_periods
        timestamptz created_at
    }

    bookings {
        uuid id PK
        uuid user_id FK
        text studio_id FK
        text studio_name
        text studio_name_ar
        date booking_date
        text start_time
        text end_time
        integer guest_count
        text_array time_slots
        text customer_name
        text customer_email
        numeric total_price
        text coupon_code
        numeric discount_amount
        text status
        text payment_status
        uuid invoice_token
        timestamptz created_at
    }

    equipment {
        uuid id PK
        text name
        text name_ar
        text category
        text category_ar
        text desc
        text desc_ar
        numeric price
        integer quantity
        integer available_quantity
        text status
        text image
        timestamptz created_at
    }

    booking_equipment {
        uuid id PK
        uuid user_id FK
        text_array equipment_ids
        text_array equipment_names
        text_array equipment_names_ar
        date booking_date
        date end_date
        text start_time
        text end_time
        text customer_name
        text customer_email
        numeric total_price
        text status
        text payment_status
        uuid invoice_token
        timestamptz created_at
    }

    booking_services {
        uuid id PK
        uuid user_id FK
        text service_id
        text service_title
        text service_title_ar
        date booking_date
        text start_time
        text end_time
        text customer_name
        text customer_email
        numeric total_price
        text status
        text payment_status
        uuid invoice_token
        timestamptz created_at
    }

    favorites {
        uuid id PK
        uuid user_id FK
        uuid studio_id FK
        timestamptz created_at
    }

    booking_logs {
        uuid id PK
        uuid booking_id FK
        text booking_type
        text previous_status
        text new_status
        uuid changed_by FK
        text notes
        timestamptz changed_at
    }

    coupons {
        uuid id PK
        text code UK
        text discount_type
        numeric discount_value
        numeric min_booking_amount
        numeric max_discount_amount
        integer usage_limit
        integer used_count
        boolean is_active
        timestamptz valid_from
        timestamptz valid_until
        timestamptz created_at
    }
```

---

### 5.2 Complete Database Schemas

#### 1. `profiles`
Stores extended user profile information synced with `auth.users`.
```sql
CREATE TABLE profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT,
  phone TEXT,
  company TEXT,
  avatar_url TEXT,
  preferred_language TEXT DEFAULT 'en',
  role TEXT NOT NULL DEFAULT 'customer' CHECK (role IN ('admin', 'manager', 'staff', 'customer')),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
```

#### 2. `studios`
Stores studio space details, pricing, capacities, and maintenance schedules.
```sql
CREATE TABLE studios (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  name_ar TEXT,
  category TEXT NOT NULL,
  category_ar TEXT,
  desc TEXT,
  desc_ar TEXT,
  price NUMERIC NOT NULL CHECK (price >= 0),
  capacity INT NOT NULL DEFAULT 10 CHECK (capacity > 0),
  rating NUMERIC DEFAULT 5.0 CHECK (rating >= 0 AND rating <= 5.0),
  images TEXT[] DEFAULT '{}',
  amenities TEXT[] DEFAULT '{}',
  amenities_ar TEXT[] DEFAULT '{}',
  location TEXT,
  location_ar TEXT,
  maintenance_periods JSONB DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
```

#### 3. `bookings`
Stores studio room reservations with historical snapshotting and guest validation.
```sql
CREATE TABLE bookings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  studio_id TEXT NOT NULL,
  studio_name TEXT NOT NULL,       -- Historical snapshot
  studio_name_ar TEXT,            -- Historical snapshot
  booking_date DATE NOT NULL,
  start_time TEXT NOT NULL,
  end_time TEXT NOT NULL,
  guest_count INT NOT NULL DEFAULT 1 CHECK (guest_count > 0),
  time_slots TEXT[] DEFAULT '{}',
  customer_name TEXT NOT NULL,
  customer_email TEXT NOT NULL,
  total_price NUMERIC NOT NULL CHECK (total_price >= 0),
  coupon_code TEXT,
  discount_amount NUMERIC DEFAULT 0,
  status TEXT DEFAULT 'Pending' CHECK (status IN ('Pending', 'Confirmed', 'Cancelled', 'Expired')),
  payment_status TEXT DEFAULT 'Pending Payment' CHECK (payment_status IN ('Pending Payment', 'Paid', 'Refunded', 'Failed')),
  invoice_token UUID UNIQUE DEFAULT gen_random_uuid(),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  CONSTRAINT check_times CHECK (end_time > start_time)
);
```

#### 4. `equipment`
Stores rental gear inventory with total and available quantities.
```sql
CREATE TABLE equipment (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  name_ar TEXT,
  category TEXT NOT NULL,
  category_ar TEXT,
  desc TEXT,
  desc_ar TEXT,
  price NUMERIC NOT NULL CHECK (price >= 0),
  quantity INT NOT NULL DEFAULT 1 CHECK (quantity >= 0),
  available_quantity INT NOT NULL DEFAULT 1 CHECK (available_quantity >= 0),
  status TEXT DEFAULT 'Available' CHECK (status IN ('Available', 'Maintenance', 'Disabled')),
  image TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
```

#### 5. `booking_equipment`
Stores equipment rental reservations spanning date ranges.
```sql
CREATE TABLE booking_equipment (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  equipment_ids TEXT[] NOT NULL,
  equipment_names TEXT[] NOT NULL,
  equipment_names_ar TEXT[],
  booking_date DATE NOT NULL,
  end_date DATE NOT NULL,
  start_time TEXT NOT NULL,
  end_time TEXT NOT NULL,
  customer_name TEXT NOT NULL,
  customer_email TEXT NOT NULL,
  total_price NUMERIC NOT NULL CHECK (total_price >= 0),
  status TEXT DEFAULT 'Pending' CHECK (status IN ('Pending', 'Confirmed', 'Cancelled', 'Expired')),
  payment_status TEXT DEFAULT 'Pending Payment' CHECK (payment_status IN ('Pending Payment', 'Paid', 'Refunded', 'Failed')),
  invoice_token UUID UNIQUE DEFAULT gen_random_uuid(),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  CONSTRAINT check_equipment_dates CHECK (end_date >= booking_date)
);
```

#### 6. `booking_services`
Stores production service package requests.
```sql
CREATE TABLE booking_services (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  service_id TEXT NOT NULL,
  service_title TEXT NOT NULL,
  service_title_ar TEXT,
  booking_date DATE NOT NULL,
  start_time TEXT,
  end_time TEXT,
  customer_name TEXT NOT NULL,
  customer_email TEXT NOT NULL,
  total_price NUMERIC NOT NULL CHECK (total_price >= 0),
  status TEXT DEFAULT 'Pending' CHECK (status IN ('Pending', 'Confirmed', 'Cancelled', 'Expired')),
  payment_status TEXT DEFAULT 'Pending Payment' CHECK (payment_status IN ('Pending Payment', 'Paid', 'Refunded', 'Failed')),
  invoice_token UUID UNIQUE DEFAULT gen_random_uuid(),
  created_at TIMESTAMPTZ DEFAULT NOW()
);
```

#### 7. `favorites`
Stores user bookmarked studios.
```sql
CREATE TABLE favorites (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  studio_id UUID NOT NULL REFERENCES studios(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (user_id, studio_id)
);
```

#### 8. `booking_logs`
Stores audit history for reservation status changes.
```sql
CREATE TABLE booking_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id UUID NOT NULL,
  booking_type TEXT NOT NULL CHECK (booking_type IN ('studio', 'equipment', 'service')),
  previous_status TEXT,
  new_status TEXT NOT NULL,
  changed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  notes TEXT,
  changed_at TIMESTAMPTZ DEFAULT NOW()
);
```

#### 9. `coupons`
Stores promotional discount rules and redemption metrics.
```sql
CREATE TABLE coupons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT UNIQUE NOT NULL,
  discount_type TEXT NOT NULL CHECK (discount_type IN ('percentage', 'fixed')),
  discount_value NUMERIC NOT NULL CHECK (discount_value > 0),
  min_booking_amount NUMERIC DEFAULT 0 CHECK (min_booking_amount >= 0),
  max_discount_amount NUMERIC,
  usage_limit INT,
  used_count INT DEFAULT 0 CHECK (used_count >= 0),
  is_active BOOLEAN DEFAULT TRUE,
  valid_from TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  valid_until TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
```

---

### 5.3 Database Design Rationale: Historical Snapshotting

The `bookings` table deliberately stores snapshot copies of `studio_name` and `studio_name_ar` alongside foreign keys (`studio_id`).

#### Architectural Rationale:
- **Immutability of Historical Receipts**: If a studio room is renamed or rebranded in the catalog (e.g., from *Studio A — Cyclorama* to *Studio Alpha — White Void*), existing client booking confirmations and past tax receipts must preserve the exact name valid at the moment of reservation.
- **Audit & Legal Compliance**: Historical financial records require static snapshotting to ensure generated PDFs match legal invoices rendered at the time of purchase.

---

### 5.4 Audit Logging System (`booking_logs`)

All reservation state transitions trigger entries in the `booking_logs` table via PostgreSQL database triggers or API service handlers.

#### Tracked Fields:
- `booking_id`: Identifier of modified booking record.
- `booking_type`: Category (`studio`, `equipment`, `service`).
- `previous_status` & `new_status`: State transition values.
- `changed_by`: UUID of user or admin initiating the change.
- `changed_at`: Precision timestamp (`TIMESTAMPTZ`).

---

## 6. 🔒 Security, Authentication & User Roles

### 6.1 Authentication & Authorization Framework
Authentication is managed by **Supabase Auth** issuing JWT tokens containing user metadata and system role claims.

### 6.2 User Roles & Hierarchy

The application defines four distinct user roles stored in `profiles.role` and synced to JWT `app_metadata`:

1. **`customer`**: Standard client account. Can create reservations, view personal booking history, update profile details, and toggle personal favorites.
2. **`staff`**: Operations personnel. Can view reservations, process pending bookings, and check equipment availability.
3. **`manager`**: Management personnel. Can edit studio/equipment inventories, schedule studio maintenance, and override pending reservations.
4. **`admin`**: Full administrative access. Can manage user roles, delete records, review audit logs, and configure platform settings.

---

### 6.3 Row Level Security (RLS) Authorization Matrix

| Table | Operation | Customer | Staff / Manager | Admin | Anonymous |
|---|---|---|---|---|---|
| `profiles` | `SELECT` | Own profile (`auth.uid() = id`) | All profiles | All profiles | None |
| `profiles` | `UPDATE` | Own profile (`auth.uid() = id`) | None | All profiles | None |
| `studios` | `SELECT` | Public read | Public read | Public read | Public read |
| `studios` | `INSERT / UPDATE / DELETE` | None | Staff / Manager read/write | Full write | None |
| `bookings` | `SELECT` | Own bookings (`auth.uid() = user_id`) | All bookings | All bookings | None |
| `bookings` | `INSERT` | Own bookings (`auth.uid() = user_id`) | Staff / Manager insert | Full insert | None |
| `bookings` | `UPDATE` | Cancel own pending | Update status | Full update | None |
| `equipment` | `SELECT` | Public read | Public read | Public read | Public read |
| `favorites` | `ALL` | Own favorites (`auth.uid() = user_id`) | Own favorites | All favorites | None |
| `booking_logs` | `SELECT` | None | Read logs | Read logs | None |
| `coupons` | `SELECT` | Active coupons | All coupons | All coupons | None |

---

### 6.4 Input Validation, Rate Limiting & Environment Variables

- **Server-Side Validation**: All API route handlers use strict Zod / TypeScript schema validation for inputs (e.g. verifying `end_time > start_time`, checking non-past dates, sanitizing email format).
- **Rate Limiting**: Critical endpoints (`/api/bookings`, `/api/coupons`) enforce IP-based rate limiting via middleware headers.
- **Environment Security**: Sensitive keys (`SUPABASE_SERVICE_ROLE_KEY`) are restricted exclusively to server-side Node.js execution contexts. Only `NEXT_PUBLIC_` prefixed keys are exposed to client bundles.

---

## 7. ⏱️ Studio Booking System & Conflict Prevention Engine

### 7.1 Operating Hours & Slot Granularity
- **Standard Business Hours**: `09:00` to `23:00` local time.
- **Slot Granularity**: 30-minute intervals (e.g., `09:00-09:30`, `09:30-10:00`).
- **Holidays & Closures**: Dates matching maintenance schedules or holiday closures block slot generation.

### 7.2 Studio Capacity & Guest Count Validation
Every booking record enforces a `guest_count` field:
- **Validation Rule**: `guest_count <= studio.capacity`.
- **Enforcement**: Validated on client UI during step selection and strictly checked on server insertion; requests exceeding capacity return an HTTP 400 validation error.

### 7.3 Dual Validation (Client & Server)
1. **Client-Side Validation**: UI checks selected dates and slots against pre-fetched active reservations, disabling occupied time slots dynamically.
2. **Server-Side Validation**: API routes query PostgreSQL for overlapping active bookings prior to transaction execution.

### 7.4 Atomic Database Locking & Exclusion Constraints

To eliminate race conditions when concurrent users attempt to book identical studio slots simultaneously, Lumiere Studios utilizes **PostgreSQL Exclusion Constraints** and an atomic stored procedure (`create_booking_atomic()`).

#### Exclusion Constraint SQL Specification (`bookings_no_overlap`):
```sql
CREATE EXTENSION IF NOT EXISTS btree_gist;

ALTER TABLE public.bookings ADD CONSTRAINT bookings_no_overlap
EXCLUDE USING gist (
  studio_id WITH =,
  booking_date WITH =,
  tsrange(
    (booking_date || 'T' || start_time || ':00')::timestamp,
    (booking_date || 'T' || end_time || ':00')::timestamp
  ) WITH &&
) WHERE (status <> 'Cancelled');
```

#### Atomic Stored Procedure (`create_booking_atomic`):
```sql
CREATE OR REPLACE FUNCTION create_booking_atomic(
  p_user_id UUID,
  p_studio_id TEXT,
  p_studio_name TEXT,
  p_studio_name_ar TEXT,
  p_booking_date DATE,
  p_start_time TEXT,
  p_end_time TEXT,
  p_guest_count INT,
  p_time_slots TEXT[],
  p_customer_name TEXT,
  p_customer_email TEXT,
  p_total_price NUMERIC,
  p_coupon_code TEXT DEFAULT NULL,
  p_discount_amount NUMERIC DEFAULT 0
) RETURNS JSONB AS $$
DECLARE
  v_capacity INT;
  v_booking_id UUID;
BEGIN
  -- 1. Check studio capacity
  SELECT capacity INTO v_capacity FROM studios WHERE id::text = p_studio_id;
  IF p_guest_count > v_capacity THEN
    RAISE EXCEPTION 'Guest count (%) exceeds studio capacity (%)', p_guest_count, v_capacity;
  END IF;

  -- 2. Insert booking (Exclusion constraint will automatically abort transaction on slot overlap)
  INSERT INTO bookings (
    user_id, studio_id, studio_name, studio_name_ar, booking_date,
    start_time, end_time, guest_count, time_slots, customer_name,
    customer_email, total_price, coupon_code, discount_amount, status
  ) VALUES (
    p_user_id, p_studio_id, p_studio_name, p_studio_name_ar, p_booking_date,
    p_start_time, p_end_time, p_guest_count, p_time_slots, p_customer_name,
    p_customer_email, p_total_price, p_coupon_code, p_discount_amount, 'Pending'
  ) RETURNING id INTO v_booking_id;

  RETURN jsonb_build_object('success', true, 'booking_id', v_booking_id);
EXCEPTION WHEN OTHERS THEN
  RETURN jsonb_build_object('success', false, 'error', SQLERRM);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
```

---

## 8. 🎥 Equipment Availability & Inventory Management

### 8.1 Fleet Quantity & Available Quantity Architecture
The `equipment` table tracks total inventory via `quantity` and unallocated units via `available_quantity`.

### 8.2 Dynamic Date-Range Availability Engine
Equipment availability is computed dynamically based on date ranges (`booking_date` to `end_date`) rather than static boolean flags:

```sql
-- Calculation of unreserved inventory for requested date window:
SELECT e.id, e.name, (e.quantity - COALESCE(SUM(1), 0)) AS current_available
FROM equipment e
LEFT JOIN booking_equipment be ON e.id::text = ANY(be.equipment_ids)
  AND be.status IN ('Pending', 'Confirmed')
  AND be.booking_date <= :requested_end_date
  AND be.end_date >= :requested_start_date
WHERE e.status = 'Available'
GROUP BY e.id, e.name, e.quantity;
```

### 8.3 Permanent Status Flags vs. Date Rentals
- **Permanent Flags** (`equipment.status`): Represent global operational status (`Available`, `Maintenance`, `Disabled`).
- **Dynamic Availability**: Determined at runtime by evaluating date overlap against active `booking_equipment` rows.

---

## 9. 🔄 Pending Booking Workflow & Lifecycle

### 9.1 Booking Lifecycle State Machine

```
              ┌─────────────────────────┐
              │  Booking Submitted      │
              │  (Status: Pending)      │
              └────────────┬────────────┘
                           │
             ┌─────────────┴─────────────┐
             ▼                           ▼
  ┌───────────────────┐       ┌───────────────────┐
  │  Admin / Staff    │       │  Admin / User     │
  │  Approves         │       │  Cancels / Expire │
  └──────────┬────────┘       └──────────┬────────┘
             ▼                           ▼
  ┌───────────────────┐       ┌───────────────────┐
  │ Status: Confirmed │       │ Status: Cancelled │
  └───────────────────┘       └───────────────────┘
```

### 9.2 Slot Reservation & Hold Rules
- **`Pending` Status**: Reserves the selected slot immediately upon creation to prevent race conditions during administrative review.
- **`Confirmed` Status**: Finalizes the reservation following staff approval.
- **`Cancelled` / `Expired` Status**: Immediately releases the time slot or equipment back to the public pool.

---

## 10. 💳 Future Payment Integration & Invoice Logic

### 10.1 Deferred Payment Model & Schema Readiness
Online payment integration is intentionally deferred for future deployment. To accommodate future payment gateways (Stripe, Tap, Moyasar) without requiring database migrations:
- Reservation schemas include `payment_status` defaulting to `'Pending Payment'`.
- Schema fields support `payment_intent_id`, `payment_method`, and `paid_at`.

### 10.2 Future Payment States
- **`Pending Payment`**: Default state upon reservation submission.
- **`Paid`**: Payment successfully processed via gateway webhook.
- **`Refunded`**: Payment reversed following authorized cancellation.
- **`Failed`**: Payment transaction declined or timed out.

### 10.3 Document Generation Transition: Confirmation vs. Tax Invoice
- **Current Pre-Payment Phase**: Platform generates official **"Booking Confirmation"** PDF documents (`lumiere-confirmation-ar-XXXX.pdf`).
- **Post-Payment Phase**: Following gateway integration, documents will transition to legally binding **"Tax Invoice"** receipts containing VAT ID numbers and tax breakdowns.

### 10.4 Pure Memory 2D Canvas PDF Engine
Generates client-side A4 canvas buffers (1240 × 1754 px) with native RTL support (`ctx.direction = 'rtl'`) for Arabic character shaping, delivering direct browser downloads without server font dependencies.

---

## 11. 🎟️ Coupon & Discount Engine

### 11.1 Schema & Validation Engine
Coupons are managed via the `coupons` table and validated via `/api/coupons/validate`.

#### Validation Criteria:
1. `is_active = TRUE`.
2. Current time within `valid_from` and `valid_until`.
3. Total redemptions (`used_count`) less than `usage_limit`.
4. Booking total exceeds `min_booking_amount`.

### 11.2 Percentage vs. Fixed Discount Rules
- **`percentage`**: Discount calculated as `total_price * (discount_value / 100)`, capped at `max_discount_amount` if specified.
- **`fixed`**: Discount calculated as `MIN(discount_value, total_price)`.

---

## 12. 👤 User Profiles & Favorites System

### 12.1 `profiles` Table & `auth.users` Auto-Sync
A PostgreSQL trigger automatically creates a matching `profiles` record whenever a new user registers in `auth.users`:

```sql
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, preferred_language, role)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.email),
    COALESCE(NEW.raw_user_meta_data->>'preferred_language', 'en'),
    'customer'
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_user();
```

### 12.2 `favorites` Schema & Management API
Enables users to save favorite studio spaces:
- **Endpoints**: `GET /api/favorites`, `POST /api/favorites`, `DELETE /api/favorites`.
- **Security**: Scoped via RLS (`auth.uid() = user_id`).

---

## 13. 🔍 Search, Filtering, Timezone & Maintenance Engine

### 13.1 Search & Multi-Param Filtering
Studios and equipment support multi-parameter filtering:
- **Search Query**: Matches title and description (`name`, `name_ar`, `desc`).
- **Category Filter**: Filters by category (`Cyclorama`, `Podcast`, `Soundstage`, `Cameras`).
- **Price Range**: Filters by hourly or daily price limits.
- **Capacity & Rating**: Filters by minimum capacity and guest ratings.

### 13.2 Time Zone Standardization (UTC vs Local)
- **Database Storage**: All dates and timestamps are stored in UTC standard (`TIMESTAMPTZ`).
- **Client Presentation**: Browser local timezone formatting converts timestamps for localized UI rendering.

### 13.3 Studio Maintenance Scheduling
Studios maintain a `maintenance_periods` JSONB array containing date ranges (`[{ "start_date": "2026-09-01", "end_date": "2026-09-05", "reason": "Acoustic upgrade" }]`). Slots within these ranges are automatically removed from availability calendars.

---

## 14. 📡 Realtime Dashboard Notifications & Future Email Messaging

### 14.1 Supabase Realtime WebSocket Notification Architecture
The client dashboard subscribes to Supabase Realtime channels over WebSockets:
- Monitors `UPDATE` events on `bookings`, `booking_equipment`, and `booking_services` filtered by `user_id`.
- Instantly updates status badges (e.g., from `Pending` to `Confirmed`) without manual page refreshes.

> **Note**: Previous WhatsApp notification integrations have been fully deprecated and removed from project scope in favor of native WebSocket dashboard notifications.

### 14.2 Future Enhancement: Transactional Email Workflows
Planned future enhancements include automated email dispatch (via Resend or SendGrid) for:
1. **Booking Confirmation Notices**: Sent upon admin approval.
2. **24-Hour Session Reminders**: Sent prior to session start times.
3. **Cancellation Summaries**: Sent upon reservation cancellation.

---

## 15. 🚪 Cancellation Policy & Slot Release Engine

### 15.1 Cancellation Rules & Authorization
- **Customer Cancellation**: Customers may cancel their own `Pending` or `Confirmed` bookings up to 24 hours prior to session start time.
- **Admin Cancellation**: Admins and Managers may cancel bookings at any time.

### 15.2 Lead Time Window & Automatic Slot Release
- **Lead Time Window**: Cancellations requested within 24 hours of session start require administrative override.
- **Automatic Slot Release**: Changing status to `Cancelled` instantly frees the associated slot or equipment units for public re-booking.

---

## 16. 📡 API Route Specifications

| Endpoint | Method | Description | Auth Required |
|---|---|---|---|
| `/api/bookings/me` | `GET` | Returns active studio, equipment, and service reservations for logged-in user | Bearer JWT |
| `/api/bookings` | `POST` | Submits a new studio reservation via atomic transaction | Bearer JWT |
| `/api/admin/bookings` | `GET / PATCH` | Fetches all reservations or updates status (`Confirmed` / `Cancelled`) | Admin / Staff JWT |
| `/api/coupons/validate` | `POST` | Validates promo code against price total and usage limits | Public / Auth |
| `/api/favorites` | `GET / POST / DELETE` | Fetches, creates, or removes bookmarked studios | Bearer JWT |
| `/api/invoice` | `GET` | Returns binary PDF stream for booking confirmation | Bearer JWT |

---

## 17. 📁 Project Directory Structure

```
studio-booking/
├── src/
│   ├── app/                         # Next.js App Router Routes
│   │   ├── admin/                   # Admin Control Panel & Audit Views
│   │   ├── api/                     # Server API Routes (Bookings, Coupons, Invoices)
│   │   ├── book/                    # Studio Room Reservation Flow
│   │   │   └── [id]/page.tsx
│   │   ├── book-equipment/          # Multi-Item Equipment Rental Flow
│   │   ├── dashboard/               # Unified User Dashboard & Status Badges
│   │   ├── invoice/                 # Dedicated Confirmation Receipt View
│   │   ├── login/                   # Authentication (Login / Register)
│   │   ├── service/                 # Service Reservation Flow
│   │   ├── studio/                  # Studio Detail Views
│   │   ├── layout.tsx               # Root Layout & Global Fonts
│   │   └── page.tsx                 # Main Landing Page
│   ├── backend/                     # Repositories & Service Layer
│   │   ├── config/                  # Supabase & App Configurations
│   │   ├── middlewares/             # Auth & Role Middlewares
│   │   ├── repositories/            # Data Access Layer (Studios, Bookings, Gear)
│   │   └── services/                # Business Logic Services
│   ├── components/                  # Reusable UI Components
│   │   ├── ui/                      # Base UI Components (Button, Input, Card)
│   │   ├── AuthModal.tsx            # Login / Register Modal
│   │   ├── ClientLayout.tsx         # Navbar & Footer Wrapper
│   │   ├── Navbar.tsx               # Floating Navigation
│   │   └── ProtectedRoute.tsx       # Auth & Role Guard Component
│   ├── lib/                         # Core Utilities
│   │   ├── arabicReshaper.ts        # Arabic Character Shaping & BiDi Helper
│   │   ├── availability.ts          # Dynamic Availability Engine
│   │   ├── AuthContext.tsx          # Client Authentication Context
│   │   ├── LanguageContext.tsx      # i18n Bilingual Context (Arabic & English)
│   │   ├── pdfGenerator.ts          # Pure Memory 2D Canvas PDF Engine
│   │   └── supabaseClient.ts        # Supabase Client Configuration
│   └── index.css                    # Design Tokens & Glassmorphism Styling
├── supabase/
│   └── migrations/                  # Database Migrations & Exclusion Constraints
├── package.json                     # Project Dependencies & Scripts
└── tsconfig.json                    # TypeScript Configuration
```

---

## 18. ⚡ Environment Setup & Installation

### Prerequisites
- Node.js `v18.x` or higher
- npm or yarn package manager
- Supabase account (Cloud or local Docker deployment)

### 1. Installation
```bash
git clone https://github.com/user/studio-booking.git
cd studio-booking
npm install
```

### 2. Configure Environment Variables (`.env.local`)
```env
NEXT_PUBLIC_SUPABASE_URL=https://your-supabase-id.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-supabase-service-role-key
```

### 3. Initialize Database Migrations
Execute SQL migrations located in `supabase/migrations/` within your Supabase SQL Editor to establish tables, RLS policies, exclusion constraints, and the atomic stored procedure `create_booking_atomic()`.

### 4. Launch Development Server
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## 📜 License
This software and documentation are proprietary assets of **Lumiere Studios**. All rights reserved © 2026.
