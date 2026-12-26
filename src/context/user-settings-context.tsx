import {
    createContext,
    ReactNode,
    useCallback,
    useContext,
    useEffect,
    useRef,
    useState,
} from "react";
import { Appearance, Platform, useColorScheme } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { supabase } from "@/lib/supabase";
import {
    resolveAuthenticatedProfile,
    syncLocalAvatarToProfile,
} from "@/lib/social";

export type ThemePreference = "light" | "dark" | "system";

type UserSettings = {
    username: string;
    avatarUri: string | null;
    themePreference: ThemePreference;
};

type UserSettingsContextValue = UserSettings & {
    profileId: number | null;
    isAuthenticated: boolean;
    resolvedColorScheme: "light" | "dark";
    isLoaded: boolean;
    refreshProfileId: () => Promise<number | null>;
    updateUsername: (name: string) => Promise<void>;
    updateAvatarUri: (uri: string | null) => Promise<void>;
    updateThemePreference: (preference: ThemePreference) => Promise<void>;
    logout: () => Promise<void>;
};

const STORAGE_KEY = "@estudy/user-settings";

const canUseAsyncStorage = (): boolean => {
    if (Platform.OS === "web" && typeof window === "undefined") {
        return false;
    }
    return Boolean(AsyncStorage);
};

const DEFAULT_SETTINGS: UserSettings = {
    username: "Estudiante",
    avatarUri: null,
    themePreference: "system",
};

const UserSettingsContext = createContext<UserSettingsContextValue | null>(
    null
);

const applySystemColorScheme = (preference: ThemePreference) => {
    try {
        const overrideValue =
            preference === "system" ? "unspecified" : preference;
        Appearance.setColorScheme(
            overrideValue as Parameters<typeof Appearance.setColorScheme>[0]
        );
    } catch {
        // En web o entornos donde setColorScheme no esté soportado
    }
};

