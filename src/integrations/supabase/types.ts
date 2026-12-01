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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      mensagens_chat: {
        Row: {
          alerta_seguranca: boolean
          conteudo: string
          created_at: string
          id: string
          receita_id: string
          remetente: Database["public"]["Enums"]["remetente_chat"]
          utilizador_id: string
        }
        ComputedFields: never
        Insert: {
          alerta_seguranca?: boolean
          conteudo: string
          created_at?: string
          id?: string
          receita_id: string
          remetente: Database["public"]["Enums"]["remetente_chat"]
          utilizador_id?: string
        }
        Update: {
          alerta_seguranca?: boolean
          conteudo?: string
          created_at?: string
          id?: string
          receita_id?: string
          remetente?: Database["public"]["Enums"]["remetente_chat"]
          utilizador_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "mensagens_chat_receita_id_fkey"
            columns: ["receita_id"]
            isOneToOne: false
            referencedRelation: "receitas"
            referencedColumns: ["id"]
          },
        ]
      }
      pedidos_receita: {
        Row: {
          data_hora_pedido: string
          id: string
          lista_ingredientes: string[]
          planta_id: string
          responsabilidade_confirmada: boolean
          utilizador_id: string
        }
        ComputedFields: never
        Insert: {
          data_hora_pedido?: string
          id?: string
          lista_ingredientes?: string[]
          planta_id: string
          responsabilidade_confirmada?: boolean
          utilizador_id: string
        }
        Update: {
          data_hora_pedido?: string
          id?: string
          lista_ingredientes?: string[]
          planta_id?: string
          responsabilidade_confirmada?: boolean
          utilizador_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pedidos_receita_planta_id_fkey"
            columns: ["planta_id"]
            isOneToOne: false
            referencedRelation: "plantas"
            referencedColumns: ["id"]
          },
        ]
      }
      perfis: {
        Row: {
          created_at: string
          email: string | null
          id: string
          nome: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email?: string | null
          id: string
          nome?: string | null
        }
        Update: {
          created_at?: string
          email?: string | null
          id?: string
          nome?: string | null
        }
        Relationships: []
      }
      plantas: {
        Row: {
          aviso_critico: string | null
          caracteristicas_botanicas: string[]
          codigo: string
          criada_por: string | null
          estado_seguranca: Database["public"]["Enums"]["estado_seguranca"]
          id: string
          imagem_url: string
          nivel_confianca: number
          nome_cientifico: string
          nome_comum: string
          regra_termica_obrigatoria: string | null
          requisito_preparacao: string | null
          selo_toxicidade: string
        }
        ComputedFields: never
        Insert: {
          aviso_critico?: string | null
          caracteristicas_botanicas?: string[]
          codigo: string
          criada_por?: string | null
          estado_seguranca?: Database["public"]["Enums"]["estado_seguranca"]
          id?: string
          imagem_url?: string
          nivel_confianca?: number
          nome_cientifico: string
          nome_comum: string
          regra_termica_obrigatoria?: string | null
          requisito_preparacao?: string | null
          selo_toxicidade?: string
        }
        Update: {
          aviso_critico?: string | null
          caracteristicas_botanicas?: string[]
          codigo?: string
          criada_por?: string | null
          estado_seguranca?: Database["public"]["Enums"]["estado_seguranca"]
          id?: string
          imagem_url?: string
          nivel_confianca?: number
          nome_cientifico?: string
          nome_comum?: string
          regra_termica_obrigatoria?: string | null
          requisito_preparacao?: string | null
          selo_toxicidade?: string
        }
        Relationships: []
      }
      receitas: {
        Row: {
          aviso_termico_destacado: string | null
          created_at: string
          dificuldade: Database["public"]["Enums"]["dificuldade"]
          guardada_favoritos: boolean
          id: string
          imagem_url: string
          ingredientes_formatados: NonNullable<Json>
          is_infusao_base: boolean
          passos_confeccao: NonNullable<Json>
          pedido_id: string
          subtitulo: string
          tempo_preparacao_min: number
          titulo: string
          utilizador_id: string
        }
        ComputedFields: never
        Insert: {
          aviso_termico_destacado?: string | null
          created_at?: string
          dificuldade?: Database["public"]["Enums"]["dificuldade"]
          guardada_favoritos?: boolean
          id?: string
          imagem_url?: string
          ingredientes_formatados?: NonNullable<Json>
          is_infusao_base?: boolean
          passos_confeccao?: NonNullable<Json>
          pedido_id: string
          subtitulo?: string
          tempo_preparacao_min?: number
          titulo: string
          utilizador_id: string
        }
        Update: {
          aviso_termico_destacado?: string | null
          created_at?: string
          dificuldade?: Database["public"]["Enums"]["dificuldade"]
          guardada_favoritos?: boolean
          id?: string
          imagem_url?: string
          ingredientes_formatados?: NonNullable<Json>
          is_infusao_base?: boolean
          passos_confeccao?: NonNullable<Json>
          pedido_id?: string
          subtitulo?: string
          tempo_preparacao_min?: number
          titulo?: string
          utilizador_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "receitas_pedido_id_fkey"
            columns: ["pedido_id"]
            isOneToOne: true
            referencedRelation: "pedidos_receita"
            referencedColumns: ["id"]
          },
        ]
      }
      registos_auditoria: {
        Row: {
          id: string
          origem_prompt: Database["public"]["Enums"]["origem_prompt"]
          pedido_id: string | null
          prompt_enviado: string
          resposta_bruta_llm: NonNullable<Json>
          timestamp: string
          utilizador_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          origem_prompt?: Database["public"]["Enums"]["origem_prompt"]
          pedido_id?: string | null
          prompt_enviado: string
          resposta_bruta_llm?: NonNullable<Json>
          timestamp?: string
          utilizador_id?: string
        }
        Update: {
          id?: string
          origem_prompt?: Database["public"]["Enums"]["origem_prompt"]
          pedido_id?: string | null
          prompt_enviado?: string
          resposta_bruta_llm?: NonNullable<Json>
          timestamp?: string
          utilizador_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "registos_auditoria_pedido_id_fkey"
            columns: ["pedido_id"]
            isOneToOne: false
            referencedRelation: "pedidos_receita"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      dificuldade: "FACIL" | "MEDIA" | "DIFICIL"
      estado_seguranca:
        | "SEGURA"
        | "SEGURA_COM_RESTRICOES"
        | "TOXICA"
        | "DESCONHECIDA"
      origem_prompt:
        | "RECIPE"
        | "CHAT"
        | "BLOQUEIO_TOXICA"
        | "BLOQUEIO_DESCONHECIDA"
        | "INPUT_REJEITADO"
      remetente_chat: "UTILIZADOR" | "CHEF"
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
      dificuldade: ["FACIL", "MEDIA", "DIFICIL"],
      estado_seguranca: [
        "SEGURA",
        "SEGURA_COM_RESTRICOES",
        "TOXICA",
        "DESCONHECIDA",
      ],
      origem_prompt: [
        "RECIPE",
        "CHAT",
        "BLOQUEIO_TOXICA",
        "BLOQUEIO_DESCONHECIDA",
        "INPUT_REJEITADO",
      ],
      remetente_chat: ["UTILIZADOR", "CHEF"],
    },
  },
} as const
