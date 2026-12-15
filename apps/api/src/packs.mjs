/**
 * The event pack: the box of equipment an event needs, which ships from MLH's
 * store to the venue on its own road. Zoho Creator holds the truth about it, in
 * two reports:
 *
 *   Shipments_per_Event   one row per event: how many shipments it expects
 *   All_Shipments         one row per shipment: ShipStation_Order_Status,
 *                         Shipped_Date, and the packages with their tracking
 *                         numbers and carriers
 *
 * This module turns those rows into one pack per event — a status the map can
 * draw, the carrier and tracking number a person can chase, and how far along
 * its road the parcel has got.
 */

/** The statuses the map understands, in the order the parcel meets them. */
export const PACK_STATUSES = ["not_started", "packing", "shipped", "in_transit", "delivered"];

/** How far along its road a pack is at each status, before shipped counts refine it. */
const STATUS_PROGRESS = {
  not_started: 0,
  packing: 0.3,
  shipped: 0.6,
  in_transit: 0.8,
  delivered: 1,
};

const DELIVERED_STATUSES = new Set(["delivered", "fulfilled"]);
const SHIPPED_STATUSES = new Set(["shipped", "in_transit", "intransit", "on_hold"]);

const str = (value) => (typeof value === "string" ? value.trim() : "");

/** ShipStation spells the order state in snake case, sometimes with spaces. */
function normaliseStatus(value) {
  return str(value).toLowerCase().replace(/[\s-]+/g, "_");
}

/** One package from the Packages report, keyed to the shipment that carries it. */
export function readPackage(row) {
  const shipment = row?.Shipment ?? {};
  return {
    keys: [str(shipment.ID), str(shipment.ShipStation_Order_Number)].filter(Boolean),
    carrier: str(row?.Package_Shipping_Company) || null,
    number: str(row?.Package_Tracking_Number) || null,
  };
}

/**
 * Zoho keeps the packages in their own report, pointing back at the shipment that
 * carries them; a shipment row's inline `Packages` array is often empty. Attach
 * them by shipment id or order number so the tracking numbers reach the pack.
 */
export function attachPackages(shipments, packages) {
  const byKey = new Map();
  for (const entry of packages) {
    if (!entry.number) continue;
    for (const key of entry.keys) {
      const list = byKey.get(key) ?? [];
      list.push({ carrier: entry.carrier, number: entry.number });
      byKey.set(key, list);
    }
  }
  return shipments.map((shipment) => {
    if (shipment.tracking.length) return shipment;
    const found = new Set();
    for (const key of shipment.keys ?? []) {
      for (const entry of byKey.get(key) ?? []) found.add(entry);
    }
    return { ...shipment, tracking: [...found] };
  });
}

/** The event key both reports agree on: the semester identifier, lower-cased. */
export function eventKey(value) {
  return str(value).toLowerCase();
}

/**
 * One shipment, reduced to what the pack needs: where it is, when it went, and
 * the tracking numbers on it.
 */
export function readShipment(row) {
  const event = eventKey(row?.Member_Event_Application?.semester_identifier ?? row?.Event?.Identifier);
  const status = normaliseStatus(row?.ShipStation_Order_Status ?? row?.Order_Status);
  const shippedAt = str(row?.Shipped_Date) || null;
  const packages = Array.isArray(row?.Packages) ? row.Packages : [];
  const tracking = packages
    .map((entry) => ({
      carrier: str(entry?.Package_Shipping_Company) || null,
      number: str(entry?.Package_Tracking_Number) || null,
    }))
    .filter((entry) => entry.number);
  const delivered = DELIVERED_STATUSES.has(status) || Boolean(str(row?.Delivered_Date));
  return {
    event,
    keys: [str(row?.ShipStation_Order_ID), str(row?.ShipStation_Order_Number)].filter(Boolean),
    status,
    shippedAt,
    delivered,
    shipped: delivered || Boolean(shippedAt) || SHIPPED_STATUSES.has(status),
    tracking,
  };
}

/**
 * The pack for one event, from its shipments. An event with no shipments has not
 * started rather than being unknown: that is what "nothing has been packed" means.
 */
export function packFor(event, shipments, now = new Date()) {
  const mine = shipments.filter((shipment) => shipment.event === eventKey(event));
  const total = mine.length;
  if (!total) return null;

  const shipped = mine.filter((shipment) => shipment.shipped).length;
  const delivered = mine.filter((shipment) => shipment.delivered).length;
  const tracking = mine.flatMap((shipment) => shipment.tracking);
  const shippedDates = mine.map((shipment) => shipment.shippedAt).filter(Boolean).sort();
  const shippedAt = shippedDates[0] ?? null;

  // Between "shipped" and "in transit" the box is on a lorry: it has left MLH
  // once it has been out for more than a day, not the moment a label is printed.
  const hoursOut = shippedAt ? (now.getTime() - new Date(shippedAt).getTime()) / 36e5 : 0;

  let status;
  if (delivered === total) status = "delivered";
  else if (shipped === 0) status = "packing";
  else if (shipped === total) status = hoursOut >= 24 ? "in_transit" : "shipped";
  else status = "shipped";

  const base = STATUS_PROGRESS[status];
  const progress = status === "packing" || status === "shipped" ? base + 0.15 * (shipped / total) : base;

  return {
    status,
    progress: Math.min(1, Math.round(progress * 100) / 100),
    shipments: total,
    shipped,
    delivered,
    shippedAt,
    carrier: tracking[0]?.carrier ?? null,
    tracking: tracking.map((entry) => entry.number),
  };
}

/** Every pack the two reports describe, keyed by event. */
export function packsFor(shipments, now = new Date()) {
  const events = [...new Set(shipments.map((shipment) => shipment.event).filter(Boolean))];
  const packs = {};
  for (const event of events) {
    const pack = packFor(event, shipments, now);
    if (pack) packs[event] = pack;
  }
  return packs;
}
