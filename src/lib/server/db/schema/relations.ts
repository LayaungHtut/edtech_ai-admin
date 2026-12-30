import { relations } from 'drizzle-orm';
import {
	users,
	profiles,
	roles,
	permissions,
	rolePermissions,
	userRoles,
	sessions,
	institutions,
	institutionMemberships
} from './identity';
import {
	curricula,
	academicLevels,
	subjects,
	chapters,
	topics,
	concepts,
	conceptRelationships,
	learningObjectives
} from './academic';
import { classrooms, classroomMemberships, classroomSettings, studentSettings } from './classroom';
import {
	teachingMaterials,
	conceptExplanations,
	mediaAssets,
	misconceptionTags,
	conceptMisconceptions
} from './content';
import {
	assessments,
	assessmentQuestions,
	answerOptions,
	questionConceptMappings,
	assessmentAttempts,
	studentResponses
} from './assessment';
import {
	masteryRecords,
	mistakeRecords,
	practiceSessions,
	practiceResponses,
	retentionSchedules,
	retentionAttempts
} from './learning';
import {
	aiProviderConfigs,
	aiUsageLogs,
	documentImports,
	documentProcessingJobs,
	importReviewItems
} from './platform';

export const usersRelations = relations(users, ({ one, many }) => ({
	profile: one(profiles, { fields: [users.id], references: [profiles.userId] }),
	userRoles: many(userRoles),
	sessions: many(sessions),
	institutionMemberships: many(institutionMemberships),
	classroomMemberships: many(classroomMemberships),
	studentSettings: one(studentSettings, { fields: [users.id], references: [studentSettings.studentId] }),
	masteryRecords: many(masteryRecords)
}));

export const profilesRelations = relations(profiles, ({ one }) => ({
	user: one(users, { fields: [profiles.userId], references: [users.id] })
}));

export const rolesRelations = relations(roles, ({ many }) => ({
	rolePermissions: many(rolePermissions),
	userRoles: many(userRoles)
}));

export const permissionsRelations = relations(permissions, ({ many }) => ({
	rolePermissions: many(rolePermissions)
}));

export const rolePermissionsRelations = relations(rolePermissions, ({ one }) => ({
	role: one(roles, { fields: [rolePermissions.roleId], references: [roles.id] }),
	permission: one(permissions, {
		fields: [rolePermissions.permissionId],
		references: [permissions.id]
	})
}));

export const userRolesRelations = relations(userRoles, ({ one }) => ({
	user: one(users, { fields: [userRoles.userId], references: [users.id] }),
	role: one(roles, { fields: [userRoles.roleId], references: [roles.id] }),
	institution: one(institutions, {
		fields: [userRoles.institutionId],
		references: [institutions.id]
	})
}));

export const sessionsRelations = relations(sessions, ({ one }) => ({
	user: one(users, { fields: [sessions.userId], references: [users.id] })
}));

export const institutionsRelations = relations(institutions, ({ many }) => ({
	memberships: many(institutionMemberships),
	classrooms: many(classrooms),
	curricula: many(curricula)
}));

export const institutionMembershipsRelations = relations(institutionMemberships, ({ one }) => ({
	institution: one(institutions, {
		fields: [institutionMemberships.institutionId],
		references: [institutions.id]
	}),
	user: one(users, { fields: [institutionMemberships.userId], references: [users.id] })
}));

export const curriculaRelations = relations(curricula, ({ one, many }) => ({
	institution: one(institutions, {
		fields: [curricula.institutionId],
		references: [institutions.id]
	}),
	subjects: many(subjects),
	academicLevels: many(academicLevels)
}));

export const academicLevelsRelations = relations(academicLevels, ({ one, many }) => ({
	curriculum: one(curricula, {
		fields: [academicLevels.curriculumId],
		references: [curricula.id]
	}),
	chapters: many(chapters)
}));

export const subjectsRelations = relations(subjects, ({ one, many }) => ({
	curriculum: one(curricula, { fields: [subjects.curriculumId], references: [curricula.id] }),
	chapters: many(chapters)
}));

