import type { LeadStage } from "../../../generated/prisma/enums.js";

/** Still being worked on: everything before won or lost. */
export const OPEN_STAGES: LeadStage[] = ["NEW", "CONTACTED", "QUALIFIED", "APPOINTMENT", "NEGOTIATION"];
export const CLOSED_STAGES: LeadStage[] = ["WON", "LOST"];
/** A real opportunity, open or won. */
export const QUALIFIED_STAGES: LeadStage[] = ["QUALIFIED", "APPOINTMENT", "NEGOTIATION", "WON"];
