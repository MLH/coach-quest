import type { Allocation, Coach, MlhEvent } from "./types";

export const mockCoaches: Coach[] = [
  {
    id: "c1", name: "Alex Rivera", age: 27, hasDriversLicense: true,
    location: "Austin, TX", preferredAirport: "AUS",
    skills: ["hardware", "web"], eventPreferences: ["league-1"],
    calendlyUrl: "https://calendly.com/example/alex", trainingProgress: 100,
    workshopTrained: true, coachOnCallTrained: true, eventsCompleted: 12,
    lastAllocationDate: "2026-11-15", stamina: 70, experience: 1450,
    availability: [{ weekendStart: "2027-01-15", type: "3-day" }],
  },
  {
    id: "c2", name: "Sam Okafor", age: 23, hasDriversLicense: false,
    location: "London, UK", preferredAirport: "LHR",
    skills: ["web", "ml"], eventPreferences: [],
    trainingProgress: 60, workshopTrained: true, coachOnCallTrained: false,
    eventsCompleted: 3, lastAllocationDate: "2026-10-04", stamina: 100,
    experience: 320,
    availability: [{ weekendStart: "2027-01-15", type: "2-day" }],
  },
];

export const mockEvents: MlhEvent[] = [
  {
    id: "e1", name: "HackMIT Demo", league: "Major League Hacking",
    leaguePriority: 1, city: "Boston", country: "US", airport: "BOS",
    lat: 42.36, lng: -71.06, startDate: "2027-01-15", endDate: "2027-01-17",
    timezone: "America/New_York", startsAt: "2027-01-15T18:00:00-05:00",
    endsAt: "2027-01-17T15:00:00-05:00", organizerArrivalAt: "2027-01-15T14:00:00-05:00",
    assignmentCategory: "member",
    attendees: 1000, staffRequired: 2, drivingRequired: false,
    travelCostTier: 2, travelEase: 5, language: "English",
    requests: { hardwareExpertise: true },
  },
  {
    id: "e2", name: "Berlin Hack Demo", league: "Major League Hacking",
    leaguePriority: 3, city: "Berlin", country: "DE", airport: "BER",
    lat: 52.52, lng: 13.4, startDate: "2027-01-16", endDate: "2027-01-17",
    timezone: "Europe/Berlin", startsAt: "2027-01-16T11:30:00+01:00",
    endsAt: "2027-01-17T16:00:00+01:00", organizerArrivalAt: "2027-01-16T08:30:00+01:00",
    assignmentCategory: "member",
    attendees: 300, staffRequired: 1, drivingRequired: false,
    travelCostTier: 3, travelEase: 4, language: "German", requests: {},
  },
];

export const mockAllocations: Allocation[] = [];