export const chaptersRelations = relations(chapters, ({ one, many }) => ({
	subject: one(subjects, { fields: [chapters.subjectId], references: [subjects.id] }),
	academicLevel: one(academicLevels, {
		fields: [chapters.academicLevelId],
		references: [academicLevels.id]
	}),
	topics: many(topics)
}));

export const topicsRelations = relations(topics, ({ one, many }) => ({
	chapter: one(chapters, { fields: [topics.chapterId], references: [chapters.id] }),
	concepts: many(concepts)
}));

export const conceptsRelations = relations(concepts, ({ one, many }) => ({
	topic: one(topics, { fields: [concepts.topicId], references: [topics.id] }),
	learningObjectives: many(learningObjectives),
	teachingMaterials: many(teachingMaterials),
	explanations: many(conceptExplanations),
	misconceptions: many(conceptMisconceptions),
	outgoingRelationships: many(conceptRelationships, { relationName: 'sourceConcept' }),
	incomingRelationships: many(conceptRelationships, { relationName: 'targetConcept' }),
	questionMappings: many(questionConceptMappings),
	masteryRecords: many(masteryRecords)
}));

export const conceptRelationshipsRelations = relations(conceptRelationships, ({ one }) => ({
	sourceConcept: one(concepts, {
		fields: [conceptRelationships.sourceConceptId],
		references: [concepts.id],
		relationName: 'sourceConcept'
	}),
	targetConcept: one(concepts, {
		fields: [conceptRelationships.targetConceptId],
		references: [concepts.id],
		relationName: 'targetConcept'
	})
}));

export const learningObjectivesRelations = relations(learningObjectives, ({ one }) => ({
	concept: one(concepts, { fields: [learningObjectives.conceptId], references: [concepts.id] })
}));

export const classroomsRelations = relations(classrooms, ({ one, many }) => ({
	institution: one(institutions, {
		fields: [classrooms.institutionId],
		references: [institutions.id]
	}),
	curriculum: one(curricula, { fields: [classrooms.curriculumId], references: [curricula.id] }),
	memberships: many(classroomMemberships),
	settings: one(classroomSettings, {
		fields: [classrooms.id],
		references: [classroomSettings.classroomId]
	})
}));

export const classroomMembershipsRelations = relations(classroomMemberships, ({ one }) => ({
	classroom: one(classrooms, {
		fields: [classroomMemberships.classroomId],
		references: [classrooms.id]
	}),
	user: one(users, { fields: [classroomMemberships.userId], references: [users.id] })
}));

export const teachingMaterialsRelations = relations(teachingMaterials, ({ one, many }) => ({
	concept: one(concepts, { fields: [teachingMaterials.conceptId], references: [concepts.id] }),
	mediaAssets: many(mediaAssets)
}));

export const conceptExplanationsRelations = relations(conceptExplanations, ({ one }) => ({
	concept: one(concepts, { fields: [conceptExplanations.conceptId], references: [concepts.id] })
}));

export const mediaAssetsRelations = relations(mediaAssets, ({ one }) => ({
	concept: one(concepts, { fields: [mediaAssets.conceptId], references: [concepts.id] }),
	teachingMaterial: one(teachingMaterials, {
		fields: [mediaAssets.teachingMaterialId],
		references: [teachingMaterials.id]
	})
}));

export const conceptMisconceptionsRelations = relations(conceptMisconceptions, ({ one }) => ({
	concept: one(concepts, { fields: [conceptMisconceptions.conceptId], references: [concepts.id] }),
	misconceptionTag: one(misconceptionTags, {
		fields: [conceptMisconceptions.misconceptionTagId],
		references: [misconceptionTags.id]
	})
}));

export const assessmentsRelations = relations(assessments, ({ many }) => ({
	questions: many(assessmentQuestions),
	attempts: many(assessmentAttempts)
}));

export const assessmentQuestionsRelations = relations(assessmentQuestions, ({ one, many }) => ({
	assessment: one(assessments, {
		fields: [assessmentQuestions.assessmentId],
		references: [assessments.id]
	}),
	options: many(answerOptions),
	conceptMappings: many(questionConceptMappings)
}));