export function UserSettingsProvider({ children }: { children: ReactNode }) {
    const systemColorScheme = useColorScheme();
    const [settings, setSettings] = useState<UserSettings>(DEFAULT_SETTINGS);
    const [isLoaded, setIsLoaded] = useState(false);
    const [profileId, setProfileId] = useState<number | null>(null);
    const [isAuthenticated, setIsAuthenticated] = useState(false);

    const latestSettingsRef = useRef<UserSettings>(DEFAULT_SETTINGS);
    latestSettingsRef.current = settings;

    const persistSettings = useCallback(async (next: UserSettings) => {
        latestSettingsRef.current = next;
        setSettings(next);
        if (canUseAsyncStorage()) {
            await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
        }
    }, []);

    const syncAuthProfile = useCallback(
        async (
            overrideName?: string,
            overrideAvatarUri?: string | null,
            explicitSession?: { user?: unknown } | null
        ): Promise<number | null> => {
            try {
                let hasSession = Boolean(explicitSession?.user);

                if (explicitSession === undefined) {
                    const { data } = await supabase.auth.getSession();
                    hasSession = Boolean(data.session?.user);
                }

                setIsAuthenticated(hasSession);

                if (!hasSession) {
                    setProfileId(null);
                    return null;
                }

                const currentName =
                    overrideName ?? latestSettingsRef.current.username;
                const currentAvatarUri =
                    overrideAvatarUri !== undefined
                        ? overrideAvatarUri
                        : latestSettingsRef.current.avatarUri;

                const profile = await resolveAuthenticatedProfile(currentName);
                const resolvedId = profile ? Number(profile.id) : null;
                setProfileId(resolvedId);

                let finalAvatar = currentAvatarUri;

                if (
                    resolvedId !== null &&
                    currentAvatarUri &&
                    currentAvatarUri.startsWith("file://")
                ) {
                    try {
                        const syncedUrl = await syncLocalAvatarToProfile(
                            resolvedId,
                            currentAvatarUri
                        );
                        if (syncedUrl) {
                            finalAvatar = syncedUrl;
                        }
                    } catch (avatarErr) {
                        console.error(
                            "Error sincronizando avatar local con Supabase:",
                            avatarErr
                        );
                    }
                } else if (!currentAvatarUri && profile?.avatar) {
                    finalAvatar = profile.avatar;
                }

                setSettings((prev) => {
                    const updated: UserSettings = {
                        ...prev,
                        username: profile?.username ?? prev.username,
                        avatarUri: finalAvatar,
                    };
                    latestSettingsRef.current = updated;
                    if (canUseAsyncStorage()) {
                        void AsyncStorage.setItem(
                            STORAGE_KEY,
                            JSON.stringify(updated)
                        );
                    }
                    return updated;
                });

                return resolvedId;
            } catch (err) {
                console.error("Error resolviendo profileId de Supabase:", err);
                return null;
            }
        },
        []
    );

    // logout
    const logout = async () => {
        const { error } = await supabase.auth.signOut();
        if (error) {
            throw error;
        }
        setIsAuthenticated(false);
        setProfileId(null);
        await persistSettings(DEFAULT_SETTINGS);
    };

    useEffect(() => {
        const loadSettings = async () => {
            try {
                const raw = canUseAsyncStorage()
                    ? await AsyncStorage.getItem(STORAGE_KEY)
                    : null;
                let merged = DEFAULT_SETTINGS;

                if (raw) {
                    const parsed = JSON.parse(raw) as Partial<UserSettings>;
                    merged = {
                        username: parsed.username ?? DEFAULT_SETTINGS.username,
                        avatarUri: parsed.avatarUri ?? null,
                        themePreference:
                            parsed.themePreference ??
                            DEFAULT_SETTINGS.themePreference,
                    };
                    latestSettingsRef.current = merged;
                    setSettings(merged);
                    applySystemColorScheme(merged.themePreference);
                }

                await syncAuthProfile(merged.username, merged.avatarUri);
            } finally {
                setIsLoaded(true);
            }
        };

        void loadSettings();

        const { data: authListener } = supabase.auth.onAuthStateChange(
            (_event, session) => {
                const hasSession = Boolean(session?.user);
                setIsAuthenticated(hasSession);
                if (!hasSession) {
                    setProfileId(null);
                } else {
                    void syncAuthProfile(
                        latestSettingsRef.current.username,
                        latestSettingsRef.current.avatarUri,
                        session
                    );
                }
            }
        );

        return () => {
            authListener.subscription.unsubscribe();
        };
    }, [syncAuthProfile]);

    const updateUsername = async (name: string) => {
        const trimmed = name.trim();
        if (!trimmed) return;
        await persistSettings({ ...latestSettingsRef.current, username: trimmed });

        if (profileId !== null) {
            await supabase
                .from("profiles")
                .update({ username: trimmed })
                .eq("id", profileId);
        }
    };

    const updateAvatarUri = async (uri: string | null) => {
        if (profileId !== null && uri) {
            try {
                const syncedUrl = await syncLocalAvatarToProfile(profileId, uri);
                await persistSettings({
                    ...latestSettingsRef.current,
                    avatarUri: syncedUrl ?? uri,
                });
                return;
            } catch (err) {
                console.error("Error subiendo nuevo avatar a Supabase:", err);
            }
        }

        if (profileId !== null && uri === null) {
            await supabase
                .from("profiles")
                .update({ avatar: null })
                .eq("id", profileId);
        }

        await persistSettings({ ...latestSettingsRef.current, avatarUri: uri });
    };

    const updateThemePreference = async (preference: ThemePreference) => {
        applySystemColorScheme(preference);
        await persistSettings({
            ...latestSettingsRef.current,
            themePreference: preference,
        });
    };

    const resolvedColorScheme: "light" | "dark" =
        settings.themePreference === "system"
            ? systemColorScheme === "dark"
                ? "dark"
                : "light"
            : settings.themePreference;

    return (
        <UserSettingsContext.Provider
            value={{
                ...settings,
                profileId,
                isAuthenticated,
                resolvedColorScheme,
                isLoaded,
                refreshProfileId: () =>
                    syncAuthProfile(
                        latestSettingsRef.current.username,
                        latestSettingsRef.current.avatarUri
                    ),
                updateUsername,
                updateAvatarUri,
                updateThemePreference,
                logout
            }}
        >
            {children}
        </UserSettingsContext.Provider>
    );
}

export function useUserSettings() {
    const context = useContext(UserSettingsContext);
    if (!context) {
        throw new Error(
            "useUserSettings debe usarse dentro de UserSettingsProvider"
        );
    }
    return context;
}