-- Canonical Non-Destructive Migration 0002:
-- Chapter Learning Flow (Foundation -> Pass -> Maze), Source Traceability,
-- Mathematical Reasoning Model, Classification Reports, Proposals & Recheck Queue.
-- Prepared by Admin (canonical schema owner). Apply only after staging verification.

CREATE TYPE "public"."feedback_release_policy" AS ENUM('after_submission', 'after_grading', 'after_due_date', 'never_keys');--> statement-breakpoint
CREATE TYPE "public"."foundation_change_policy" AS ENUM('preserve_existing_passes', 'invalidate_on_version_bump', 'reevaluate_on_threshold_increase');--> statement-breakpoint
CREATE TYPE "public"."classroom_transfer_policy" AS ENUM('portable_same_curriculum', 'reverify_target_classroom');--> statement-breakpoint
CREATE TYPE "public"."source_extraction_state" AS ENUM('uploaded', 'extracting', 'extracted', 'failed');--> statement-breakpoint
CREATE TYPE "public"."source_review_state" AS ENUM('unreviewed', 'in_review', 'verified', 'rejected');--> statement-breakpoint
CREATE TYPE "public"."source_locator_item_type" AS ENUM('definition', 'theorem', 'example', 'exercise', 'worked_solution', 'teacher_extension');--> statement-breakpoint
CREATE TYPE "public"."source_provenance_origin" AS ENUM('extracted', 'human_verified', 'teacher_authored');--> statement-breakpoint
CREATE TYPE "public"."reasoning_model_scope" AS ENUM('global', 'classroom');--> statement-breakpoint
CREATE TYPE "public"."reasoning_model_version_status" AS ENUM('draft', 'published', 'archived');--> statement-breakpoint
CREATE TYPE "public"."reasoning_node_kind" AS ENUM('principle', 'method', 'condition', 'constraint', 'strategy');--> statement-breakpoint
CREATE TYPE "public"."reasoning_node_review_state" AS ENUM('draft', 'proposed', 'approved', 'rejected', 'superseded');--> statement-breakpoint
CREATE TYPE "public"."reasoning_edge_type" AS ENUM('derived_from', 'requires', 'tested_by', 'applies_with', 'refines', 'contrasts_with');--> statement-breakpoint
CREATE TYPE "public"."classification_coverage" AS ENUM('represented', 'partly_represented', 'insufficient_information');--> statement-breakpoint
CREATE TYPE "public"."classification_origin" AS ENUM('ai_generated', 'manually_verified', 'human_authored');--> statement-breakpoint
CREATE TYPE "public"."proposal_change_type" AS ENUM('no_change', 'add_node', 'revise_node', 'link_nodes', 'merge_nodes', 'retire_node', 'add_terminal_path');--> statement-breakpoint
CREATE TYPE "public"."proposal_status" AS ENUM('pending', 'approved', 'rejected', 'revision_requested', 'no_change_needed', 'stale_conflict');--> statement-breakpoint
CREATE TYPE "public"."recheck_reason" AS ENUM('direct_node_change', 'dependent_path_change', 'new_branch_candidate', 'model_regression');--> statement-breakpoint
CREATE TYPE "public"."recheck_status" AS ENUM('pending', 'in_progress', 'completed', 'dismissed');--> statement-breakpoint

ALTER TABLE "assessments" ADD COLUMN "version" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "assessment_questions" ADD COLUMN "version" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "assessment_attempts" ADD COLUMN "assessment_version" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "assessment_attempts" ADD COLUMN "question_snapshot_json" jsonb;--> statement-breakpoint

CREATE TABLE "assessment_question_revisions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"question_id" uuid NOT NULL,
	"revision_number" integer NOT NULL,
	"question_type" "question_type" NOT NULL,
	"prompt_markdown" text NOT NULL,
	"solution_markdown" text,
	"options_snapshot_json" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"source_locator_id" uuid,
	"change_rationale" text,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint

