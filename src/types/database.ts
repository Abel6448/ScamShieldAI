export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export interface Database {
  __InternalSupabase: { PostgrestVersion: "12" };
  public: {
    Tables: {
      profiles: {
        Row: { id: string; display_name: string; email: string | null; created_at: string };
        Insert: { id: string; display_name?: string; email?: string | null; created_at?: string };
        Update: { display_name?: string; email?: string | null };
        Relationships: [];
      };
      scan_history: {
        Row: {
          id: string;
          user_id: string;
          scan_type: string;
          input_preview: string;
          risk_score: number;
          risk_level: string;
          classification: string;
          analysis_result: Json;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          scan_type: string;
          input_preview?: string;
          risk_score: number;
          risk_level: string;
          classification: string;
          analysis_result: Json;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["scan_history"]["Insert"]>;
        Relationships: [];
      };
      community_reports: {
        Row: {
          id: string;
          reporter_id: string | null;
          report_type: string;
          indicator: string;
          description: string;
          category: string;
          reported_at: string;
          verification_status: string;
          report_count: number;
        };
        Insert: {
          id?: string;
          reporter_id?: string | null;
          report_type: string;
          indicator: string;
          description: string;
          category: string;
          reported_at?: string;
          verification_status?: string;
          report_count?: number;
        };
        Update: Partial<Database["public"]["Tables"]["community_reports"]["Insert"]>;
        Relationships: [];
      };
      community_report_votes: {
        Row: {
          report_id: string;
          user_id: string;
          created_at: string;
        };
        Insert: {
          report_id: string;
          user_id: string;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["community_report_votes"]["Insert"]>;
        Relationships: [];
      };
      feedback: {
        Row: {
          id: string;
          user_id: string;
          scan_id: string | null;
          feedback_type: string;
          feedback_text: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          scan_id?: string | null;
          feedback_type: string;
          feedback_text?: string | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["feedback"]["Insert"]>;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      submit_community_report: {
        Args: {
          p_reporter_id: string | null;
          p_report_type: string;
          p_indicator: string;
          p_description: string;
          p_category: string;
        };
        Returns: { report_id: string; report_count: number }[];
      };
      record_community_report: {
        Args: {
          p_report_type: string;
          p_indicator: string;
          p_description: string;
          p_category: string;
        };
        Returns: { report_id: string; report_count: number; already_reported: boolean }[];
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}
