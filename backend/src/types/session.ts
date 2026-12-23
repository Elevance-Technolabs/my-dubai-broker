import type { UserRole } from "../../generated/prisma/enums.js";

/** The signed-in user, as better-auth returns it with our extra fields. */
export type SessionUser = {
	id: string;
	name: string;
	email: string;
	image?: string | null;
	role: UserRole;
	companyId?: string | null;
};

export type SessionInfo = { expiresAt: Date | string };

declare global {
	namespace Express {
		interface Request {
			/** Set by requireAuth; only read it on routes behind that middleware. */
			user: SessionUser;
			session?: SessionInfo;
		}
	}
}
