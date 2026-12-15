import type { ZohoAssignmentRow, ZohoStaffRow } from "./mapZohoProfile";

/**
 * Synthetic Zoho rows so the profile can be built and reviewed without pulling
 * live coaCh data into a public repo. Shapes and quirks match the real reports
 * (string booleans, lookup objects, `Member_Event_Application` dates).
 */

const YES = "true";
const NO = "false";

interface SeedCoach {
  staff: ZohoStaffRow;
  assignments: [
    event: string,
    league: string,
    start: string,
    end: string,
    opts?: { lead?: boolean; partners?: string[]; attendees?: number; type?: string },
  ][];
}

const seeds: SeedCoach[] = [
  {
    staff: {
      ID: "synthetic-1001",
      Display_Name: "Mira Okonjo",
      First_Name: "Mira",
      Last_Name: "Okonjo",
      Preferred_Name: "Mira",
      Type: "Coach",
      League: "NA",
      Active: YES,
      Date_of_Birth: "1999-04-12",
      Address_City: "Austin",
      Address_Region: "TX",
      Address_Country_Code: "US",
      Travel_Starting_Location: "Austin, TX",
      Preferred_Airport: "AUS",
      Calendly_Slug: "mira-okonjo",
      Debut_Hackathon: "HackTX 2024",
      Number_of_Assignments: "14",
      Date_of_Last_Assignment: "2026-11-15",
      Months_Since_Last_Assignment: "1",
    },
    assignments: [
      ["HackTX 2024 - f2024", "NA", "2024-11-08", "2024-11-10", { partners: ["Digi-Key", "MongoDB"], attendees: 900 }],
      ["RowdyHacks 10 - s2025", "NA", "2025-02-28", "2025-03-02", { partners: ["TechTogether Meetups"], attendees: 450 }],
      ["HackUTD XI - f2025", "NA", "2025-11-14", "2025-11-16", { lead: true, partners: ["Digi-key Hardware Lab", "Solana"], attendees: 1200 }],
      ["BoilerMake XII - s2026", "NA", "2026-01-23", "2026-01-25", { partners: ["Gemini Prize Category"], attendees: 800 }],
      ["KnightHacks 2026 - s2026", "NA", "2026-03-20", "2026-03-22", { partners: ["MongoDB", "Entire"], attendees: 600 }],
      ["Hack the North 2026 - f2026", "NA", "2026-09-11", "2026-09-13", { lead: true, partners: ["Vultr", "Mastra"], attendees: 1000 }],
      ["HackUMass XIII - f2026", "NA", "2026-11-13", "2026-11-15", { partners: ["Arduino Hardware Lab"], attendees: 700 }],
    ],
  },
  {
    staff: {
      ID: "synthetic-1002",
      Display_Name: "Dmitri Vasquez",
      First_Name: "Dmitri",
      Last_Name: "Vasquez",
      Preferred_Name: "Dima",
      Type: "Coach",
      League: "EMEA",
      Active: YES,
      Date_of_Birth: "2002-08-30",
      Address_City: "Manchester",
      Address_Region: "England",
      Address_Country_Code: "GB",
      Travel_Starting_Location: "Manchester, UK",
      Preferred_Airport: "MAN",
      Calendly_Slug: "",
      Debut_Hackathon: "HackManchester 2026",
      Number_of_Assignments: "2",
      Date_of_Last_Assignment: "2026-11-22",
      Months_Since_Last_Assignment: "1",
    },
    assignments: [
      ["HackManchester 2026 - f2026", "EMEA", "2026-10-10", "2026-10-11", { partners: ["Intro to Google AI Studio"], attendees: 300 }],
      ["DurHack 2026 - f2026", "EMEA", "2026-11-21", "2026-11-22", { partners: ["MongoDB"], attendees: 250 }],
    ],
  },
  {
    staff: {
      ID: "synthetic-1003",
      Display_Name: "Priya Raman",
      First_Name: "Priya",
      Last_Name: "Raman",
      Preferred_Name: "Priya",
      Type: "Coach",
      League: "APAC",
      Active: YES,
      Date_of_Birth: "2001-01-19",
      Address_City: "Bengaluru",
      Address_Region: "Karnataka",
      Address_Country_Code: "IN",
      Travel_Starting_Location: "Bengaluru, India",
      Preferred_Airport: "BLR",
      Calendly_Slug: "priya-raman",
      Debut_Hackathon: "HackBMU 2023",
      Number_of_Assignments: "23",
      Date_of_Last_Assignment: "2026-12-06",
      Months_Since_Last_Assignment: "0",
    },
    assignments: [
      ["HackBMU 2023 - s2023", "APAC", "2023-03-18", "2023-03-19", { partners: ["MongoDB"], attendees: 200 }],
      ["HackVega 2023 - f2023", "APAC", "2023-09-23", "2023-09-24", { partners: ["Digi-Key"], attendees: 350 }],
      ["LNMHacks 9.0 - s2024", "APAC", "2024-02-16", "2024-02-18", { lead: true, partners: ["Solana", "Digi-key Hardware Lab"], attendees: 600 }],
      ["HackNagpur 2024 - f2024", "APAC", "2024-10-05", "2024-10-06", { partners: ["Arduino Hardware Lab"], attendees: 280 }],
      ["Sphinx Hack 2025 - s2025", "APAC", "2025-03-08", "2025-03-09", { lead: true, partners: ["Gemini Prize Category"], attendees: 400 }],
      ["DevJams 2025 - f2025", "APAC", "2025-11-01", "2025-11-02", { partners: ["Entire"], attendees: 320 }],
      ["LNMHacks 10.0 - s2026", "APAC", "2026-02-20", "2026-02-22", { partners: ["MongoDB", "Vultr"], attendees: 700 }],
      ["Hacktivate 2026 - f2026", "APAC", "2026-12-04", "2026-12-06", { lead: true, partners: ["Mastra"], attendees: 500 }],
    ],
  },
  {
    staff: {
      ID: "synthetic-1004",
      Display_Name: "Jonah Feldman",
      First_Name: "Jonah",
      Last_Name: "Feldman",
      Preferred_Name: "Jonah",
      Type: "Coach",
      League: "NA",
      Active: NO,
      Date_of_Birth: "1997-11-02",
      Address_City: "Toronto",
      Address_Region: "ON",
      Address_Country_Code: "CA",
      Travel_Starting_Location: "Toronto, Canada",
      Preferred_Airport: "YYZ",
      Calendly_Slug: "",
      Debut_Hackathon: "uOttaHack 2023",
      Number_of_Assignments: "18",
      Date_of_Last_Assignment: "2026-05-03",
      Months_Since_Last_Assignment: "7",
    },
    assignments: [
      ["uOttaHack 2023 - f2023", "NA", "2023-02-10", "2023-02-12", { partners: ["MongoDB"], attendees: 800 }],
      ["Hack the Valley VII - s2024", "NA", "2024-03-01", "2024-03-03", { partners: ["Digi-Key"], attendees: 600 }],
      ["ConUHacks IX - s2025", "NA", "2025-01-24", "2025-01-26", { lead: true, partners: ["Entire"], attendees: 900 }],
      ["uOttaHack 2026 - f2026", "NA", "2026-05-01", "2026-05-03", { partners: ["Solana"], attendees: 700 }],
    ],
  },
  {
    staff: {
      ID: "synthetic-1005",
      Display_Name: "Aisha Karim",
      First_Name: "Aisha",
      Last_Name: "Karim",
      Preferred_Name: "Aisha",
      Type: "Coach",
      League: "EMEA",
      Active: YES,
      Date_of_Birth: "2003-06-25",
      Address_City: "Glasgow",
      Address_Region: "Scotland",
      Address_Country_Code: "GB",
      Travel_Starting_Location: "Glasgow, UK",
      Preferred_Airport: "GLA",
      Calendly_Slug: "",
      Debut_Hackathon: "",
      Number_of_Assignments: "0",
      Date_of_Last_Assignment: "",
      Months_Since_Last_Assignment: "",
    },
    assignments: [],
  },
];