export const answerOptionsRelations = relations(answerOptions, ({ one }) => ({
	question: one(assessmentQuestions, {
		fields: [answerOptions.questionId],
		references: [assessmentQuestions.id]
	})
}));

export const questionConceptMappingsRelations = relations(questionConceptMappings, ({ one }) => ({
	question: one(assessmentQuestions, {
		fields: [questionConceptMappings.questionId],
		references: [assessmentQuestions.id]
	}),
	concept: one(concepts, {
		fields: [questionConceptMappings.conceptId],
		references: [concepts.id]
	})
}));

export const assessmentAttemptsRelations = relations(assessmentAttempts, ({ one, many }) => ({
	assessment: one(assessments, {
		fields: [assessmentAttempts.assessmentId],
		references: [assessments.id]
	}),
	student: one(users, { fields: [assessmentAttempts.studentId], references: [users.id] }),
	responses: many(studentResponses)
}));

export const studentResponsesRelations = relations(studentResponses, ({ one }) => ({
	attempt: one(assessmentAttempts, {
		fields: [studentResponses.attemptId],
		references: [assessmentAttempts.id]
	}),
	question: one(assessmentQuestions, {
		fields: [studentResponses.questionId],
		references: [assessmentQuestions.id]
	})
}));

export const masteryRecordsRelations = relations(masteryRecords, ({ one }) => ({
	student: one(users, { fields: [masteryRecords.studentId], references: [users.id] }),
	concept: one(concepts, { fields: [masteryRecords.conceptId], references: [concepts.id] })
}));

export const mistakeRecordsRelations = relations(mistakeRecords, ({ one }) => ({
	student: one(users, { fields: [mistakeRecords.studentId], references: [users.id] }),
	concept: one(concepts, { fields: [mistakeRecords.conceptId], references: [concepts.id] }),
	misconceptionTag: one(misconceptionTags, {
		fields: [mistakeRecords.misconceptionTagId],
		references: [misconceptionTags.id]
	})
}));

export const practiceSessionsRelations = relations(practiceSessions, ({ one, many }) => ({
	student: one(users, { fields: [practiceSessions.studentId], references: [users.id] }),
	responses: many(practiceResponses)
}));

export const practiceResponsesRelations = relations(practiceResponses, ({ one }) => ({
	session: one(practiceSessions, {
		fields: [practiceResponses.sessionId],
		references: [practiceSessions.id]
	})
}));

export const retentionSchedulesRelations = relations(retentionSchedules, ({ one, many }) => ({
	student: one(users, { fields: [retentionSchedules.studentId], references: [users.id] }),
	concept: one(concepts, { fields: [retentionSchedules.conceptId], references: [concepts.id] }),
	attempts: many(retentionAttempts)
}));

export const retentionAttemptsRelations = relations(retentionAttempts, ({ one }) => ({
	schedule: one(retentionSchedules, {
		fields: [retentionAttempts.scheduleId],
		references: [retentionSchedules.id]
	})
}));

export const aiProviderConfigsRelations = relations(aiProviderConfigs, ({ many }) => ({
	usageLogs: many(aiUsageLogs)
}));

export const aiUsageLogsRelations = relations(aiUsageLogs, ({ one }) => ({
	providerConfig: one(aiProviderConfigs, {
		fields: [aiUsageLogs.providerConfigId],
		references: [aiProviderConfigs.id]
	})
}));

export const documentImportsRelations = relations(documentImports, ({ many }) => ({
	jobs: many(documentProcessingJobs),
	reviewItems: many(importReviewItems)
}));

export const documentProcessingJobsRelations = relations(documentProcessingJobs, ({ one }) => ({
	documentImport: one(documentImports, {
		fields: [documentProcessingJobs.importId],
		references: [documentImports.id]
	})
}));

export const importReviewItemsRelations = relations(importReviewItems, ({ one }) => ({
	documentImport: one(documentImports, {
		fields: [importReviewItems.importId],
		references: [documentImports.id]
	})
}));
