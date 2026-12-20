export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type SongStatus = 'idea' | 'in_progress' | 'finished'

export type Database = {
  __InternalSupabase: {
    PostgrestVersion: '17.2'
  }
  public: {
    Tables: {
      audio_clips: {
        Row: {
          created_at: string
          duration_seconds: number
          id: string
          label: string
          mime_type: string
          song_id: string
          storage_path: string
          user_id: string
        }
        Insert: {
          created_at?: string
          duration_seconds?: number
          id?: string
          label?: string
          mime_type?: string
          song_id: string
          storage_path: string
          user_id?: string
        }
        Update: {
          created_at?: string
          duration_seconds?: number
          id?: string
          label?: string
          mime_type?: string
          song_id?: string
          storage_path?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'audio_clips_song_id_fkey'
            columns: ['song_id']
            isOneToOne: false
            referencedRelation: 'songs'
            referencedColumns: ['id']
          },
        ]
      }
      songs: {
        Row: {
          bpm: number | null
          capo: number
          created_at: string
          id: string
          lyrics: string
          musical_key: string
          status: SongStatus
          title: string
          updated_at: string
          user_id: string
        }
        Insert: {
          bpm?: number | null
          capo?: number
          created_at?: string
          id?: string
          lyrics?: string
          musical_key?: string
          status?: SongStatus
          title?: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          bpm?: number | null
          capo?: number
          created_at?: string
          id?: string
          lyrics?: string
          musical_key?: string
          status?: SongStatus
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

export type Song = Database['public']['Tables']['songs']['Row']
export type SongInsert = Database['public']['Tables']['songs']['Insert']
export type SongUpdate = Database['public']['Tables']['songs']['Update']
export type AudioClip = Database['public']['Tables']['audio_clips']['Row']
export type AudioClipInsert = Database['public']['Tables']['audio_clips']['Insert']
export type AudioClipUpdate = Database['public']['Tables']['audio_clips']['Update']
