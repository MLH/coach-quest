import { describe, expect, it } from "vitest";
import { attachPackages, packFor, packsFor, readPackage, readShipment } from "./packs.mjs";

const shipment = (over) => {
  const row = {
    Member_Event_Application: { semester_identifier: "HackMIT - f2027" },
    ShipStation_Order_Status: "awaiting_shipment",
    Shipped_Date: "",
    Packages: [],
    ...over,
  };
  return readShipment(row);
};

describe("readShipment", () => {
  it("takes the event, the state and the tracking numbers off a Zoho row", () => {
    const row = readShipment({
      Member_Event_Application: { semester_identifier: "HackMIT - f2027" },
      ShipStation_Order_Status: "shipped",
      Shipped_Date: "2026-12-01",
      Packages: [
        { Package_Shipping_Company: "FedEx", Package_Tracking_Number: "7946 0000 1111" },
        { Package_Shipping_Company: "UPS", Package_Tracking_Number: "" },
      ],
    });
    expect(row).toMatchObject({ event: "hackmit - f2027", status: "shipped", shippedAt: "2026-12-01", shipped: true });
    expect(row.tracking).toEqual([{ carrier: "FedEx", number: "7946 0000 1111" }]);
  });

  it("counts a delivered shipment as shipped even without a date", () => {
    const row = readShipment({ ShipStation_Order_Status: "delivered" });
    expect(row).toMatchObject({ delivered: true, shipped: true });
  });
});

describe("packFor", () => {
  const now = new Date("2026-12-15T12:00:00Z");

  it("has no pack at all for an event with no shipments", () => {
    expect(packFor("HackMIT - f2027", [shipment({})], now)).toMatchObject({ status: "packing" });
    expect(packFor("Nowhere - f2027", [shipment({})], now)).toBeNull();
  });

  it("is packing while nothing has shipped", () => {
    const pack = packFor("HackMIT - f2027", [shipment({})], now);
    expect(pack.status).toBe("packing");
    expect(pack.progress).toBeGreaterThan(0);
    expect(pack.progress).toBeLessThan(0.6);
  });

  it("is in transit once the box has been out more than a day", () => {
    const shipping = shipment({ ShipStation_Order_Status: "shipped", Shipped_Date: "2026-12-01" });
    expect(packFor("HackMIT - f2027", [shipping], now).status).toBe("in_transit");

    const justShipped = shipment({ ShipStation_Order_Status: "shipped", Shipped_Date: "2026-12-15" });
    expect(packFor("HackMIT - f2027", [justShipped], now).status).toBe("shipped");
  });

  it("is shipped when only some of the boxes have gone", () => {
    const pack = packFor(
      "HackMIT - f2027",
      [shipment({ ShipStation_Order_Status: "shipped", Shipped_Date: "2026-12-15" }), shipment({})],
      now,
    );
    expect(pack.status).toBe("shipped");
    expect(pack).toMatchObject({ shipments: 2, shipped: 1, delivered: 0 });
  });

  it("is delivered only when every box has landed, and is then at the end of its road", () => {
    const all = packFor(
      "HackMIT - f2027",
      [shipment({ ShipStation_Order_Status: "delivered" }), shipment({ ShipStation_Order_Status: "delivered" })],
      now,
    );
    expect(all).toMatchObject({ status: "delivered", progress: 1 });

    const partly = packFor("HackMIT - f2027", [shipment({ ShipStation_Order_Status: "delivered" }), shipment({})], now);
    expect(partly.status).toBe("shipped");
  });
});

describe("packsFor", () => {
  it("keys a pack per event and keeps the tracking a person needs", () => {
    const packs = packsFor([
      shipment({ ShipStation_Order_Status: "shipped", Shipped_Date: "2026-11-30", Packages: [{ Package_Shipping_Company: "FedEx", Package_Tracking_Number: "999" }] }),
    ]);
    expect(packs["hackmit - f2027"]).toMatchObject({ status: "in_transit", carrier: "FedEx", tracking: ["999"] });
  });
});

describe("attachPackages", () => {
  it("puts the tracking Zoho keeps in its own report onto the shipment that carries it", () => {
    const shipment = readShipment({
      ID: "ship-1",
      Member_Event_Application: { semester_identifier: "Owlhacks - f2023" },
      ShipStation_Order_Number: "LE-TS-Owlhacksf2023-94183",
      ShipStation_Order_Status: "shipped",
      Shipped_Date: "2026-11-20",
    });
    const packages = [
      readPackage({
        Shipment: { ID: "ship-1", ShipStation_Order_Number: "LE-TS-Owlhacksf2023-94183" },
        Package_Shipping_Company: "FedEx",
        Package_Tracking_Number: "23007200381929",
      }),
      readPackage({
        Shipment: { ID: "other", ShipStation_Order_Number: "LE-somewhereelse-1" },
        Package_Shipping_Company: "UPS",
        Package_Tracking_Number: "406-6473986-2640363",
      }),
    ];
    const [attached] = attachPackages([shipment], packages);
    expect(attached.tracking).toEqual([{ carrier: "FedEx", number: "23007200381929" }]);
  });

  it("leaves a shipment that already lists its packages alone", () => {
    const shipment = readShipment({
      ID: "ship-2",
      Member_Event_Application: { semester_identifier: "HackMIT - f2027" },
      Packages: [{ Package_Shipping_Company: "Amazon", Package_Tracking_Number: "TBA123" }],
    });
    const [attached] = attachPackages([shipment], [readPackage({ Shipment: { ID: "ship-2" }, Package_Tracking_Number: "999" })]);
    expect(attached.tracking).toEqual([{ carrier: "Amazon", number: "TBA123" }]);
  });
});
