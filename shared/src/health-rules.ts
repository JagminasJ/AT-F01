export interface HealthRuleDefinition {
  id: string;
  name: string;
  description: string;
}

export const HEALTH_RULES: HealthRuleDefinition[] = [
  {
    id: "status_accurate",
    name: "Status Is 100% Accurate",
    description:
      "Status reflects the true, current state of work. No outdated, placeholder, or assumed statuses.",
  },
  {
    id: "no_past_due",
    name: "No Past-Due Work",
    description:
      "No ticket carries an expired due date. Due dates reflect realistic next action timing.",
  },
  {
    id: "clear_next_step",
    name: "Clear, Specific Next Step",
    description:
      'A documented next action is written in the ticket. Vague notes ("follow up," "check later") are unacceptable.',
  },
  {
    id: "scheduling_correct",
    name: "Scheduling Is Correct",
    description:
      "No appointment or service call remains scheduled in the past. Future appointments properly scheduled when required.",
  },
  {
    id: "time_entered_same_day",
    name: "Time Is Entered Same Day",
    description:
      "All time worked is entered before end of day. Time entries accurately reflect work performed.",
  },
];
