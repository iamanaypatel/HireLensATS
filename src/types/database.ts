import type { ParsedResume } from "@/types/resume";

/**
 * Strict TypeScript schema definitions matching
 * `supabase/migrations/001_initial_schema.sql`.
 */

export type UserRole = "candidate" | "recruiter";

export type JobStatus = "draft" | "active" | "closed";

export type ProcessingStatus =
  | "queued"
  | "parsing"
  | "scoring"
  | "completed"
  | "failed";

export type PipelineStage =
  | "new"
  | "shortlisted"
  | "interview"
  | "offer"
  | "rejected"
  | "hired";

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

/** pgvector(768) arrives as a serialized vector string from PostgREST or number[]. */
export type Vector768 = string | number[];

export type ParsedResumeJson = ParsedResume;

export type BulletRewriteItem = {
  original: string;
  rewritten: string;
  rationale?: string;
  section?: string;
}

export type InterviewQuestionItem = {
  question: string;
  category: "technical" | "behavioral" | "project" | "gap";
  difficulty?: "easy" | "medium" | "hard";
  suggested_focus?: string;
}

export type Profile = {
  id: string;
  email: string;
  full_name: string | null;
  role: UserRole;
  company_name: string | null;
  avatar_url: string | null;
  created_at: string;
  updated_at: string;
}

export type Job = {
  id: string;
  recruiter_id: string;
  title: string;
  description: string;
  must_have_skills: string[];
  nice_to_have_skills: string[];
  min_experience_years: number;
  education_requirement: string | null;
  weight_skills: number;
  weight_experience: number;
  weight_projects: number;
  weight_education: number;
  auto_shortlist_cutoff: number;
  jd_embedding: Vector768 | null;
  status: JobStatus;
  created_at: string;
  updated_at: string;
}

export type BatchUpload = {
  id: string;
  job_id: string;
  recruiter_id: string;
  total_files: number;
  processed_files: number;
  failed_files: number;
  status: ProcessingStatus;
  created_at: string;
  updated_at: string;
}

export type Resume = {
  id: string;
  owner_id: string;
  job_id: string | null;
  batch_id: string | null;
  file_name: string;
  file_path: string;
  file_size_bytes: number;
  file_hash_sha256: string | null;
  raw_text: string | null;
  parsed_json: ParsedResumeJson | Json | null;
  embedding: Vector768 | null;
  processing_status: ProcessingStatus;
  error_message: string | null;
  created_at: string;
  updated_at: string;
}

export type AnalysisReport = {
  id: string;
  resume_id: string;
  job_id: string | null;
  overall_ats_score: number | null;
  deterministic_score: number | null;
  semantic_score: number | null;
  skills_score: number | null;
  experience_score: number | null;
  projects_score: number | null;
  education_score: number | null;
  formatting_score: number | null;
  matched_skills: string[];
  missing_skills: string[];
  strengths: string[];
  red_flags: string[];
  ai_summary: string | null;
  bullet_rewrites: BulletRewriteItem[] | Json;
  interview_questions: InterviewQuestionItem[] | Json;
  stage: PipelineStage;
  recruiter_notes: string | null;
  is_auto_shortlisted: boolean;
  created_at: string;
  updated_at: string;
}

