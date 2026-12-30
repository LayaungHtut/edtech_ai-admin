// See https://svelte.dev/docs/kit/types#app.d.ts
// for information about these interfaces
declare global {
	namespace App {
		interface UserRoleSummary {
			slug: string;
			name: string;
			scope: 'admin' | 'teacher' | 'student';
			hierarchyRank: number;
			institutionId: string | null;
		}

		interface AuthenticatedUser {
			id: string;
			email: string;
			status: 'active' | 'suspended' | 'pending_verification' | 'deactivated';
			firstName: string;
			lastName: string;
			displayName: string;
			avatarUrl: string | null;
			roles: UserRoleSummary[];
			permissions: string[];
			maxRoleRank: number;
		}

		interface ActiveSession {
			id: string;
			userId: string;
			appScope: 'admin' | 'teacher' | 'student';
			expiresAt: Date;
		}

		interface Error {
			code?: string;
			correlationId?: string;
		}

		interface Locals {
			correlationId: string;
			user: AuthenticatedUser | null;
			session: ActiveSession | null;
			clientIp: string;
			userAgent: string;
		}
	}
}

export {};