const partnersById = new Map<string, string>();
let partnerSeq = 0;
const partnerRef = (name: string) => {
  if (!partnersById.has(name)) partnersById.set(name, `partner-${++partnerSeq}`);
  return { ID: partnersById.get(name)!, Name: name };
};

export interface SyntheticZohoData {
  staff: ZohoStaffRow[];
  assignments: ZohoAssignmentRow[];
  /** Stand-ins for the Zoho cartoon uploads, which the real sync downloads. */
  cartoons: Record<string, { cartoon?: string; portrait?: string; reference?: string }>;
}

export function buildSyntheticZohoData(): SyntheticZohoData {
  const staff: ZohoStaffRow[] = [];
  const assignments: ZohoAssignmentRow[] = [];

  seeds.forEach((seed, seedIndex) => {
    staff.push(seed.staff);
    seed.assignments.forEach(([event, league, start, end, opts], index) => {
      assignments.push({
        ID: `${seed.staff.ID}-a${index + 1}`,
        Type: opts?.type ?? "Coach",
        Lead: opts?.lead ? YES : NO,
        Staff: { ID: seed.staff.ID, Display_Name: String(seed.staff.Display_Name), League: league },
        Events: {
          ID: `event-${seedIndex}-${index}`,
          Identifier: event,
          League: league,
          Event_Specifics_List: (opts?.partners ?? []).map(partnerRef),
        },
        Member_Event_Application: {
          ID: `app-${seedIndex}-${index}`,
          hackathon_league: league,
          semester_identifier: event,
          start_date: start,
          end_date: end,
          hackathon_type: "Physical Hackathon",
          attendee_estimate: String(opts?.attendees ?? 400),
        },
      });
    });
  });

  return {
    staff,
    assignments,
    cartoons: {
      "synthetic-1001": { cartoon: "coach-art/sample-mira.svg" },
      "synthetic-1002": { portrait: "coach-art/sample-portrait.svg" },
      "synthetic-1003": { cartoon: "coach-art/sample-priya.svg" },
    },
  };
}