CREATE TABLE "chapter_assessment_configs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"chapter_id" uuid NOT NULL,
	"curriculum_id" uuid,
	"classroom_id" uuid,
	"foundation_assessment_id" uuid NOT NULL,
	"foundation_assessment_version" integer DEFAULT 1 NOT NULL,
	"maze_assessment_id" uuid NOT NULL,
	"maze_assessment_version" integer DEFAULT 1 NOT NULL,
	"pass_threshold_pct" numeric(5, 2),
	"max_foundation_attempts" integer,
	"retry_cooldown_minutes" integer DEFAULT 0 NOT NULL,
	"available_from" timestamp with time zone,
	"available_until" timestamp with time zone,
	"feedback_release_policy" "feedback_release_policy" DEFAULT 'after_submission' NOT NULL,
	"foundation_change_policy" "foundation_change_policy" DEFAULT 'preserve_existing_passes' NOT NULL,
	"classroom_transfer_policy" "classroom_transfer_policy" DEFAULT 'reverify_target_classroom' NOT NULL,
	"publication_status" "lifecycle_status" DEFAULT 'draft' NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"published_at" timestamp with time zone,
	"published_by" uuid,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint

CREATE TABLE "source_documents" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"source_code" text NOT NULL,
	"revision" integer DEFAULT 1 NOT NULL,
	"document_import_id" uuid,
	"media_asset_id" uuid,
	"storage_reference" text NOT NULL,
	"sha256_checksum" text NOT NULL,
	"original_filename" text NOT NULL,
	"title" text NOT NULL,
	"edition" text,
	"publisher" text,
	"isbn" text,
	"metadata_verified" boolean DEFAULT false NOT NULL,
	"page_count" integer,
	"extraction_state" "source_extraction_state" DEFAULT 'uploaded' NOT NULL,
	"review_state" "source_review_state" DEFAULT 'unreviewed' NOT NULL,
	"institution_id" uuid,
	"classroom_id" uuid,
	"uploaded_by" uuid NOT NULL,
	"reviewed_by" uuid,
	"reviewed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint

CREATE TABLE "source_locators" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"source_document_id" uuid NOT NULL,
	"source_revision" integer DEFAULT 1 NOT NULL,
	"pdf_page_index" integer NOT NULL,
	"printed_page_label" text,
	"chapter_label" text,
	"section_label" text,
	"item_type" "source_locator_item_type" DEFAULT 'exercise' NOT NULL,
	"exercise_label" text,
	"question_label" text,
	"subquestion_label" text,
	"extracted_excerpt" text,
	"corrected_excerpt" text,
	"provenance_origin" "source_provenance_origin" DEFAULT 'extracted' NOT NULL,
	"verified_by" uuid,
	"verified_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint

CREATE TABLE "reasoning_models" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" text NOT NULL,
	"title" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"scope" "reasoning_model_scope" DEFAULT 'global' NOT NULL,
	"curriculum_id" uuid,
	"subject_id" uuid,
	"classroom_id" uuid,
	"current_published_version_id" uuid,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint

CREATE TABLE "reasoning_model_versions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"model_id" uuid NOT NULL,
	"version_number" integer NOT NULL,
	"parent_version_id" uuid,
	"status" "reasoning_model_version_status" DEFAULT 'draft' NOT NULL,
	"change_summary" text DEFAULT '' NOT NULL,
	"published_by" uuid,
	"published_at" timestamp with time zone,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint

CREATE TABLE "reasoning_node_revisions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"stable_node_id" text NOT NULL,
	"model_version_id" uuid NOT NULL,
	"revision_label" text NOT NULL,
	"title" text NOT NULL,
	"kind" "reasoning_node_kind" NOT NULL,
	"definition" text NOT NULL,
	"applies_when_json" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"does_not_apply_when_json" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"recognition_prompt" text,
	"choices_json" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"allows_terminal_classification" boolean DEFAULT false NOT NULL,
	"source_refs_json" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"review_state" "reasoning_node_review_state" DEFAULT 'draft' NOT NULL,
	"change_reason" text DEFAULT '' NOT NULL,
	"reviewed_by" uuid,
	"reviewed_at" timestamp with time zone,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint

CREATE TABLE "reasoning_node_relationships" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"model_version_id" uuid NOT NULL,
	"source_stable_node_id" text NOT NULL,
	"target_stable_node_id" text NOT NULL,
	"relationship_type" "reasoning_edge_type" NOT NULL,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint

