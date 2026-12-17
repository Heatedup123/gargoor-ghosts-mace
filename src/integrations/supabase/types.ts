export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.2"
  }
  public: {
    Tables: {
      point_rules: {
        Row: {
          hours: number
          kind: string
          label: string
          pts: number
          ref: string
        }
        ComputedFields: never
        Insert: {
          hours?: number
          kind: string
          label: string
          pts: number
          ref: string
        }
        Update: {
          hours?: number
          kind?: string
          label?: string
          pts?: number
          ref?: string
        }
        Relationships: []
      }
      points_ledger: {
        Row: {
          created_at: string
          id: string
          kind: string
          label: string
          meta: NonNullable<Json>
          pts: number
          ref: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          kind: string
          label: string
          meta?: NonNullable<Json>
          pts?: number
          ref: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          kind?: string
          label?: string
          meta?: NonNullable<Json>
          pts?: number
          ref?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "points_ledger_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          display_name: string
          home: string
          id: string
          license: string | null
          onboarded: boolean
          role: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_name?: string
          home?: string
          id: string
          license?: string | null
          onboarded?: boolean
          role?: string
        }
        Update: {
          created_at?: string
          display_name?: string
          home?: string
          id?: string
          license?: string | null
          onboarded?: boolean
          role?: string
        }
        Relationships: []
      }
      quiz_attempts: {
        Row: {
          answers: number[]
          created_at: string
          day: string
          score: number
          set_id: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          answers: number[]
          created_at?: string
          day: string
          score: number
          set_id: number
          user_id: string
        }
        Update: {
          answers?: number[]
          created_at?: string
          day?: string
          score?: number
          set_id?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "quiz_attempts_set_id_fkey"
            columns: ["set_id"]
            isOneToOne: false
            referencedRelation: "quiz_sets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quiz_attempts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      quiz_questions: {
        Row: {
          answer: number
          options: NonNullable<Json>
          position: number
          q: string
          set_id: number
          why: string
        }
        ComputedFields: never
        Insert: {
          answer: number
          options: NonNullable<Json>
          position: number
          q: string
          set_id: number
          why: string
        }
        Update: {
          answer?: number
          options?: NonNullable<Json>
          position?: number
          q?: string
          set_id?: number
          why?: string
        }
        Relationships: [
          {
            foreignKeyName: "quiz_questions_set_id_fkey"
            columns: ["set_id"]
            isOneToOne: false
            referencedRelation: "quiz_sets"
            referencedColumns: ["id"]
          },
        ]
      }
      quiz_sets: {
        Row: {
          id: number
          title: string
        }
        ComputedFields: never
        Insert: {
          id: number
          title: string
        }
        Update: {
          id?: number
          title?: string
        }
        Relationships: []
      }
      redemptions: {
        Row: {
          code: string
          cost: number
          created_at: string
          id: string
          reward_id: string
          reward_name: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          code: string
          cost: number
          created_at?: string
          id?: string
          reward_id: string
          reward_name: string
          user_id: string
        }
        Update: {
          code?: string
          cost?: number
          created_at?: string
          id?: string
          reward_id?: string
          reward_name?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "redemptions_reward_id_fkey"
            columns: ["reward_id"]
            isOneToOne: false
            referencedRelation: "rewards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "redemptions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      rewards: {
        Row: {
          cost: number
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          cost: number
          id: string
          name: string
        }
        Update: {
          cost?: number
          id?: string
          name?: string
        }
        Relationships: []
      }
      sightings: {
        Row: {
          count: number
          created_at: string
          id: string
          lat: number
          lng: number
          photo: string | null
          species: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          count?: number
          created_at?: string
          id: string
          lat: number
          lng: number
          photo?: string | null
          species: string
          user_id: string
        }
        Update: {
          count?: number
          created_at?: string
          id?: string
          lat?: number
          lng?: number
          photo?: string | null
          species?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sightings_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      trap_reports: {
        Row: {
          ai_note: string | null
          anonymous: boolean
          created_at: string
          id: string
          lat: number
          lng: number
          method: string
          notes: string
          photo: string | null
          status: string
          user_id: string
          weight_kg: number | null
          zone: string
        }
        ComputedFields: never
        Insert: {
          ai_note?: string | null
          anonymous?: boolean
          created_at?: string
          id: string
          lat: number
          lng: number
          method?: string
          notes?: string
          photo?: string | null
          status?: string
          user_id: string
          weight_kg?: number | null
          zone?: string
        }
        Update: {
          ai_note?: string | null
          anonymous?: boolean
          created_at?: string
          id?: string
          lat?: number
          lng?: number
          method?: string
          notes?: string
          photo?: string | null
          status?: string
          user_id?: string
          weight_kg?: number | null
          zone?: string
        }
        Relationships: [
          {
            foreignKeyName: "trap_reports_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      weather_readings: {
        Row: {
          fetched_at: string
          gust_kt: number | null
          id: number
          place: string
          sea_temp_c: number | null
          temp_c: number | null
          tide_high: string | null
          tide_low: string | null
          wave_m: number | null
          weather_code: number | null
          wind_dir: number | null
          wind_kt: number
        }
        ComputedFields: never
        Insert: {
          fetched_at?: string
          gust_kt?: number | null
          id?: never
          place: string
          sea_temp_c?: number | null
          temp_c?: number | null
          tide_high?: string | null
          tide_low?: string | null
          wave_m?: number | null
          weather_code?: number | null
          wind_dir?: number | null
          wind_kt: number
        }
        Update: {
          fetched_at?: string
          gust_kt?: number | null
          id?: never
          place?: string
          sea_temp_c?: number | null
          temp_c?: number | null
          tide_high?: string | null
          tide_low?: string | null
          wave_m?: number | null
          weather_code?: number | null
          wind_dir?: number | null
          wind_kt?: number
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      app_sync: { Args: Record<PropertyKey, never>; Returns: Json }
      complete_challenge: { Args: { p_id: string }; Returns: undefined }
      gg_award: {
        Args: {
          p_kind: string
          p_label: string
          p_meta?: Json
          p_pts: number
          p_ref: string
          p_uid: string
        }
        Returns: boolean
      }
      gg_board: { Args: { p_since: string; p_uid: string }; Returns: Json }
      gg_quiz_set_for: { Args: { p_day: string }; Returns: number }
      gg_today: { Args: Record<PropertyKey, never>; Returns: string }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      log_sighting: {
        Args: {
          p_count: number
          p_created_at: string
          p_id: string
          p_lat: number
          p_lng: number
          p_photo: string
          p_species: string
          p_zone: string
        }
        Returns: undefined
      }
      log_volunteer: {
        Args: { p_id: string; p_verified: boolean }
        Returns: undefined
      }
      mark_trap_hauled: { Args: { p_id: string }; Returns: undefined }
      redeem_reward: { Args: { p_reward: string }; Returns: Json }
      report_trap: {
        Args: {
          p_ai_note: string
          p_anonymous: boolean
          p_created_at: string
          p_id: string
          p_lat: number
          p_lng: number
          p_method: string
          p_notes: string
          p_photo: string
          p_zone: string
        }
        Returns: undefined
      }
      submit_quiz: { Args: { p_answers: number[] }; Returns: Json }
      trap_photo: { Args: { p_id: string }; Returns: string }
      update_my_profile: {
        Args: {
          p_home?: string
          p_license?: string
          p_name: string
          p_role: string
        }
        Returns: undefined
      }
      weigh_trap: {
        Args: { p_id: string; p_kg: number; p_share?: number }
        Returns: undefined
      }
    }
    Enums: {
      app_role: "fisher" | "student" | "company" | "public"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["fisher", "student", "company", "public"],
    },
  },
} as const
