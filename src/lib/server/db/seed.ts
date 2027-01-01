import { config } from 'dotenv';
import { neon } from '@neondatabase/serverless';

config({ path: new URL('../../../../.env', import.meta.url) });
import { drizzle } from 'drizzle-orm/neon-http';
import { eq } from 'drizzle-orm';
import * as schema from './schema';
import { hashPassword } from '../auth/password';
import { SYSTEM_ROLE_SLUGS } from '../auth/rbac';
import { bootstrapSystemMetadata } from './seed-system';
import { seedMilestone1MmG12Ch05 } from './seed-milestone1-mm-g12-ch05';

/**
 * DEVELOPMENT-ONLY seed script.
 * Strictly refuses to run when NODE_ENV === 'production'.
 */
async function runDevSeed() {
	if (process.env.NODE_ENV === 'production') {
		throw new Error('Refusing to run development seed script in production environment.');
	}

	const databaseUrl = process.env.DATABASE_URL;
	if (!databaseUrl) throw new Error('DATABASE_URL is not set');

	await bootstrapSystemMetadata();
	const db = drizzle(neon(databaseUrl), { schema });

	const devPasswordHash = await hashPassword('AdminDev#2026!');

	// 1. Seed sample institution
	const [inst] = await db
		.insert(schema.institutions)
		.values({
			name: 'Horizon STEM Academy',
			slug: 'horizon-stem-academy',
			type: 'academy',
			status: 'active',
			country: 'US',
			timezone: 'America/New_York',
			contactEmail: 'admin@horizon-stem.example.edu'
		})
		.onConflictDoNothing({ target: schema.institutions.slug })
		.returning();

	const institution =
		inst ??
		(await db
			.select()
			.from(schema.institutions)
			.where(eq(schema.institutions.slug, 'horizon-stem-academy'))
			.limit(1))[0];

	// 2. Seed sample admin, curriculum manager, teacher, and student users
	const sampleUsers = [
		{
			email: 'superadmin@edtech.local',
			firstName: 'Avery',
			lastName: 'Chen',
			displayName: 'Avery Chen (Super Admin)',
			roleSlug: SYSTEM_ROLE_SLUGS.SUPER_ADMIN
		},
		{
			email: 'curriculum@edtech.local',
			firstName: 'Maya',
			lastName: 'Patel',
			displayName: 'Maya Patel (Curriculum Manager)',
			roleSlug: SYSTEM_ROLE_SLUGS.CURRICULUM_MANAGER
		},
		{
			email: 'teacher@edtech.local',
			firstName: 'Daniel',
			lastName: 'Brooks',
			displayName: 'Daniel Brooks',
			roleSlug: SYSTEM_ROLE_SLUGS.TEACHER
		},
		{
			email: 'student@edtech.local',
			firstName: 'Lina',
			lastName: 'Morales',
			displayName: 'Lina Morales',
			roleSlug: SYSTEM_ROLE_SLUGS.STUDENT
		}
	];

	const allRoles = await db.select().from(schema.roles);
	const roleBySlug = new Map(allRoles.map((r) => [r.slug, r.id]));
	const userIdByEmail = new Map<string, string>();

	for (const u of sampleUsers) {
		const [existing] = await db
			.select()
			.from(schema.users)
			.where(eq(schema.users.email, u.email))
			.limit(1);

		let userId = existing?.id;
		if (!userId) {
			const [created] = await db
				.insert(schema.users)
				.values({
					email: u.email,
					passwordHash: devPasswordHash,
					status: 'active',
					emailVerifiedAt: new Date()
				})
				.returning({ id: schema.users.id });
			userId = created.id;

			await db.insert(schema.profiles).values({
				userId,
				firstName: u.firstName,
				lastName: u.lastName,
				displayName: u.displayName
			});
		}

		userIdByEmail.set(u.email, userId);

		const roleId = roleBySlug.get(u.roleSlug);
		if (roleId) {
			await db
				.insert(schema.userRoles)
				.values({ userId, roleId, institutionId: institution?.id ?? null })
				.onConflictDoNothing();
		}

		if (institution) {
			const memberRole =
				u.roleSlug === SYSTEM_ROLE_SLUGS.TEACHER
					? 'teacher'
					: u.roleSlug === SYSTEM_ROLE_SLUGS.STUDENT
						? 'student'
						: 'institution_admin';
			await db
				.insert(schema.institutionMemberships)
				.values({ institutionId: institution.id, userId, memberRole, status: 'active' })
				.onConflictDoNothing();
		}
	}

	const adminId = userIdByEmail.get('superadmin@edtech.local')!;

	// 3. Seed sample Curriculum -> Subject -> Academic Level -> Chapter -> Topic -> Concepts
	const [curr] = await db
		.insert(schema.curricula)
		.values({
			code: 'STEM-MATH-2026',
			name: 'Foundational Algebra & Quantitative Reasoning',
			description: 'Canonical secondary mathematics curriculum with concept DAG and 5 teaching modes.',
			status: 'published',
			version: 1,
			publishedAt: new Date(),
			publishedBy: adminId,
			createdBy: adminId
		})
		.onConflictDoNothing({ target: schema.curricula.code })
		.returning();

	if (curr) {
		const [level] = await db
			.insert(schema.academicLevels)
			.values({
				curriculumId: curr.id,
				code: 'G9',
				name: 'Grade 9',
				sortOrder: 1,
				ageMin: 14,
				ageMax: 15
			})
			.returning();

		const [subject] = await db
			.insert(schema.subjects)
			.values({
				curriculumId: curr.id,
				code: 'ALG1',
				name: 'Algebra I',
				description: 'Linear equations, inequalities, and functions',
				colorHex: '#4F46E5',
				sortOrder: 1,
				status: 'published'
			})
			.returning();

		const [chapter] = await db
			.insert(schema.chapters)
			.values({
				subjectId: subject.id,
				academicLevelId: level.id,
				code: 'CH-1',
				title: 'Linear Relationships & Equations',
				description: 'Core equation solving and slope-intercept reasoning',
				sortOrder: 1,
				status: 'published'
			})
			.returning();

		const [topic] = await db
			.insert(schema.topics)
			.values({
				chapterId: chapter.id,
				code: 'TOP-1.1',
				title: 'Solving One-Variable Linear Equations',
				sortOrder: 1,
				status: 'published'
			})
			.returning();

		const [c1, c2, c3] = await db
			.insert(schema.concepts)
			.values([
				{
					topicId: topic.id,
					code: 'ALG-101',
					name: 'Inverse Operations',
					slug: 'inverse-operations',
					description: 'Using addition/subtraction and multiplication/division to isolate a variable.',
					difficulty: 'foundational',
					estimatedMinutes: 20,
					status: 'published',
					publishedAt: new Date(),
					createdBy: adminId
				},
				{
					topicId: topic.id,
					code: 'ALG-102',
					name: 'Two-Step Linear Equations',
					slug: 'two-step-linear-equations',
					description: 'Solving equations of the form ax + b = c by undoing operations in reverse order.',
					difficulty: 'intermediate',
					estimatedMinutes: 30,
					status: 'published',
					publishedAt: new Date(),
					createdBy: adminId
				},
				{
					topicId: topic.id,
					code: 'ALG-103',
					name: 'Slope-Intercept Form',
					slug: 'slope-intercept-form',
					description: 'Interpreting y = mx + b as rate of change and initial value.',
					difficulty: 'intermediate',
					estimatedMinutes: 35,
					status: 'published',
					publishedAt: new Date(),
					createdBy: adminId
				}
			])
			.returning();

		await db.insert(schema.conceptRelationships).values([
			{
				sourceConceptId: c1.id,
				targetConceptId: c2.id,
				relationshipType: 'PREREQUISITE',
				strength: '1.00',
				createdBy: adminId
			},
			{
				sourceConceptId: c2.id,
				targetConceptId: c3.id,
				relationshipType: 'BUILDS_UPON',
				strength: '0.90',
				createdBy: adminId
			}
		]);

		await db.insert(schema.teachingMaterials).values([
			{
				conceptId: c2.id,
				teachingMode: 'step_by_step',
				contentFormat: 'markdown',
				title: 'Solving ax + b = c in Two Steps',
				bodyMarkdown: '1. Undo addition/subtraction first.\n2. Undo multiplication/division second.\n3. Substitute back to verify.',
				sourceScope: 'canonical',
				status: 'published',
				authorId: adminId,
				publishedAt: new Date()
			},
			{
				conceptId: c2.id,
				teachingMode: 'real_life_examples',
				contentFormat: 'markdown',
				title: 'Taxi Fare & Hourly Tutoring Costs',
				bodyMarkdown: 'A flat booking fee ($b$) plus a per-mile rate ($a$) models $ax + b = c$.',
				sourceScope: 'canonical',
				status: 'published',
				authorId: adminId,
				publishedAt: new Date()
			}
		]);
	}

	await seedMilestone1MmG12Ch05(adminId);

	console.log('Development seed completed successfully.');
	console.log('Dev login: superadmin@edtech.local / AdminDev#2026!');
}

runDevSeed()
	.then(() => process.exit(0))
	.catch((err) => {
		console.error('Dev seed failed:', err);
		process.exit(1);
	});