CREATE TABLE "question_classification_reports" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"question_id" uuid NOT NULL,
	"question_revision_id" uuid NOT NULL,
	"model_id" uuid NOT NULL,
	"model_version_id" uuid NOT NULL,
	"source_locator_id" uuid,
	"origin" "classification_origin" DEFAULT 'ai_generated' NOT NULL,
	"ai_provider" "ai_provider",
	"ai_model_id" text,
	"ai_usage_log_id" uuid,
	"extracted_conditions_json" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"applied_nodes_json" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"decision_path_json" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"worked_check_markdown" text,
	"coverage_status" "classification_coverage" NOT NULL,
	"coverage_explanation" text NOT NULL,
	"identified_gaps_json" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"is_outdated" boolean DEFAULT false NOT NULL,
	"outdated_reason" text,
	"outdated_since_version_id" uuid,
	"review_state" "reasoning_node_review_state" DEFAULT 'draft' NOT NULL,
	"reviewed_by" uuid,
	"reviewed_at" timestamp with time zone,
	"reviewer_comment" text,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint

CREATE TABLE "classification_node_links" (
	"report_id" uuid NOT NULL,
	"node_revision_id" uuid NOT NULL,
	"stable_node_id" text NOT NULL,
	"source_locator_id" uuid,
	"justification" text DEFAULT '' NOT NULL,
	CONSTRAINT "classification_node_links_report_id_node_revision_id_pk" PRIMARY KEY("report_id","node_revision_id")
);--> statement-breakpoint

CREATE TABLE "reasoning_model_proposals" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"model_id" uuid NOT NULL,
	"base_model_version_id" uuid NOT NULL,
	"source_report_id" uuid,
	"scope" "reasoning_model_scope" DEFAULT 'global' NOT NULL,
	"classroom_id" uuid,
	"change_type" "proposal_change_type" NOT NULL,
	"proposed_changes_json" jsonb NOT NULL,
	"mathematical_rationale" text NOT NULL,
	"supporting_source_locator_id" uuid,
	"impact_summary_json" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"status" "proposal_status" DEFAULT 'pending' NOT NULL,
	"proposed_by" uuid,
	"reviewed_by" uuid,
	"reviewed_at" timestamp with time zone,
	"reviewer_comment" text,
	"published_version_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint

CREATE TABLE "classification_recheck_queue" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"report_id" uuid NOT NULL,
	"question_id" uuid NOT NULL,
	"previous_model_version_id" uuid NOT NULL,
	"new_model_version_id" uuid NOT NULL,
	"proposal_id" uuid,
	"recheck_reason" "recheck_reason" NOT NULL,
	"status" "recheck_status" DEFAULT 'pending' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"resolved_at" timestamp with time zone,
	"resolved_by" uuid
);--> statement-breakpoint

