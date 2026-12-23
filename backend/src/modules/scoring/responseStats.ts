import { MINUTE_MS, responseMinutes } from "../../utils/time.js";

/** Minutes a company has to answer an enquiry when it set no window of its own. */
export const DEFAULT_SLA_MINUTES = 60;

type EnquiryTimes = { createdAt: Date; firstRespondedAt: Date | null };

/** How quickly a set of enquiries was answered; the same rules for every report and dashboard. */
export class ResponseTally {
	enquiries = 0;
	answered = 0;
	/** Answered inside the company's response window. */
	inTime = 0;
	/** Counted in the response rate: answered, or past the window without an answer. */
	due = 0;
	private totalMinutes = 0;

	add(enquiry: EnquiryTimes, slaMinutes = DEFAULT_SLA_MINUTES, now = Date.now()) {
		this.enquiries++;
		const minutes = responseMinutes(enquiry);
		if (minutes === null) {
			if ((now - enquiry.createdAt.getTime()) / MINUTE_MS > slaMinutes) this.due++;
			return;
		}
		this.due++;
		this.answered++;
		this.totalMinutes += minutes;
		if (minutes <= slaMinutes) this.inTime++;
	}

	get averageMinutes() {
		return this.answered ? Math.round(this.totalMinutes / this.answered) : null;
	}
}

export const tallyResponses = (enquiries: EnquiryTimes[], slaMinutes?: number, now?: number) => {
	const tally = new ResponseTally();
	for (const enquiry of enquiries) tally.add(enquiry, slaMinutes, now);
	return tally;
};
