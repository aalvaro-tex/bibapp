import { Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL?.trim() ?? "";
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY?.trim() ?? "";

const isServerWithoutWindow =
    Platform.OS === "web" && typeof window === "undefined";

const supabaseStorage = isServerWithoutWindow
    ? {
        getItem: async () => null,
        setItem: async () => { },
        removeItem: async () => { },
    }
    : AsyncStorage;

export const supabase = createClient(
    supabaseUrl || "https://placeholder.supabase.co",
    supabaseAnonKey || "placeholder-anon-key",
    {
        auth: {
            storage: supabaseStorage,
            autoRefreshToken: !isServerWithoutWindow,
            persistSession: !isServerWithoutWindow,
            detectSessionInUrl: false,
        },
    }
);