CREATE TYPE "public"."app_scope" AS ENUM('admin', 'teacher', 'student');--> statement-breakpoint
CREATE TYPE "public"."institution_member_role" AS ENUM('institution_admin', 'teacher', 'student', 'staff');--> statement-breakpoint
CREATE TYPE "public"."institution_status" AS ENUM('active', 'inactive', 'suspended');--> statement-breakpoint
CREATE TYPE "public"."institution_type" AS ENUM('school', 'district', 'university', 'academy', 'other');--> statement-breakpoint
CREATE TYPE "public"."membership_status" AS ENUM('active', 'invited', 'suspended', 'left');--> statement-breakpoint
CREATE TYPE "public"."user_status" AS ENUM('active', 'suspended', 'pending_verification', 'deactivated');--> statement-breakpoint
CREATE TYPE "public"."bloom_level" AS ENUM('remember', 'understand', 'apply', 'analyze', 'evaluate', 'create');--> statement-breakpoint
CREATE TYPE "public"."concept_relationship_type" AS ENUM('PARENT_CHILD', 'PREREQUISITE', 'RELATED_CONCEPT', 'BUILDS_UPON', 'COMMON_CONFUSION');--> statement-breakpoint
CREATE TYPE "public"."difficulty_level" AS ENUM('foundational', 'intermediate', 'advanced', 'mastery');--> statement-breakpoint
CREATE TYPE "public"."lifecycle_status" AS ENUM('draft', 'in_review', 'published', 'unpublished', 'archived');--> statement-breakpoint
CREATE TYPE "public"."classroom_membership_status" AS ENUM('active', 'invited', 'dropped');--> statement-breakpoint
CREATE TYPE "public"."classroom_role" AS ENUM('lead_teacher', 'co_teacher', 'student');--> statement-breakpoint
CREATE TYPE "public"."classroom_status" AS ENUM('active', 'archived');--> statement-breakpoint
CREATE TYPE "public"."content_format" AS ENUM('markdown', 'rich_text', 'math_latex', 'worked_example', 'diagram', 'video', 'interactive');--> statement-breakpoint
CREATE TYPE "public"."content_source_scope" AS ENUM('canonical', 'teacher');--> statement-breakpoint
CREATE TYPE "public"."explanation_type" AS ENUM('intuition', 'formal', 'remedial', 'summary', 'analogy');--> statement-breakpoint
CREATE TYPE "public"."media_resource_type" AS ENUM('image', 'video', 'raw');--> statement-breakpoint
CREATE TYPE "public"."media_status" AS ENUM('active', 'archived', 'deleted');--> statement-breakpoint
CREATE TYPE "public"."misconception_category" AS ENUM('conceptual', 'procedural', 'computational', 'reading', 'transfer');--> statement-breakpoint
CREATE TYPE "public"."severity_level" AS ENUM('low', 'medium', 'high');--> statement-breakpoint
CREATE TYPE "public"."teaching_mode" AS ENUM('visuals', 'real_life_examples', 'step_by_step', 'derivation', 'example_problems');--> statement-breakpoint
CREATE TYPE "public"."versioned_entity_type" AS ENUM('curriculum', 'concept', 'teaching_material', 'concept_explanation');--> statement-breakpoint
CREATE TYPE "public"."assessment_type" AS ENUM('diagnostic', 'formative', 'summative', 'practice_check', 'retention_check');--> statement-breakpoint
CREATE TYPE "public"."assignment_status" AS ENUM('scheduled', 'open', 'closed');--> statement-breakpoint
CREATE TYPE "public"."attempt_status" AS ENUM('in_progress', 'submitted', 'graded', 'abandoned');--> statement-breakpoint
CREATE TYPE "public"."question_type" AS ENUM('mcq_single', 'mcq_multi', 'numeric', 'short_answer', 'step_proof', 'true_false');--> statement-breakpoint
CREATE TYPE "public"."hint_source" AS ENUM('authored', 'ai_generated');--> statement-breakpoint
CREATE TYPE "public"."intervention_status" AS ENUM('open', 'in_progress', 'resolved', 'dismissed');--> statement-breakpoint
CREATE TYPE "public"."intervention_trigger" AS ENUM('manual', 'mastery_drop', 'repeated_misconception', 'retention_failure');--> statement-breakpoint
CREATE TYPE "public"."learning_event_type" AS ENUM('content_view', 'practice_start', 'practice_complete', 'assessment_submit', 'hint_request', 'retention_review', 'login');--> statement-breakpoint
CREATE TYPE "public"."mastery_state" AS ENUM('not_started', 'struggling', 'developing', 'proficient', 'mastered', 'decaying');--> statement-breakpoint
CREATE TYPE "public"."mistake_source_type" AS ENUM('assessment', 'practice', 'retention');--> statement-breakpoint
CREATE TYPE "public"."practice_mode" AS ENUM('adaptive', 'remediation', 'drill', 'mixed_review');--> statement-breakpoint
CREATE TYPE "public"."practice_session_status" AS ENUM('active', 'completed', 'abandoned');--> statement-breakpoint
CREATE TYPE "public"."retention_status" AS ENUM('scheduled', 'due', 'overdue', 'paused');--> statement-breakpoint
CREATE TYPE "public"."ai_health_status" AS ENUM('healthy', 'degraded', 'unhealthy', 'unknown');--> statement-breakpoint
CREATE TYPE "public"."ai_provider" AS ENUM('openrouter', 'groq');--> statement-breakpoint
CREATE TYPE "public"."ai_task_purpose" AS ENUM('curriculum_extraction', 'explanation_generation', 'question_generation', 'misconception_assistance', 'feedback_generation', 'practice_recommendation', 'general');--> statement-breakpoint
CREATE TYPE "public"."ai_usage_status" AS ENUM('success', 'fallback_success', 'error', 'timeout', 'rate_limited');--> statement-breakpoint
CREATE TYPE "public"."document_import_status" AS ENUM('uploaded', 'extracting', 'analyzing', 'awaiting_review', 'partially_approved', 'approved', 'rejected', 'failed');--> statement-breakpoint
CREATE TYPE "public"."import_file_extension" AS ENUM('pdf', 'docx', 'txt');--> statement-breakpoint
CREATE TYPE "public"."import_review_item_type" AS ENUM('chapter', 'topic', 'concept', 'learning_objective', 'relationship', 'teaching_material', 'question');--> statement-breakpoint
CREATE TYPE "public"."import_review_status" AS ENUM('pending', 'approved', 'rejected', 'published');--> statement-breakpoint
CREATE TYPE "public"."processing_job_status" AS ENUM('queued', 'running', 'completed', 'failed', 'cancelled');--> statement-breakpoint
CREATE TYPE "public"."processing_job_type" AS ENUM('text_extraction', 'curriculum_analysis', 'content_proposal');--> statement-breakpoint
CREATE TYPE "public"."setting_category" AS ENUM('registration', 'academic', 'assessment', 'hints', 'practice', 'retention', 'ai', 'files', 'notifications', 'security');--> statement-breakpoint
CREATE TABLE "auth_handoff_tokens" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"token_hash" text NOT NULL,
	"source_app" "app_scope" NOT NULL,
	"target_app" "app_scope" NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"consumed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "institution_memberships" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"institution_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"member_role" "institution_member_role" DEFAULT 'student' NOT NULL,
	"status" "membership_status" DEFAULT 'active' NOT NULL,
	"joined_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "institutions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"slug" text NOT NULL,
	"type" "institution_type" DEFAULT 'school' NOT NULL,
	"status" "institution_status" DEFAULT 'active' NOT NULL,
	"country" text,
	"timezone" text DEFAULT 'UTC' NOT NULL,
	"contact_email" text,
	"logo_url" text,
	"settings_json" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "password_reset_tokens" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"token_hash" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"used_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "permissions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" text NOT NULL,
	"resource" text NOT NULL,
	"action" text NOT NULL,
	"description" text DEFAULT '' NOT NULL
);
--> statement-breakpoint
CREATE TABLE "profiles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"first_name" text DEFAULT '' NOT NULL,
	"last_name" text DEFAULT '' NOT NULL,
	"display_name" text NOT NULL,
	"avatar_url" text,
	"phone" text,
	"locale" text DEFAULT 'en-US' NOT NULL,
	"timezone" text DEFAULT 'UTC' NOT NULL,
	"bio" text,
	"metadata_json" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "role_permissions" (
	"role_id" uuid NOT NULL,
	"permission_id" uuid NOT NULL,
	CONSTRAINT "role_permissions_role_id_permission_id_pk" PRIMARY KEY("role_id","permission_id")
);
--> statement-breakpoint
CREATE TABLE "roles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"scope" "app_scope" NOT NULL,
	"hierarchy_rank" integer DEFAULT 10 NOT NULL,
	"is_system" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"token_hash" text NOT NULL,
	"app_scope" "app_scope" DEFAULT 'admin' NOT NULL,
	"ip_address" text,
	"user_agent" text,
	"expires_at" timestamp with time zone NOT NULL,
	"revoked_at" timestamp with time zone,
	"revoked_reason" text,
	"last_seen_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "user_roles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"role_id" uuid NOT NULL,
	"institution_id" uuid,
	"assigned_by" uuid,
	"assigned_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" text NOT NULL,
	"password_hash" text NOT NULL,
	"status" "user_status" DEFAULT 'active' NOT NULL,
	"email_verified_at" timestamp with time zone,
	"last_login_at" timestamp with time zone,
	"suspended_at" timestamp with time zone,
	"suspended_reason" text,
	"failed_login_attempts" integer DEFAULT 0 NOT NULL,
	"locked_until" timestamp with time zone,
	"password_changed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "academic_levels" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"curriculum_id" uuid,
	"code" text NOT NULL,
	"name" text NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"age_min" integer,
	"age_max" integer,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "chapters" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"subject_id" uuid NOT NULL,
	"academic_level_id" uuid NOT NULL,
	"code" text NOT NULL,
	"title" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"status" "lifecycle_status" DEFAULT 'draft' NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "concept_relationships" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"source_concept_id" uuid NOT NULL,
	"target_concept_id" uuid NOT NULL,
	"relationship_type" "concept_relationship_type" NOT NULL,
	"strength" numeric(4, 3) DEFAULT '1.000' NOT NULL,
	"notes" text,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "concept_relationships_no_self_loop_chk" CHECK ("concept_relationships"."source_concept_id" <> "concept_relationships"."target_concept_id")
);
--> statement-breakpoint
CREATE TABLE "concepts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"topic_id" uuid NOT NULL,
	"code" text NOT NULL,
	"name" text NOT NULL,
	"slug" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"difficulty" "difficulty_level" DEFAULT 'foundational' NOT NULL,
	"estimated_minutes" integer DEFAULT 15 NOT NULL,
	"status" "lifecycle_status" DEFAULT 'draft' NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"published_at" timestamp with time zone,
	"created_by" uuid,
	"updated_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "curricula" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" text NOT NULL,
	"name" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"institution_id" uuid,
	"status" "lifecycle_status" DEFAULT 'draft' NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"published_at" timestamp with time zone,
	"published_by" uuid,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "learning_objectives" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"concept_id" uuid NOT NULL,
	"code" text NOT NULL,
	"statement" text NOT NULL,
	"bloom_level" "bloom_level" DEFAULT 'understand' NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "subjects" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"curriculum_id" uuid NOT NULL,
	"code" text NOT NULL,
	"name" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"icon" text,
	"color_hex" text DEFAULT '#4F46E5',
	"sort_order" integer DEFAULT 0 NOT NULL,
	"status" "lifecycle_status" DEFAULT 'draft' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "topics" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"chapter_id" uuid NOT NULL,
	"code" text NOT NULL,
	"title" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"status" "lifecycle_status" DEFAULT 'draft' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "classroom_memberships" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"classroom_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"role" "classroom_role" DEFAULT 'student' NOT NULL,
	"status" "classroom_membership_status" DEFAULT 'active' NOT NULL,
	"enrolled_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "classroom_settings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"classroom_id" uuid NOT NULL,
	"settings_json" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"updated_by" uuid,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "classrooms" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"institution_id" uuid NOT NULL,
	"curriculum_id" uuid,
	"subject_id" uuid,
	"academic_level_id" uuid,
	"name" text NOT NULL,
	"code" text NOT NULL,
	"term" text,
	"status" "classroom_status" DEFAULT 'active' NOT NULL,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "student_settings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"student_id" uuid NOT NULL,
	"settings_json" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "concept_explanations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"concept_id" uuid NOT NULL,
	"explanation_type" "explanation_type" DEFAULT 'intuition' NOT NULL,
	"reading_level" text DEFAULT 'standard' NOT NULL,
	"body_markdown" text NOT NULL,
	"math_expressions_json" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"source_scope" "content_source_scope" DEFAULT 'canonical' NOT NULL,
	"classroom_id" uuid,
	"status" "lifecycle_status" DEFAULT 'draft' NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"author_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "concept_misconceptions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"concept_id" uuid NOT NULL,
	"misconception_tag_id" uuid NOT NULL,
	"example_error" text DEFAULT '' NOT NULL,
	"diagnostic_cue" text DEFAULT '' NOT NULL,
	"remediation_material_id" uuid
);
--> statement-breakpoint
CREATE TABLE "content_versions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"entity_type" "versioned_entity_type" NOT NULL,
	"entity_id" uuid NOT NULL,
	"version_number" integer NOT NULL,
	"snapshot_json" jsonb NOT NULL,
	"change_summary" text DEFAULT '' NOT NULL,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "media_assets" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_id" uuid NOT NULL,
	"institution_id" uuid,
	"concept_id" uuid,
	"teaching_material_id" uuid,
	"cloudinary_public_id" text NOT NULL,
	"secure_url" text NOT NULL,
	"resource_type" "media_resource_type" DEFAULT 'image' NOT NULL,
	"mime_type" text NOT NULL,
	"file_name" text NOT NULL,
	"size_bytes" integer NOT NULL,
	"width" integer,
	"height" integer,
	"duration_seconds" numeric(10, 2),
	"alt_text" text DEFAULT '' NOT NULL,
	"sha256_checksum" text,
	"status" "media_status" DEFAULT 'active' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "misconception_tags" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" text NOT NULL,
	"name" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"category" "misconception_category" DEFAULT 'conceptual' NOT NULL,
	"severity" "severity_level" DEFAULT 'medium' NOT NULL,
	"remediation_guidance" text DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "teaching_materials" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"concept_id" uuid NOT NULL,
	"teaching_mode" "teaching_mode" NOT NULL,
	"content_format" "content_format" DEFAULT 'markdown' NOT NULL,
	"title" text NOT NULL,
	"body_markdown" text DEFAULT '' NOT NULL,
	"structured_payload_json" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"source_scope" "content_source_scope" DEFAULT 'canonical' NOT NULL,
	"classroom_id" uuid,
	"status" "lifecycle_status" DEFAULT 'draft' NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"author_id" uuid,
	"reviewed_by" uuid,
	"published_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "answer_options" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"question_id" uuid NOT NULL,
	"label" text NOT NULL,
	"option_markdown" text NOT NULL,
	"is_correct" boolean DEFAULT false NOT NULL,
	"misconception_tag_id" uuid,
	"feedback_markdown" text,
	"sort_order" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "assessment_assignments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"assessment_id" uuid NOT NULL,
	"classroom_id" uuid,
	"student_id" uuid,
	"assigned_by" uuid,
	"available_from" timestamp with time zone,
	"due_at" timestamp with time zone,
	"status" "assignment_status" DEFAULT 'open' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "assessment_attempts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"assessment_id" uuid NOT NULL,
	"assignment_id" uuid,
	"student_id" uuid NOT NULL,
	"attempt_number" integer DEFAULT 1 NOT NULL,
	"status" "attempt_status" DEFAULT 'in_progress' NOT NULL,
	"score_raw" numeric(8, 2),
	"score_max" numeric(8, 2),
	"score_pct" numeric(5, 2),
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"submitted_at" timestamp with time zone,
	"graded_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "assessment_questions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"assessment_id" uuid,
	"source_scope" "content_source_scope" DEFAULT 'canonical' NOT NULL,
	"question_type" "question_type" DEFAULT 'mcq_single' NOT NULL,
	"prompt_markdown" text NOT NULL,
	"solution_markdown" text,
	"hints_json" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"difficulty" "difficulty_level" DEFAULT 'intermediate' NOT NULL,
	"points" numeric(6, 2) DEFAULT '1.00' NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"status" "lifecycle_status" DEFAULT 'draft' NOT NULL,
	"author_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "assessments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"title" text NOT NULL,
	"description" text,
	"assessment_type" "assessment_type" DEFAULT 'formative' NOT NULL,
	"source_scope" "content_source_scope" DEFAULT 'canonical' NOT NULL,
	"curriculum_id" uuid,
	"classroom_id" uuid,
	"status" "lifecycle_status" DEFAULT 'draft' NOT NULL,
	"time_limit_minutes" integer,
	"pass_threshold_pct" numeric(5, 2) DEFAULT '70.00' NOT NULL,
	"max_attempts" integer DEFAULT 1,
	"shuffle_questions" boolean DEFAULT false NOT NULL,
	"author_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "question_concept_mappings" (
	"question_id" uuid NOT NULL,
	"concept_id" uuid NOT NULL,
	"weight" numeric(4, 2) DEFAULT '1.00' NOT NULL,
	"is_primary" boolean DEFAULT true NOT NULL,
	CONSTRAINT "question_concept_mappings_question_id_concept_id_pk" PRIMARY KEY("question_id","concept_id")
);
--> statement-breakpoint
CREATE TABLE "question_misconception_mappings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"question_id" uuid NOT NULL,
	"misconception_tag_id" uuid NOT NULL,
	"answer_option_id" uuid,
	"detection_rule_json" jsonb DEFAULT '{}'::jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "student_responses" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"attempt_id" uuid NOT NULL,
	"question_id" uuid NOT NULL,
	"selected_option_ids_json" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"response_text" text,
	"is_correct" boolean,
	"points_awarded" numeric(6, 2),
	"time_spent_seconds" integer DEFAULT 0 NOT NULL,
	"detected_misconception_id" uuid,
	"feedback_markdown" text,
	"answered_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "hint_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"student_id" uuid NOT NULL,
	"concept_id" uuid NOT NULL,
	"question_id" uuid,
	"practice_session_id" uuid,
	"hint_level" integer DEFAULT 1 NOT NULL,
	"hint_source" "hint_source" DEFAULT 'authored' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "intervention_records" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"student_id" uuid NOT NULL,
	"classroom_id" uuid,
	"concept_id" uuid,
	"created_by" uuid,
	"trigger_type" "intervention_trigger" DEFAULT 'manual' NOT NULL,
	"status" "intervention_status" DEFAULT 'open' NOT NULL,
	"notes" text NOT NULL,
	"action_plan_json" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"resolved_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "learning_activity_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"institution_id" uuid,
	"classroom_id" uuid,
	"concept_id" uuid,
	"event_type" "learning_event_type" NOT NULL,
	"duration_seconds" integer DEFAULT 0 NOT NULL,
	"metadata_json" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"occurred_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "mastery_records" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"student_id" uuid NOT NULL,
	"concept_id" uuid NOT NULL,
	"mastery_score" numeric(5, 2) DEFAULT '0.00' NOT NULL,
	"confidence_score" numeric(4, 3) DEFAULT '0.000' NOT NULL,
	"mastery_state" "mastery_state" DEFAULT 'not_started' NOT NULL,
	"attempts_count" integer DEFAULT 0 NOT NULL,
	"correct_count" integer DEFAULT 0 NOT NULL,
	"streak_count" integer DEFAULT 0 NOT NULL,
	"last_evaluated_at" timestamp with time zone,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "mistake_records" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"student_id" uuid NOT NULL,
	"concept_id" uuid NOT NULL,
	"misconception_tag_id" uuid,
	"source_type" "mistake_source_type" NOT NULL,
	"source_response_id" uuid,
	"error_summary" text NOT NULL,
	"ai_assisted_diagnosis" boolean DEFAULT false NOT NULL,
	"resolved_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "practice_responses" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"session_id" uuid NOT NULL,
	"question_id" uuid,
	"concept_id" uuid NOT NULL,
	"is_correct" boolean NOT NULL,
	"hints_used" integer DEFAULT 0 NOT NULL,
	"time_spent_seconds" integer DEFAULT 0 NOT NULL,
	"response_payload_json" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"feedback_markdown" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "practice_sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"student_id" uuid NOT NULL,
	"classroom_id" uuid,
	"target_concept_id" uuid,
	"mode" "practice_mode" DEFAULT 'adaptive' NOT NULL,
	"status" "practice_session_status" DEFAULT 'active' NOT NULL,
	"questions_total" integer DEFAULT 0 NOT NULL,
	"questions_correct" integer DEFAULT 0 NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"completed_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "retention_attempts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"schedule_id" uuid NOT NULL,
	"student_id" uuid NOT NULL,
	"concept_id" uuid NOT NULL,
	"recall_score" numeric(5, 2) NOT NULL,
	"passed" boolean NOT NULL,
	"interval_before_days" numeric(6, 2) NOT NULL,
	"interval_after_days" numeric(6, 2) NOT NULL,
	"attempted_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "retention_schedules" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"student_id" uuid NOT NULL,
	"concept_id" uuid NOT NULL,
	"interval_days" numeric(6, 2) DEFAULT '1.00' NOT NULL,
	"ease_factor" numeric(4, 2) DEFAULT '2.50' NOT NULL,
	"repetition_count" integer DEFAULT 0 NOT NULL,
	"next_review_at" timestamp with time zone NOT NULL,
	"last_reviewed_at" timestamp with time zone,
	"status" "retention_status" DEFAULT 'scheduled' NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "ai_provider_configs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"provider" "ai_provider" NOT NULL,
	"model_id" text NOT NULL,
	"task_purpose" "ai_task_purpose" DEFAULT 'general' NOT NULL,
	"is_default" boolean DEFAULT false NOT NULL,
	"fallback_priority" integer DEFAULT 100 NOT NULL,
	"is_enabled" boolean DEFAULT true NOT NULL,
	"temperature" numeric(3, 2) DEFAULT '0.30' NOT NULL,
	"max_tokens" integer DEFAULT 2048 NOT NULL,
	"timeout_ms" integer DEFAULT 30000 NOT NULL,
	"daily_token_limit" integer DEFAULT 500000 NOT NULL,
	"monthly_budget_usd" numeric(10, 2) DEFAULT '100.00' NOT NULL,
	"last_health_status" "ai_health_status" DEFAULT 'unknown' NOT NULL,
	"last_health_check_at" timestamp with time zone,
	"last_health_latency_ms" integer,
	"updated_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "ai_usage_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"provider_config_id" uuid,
	"provider" "ai_provider" NOT NULL,
	"model_id" text NOT NULL,
	"task_purpose" "ai_task_purpose" NOT NULL,
	"actor_user_id" uuid,
	"institution_id" uuid,
	"prompt_tokens" integer DEFAULT 0 NOT NULL,
	"completion_tokens" integer DEFAULT 0 NOT NULL,
	"total_tokens" integer DEFAULT 0 NOT NULL,
	"estimated_cost_usd" numeric(10, 6) DEFAULT '0.000000' NOT NULL,
	"latency_ms" integer DEFAULT 0 NOT NULL,
	"status" "ai_usage_status" NOT NULL,
	"error_code" text,
	"correlation_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "audit_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"actor_user_id" uuid,
	"actor_role" text,
	"action" text NOT NULL,
	"resource_type" text NOT NULL,
	"resource_id" text,
	"before_json" jsonb,
	"after_json" jsonb,
	"metadata_json" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"ip_address" text,
	"user_agent" text,
	"correlation_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "document_imports" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"uploaded_by" uuid NOT NULL,
	"institution_id" uuid,
	"target_curriculum_id" uuid,
	"file_name" text NOT NULL,
	"mime_type" text NOT NULL,
	"file_extension" "import_file_extension" NOT NULL,
	"size_bytes" integer NOT NULL,
	"sha256_checksum" text NOT NULL,
	"storage_url" text,
	"cloudinary_public_id" text,
	"extracted_text" text,
	"status" "document_import_status" DEFAULT 'uploaded' NOT NULL,
	"error_message" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "document_processing_jobs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"import_id" uuid NOT NULL,
	"job_type" "processing_job_type" NOT NULL,
	"status" "processing_job_status" DEFAULT 'queued' NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"max_attempts" integer DEFAULT 3 NOT NULL,
	"progress_pct" integer DEFAULT 0 NOT NULL,
	"result_payload_json" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"error_message" text,
	"started_at" timestamp with time zone,
	"completed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "import_review_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"import_id" uuid NOT NULL,
	"item_type" "import_review_item_type" NOT NULL,
	"proposed_payload_json" jsonb NOT NULL,
	"edited_payload_json" jsonb,
	"source_reference" text NOT NULL,
	"confidence_score" numeric(4, 3) DEFAULT '0.800' NOT NULL,
	"review_status" "import_review_status" DEFAULT 'pending' NOT NULL,
	"reviewed_by" uuid,
	"reviewed_at" timestamp with time zone,
	"published_entity_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "notifications" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"type" text NOT NULL,
	"title" text NOT NULL,
	"body" text NOT NULL,
	"action_url" text,
	"is_read" boolean DEFAULT false NOT NULL,
	"read_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "platform_settings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"category" "setting_category" NOT NULL,
	"key" text NOT NULL,
	"value_json" jsonb NOT NULL,
	"allow_classroom_override" boolean DEFAULT false NOT NULL,
	"allow_student_override" boolean DEFAULT false NOT NULL,
	"description" text,
	"updated_by" uuid,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "auth_handoff_tokens" ADD CONSTRAINT "auth_handoff_tokens_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "institution_memberships" ADD CONSTRAINT "institution_memberships_institution_id_institutions_id_fk" FOREIGN KEY ("institution_id") REFERENCES "public"."institutions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "institution_memberships" ADD CONSTRAINT "institution_memberships_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "password_reset_tokens" ADD CONSTRAINT "password_reset_tokens_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "profiles" ADD CONSTRAINT "profiles_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "role_permissions" ADD CONSTRAINT "role_permissions_role_id_roles_id_fk" FOREIGN KEY ("role_id") REFERENCES "public"."roles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "role_permissions" ADD CONSTRAINT "role_permissions_permission_id_permissions_id_fk" FOREIGN KEY ("permission_id") REFERENCES "public"."permissions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_roles" ADD CONSTRAINT "user_roles_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_roles" ADD CONSTRAINT "user_roles_role_id_roles_id_fk" FOREIGN KEY ("role_id") REFERENCES "public"."roles"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_roles" ADD CONSTRAINT "user_roles_institution_id_institutions_id_fk" FOREIGN KEY ("institution_id") REFERENCES "public"."institutions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_roles" ADD CONSTRAINT "user_roles_assigned_by_users_id_fk" FOREIGN KEY ("assigned_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "academic_levels" ADD CONSTRAINT "academic_levels_curriculum_id_curricula_id_fk" FOREIGN KEY ("curriculum_id") REFERENCES "public"."curricula"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "chapters" ADD CONSTRAINT "chapters_subject_id_subjects_id_fk" FOREIGN KEY ("subject_id") REFERENCES "public"."subjects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "chapters" ADD CONSTRAINT "chapters_academic_level_id_academic_levels_id_fk" FOREIGN KEY ("academic_level_id") REFERENCES "public"."academic_levels"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "concept_relationships" ADD CONSTRAINT "concept_relationships_source_concept_id_concepts_id_fk" FOREIGN KEY ("source_concept_id") REFERENCES "public"."concepts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "concept_relationships" ADD CONSTRAINT "concept_relationships_target_concept_id_concepts_id_fk" FOREIGN KEY ("target_concept_id") REFERENCES "public"."concepts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "concept_relationships" ADD CONSTRAINT "concept_relationships_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "concepts" ADD CONSTRAINT "concepts_topic_id_topics_id_fk" FOREIGN KEY ("topic_id") REFERENCES "public"."topics"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "concepts" ADD CONSTRAINT "concepts_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "concepts" ADD CONSTRAINT "concepts_updated_by_users_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "curricula" ADD CONSTRAINT "curricula_institution_id_institutions_id_fk" FOREIGN KEY ("institution_id") REFERENCES "public"."institutions"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "curricula" ADD CONSTRAINT "curricula_published_by_users_id_fk" FOREIGN KEY ("published_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "curricula" ADD CONSTRAINT "curricula_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "learning_objectives" ADD CONSTRAINT "learning_objectives_concept_id_concepts_id_fk" FOREIGN KEY ("concept_id") REFERENCES "public"."concepts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "subjects" ADD CONSTRAINT "subjects_curriculum_id_curricula_id_fk" FOREIGN KEY ("curriculum_id") REFERENCES "public"."curricula"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "topics" ADD CONSTRAINT "topics_chapter_id_chapters_id_fk" FOREIGN KEY ("chapter_id") REFERENCES "public"."chapters"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "classroom_memberships" ADD CONSTRAINT "classroom_memberships_classroom_id_classrooms_id_fk" FOREIGN KEY ("classroom_id") REFERENCES "public"."classrooms"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "classroom_memberships" ADD CONSTRAINT "classroom_memberships_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "classroom_settings" ADD CONSTRAINT "classroom_settings_classroom_id_classrooms_id_fk" FOREIGN KEY ("classroom_id") REFERENCES "public"."classrooms"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "classroom_settings" ADD CONSTRAINT "classroom_settings_updated_by_users_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "classrooms" ADD CONSTRAINT "classrooms_institution_id_institutions_id_fk" FOREIGN KEY ("institution_id") REFERENCES "public"."institutions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "classrooms" ADD CONSTRAINT "classrooms_curriculum_id_curricula_id_fk" FOREIGN KEY ("curriculum_id") REFERENCES "public"."curricula"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "classrooms" ADD CONSTRAINT "classrooms_subject_id_subjects_id_fk" FOREIGN KEY ("subject_id") REFERENCES "public"."subjects"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "classrooms" ADD CONSTRAINT "classrooms_academic_level_id_academic_levels_id_fk" FOREIGN KEY ("academic_level_id") REFERENCES "public"."academic_levels"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "classrooms" ADD CONSTRAINT "classrooms_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "student_settings" ADD CONSTRAINT "student_settings_student_id_users_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "concept_explanations" ADD CONSTRAINT "concept_explanations_concept_id_concepts_id_fk" FOREIGN KEY ("concept_id") REFERENCES "public"."concepts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "concept_explanations" ADD CONSTRAINT "concept_explanations_classroom_id_classrooms_id_fk" FOREIGN KEY ("classroom_id") REFERENCES "public"."classrooms"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "concept_explanations" ADD CONSTRAINT "concept_explanations_author_id_users_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "concept_misconceptions" ADD CONSTRAINT "concept_misconceptions_concept_id_concepts_id_fk" FOREIGN KEY ("concept_id") REFERENCES "public"."concepts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "concept_misconceptions" ADD CONSTRAINT "concept_misconceptions_misconception_tag_id_misconception_tags_id_fk" FOREIGN KEY ("misconception_tag_id") REFERENCES "public"."misconception_tags"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "concept_misconceptions" ADD CONSTRAINT "concept_misconceptions_remediation_material_id_teaching_materials_id_fk" FOREIGN KEY ("remediation_material_id") REFERENCES "public"."teaching_materials"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "content_versions" ADD CONSTRAINT "content_versions_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "media_assets" ADD CONSTRAINT "media_assets_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "media_assets" ADD CONSTRAINT "media_assets_institution_id_institutions_id_fk" FOREIGN KEY ("institution_id") REFERENCES "public"."institutions"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "media_assets" ADD CONSTRAINT "media_assets_concept_id_concepts_id_fk" FOREIGN KEY ("concept_id") REFERENCES "public"."concepts"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "media_assets" ADD CONSTRAINT "media_assets_teaching_material_id_teaching_materials_id_fk" FOREIGN KEY ("teaching_material_id") REFERENCES "public"."teaching_materials"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "teaching_materials" ADD CONSTRAINT "teaching_materials_concept_id_concepts_id_fk" FOREIGN KEY ("concept_id") REFERENCES "public"."concepts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "teaching_materials" ADD CONSTRAINT "teaching_materials_classroom_id_classrooms_id_fk" FOREIGN KEY ("classroom_id") REFERENCES "public"."classrooms"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "teaching_materials" ADD CONSTRAINT "teaching_materials_author_id_users_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "teaching_materials" ADD CONSTRAINT "teaching_materials_reviewed_by_users_id_fk" FOREIGN KEY ("reviewed_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "answer_options" ADD CONSTRAINT "answer_options_question_id_assessment_questions_id_fk" FOREIGN KEY ("question_id") REFERENCES "public"."assessment_questions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "answer_options" ADD CONSTRAINT "answer_options_misconception_tag_id_misconception_tags_id_fk" FOREIGN KEY ("misconception_tag_id") REFERENCES "public"."misconception_tags"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "assessment_assignments" ADD CONSTRAINT "assessment_assignments_assessment_id_assessments_id_fk" FOREIGN KEY ("assessment_id") REFERENCES "public"."assessments"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "assessment_assignments" ADD CONSTRAINT "assessment_assignments_classroom_id_classrooms_id_fk" FOREIGN KEY ("classroom_id") REFERENCES "public"."classrooms"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "assessment_assignments" ADD CONSTRAINT "assessment_assignments_student_id_users_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "assessment_assignments" ADD CONSTRAINT "assessment_assignments_assigned_by_users_id_fk" FOREIGN KEY ("assigned_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "assessment_attempts" ADD CONSTRAINT "assessment_attempts_assessment_id_assessments_id_fk" FOREIGN KEY ("assessment_id") REFERENCES "public"."assessments"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "assessment_attempts" ADD CONSTRAINT "assessment_attempts_assignment_id_assessment_assignments_id_fk" FOREIGN KEY ("assignment_id") REFERENCES "public"."assessment_assignments"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "assessment_attempts" ADD CONSTRAINT "assessment_attempts_student_id_users_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "assessment_questions" ADD CONSTRAINT "assessment_questions_assessment_id_assessments_id_fk" FOREIGN KEY ("assessment_id") REFERENCES "public"."assessments"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "assessment_questions" ADD CONSTRAINT "assessment_questions_author_id_users_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "assessments" ADD CONSTRAINT "assessments_curriculum_id_curricula_id_fk" FOREIGN KEY ("curriculum_id") REFERENCES "public"."curricula"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "assessments" ADD CONSTRAINT "assessments_classroom_id_classrooms_id_fk" FOREIGN KEY ("classroom_id") REFERENCES "public"."classrooms"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "assessments" ADD CONSTRAINT "assessments_author_id_users_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "question_concept_mappings" ADD CONSTRAINT "question_concept_mappings_question_id_assessment_questions_id_fk" FOREIGN KEY ("question_id") REFERENCES "public"."assessment_questions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "question_concept_mappings" ADD CONSTRAINT "question_concept_mappings_concept_id_concepts_id_fk" FOREIGN KEY ("concept_id") REFERENCES "public"."concepts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "question_misconception_mappings" ADD CONSTRAINT "question_misconception_mappings_question_id_assessment_questions_id_fk" FOREIGN KEY ("question_id") REFERENCES "public"."assessment_questions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "question_misconception_mappings" ADD CONSTRAINT "question_misconception_mappings_misconception_tag_id_misconception_tags_id_fk" FOREIGN KEY ("misconception_tag_id") REFERENCES "public"."misconception_tags"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "question_misconception_mappings" ADD CONSTRAINT "question_misconception_mappings_answer_option_id_answer_options_id_fk" FOREIGN KEY ("answer_option_id") REFERENCES "public"."answer_options"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "student_responses" ADD CONSTRAINT "student_responses_attempt_id_assessment_attempts_id_fk" FOREIGN KEY ("attempt_id") REFERENCES "public"."assessment_attempts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "student_responses" ADD CONSTRAINT "student_responses_question_id_assessment_questions_id_fk" FOREIGN KEY ("question_id") REFERENCES "public"."assessment_questions"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "student_responses" ADD CONSTRAINT "student_responses_detected_misconception_id_misconception_tags_id_fk" FOREIGN KEY ("detected_misconception_id") REFERENCES "public"."misconception_tags"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "hint_events" ADD CONSTRAINT "hint_events_student_id_users_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "hint_events" ADD CONSTRAINT "hint_events_concept_id_concepts_id_fk" FOREIGN KEY ("concept_id") REFERENCES "public"."concepts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "hint_events" ADD CONSTRAINT "hint_events_question_id_assessment_questions_id_fk" FOREIGN KEY ("question_id") REFERENCES "public"."assessment_questions"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "hint_events" ADD CONSTRAINT "hint_events_practice_session_id_practice_sessions_id_fk" FOREIGN KEY ("practice_session_id") REFERENCES "public"."practice_sessions"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "intervention_records" ADD CONSTRAINT "intervention_records_student_id_users_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "intervention_records" ADD CONSTRAINT "intervention_records_classroom_id_classrooms_id_fk" FOREIGN KEY ("classroom_id") REFERENCES "public"."classrooms"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "intervention_records" ADD CONSTRAINT "intervention_records_concept_id_concepts_id_fk" FOREIGN KEY ("concept_id") REFERENCES "public"."concepts"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "intervention_records" ADD CONSTRAINT "intervention_records_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "learning_activity_events" ADD CONSTRAINT "learning_activity_events_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "learning_activity_events" ADD CONSTRAINT "learning_activity_events_institution_id_institutions_id_fk" FOREIGN KEY ("institution_id") REFERENCES "public"."institutions"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "learning_activity_events" ADD CONSTRAINT "learning_activity_events_classroom_id_classrooms_id_fk" FOREIGN KEY ("classroom_id") REFERENCES "public"."classrooms"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "learning_activity_events" ADD CONSTRAINT "learning_activity_events_concept_id_concepts_id_fk" FOREIGN KEY ("concept_id") REFERENCES "public"."concepts"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mastery_records" ADD CONSTRAINT "mastery_records_student_id_users_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mastery_records" ADD CONSTRAINT "mastery_records_concept_id_concepts_id_fk" FOREIGN KEY ("concept_id") REFERENCES "public"."concepts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mistake_records" ADD CONSTRAINT "mistake_records_student_id_users_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mistake_records" ADD CONSTRAINT "mistake_records_concept_id_concepts_id_fk" FOREIGN KEY ("concept_id") REFERENCES "public"."concepts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mistake_records" ADD CONSTRAINT "mistake_records_misconception_tag_id_misconception_tags_id_fk" FOREIGN KEY ("misconception_tag_id") REFERENCES "public"."misconception_tags"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "practice_responses" ADD CONSTRAINT "practice_responses_session_id_practice_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."practice_sessions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "practice_responses" ADD CONSTRAINT "practice_responses_question_id_assessment_questions_id_fk" FOREIGN KEY ("question_id") REFERENCES "public"."assessment_questions"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "practice_responses" ADD CONSTRAINT "practice_responses_concept_id_concepts_id_fk" FOREIGN KEY ("concept_id") REFERENCES "public"."concepts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "practice_sessions" ADD CONSTRAINT "practice_sessions_student_id_users_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "practice_sessions" ADD CONSTRAINT "practice_sessions_classroom_id_classrooms_id_fk" FOREIGN KEY ("classroom_id") REFERENCES "public"."classrooms"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "practice_sessions" ADD CONSTRAINT "practice_sessions_target_concept_id_concepts_id_fk" FOREIGN KEY ("target_concept_id") REFERENCES "public"."concepts"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "retention_attempts" ADD CONSTRAINT "retention_attempts_schedule_id_retention_schedules_id_fk" FOREIGN KEY ("schedule_id") REFERENCES "public"."retention_schedules"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "retention_attempts" ADD CONSTRAINT "retention_attempts_student_id_users_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "retention_attempts" ADD CONSTRAINT "retention_attempts_concept_id_concepts_id_fk" FOREIGN KEY ("concept_id") REFERENCES "public"."concepts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "retention_schedules" ADD CONSTRAINT "retention_schedules_student_id_users_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "retention_schedules" ADD CONSTRAINT "retention_schedules_concept_id_concepts_id_fk" FOREIGN KEY ("concept_id") REFERENCES "public"."concepts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ai_provider_configs" ADD CONSTRAINT "ai_provider_configs_updated_by_users_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ai_usage_logs" ADD CONSTRAINT "ai_usage_logs_provider_config_id_ai_provider_configs_id_fk" FOREIGN KEY ("provider_config_id") REFERENCES "public"."ai_provider_configs"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ai_usage_logs" ADD CONSTRAINT "ai_usage_logs_actor_user_id_users_id_fk" FOREIGN KEY ("actor_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ai_usage_logs" ADD CONSTRAINT "ai_usage_logs_institution_id_institutions_id_fk" FOREIGN KEY ("institution_id") REFERENCES "public"."institutions"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_actor_user_id_users_id_fk" FOREIGN KEY ("actor_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "document_imports" ADD CONSTRAINT "document_imports_uploaded_by_users_id_fk" FOREIGN KEY ("uploaded_by") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "document_imports" ADD CONSTRAINT "document_imports_institution_id_institutions_id_fk" FOREIGN KEY ("institution_id") REFERENCES "public"."institutions"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "document_imports" ADD CONSTRAINT "document_imports_target_curriculum_id_curricula_id_fk" FOREIGN KEY ("target_curriculum_id") REFERENCES "public"."curricula"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "document_processing_jobs" ADD CONSTRAINT "document_processing_jobs_import_id_document_imports_id_fk" FOREIGN KEY ("import_id") REFERENCES "public"."document_imports"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "import_review_items" ADD CONSTRAINT "import_review_items_import_id_document_imports_id_fk" FOREIGN KEY ("import_id") REFERENCES "public"."document_imports"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "import_review_items" ADD CONSTRAINT "import_review_items_reviewed_by_users_id_fk" FOREIGN KEY ("reviewed_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform_settings" ADD CONSTRAINT "platform_settings_updated_by_users_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "auth_handoff_tokens_hash_unique_idx" ON "auth_handoff_tokens" USING btree ("token_hash");--> statement-breakpoint
CREATE INDEX "auth_handoff_tokens_user_idx" ON "auth_handoff_tokens" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "institution_memberships_unique_idx" ON "institution_memberships" USING btree ("institution_id","user_id");--> statement-breakpoint
CREATE INDEX "institution_memberships_user_idx" ON "institution_memberships" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "institutions_slug_unique_idx" ON "institutions" USING btree ("slug");--> statement-breakpoint
CREATE INDEX "institutions_status_idx" ON "institutions" USING btree ("status");--> statement-breakpoint
CREATE UNIQUE INDEX "password_reset_tokens_hash_unique_idx" ON "password_reset_tokens" USING btree ("token_hash");--> statement-breakpoint
CREATE INDEX "password_reset_tokens_user_idx" ON "password_reset_tokens" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "permissions_code_unique_idx" ON "permissions" USING btree ("code");--> statement-breakpoint
CREATE INDEX "permissions_resource_idx" ON "permissions" USING btree ("resource");--> statement-breakpoint
CREATE UNIQUE INDEX "profiles_user_id_unique_idx" ON "profiles" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "roles_slug_unique_idx" ON "roles" USING btree ("slug");--> statement-breakpoint
CREATE UNIQUE INDEX "sessions_token_hash_unique_idx" ON "sessions" USING btree ("token_hash");--> statement-breakpoint
CREATE INDEX "sessions_user_expires_idx" ON "sessions" USING btree ("user_id","expires_at");--> statement-breakpoint
CREATE UNIQUE INDEX "user_roles_unique_assignment_idx" ON "user_roles" USING btree ("user_id","role_id","institution_id");--> statement-breakpoint
CREATE INDEX "user_roles_user_id_idx" ON "user_roles" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "user_roles_role_id_idx" ON "user_roles" USING btree ("role_id");--> statement-breakpoint
CREATE UNIQUE INDEX "users_email_unique_idx" ON "users" USING btree ("email");--> statement-breakpoint
CREATE INDEX "users_status_idx" ON "users" USING btree ("status");--> statement-breakpoint
CREATE INDEX "users_created_at_idx" ON "users" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "academic_levels_curriculum_idx" ON "academic_levels" USING btree ("curriculum_id","sort_order");--> statement-breakpoint
CREATE UNIQUE INDEX "academic_levels_curriculum_code_idx" ON "academic_levels" USING btree ("curriculum_id","code");--> statement-breakpoint
CREATE INDEX "chapters_subject_level_sort_idx" ON "chapters" USING btree ("subject_id","academic_level_id","sort_order");--> statement-breakpoint
CREATE UNIQUE INDEX "concept_relationships_unique_edge_idx" ON "concept_relationships" USING btree ("source_concept_id","target_concept_id","relationship_type");--> statement-breakpoint
CREATE INDEX "concept_relationships_target_idx" ON "concept_relationships" USING btree ("target_concept_id");--> statement-breakpoint
CREATE INDEX "concepts_topic_status_idx" ON "concepts" USING btree ("topic_id","status");--> statement-breakpoint
CREATE UNIQUE INDEX "concepts_topic_code_unique_idx" ON "concepts" USING btree ("topic_id","code");--> statement-breakpoint
CREATE INDEX "concepts_slug_idx" ON "concepts" USING btree ("slug");--> statement-breakpoint
CREATE UNIQUE INDEX "curricula_code_unique_idx" ON "curricula" USING btree ("code");--> statement-breakpoint
CREATE INDEX "curricula_status_idx" ON "curricula" USING btree ("status");--> statement-breakpoint
CREATE INDEX "curricula_institution_idx" ON "curricula" USING btree ("institution_id");--> statement-breakpoint
CREATE INDEX "learning_objectives_concept_idx" ON "learning_objectives" USING btree ("concept_id","sort_order");--> statement-breakpoint
CREATE UNIQUE INDEX "subjects_curriculum_code_unique_idx" ON "subjects" USING btree ("curriculum_id","code");--> statement-breakpoint
CREATE INDEX "subjects_curriculum_sort_idx" ON "subjects" USING btree ("curriculum_id","sort_order");--> statement-breakpoint
CREATE INDEX "topics_chapter_sort_idx" ON "topics" USING btree ("chapter_id","sort_order");--> statement-breakpoint
CREATE UNIQUE INDEX "classroom_memberships_unique_idx" ON "classroom_memberships" USING btree ("classroom_id","user_id");--> statement-breakpoint
CREATE INDEX "classroom_memberships_user_idx" ON "classroom_memberships" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "classroom_settings_classroom_unique_idx" ON "classroom_settings" USING btree ("classroom_id");--> statement-breakpoint
CREATE UNIQUE INDEX "classrooms_code_unique_idx" ON "classrooms" USING btree ("code");--> statement-breakpoint
CREATE INDEX "classrooms_institution_status_idx" ON "classrooms" USING btree ("institution_id","status");--> statement-breakpoint
CREATE UNIQUE INDEX "student_settings_student_unique_idx" ON "student_settings" USING btree ("student_id");--> statement-breakpoint
CREATE INDEX "concept_explanations_concept_scope_idx" ON "concept_explanations" USING btree ("concept_id","source_scope","status");--> statement-breakpoint
CREATE UNIQUE INDEX "concept_misconceptions_unique_idx" ON "concept_misconceptions" USING btree ("concept_id","misconception_tag_id");--> statement-breakpoint
CREATE UNIQUE INDEX "content_versions_entity_version_unique_idx" ON "content_versions" USING btree ("entity_type","entity_id","version_number");--> statement-breakpoint
CREATE INDEX "content_versions_entity_idx" ON "content_versions" USING btree ("entity_type","entity_id");--> statement-breakpoint
CREATE UNIQUE INDEX "media_assets_cloudinary_id_unique_idx" ON "media_assets" USING btree ("cloudinary_public_id");--> statement-breakpoint
CREATE INDEX "media_assets_concept_idx" ON "media_assets" USING btree ("concept_id");--> statement-breakpoint
CREATE INDEX "media_assets_material_idx" ON "media_assets" USING btree ("teaching_material_id");--> statement-breakpoint
CREATE UNIQUE INDEX "misconception_tags_code_unique_idx" ON "misconception_tags" USING btree ("code");--> statement-breakpoint
CREATE INDEX "teaching_materials_lookup_idx" ON "teaching_materials" USING btree ("concept_id","teaching_mode","source_scope","status");--> statement-breakpoint
CREATE INDEX "teaching_materials_classroom_idx" ON "teaching_materials" USING btree ("classroom_id");--> statement-breakpoint
CREATE INDEX "answer_options_question_idx" ON "answer_options" USING btree ("question_id","sort_order");--> statement-breakpoint
CREATE INDEX "assessment_assignments_classroom_idx" ON "assessment_assignments" USING btree ("classroom_id","status");--> statement-breakpoint
CREATE INDEX "assessment_assignments_student_idx" ON "assessment_assignments" USING btree ("student_id");--> statement-breakpoint
CREATE INDEX "assessment_attempts_student_idx" ON "assessment_attempts" USING btree ("student_id","assessment_id");--> statement-breakpoint
CREATE INDEX "assessment_attempts_status_idx" ON "assessment_attempts" USING btree ("status","submitted_at");--> statement-breakpoint
CREATE INDEX "assessment_questions_assessment_idx" ON "assessment_questions" USING btree ("assessment_id","sort_order");--> statement-breakpoint
CREATE INDEX "assessments_curriculum_idx" ON "assessments" USING btree ("curriculum_id","status");--> statement-breakpoint
CREATE INDEX "assessments_classroom_idx" ON "assessments" USING btree ("classroom_id");--> statement-breakpoint
CREATE INDEX "question_concept_mappings_concept_idx" ON "question_concept_mappings" USING btree ("concept_id");--> statement-breakpoint
CREATE INDEX "question_misconception_q_idx" ON "question_misconception_mappings" USING btree ("question_id");--> statement-breakpoint
CREATE INDEX "student_responses_attempt_idx" ON "student_responses" USING btree ("attempt_id");--> statement-breakpoint
CREATE INDEX "student_responses_question_idx" ON "student_responses" USING btree ("question_id");--> statement-breakpoint
CREATE INDEX "hint_events_student_concept_idx" ON "hint_events" USING btree ("student_id","concept_id");--> statement-breakpoint
CREATE INDEX "intervention_records_student_status_idx" ON "intervention_records" USING btree ("student_id","status");--> statement-breakpoint
CREATE INDEX "intervention_records_classroom_idx" ON "intervention_records" USING btree ("classroom_id");--> statement-breakpoint
CREATE INDEX "learning_activity_occurred_type_idx" ON "learning_activity_events" USING btree ("occurred_at","event_type");--> statement-breakpoint
CREATE INDEX "learning_activity_inst_occurred_idx" ON "learning_activity_events" USING btree ("institution_id","occurred_at");--> statement-breakpoint
CREATE INDEX "learning_activity_user_idx" ON "learning_activity_events" USING btree ("user_id","occurred_at");--> statement-breakpoint
CREATE UNIQUE INDEX "mastery_records_student_concept_uq" ON "mastery_records" USING btree ("student_id","concept_id");--> statement-breakpoint
CREATE INDEX "mastery_records_concept_state_idx" ON "mastery_records" USING btree ("concept_id","mastery_state");--> statement-breakpoint
CREATE INDEX "mistake_records_student_concept_idx" ON "mistake_records" USING btree ("student_id","concept_id");--> statement-breakpoint
CREATE INDEX "mistake_records_misconception_idx" ON "mistake_records" USING btree ("misconception_tag_id","created_at");--> statement-breakpoint
CREATE INDEX "practice_responses_session_idx" ON "practice_responses" USING btree ("session_id");--> statement-breakpoint
CREATE INDEX "practice_responses_concept_idx" ON "practice_responses" USING btree ("concept_id","created_at");--> statement-breakpoint
CREATE INDEX "practice_sessions_student_status_idx" ON "practice_sessions" USING btree ("student_id","status");--> statement-breakpoint
CREATE INDEX "practice_sessions_started_at_idx" ON "practice_sessions" USING btree ("started_at");--> statement-breakpoint
CREATE INDEX "retention_attempts_schedule_idx" ON "retention_attempts" USING btree ("schedule_id","attempted_at");--> statement-breakpoint
CREATE UNIQUE INDEX "retention_schedules_student_concept_uq" ON "retention_schedules" USING btree ("student_id","concept_id");--> statement-breakpoint
CREATE INDEX "retention_schedules_status_next_idx" ON "retention_schedules" USING btree ("status","next_review_at");--> statement-breakpoint
CREATE INDEX "ai_provider_configs_task_priority_idx" ON "ai_provider_configs" USING btree ("task_purpose","is_enabled","fallback_priority");--> statement-breakpoint
CREATE INDEX "ai_usage_logs_created_provider_idx" ON "ai_usage_logs" USING btree ("created_at","provider","task_purpose");--> statement-breakpoint
CREATE INDEX "ai_usage_logs_correlation_idx" ON "ai_usage_logs" USING btree ("correlation_id");--> statement-breakpoint
CREATE INDEX "audit_logs_created_at_idx" ON "audit_logs" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "audit_logs_resource_idx" ON "audit_logs" USING btree ("resource_type","resource_id");--> statement-breakpoint
CREATE INDEX "audit_logs_actor_idx" ON "audit_logs" USING btree ("actor_user_id");--> statement-breakpoint
CREATE INDEX "audit_logs_correlation_idx" ON "audit_logs" USING btree ("correlation_id");--> statement-breakpoint
CREATE INDEX "document_imports_status_idx" ON "document_imports" USING btree ("status","created_at");--> statement-breakpoint
CREATE INDEX "document_imports_uploader_idx" ON "document_imports" USING btree ("uploaded_by");--> statement-breakpoint
CREATE INDEX "document_processing_jobs_import_idx" ON "document_processing_jobs" USING btree ("import_id","job_type");--> statement-breakpoint
CREATE INDEX "document_processing_jobs_status_idx" ON "document_processing_jobs" USING btree ("status","created_at");--> statement-breakpoint
CREATE INDEX "import_review_items_import_status_idx" ON "import_review_items" USING btree ("import_id","review_status");--> statement-breakpoint
CREATE INDEX "notifications_user_read_idx" ON "notifications" USING btree ("user_id","is_read","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "platform_settings_key_uq" ON "platform_settings" USING btree ("key");--> statement-breakpoint
CREATE INDEX "platform_settings_category_idx" ON "platform_settings" USING btree ("category");