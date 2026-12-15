// Tunable numbers behind the rules in ../RULES.md. Values marked PROPOSED are
// not yet confirmed by the business owner.

export interface RuleConfig {
  weights: { allocation: number; travel: number; eligibility: number }; // PROPOSED (6.4)
  /** Max absolute adjustment Gemini may apply to a candidate total (6.3, PROPOSED). */
  llmMaxAdjustment: number;
  /** How many top candidates per event are sent to Gemini for re-ranking. */
  llmTopK: number;
  /** Return flights depart this many hours after closing (1.7). */
  returnDepartureWindowHours: [number, number];
  /** Preferred earliest departure on travel day, local hour (1.6). */
  preferredDepartureHour: number;
  trainingEventSize: { idealMin: number; idealMax: number; hardMax: number }; // 2.5/2.6
  firstSoloSize: { ideal: number; softMax: number; hardMax: number }; // 2.11 (soft/hard PROPOSED)
  cohortMaxTrainees: number; // 2.4
  /** Soft monthly cap for Coaches; admin may exceed (4.3). */
  coachMonthlySoftCap: number;
  twoStaffAttendeeThreshold: number; // 5.6
  confidentCoachEvents: number; // 3.8
}

export const defaultRuleConfig: RuleConfig = {
  weights: { allocation: 0.3, travel: 0.35, eligibility: 0.35 },
  llmMaxAdjustment: 0.15,
  llmTopK: 5,
  returnDepartureWindowHours: [4, 5],
  preferredDepartureHour: 17,
  trainingEventSize: { idealMin: 150, idealMax: 450, hardMax: 600 },
  firstSoloSize: { ideal: 500, softMax: 600, hardMax: 650 },
  cohortMaxTrainees: 3,
  coachMonthlySoftCap: 2,
  twoStaffAttendeeThreshold: 800,
  confidentCoachEvents: 10,
};