ALTER TABLE "assessment_question_revisions" ADD CONSTRAINT "assessment_question_revisions_question_id_assessment_questions_id_fk" FOREIGN KEY ("question_id") REFERENCES "public"."assessment_questions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "assessment_question_revisions" ADD CONSTRAINT "assessment_question_revisions_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "chapter_assessment_configs" ADD CONSTRAINT "chapter_assessment_configs_chapter_id_chapters_id_fk" FOREIGN KEY ("chapter_id") REFERENCES "public"."chapters"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "chapter_assessment_configs" ADD CONSTRAINT "chapter_assessment_configs_curriculum_id_curricula_id_fk" FOREIGN KEY ("curriculum_id") REFERENCES "public"."curricula"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "chapter_assessment_configs" ADD CONSTRAINT "chapter_assessment_configs_classroom_id_classrooms_id_fk" FOREIGN KEY ("classroom_id") REFERENCES "public"."classrooms"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "chapter_assessment_configs" ADD CONSTRAINT "chapter_assessment_configs_foundation_assessment_id_assessments_id_fk" FOREIGN KEY ("foundation_assessment_id") REFERENCES "public"."assessments"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "chapter_assessment_configs" ADD CONSTRAINT "chapter_assessment_configs_maze_assessment_id_assessments_id_fk" FOREIGN KEY ("maze_assessment_id") REFERENCES "public"."assessments"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "chapter_assessment_configs" ADD CONSTRAINT "chapter_assessment_configs_published_by_users_id_fk" FOREIGN KEY ("published_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "chapter_assessment_configs" ADD CONSTRAINT "chapter_assessment_configs_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "source_documents" ADD CONSTRAINT "source_documents_document_import_id_document_imports_id_fk" FOREIGN KEY ("document_import_id") REFERENCES "public"."document_imports"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "source_documents" ADD CONSTRAINT "source_documents_media_asset_id_media_assets_id_fk" FOREIGN KEY ("media_asset_id") REFERENCES "public"."media_assets"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "source_documents" ADD CONSTRAINT "source_documents_institution_id_institutions_id_fk" FOREIGN KEY ("institution_id") REFERENCES "public"."institutions"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "source_documents" ADD CONSTRAINT "source_documents_classroom_id_classrooms_id_fk" FOREIGN KEY ("classroom_id") REFERENCES "public"."classrooms"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "source_documents" ADD CONSTRAINT "source_documents_uploaded_by_users_id_fk" FOREIGN KEY ("uploaded_by") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "source_documents" ADD CONSTRAINT "source_documents_reviewed_by_users_id_fk" FOREIGN KEY ("reviewed_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "source_locators" ADD CONSTRAINT "source_locators_source_document_id_source_documents_id_fk" FOREIGN KEY ("source_document_id") REFERENCES "public"."source_documents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "source_locators" ADD CONSTRAINT "source_locators_verified_by_users_id_fk" FOREIGN KEY ("verified_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reasoning_models" ADD CONSTRAINT "reasoning_models_curriculum_id_curricula_id_fk" FOREIGN KEY ("curriculum_id") REFERENCES "public"."curricula"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reasoning_models" ADD CONSTRAINT "reasoning_models_subject_id_subjects_id_fk" FOREIGN KEY ("subject_id") REFERENCES "public"."subjects"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reasoning_models" ADD CONSTRAINT "reasoning_models_classroom_id_classrooms_id_fk" FOREIGN KEY ("classroom_id") REFERENCES "public"."classrooms"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reasoning_models" ADD CONSTRAINT "reasoning_models_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reasoning_model_versions" ADD CONSTRAINT "reasoning_model_versions_model_id_reasoning_models_id_fk" FOREIGN KEY ("model_id") REFERENCES "public"."reasoning_models"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reasoning_model_versions" ADD CONSTRAINT "reasoning_model_versions_published_by_users_id_fk" FOREIGN KEY ("published_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reasoning_model_versions" ADD CONSTRAINT "reasoning_model_versions_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reasoning_node_revisions" ADD CONSTRAINT "reasoning_node_revisions_model_version_id_reasoning_model_versions_id_fk" FOREIGN KEY ("model_version_id") REFERENCES "public"."reasoning_model_versions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reasoning_node_revisions" ADD CONSTRAINT "reasoning_node_revisions_reviewed_by_users_id_fk" FOREIGN KEY ("reviewed_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reasoning_node_revisions" ADD CONSTRAINT "reasoning_node_revisions_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reasoning_node_relationships" ADD CONSTRAINT "reasoning_node_relationships_model_version_id_reasoning_model_versions_id_fk" FOREIGN KEY ("model_version_id") REFERENCES "public"."reasoning_model_versions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "question_classification_reports" ADD CONSTRAINT "question_classification_reports_question_id_assessment_questions_id_fk" FOREIGN KEY ("question_id") REFERENCES "public"."assessment_questions"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "question_classification_reports" ADD CONSTRAINT "question_classification_reports_question_revision_id_assessment_question_revisions_id_fk" FOREIGN KEY ("question_revision_id") REFERENCES "public"."assessment_question_revisions"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "question_classification_reports" ADD CONSTRAINT "question_classification_reports_model_id_reasoning_models_id_fk" FOREIGN KEY ("model_id") REFERENCES "public"."reasoning_models"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "question_classification_reports" ADD CONSTRAINT "question_classification_reports_model_version_id_reasoning_model_versions_id_fk" FOREIGN KEY ("model_version_id") REFERENCES "public"."reasoning_model_versions"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "question_classification_reports" ADD CONSTRAINT "question_classification_reports_source_locator_id_source_locators_id_fk" FOREIGN KEY ("source_locator_id") REFERENCES "public"."source_locators"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "question_classification_reports" ADD CONSTRAINT "question_classification_reports_ai_usage_log_id_ai_usage_logs_id_fk" FOREIGN KEY ("ai_usage_log_id") REFERENCES "public"."ai_usage_logs"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "question_classification_reports" ADD CONSTRAINT "question_classification_reports_outdated_since_version_id_reasoning_model_versions_id_fk" FOREIGN KEY ("outdated_since_version_id") REFERENCES "public"."reasoning_model_versions"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "question_classification_reports" ADD CONSTRAINT "question_classification_reports_reviewed_by_users_id_fk" FOREIGN KEY ("reviewed_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "question_classification_reports" ADD CONSTRAINT "question_classification_reports_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "classification_node_links" ADD CONSTRAINT "classification_node_links_report_id_question_classification_reports_id_fk" FOREIGN KEY ("report_id") REFERENCES "public"."question_classification_reports"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "classification_node_links" ADD CONSTRAINT "classification_node_links_node_revision_id_reasoning_node_revisions_id_fk" FOREIGN KEY ("node_revision_id") REFERENCES "public"."reasoning_node_revisions"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "classification_node_links" ADD CONSTRAINT "classification_node_links_source_locator_id_source_locators_id_fk" FOREIGN KEY ("source_locator_id") REFERENCES "public"."source_locators"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reasoning_model_proposals" ADD CONSTRAINT "reasoning_model_proposals_model_id_reasoning_models_id_fk" FOREIGN KEY ("model_id") REFERENCES "public"."reasoning_models"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reasoning_model_proposals" ADD CONSTRAINT "reasoning_model_proposals_base_model_version_id_reasoning_model_versions_id_fk" FOREIGN KEY ("base_model_version_id") REFERENCES "public"."reasoning_model_versions"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reasoning_model_proposals" ADD CONSTRAINT "reasoning_model_proposals_source_report_id_question_classification_reports_id_fk" FOREIGN KEY ("source_report_id") REFERENCES "public"."question_classification_reports"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reasoning_model_proposals" ADD CONSTRAINT "reasoning_model_proposals_classroom_id_classrooms_id_fk" FOREIGN KEY ("classroom_id") REFERENCES "public"."classrooms"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reasoning_model_proposals" ADD CONSTRAINT "reasoning_model_proposals_supporting_source_locator_id_source_locators_id_fk" FOREIGN KEY ("supporting_source_locator_id") REFERENCES "public"."source_locators"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reasoning_model_proposals" ADD CONSTRAINT "reasoning_model_proposals_proposed_by_users_id_fk" FOREIGN KEY ("proposed_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reasoning_model_proposals" ADD CONSTRAINT "reasoning_model_proposals_reviewed_by_users_id_fk" FOREIGN KEY ("reviewed_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reasoning_model_proposals" ADD CONSTRAINT "reasoning_model_proposals_published_version_id_reasoning_model_versions_id_fk" FOREIGN KEY ("published_version_id") REFERENCES "public"."reasoning_model_versions"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "classification_recheck_queue" ADD CONSTRAINT "classification_recheck_queue_report_id_question_classification_reports_id_fk" FOREIGN KEY ("report_id") REFERENCES "public"."question_classification_reports"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "classification_recheck_queue" ADD CONSTRAINT "classification_recheck_queue_question_id_assessment_questions_id_fk" FOREIGN KEY ("question_id") REFERENCES "public"."assessment_questions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "classification_recheck_queue" ADD CONSTRAINT "classification_recheck_queue_previous_model_version_id_reasoning_model_versions_id_fk" FOREIGN KEY ("previous_model_version_id") REFERENCES "public"."reasoning_model_versions"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "classification_recheck_queue" ADD CONSTRAINT "classification_recheck_queue_new_model_version_id_reasoning_model_versions_id_fk" FOREIGN KEY ("new_model_version_id") REFERENCES "public"."reasoning_model_versions"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "classification_recheck_queue" ADD CONSTRAINT "classification_recheck_queue_proposal_id_reasoning_model_proposals_id_fk" FOREIGN KEY ("proposal_id") REFERENCES "public"."reasoning_model_proposals"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "classification_recheck_queue" ADD CONSTRAINT "classification_recheck_queue_resolved_by_users_id_fk" FOREIGN KEY ("resolved_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint

CREATE UNIQUE INDEX "assessment_question_revisions_q_rev_uq" ON "assessment_question_revisions" USING btree ("question_id","revision_number");--> statement-breakpoint
CREATE INDEX "assessment_question_revisions_q_idx" ON "assessment_question_revisions" USING btree ("question_id");--> statement-breakpoint
CREATE UNIQUE INDEX "chapter_assessment_configs_chapter_classroom_uq" ON "chapter_assessment_configs" USING btree ("chapter_id","classroom_id");--> statement-breakpoint
CREATE INDEX "chapter_assessment_configs_chapter_status_idx" ON "chapter_assessment_configs" USING btree ("chapter_id","publication_status");--> statement-breakpoint
CREATE INDEX "chapter_assessment_configs_foundation_idx" ON "chapter_assessment_configs" USING btree ("foundation_assessment_id");--> statement-breakpoint
CREATE INDEX "chapter_assessment_configs_maze_idx" ON "chapter_assessment_configs" USING btree ("maze_assessment_id");--> statement-breakpoint
CREATE UNIQUE INDEX "source_documents_code_rev_uq" ON "source_documents" USING btree ("source_code","revision");--> statement-breakpoint
CREATE INDEX "source_documents_checksum_idx" ON "source_documents" USING btree ("sha256_checksum");--> statement-breakpoint
CREATE INDEX "source_documents_review_idx" ON "source_documents" USING btree ("review_state","extraction_state");--> statement-breakpoint
CREATE INDEX "source_locators_doc_page_idx" ON "source_locators" USING btree ("source_document_id","pdf_page_index");--> statement-breakpoint
CREATE INDEX "source_locators_item_type_idx" ON "source_locators" USING btree ("item_type");--> statement-breakpoint
CREATE UNIQUE INDEX "reasoning_models_code_uq" ON "reasoning_models" USING btree ("code");--> statement-breakpoint
CREATE INDEX "reasoning_models_scope_idx" ON "reasoning_models" USING btree ("scope","classroom_id");--> statement-breakpoint
CREATE UNIQUE INDEX "reasoning_model_versions_model_num_uq" ON "reasoning_model_versions" USING btree ("model_id","version_number");--> statement-breakpoint
CREATE INDEX "reasoning_model_versions_status_idx" ON "reasoning_model_versions" USING btree ("model_id","status");--> statement-breakpoint
CREATE UNIQUE INDEX "reasoning_node_revisions_ver_stable_uq" ON "reasoning_node_revisions" USING btree ("model_version_id","stable_node_id");--> statement-breakpoint
CREATE INDEX "reasoning_node_revisions_stable_idx" ON "reasoning_node_revisions" USING btree ("stable_node_id");--> statement-breakpoint
CREATE INDEX "reasoning_node_revisions_kind_idx" ON "reasoning_node_revisions" USING btree ("model_version_id","kind");--> statement-breakpoint
CREATE UNIQUE INDEX "reasoning_node_rel_uq" ON "reasoning_node_relationships" USING btree ("model_version_id","source_stable_node_id","target_stable_node_id","relationship_type");--> statement-breakpoint
CREATE INDEX "reasoning_node_rel_target_idx" ON "reasoning_node_relationships" USING btree ("model_version_id","target_stable_node_id");--> statement-breakpoint
CREATE INDEX "q_class_reports_question_ver_idx" ON "question_classification_reports" USING btree ("question_id","model_version_id");--> statement-breakpoint
CREATE INDEX "q_class_reports_model_outdated_idx" ON "question_classification_reports" USING btree ("model_id","is_outdated");--> statement-breakpoint
CREATE INDEX "q_class_reports_coverage_idx" ON "question_classification_reports" USING btree ("model_id","coverage_status");--> statement-breakpoint
CREATE INDEX "classification_node_links_stable_idx" ON "classification_node_links" USING btree ("stable_node_id");--> statement-breakpoint
CREATE INDEX "classification_node_links_node_rev_idx" ON "classification_node_links" USING btree ("node_revision_id");--> statement-breakpoint
CREATE INDEX "reasoning_proposals_model_status_idx" ON "reasoning_model_proposals" USING btree ("model_id","status");--> statement-breakpoint
CREATE INDEX "reasoning_proposals_scope_status_idx" ON "reasoning_model_proposals" USING btree ("scope","status");--> statement-breakpoint
CREATE INDEX "recheck_queue_new_ver_status_idx" ON "classification_recheck_queue" USING btree ("new_model_version_id","status");--> statement-breakpoint
CREATE INDEX "recheck_queue_question_idx" ON "classification_recheck_queue" USING btree ("question_id");
