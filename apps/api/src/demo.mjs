/**
 * The public demo account. It is deliberately not a Zoho record: nothing here is
 * read from `data/`, so the link can be handed out to anyone and can never show a
 * real coaCh's profile. The rows use the same shapes the Zoho reports do, so the
 * app maps them through exactly the same code path as the real thing.
 *
 * Keyboard Koala is invented, has a synthetic avatar, one event ahead of them,
 * and an event pack halfway to it.
 */
export const DEMO_TOKEN = "keyboard-koala-demo-quest-link";
export const DEMO_RECORD_ID = "demo-keyboard-koala";

const pad = (value) => String(value).padStart(2, "0");

function isoDate(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function shiftDays(days) {
  const date = new Date();
  date.setHours(12, 0, 0, 0);
  date.setDate(date.getDate() + days);
  return date;
}

/** The demo account: one coaCh, three past events and one still ahead. */
export function demoSnapshot() {
  const recordId = DEMO_RECORD_ID;
  const upcomingStart = shiftDays(24);
  const upcomingEnd = shiftDays(26);

  const staff = [
    {
      ID: recordId,
      Display_Name: "Keyboard Koala",
      First_Name: "Keyboard",
      Last_Name: "Koala",
      Preferred_Name: "Keyboard",
      Type: "Coach",
      League: "NA",
      Active: "true",
      Date_of_Birth: `${shiftDays(-365 * 20).getFullYear()}-02-14`,
      Address_City: "Toronto",
      Address_Region: "ON",
      Address_Country_Code: "CA",
      Travel_Starting_Location: "Toronto, ON",
      Preferred_Airport: "YYZ",
      Calendly_Slug: "keyboard-koala",
      Debut_Hackathon: "uOttaHack 2023",
      Number_of_Assignments: "4",
      Date_of_Last_Assignment: isoDate(shiftDays(-120)),
      Months_Since_Last_Assignment: "4",
      Skills: ["Hardware", "AI", "Public speaking"],
      Types: ["Event Staff"],
    },
  ];

  const assignment = (id, name, start, end, city, region, country, lat, lng, pack) => ({
    ID: `${recordId}-${id}`,
    Type: "Coach",
    Lead: id === "upcoming" ? "true" : "false",
    Staff: { ID: recordId, Display_Name: "Keyboard Koala", League: "NA" },
    Events: {
      ID: `demo-event-${id}`,
      Identifier: name,
      League: "NA",
      Event_Specifics_List: [
        { ID: "demo-partner-1", Name: "Digi-Key" },
        { ID: "demo-partner-2", Name: "MongoDB" },
      ],
    },
    Member_Event_Application: {
      ID: `demo-app-${id}`,
      hackathon_league: "NA",
      semester_identifier: name,
      start_date: start,
      end_date: end,
      hackathon_type: "Physical Hackathon",
      attendee_estimate: "750",
    },
    Travel_Confirmation: id === "upcoming" ? "Travel Booked" : "",
    Travel_Details: id === "upcoming" ? "--- FLIGHTS --- YYZ to PHX" : "",
    Hotel_Confirmation: id === "upcoming" ? "EXP-2621698894" : "",
    Hotel_Address_City: city,
    Hotel_Address_Region: region,
    Hotel_Address_Country: country,
    Event_City: city,
    Event_Country: country,
    Event_Lat: lat,
    Event_Lng: lng,
    Event_Pack_Status: pack,
  });

  const assignments = [
    assignment("upcoming", "sunhacks - f2026", isoDate(upcomingStart), isoDate(upcomingEnd), "Tempe", "AZ", "US", 33.4242, -111.9281, "in_transit"),
    assignment("past-1", "HackKU - s2026", isoDate(shiftDays(-120)), isoDate(shiftDays(-118)), "Lawrence", "KS", "US", 38.9717, -95.2353, "delivered"),
    assignment("past-2", "Hoya Hacks - w2026", isoDate(shiftDays(-200)), isoDate(shiftDays(-198)), "Washington", "DC", "US", 38.9072, -77.0369, "delivered"),
    assignment("past-3", "uOttaHack - w2026", isoDate(shiftDays(-280)), isoDate(shiftDays(-278)), "Ottawa", "ON", "CA", 45.4215, -75.6972, "delivered"),
  ];

  return {
    generatedAt: new Date().toISOString(),
    reports: { staff: "demo", assignments: "demo" },
    staff,
    assignments,
    cartoons: {},
  };
}

export function isDemoToken(token) {
  return token === DEMO_TOKEN;
}
