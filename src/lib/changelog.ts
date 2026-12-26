import { MaterialIcons } from "@expo/vector-icons";
import { supabase } from "@/lib/supabase";
import type { ChangelogItem } from "@/components/whats-new-modal";

const isValidMaterialIcon = (
    name: string
): name is keyof typeof MaterialIcons.glyphMap => {
    return Object.prototype.hasOwnProperty.call(MaterialIcons.glyphMap, name);
};

export async function fetchChangelogByVersion(
    version: string
): Promise<ChangelogItem[]> {
    const { data, error } = await supabase
        .from("app_changelog")
        .select("title, description, icon")
        .eq("version", version)
        .eq("is_active", true)
        .order("sort_order", { ascending: true })
        .order("id", { ascending: true });

    if (error) {
        throw error;
    }

    return (data ?? []).map((row) => ({
        icon: isValidMaterialIcon(row.icon) ? row.icon : "auto-awesome",
        title: row.title,
        description: row.description,
    }));
}