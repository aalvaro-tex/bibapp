import { useEffect, useState } from "react";
import { Platform, useColorScheme, View } from "react-native";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import Constants from "expo-constants";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { UserSettingsProvider, useUserSettings } from "@/context/user-settings-context";
import { SubjectsProvider } from "@/context/subjects-context";
import { StudySessionProvider } from "@/context/study-session-context";
import { WhatsNewModal, type ChangelogItem } from "@/components/whats-new-modal";
import { AnimatedBibSplash } from "@/components/animated-bib-splash";
import { ToastProvider } from "@/context/toast-context";
import { fetchChangelogByVersion } from "@/lib/changelog";

SplashScreen.preventAutoHideAsync();

const CHANGELOG_VERSION = Constants.expoConfig?.version ?? "1.0.0";
const LAST_SEEN_CHANGELOG_KEY = "@estudy/last_seen_changelog_version";

const CHANGELOG_ITEMS: ChangelogItem[] = [
  {
    icon: "workspace-premium",
    title: "Sellos en el detalle de sesión",
    description: "Ahora puedes ver quién ha otorgado sellos en cada sesión y la fecha en que lo hizo.",
  },
  {
    icon: "photo-library",
    title: "Recuerdos y extras en tus sesiones",
    description: "Asocia imágenes y amigos al terminar una sesión y revísalos después.",
  },
];

const canUseAsyncStorage = (): boolean => {
  if (Platform.OS === "web" && typeof window === "undefined") {
    return false;
  }
  return Boolean(AsyncStorage);
};

function AppNavigatorWithChangelog() {
  const colorScheme = useColorScheme();
  const { isLoaded } = useUserSettings();
  const isDark = colorScheme === "dark";

  const [showWhatsNew, setShowWhatsNew] = useState(false);
  const [showSplashAnim, setShowSplashAnim] = useState(true);

  const [changelogChanges, setChangelogChanges] = useState<ChangelogItem[]>([]);
  const [loadingChangelog, setLoadingChangelog] = useState(false);

  useEffect(() => {
    if (isLoaded) {
      SplashScreen.hideAsync().catch(() => { });
    }
  }, [isLoaded]);

  useEffect(() => {
    if (!isLoaded) return;

    let active = true;

    const checkChangelogVersion = async () => {
      if (!canUseAsyncStorage()) return;
      try {
        const seenVersion = await AsyncStorage.getItem(LAST_SEEN_CHANGELOG_KEY);
        if (active && seenVersion !== CHANGELOG_VERSION) {
          setLoadingChangelog(true);
          setShowWhatsNew(true);
          fetchChangelogByVersion(CHANGELOG_VERSION)
            .then((items) => {
              if (active) setChangelogChanges(items);
            })
            .catch((err) => {
              console.error("Error cargando changelog desde BD:", err);
            })
            .finally(() => {
              if (active) setLoadingChangelog(false);
            });
        }
      } catch (err) {
        console.error("Error comprobando versión de novedades:", err);
      }
    };

    void checkChangelogVersion();

    return () => {
      active = false;
    };
  }, [isLoaded]);

  const handleDismissWhatsNew = async () => {
    setShowWhatsNew(false);
    if (!canUseAsyncStorage()) return;
    try {
      await AsyncStorage.setItem(LAST_SEEN_CHANGELOG_KEY, CHANGELOG_VERSION);
    } catch (err) {
      console.error("Error guardando versión de novedades vista:", err);
    }
  };

  if (!isLoaded) {
    return null;
  }

  return (
    <View style={{ flex: 1 }}>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen
          name="(tabs)"
          options={{
            gestureEnabled: false,
          }}
        />
        <Stack.Screen
          name="social-modal"
          options={{
            presentation: "modal",
            animation: "slide_from_bottom",
            contentStyle: {
              backgroundColor: isDark ? "#18181B" : "#FFFFFF",
            },
          }}
        />
        <Stack.Screen name="settings" />
        <Stack.Screen
          name="session-modal"
          options={{
            presentation: "fullScreenModal",
            animation: "slide_from_bottom",
          }}
        />
        <Stack.Screen name="session-summary" />
        <Stack.Screen
          name="subject-picker-modal"
          options={{
            presentation: "formSheet",
            sheetAllowedDetents: [0.65, 0.9],
            sheetGrabberVisible: true,
            sheetCornerRadius: 24,
            contentStyle: {
              backgroundColor: isDark ? "#18181B" : "#FFFFFF",
            },
          }}
        />
      </Stack>



      <WhatsNewModal
        visible={showWhatsNew && !showSplashAnim}
        version={CHANGELOG_VERSION}
        changes={CHANGELOG_ITEMS}
        onDismiss={handleDismissWhatsNew}
      />

      {showSplashAnim && (
        <AnimatedBibSplash onFinish={() => setShowSplashAnim(false)} />
      )}
    </View>
  );
}

export default function RootLayout() {
  return (
    <ToastProvider>
      <UserSettingsProvider>
        <SubjectsProvider>
          <StudySessionProvider>
            <AppNavigatorWithChangelog
            />
          </StudySessionProvider>
        </SubjectsProvider>
      </UserSettingsProvider>
    </ToastProvider>
  );
}