export type PipelineEvent = {
  id: string;
  analysis_report_id: string;
  actor_id: string;
  from_stage: PipelineStage | null;
  to_stage: PipelineStage;
  note: string | null;
  created_at: string;
  updated_at: string;
}

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: Profile;
        Insert: {
          id: string;
          email: string;
          full_name?: string | null;
          role?: UserRole;
          company_name?: string | null;
          avatar_url?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          email?: string;
          full_name?: string | null;
          role?: UserRole;
          company_name?: string | null;
          avatar_url?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      jobs: {
        Row: Job;
        Insert: {
          id?: string;
          recruiter_id: string;
          title: string;
          description?: string;
          must_have_skills?: string[];
          nice_to_have_skills?: string[];
          min_experience_years?: number;
          education_requirement?: string | null;
          weight_skills?: number;
          weight_experience?: number;
          weight_projects?: number;
          weight_education?: number;
          auto_shortlist_cutoff?: number;
          jd_embedding?: Vector768 | null;
          status?: JobStatus;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          recruiter_id?: string;
          title?: string;
          description?: string;
          must_have_skills?: string[];
          nice_to_have_skills?: string[];
          min_experience_years?: number;
          education_requirement?: string | null;
          weight_skills?: number;
          weight_experience?: number;
          weight_projects?: number;
          weight_education?: number;
          auto_shortlist_cutoff?: number;
          jd_embedding?: Vector768 | null;
          status?: JobStatus;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "jobs_recruiter_id_fkey";
            columns: ["recruiter_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      batch_uploads: {
        Row: BatchUpload;
        Insert: {
          id?: string;
          job_id: string;
          recruiter_id: string;
          total_files?: number;
          processed_files?: number;
          failed_files?: number;
          status?: ProcessingStatus;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          job_id?: string;
          recruiter_id?: string;
          total_files?: number;
          processed_files?: number;
          failed_files?: number;
          status?: ProcessingStatus;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "batch_uploads_job_id_fkey";
            columns: ["job_id"];
            isOneToOne: false;
            referencedRelation: "jobs";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "batch_uploads_recruiter_id_fkey";
            columns: ["recruiter_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      resumes: {
        Row: Resume;
        Insert: {
          id?: string;
          owner_id: string;
          job_id?: string | null;
          batch_id?: string | null;
          file_name: string;
          file_path: string;
          file_size_bytes: number;
          file_hash_sha256?: string | null;
          raw_text?: string | null;
          parsed_json?: ParsedResumeJson | Json | null;
          embedding?: Vector768 | null;
          processing_status?: ProcessingStatus;
          error_message?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          owner_id?: string;
          job_id?: string | null;
          batch_id?: string | null;
          file_name?: string;
          file_path?: string;
          file_size_bytes?: number;
          file_hash_sha256?: string | null;
          raw_text?: string | null;
          parsed_json?: ParsedResumeJson | Json | null;
          embedding?: Vector768 | null;
          processing_status?: ProcessingStatus;
          error_message?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "resumes_owner_id_fkey";
            columns: ["owner_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "resumes_job_id_fkey";
            columns: ["job_id"];
            isOneToOne: false;
            referencedRelation: "jobs";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "resumes_batch_id_fkey";
            columns: ["batch_id"];
            isOneToOne: false;
            referencedRelation: "batch_uploads";
            referencedColumns: ["id"];
          },
        ];
      };
      analysis_reports: {
        Row: AnalysisReport;
        Insert: {
          id?: string;
          resume_id: string;
          job_id?: string | null;
          overall_ats_score?: number | null;
          deterministic_score?: number | null;
          semantic_score?: number | null;
          skills_score?: number | null;
          experience_score?: number | null;
          projects_score?: number | null;
          education_score?: number | null;
          formatting_score?: number | null;
          matched_skills?: string[];
          missing_skills?: string[];
          strengths?: string[];
          red_flags?: string[];
          ai_summary?: string | null;
          bullet_rewrites?: BulletRewriteItem[] | Json;
          interview_questions?: InterviewQuestionItem[] | Json;
          stage?: PipelineStage;
          recruiter_notes?: string | null;
          is_auto_shortlisted?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          resume_id?: string;
          job_id?: string | null;
          overall_ats_score?: number | null;
          deterministic_score?: number | null;
          semantic_score?: number | null;
          skills_score?: number | null;
          experience_score?: number | null;
          projects_score?: number | null;
          education_score?: number | null;
          formatting_score?: number | null;
          matched_skills?: string[];
          missing_skills?: string[];
          strengths?: string[];
          red_flags?: string[];
          ai_summary?: string | null;
          bullet_rewrites?: BulletRewriteItem[] | Json;
          interview_questions?: InterviewQuestionItem[] | Json;
          stage?: PipelineStage;
          recruiter_notes?: string | null;
          is_auto_shortlisted?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "analysis_reports_resume_id_fkey";
            columns: ["resume_id"];
            isOneToOne: false;
            referencedRelation: "resumes";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "analysis_reports_job_id_fkey";
            columns: ["job_id"];
            isOneToOne: false;
            referencedRelation: "jobs";
            referencedColumns: ["id"];
          },
        ];
      };
      pipeline_events: {
        Row: PipelineEvent;
        Insert: {
          id?: string;
          analysis_report_id: string;
          actor_id: string;
          from_stage?: PipelineStage | null;
          to_stage: PipelineStage;
          note?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          analysis_report_id?: string;
          actor_id?: string;
          from_stage?: PipelineStage | null;
          to_stage?: PipelineStage;
          note?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "pipeline_events_analysis_report_id_fkey";
            columns: ["analysis_report_id"];
            isOneToOne: false;
            referencedRelation: "analysis_reports";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "pipeline_events_actor_id_fkey";
            columns: ["actor_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      guest_scans: {
        Row: {
          id: string;
          guest_token_hash: string;
          ip_hash: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          guest_token_hash: string;
          ip_hash: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          guest_token_hash?: string;
          ip_hash?: string;
          created_at?: string;
        };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      is_recruiter: {
        Args: Record<string, never>;
        Returns: boolean;
      };
    };
    Enums: {
      user_role: UserRole;
      job_status: JobStatus;
      processing_status: ProcessingStatus;
      pipeline_stage: PipelineStage;
    };
    CompositeTypes: Record<string, never>;
  };
};

export type Tables<T extends keyof Database["public"]["Tables"]> =
  Database["public"]["Tables"][T]["Row"];

export type TablesInsert<T extends keyof Database["public"]["Tables"]> =
  Database["public"]["Tables"][T]["Insert"];

export type TablesUpdate<T extends keyof Database["public"]["Tables"]> =
  Database["public"]["Tables"][T]["Update"];
