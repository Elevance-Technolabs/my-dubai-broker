import type { Prisma } from "../../../generated/prisma/client.js";
import { ApprovalStatus, PublicationStatus } from "../../../generated/prisma/enums.js";

const { DRAFT, SUBMITTED, PENDING_REVIEW, CHANGES_REQUIRED, APPROVED, REJECTED } = ApprovalStatus;
const { LIVE, SOLD_OUT, DELETED } = PublicationStatus;

const ANY_APPROVAL = Object.values(ApprovalStatus);
const NOT_DELETED = Object.values(PublicationStatus).filter((status) => status !== DELETED);
const OFF_THE_WEBSITE = NOT_DELETED.filter((status) => status !== LIVE && status !== SOLD_OUT);

type State = { approval: ApprovalStatus[]; publication: PublicationStatus[] };

/** The tabs of the company's listing pages: review and website status as one state. */
const STATES = {
	ACTIVE: { approval: ANY_APPROVAL, publication: NOT_DELETED },
	DRAFT: { approval: [DRAFT], publication: NOT_DELETED },
	PENDING: { approval: [SUBMITTED, PENDING_REVIEW], publication: NOT_DELETED },
	CHANGES_REQUIRED: { approval: [CHANGES_REQUIRED], publication: NOT_DELETED },
	LIVE: { approval: [APPROVED], publication: [LIVE] },
	UNPUBLISHED: { approval: [APPROVED], publication: OFF_THE_WEBSITE },
	SOLD_OUT: { approval: [APPROVED], publication: [SOLD_OUT] },
	REJECTED: { approval: [REJECTED], publication: NOT_DELETED },
	DELETED: { approval: ANY_APPROVAL, publication: [DELETED] },
} satisfies Record<string, State>;

export type ListingState = keyof typeof STATES;
export const LISTING_STATES = Object.keys(STATES) as ListingState[];

export const inState = (state: ListingState): Prisma.ListingWhereInput => ({
	approvalStatus: { in: STATES[state].approval },
	publicationStatus: { in: STATES[state].publication },
});

type StatusGroup = { approvalStatus: ApprovalStatus; publicationStatus: PublicationStatus; _count: number };

/** How many listings are in each state, from their numbers per pair of statuses. */
export const countStates = (groups: StatusGroup[]) => {
	const countOf = ({ approval, publication }: State) =>
		groups
			.filter((group) => approval.includes(group.approvalStatus) && publication.includes(group.publicationStatus))
			.reduce((sum, group) => sum + group._count, 0);
	return Object.fromEntries(LISTING_STATES.map((state) => [state, countOf(STATES[state])])) as Record<
		ListingState,
		number
	>;
};
